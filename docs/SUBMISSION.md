# DoraHacks submission: Cosign

**Track:** 1 · AI Agent Trading · HSK Chain + HSKSwap
**Repo:** https://github.com/Vendhan1512/Cosign
**Live dashboard:** https://vendhan1512.github.io/Cosign/
**Demo video:** _YouTube link_

## One line
Cosign is the AI trader that can't trade alone. Claude proposes each trade, a 2-of-2 committee countersigns it, and a vault on HSK Chain checks every signature before any token moves.

## Problem
Most AI trading agents run on a single hot key. Three things can go wrong:
- A prompt-injected model can move the money.
- A stolen key can move the money.
- If the bot is offline during a crash, the stop-loss never fires.

## What we built
- **Two-person rule, on-chain.** Every trade needs k-of-n EIP-712 countersignatures. Each one is bound to the exact route, size, output floor, expected value and policy. An Execution Guardian and an independent Risk Officer each run their own process, key and data. Claude Opus 5.5 is the strategist, and its proposals must pass both.
- **A stop-loss that needs nobody.** `stopOut()` is permissionless and reads the 30-minute TWAP. On a mainnet fork, a 1.5M WHSK single-block dump did not trigger it. The same crash held for 30 minutes did, and it was fired by a stranger.
- **Refuses to lose money on gas.** An entry needs a committee-signed positive net value after fees, price impact, the exit and gas both ways. There is also a NAV drawdown breaker and a re-entry lockout.
- **A mandate that only tightens.** The agent or the committee can make the rules stricter. Only the owner's wallet can loosen them.
- **Provable.** Every decision, including refusals, is Merkle-anchored on-chain. `pnpm verify trade <tx>` re-derives the committee signers from the raw transaction (14/14 checks).
- **It trades by itself, inside what you signed (v2.2).** The owner signs target weights on-chain once; the agent rebalances toward them autonomously, and the vault refuses any trade that moves away from those targets, so no profit claim is needed. Both committee signatures are still required. "Max 10% in HSK" in chat lets the agent *lower* a target on-chain (never raise it), and its next rebalance sells down to fit.
- **Try to break it.** 18 real attacks run from any browser, with no wallet. **18/18 blocked** on the v2.2 vault. Our own arena found a real rounding bug in the live v2 `stopOut` (a dust-sized fake trigger); v2.1+ fixes it, with a regression test that fails on v2.
- **Honest economics.**
  - The Arbitrage Radar shows that the 150–157 bps cross-venue gaps sit in $72–$159 pools, so they don't pay.
  - A 30-day backtest found a flaw in our own Guardian. Fixing it cut losses by 91%.
  - We claim safety, not profit.

## Proof on HSK mainnet (chain 177)
| | |
|---|---|
| CountersignVault v2.2 (autopilot + stop fix) | `0xBc749b8fB32D015E089f2F118Ba76Ab817D133D4` (Sourcify exact) |
| VaultFactory v2.2 | `0xd0BFa83CeD9A94DA017aC6500522Cee099F47DEF` (Sourcify exact) |
| CountersignVault v2 | `0x0728B021D518a916edC1dc7689d6fBD23d601098` (Sourcify exact + Blockscout full) |
| VaultFactory v2 | `0x564ae60993717fF696c6E261F3CD7d4Ee9c56af4` (Sourcify exact + Blockscout full) |
| Owner's 2-of-2 vault | `0x5c13500A4aD4277a13C7d774a78Cfd267A202030` (15/15 attacks blocked on mainnet) |
| Autonomous exits armed from chat (stop-loss 0.5%, take-profit 0.5%; keeper fires `stopOut()` by itself) | [`0x1e9dd75b…b597`](https://hsk.blockscout.com/tx/0x1e9dd75b4b6d6edce43b7b33181e3347e3ba07aff0eecdfd56e7bce97e2eb597) |
| Chat rule enforced on-chain (`tighten()`, daily loss 1.0 → 0.5 USDT) | [`0x39007191…88b1`](https://hsk.blockscout.com/tx/0x390071919bf2531efa5853266648ad24f847d0902cc0747efb7a3796d1a288b1) |
| **Take-profit fired by the keeper by itself** (permissionless `stopOut()`, TWAP +1.06% over cost; 0.2 WHSK → 0.016023 USDT, +0.76%) | [`0x3a8ee274…e9b5`](https://hsk.blockscout.com/tx/0x3a8ee274c1c38c3a8fbcac0ddcaa984f5e5885a5695c8957d18cd757ac54e9b5) |
| Decision anchor #2 (decisions 705–973, keeper exit included) | [`0x6a478f54…cfa8`](https://hsk.blockscout.com/tx/0x6a478f54dceeef24d3bc86cb112a36bebe979b18a51c5b456bd4dd78b611cfa8) |
| First countersigned trade (2-of-2, `verify trade` → 14/14) | [`0x6e02064a…4584`](https://hsk.blockscout.com/tx/0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584): 38 WHSK → 3.0188 USDT |
| Decision anchor #0 (475 decisions, one Merkle root) | `0x9ad3ce936fadc559d92351ff835e35f74e8696b835ba1b72ead827771f21dea7` · `pnpm verify decision 474` → VERIFIED 3/3 |
| Keeper `checkBreaker` (high-water mark) | `0x896f69019e99cb4f0fa13a7fe7b846f0ad52adcf1d16a172f13b1902ba43879e` |

**Tests:** 114 contract tests (unit, v2, 12 v2.2 allocation tests, invariants, 14 mainnet-fork) and 133 agent tests, all passing.

## How to judge it in 3 minutes
1. Open the dashboard and go to **Break it**. Switch the network to HSK Testnet (the v2.2 vault) and press **Run all 18 attacks**: 18/18 blocked. On mainnet (the v2 vault), every applicable attack is blocked.
2. Run `cd agent && pnpm verify trade <mainnet tx>`. It should report **VERIFIED**.
3. Read the verified contracts on Blockscout.

## Limits
- Unaudited, with deliberately tiny sizes.
- No funded v2.2 vault on mainnet yet: v2.2 is deployed and verified, a v2.2 vault with signed targets runs on testnet, and the funded mainnet vault (and its first autonomous rebalances) comes in the final round. The countersigned mainnet trade so far was owner-requested; the keeper's take-profit above fired by itself.
- In this deployment, the committee keys run on one host. In production they would sit in HSMs or with independent operators.
- No HSP integration.
