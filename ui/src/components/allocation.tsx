import { motion } from "motion/react";
import { ago, usd } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import type { Decision, Portfolio } from "@/lib/types";
import { cn } from "@/lib/utils";

const COL: Record<string, string> = { WHSK: "#f2a541", WETH: "#7892ec", WBTC: "#e0783a" };
const NAME: Record<string, string> = { WHSK: "HSK", WETH: "ETH", WBTC: "BTC" };

/** One bar per asset: the actual TWAP weight, the owner's target and the drift band around it. */
function WeightBar({ asset, weight, target, drift, value }: { asset: string; weight: number; target: number; drift: number; value: number }) {
  const max = Math.max(50, target + drift + 5, weight + 5);
  const x = (p: number) => `${(Math.max(0, Math.min(max, p)) / max) * 100}%`;
  const off = weight < target - drift ? "under" : weight > target + drift ? "over" : "ok";
  return (
    <div className="grid grid-cols-[64px_1fr_118px] items-center gap-3">
      <span className="font-display text-[15px] font-semibold text-fog">{NAME[asset] ?? asset}</span>
      <div className="relative h-7 rounded-lg bg-ink-2/80">
        {/* drift band around the target */}
        <div className="absolute inset-y-0 rounded-md bg-mint/10" style={{ left: x(target - drift), width: `calc(${x(target + drift)} - ${x(target - drift)})` }} />
        <motion.div
          className="absolute inset-y-1 left-0 rounded-md"
          style={{ background: COL[asset] ?? "#6cb4ff" }}
          initial={{ width: 0 }}
          animate={{ width: x(weight) }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
        {/* target marker */}
        <div className="absolute inset-y-[-3px] w-[2px] rounded bg-fog" style={{ left: x(target) }} title={`target ${target}%`} />
      </div>
      <div className="text-right font-mono text-[12.5px]">
        <span className={cn(off === "ok" ? "text-mint" : "text-amber")}>{weight.toFixed(1)}%</span>
        <span className="text-dim"> / {target.toFixed(0)}% · {usd(value)}</span>
      </div>
    </div>
  );
}

export function Allocation({ portfolio, decisions }: { portfolio: Portfolio | null; decisions: Decision[] }) {
  const a = portfolio?.allocation ?? null;
  const reb = decisions.filter((d) => d.kind === "rebalance" || d.kind === "keeper").slice(0, 8);
  const executed = decisions.filter((d) => d.kind === "rebalance" && d.outcome === "EXECUTED").length;
  return (
    <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
      <Card>
        <CardHeader title="Target vs actual, valued at the pool TWAP" meta={a ? `NAV ${usd(a.navUsdt)} · band ±${a.driftPct}% · cash ${a.cashPct.toFixed(1)}%` : "waiting for the owner to sign targets"} />
        {a ? (
          <div className="space-y-3">
            {a.assets.map((x) => <WeightBar key={x.asset} asset={x.asset} weight={x.weightPct} target={x.targetPct} drift={a.driftPct} value={x.valueUsdt} />)}
            <p className="pt-2 text-[13px] leading-relaxed text-mist">
              The white line is the weight <b className="text-fog">you signed</b>. The agent may only trade <i>toward</i> it, and only once an asset leaves the shaded band. The vault checks this on every trade. A buy that would overshoot, or a sell below target, reverts. The AI can lower a target when you ask in plain words; raising one needs your wallet.
            </p>
          </div>
        ) : (
          <p className="text-[14px] text-mist">No target weights on this vault yet. The owner signs them once in the Owner Console (<code className="font-mono text-[12.5px]">setTargets</code>); from then on the agent rebalances by itself, with both committee signatures on every trade.</p>
        )}
      </Card>
      <Card>
        <CardHeader title="What the agent did by itself" meta={`${executed} autonomous rebalance${executed === 1 ? "" : "s"} in the journal`} />
        {reb.length ? (
          <ul className="space-y-2.5">
            {reb.map((d) => (
              <li key={d.seq} className="rounded-xl border border-line/60 bg-ink-2/50 px-3 py-2">
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-dim">
                  <span>#{d.seq} · {d.kind}</span>
                  <span className={cn(d.outcome === "EXECUTED" ? "text-mint" : d.outcome === "HOLD" ? "text-dim" : "text-amber")}>{d.outcome} · {ago(d.at)}</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-snug text-mist">{d.summary.length > 230 ? `${d.summary.slice(0, 230)}…` : d.summary}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-mist">No rebalances journaled yet.</p>
        )}
      </Card>
    </div>
  );
}
