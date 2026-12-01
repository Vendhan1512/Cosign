# YouTube upload text

**Title**
Cosign: the AI trader that can't trade alone | HSK Chain Horizon Hackathon, Track 1 (AI Agent Trading)

**Description**
Cosign puts the two-person rule on-chain for AI trading on HSKSwap (HashKey Chain). Claude proposes every trade. An Execution Guardian prices it and signs, an independent Risk Officer re-checks it and co-signs or vetoes, and the vault on HSK Chain executes only with both signatures, inside the owner's mandate.

New in v2.2: the owner signs target weights once, and the agent rebalances toward them by itself. The vault refuses any trade that moves away from what the owner signed. Saying "max 10% in HSK" in chat lets the agent lower a target on-chain (never raise it).

What's in the video
0:00 Cosign
0:06 The problem: one hot key
0:18 The two-person rule, on-chain
0:41 v2.2 autopilot: target weights you sign
0:59 Plain words become behaviour
1:10 18 real attacks, 18 blocked, and the bug our own arena found
1:27 A stop-loss that needs nobody (30-minute TWAP)
1:37 Proof on HSK mainnet: verify trade, 14/14 checks
1:50 We claim safety, not profit

Try it yourself (no wallet, no gas): https://vendhan1512.github.io/Cosign/
Code, tests and deployments: https://github.com/Vendhan1512/Cosign

Mainnet (chain 177), Sourcify exact match:
CountersignVault v2.2: 0xBc749b8fB32D015E089f2F118Ba76Ab817D133D4
VaultFactory v2.2: 0xd0BFa83CeD9A94DA017aC6500522Cee099F47DEF
First 2-of-2 countersigned trade: 0x6e02064a32009d8636bd60c002d9c7ee0fe4b4b88235cda6b7b8c8b769d74584

Honest limits: unaudited hackathon code with tiny sizes. The funded mainnet v2.2 vault comes in the final round. The two charts in the video are illustrations of the contract and mainnet-fork tests. The narration is a synthetic voice.

**Tags**
HashKey Chain, HSK, HSKSwap, AI trading agent, Claude, smart contracts, EIP-712, DeFi security, hackathon
