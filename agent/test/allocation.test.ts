import { describe, expect, it } from "vitest";
import { MAINNET } from "../src/config.js";
import { paperVaultState, type VaultState } from "../src/modules/vault/state.js";
import { planRebalance, DEFAULT_REBALANCE } from "../src/modules/strategies/rebalance.js";
import { parseMandateChanges } from "../src/copilot/copilot.js";
import { applyTargets } from "../src/copilot/mandate.js";

// asset order in MAINNET: WHSK, WETH, WBTC
const q = (x: number) => BigInt(Math.round(x * 1e6));

function vault(opts: { cash: number; values: [number, number, number]; targets: [number, number, number]; drift?: number; qty?: [bigint, bigint, bigint]; maxTrade?: number }): VaultState {
  const v = paperVaultState(MAINNET, opts.cash, { tiersMask: 15, maxTradeQuote: q(opts.maxTrade ?? 10), maxExposureQuote: q(100), dailyVolumeQuote: q(100) });
  const nav = opts.cash + opts.values.reduce((a, b) => a + b, 0);
  return {
    ...v,
    mode: "onchain",
    targetsBps: opts.targets,
    driftBps: opts.drift ?? 500,
    allocation: { nav: q(nav), values: opts.values.map(q) },
    positions: v.positions.map((p, i) => ({ ...p, qty: opts.qty?.[i] ?? 0n, balance: opts.qty?.[i] ?? 0n })),
  };
}
const spot = { WHSK: 0.08, WETH: 1700, WBTC: 59000 };
const now = { ...DEFAULT_REBALANCE, nowSec: 1_800_000_000 };

describe("planRebalance (tier D)", () => {
  it("does nothing without owner-signed targets", () => {
    const v = { ...vault({ cash: 20, values: [0, 0, 0], targets: [1500, 3000, 3500] }), driftBps: 0 };
    expect(planRebalance(v, spot, now).orders).toEqual([]);
  });

  it("buys the most underweight asset first, capped by the trade size and the target", () => {
    const p = planRebalance(vault({ cash: 20, values: [0, 0, 0], targets: [1500, 3000, 3500] }), spot, now);
    expect(p.orders).toHaveLength(1);
    const o = p.orders[0]!;
    expect(o.asset).toBe("WBTC"); // 35% is the biggest gap
    expect(o.side).toBe("BUY");
    expect(o.valueUsdt).toBeLessThanOrEqual(20 * 0.35); // never overshoots the target
    expect(o.valueUsdt).toBeGreaterThan(6.9);
  });

  it("holds inside the drift band", () => {
    const p = planRebalance(vault({ cash: 4, values: [3, 6, 7], targets: [1500, 3000, 3500] }), spot, now);
    expect(p.orders).toEqual([]);
    expect(p.note).toMatch(/on target/);
  });

  it("sells an overweight asset back to its target, sells before buys", () => {
    // WHSK 40% of 20 vs target 10%: sell ~6 USDT worth
    const p = planRebalance(vault({ cash: 2, values: [8, 5, 5], targets: [1000, 3000, 3500], qty: [100n * 10n ** 18n, 0n, 0n] }), spot, now);
    const o = p.orders[0]!;
    expect(o.side).toBe("SELL");
    expect(o.asset).toBe("WHSK");
    expect(o.valueUsdt).toBeCloseTo(6 * 0.995, 2);
    expect(o.amountIn).toBeLessThanOrEqual(100n * 10n ** 18n);
  });

  it("skips trades too small to pay their gas", () => {
    const p = planRebalance(vault({ cash: 3, values: [0, 0, 0], targets: [500, 0, 0], drift: 200 }), spot, now);
    expect(p.orders).toEqual([]); // 5% of 3 USDT = 0.15 USDT < 2.5
  });

  it("respects a mandate that switches tier D off", () => {
    const v = vault({ cash: 20, values: [0, 0, 0], targets: [1500, 3000, 3500] });
    v.mandate.tiersMask = 7;
    expect(planRebalance(v, spot, now).orders).toEqual([]);
  });
});

describe("chat → target weights", () => {
  it.each([
    ["max 10% in HSK", { WHSK: 10 }],
    ["Keep at most 5% in hsk please", { WHSK: 5 }],
    ["set btc to 40% and eth 25%", { WBTC: 40, WETH: 25 }],
    ["no hsk", { WHSK: 0 }],
    ["target bitcoin 30%", { WBTC: 30 }],
  ])("%s", (text, want) => {
    expect(parseMandateChanges(text)?.targetsPct).toEqual(want);
  });

  it("does not confuse a stop-loss with a target", () => {
    expect(parseMandateChanges("stop loss 2% on hsk")?.targetsPct).toBeUndefined();
    expect(parseMandateChanges("stop loss 2%")?.stopLossPct).toBe(2);
  });

  it("lowering is something the agent may apply; raising needs the owner", () => {
    const lower = applyTargets([1500, 3000, 3500], { WHSK: 10 });
    expect(lower.lowerOnly).toBe(true);
    expect(lower.proposed).toEqual([1000, 3000, 3500]);
    expect(lower.rows[0]).toMatchObject({ label: "Target weight WHSK", from: "15.0%", to: "10.0%", direction: "tighter" });
    const raise = applyTargets([1500, 3000, 3500], { WBTC: 60 });
    expect(raise.lowerOnly).toBe(false);
    expect(raise.notes.join(" ")).toMatch(/more than 100%/);
  });
});
