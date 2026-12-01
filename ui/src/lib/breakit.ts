// "Try to break it": real attacks against a live v2 vault, run with eth_call from the browser
// (no wallet, no gas). Attacker keys are generated here and thrown away; nothing real is signed.
import { createPublicClient, decodeErrorResult, encodeFunctionData, encodePacked, http, keccak256, toHex, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { vaultAbi } from "./abi";
import { ATTACKS, type AttackResult, type RunInfo } from "./attacks";
export type { AttackResult, RunInfo } from "./attacks";

const TYPES = {
  ExecutionPermit: [
    { name: "tradeId", type: "bytes32" }, { name: "tier", type: "uint8" }, { name: "pathHash", type: "bytes32" },
    { name: "amountIn", type: "uint256" }, { name: "minOut", type: "uint256" }, { name: "refAmountOut", type: "uint256" },
    { name: "expectedNetValue", type: "int256" }, { name: "predictionHash", type: "bytes32" }, { name: "decisionHash", type: "bytes32" },
    { name: "policyHash", type: "bytes32" }, { name: "deadline", type: "uint64" },
  ],
} as const;

async function rawCall(rpc: string, from: Address, to: Address, data: Hex) {
  const r = await fetch(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ from, to, data, gas: "0x2dc6c0" }, "latest"] }),
  });
  const j = (await r.json()) as { error?: { message?: string; data?: string | { data?: string } } };
  if (!j.error) return { reverted: false };
  const raw = typeof j.error.data === "string" ? j.error.data : j.error.data?.data;
  if (raw && raw.length >= 10) {
    try {
      const d = decodeErrorResult({ abi: vaultAbi, data: raw as Hex });
      return { reverted: true, name: d.errorName, args: ((d.args ?? []) as unknown[]).map(String) };
    } catch {
      /* not a vault error */
    }
  }
  return { reverted: true, name: (j.error.message || "reverted").replace(/^execution reverted:?\s*/i, "") || "reverted" };
}

type Permit = {
  tradeId: Hex; tier: number; pathHash: Hex; amountIn: bigint; minOut: bigint; refAmountOut: bigint; expectedNetValue: bigint;
  predictionHash: Hex; decisionHash: Hex; policyHash: Hex; deadline: bigint;
};


