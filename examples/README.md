# The trader got the right amount. The pool was short 3 X.

[Watch the 20-second replay](#watch-the-replay) · [See the fix](https://github.com/0sumTX/rootbit-crust-amm-replay/commit/f27af77d516a519ea1b82b333da447ac1fb234d7) · [Reproduce the result](https://github.com/0sumTX/rootbit-crust-amm-replay/pull/3#issuecomment-7925599663)

A trader pays 1,000 X and receives the promised 995 Y. The pool keeps a 3 X fee, so it calculates the payout using 997 X. It still needs to record all 1,000 X.

**Draft Compare caught the bug** by checking the balance after the swap. The [broken code](https://github.com/0sumTX/rootbit-crust-amm-replay/blob/2d0378f0a57957415fad292e963ed93a8df5781e/examples/preview-amm.root#L25-L40) added only 997 X to the pool. The [fixed code](preview-amm.root#L25-L41) adds all 1,000 X in either direction.

| Same trade | Trader receives | Pool starts with | Pool ends with |
| --- | ---: | ---: | ---: |
| Broken | 995 Y | 500,000 X | 500,997 X |
| Fixed | 995 Y | 500,000 X | 501,000 X |

**Draft Preview deployed the fixed code** to Solana devnet. We verified the deployed bytes and simulated the swap in both directions. These simulations used virtual balances. No tokens moved.

## Watch the replay

<img src="fee-replay/replay.gif" width="580" alt="The trader receives 995 Y both times. Draft Compare flags a missing 3 X fee before the fix. After the fix the pool ends at 501,000 X and all 100 swaps match.">

To step through the recorded results at your own pace, download [index.html](fee-replay/index.html) and open it in a browser. The replay works offline. The links to GitHub and devnet use the network.

## Check the evidence

- Read the [failed balance check](fee-replay/mismatch.md) from the broken version. It shows that both transactions succeeded.
- Inspect the [100 swaps](fee-replay/swaps.csv) from the fixed version. Each row shows the balances after one more trade against the [reference](https://github.com/0sumTX/rootbit-crust-amm-replay/blob/e3e333bce30a9893166911a1567d507a36581549/anchor-rootbit.root). This sequence starts fresh after the seven initial checks.
- [View the deployment](https://0tx.io/draft/p/AyoVvRdWhEx8PJckteaEo9XxhxvHhku4S54negi3AuDx) or [verify the build](https://0tx.io/draft/v1/programs/AyoVvRdWhEx8PJckteaEo9XxhxvHhku4S54negi3AuDx/verify) through Dec 28, 2026 at 20:27 UTC.

We deliberately added the bug for [PR #3](https://github.com/0sumTX/rootbit-crust-amm-replay/pull/3). We ran the replay and deployment locally because GitHub Actions didn’t start. The published Rootbit and Crust benchmarks are unchanged.
