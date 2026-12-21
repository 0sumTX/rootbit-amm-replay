# Draft Compare and Preview pilot

The demo AMM quotes swaps on the net input after a 0.3% fee. It also credits only the net amount to the input reserve. That second calculation drops the fee from the books. For a 1,000 X swap, a trader receives the correct 995 Y but the pool records 997 X of the 1,000 X it took in.

The [pilot workflow](../.github/workflows/draft-compare.yml) checks pushes to the head of [PR #3](https://github.com/0sumTX/rootbit-crust-amm-replay/pull/3). It verifies the PR, builds the published reference and the proposed AMM with the same Rootbit compiler, and checks the full pool state. The reference is pinned to [the original benchmark](https://github.com/0sumTX/rootbit-crust-amm-replay/blob/e3e333bce30a9893166911a1567d507a36581549/anchor-rootbit.root).

A failing replay produces a runnable challenge. A passing replay can publish the exact checked binary to a temporary devnet lease. The comment job uses code from the pilot base branch. The program preview identifies the build. The tests use virtual reserves in LiteSVM and move no tokens.

The example is isolated from the published benchmark. It makes no comparison between compilers.