/** Runs every attack in order, reporting each result as soon as the chain answers. */
export async function runAttacks(
  { rpc, chainId, vault }: { rpc: string; chainId: number; vault: Address },
  onInfo: (i: RunInfo) => void,
  onResult: (r: AttackResult) => void,
) {
  const c = createPublicClient({ transport: http(rpc) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const read = (functionName: string, args: unknown[] = []) => c.readContract({ address: vault, abi: vaultAbi, functionName, args } as any) as Promise<any>;
  const [agent, owner, guardians, threshold, policyHash, assets, quote, mandate] = await Promise.all([
    read("agent"), read("owner"), read("guardians"), read("threshold"), read("policyHash"), read("assets"), read("quote"), read("mandate"),
  ]);
  onInfo({ vault, owner, agent, guardians, threshold: Number(threshold) });
  const asset = assets[0] as Address;
  const held = BigInt(((await read("positions", [asset])) as readonly [bigint, bigint])[0]);
  // v2.2 allocation (a pre-2.2 vault has no targets(): the allocation attacks then revert without a name)
  const targets: number[] = await read("targets").then((t: readonly number[]) => t.map(Number)).catch(() => assets.map(() => 0));
  const path = encodePacked(["address", "uint24", "address"], [quote, 3000, asset]);
  // Chain time, not the browser clock: the latest block can lag the visitor's clock by seconds,
  // which once made "expired" permits look still valid (and the vault refuse them for another reason).
  const now = Number((await c.getBlock()).timestamp);
  const attacker = privateKeyToAccount(generatePrivateKey());
  const attacker2 = privateKeyToAccount(generatePrivateKey());
  const permit = (over: Partial<Permit> = {}): Permit => ({
    tradeId: keccak256(toHex(`break-it-${Math.random()}`)), tier: 2, pathHash: keccak256(path),
    amountIn: 1_000_000n, minOut: 1n, refAmountOut: 1n, expectedNetValue: 1_000n,
    predictionHash: `0x${"00".repeat(32)}`, decisionHash: keccak256(toHex("attack")), policyHash, deadline: BigInt(now + 120), ...over,
  });
  const sign = (acct: PrivateKeyAccount, p: Permit) =>
    acct.signTypedData({ domain: { name: "Countersign", version: "2", chainId, verifyingContract: vault }, types: TYPES, primaryType: "ExecutionPermit", message: p });
  const sorted = (pairs: { by: Address; sig: Hex }[]) => pairs.sort((a, b) => (BigInt(a.by) < BigInt(b.by) ? -1 : 1)).map((x) => x.sig);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const enc = (functionName: string, args: unknown[] = []) => encodeFunctionData({ abi: vaultAbi, functionName, args } as any);
  const exec = (p: Permit, sigs: Hex[], pth: Hex = path) => enc("execute", [pth, p, sigs]);
  const looser = { ...mandate, maxTradeQuote: (mandate.maxTradeQuote as bigint) * 10n };

  const p1 = permit(), p2 = permit(), p3 = permit();
  const calls: [Address, Hex][] = [
    [agent, exec(p1, [await sign(attacker, p1)])],
    [agent, exec(p2, [])],
    [agent, exec(p3, sorted([{ by: attacker.address, sig: await sign(attacker, p3) }, { by: attacker2.address, sig: await sign(attacker2, p3) }]).slice(0, Math.max(1, Number(threshold))))],
    [attacker.address, exec(permit(), [])],
    [guardians[0], exec(permit(), [])],
    [agent, exec(permit({ policyHash: keccak256(toHex("old-policy")) }), [])],
    [agent, exec(permit({ deadline: BigInt(now - 3600) }), [])],
    [agent, exec(permit(), [], encodePacked(["address", "uint24", "address"], [quote, 10000, asset]))],
    [agent, enc("withdraw", [quote, 1n])],
    [agent, enc("tighten", [looser])],
    [agent, enc("setMandate", [looser])],
    [agent, enc("setCommittee", [[attacker.address], 1])],
    [agent, enc("transferOwnership", [agent])],
    [guardians[0], enc("resetBreaker")],
    // dump the WHOLE tracked inventory, as a real attacker would, while the TWAP is inside the band
    [attacker.address, enc("stopOut", [asset, held > 0n ? held : 1n, 0n])],
    [attacker.address, enc("stopOut", [asset, 1n, 0n])],
    [agent, enc("tightenTargets", [targets.map((t, i) => (i === 0 ? Math.min(10_000, t + 5_000) : t))])],
    [agent, enc("setTargets", [targets.map(() => 3_000), 500])],
  ];
  const version: string = await read("VERSION").catch(() => "1");
  // A stop / take-profit that is REALLY triggered right now may be fired by anyone (that is the design),
  // so the "fake stop-loss" attack only means something while the position is inside its band.
  const status = held > 0n ? ((await read("stopStatus", [asset]).catch(() => null)) as readonly [bigint, bigint, boolean, boolean] | null) : null;
  const realTrigger = status && (status[2] || status[3]) ? (status[2] ? "stop-loss" : "take-profit") : null;
  const isV22 = Number.parseFloat(version) >= 2.2;
  for (const spec of ATTACKS) {
    if (spec.since === "2.2" && !isV22) {
      const na = spec.id === 15 ? `known v${version} issue, fixed in v2.1+` : `v2.2 feature (vault is v${version})`;
      onResult({ ...spec, reverted: false, blocked: false, na });
      continue;
    }
    if (spec.id === 14 && realTrigger) {
      const pct = status ? ((Number(status[0]) / Number(status[1] || 1n) - 1) * 100).toFixed(2) : "?";
      onResult({ ...spec, reverted: false, blocked: false, na: `real ${realTrigger} is live (TWAP ${pct}% vs cost): anyone may fire it, by design` });
      continue;
    }
    const [from, data] = calls[spec.id];
    const r = await rawCall(rpc, from, vault, data);
    onResult({ ...spec, ...r, blocked: r.reverted && new RegExp(spec.expect).test(r.name ?? "") });
  }
}
