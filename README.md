<div align="center">

# Cosign

### The AI trader that can't trade alone.

*A bank trader can't move money until risk **cosigns**. Here, no trade moves a token until it carries **two** independent signatures.*

**An autonomous AI trading agent for HSKSwap whose every trade needs a second and third signature, from an independent committee, checked by the vault on HSK Chain.**

[![HSK Chain mainnet](https://img.shields.io/badge/HSK%20Chain-mainnet%20live-3dd6a3)](https://hsk.blockscout.com/address/0x5c13500A4aD4277a13C7d774a78Cfd267A202030)
[![verify trade](https://img.shields.io/badge/verify%20trade-14%2F14-3dd6a3)](#verify-it-yourself-in-3-minutes)
[![attacks](https://img.shields.io/badge/attacks%20blocked-18%2F18%20(v2.2)-3dd6a3)](#verify-it-yourself-in-3-minutes)
[![v2.2](https://img.shields.io/badge/v2.2%20autopilot-live%20on%20mainnet-3dd6a3)](#new-in-v22-it-trades-by-itself-inside-what-you-signed)
[![tests](https://img.shields.io/badge/tests-247%20passing-6cb4ff)](#tested)
[![contracts](https://img.shields.io/badge/contracts-Sourcify%20exact%20%2B%20Blockscout-6cb4ff)](#deployments)

**[Live dashboard](https://vendhan1512.github.io/Cosign/)** · **[Try to break it](https://vendhan1512.github.io/Cosign/?run=1#break)** · **[The mainnet trade](https://hsk.blockscout.com/tx/0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584)** · **[Deployments](docs/DEPLOYMENTS.md)**

*HSK Chain Horizon Hackathon (Seoul) · Track 1: AI Agent Trading*

</div>

---

## The problem nobody else solves

Putting trading rules in a vault is the right first step: caps, slippage floors, stop-losses the model cannot argue with. But in a guardrailed vault **one key still decides every trade.** If that key leaks, or the model is prompt-injected, or the strategy has a bug, the attacker gets the agent's whole allowance: every trade the rules permit, as fast as the cooldown allows, into whatever the market is doing.

Banks solved this decades ago with the **two-person rule**: the trader proposes, risk countersigns, and the books refuse anything unsigned.

**Cosign puts the two-person rule on-chain.**

```
   AI agent ──proposes──► Execution Guardian ──signs──► Risk Officer ──co-signs or vetoes──► CountersignVault ──► HSKSwap
  (key #1, can           (key #2, re-prices           (key #3, stricter limits,          (checks k-of-n EIP-712
   only submit)           at the live quote)            optional Claude veto)               signatures + the mandate)

                            Owner (hardware wallet): sets the mandate, picks the committee, pauses, withdraws.
```

The agent's key **cannot sign its own trades.** The vault accepts a trade only with *k* of *n* EIP-712 permits from distinct committee members. Each permit binds the exact route, size, output floor, edge claim, expected value, prediction hash and policy hash. Change the rules or the committee, and every outstanding permit dies.

## New in v2.2: it trades by itself, inside what you signed

A two-key vault that never trades proves little. Until v2, every autonomous entry needed a committee-signed **positive expected profit after both fees and gas**, and on HSKSwap's thin pools a 3–5 USDT trade almost never clears that bar, so the committee (correctly) refused nearly everything. v2.2 adds a fourth strategy tier that does not depend on predicting profit:

- **Tier D, allocation.** The owner signs **target weights** on-chain once (`setTargets`), for example WBTC 35% · WETH 30% · WHSK 15% · cash 20%, with a ±5% drift band. The agent rebalances toward them **by itself**. The vault values everything at the pool TWAP and **refuses any trade that moves away from the owner's targets**: a buy only while the asset is below `target − band`, never past the target; a sell only while it is above `target + band`, never below it. No profit claim is needed, because the trade can only do what the owner signed. **Both committee signatures are still required**, and every other limit (cap, cooldown, daily loss, exposure, drawdown breaker, TWAP floor) still applies.
- **Chat leads to behavior.** "Max 10% in HSK" in Mission Control becomes `tightenTargets()`: the agent (or a committee member) may **lower** a target on-chain, never raise one; raising needs the owner's wallet. The agent's next rebalance then sells HSK down to fit. The whole loop is a contract test: `test_Allocate_ChatLowersTarget_NextTradeSellsDown`.
- **The AI can only cut.** Claude, as the Risk Officer, can veto a rebalance's timing (for example while the pool is dislocated from the exchanges), but nothing it says can raise exposure.

**Found by our own arena, fixed in v2.1+.** Firing the attacks at the live v2 vault exposed a real bug: `stopOut()` judged its trigger on the *slice* being sold, so a stranger could sell a dust amount of a flat position and rounding made it pass as a stop or take-profit. Value at risk was dust, but a fake "stop" also sets the 1-hour re-entry lockout. v2.1+ judges the trigger on the whole position; `test_StopOut_DustSliceOfFlatPositionIsRefused` fails on v2 and passes now.

**v2.2 on HSK mainnet** (both Sourcify exact match): implementation [`0xBc749b8f…D133D4`](https://hsk.blockscout.com/address/0xBc749b8fB32D015E089f2F118Ba76Ab817D133D4), factory [`0xd0BFa83C…F47DEF`](https://hsk.blockscout.com/address/0xd0BFa83CeD9A94DA017aC6500522Cee099F47DEF). A v2.2 2-of-2 vault with signed targets runs on testnet ([`0x6Cc72328…7F76`](https://testnet-explorer.hskchain.net/address/0x6Cc7232846F6A85d596d2406D95b1b1325Da7F76)); the funded mainnet v2.2 vault is created for the final round (see Honest limits).

## Proof on HSK Chain mainnet

Real money, a real vault, real HSKSwap pools: all verifiable on [Blockscout](https://hsk.blockscout.com/address/0x5c13500A4aD4277a13C7d774a78Cfd267A202030).

| | What happened | Transaction |
|---|---|---|
| 🏦 | The owner creates a **2-of-2 committee vault** from their own wallet | [`0x50e4f0c4…0100`](https://hsk.blockscout.com/tx/0x50e4f0c427e15efe34ffab430705d186f50b5301354dfebecec97b846d560100) |
| 💧 | The owner deposits 75 HSK as WHSK; the vault books its cost at the 30-minute TWAP | [`0xd186b87c…f864`](https://hsk.blockscout.com/tx/0xd186b87c6e84e10b88b09662585141c917075c64702da84cb70bcf5195e8f864) |
| 🌳 | **705 decisions** (every refusal included) committed in two Merkle roots | [`0x9ad3ce93…dea7`](https://hsk.blockscout.com/tx/0x9ad3ce936fadc559d92351ff835e35f74e8696b835ba1b72ead827771f21dea7) · [`0xe22155fb…7c`](https://hsk.blockscout.com/tx/0xe22155fb30fea8d90d302f9b897189c8ff179e4da6bef5b614bba83ebfd01d7c) |
| 📈 | The keeper records the NAV high-water mark for the drawdown breaker | [`0x896f6901…879e`](https://hsk.blockscout.com/tx/0x896f69019e99cb4f0fa13a7fe7b846f0ad52adcf1d16a172f13b1902ba43879e) |
| ✍️ | **First countersigned trade.** The owner says *"rebalance 50% to USDT"*; the agent proposes it; the **Guardian and the Risk Officer both sign**; the vault executes 38 WHSK → **3.0188 USDT** (committee floor 3.0112) | [`0x6e02064a…4584`](https://hsk.blockscout.com/tx/0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584) |
| 💬 | **Plain words → on-chain rule.** The owner types *"stop for the day after losing 0.5 USDT"* in Mission Control and signs in; the agent applies it with `tighten()` and the vault now enforces a 0.5 USDT daily loss stop (was 1.0). The agent can only tighten, never loosen | [`0x39007191…88b1`](https://hsk.blockscout.com/tx/0x390071919bf2531efa5853266648ad24f847d0902cc0747efb7a3796d1a288b1) |
| 🎯 | **Autonomous exits armed.** The owner types *"take profit 0.5% and stop loss 0.5%"*; the agent tightens the vault (stop-loss 3% → 0.5%, take-profit off → 0.5%). When the pool's 30-minute TWAP crosses either line, the keeper fires the permissionless `stopOut()` and the vault sells on its own: no human, no click | [`0x1e9dd75b…b597`](https://hsk.blockscout.com/tx/0x1e9dd75b4b6d6edce43b7b33181e3347e3ba07aff0eecdfd56e7bce97e2eb597) |
| 🤖 | **Take-profit fired by itself, no human.** The exits armed from chat paid off: the pool's 30-minute TWAP rose 1.06% over the position's cost, the keeper called the permissionless `stopOut()` and the vault sold 0.2 WHSK → **0.016023 USDT** (realized **+0.76%**, `StopExecuted` kind = take-profit). No committee signature is needed for an exit the vault itself has verified | [`0x3a8ee274…e9b5`](https://hsk.blockscout.com/tx/0x3a8ee274c1c38c3a8fbcac0ddcaa984f5e5885a5695c8957d18cd757ac54e9b5) |
| 🌳 | The keeper's decision, and every decision since, committed on-chain: decisions **705–973** in one Merkle root | [`0x6a478f54…cfa8`](https://hsk.blockscout.com/tx/0x6a478f54dceeef24d3bc86cb112a36bebe979b18a51c5b456bd4dd78b611cfa8) |
| 🛡️ | **Attacks** fired at the live vault (stolen agent key, forged committee, route swap, drain, takeover…): **every applicable one blocked** by the contract's own reverts. On 1 Dec the vault's real take-profit was live (+1.06% on the TWAP), so the "fake stop" row correctly showed *N/A*: anyone may fire a real trigger (and the keeper then did) | [run them yourself](https://vendhan1512.github.io/Cosign/?run=1#break) |
| 🔧 | **v2.1 security fix + v2.2 autopilot deployed** and verified (Sourcify exact match) | [`0xaa2694c8…de78`](https://hsk.blockscout.com/tx/0xaa2694c8425d4330f758adb3860fe7fecd157deecae65892c958e9707c65de78) · [`0xfe8912bd…3812`](https://hsk.blockscout.com/tx/0xfe8912bd417953a57d134cea0fe05b482312cb0a008029ee35f5e5a27b8b3812) |

## Verify it yourself in 3 minutes

**1. Try to break it. No wallet, no gas.** Open **[the Break-It Arena](https://vendhan1512.github.io/Cosign/?run=1#break)**. Your browser fires 18 real attacks with `eth_call` and shows the vault's revert for each. Against the v2.2 vault (switch the network to HSK Testnet): **18/18 blocked**. Against the older mainnet v2 vault, the three v2.2-only rows are shown as *v2.2 only*, never counted:

| Attack | Vault says |
|---|---|
| Agent signs its own permit (stolen agent key) | `InvalidPermit` |
| Agent submits with no countersignature | `NotEnoughSignatures(0, 2)` |
| Attacker forges a committee | `InvalidPermit` |
| Outsider or Guardian submits a permit | `NotAgent` |
| Permit signed under the old policy | `PolicyMismatch` |
| Expired permit | `PermitExpired` |
| Route swapped after signing | `PathMismatch` |
| Agent withdraws, rewrites the mandate, replaces the committee or takes ownership | `NotOwner` |
| Agent loosens a limit 10× | `NotTighter` |
| Fake stop-loss on a healthy position | `StopNotTriggered` / `NotEnoughTracked` |
| Dust stop-out to fake a trigger (v2 bug, fixed) | `NotEnoughTracked` / `StopNotTriggered` |
| Agent raises its own target weight | `NotTighter` |
| Agent rewrites the owner's target weights | `NotOwner` |

**2. Verify the mainnet trade from raw chain data**, in your browser at **[#verify](https://vendhan1512.github.io/Cosign/?verify=0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584#verify)** (paste any trade hash) or from the CLI:
```bash
cd agent && pnpm verify trade 0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584
```
```
PASS  transaction succeeded              block 30722641
PASS  target is a Countersign factory vault
PASS  call is vault.execute
PASS  sender was the vault's agent
PASS  permit policy = vault policy (block-1)
PASS  path hash matches the route
PASS  every signer was on the committee  0x2697…6E29, 0xE278…ac5D
PASS  signers are distinct               2 distinct
PASS  threshold met (2-of-2)             2 signatures
PASS  the agent did not sign its own permit
PASS  TradeExecuted emitted by the vault
PASS  event tradeId = permit tradeId
PASS  fill >= the committee's minOut     3018754 >= 3011207
PASS  expected value committed on-chain
VERIFIED — 14/14 checks passed
```
It recovers both committee signers from the EIP-712 permit inside the transaction. Nothing is taken on trust from our database.

**3. Verify any decision, refusals included.** `VAULT=0x5c13…2030 pnpm verify decision 474` re-hashes the decision, finds the anchored Merkle root on-chain and checks the proof: **VERIFIED 3/3.**

## Why it's different

| If this happens… | A guardrailed vault | **Cosign** |
|---|---|---|
| The agent's key leaks | The attacker trades the full allowance within the caps | **Cannot trade at all.** The agent key alone fails `NotEnoughSignatures` |
| The model is prompt-injected | Bad trades go through as long as they fit the caps | Two independent processes re-price it at the live quote; the Risk Officer runs **stricter limits** and can veto |
| The agent and its server go offline mid-crash | The stop-loss waits for a keeper or for the agent | `stopOut()` is **permissionless**: anyone can fire it, on the 30-min TWAP, with a TWAP-anchored floor |
| A whale wicks the pool for one block | The spot-priced stop fires into the wick | A one-block 1.5M WHSK dump does **not** trigger the TWAP stop (mainnet-fork test); the same crash held 30 minutes does |
| A trade can't pay its own gas | It goes through and bleeds | Entries must carry a **committee-signed positive expected value after both fees, impact, exit and gas** |
| The operator edits the history afterwards | Off-chain logs can be rewritten | Every decision is hashed and **Merkle-anchored**; any one re-verifies against the chain |
| The owner wants it safer *now* | A new config, a redeploy, or trust | Say it in Mission Control; the agent applies **stricter-only** changes via `tighten()` / `tightenTargets()`; looser ones need the owner's wallet |
| The agent must trade without a profit story | It trades anything inside the caps | **Tier D** can only move the portfolio *toward the owner's signed target weights*; the vault refuses everything else |

## What the track asks for, and where Cosign does it

| Requirement | Cosign |
|---|---|
| **Monitor markets & on-chain data** | Every 30 s: HSKSwap spot, 30-min TWAP, depth and price impact at size, pool flow, plus a reference median from HashKey Global, Gate, MEXC, Coinbase and the APRO oracle. A Data Reliability Engine rejects stale, crossed, wide or outlier books, and returns **WAIT** when no reliable reference exists |
| **Identify signals & execute autonomously** | Four tiers: **A** cycle arbitrage, **B** spread reversion (HSKSwap vs the exchange median), **C** mean reversion with a **sworn prediction** (target, invalidation, probability; committed on-chain, graded later with a Brier score), and **D** autonomous rebalancing toward the owner's signed target weights (v2.2). The **Claude** strategist may take, shrink or skip a candidate, never enlarge it |
| **Arbitrage & spreads in real time** | An Arbitrage Radar prices every HSK venue (HSKSwap, Hyperindex, WoofSwap, WETH triangles) at executable size and after gas. Live finding: 150–157 bps gaps exist, but the side pools hold $72–$159, so every route loses before gas. **The agent says so instead of pretending** |
| **Strict risk controls & stop-loss** | Enforced by the vault: per-trade cap, daily volume, daily loss stop (exits still allowed), exposure per asset, cooldown, TWAP slippage floor, minimum edge, permissionless TWAP stop-loss and take-profit, NAV drawdown breaker, 1 h re-entry lockout, mandate expiry, pause, revoke. **Plus the 2-of-*n* committee in front of all of it** |
| **Conversational interface** | **Mission Control**: "How are we doing?", "Why aren't you trading?", *"What if I buy 5 USDT of BTC now?"* (runs the real Guardian in dry-run), *"Low risk, only ETH and BTC, stop loss 2%"* or *"max 10% in HSK"* (a diff card the owner confirms; stricter changes are applied on-chain by the agent), and **Rebalance to USDT** (owner request → committee-signed exit) |
| **Built on HSK Chain + HSKSwap** | Mainnet vault, factory and implementation verified (Sourcify exact match and Blockscout); every swap goes through HSKSwap SwapRouter02; every TWAP comes from HSKSwap's own pools |

## Mission Control and the dashboard

The **[dashboard](https://vendhan1512.github.io/Cosign/)** is built to be played with, not just read:

- **Vault Pour.** Your vault drawn as a glass jar filled with its live holdings. Drag through the scenes: deposit, a sealed trade, a stop-loss that converts the position, the breaker slamming the lid.
- **Seal Stage.** An envelope travels from the agent to the Guardian to the Risk Officer to the vault, collecting wax seals, or gets knocked off with the vault's real revert.
- **Autopilot.** Target vs actual weights (valued at the vault's own TWAP), the drift band, and every autonomous rebalance the agent journaled.
- **Break-It Arena.** The 18 live attacks above, as projectiles hitting the vault.
- **Decision heartbeat.** Every tick the agent journals, with WAIT streaks grouped and every Guardian check one click away.
- **Markets and arbitrage radar.** Live gaps against the exchange median, with hover history.
- **Track record and refusal ledger.** The funnel from market ticks to proposals to refusals to executions, and, for every proposal the committee turned down, **who refused it and which check failed** (live: 59 AI proposals, 55 refused by the Execution Guardian, mostly because a 3 USDT trade can't pay its own gas). Every executed trade has a one-click *verify*. **Were the refusals right?** Each refused opportunity is graded counterfactually: bought at its own entry, sold when its own horizon ends, after both fees and gas. The vault is also compared with simply holding the deposit (currently −0.17%, the cost of the owner's rebalance; reported either way).
- **Verify any trade.** The 14 checks of `pnpm verify trade`, run from your browser: it recovers the committee signers from the EIP-712 permit and checks them against the vault at the block before. No wallet, no server of ours.
- **Mission Control.** Chat with the agent; sign in with your wallet (a signature only, no gas) to apply changes or request a rebalance.

Run locally, it talks to the live agent. On GitHub Pages it shows a published snapshot of the same data.

## How a trade happens

```mermaid
sequenceDiagram
    autonumber
    participant M as HSKSwap + reference venues
    participant A as Agent (key #1)
    participant G as Execution Guardian (key #2)
    participant R as Risk Officer (key #3)
    participant V as CountersignVault
    participant S as HSKSwap
    M->>A: quotes, TWAP, depth, reference median
    A->>A: reliability check → candidates → Claude strategist → sworn prediction
    A->>G: proposal (intent only: tier, asset, side, size)
    G->>G: re-derive every price, 20+ checks, expected value after gas
    G->>R: EIP-712 permit + signature
    R->>R: stricter limits, concentration, optional Claude veto
    R-->>A: co-signature (or REJECT with reasons)
    A->>V: execute(permit, signatures sorted by signer)
    V->>V: k-of-n distinct committee signers, policy hash, path hash, TWAP floor, mandate
    V->>S: exactInput through SwapRouter02
    V-->>A: TradeExecuted(tradeId) — then journaled and Merkle-anchored
```

## Tested

**247 tests**, all passing:

- **114 contract tests** (Foundry): unit tests, v2 committee tests, **12 v2.2 allocation tests** (no trade away from the owner's targets, no overshoot, both signatures still required, chat-lowered target → next trade sells down, only the owner raises a target), the dust stop-out regression, invariants with a liveness check, and **14 against the real HSKSwap pools on a mainnet fork** (TWAP stop vs one-block wick, TWAP floor vs a worthless `minOut`, breaker, re-entry lockout).
- **133 agent tests** (Vitest): reliability engine, candidates, the rebalance planner and the chat → target-weights parser, Guardian and Risk Officer, transaction-manager recovery, copilot, owner sessions and requests, Merkle evidence, track record.

Every scenario from the design document has a named test:

| Scenario | Behaviour | Proof |
|---|---|---|
| False opportunity (stale quote) | Stale, wide, crossed or outlier sources excluded; no reliable reference → WAIT | `engine.test.ts` "Scenario 1" |
| Low liquidity | Impact above the limit → REJECT; the Risk Officer is stricter (30 vs 50 bps) | `guardian.test.ts` "Scenario 2", `v2.test.ts` |
| Slippage moves before execution | TWAP floor + router minimum → revert, never a silent bad fill | `test_Revert_RouterMinOutWhenMarketMoves`, fork `TwapFloorRejectsWorthlessMinOut` |
| Duplicate submission | Blocked locally and on-chain (`usedTradeIds`) | `phase5.test.ts` "Scenario 4", `test_Attack_ReplayTradeId` |
| AI exceeds its mandate | Guardian REJECT; vault `TradeTooLarge` | `guardian.test.ts` "Scenario 5", `testFuzz_CapAlwaysEnforced` |
| Daily loss limit | Entries stop, exits continue, UTC reset | `test_DailyLoss_BlocksEntries_AllowsExits_ResetsNextDay` |
| Strategy deteriorates | Circuit breaker pauses or tightens; NAV drawdown breaker on-chain | `phase5.test.ts` "Scenario 7", `test_Breaker_*` |
| Owner revokes the agent | `setAgent(0)`; permissionless stops keep working | `test_StopLoss_WorksWithAgentRevokedAndVaultPaused` |
| RPC failure | Market REJECT, no state changes, reconcile before resuming | `engine.test.ts` "Scenario 9" |
| Prediction is wrong | Graded INVALIDATED (write-once); exit; Brier tracked apart from P&L | `phase5.test.ts` grading tests |
| Agent tries to drift from the owner's allocation | Vault `OffTarget`; Guardian and Risk Officer refuse first | `Allocation.t.sol`, `allocation.test.ts` |
| Owner says "max 10% in HSK" | Agent lowers the target on-chain; next rebalance sells down; raising needs the owner | `test_Allocate_ChatLowersTarget_NextTradeSellsDown` |

## What the backtest taught us

30 days of real HSKSwap swaps (2,750) and exchange candles, replayed through the live rules, **nothing tuned**:

| Policy | WHSK | WETH | WBTC | Total (USDT) |
|---|---|---|---|---|
| Rules alone (no gate) | −1.82 | −2.81 | −2.38 | **−7.00** |
| First Guardian (valued entries at full gap convergence) | −0.80 | −1.80 | −1.72 | **−4.32** |
| **Fixed Guardian (values entries at the strategy's own half-gap exit)** | **−0.07** | **+0.08** | **−0.64** | **−0.63** |

The replay found a real flaw: the first Guardian assumed the whole gap would close, while the strategy only targets half of it, so it approved trades whose own target couldn't pay two pool fees plus gas. After the fix the committee refuses about 99% of candidates and **cuts losses by 91%**. That is not a profitable edge, and we don't claim one. It shows the committee refuses trades that can't pay for themselves. Full write-up: [research/backtest.md](research/backtest.md). Venue measurements: [research/pools.md](research/pools.md).

## Deployments

**HSK Chain mainnet (177).** The contracts keep their technical name, `CountersignVault`, and every permit is signed under the EIP-712 domain `"Countersign"`. Cosign is the product built on them.


| Contract | Address | Verification |
|---|---|---|
| **CountersignVault v2.2 implementation (autopilot)** | [`0xBc749b8fB32D015E089f2F118Ba76Ab817D133D4`](https://hsk.blockscout.com/address/0xBc749b8fB32D015E089f2F118Ba76Ab817D133D4) | Sourcify exact |
| **VaultFactory v2.2** | [`0xd0BFa83CeD9A94DA017aC6500522Cee099F47DEF`](https://hsk.blockscout.com/address/0xd0BFa83CeD9A94DA017aC6500522Cee099F47DEF) | Sourcify exact |
| Owner vault, 2-of-2 committee (v2, holds the mainnet trade history) | [`0x5c13500A4aD4277a13C7d774a78Cfd267A202030`](https://hsk.blockscout.com/address/0x5c13500A4aD4277a13C7d774a78Cfd267A202030) | factory clone |
| CountersignVault v2 implementation | [`0x0728B021D518a916edC1dc7689d6fBD23d601098`](https://hsk.blockscout.com/address/0x0728B021D518a916edC1dc7689d6fBD23d601098) | Sourcify exact + Blockscout full |
| VaultFactory v2 | [`0x564ae60993717fF696c6E261F3CD7d4Ee9c56af4`](https://hsk.blockscout.com/address/0x564ae60993717fF696c6E261F3CD7d4Ee9c56af4) | Sourcify exact + Blockscout full |
| HSKSwap SwapRouter02 (used) | [`0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3`](https://hsk.blockscout.com/address/0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3) | HSKSwap |

Roles: agent `0x1709…bEA7` · Execution Guardian `0xE278…ac5D` · Risk Officer `0x2697…6E29` · owner `0xF996…558E` (ownership moved from `0x5bb8…4208` by `transferOwnership` + `acceptOwnership` on 30 Nov).

**HSK Chain testnet (133), v2.2:** implementation [`0xE040…64B7`](https://testnet-explorer.hskchain.net/address/0xE040946967Ea2b330B988Fa691704fFd1CC664B7), factory [`0x2153…7704`](https://testnet-explorer.hskchain.net/address/0x2153f5b6279f0f3694c2F9aCF79E6c47fc657704), 2-of-2 vault with signed targets [`0x6Cc7…7F76`](https://testnet-explorer.hskchain.net/address/0x6Cc7232846F6A85d596d2406D95b1b1325Da7F76) (18/18 attacks blocked).

**HSK Chain testnet (133), v2:** implementation [`0xC536…2D4B`](https://testnet-explorer.hskchain.net/address/0xC5364E26d793e9745F095018B7288b8ED3112D4B), factory [`0xFe19…5779`](https://testnet-explorer.hskchain.net/address/0xFe19ba9E01aeE243869DfBEFA7B423B13F645779), 2-of-2 vault [`0xC425…03A1`](https://testnet-explorer.hskchain.net/address/0xC425Bd94c290F5968CA2a2F10B8092c6152F03A1). There, with real transactions: the agent's self-signed permit was refused (`InvalidPermit`), the Guardian alone was refused (`NotEnoughSignatures(1, 2)`), and the committee-signed trade executed ([`0x4cbbc0e4…c24f`](https://testnet-explorer.hskchain.net/tx/0x4cbbc0e4a64e95505e3fd92ba43a6f25ed84e04df47d432d95852bd5ea65c24f)).

Every address and transaction: [docs/DEPLOYMENTS.md](docs/DEPLOYMENTS.md). The v1 deployment is kept there for the record.

## Run it

```bash
pnpm install
cd contracts && forge test && cd ..           # 114 contract tests (fork tests need network access)
pnpm --filter @countersign/agent test         # 133 agent tests

# three processes, three keys — each refuses to start if it can see another role's key
pnpm --filter @countersign/agent guardian     # terminal 1: Execution Guardian (GUARDIAN_PK)
pnpm --filter @countersign/agent risk         # terminal 2: Risk Officer (RISK_OFFICER_PK)
pnpm --filter @countersign/agent agent        # terminal 3: agent (AGENT_PK), dashboard at http://localhost:8787
```

`AGENT_MODE=live` and `VAULT=0x…` turn on trading; without them the agent runs the full loop in **shadow mode** and never sends a transaction. Owners create vaults, deposit, sign target weights, pause, revoke and withdraw from the Owner Console in their own wallet (`node tools/owner-console/serve.mjs`, then open http://127.0.0.1:8080/tools/owner-console/; it serves only the console and the public deployment records). Cosign never sees the owner's key.

## Architecture

```
contracts/   Solidity 0.8.26 · Foundry
             CountersignVault — k-of-n EIP-712 permits, mandate, TWAP floors, permissionless stops,
                                drawdown breaker, re-entry lockout, tighten-only, Merkle anchoring,
                                v2.2 owner-signed target weights (tier D allocation)
             VaultFactory     — EIP-1167 clones, one vault per owner
agent/       TypeScript · viem · Claude
             market data → Data Reliability Engine → rebalance planner (D) + candidates (A/B/C) → strategy filter
             → Claude strategist (take/shrink/skip) → sworn prediction → Execution Guardian
             → Risk Officer (optional Claude veto) → tx manager (reconcile-first) → keeper
             → strategy health → Merkle anchoring · Mission Control copilot · `verify` CLI
ui/          React 19 · TypeScript · Tailwind v4 · Motion · shadcn-style components
web/data/    published snapshot read by GitHub Pages
tools/       owner console (create vault, deposit, pause, revoke, withdraw)
research/    venue measurements and the 30-day backtest
```

## Honest limits

- **Unaudited hackathon code.** Mainnet sizes are deliberately tiny.
- **No funded v2.2 vault on mainnet yet.** v2.2 is deployed and verified, and a v2.2 vault with signed targets runs on testnet; the owner withdrew the v2 vault's funds on 30 Nov and the funded mainnet v2.2 vault, and with it the first autonomous mainnet rebalances, comes in the final round. Everything about the rebalance path is covered by contract, fork and agent tests, not yet by a mainnet transaction.
- **The countersigned mainnet trade so far was requested by the owner;** the autonomous mainnet action so far is the keeper's take-profit (an exit, tiny size). Under v2, the committee refused every autonomous entry because a 3–5 USDT trade can't pay its own gas (about $0.0125 per swap at 500 gwei) on a profit basis; tier D exists because of that finding. Every refusal is in the anchored journal.
- **v2.2 is close to the 24,576-byte contract limit** (24,465 bytes, built with `optimizer_runs = 1`).
- In this deployment the three keys run as separate processes on one machine. In production the committee belongs in HSMs or with independent operators; the owner can rotate it at any time.
- HSKSwap's liquidity is a star around USDT, so on-chain cycle arbitrage (Tier A) is dormant, and spread trades (Tier B) carry price risk between entry and exit.
- **We claim no profit.** We claim the AI cannot act alone, and that every claim it makes is committed and checkable.
- HSP (Track 2) is not integrated.

<div align="center">

**The AI proposes. Two keys cosign. The vault decides.**

Built with [Claude Code](https://claude.com/claude-code) · Dashboard's Vault Pour interaction inspired by Aakash Mehra's Coffee Pour Menu

</div>
