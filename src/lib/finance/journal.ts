// One dated list of everything recorded: expenses, income sources and transfers.
// Pure, so a future backend can build the same rows.
import { monthKey, sum } from "./calc";
import type { Expense, FinanceState, Income, Transfer } from "./types";

export const JOURNAL_KINDS = ["expense", "income", "transfer"] as const;
export type JournalKind = (typeof JOURNAL_KINDS)[number];

interface Common {
  id: string;
  title: string;
  date: string;
  /** Expense category, income type, or "From → To" for a transfer. */
  category: string;
  amount: number;
  note: string;
}
export type JournalEntry = Common &
  (
    | { kind: "expense"; item: Expense }
    | { kind: "income"; item: Income }
    | { kind: "transfer"; item: Transfer }
  );

/** Every record as one list, newest first. Income sources are dated from when they start. */
export function journalEntries(s: FinanceState): JournalEntry[] {
  const rows: JournalEntry[] = [
    ...s.expenses.map((e): JournalEntry => ({
      kind: "expense",
      item: e,
      id: e.id,
      title: e.title,
      date: e.date,
      category: e.category,
      amount: e.amount,
      note: e.description,
    })),
    ...s.incomes.map((i): JournalEntry => ({
      kind: "income",
      item: i,
      id: i.id,
      title: i.title,
      date: i.date,
      category: i.type === "Salary" ? "Salary" : "Additional income",
      amount: i.amount,
      note: "Monthly amount",
    })),
    ...s.transfers.map((t): JournalEntry => ({
      kind: "transfer",
      item: t,
      id: t.id,
      title: t.title,
      date: t.date,
      category: `${t.from} → ${t.to}`,
      amount: t.amount,
      note: t.note,
    })),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

export interface JournalFilter {
  q?: string | undefined;
  kind?: string | undefined;
  /** A year ("2026") or a month ("2026-12"). */
  period?: string | undefined;
}

export function filterJournal(entries: JournalEntry[], f: JournalFilter) {
  const q = (f.q ?? "").trim().toLowerCase();
  return entries.filter(
    (e) =>
      (!q || `${e.title} ${e.category} ${e.note}`.toLowerCase().includes(q)) &&
      (!f.kind || e.kind === f.kind) &&
      (!f.period || e.date.startsWith(f.period)),
  );
}

/** Totals per kind. Transfers are reported on their own and never netted against the others. */
export function journalTotals(entries: JournalEntry[]) {
  const of = (k: JournalKind) => sum(entries.filter((e) => e.kind === k).map((e) => e.amount));
  return { expenses: of("expense"), income: of("income"), transfers: of("transfer") };
}

export const journalMonths = (entries: JournalEntry[]) =>
  [...new Set(entries.map((e) => monthKey(e.date)))].sort().reverse();
