//! Replay the virtual-reserve AMM's existing client against two local sBPF builds.
use litesvm::LiteSVM;
use sha2::{Digest, Sha256};
use solana_account::Account;
use solana_address::Address;
use solana_instruction::{AccountMeta, Instruction};
use solana_instruction_error::InstructionError;
use solana_keypair::Keypair;
use solana_message::Message;
use solana_signer::Signer;
use solana_transaction::Transaction;
use solana_transaction_error::TransactionError;
use std::{env, fs, path::Path, process::ExitCode};

fn discriminator(name: &str) -> u64 {
    u64::from_le_bytes(Sha256::digest(name.as_bytes())[..8].try_into().unwrap())
}

fn words(data: [u64; 3]) -> Vec<u8> {
    data.into_iter().flat_map(u64::to_le_bytes).collect()
}

fn pool_state(pool: Option<&Account>) -> String {
    let Some(account) = pool else {
        return "missing account".into();
    };
    if account.data.len() != 24 {
        return format!("{} bytes, expected 24", account.data.len());
    }
    let word = |i| u64::from_le_bytes(account.data[i..i + 8].try_into().unwrap());
    format!("X {}, Y {}, header {}", word(8), word(16), word(0))
}

fn compare(
    client: &str,
    old: &[u8],
    new: &[u8],
    csv: Option<&str>,
    report: Option<&Path>,
) -> Result<[u64; 2], String> {
    let ([init, x, y, header], [already_initialized, slippage, zero, no_liquidity]) = match client {
        "anchor" => (
            [
                "global:init",
                "global:swap_x_for_y",
                "global:swap_y_for_x",
                "account:Pool",
            ]
            .map(discriminator),
            [2013, 6000, 6001, 6002],
        ),
        "pinocchio" => ([0, 1, 2, 1], [3, 5, 6, 7]),
        _ => return Err("choose the original AMM client, anchor or pinocchio".into()),
    };
    let program = "FCuEXpfr8X3b4RukatCvYejbzgVGbKxFzwvV3rkRfAXy"
        .parse::<Address>()
        .unwrap();
    let pool = Address::new_unique();
    let payer = Keypair::new();
    let mut base = LiteSVM::new();
    base.airdrop(&payer.pubkey(), 1_000_000_000).unwrap();
    let empty = Account {
        lamports: base.minimum_balance_for_rent_exemption(24),
        data: vec![0; 24],
        owner: program,
        ..Account::default()
    };
    base.set_account(pool, empty.clone()).unwrap();
    base.add_program(program, old)
        .map_err(|e| format!("loading original: {e}"))?;
    let transaction = |vm: &LiteSVM, data| {
        let ix = Instruction {
            program_id: program,
            accounts: vec![AccountMeta::new(pool, false)],
            data: words(data),
        };
        Transaction::new(
            &[&payer],
            Message::new(&[ix], Some(&payer.pubkey())),
            vm.latest_blockhash(),
        )
    };

    // Start with an existing user's pool. A candidate must read the original layout.
    let start = [500_000, 500_000];
    let initialize = [init, start[0], start[1]];
    base.send_transaction(transaction(&base, initialize))
        .map_err(|e| format!("original init: {:?}", e.err))?;
    let initial = base.get_account(&pool).unwrap();
    if initial.data != words([header, start[0], start[1]]) {
        return Err("original created an unexpected pool layout".into());
    }
    let mut candidate = base.clone();
    candidate
        .add_program(program, new)
        .map_err(|e| format!("loading candidate: {e}"))?;

    let mut check = |name: &str,
                     args: [u64; 3],
                     error: Option<u32>,
                     reserves: [u64; 2],
                     reset: Option<&Account>| {
        base.expire_blockhash();
        candidate.expire_blockhash();
        let tx = transaction(&base, args);
        let mut cu = [0; 2];
        let mut expected = initial.clone();
        expected.data = words([header, reserves[0], reserves[1]]);
        let before = reset.cloned().or_else(|| base.get_account(&pool));
        for (i, (label, vm)) in [("original", &mut base), ("candidate", &mut candidate)]
            .into_iter()
            .enumerate()
        {
            if let Some(account) = reset {
                vm.set_account(pool, account.clone()).unwrap();
            }
            let (actual, meta) = match vm.send_transaction(tx.clone()) {
                Ok(meta) => (Ok(None), meta),
                Err(failed) => match failed.err {
                    TransactionError::InstructionError(0, InstructionError::Custom(code)) => {
                        (Ok(Some(code)), failed.meta)
                    }
                    err => (Err(err), failed.meta),
                },
            };
            let after = vm.get_account(&pool);
            if actual != Ok(error) || after.as_ref() != Some(&expected) {
                eprintln!("{label} logs: {:?}", meta.logs);
                let outcome = |code: Option<u32>| {
                    code.map_or_else(|| "success".into(), |c| format!("custom error {c}"))
                };
                let wanted = outcome(error);
                let observed = actual
                    .as_ref()
                    .map_or_else(|e| format!("{e:?}"), |c| outcome(*c));
                let reason = if actual != Ok(error) {
                    format!("{label} returned {observed} on {name} {args:?}, expected {wanted}")
                } else {
                    format!("{label} changed pool incorrectly on {name} {args:?}")
                };
                let instruction = if args[0] == init {
                    format!("init X {}, Y {}", args[1], args[2])
                } else {
                    let direction = if args[0] == x { "X to Y" } else { "Y to X" };
                    format!("{direction}, input {}, minimum {}", args[1], args[2])
                };
                let mut detail = format!(
                    "{reason}\n\n- Before: {}\n- Instruction: {instruction}\n- Expected: {wanted}, {}\n- Observed: {observed}, {}",
                    pool_state(before.as_ref()), pool_state(Some(&expected)), pool_state(after.as_ref())
                );
                if let Some(account) = &after {
                    if account.data == expected.data && account != &expected {
                        let metadata = |a: &Account| {
                            format!(
                                "owner {}, lamports {}, executable {}, rent epoch {}",
                                a.owner, a.lamports, a.executable, a.rent_epoch
                            )
                        };
                        detail.push_str(&format!(
                            "\n- Expected metadata: {}\n- Observed metadata: {}",
                            metadata(&expected),
                            metadata(account)
                        ));
                    }
                }
                if let (1, Some(dir)) = (i, report) {
                    fs::write(dir.join("mismatch.md"), &detail)
                        .map_err(|e| format!("writing mismatch: {e}"))?;
                }
                return Err(detail);
            }
            if csv.is_some()
                && error.is_none()
                && meta.logs.iter().any(|line| {
                    line.starts_with("Program log:") || line.starts_with("Program data:")
                })
            {
                return Err(format!(
                    "{label} emitted a log on {name} in the four-way run"
                ));
            }
            cu[i] = meta.compute_units_consumed;
        }
        Ok(cu)
    };

    check(
        "exact minimum",
        [x, 1_000, 995],
        None,
        [501_000, 499_005],
        None,
    )?;
    check(
        "minimum above quote",
        [x, 1_000, 996],
        Some(slippage),
        start,
        Some(&initial),
    )?;
    check(
        "minimum below quote",
        [x, 1_000, 994],
        None,
        [501_000, 499_005],
        None,
    )?;
    check("zero input", [x, 0, 0], Some(zero), start, Some(&initial))?;
    check("rounds to zero", [y, 1, 0], Some(no_liquidity), start, None)?;
    check(
        "repeat init",
        initialize,
        Some(already_initialized),
        start,
        None,
    )?;
    // Only the measured swaps change size. The 995 boundary controls stay fixed.
    let reserve = match env::var("DRAFT_REPLAY_RESERVE") {
        Err(env::VarError::NotPresent) => start[0],
        value => value
            .ok()
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|n| (500_000..=5_000_000_000_000).contains(n))
            .ok_or("DRAFT_REPLAY_RESERVE must be 500000 to 5000000000000")?,
    };
    let start = [reserve; 2];
    check(
        "fresh init",
        [init, reserve, reserve],
        None,
        start,
        Some(&empty),
    )?;

    // The same deterministic trades run on both VMs. Compute the reserves independently.
    let mut reserves = start;
    let mut seed = 42u64;
    let mut totals = [0u64; 2];
    let mut rows = String::from(
        "swap,direction,amount_in,min_out,reserve_x,reserve_y,anchor_cu,candidate_cu\n",
    );
    for n in 0..100 {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        let i = n % 2;
        let amount = 1 + seed % (reserves[i] / 10);
        let net = amount - amount * 3 / 1000;
        let out =
            (u128::from(net) * u128::from(reserves[1 - i]) / u128::from(reserves[i] + net)) as u64;
        reserves[i] += amount;
        reserves[1 - i] -= out;
        let cu = check(
            &format!("swap {}", n + 1),
            [[x, y][i], amount, out],
            None,
            reserves,
            None,
        )?;
        if csv.is_some() || report.is_some() {
            rows.push_str(&format!(
                "{},{},{amount},{out},{},{},{},{}\n",
                n + 1,
                ["x_to_y", "y_to_x"][i],
                reserves[0],
                reserves[1],
                cu[0],
                cu[1]
            ));
        }
        totals[0] += cu[0];
        totals[1] += cu[1];
    }
    if let Some(path) = csv {
        fs::write(path, &rows).map_err(|e| format!("writing {path}: {e}"))?;
    }
    if let Some(dir) = report {
        fs::write(dir.join("swaps.csv"), rows).map_err(|e| format!("writing swaps: {e}"))?;
        // Hash the exact bytes loaded by LiteSVM. The file on disk may have changed.
        fs::write(
            dir.join("candidate.sha256"),
            format!("{:x}\n", Sha256::digest(new)),
        )
        .map_err(|e| format!("writing candidate digest: {e}"))?;
    }
    Ok(totals)
}

