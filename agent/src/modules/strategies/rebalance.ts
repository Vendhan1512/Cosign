import type { AssetSymbol } from "../../config.js";
import type { VaultState } from "../vault/state.js";

/**
 * v2.2 allocation strategy (tier D): rebalance toward the OWNER's signed target weights.
 *
 * Mirrors the vault's own rule exactly, valued at the vault's TWAP (`allocation()`):
 *   BUY  only while value < NAV * (target - drift), sized so value + buy <= NAV * target
 *   SELL only while value > NAV * (target + drift), sized so value - sell >= NAV * target
 * One trade per tick, largest deviation first. Pure and deterministic: no LLM here. The AI may
 * only LOWER a target on-chain (tightenTargets); raising one needs the owner's wallet.
 */
export interface RebalanceOrder {
  asset: AssetSymbol;
  side: "BUY" | "SELL";
  /** raw units of tokenIn: quote for a buy, tracked base for a sell */
  amountIn: bigint;
  valueUsdt: number;
  weightPct: number;
  targetPct: number;
  driftPct: number;
  reason: string;
}

export interface RebalancePlan {
  orders: RebalanceOrder[]; // at most one, the largest deviation
  weights: { asset: AssetSymbol; weightPct: number; targetPct: number; valueUsdt: number }[];
  navUsdt: number;
  note: string;
}

export interface RebalanceOpts {
  minTradeUsdt: number; // below this, gas eats too much of the trade
  /** a buy is trimmed so the vault keeps this much cash for gas-free exits & fees */
  cashBufferUsdt: number;
  nowSec: number;
}

export const DEFAULT_REBALANCE: Omit<RebalanceOpts, "nowSec"> = { minTradeUsdt: 2.5, cashBufferUsdt: 0.05 };

const toNum = (x: bigint, d: number) => Number(x) / 10 ** d;

export function planRebalance(v: VaultState, spot: Partial<Record<AssetSymbol, number>>, o: RebalanceOpts): RebalancePlan {
  const qd = v.quoteDecimals;
  const empty = (note: string): RebalancePlan => ({ orders: [], weights: [], navUsdt: 0, note });
  if (!v.allocation || v.driftBps === 0) return empty("no owner-signed targets on this vault (tier D needs setTargets)");
  if (!(v.mandate.tiersMask & 8)) return empty("allocation tier is switched off in the mandate");
  const nav = v.allocation.nav;
  if (nav === 0n) return empty("vault is empty");
  const navUsdt = toNum(nav, qd);
  const drift = v.driftBps;

  const weights = v.positions.map((p, i) => {
    const valueUsdt = toNum(v.allocation!.values[i] ?? 0n, qd);
    return { asset: p.asset, weightPct: (valueUsdt / navUsdt) * 100, targetPct: (v.targetsBps[i] ?? 0) / 100, valueUsdt };
  });

  const cands: (RebalanceOrder & { gapPct: number })[] = [];
  const maxTrade = toNum(v.mandate.maxTradeQuote, qd);
  for (const [i, p] of v.positions.entries()) {
    const w = weights[i]!;
    const t = v.targetsBps[i] ?? 0;
    const targetUsdt = (navUsdt * t) / 10_000;
    if (!(v.mandate.assetsMask & (1 << p.index))) continue;
    if (w.valueUsdt < (navUsdt * Math.max(0, t - drift)) / 10_000 && t > drift) {
      // underweight: buy up to the target, inside cap, exposure, cash and day volume
      const room = targetUsdt - w.valueUsdt;
      const cash = toNum(v.quoteBalance, qd) - o.cashBufferUsdt;
      const exposureRoom = toNum(v.mandate.maxExposureQuote - p.cost, qd);
      const volRoom = toNum(v.mandate.dailyVolumeQuote - v.dayVolume, qd);
      // 0.5% under the room: the vault values the buy at TWAP; never overshoot on rounding
      const size = Math.min(room * 0.995, maxTrade, cash, exposureRoom, volRoom);
      if (o.nowSec < p.reentryBlockedUntil) continue;
      if (size < o.minTradeUsdt) continue;
      const amountIn = BigInt(Math.floor(size * 10 ** qd));
      cands.push({ asset: p.asset, side: "BUY", amountIn, valueUsdt: size, weightPct: w.weightPct, targetPct: t / 100, driftPct: drift / 100, gapPct: t / 100 - w.weightPct, reason: `${p.asset} ${w.weightPct.toFixed(1)}% < target ${(t / 100).toFixed(1)}% − ${drift / 100}% band` });
    } else if (w.valueUsdt > (navUsdt * (t + drift)) / 10_000) {
      // overweight: sell back to the target (tracked inventory only), inside the trade cap
      const px = spot[p.asset];
      if (!px || px <= 0 || p.qty === 0n) continue;
      const excess = Math.min((w.valueUsdt - targetUsdt) * 0.995, maxTrade);
      if (excess < o.minTradeUsdt) continue;
      const units = excess / px;
      let amountIn = BigInt(Math.floor(units * 10 ** Math.min(p.decimals, 15))) * 10n ** BigInt(Math.max(0, p.decimals - 15));
      if (amountIn > p.qty) amountIn = p.qty;
      cands.push({ asset: p.asset, side: "SELL", amountIn, valueUsdt: excess, weightPct: w.weightPct, targetPct: t / 100, driftPct: drift / 100, gapPct: w.weightPct - t / 100, reason: `${p.asset} ${w.weightPct.toFixed(1)}% > target ${(t / 100).toFixed(1)}% + ${drift / 100}% band` });
    }
  }
  // sells first (they free cash and reduce risk), then the largest gap
  cands.sort((a, b) => (a.side === b.side ? b.gapPct - a.gapPct : a.side === "SELL" ? -1 : 1));
  const pick = cands[0];
  const summary = weights.map((w) => `${w.asset} ${w.weightPct.toFixed(1)}%/${w.targetPct.toFixed(0)}%`).join(" · ");
  if (!pick) return { orders: [], weights, navUsdt, note: `on target (${summary}; band ±${drift / 100}%)` };
  const { gapPct: _g, ...order } = pick;
  return { orders: [order], weights, navUsdt, note: `${pick.side} ${pick.asset} ${pick.valueUsdt.toFixed(2)} USDT — ${pick.reason} (${summary})` };
}
