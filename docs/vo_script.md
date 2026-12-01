# Cosign demo video: voice-over script (~2:00)

Narration is a synthetic voice (Microsoft neural, en-US Andrew). The video description says so.

---

**[1 · Hook]**
This is Cosign. It's the AI trader that can't trade alone.

**[2 · Problem]**
Most AI trading agents run on one hot key. If the model is tricked, or the key is stolen, the money moves. And if the bot is offline during a crash, the stop-loss never fires.

**[3 · Two keys]**
Banks solved this long ago with the two-person rule: the trader proposes, and risk cosigns. Cosign puts that rule on-chain. Claude proposes. An Execution Guardian prices the trade and signs. An independent Risk Officer re-checks it with its own data, then co-signs or vetoes. The vault on HSK Chain executes only with both signatures.

**[4 · Autopilot]**
And it is built to trade on its own. In version two point two, now live on HSK mainnet, you sign target weights once. The agent rebalances toward them by itself, and the vault refuses any trade that moves away from what you signed. Every rebalance still needs both signatures.

**[5 · Chat to behavior]**
Tell it, in plain words: max ten percent in HSK. The agent can lower a target on-chain, never raise it, and its next rebalance sells down to fit.

**[6 · Break it]**
Don't trust us. Attack it. Eighteen real attacks run from any browser, with no wallet and no gas. Every one is blocked by the contract itself. One of them is a bug our own arena found in our live contract. We fixed it, and shipped a test that proves it.

**[7 · Stop-loss]**
The stop-loss needs nobody. It reads a thirty-minute TWAP, so a one-block whale dump can't trigger it. If a real crash holds, anyone can fire it.

**[8 · Proof]**
On HSK mainnet: verified contracts, a two-of-two countersigned trade, rules set from chat, and every decision anchored on-chain. Fourteen of fourteen verification checks pass.

**[9 · End]**
We claim safety, not profit. Cosign. Two keys on every trade.
