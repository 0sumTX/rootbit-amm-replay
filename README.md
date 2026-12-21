# Rootbit and Crust on the same Solana AMM

**Crust #124 used fewer compute units on 773 swaps, tied on 29 and lost none** against the default Rootbit 3.5 candidate. Both builds passed seven controls and matched the expected pool account after all 802 swaps. Rootbit produced the smaller program at 2,392 bytes versus 4,744.

[Reproduce the December 21 rerun](results/crust-124/README.md) · [All 802 swaps](results/crust-124/swaps.csv) · [Summary CSV](results/crust-124/summary.csv) · [Request #1](https://github.com/0sumTX/rootbit-crust-amm-replay/issues/1)

## Mean compute units per swap

Each row covers 100 swaps at the given starting balance on **each** side. Lower CU wins. The last column counts individual swaps from Crust's perspective.

| Starting balance | [Rootbit 3.5](https://github.com/SrMessiSOL/rootbit/tree/ac9dcdf0facb841a473feef3faf90034e85771ff) | [Crust #124](https://github.com/Solizardking/Crust/pull/124) | Wins / ties / losses |
| ---: | ---: | ---: | ---: |
| 500K | 121.00 | 73.00 | 100 / 0 / 0 |
| 5M | 121.00 | 73.00 | 100 / 0 / 0 |
| 50M | 121.00 | 73.00 | 100 / 0 / 0 |
| 500M | 121.00 | 73.00 | 100 / 0 / 0 |
| 5B | 121.00 | 78.04 | 100 / 0 / 0 |
| 50B | 176.25 | 158.35 | 100 / 0 / 0 |
| 500B | 179.37 | 171.01 | 91 / 9 / 0 |
| 5T | 180.16 | 173.95 | 80 / 20 / 0 |

Two additional swaps test the 32-bit boundary. With X at 5 billion, increasing Y from 4,294,967,295 to 4,294,967,296 moved Crust from 72 to 80 CU. Rootbit used 118 CU in both cases.

At 50B, the same AMM source averaged 206.81 CU with Crust #112, 175.27 with #117 and **158.35 with #124**. On the 12 swaps where #117 had its largest losses, #124 averaged **168.25 CU** against Rootbit’s 180.

The client uses virtual reserves in LiteSVM. Seed 42 restarts at each size. Both programs receive the same trades within a run. Trade amounts change with the reserves. These measurements cover the selected inputs and exclude token transfers.

## Original five-way benchmark · Crust #112

The original chart and video show the earlier build where Rootbit won all 100 swaps at 50B.

[Chart](results/rootbit-amm.png) · [21-second video](results/rootbit-amm.mp4) · [800 swaps](results/pool-sizes.csv) · [Five-way measurements](results/measurements.md#eight-starting-pool-sizes)

## Original 500,000-unit replay

See the [measurements and binary hashes](results/measurements.md) and raw CSVs for [Crust](results/crust.csv), [Rootbit](results/rootbit.csv), [Rattle](results/rattle.csv) and [Pinocchio](results/pinocchio.csv). Each CSV includes the Anchor baseline.

[Build and replay four implementations](#five-implementations-one-anchor-client), then [check Crust with the same runner](#reproduce-the-crust-row). The four CSVs share the same first seven columns. Run `shasum -a 256 -c SHA256SUMS` from this directory to check the packaged files.

## Will the old swap client still work?

Run `./demo.sh` from the directory containing this file. The demo builds three versions of a virtual-reserve AMM and replays the old client's transactions in LiteSVM. No wallet setup, devnet funds, Draft lease or database required.

**Both stock rewrites reject the Anchor client's swap.** The pricing math matches, but Anchor uses different instruction tags. The [Pinocchio patch](anchor-pinocchio.patch) and [Rattle patch](anchor-rattle.patch) preserve the tags, pool discriminator and tested error codes. Both leave the pricing function intact.

## Five implementations, one Anchor client

The original Anchor client sends a 24-byte instruction to the same program address in each local VM. All four ports matched the full Anchor pool after every swap and passed seven controls. At the original 500,000 units per side, Crust #112 used 11 fewer CU on each Y-to-X swap and 12 fewer on each X-to-Y swap than Rootbit, averaging **9.5% fewer CU**. Rootbit had the smallest binary.

| Implementation | Mean CU per swap | P95 CU | Max CU | Program bytes |
| --- | ---: | ---: | ---: | ---: |
| Anchor 1.2.2 | 1,617.50 | 1,620 | 1,620 | 100,008 |
| Pinocchio 0.11.2 | 319.00 | 321 | 321 | 18,120 |
| Rattle v0.4.0 | 202.50 | 204 | 204 | 6,904 |
| Rootbit v3.5 candidate, default | 121.00 | 124 | 124 | 2,392 |
| [Crust PR #112](https://github.com/Solizardking/Crust/pull/112) | 109.50 | 113 | 113 | 3,160 |

Run `PYTHON=python3.12 ./demo.sh --four-way` from this directory with Git and the build tools listed below. This builds Anchor, Pinocchio, Rattle and Rootbit. We used Python 3.12.14 and the default compiler settings from the [Rootbit v3.5 candidate](https://github.com/SrMessiSOL/rootbit/tree/ac9dcdf0facb841a473feef3faf90034e85771ff) to build the [Anchor-compatible AMM](anchor-rootbit.root).

The optional `--compact-errors --range-opt` build stopped at compile time on a custom error code. [Rootbit issue #18](https://github.com/SrMessiSOL/rootbit/issues/18) includes a 14-line example. The table reports only the default Rootbit build.

The runner uses seed 42, a 0.3% fee rounded down and fixed starting reserves. It checks the quote boundary, rejection and initialization before measuring 100 alternating swaps. Changing Rootbit's acceptance check from `>=` to `>` or Crust's rejection check from `<` to `<=` failed the exact-minimum test with error 6000.

The build strips explicit program log calls from the three upstream sources and disables Anchor's instruction-name log. The runner rejects successful calls that emit program logs in this mode. It writes one CSV per port to `target/amm/four-way/` after all checks pass. Each row includes post-swap reserves and both CU readings. P95 is the 95th sorted observation.

This local LiteSVM 0.13.1 workload measures an evolving virtual pool. Dispatch, validation and arithmetic differ across implementations. The test covers selected behavior, with no token settlement, throughput measurement or security proof. [Rootbit's finance suite](https://github.com/SrMessiSOL/rootbit/blob/ac9dcdf0facb841a473feef3faf90034e85771ff/compare/RANGE35.md) uses a different workload. The [live PR](https://github.com/0sumTX/draft-preview-demo/pull/5) uses Rootbit 3.4.0 and a fixed quote.

### Reproduce the Crust row

This section reproduces Crust #112. For #124 use the [rerun instructions](results/crust-124/README.md). The replay package contains our measurements and omits the Crust compiler, patch and binary. With an authorized checkout of [`f99701b`](https://github.com/Solizardking/Crust/tree/f99701beb8851fcf836fd1aeac731a1d006bea10), set `CRUST_DIR` to its path. After the four-way run, use the same Anchor binary and runner. We used Python 3.11.11 for Crust.

```sh
set -e
out="$PWD/target/amm"
(cd "${CRUST_DIR:?Set CRUST_DIR to the Crust checkout}" && python3 -m crustcli compile native/examples/draft_amm.crust --target sbpf-draft-amm --out "$out/crust.so")
echo "6ce56fe1ad3f5771582eb540aa8e7c1b80e4b84ca9744852a8aa74f60ef66fe2  $out/crust.so" | shasum -a 256 -c -
DRAFT_REPLAY_CSV="$out/crust.csv" cargo run --locked -- anchor "$out/four-way/anchor.so" "$out/crust.so"
```

Compare the first seven CSV columns with `target/amm/four-way/rootbit.csv`. They matched on all 100 rows. The final column is the candidate's CU. The source-compiled [PR #111](https://github.com/Solizardking/Crust/pull/111) averaged 212.5 CU before the compiler patch. The [122 CU prototype](https://github.com/Solizardking/Crust/pull/109) used a fixed, hand-assembled program.

## Original replay with logging on December 20, 2026

| Original client | Candidate | Swaps matched | Program bytes | Mean compute units per swap |
| --- | --- | ---: | ---: | ---: |
| Pinocchio | Rattle, unchanged | 100/100 | 18,432 → 7,480 | 521.50 → 422.00 |
| Anchor | Pinocchio with Anchor interface | 100/100 | 100,784 → 18,496 | 1,937.50 → 526.00 |
| Anchor | Rattle with Anchor interface | 100/100 | 100,784 → 7,592 | 1,937.50 → 426.50 |

The [runner](src/main.rs) initializes a pool with 500,000 units on each side, clones the VM and loads the candidate at the same program ID. Both copies receive the same signed local transaction. With a 0.3% fee, 1,000 in quotes 995 out. Minimums of 994 and 995 must pass. A minimum of 996, zero input, a trade that rounds to zero and repeated initialization must return the original error codes and leave the pool intact.

A fresh initialization starts 100 alternating swaps. After each trade, the runner checks the entire pool account against the expected header and independently calculated reserves. The compute figures cover those 100 swaps only. Reserve sizes affect arithmetic cost. Compare builds within the same replay.

This checks one client at a time, one pool layout and selected inputs. It uses virtual reserves. Token transfers, loader upgrades, devnet confirmation, security audits and formal proofs are outside its scope.

## Reproduce the comparison

Use a Unix shell, Rust, `cargo-build-sbf`, `curl`, `shasum`, `tar` and `patch`. Tested with Rust 1.95.0, cargo-build-sbf 3.1.14, platform tools v1.56 and LiteSVM 0.13.1.

The [demo](demo.sh) checks the SHA-256 of the [rattlec v0.4.0 archive](https://github.com/RattleSolana/rattlec/tree/f8f0eee584b57490a6821973b0a8f91bdc2fa01c), builds its compiler and AMMs, then checks both expected failures and all three passing migrations. The upstream lockfile selects Anchor 1.2.2 and Pinocchio 0.11.2. The Markdown report includes both binary hashes.

To check one rewrite after the demo, run this command from this directory. Replace the candidate with `target/amm/rattle.so` to see the instruction mismatch and a nonzero exit code.

```sh
cargo run --locked -- anchor target/amm/anchor.so target/amm/anchor-rattle.so
```

## Use a check in GitHub Actions

Check this folder into the repository as `rootbit-crust-amm-replay/`. After checkout, build both versions of the sample AMM. Add this local action before the deploy step in the same job. Paths are relative to the repo root. The runner needs Rust and Cargo. It uses no wallet, API key or devnet rent.

```yaml
- name: Check the existing swap client
  uses: ./rootbit-crust-amm-replay
  with:
    original: original.so
    candidate: candidate.so
```

The job summary shows both binary hashes and the first mismatch. A mismatch fails the step. A pass reports program sizes and mean compute per swap. For the benchmark, set `DRAFT_REPLAY_CSV` to a fresh file path in the step environment to reject successful calls with program logs and save all 100 measurements.

The runner expects the benchmark's program ID and AMM interface. For a different project, use its own client, starting accounts and expected outcomes. The replay runs locally. A separate [Draft preview](https://0tx.io/draft#github) lets reviewers try a deployed program on devnet.

The upstream [Rattle example](https://github.com/RattleSolana/rattlec/blob/f8f0eee584b57490a6821973b0a8f91bdc2fa01c/examples/amm.rt) and [Rust examples](https://github.com/RattleSolana/rattlec/tree/f8f0eee584b57490a6821973b0a8f91bdc2fa01c/benchmarks/programs) are by RattleSolana contributors under [Apache-2.0](https://github.com/RattleSolana/rattlec/blob/f8f0eee584b57490a6821973b0a8f91bdc2fa01c/LICENSE). The patches here are 0tx modifications for the Anchor client.
