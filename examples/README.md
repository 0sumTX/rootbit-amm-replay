# Draft Compare and Preview pilot

A virtual pool of 500,000 units per side quotes 995 Y for 1,000 X. A trader sets the minimum to 995. The swap must go through. A minimum of 996 must fail.

This branch runs the [pilot workflow](../.github/workflows/draft-compare.yml) when a PR into `pilot/draft-compare` changes [the sample](preview-amm.root). It verifies the published checksums and builds both revisions with the same pinned Rootbit compiler. Draft Compare checks the client's seven controls and 100 swaps in LiteSVM. The first unexpected result produces a downloadable challenge with both sources.

Only a passing same-repository PR from `demo/swap-minimum` can request a temporary devnet preview. The workflow checks the binary hash before reserving a lease and again before upload. A separate job reads the base branch to update the PR comment with the verified link. Leases expire automatically.

The devnet page identifies the deployed build. The swaps run locally with virtual balances. This exercise uses a separate sample and leaves all published Rootbit and Crust benchmark inputs unchanged.
