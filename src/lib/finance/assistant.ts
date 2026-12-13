// Shapes the saved finances into the compact summary the AI assistant reads.
// Pure and client-safe: the page builds it, the server validates and renders it.
import { z } from "zod";
import {
  activeRisk,
  byCategory,
  expensesIn,
  monthKey,
  monthLabel,
  monthlySeries,
  monthSummary,
  sum,
} from "./calc";
import { formatMoney } from "./format";
import { CATEGORIES, CURRENCIES, RISK_PROFILES, type FinanceState } from "./types";

export const MAX_QUESTION_CHARS = 2000;
/** Only the most recent turns are sent with each question. */
export const MAX_TURNS = 20;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  parts: { type: "text"; text: string }[];
}

export const messageText = (m: ChatMessage) => m.parts.map((p) => p.text).join("");

const amount = z.number().finite().min(-1e12).max(1e12);
const label = z.string().max(120);

export const assistantContextSchema = z.object({
  currency: z.enum(CURRENCIES),
  month: label,
  isSample: z.boolean(),
  expensesEstimated: z.boolean(),
  income: amount,
  expenses: amount,
  onCredit: amount.default(0),
  available: amount,
  savingsRatePct: amount,
  riskProfile: z.enum(RISK_PROFILES),
  categories: z
    .array(
      z.object({ category: z.enum(CATEGORIES), spent: amount, limit: amount, lastMonth: amount }),
    )
    .max(CATEGORIES.length),
  history: z
    .array(z.object({ month: label, income: amount, expenses: amount, saved: amount }))
    .max(12),
  largest: z
    .array(z.object({ title: label, category: z.enum(CATEGORIES), amount, date: label }))
    .max(10),
  recurringTotal: amount,
  plan: z.object({ emergency: amount, investing: amount, goals: amount, savingsTarget: amount }),
  goals: z.array(z.object({ name: label, target: amount, saved: amount })).max(20),
});
export type AssistantContext = z.infer<typeof assistantContextSchema>;

export const assistantRequestSchema = z.object({
  context: assistantContextSchema,
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().min(1).max(12000) }))
    .min(1)
    .max(MAX_TURNS),
});
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;

const clip = (s: string) => s.slice(0, 120);

export function buildAssistantContext(s: FinanceState, now: Date): AssistantContext {
  const key = monthKey(now);
  const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const m = monthSummary(s, key, key);
  const tx = expensesIn(s.expenses, key);
  const cur = new Map(byCategory(tx).map((r) => [r.category, r.amount]));
  const prev = new Map(
    byCategory(expensesIn(s.expenses, prevKey)).map((r) => [r.category, r.amount]),
  );
  return {
    currency: s.settings.currency,
    month: monthLabel(key, true),
    isSample: s.isSample,
    expensesEstimated: m.estimated,
    income: m.income,
    expenses: m.expenses,
    onCredit: m.onCredit,
    available: m.savings,
    savingsRatePct: Math.round(m.rate * 10) / 10,
    riskProfile: activeRisk(s).profile,
    categories: CATEGORIES.map((c) => ({
      category: c,
      spent: cur.get(c) ?? 0,
      limit: s.budget.limits[c] ?? 0,
      lastMonth: prev.get(c) ?? 0,
    })).filter((r) => r.spent > 0 || r.limit > 0 || r.lastMonth > 0),
    history: monthlySeries(s, 6, now).map((h) => ({
      month: monthLabel(h.key, true),
      income: h.income,
      expenses: h.expenses,
      saved: h.savings,
    })),
    largest: [...tx]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10)
      .map((e) => ({ title: clip(e.title), category: e.category, amount: e.amount, date: e.date })),
    recurringTotal: sum(tx.filter((e) => e.recurring).map((e) => e.amount)),
    plan: {
      emergency: s.budget.emergency,
      investing: s.budget.investing,
      goals: s.budget.goals,
      savingsTarget: s.budget.savingsTarget,
    },
    goals: s.goals
      .slice(0, 20)
      .map((g) => ({ name: clip(g.name), target: g.target, saved: g.saved })),
  };
}

/** Plain-text rendering of the summary for the model prompt. */
export function contextToText(c: AssistantContext) {
  const lines = [
    `Currency: ${c.currency}; write amounts like ${formatMoney(123456, c.currency)}. Current month: ${c.month}.`,
    c.isSample ? "These figures are illustrative sample data, not the person's real finances." : "",
    `Income ${c.income}, expenses ${c.expenses}${c.expensesEstimated ? " (an estimate given at setup; no transactions recorded this month)" : ""}${c.onCredit > 0 ? ` (of which ${c.onCredit} was paid by credit card: it counts as spending and is owed on the card, but is not taken out of this month's income)` : ""}, available ${c.available}, savings rate ${c.savingsRatePct}%.`,
    `Self-assessed risk profile: ${c.riskProfile}.`,
    "",
    "Categories this month (spent / monthly limit, 0 = no limit set / spent last month):",
    ...c.categories.map((r) => `- ${r.category}: ${r.spent} / ${r.limit} / ${r.lastMonth}`),
    "",
    "Recent months (income / expenses / saved):",
    ...c.history.map((h) => `- ${h.month}: ${h.income} / ${h.expenses} / ${h.saved}`),
    "",
    "Largest expenses this month:",
    ...c.largest.map((e) => `- ${e.date} ${e.title} (${e.category}): ${e.amount}`),
    `Recurring expenses this month total ${c.recurringTotal}.`,
    "",
    `Monthly plan: emergency fund ${c.plan.emergency}, investing ${c.plan.investing}, goals ${c.plan.goals}, savings target ${c.plan.savingsTarget}.`,
    "Goals (saved / target):",
    ...c.goals.map((g) => `- ${g.name}: ${g.saved} / ${g.target}`),
  ];
  return lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n");
}
