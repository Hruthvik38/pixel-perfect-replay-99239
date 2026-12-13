import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Gauge, PiggyBank, Receipt, Sparkles, Target, Wallet } from "lucide-react";
import { Donut, IncomeExpenseBar, TrendLine } from "@/components/finora/charts";
import { AnimatedNumber, EmptyState, Meter, Money, Panel, Pill, StatCard } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import {
  activeRisk,
  byCategory,
  expensesIn,
  insights,
  modelMix,
  monthKey,
  monthSummary,
  monthlySeries,
} from "@/lib/finance/calc";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview – Finora AI" },
      { name: "description", content: "Your income, spending, savings and investment plan in one financial overview." },
      { property: "og:title", content: "Overview – Finora AI" },
      { property: "og:description", content: "Your income, spending, savings and investment plan in one financial overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { state, now, money } = useFinance();
  const key = monthKey(now);
  const m = monthSummary(state, key, key);
  const series = monthlySeries(state, 6, now);
  const cats = byCategory(expensesIn(state.expenses, key));
  const risk = activeRisk(state);
  const mix = modelMix(risk.profile);
  const tips = insights(state, now, money);
  const recent = [...state.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const salary = state.incomes.filter((i) => i.type === "Salary").reduce((a, i) => a + i.amount, 0);
  const allocation = [
    { name: "Emergency Fund", value: state.budget.emergency },
    { name: "Long-term Investing", value: state.budget.investing },
    { name: "Goals and Buffer", value: state.budget.goals },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting}, {state.profile.name.split(" ")[0] || "there"}
        </h1>
        <p className="mt-1 text-muted-foreground">Here's your financial overview.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Monthly Salary"
          icon={Wallet}
          hint={m.income > salary ? `${money(m.income)} total with other income` : "Total monthly income"}
        >
          <AnimatedNumber value={salary} format={money} />
        </StatCard>
        <StatCard
          label="Monthly Expenses"
          icon={Receipt}
          tone="purple"
          delay={0.05}
          hint={m.estimated ? "Estimate from your profile · add transactions" : "From this month's transactions"}
        >
          <AnimatedNumber value={m.expenses} format={money} />
        </StatCard>
        <StatCard
          label="Available Savings"
          icon={PiggyBank}
          tone="blue"
          delay={0.1}
          hint={
            m.onCredit > 0
              ? `${Math.round(m.rate)}% savings rate · ${money(m.onCredit)} on credit card not deducted`
              : `${Math.round(m.rate)}% savings rate`
          }
        >
          <AnimatedNumber value={m.savings} format={money} />
        </StatCard>
        <StatCard
          label="Risk Profile"
          icon={Gauge}
          tone="navy"
          delay={0.15}
          hint={risk.assessed ? `Assessed · score ${state.risk?.score ?? 0}/100` : "Self-selected · take the assessment"}
        >
          {risk.profile}
        </StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Income vs Expenses" description="Last 6 months with data" className="lg:col-span-2">
          <IncomeExpenseBar data={series} />
        </Panel>
        <Panel title="Expense Breakdown" description="This month by category" delay={0.05}>
          {cats.length ? (
            <Donut
              data={cats.map((c) => ({ name: c.category, value: c.amount }))}
              centerLabel="Spent"
              centerValue={money(m.expenses)}
            />
          ) : (
            <EmptyState
              icon={Receipt}
              title="No transactions this month"
              text="Add your expenses to see where your money goes."
              action={
                <Button asChild size="sm" className="rounded-lg">
                  <Link to="/expenses">Add an expense</Link>
                </Button>
              }
            />
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Monthly Savings" description="Income minus expenses">
          <TrendLine data={series.map((s) => ({ label: s.label, savings: s.savings }))} dataKey="savings" name="Savings" color="var(--chart-3)" />
        </Panel>
        <Panel
          title="Suggested Monthly Budget"
          description={`How your ${money(Math.max(0, m.savings))} available is allocated`}
          delay={0.05}
          action={
            <Button asChild variant="ghost" size="sm" className="rounded-lg">
              <Link to="/budget">
                Adjust <ArrowRight />
              </Link>
            </Button>
          }
        >
          <ul className="space-y-5">
            {allocation.map((a) => (
              <li key={a.name}>
                <div className="mb-2 flex justify-between text-sm">
                  <span>{a.name}</span>
                  <Money value={a.value} className="font-medium" />
                </div>
                <Meter value={a.value} max={Math.max(1, m.savings)} invert />
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-muted-foreground">
            A starting suggestion only. Change every amount in the Budget Planner.
          </p>
        </Panel>
        <Panel
          title="Investment Allocation"
          description={`Illustrative ${risk.profile.toLowerCase()} mix of ${money(state.budget.investing)} a month`}
          delay={0.1}
        >
          <Donut
            data={mix.map((x) => ({ name: x.name, value: Math.round((state.budget.investing * x.pct) / 100) || x.pct }))}
            centerLabel="Monthly"
            centerValue={money(state.budget.investing)}
          />
          <p className="mt-4 text-xs text-muted-foreground">
            An educational example, not a personal recommendation.
          </p>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title={
            <span className="flex items-center gap-2">
              <Sparkles className="size-4 text-purple" /> Financial Insights
            </span>
          }
          description="Calculated from your own numbers"
          className="bg-linear-to-br from-purple/6 to-card"
        >
          <Pill tone="purple" className="mb-4 max-w-full rounded-xl py-1 whitespace-normal">
            Rule-based demo insights · not AI-generated advice
          </Pill>
          <ul className="space-y-3">
            {tips.map((t) => (
              <li key={t} className="flex gap-3 rounded-xl bg-background/70 p-3 text-sm">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-purple" />
                {t}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Recent Transactions"
          delay={0.05}
          action={
            <Button asChild variant="ghost" size="sm" className="rounded-lg">
              <Link to="/expenses">
                View all <ArrowRight />
              </Link>
            </Button>
          }
        >
          {recent.length ? (
            <ul className="divide-y divide-border/70">
              {recent.map((e) => (
                <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{e.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.category} · {e.date}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular-nums">−{money(e.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Receipt} title="Nothing here yet" text="Your latest expenses will show up here." />
          )}
        </Panel>
        <Panel
          title="Financial Goal Progress"
          delay={0.1}
          action={
            <Button asChild variant="ghost" size="sm" className="rounded-lg">
              <Link to="/budget">
                Manage <ArrowRight />
              </Link>
            </Button>
          }
        >
          {state.goals.length ? (
            <ul className="space-y-5">
              {state.goals.map((g) => (
                <li key={g.id}>
                  <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {g.target > 0 ? Math.round((g.saved / g.target) * 100) : 0}%
                    </span>
                  </div>
                  <Meter value={g.saved} max={g.target} invert />
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    {money(g.saved)} of {money(g.target)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Target} title="No goals yet" text="Add a goal in the Budget Planner to track it here." />
          )}
        </Panel>
      </div>
    </div>
  );
}
