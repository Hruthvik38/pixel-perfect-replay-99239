// Report data as plain rows. The Reports page turns these into an Excel file in
// the browser; a backend (e.g. OpenPyXL) can build the same sheets from this shape.
import {
  activeRisk,
  byCategory,
  modelMix,
  monthKey,
  monthLabel,
  monthSummary,
  projection,
  recentMonths,
  savingsRate,
  sum,
} from "./calc";
import { CATEGORIES, type FinanceState } from "./types";

export type Period = "monthly" | "quarterly" | "annual";
export const PERIOD_MONTHS: Record<Period, number> = { monthly: 1, quarterly: 3, annual: 12 };
export const PERIOD_LABEL: Record<Period, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  annual: "Annual",
};

export function reportData(s: FinanceState, period: Period, now: Date) {
  const current = monthKey(now);
  const keys = recentMonths(PERIOD_MONTHS[period], now);
  const months = keys.map((k) => monthSummary(s, k, current)).filter((m) => m.hasData);
  const tx = s.expenses
    .filter((e) => keys.includes(monthKey(e.date)))
    .sort((a, b) => b.date.localeCompare(a.date));
  const income = sum(months.map((m) => m.income));
  const expenses = sum(months.map((m) => m.expenses));
  const onCredit = sum(months.map((m) => m.onCredit));
  const cats = byCategory(tx);
  const n = Math.max(1, months.length);
  const budget = CATEGORIES.map((c) => ({
    category: c,
    limit: (s.budget.limits[c] ?? 0) * n,
    spent: cats.find((r) => r.category === c)?.amount ?? 0,
  })).filter((b) => b.limit > 0 || b.spent > 0);
  const first = months[0];
  const last = months[months.length - 1];
  const range =
    first && last && first.key !== last.key
      ? `${monthLabel(first.key, true)} – ${monthLabel(last.key, true)}`
      : monthLabel(current, true);
  return {
    range,
    months,
    tx,
    income,
    expenses,
    onCredit,
    savings: income - (expenses - onCredit),
    rate: savingsRate(income, expenses - onCredit),
    cats,
    budget,
    estimated: months.some((m) => m.estimated),
  };
}

type Cell = string | number;
export interface Sheet {
  name: string;
  rows: Cell[][];
}

export function buildReportSheets(s: FinanceState, period: Period, now: Date): Sheet[] {
  const r = reportData(s, period, now);
  const risk = activeRisk(s);
  const p = projection(s.calc);
  const pct = (n: number) => Math.round(n * 10) / 10;
  return [
    {
      name: "Financial Summary",
      rows: [
        ["Finora AI – Smart Expense and Investment Advisor"],
        [`${PERIOD_LABEL[period]} financial report`, r.range],
        ["Prepared for", s.profile.name || "—"],
        [s.isSample ? "Illustrative sample data" : "User-entered data"],
        [],
        ["Metric", `Amount (${s.settings.currency})`],
        ["Total income", r.income],
        ["Total expenses", r.expenses],
        ["Paid by credit card (not taken from income)", r.onCredit],
        ["Total savings", r.savings],
        ["Savings rate (%)", pct(r.rate)],
        ["Risk profile", `${risk.profile} (${risk.assessed ? "assessed" : "self-selected"})`],
        [],
        ["Month", "Income", "Expenses", "Savings", "Savings rate (%)"],
        ...r.months.map((m): Cell[] => [monthLabel(m.key, true), m.income, m.expenses, m.savings, pct(m.rate)]),
      ],
    },
    {
      name: "Income Details",
      rows: [
        ["Source", "Type", "Monthly amount", "Income date"],
        ...s.incomes.map((i): Cell[] => [i.title, i.type, i.amount, i.date]),
        ["Total monthly income", "", sum(s.incomes.map((i) => i.amount)), ""],
      ],
    },
    {
      name: "Expense Details",
      rows: [
        ["Date", "Title", "Category", "Payment method", "Recurring", "Amount", "Description"],
        ...r.tx.map((e): Cell[] => [e.date, e.title, e.category, e.method, e.recurring ? "Yes" : "No", e.amount, e.description]),
        [],
        ["Category", "Total", "Share (%)"],
        ...r.cats.map((c): Cell[] => [c.category, c.amount, r.expenses > 0 ? pct((c.amount / r.expenses) * 100) : 0]),
      ],
    },
    {
      name: "Budget Allocation",
      rows: [
        ["Monthly allocation of available balance", "Amount"],
        ["Emergency fund", s.budget.emergency],
        ["Long-term investing", s.budget.investing],
        ["Goals and buffer", s.budget.goals],
        [],
        ["Category", "Budget for period", "Actual spending", "Remaining"],
        ...r.budget.map((b): Cell[] => [b.category, b.limit, b.spent, b.limit - b.spent]),
      ],
    },
    {
      name: "Savings Analysis",
      rows: [
        ["Monthly savings target", s.budget.savingsTarget],
        ["Savings in period", r.savings],
        ["Savings rate (%)", pct(r.rate)],
        [],
        ["Goal", "Target", "Saved", "Progress (%)"],
        ...s.goals.map((g): Cell[] => [g.name, g.target, g.saved, g.target > 0 ? pct((g.saved / g.target) * 100) : 0]),
      ],
    },
    {
      name: "Investment Projection",
      rows: [
        ["Hypothetical projection. Returns are assumptions, not guarantees or predictions. Actual values can be lower and losses are possible. Excludes taxes, fees and inflation."],
        [],
        ["Initial investment", s.calc.initial],
        ["Monthly SIP", s.calc.monthly],
        ["Assumed annual return (%)", s.calc.rate],
        ["Duration (years)", s.calc.years],
        [],
        ["Year", "Total invested", "Estimated value", "Estimated gains"],
        ...p.yearly.map((y): Cell[] => [y.year, Math.round(y.invested), Math.round(y.value), Math.round(y.gains)]),
        [],
        ["Illustrative educational mix", "Share (%)", "Monthly amount"],
        ...modelMix(risk.profile).map((m): Cell[] => [m.name, m.pct, Math.round((s.budget.investing * m.pct) / 100)]),
        [],
        ["Existing holdings", "Category", "Amount"],
        ...s.holdings.map((h): Cell[] => [h.name, h.category, h.amount]),
      ],
    },
  ];
}