fn main() -> ExitCode {
    let args: Vec<_> = env::args().collect();
    let [_, client, baseline, candidate] = args.as_slice() else {
        eprintln!("usage: draft-compare <anchor|pinocchio> <original.so> <candidate.so>");
        return ExitCode::FAILURE;
    };
    let (Ok(old), Ok(new)) = (fs::read(baseline), fs::read(candidate)) else {
        eprintln!("Both .so files must be readable");
        return ExitCode::FAILURE;
    };
    let result = compare(
        client,
        &old,
        &new,
        env::var("DRAFT_REPLAY_CSV").ok().as_deref(),
        env::var_os("DRAFT_COMPARE_DIR").as_deref().map(Path::new),
    );
    match &result {
        Ok([before, after]) => {
            println!(
                "**Passed** · 100 swaps matched, including the full pool after every trade.\n"
            );
            println!("994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.\n");
            println!("| Local replay | Original | Candidate |\n| --- | ---: | ---: |");
            println!("| Program bytes | {} | {} |", old.len(), new.len());
            println!(
                "| Mean CU per swap | {:.2} | {:.2} |",
                *before as f64 / 100.,
                *after as f64 / 100.
            );
        }
        Err(error) => println!("**Failed** · {error}"),
    }
    println!("\n<details><summary>Build hashes (SHA-256)</summary>\n");
    println!("- Original `{:x}`", Sha256::digest(&old));
    println!("- Candidate `{:x}`\n\n</details>\n", Sha256::digest(&new));
    if result.is_ok() {
        ExitCode::SUCCESS
    } else {
        ExitCode::FAILURE
    }
}
