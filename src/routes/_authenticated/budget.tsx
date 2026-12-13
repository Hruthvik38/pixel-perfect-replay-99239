import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Lightbulb, Pencil, Percent, PiggyBank, Plus, Receipt, Target, Trash2, TriangleAlert, Wallet, Wand2 } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Donut } from "@/components/finora/charts";
import { ConfirmDialog, GoalDialog } from "@/components/finora/dialogs";
import { AnimatedNumber, ChartTip, EmptyState, Meter, PageIntro, Panel, Pill, StatCard } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { budgetAlerts, byCategory, expensesIn, monthKey, monthSummary, optimizerTips, suggestAllocation, sum } from "@/lib/finance/calc";
import { compact, toNumber } from "@/lib/finance/format";
import { CATEGORIES, type Budget, type Goal } from "@/lib/finance/types";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/budget")({
  head: () => ({
    meta: [
      { title: "Budget Planner – Finora AI" },
      { name: "description", content: "Set spending limits, allocate your savings and track goals with alerts and data-driven saving tips." },
      { property: "og:title", content: "Budget Planner – Finora AI" },
      { property: "og:description", content: "Set spending limits, allocate your savings and track goals with alerts and data-driven saving tips." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BudgetPage,
});

const BUCKETS = [
  { key: "emergency", label: "Emergency Fund", note: "A cushion for the unexpected" },
  { key: "investing", label: "Long-term Investing", note: "Money put to work for years" },
  { key: "goals", label: "Goals and Buffer", note: "Personal goals and spare room" },
] as const;

function BudgetPage() {
  const { state, now, money, update } = useFinance();
  const [goalOpen, setGoalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [deleteGoal, setDeleteGoal] = useState<Goal | null>(null);
  const [contrib, setContrib] = useState<Record<string, string>>({});

  const key = monthKey(now);
  const m = monthSummary(state, key, key);
  const available = Math.max(0, m.savings);
  const b = state.budget;
  const allocated = b.emergency + b.investing + b.goals;
  const unallocated = m.savings - allocated;
  const spent = new Map(byCategory(expensesIn(state.expenses, key)).map((r) => [r.category, r.amount]));
  const alerts = budgetAlerts(state, now, money);
  const tips = optimizerTips(state, now, money);
  const totalLimit = sum(Object.values(b.limits).map((v) => v ?? 0));
  const spentInLimited = sum(CATEGORIES.filter((c) => (b.limits[c] ?? 0) > 0).map((c) => spent.get(c) ?? 0));
  const rows = CATEGORIES.map((c) => ({ category: c, limit: b.limits[c] ?? 0, spent: spent.get(c) ?? 0 }));

  const setBudget = (patch: Partial<Budget>) => update((s) => ({ ...s, budget: { ...s.budget, ...patch } }));

  return (
    <div className="space-y-6">
      <PageIntro title="Smart Budget Planner" text="Available Balance = Total Monthly Income − Total Monthly Expenses (credit card payments are not deducted). Decide where the rest goes." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total monthly income" icon={Wallet}><AnimatedNumber value={m.income} format={money} /></StatCard>
        <StatCard label="Total monthly expenses" icon={Receipt} tone="purple" delay={0.05} hint={m.estimated ? "Estimate from your profile" : "From this month's transactions"}>
          <AnimatedNumber value={m.expenses} format={money} />
        </StatCard>
        <StatCard label="Available balance" icon={PiggyBank} tone="blue" delay={0.1} hint={m.onCredit > 0 ? `${money(m.onCredit)} on credit card not deducted` : "Income minus expenses"}>
          <AnimatedNumber value={m.savings} format={money} />
        </StatCard>
        <StatCard label="Savings rate" icon={Percent} tone="navy" delay={0.15} hint="Available balance ÷ income × 100">
          <AnimatedNumber value={m.rate} format={(n) => `${Math.round(n)}%`} />
        </StatCard>
      </div>

      {alerts.length > 0 && (
        <Panel title="Budget alerts" description="Based on your limits, goals and last month's spending">
          <ul className="grid gap-3 md:grid-cols-2">
            {alerts.map((a) => (
              <li
                key={a.id}
                className={cn(
                  "flex gap-3 rounded-xl border p-3.5",
                  a.level === "danger" && "border-destructive/30 bg-destructive/6",
                  a.level === "warning" && "border-warning/40 bg-warning/8",
                  a.level === "success" && "border-primary/30 bg-primary/6",
                )}
              >
                {a.level === "success" ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                ) : (
                  <TriangleAlert className={cn("mt-0.5 size-4 shrink-0", a.level === "danger" ? "text-destructive" : "text-warning")} />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{a.message}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Allocate your available balance"
          description="Move the sliders or type an amount. Nothing here is fixed."
          className="lg:col-span-2"
          action={
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={available <= 0}
              onClick={() => {
                setBudget(suggestAllocation(available));
                toast.success("Suggested split applied");
              }}
            >
              <Wand2 /> Use suggested split
            </Button>
          }
        >
          <div className="space-y-6">
            {BUCKETS.map((bk) => (
              <div key={bk.key}>
                <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{bk.label}</p>
                    <p className="truncate text-xs text-muted-foreground">{bk.note}</p>
                  </div>
                  <Input
                    type="number"
                    min={0}
                    value={b[bk.key] || ""}
                    placeholder="0"
                    aria-label={`${bk.label} amount`}
                    onChange={(e) => setBudget({ [bk.key]: Math.max(0, toNumber(e.target.value)) })}
                    className="h-9 w-28 rounded-lg text-right tabular-nums"
                  />
                </div>
                <Slider
                  value={[Math.min(b[bk.key], Math.max(available, b[bk.key]))]}
                  min={0}
                  max={Math.max(available, b[bk.key], 1000)}
                  step={100}
                  aria-label={bk.label}
                  onValueChange={(v) => setBudget({ [bk.key]: v[0] ?? 0 })}
                />
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
              <span>
                Allocated <span className="font-semibold tabular-nums">{money(allocated)}</span> of{" "}
                <span className="tabular-nums">{money(m.savings)}</span> available
              </span>
              {unallocated < 0 ? (
                <Pill tone="red">Over by {money(-unallocated)}</Pill>
              ) : unallocated === 0 ? (
                <Pill tone="emerald">Fully allocated</Pill>
              ) : (
                <Pill tone="amber">{money(unallocated)} unallocated</Pill>
              )}
            </div>
          </div>
        </Panel>
        <Panel title="Monthly income allocation" description="Where each month's income goes" delay={0.05}>
          {m.income > 0 ? (
            <Donut
              centerLabel="Income"
              centerValue={money(m.income)}
              data={[
                { name: "Expenses", value: m.expenses },
                { name: "Emergency Fund", value: b.emergency },
                { name: "Long-term Investing", value: b.investing },
                { name: "Goals and Buffer", value: b.goals },
                { name: "Unallocated", value: Math.max(0, unallocated) },
              ].filter((d) => d.value > 0)}
            />
          ) : (
            <EmptyState icon={Wallet} title="No income yet" text="Add your salary in the Expense Tracker." />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Category spending limits"
          description={
            totalLimit > 0
              ? `Monthly budget ${money(totalLimit)} · ${money(totalLimit - spentInLimited)} remaining`
              : "Set a monthly limit for any category"
          }
          className="lg:col-span-2"
        >
          <ul className="space-y-4">
            {rows.map((r) => {
              const pct = r.limit > 0 ? Math.round((r.spent / r.limit) * 100) : 0;
              return (
                <li key={r.category}>
                  <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {r.category}
                        {r.limit > 0 && pct > 100 && <Pill tone="red">Exceeded</Pill>}
                        {r.limit > 0 && pct >= 80 && pct <= 100 && <Pill tone="amber">Near limit</Pill>}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {money(r.spent)} spent
                        {r.limit > 0 && ` · ${r.limit - r.spent >= 0 ? `${money(r.limit - r.spent)} left` : `${money(r.spent - r.limit)} over`} · ${pct}%`}
                      </p>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      value={r.limit || ""}
                      placeholder="No limit"
                      aria-label={`${r.category} monthly limit`}
                      onChange={(e) => setBudget({ limits: { ...b.limits, [r.category]: Math.max(0, toNumber(e.target.value)) } })}
                      className="h-9 w-28 rounded-lg text-right tabular-nums"
                    />
                  </div>
                  <Meter value={r.spent} max={r.limit} />
                </li>
              );
            })}
          </ul>
        </Panel>
        <div className="space-y-4">
          <Panel title="Monthly savings goal" description="Savings progress this month" delay={0.05}>
            <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <span className="text-sm text-muted-foreground">Target per month</span>
              <Input
                type="number"
                min={0}
                value={b.savingsTarget || ""}
                placeholder="0"
                aria-label="Monthly savings target"
                onChange={(e) => setBudget({ savingsTarget: Math.max(0, toNumber(e.target.value)) })}
                className="h-9 w-28 rounded-lg text-right tabular-nums"
              />
            </div>
            <Meter value={Math.max(0, m.savings)} max={b.savingsTarget} invert />
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {b.savingsTarget > 0
                ? m.savings >= b.savingsTarget
                  ? `Goal reached: ${money(m.savings)} saved of ${money(b.savingsTarget)}.`
                  : `${money(Math.max(0, m.savings))} of ${money(b.savingsTarget)} · ${money(b.savingsTarget - m.savings)} to go.`
                : "Set a target to track your progress."}
            </p>
          </Panel>
          <Panel
            title={<span className="flex items-center gap-2"><Lightbulb className="size-4 text-warning" /> Savings optimizer</span>}
            description="From this month's transactions"
            delay={0.1}
          >
            {tips.length ? (
              <ul className="space-y-3">
                {tips.map((t) => (
                  <li key={t.category} className="rounded-xl bg-muted/60 p-3 text-sm">{t.text}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Add this month's expenses to get suggestions based on your spending.</p>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Rule-based suggestions, not AI-generated advice.</p>
          </Panel>
        </div>
      </div>

      <Panel title="Budget vs actual spending" description="This month, for each category">
        <div className="h-72 w-full">
          <ResponsiveContainer>
            <BarChart data={rows.filter((r) => r.limit > 0 || r.spent > 0)} margin={{ top: 8, right: 4, left: -12, bottom: 0 }} barGap={4}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 4" />
              <XAxis dataKey="category" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval={0} tickFormatter={(v: string) => v.split(" ")[0] ?? v} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} tickFormatter={compact} />
              <Tooltip content={<ChartTip />} cursor={{ fill: "var(--muted)", opacity: 0.5 }} />
              <Bar dataKey="limit" name="Budget" fill="var(--chart-7)" radius={[6, 6, 0, 0]} maxBarSize={24} />
              <Bar dataKey="spent" name="Actual" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <Panel
        title="Savings goals"
        description="Track what you are saving towards"
        action={
          <Button variant="outline" size="sm" className="rounded-lg" onClick={() => { setEditingGoal(null); setGoalOpen(true); }}>
            <Plus /> Add goal
          </Button>
        }
      >
        {state.goals.length ? (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {state.goals.map((g) => {
              const pct = g.target > 0 ? Math.round((g.saved / g.target) * 100) : 0;
              return (
                <li key={g.id} className="rounded-xl border border-border/70 p-4">
                  <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{g.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{money(g.saved)} of {money(g.target)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      {pct >= 100 ? <Pill tone="emerald">Reached</Pill> : <Pill>{pct}%</Pill>}
                      <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label={`Edit ${g.name}`} onClick={() => { setEditingGoal(g); setGoalOpen(true); }}><Pencil /></Button>
                      <Button variant="ghost" size="icon" className="size-8 rounded-lg text-destructive" aria-label={`Delete ${g.name}`} onClick={() => setDeleteGoal(g)}><Trash2 /></Button>
                    </div>
                  </div>
                  <Meter value={g.saved} max={g.target} invert />
                  <form
                    className="mt-4 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amt = toNumber(contrib[g.id] ?? "");
                      if (amt <= 0) {
                        toast.error("Enter an amount above 0");
                        return;
                      }
                      update((s) => ({ ...s, goals: s.goals.map((x) => (x.id === g.id ? { ...x, saved: x.saved + amt } : x)) }));
                      setContrib((c) => ({ ...c, [g.id]: "" }));
                      toast.success(`${money(amt)} added to ${g.name}`);
                    }}
                  >
                    <Input type="number" min={0} value={contrib[g.id] ?? ""} onChange={(e) => setContrib((c) => ({ ...c, [g.id]: e.target.value }))} placeholder="Amount" aria-label={`Contribution to ${g.name}`} className="h-9 rounded-lg tabular-nums" />
                    <Button type="submit" size="sm" variant="secondary" className="h-9 rounded-lg">Add money</Button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={Target} title="No goals yet" text="Create a goal such as an emergency fund or a vehicle and track your progress." />
        )}
      </Panel>

      <GoalDialog open={goalOpen} onOpenChange={setGoalOpen} editing={editingGoal} />
      <ConfirmDialog
        open={deleteGoal !== null}
        onOpenChange={(o) => !o && setDeleteGoal(null)}
        title={`Delete “${deleteGoal?.name ?? ""}”?`}
        text="This removes the goal and its saved progress. It cannot be undone."
        onConfirm={() => {
          if (!deleteGoal) return;
          const id = deleteGoal.id;
          update((s) => ({ ...s, goals: s.goals.filter((x) => x.id !== id) }));
          toast.success("Goal deleted");
          setDeleteGoal(null);
        }}
      />
    </div>
  );
}
