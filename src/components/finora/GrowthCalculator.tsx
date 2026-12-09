import { TriangleAlert } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { projection, projectionAt } from "@/lib/finance/calc";
import { compact, toNumber } from "@/lib/finance/format";
import type { CalcInputs } from "@/lib/finance/types";
import { useFinance } from "@/store/finance";
import { AnimatedNumber, CHART_COLORS, ChartTip, Panel, Pill } from "./ui";

const MILESTONES = [1, 3, 5, 10, 15, 20];
const axis = { fontSize: 12, fill: "var(--muted-foreground)" };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function GrowthCalculator() {
  const { state, update, money } = useFinance();
  const c = state.calc;
  const set = (patch: Partial<CalcInputs>) => update((s) => ({ ...s, calc: { ...s.calc, ...patch } }));
  const p = projection(c);
  const rates = c.compareRates;
  const compareYears = Math.max(c.years, 20);
  const compare = Array.from({ length: compareYears + 1 }, (_, y) => {
    const row: Record<string, number> = { year: y, invested: c.initial + c.monthly * 12 * y };
    rates.forEach((r, i) => (row[`r${i}`] = Math.round(projectionAt({ ...c, rate: r }, y).value)));
    return row;
  });

  const inputs = [
    { key: "initial", label: "Initial investment", min: 0, max: 1000000, step: 1000, suffix: "" },
    { key: "monthly", label: "Monthly SIP contribution", min: 0, max: 100000, step: 500, suffix: "" },
    { key: "rate", label: "Expected annual return (assumption)", min: -10, max: 25, step: 0.5, suffix: "%" },
    { key: "years", label: "Investment duration", min: 1, max: 40, step: 1, suffix: "yrs" },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Investment growth calculator" description="Change any value. Results update instantly.">
          <div className="space-y-5">
            {inputs.map((f) => (
              <div key={f.key}>
                <div className="mb-2.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <label htmlFor={`calc-${f.key}`} className="text-sm font-medium">{f.label}</label>
                  <div className="relative">
                    <Input
                      id={`calc-${f.key}`}
                      type="number"
                      value={Number.isFinite(c[f.key]) ? c[f.key] : 0}
                      min={f.min}
                      max={f.max}
                      step={f.step}
                      onChange={(e) => set({ [f.key]: clamp(toNumber(e.target.value), f.min, f.max) })}
                      className="h-9 w-28 rounded-lg pr-9 text-right tabular-nums"
                    />
                    {f.suffix && <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">{f.suffix}</span>}
                  </div>
                </div>
                <Slider
                  value={[clamp(c[f.key], f.min, f.max)]}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  aria-label={f.label}
                  onValueChange={(v) => set({ [f.key]: v[0] ?? 0 })}
                />
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Projected growth"
          description={`Hypothetical value over ${c.years} ${c.years === 1 ? "year" : "years"} at an assumed ${c.rate}% a year`}
          className="lg:col-span-2"
          delay={0.05}
          action={<Pill tone="amber">Hypothetical · not guaranteed</Pill>}
        >
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Total amount invested", value: p.invested, cls: "" },
              { label: "Estimated future value", value: p.value, cls: "text-primary" },
              { label: p.gains >= 0 ? "Estimated gains" : "Estimated loss", value: p.gains, cls: p.gains >= 0 ? "" : "text-destructive" },
            ].map((x) => (
              <div key={x.label} className="rounded-xl bg-muted/60 p-4">
                <p className="text-xs text-muted-foreground">{x.label}</p>
                <p className={`figure mt-1 truncate text-xl ${x.cls}`}><AnimatedNumber value={x.value} format={money} /></p>
                {x.label.startsWith("Estimated g") || x.label.startsWith("Estimated l") ? (
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{p.growthPct >= 0 ? "+" : ""}{p.growthPct.toFixed(1)}% on the amount invested</p>
                ) : null}
              </div>
            ))}
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer>
              <AreaChart data={p.yearly.map((y) => ({ label: `Yr ${y.year}`, invested: Math.round(y.invested), value: Math.round(y.value), gains: Math.round(y.gains) }))} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <defs>
                  <linearGradient id="g-value" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="g-invested" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-3)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--chart-3)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={compact} />
                <Tooltip content={<ChartTip />} />
                <Area type="monotone" dataKey="value" name="Estimated value" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#g-value)" />
                <Area type="monotone" dataKey="invested" name="Total invested" stroke="var(--chart-3)" strokeWidth={2} fill="url(#g-invested)" />
                <Area type="monotone" dataKey="gains" name="Estimated gains" stroke="var(--chart-2)" strokeWidth={1.5} strokeDasharray="5 4" fill="none" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Compare return assumptions" description="Same contributions, three assumed yearly returns" className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            {rates.map((r, i) => (
              <label key={i} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i] }} />
                <span className="sr-only">Assumed return {i + 1}</span>
                <Input
                  type="number"
                  value={r}
                  min={-10}
                  max={25}
                  step={0.5}
                  onChange={(e) => set({ compareRates: rates.map((x, j) => (j === i ? clamp(toNumber(e.target.value), -10, 25) : x)) })}
                  className="h-9 w-20 rounded-lg text-right tabular-nums"
                />
                <span className="text-muted-foreground">%</span>
              </label>
            ))}
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="h-0.5 w-4 rounded bg-muted-foreground" /> Amount invested
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer>
              <LineChart data={compare} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
                <XAxis dataKey="year" tickLine={false} axisLine={false} tick={axis} tickFormatter={(v: number) => `Yr ${v}`} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={compact} />
                <Tooltip content={<ChartTip />} labelFormatter={(v) => `Year ${String(v)}`} />
                <Line type="monotone" dataKey="invested" name="Invested" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="5 4" dot={false} />
                {rates.map((r, i) => (
                  <Line key={i} type="monotone" dataKey={`r${i}`} name={`At ${r}%`} stroke={CHART_COLORS[i] ?? "var(--chart-1)"} strokeWidth={2.5} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Milestones" description={`At an assumed ${c.rate}% a year`} delay={0.05}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">After</th>
                <th className="pb-2 text-right font-medium">Invested</th>
                <th className="pb-2 text-right font-medium">Est. value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {MILESTONES.map((y) => {
                const x = projectionAt(c, y);
                return (
                  <tr key={y}>
                    <td className="py-2.5">{y} {y === 1 ? "year" : "years"}</td>
                    <td className="py-2.5 text-right text-muted-foreground tabular-nums">{money(x.invested)}</td>
                    <td className="py-2.5 text-right font-medium tabular-nums">{money(x.value)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">
            The gap between the two columns widens over time. That is compounding: returns earning returns.
          </p>
        </Panel>
      </div>

      <div className="flex gap-3 rounded-2xl border border-warning/40 bg-warning/8 p-4 text-sm">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">These are hypothetical assumptions, not guaranteed returns or predictions.</span>{" "}
          Real investments do not grow at a steady rate. Actual values can be lower than shown, and you can lose money, including part of what you invested. Try a negative return to see this. Taxes, fees and inflation are not included.
        </p>
      </div>
    </div>
  );
}
