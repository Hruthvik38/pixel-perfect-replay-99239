import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Pencil, Plus, Receipt, Repeat, Search, Trash2, TrendingUp, Wallet } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Donut, IncomeExpenseBar, TrendLine } from "@/components/finora/charts";
import { ConfirmDialog, ExpenseDialog, IncomeDialog } from "@/components/finora/dialogs";
import { AnimatedNumber, EmptyState, PageIntro, Panel, Pill, StatCard } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  averageDailySpend,
  byCategory,
  expensesIn,
  monthKey,
  monthLabel,
  monthSummary,
  monthlySeries,
  sum,
  totalIncome,
} from "@/lib/finance/calc";
import { CATEGORIES, PAYMENT_METHODS, type Expense, type Income } from "@/lib/finance/types";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/expenses")({
  validateSearch: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    method: z.string().optional(),
    period: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Expense Tracker – Finora AI" },
      { name: "description", content: "Record income and expenses, filter transactions and see where your money goes each month." },
      { property: "og:title", content: "Expense Tracker – Finora AI" },
      { property: "og:description", content: "Record income and expenses, filter transactions and see where your money goes each month." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Expenses,
});

const ALL = "all";

function Expenses() {
  const { state, now, money, update } = useFinance();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [toDelete, setToDelete] = useState<{ kind: "expense" | "income"; id: string; title: string } | null>(null);

  const key = monthKey(now);
  const m = monthSummary(state, key, key);
  const monthTx = expensesIn(state.expenses, key);
  const cats = byCategory(monthTx);
  const series = monthlySeries(state, 6, now);
  const top = cats[0];

  const setFilter = (name: "q" | "category" | "method" | "period", value: string) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        if (value && value !== ALL) next[name] = value;
        else delete next[name];
        return next;
      },
    });

  const months = [...new Set(state.expenses.map((e) => monthKey(e.date)))].sort().reverse();
  const years = [...new Set(months.map((k) => k.slice(0, 4)))];
  const q = (search.q ?? "").toLowerCase();
  const filtered = state.expenses
    .filter((e) => !q || `${e.title} ${e.description} ${e.category}`.toLowerCase().includes(q))
    .filter((e) => !search.category || e.category === search.category)
    .filter((e) => !search.method || e.method === search.method)
    .filter((e) => !search.period || e.date.startsWith(search.period))
    .sort((a, b) => b.date.localeCompare(a.date));
  const hasFilters = Boolean(search.q || search.category || search.method || search.period);

  return (
    <div className="space-y-6">
      <PageIntro
        title="Smart Expense Tracker"
        text="Record what you earn and spend. Every figure below is calculated from your entries."
        action={
          <Button
            className="rounded-xl"
            onClick={() => {
              setEditing(null);
              setExpenseOpen(true);
            }}
          >
            <Plus /> Add expense
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total monthly income" icon={Wallet} hint={`${state.incomes.length} income source${state.incomes.length === 1 ? "" : "s"}`}>
          <AnimatedNumber value={totalIncome(state)} format={money} />
        </StatCard>
        <StatCard label="Total monthly expenses" icon={Receipt} tone="purple" delay={0.05} hint={m.estimated ? "Estimate from your profile" : `${monthTx.length} transactions in ${monthLabel(key, true)}`}>
          <AnimatedNumber value={m.expenses} format={money} />
        </StatCard>
        <StatCard label="Highest spending category" icon={TrendingUp} tone="amber" delay={0.1} hint={top ? `${money(top.amount)} this month` : "No transactions yet"}>
          {top?.category ?? "—"}
        </StatCard>
        <StatCard label="Average daily spending" icon={CalendarDays} tone="blue" delay={0.15} hint="This month so far">
          <AnimatedNumber value={averageDailySpend(sum(monthTx.map((e) => e.amount)), key, now)} format={money} />
        </StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Category breakdown" description={monthLabel(key, true)}>
          {cats.length ? (
            <Donut data={cats.map((c) => ({ name: c.category, value: c.amount }))} centerLabel="Spent" centerValue={money(m.expenses)} />
          ) : (
            <EmptyState icon={Receipt} title="No spending recorded" text="Add an expense to see the breakdown." />
          )}
        </Panel>
        <Panel title="Income vs expenses" description="By month" delay={0.05}>
          <IncomeExpenseBar data={series} />
        </Panel>
        <Panel title="Spending trend" description="Total expenses by month" delay={0.1}>
          <TrendLine data={series.map((s) => ({ label: s.label, expenses: s.expenses }))} dataKey="expenses" name="Expenses" color="var(--chart-2)" />
        </Panel>
      </div>

      <Panel
        title="Salary and income"
        description="Monthly amounts you receive"
        action={
          <Button
            variant="outline"
            size="sm"
            className="rounded-lg"
            onClick={() => {
              setEditingIncome(null);
              setIncomeOpen(true);
            }}
          >
            <Plus /> Add income
          </Button>
        }
      >
        {state.incomes.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {state.incomes.map((i) => (
              <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/70 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{i.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {i.type === "Salary" ? "Salary" : "Additional income"} · from {i.date}
                  </p>
                  <p className="figure mt-1 text-lg">{money(i.amount)}</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label={`Edit ${i.title}`} onClick={() => { setEditingIncome(i); setIncomeOpen(true); }}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg text-destructive" aria-label={`Delete ${i.title}`} onClick={() => setToDelete({ kind: "income", id: i.id, title: i.title })}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Wallet} title="No income added" text="Add your salary so savings can be calculated." />
        )}
      </Panel>

      <Panel title="Transactions" description={`${filtered.length} shown · ${money(sum(filtered.map((e) => e.amount)))} total`}>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search.q ?? ""} onChange={(e) => setFilter("q", e.target.value)} placeholder="Search transactions" aria-label="Search transactions" className="h-10 rounded-xl pl-9" />
          </div>
          <Select value={search.category ?? ALL} onValueChange={(v) => setFilter("category", v)}>
            <SelectTrigger className="h-10 rounded-xl" aria-label="Filter by category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={search.period ?? ALL} onValueChange={(v) => setFilter("period", v)}>
            <SelectTrigger className="h-10 rounded-xl" aria-label="Filter by date"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All dates</SelectItem>
              {years.map((y) => <SelectItem key={y} value={y}>Year {y}</SelectItem>)}
              {months.map((k) => <SelectItem key={k} value={k}>{monthLabel(k, true)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={search.method ?? ALL} onValueChange={(v) => setFilter("method", v)}>
            <SelectTrigger className="h-10 rounded-xl" aria-label="Filter by payment method"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All payment methods</SelectItem>
              {PAYMENT_METHODS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="ghost" className="rounded-xl" disabled={!hasFilters} onClick={() => void navigate({ to: ".", replace: true, search: {} })}>
            Clear
          </Button>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasFilters ? "No transactions match these filters" : "No transactions yet"}
            text={hasFilters ? "Try a different search or clear the filters." : "Add your first expense to start tracking."}
            action={
              !hasFilters && (
                <Button size="sm" className="rounded-lg" onClick={() => { setEditing(null); setExpenseOpen(true); }}>
                  <Plus /> Add expense
                </Button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-border/70">
            {filtered.map((e) => (
              <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{e.title}</span>
                    {e.recurring && (
                      <Pill tone="blue"><Repeat className="size-3" /> Recurring</Pill>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.date}
                    <span className="sm:hidden"> · {e.category} · {e.method}</span>
                    {e.description && ` · ${e.description}`}
                  </p>
                </div>
                <span className="hidden sm:block"><Pill>{e.category}</Pill></span>
                <span className="hidden truncate text-sm text-muted-foreground sm:block">{e.method}</span>
                <span className="text-right text-sm font-semibold tabular-nums">{money(e.amount)}</span>
                <div className="col-span-2 flex justify-end gap-1 sm:col-span-1">
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label={`Edit ${e.title}`} onClick={() => { setEditing(e); setExpenseOpen(true); }}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 rounded-lg text-destructive" aria-label={`Delete ${e.title}`} onClick={() => setToDelete({ kind: "expense", id: e.id, title: e.title })}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <ExpenseDialog open={expenseOpen} onOpenChange={setExpenseOpen} editing={editing} />
      <IncomeDialog open={incomeOpen} onOpenChange={setIncomeOpen} editing={editingIncome} />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.title ?? ""}”?`}
        text="This removes it from your records and updates every total. It cannot be undone."
        onConfirm={() => {
          if (!toDelete) return;
          const { kind, id } = toDelete;
          update((s) =>
            kind === "expense"
              ? { ...s, expenses: s.expenses.filter((x) => x.id !== id) }
              : { ...s, incomes: s.incomes.filter((x) => x.id !== id) },
          );
          toast.success(kind === "expense" ? "Expense deleted" : "Income deleted");
          setToDelete(null);
        }}
      />
    </div>
  );
}
