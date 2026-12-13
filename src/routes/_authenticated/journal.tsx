import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  NotebookText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  ConfirmDialog,
  ExpenseDialog,
  IncomeDialog,
  TransferDialog,
} from "@/components/finora/dialogs";
import {
  AnimatedNumber,
  EmptyState,
  PageIntro,
  Panel,
  Pill,
  StatCard,
} from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { monthLabel } from "@/lib/finance/calc";
import {
  filterJournal,
  journalEntries,
  journalMonths,
  journalTotals,
  type JournalEntry,
  type JournalKind,
} from "@/lib/finance/journal";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";

const DESCRIPTION =
  "One dated list of every expense, income and transfer you have recorded, with categories and amounts.";

export const Route = createFileRoute("/_authenticated/journal")({
  validateSearch: z.object({
    q: z.string().optional(),
    type: z.string().optional(),
    period: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Transaction Journal – Finora AI" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Transaction Journal – Finora AI" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Journal,
});

const ALL = "all";
const KIND = {
  expense: {
    label: "Expense",
    icon: ArrowUpRight,
    tone: "purple",
    box: "bg-purple/12 text-purple",
    sign: "−",
  },
  income: {
    label: "Income",
    icon: ArrowDownLeft,
    tone: "emerald",
    box: "bg-primary/12 text-primary",
    sign: "+",
  },
  transfer: {
    label: "Transfer",
    icon: ArrowLeftRight,
    tone: "blue",
    box: "bg-blue/12 text-blue",
    sign: "",
  },
} as const;

function Journal() {
  const { state, money, update } = useFinance();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [open, setOpen] = useState<JournalKind | null>(null);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [toDelete, setToDelete] = useState<JournalEntry | null>(null);

  const all = journalEntries(state);
  const shown = filterJournal(all, { q: search.q, kind: search.type, period: search.period });
  const totals = journalTotals(shown);
  const months = journalMonths(all);
  const years = [...new Set(months.map((k) => k.slice(0, 4)))];
  const hasFilters = Boolean(search.q || search.type || search.period);

  const setFilter = (name: "q" | "type" | "period", value: string) =>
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

  const add = (kind: JournalKind) => {
    setEditing(null);
    setOpen(kind);
  };
  const edit = (entry: JournalEntry) => {
    setEditing(entry);
    setOpen(entry.kind);
  };
  const close = (o: boolean) => {
    if (!o) setOpen(null);
  };

  return (
    <div className="space-y-6">
      <PageIntro
        title="Transaction Journal"
        text="Every expense, income and transfer you record, in one dated list."
        action={
          <>
            <Button className="rounded-xl" onClick={() => add("expense")}>
              <Plus /> Add expense
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={() => add("income")}>
              <Plus /> Add income
            </Button>
            <Button variant="outline" className="rounded-xl" onClick={() => add("transfer")}>
              <Plus /> Add transfer
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Entries shown"
          icon={NotebookText}
          tone="amber"
          hint={`${all.length} recorded in total`}
        >
          <AnimatedNumber value={shown.length} format={(n) => String(Math.round(n))} />
        </StatCard>
        <StatCard
          label="Expenses"
          icon={ArrowUpRight}
          tone="purple"
          delay={0.05}
          hint="Total of the expenses shown"
        >
          <AnimatedNumber value={totals.expenses} format={money} />
        </StatCard>
        <StatCard
          label="Monthly income"
          icon={ArrowDownLeft}
          delay={0.1}
          hint="Income sources shown, per month"
        >
          <AnimatedNumber value={totals.income} format={money} />
        </StatCard>
        <StatCard
          label="Transfers"
          icon={ArrowLeftRight}
          tone="blue"
          delay={0.15}
          hint="Not counted as income or spending"
        >
          <AnimatedNumber value={totals.transfers} format={money} />
        </StatCard>
      </div>

      <Panel title="Journal" description={`${shown.length} of ${all.length} entries, newest first`}>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search.q ?? ""}
              onChange={(e) => setFilter("q", e.target.value)}
              placeholder="Search the journal"
              aria-label="Search the journal"
              className="h-10 rounded-xl pl-9"
            />
          </div>
          <Select value={search.type ?? ALL} onValueChange={(v) => setFilter("type", v)}>
            <SelectTrigger className="h-10 rounded-xl" aria-label="Filter by type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All types</SelectItem>
              <SelectItem value="expense">Expenses</SelectItem>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="transfer">Transfers</SelectItem>
            </SelectContent>
          </Select>
          <Select value={search.period ?? ALL} onValueChange={(v) => setFilter("period", v)}>
            <SelectTrigger className="h-10 rounded-xl" aria-label="Filter by date">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All dates</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={y}>
                  Year {y}
                </SelectItem>
              ))}
              {months.map((k) => (
                <SelectItem key={k} value={k}>
                  {monthLabel(k, true)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            className="rounded-xl"
            disabled={!hasFilters}
            onClick={() => void navigate({ to: ".", replace: true, search: {} })}
          >
            Clear
          </Button>
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={NotebookText}
            title={hasFilters ? "No entries match these filters" : "Your journal is empty"}
            text={
              hasFilters
                ? "Try a different search or clear the filters."
                : "Add an expense, income or transfer to start your journal."
            }
          />
        ) : (
          <ul className="divide-y divide-border/70">
            {shown.map((e) => {
              const k = KIND[e.kind];
              return (
                <li
                  key={`${e.kind}-${e.id}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3 sm:grid-cols-[auto_minmax(0,2fr)_5.5rem_minmax(0,1.4fr)_7rem_auto]"
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl",
                      k.box,
                    )}
                  >
                    <k.icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{e.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {e.date}
                      <span className="sm:hidden">
                        {" "}
                        · {k.label} · {e.category}
                      </span>
                      {e.note && ` · ${e.note}`}
                    </p>
                  </div>
                  <span className="hidden sm:block">
                    <Pill tone={k.tone}>{k.label}</Pill>
                  </span>
                  <span className="hidden truncate text-sm text-muted-foreground sm:block">
                    {e.category}
                  </span>
                  <span
                    className={cn(
                      "text-right text-sm font-semibold tabular-nums",
                      e.kind === "income" && "text-primary",
                      e.kind === "transfer" && "text-muted-foreground",
                    )}
                  >
                    {k.sign}
                    {money(e.amount)}
                  </span>
                  <div className="col-span-3 flex justify-end gap-1 sm:col-span-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-lg"
                      aria-label={`Edit ${e.title}`}
                      onClick={() => edit(e)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-lg text-destructive"
                      aria-label={`Delete ${e.title}`}
                      onClick={() => setToDelete(e)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <ExpenseDialog
        open={open === "expense"}
        onOpenChange={close}
        editing={editing?.kind === "expense" ? editing.item : null}
      />
      <IncomeDialog
        open={open === "income"}
        onOpenChange={close}
        editing={editing?.kind === "income" ? editing.item : null}
      />
      <TransferDialog
        open={open === "transfer"}
        onOpenChange={close}
        editing={editing?.kind === "transfer" ? editing.item : null}
      />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.title ?? ""}”?`}
        text="This removes it from your records and updates every total. It cannot be undone."
        onConfirm={() => {
          if (!toDelete) return;
          const { kind, id } = toDelete;
          update((s) => ({
            ...s,
            expenses: kind === "expense" ? s.expenses.filter((x) => x.id !== id) : s.expenses,
            incomes: kind === "income" ? s.incomes.filter((x) => x.id !== id) : s.incomes,
            transfers: kind === "transfer" ? s.transfers.filter((x) => x.id !== id) : s.transfers,
          }));
          toast.success(`${KIND[kind].label} deleted`);
          setToDelete(null);
        }}
      />
    </div>
  );
}
