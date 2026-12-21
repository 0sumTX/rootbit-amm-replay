# Crust #124 and Rootbit 3.5 · December 21, 2026

[Request #1](https://github.com/0sumTX/rootbit-crust-amm-replay/issues/1) asked for a fresh build and replay of [Crust #124](https://github.com/Solizardking/Crust/commit/0c54468d5f9cdf54eae813989c7001ec9ca0093d). We kept the [default Rootbit 3.5 candidate](https://github.com/SrMessiSOL/rootbit/tree/ac9dcdf0facb841a473feef3faf90034e85771ff) fixed. Both builds passed seven controls. The Rust Anchor client in LiteSVM 0.13.1 and a second replay in Python with solders 0.29.0 agreed on the CU readings for all 802 swaps.

**Crust used fewer CU on 773 swaps and tied on 29.** Its binary was 4,744 bytes. Rootbit's binary was 2,392 bytes. We counted 800 trades across eight equal starting balances, then two separate first trades with X fixed at 5 billion. The [summary](summary.csv) includes each run. [Individual swaps](swaps.csv) include the input, minimum, expected post-trade reserves and measured compute units. Columns for [#112](https://github.com/Solizardking/Crust/pull/112) and [#117](https://github.com/Solizardking/Crust/pull/117) preserve earlier measurements.

## The 50B challenge

The largest losses for Crust #117 against Rootbit were on swaps 1, 3, 9, 13, 31, 41, 63, 69, 73, 89, 97 and 99. The challenge was to beat Rootbit's total on those swaps while preserving #117's full-run average or improving it.

| Metric | Rootbit | Crust #117 | Crust #124 |
| --- | ---: | ---: | ---: |
| Total CU, selected 12 | 2,160 | 2,256 | **2,019** |
| Mean CU, selected 12 | 180.00 | 188.00 | **168.25** |
| Mean CU, all 100 | 176.25 | 175.27 | **158.35** |

The same AMM source was used for both Crust builds. The client resets seed 42 for each pool size and alternates directions. Trade amounts depend on the evolving balances. This test measures compute units on a virtual AMM and excludes token transfers, deployment and transaction latency.

## Reproduce all 802 comparisons

1. From the repository root, check the files with `shasum -a 256 -c SHA256SUMS`. Follow the [four-way build instructions](../../README.md#five-implementations-one-anchor-client) to produce the Anchor and Rootbit binaries.
2. Set `CRUST_DIR` to an authorized checkout of Crust at the revision below. We used Python 3.11.11. Run the following commands from the replay repository root.

```sh
set -eu
out="$PWD/target/amm"
test "$(git -C "$CRUST_DIR" rev-parse HEAD)" = 0c54468d5f9cdf54eae813989c7001ec9ca0093d
(
  cd "$CRUST_DIR"
  python3.11 -m crustcli compile native/examples/draft_amm.crust --target sbpf-draft-amm --out "$out/crust-124.so"
)
bash results/crust-124/replay.sh
```

The [script](replay.sh) verifies all three binary hashes before running the [client](../../src/main.rs). It applies the [equal-pool patch](../pool-size.patch) and [boundary patch](one-unit.patch) separately to a temporary copy. Each run checks the controls and full pool state. The script compares the instruction fields, reserves and both CU readings to the published rows. For the two asymmetric pools only the first swap counts. It leaves raw CSVs and reports under `target/amm/replay.*`.

The rebuilt Crust binary matched the requested SHA-256 of `c30498e7d726846a1e931466e968a7621089cec0ffe44e4b5df8890a5612f56c`. The AMM source hash was `f119f262a86655d016ce50a9c1b8d9cbcbc813d09d890942601f3fe4356d03b1`.
