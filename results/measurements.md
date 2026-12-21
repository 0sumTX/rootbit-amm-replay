# Original five-way replay · Crust #112

For the December 21 follow-up, see [Crust #124 and Rootbit 3.5](crust-124/README.md).

Anchor client, virtual reserves, successful swap logging disabled. Each port starts from the same pool.
Rootbit v3.5 candidate (ac9dcdf), default build. Crust [PR #112](https://github.com/Solizardking/Crust/pull/112) (f99701b), compiled from source. LiteSVM 0.13.1.

## Eight starting pool sizes

Each row covers 100 alternating swaps. The columns for the five builds give mean compute units per swap. The last column counts swaps where each of the two leaders used fewer CU. [Per-swap data for all builds](pool-sizes.csv) includes starting units per side, inputs, minimums, both final reserves and CU. The seven controls are excluded from the averages.

| Base units per side | Crust | Rootbit | Rattle | Pinocchio | Anchor | Crust / Rootbit wins |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 500K | **109.50** | 121.00 | 202.50 | 319.00 | 1,617.50 | 100 / 0 |
| 5M | **109.50** | 121.00 | 202.50 | 319.00 | 1,617.50 | 100 / 0 |
| 50M | **109.50** | 121.00 | 202.50 | 319.00 | 1,617.50 | 100 / 0 |
| 500M | **109.50** | 121.00 | 202.50 | 319.00 | 1,617.50 | 100 / 0 |
| 5B | 130.29 | **121.00** | 202.50 | 319.00 | 1,617.50 | 37 / 63 |
| 50B | 206.81 | **176.25** | 286.58 | 513.20 | 1,811.70 | 0 / 100 |
| 500B | 209.79 | **179.37** | 290.56 | 566.50 | 1,865.00 | 0 / 100 |
| 5T | 211.68 | **180.16** | 292.95 | 569.15 | 1,867.65 | 0 / 100 |

These sizes test how sensitive the result is to the inputs. No token decimals or real-world distribution are assumed. Seed 42 restarts at every size. Each input depends on the evolving reserve, so trade sizes also change. The fee stays at 0.3%, rounded down. All four ports matched the Anchor pool after all 800 trades.

[Crust's compiler](https://github.com/Solizardking/Crust/blob/f99701beb8851fcf836fd1aeac731a1d006bea10/compiler/sbpf_draft_amm.py#L79-L86) emits a shorter calculation when both factors fit in 32 bits. At 5B, the 37 swaps where the net input and pre-trade output reserve fit were the same 37 where Crust used fewer CU.

### Repeat the comparison

Build the [four baseline programs](../README.md#five-implementations-one-anchor-client) and [Crust](../README.md#reproduce-the-crust-row) first. Check the binary hashes below. In a clean copy of the replay repo, the [optional patch](pool-size.patch) keeps the quote boundary controls at their original size and sets both reserves at fresh initialization. Run from the repo root. The final command restores the default runner.

```sh
set -e
git apply results/pool-size.patch
cargo build --locked
out=target/amm
for n in 500000 5000000 50000000 500000000 5000000000 50000000000 500000000000 5000000000000; do
  for port in crust rootbit rattle pinocchio; do
    so="$out/four-way/anchor-$port.so"
    if [ "$port" = crust ]; then so="$out/crust.so"; fi
    DRAFT_REPLAY_RESERVE=$n DRAFT_REPLAY_CSV="$out/$n-$port.csv" \
      target/debug/draft-compare anchor "$out/four-way/anchor.so" "$so"
  done
done
git apply -R results/pool-size.patch
```

For each size, the first seven CSV fields match across all four files. The last field is the port's CU. The combined CSV prepends the starting size, keeps the seven shared fields and appends all four port readings.

## Original 500,000-unit reports and binary hashes

### Anchor → pinocchio

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 18120 |
| Mean CU per swap | 1617.50 | 319.00 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `839f3206d98f3c8a02a92f2cce7760a4fc656528aee55ee5d80fe18a406fa8eb`

</details>


### Anchor → rattle

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 6904 |
| Mean CU per swap | 1617.50 | 202.50 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `a9c70c3d7cd6a5db223ca3cbb9ca2eeaa387a72ca694c6f35c875b52aa663652`

</details>


### Anchor → rootbit

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 2392 |
| Mean CU per swap | 1617.50 | 121.00 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `d031f1c1a87e5b41a365336b13504605223bce8bf974c7f686e95996278da88c`

</details>


### Anchor → crust

**Passed** · 100 swaps matched, including the full pool after every trade.

994 and 995 accepted. 996 rejected. Initialization, repeat initialization, zero input and zero output matched.

| Local replay | Original | Candidate |
| --- | ---: | ---: |
| Program bytes | 100008 | 3160 |
| Mean CU per swap | 1617.50 | 109.50 |

<details><summary>Build hashes (SHA-256)</summary>

- Original `d1915ddf8da4ecf6f66fb76537e84799469dac9ccee6139eaf0f4f7a85197eac`
- Candidate `6ce56fe1ad3f5771582eb540aa8e7c1b80e4b84ca9744852a8aa74f60ef66fe2`

</details>

