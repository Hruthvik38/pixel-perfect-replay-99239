// Pure financial calculations. No browser APIs here, so a future backend
// (FastAPI / database / LLM) can mirror or replace any of these functions.
import {
  CATEGORIES,
  type Category,
  type CalcInputs,
  type Expense,
  type FinanceState,
  type RiskProfile,
} from "./types";

export type Fmt = (n: number) => string;

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const monthKey = (d: Date | string) =>
  typeof d === "string" ? d.slice(0, 7) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const toISO = (d: Date) => `${monthKey(d)}-${pad(d.getDate())}`;

export function monthLabel(key: string, withYear = false) {
  const [y, m] = key.split("-");
  const name = MONTHS[Number(m) - 1] ?? "";
  return withYear ? `${name} ${y}` : name;
}

/** The last n month keys, oldest first, ending with the month of `now`. */
export function recentMonths(n: number, now: Date) {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
  return out;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const totalIncome = (s: FinanceState) => sum(s.incomes.map((i) => i.amount));
export const expensesIn = (expenses: Expense[], key: string) =>
  expenses.filter((e) => monthKey(e.date) === key);

export function byCategory(expenses: Expense[]) {
  const map = new Map<Category, number>();
  for (const e of expenses) map.set(e.category, (map.get(e.category) ?? 0) + e.amount);
  return CATEGORIES.map((c) => ({ category: c, amount: map.get(c) ?? 0 }))
    .filter((r) => r.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

/**
 * Available Balance = Income - Expenses paid from income; Savings Rate = Available / Income x 100.
 * Pass expenses without the part paid by credit card (see monthSummary).
 */
export function savingsRate(income: number, expenses: number) {
  return income > 0 ? ((income - expenses) / income) * 100 : 0;
}

export interface MonthSummary {
  key: string;
  label: string;
  income: number;
  expenses: number;
  /** Part of expenses paid by credit card: still spending, but not taken out of income. */
  onCredit: number;
  savings: number;
  rate: number;
  /** True when no transactions exist and the onboarding estimate is used instead. */
  estimated: boolean;
  hasData: boolean;
}

export function monthSummary(s: FinanceState, key: string, currentKey: string): MonthSummary {
  const tx = expensesIn(s.expenses, key);
  const hasTx = tx.length > 0;
  const isCurrent = key === currentKey;
  const estimated = !hasTx && isCurrent;
  const expenses = hasTx
    ? sum(tx.map((e) => e.amount))
    : estimated
      ? s.profile.fixedExpenses + s.profile.variableExpenses
      : 0;
  const onCredit = sum(tx.filter((e) => e.method === "Credit Card").map((e) => e.amount));
  const fromIncome = expenses - onCredit;
  const hasData = hasTx || isCurrent;
  const income = hasData ? totalIncome(s) : 0;
  return {
    key,
    label: monthLabel(key),
    income,
    expenses,
    onCredit,
    savings: income - fromIncome,
    rate: savingsRate(income, fromIncome),
    estimated,
    hasData,
  };
}

export function monthlySeries(s: FinanceState, n: number, now: Date) {
  const current = monthKey(now);
  return recentMonths(n, now)
    .map((k) => monthSummary(s, k, current))
    .filter((m) => m.hasData);
}

export function averageDailySpend(total: number, key: string, now: Date) {
  const [y, m] = key.split("-").map(Number);
  const days = key === monthKey(now) ? now.getDate() : new Date(y ?? 0, m ?? 1, 0).getDate();
  return days > 0 ? total / days : 0;
}

/** Splits the available balance 20% / 68% / 12% (the ₹5,000 / ₹17,000 / ₹3,000 demo split). */
export function suggestAllocation(available: number) {
  if (available <= 0) return { emergency: 0, investing: 0, goals: 0 };
  const round = (n: number) => Math.round(n / 100) * 100;
  const emergency = round(available * 0.2);
  const investing = round(available * 0.68);
  return { emergency, investing, goals: Math.max(0, available - emergency - investing) };
}

// ---------- Investment growth ----------

/** End-of-month SIP: FV = P x ((1 + r)^n - 1) / r, with r = annual / 12 / 100. */
export function sipFutureValue(monthly: number, annualRate: number, years: number) {
  const n = years * 12;
  const r = annualRate / 12 / 100;
  if (r === 0) return monthly * n;
  return monthly * ((Math.pow(1 + r, n) - 1) / r);
}

/** Lump sum: FV = P x (1 + annual / 100)^years. */
export function lumpSumFutureValue(initial: number, annualRate: number, years: number) {
  return initial * Math.pow(1 + annualRate / 100, years);
}

export function projectionAt(c: Pick<CalcInputs, "initial" | "monthly" | "rate">, years: number) {
  const invested = c.initial + c.monthly * 12 * years;
  const value =
    lumpSumFutureValue(c.initial, c.rate, years) + sipFutureValue(c.monthly, c.rate, years);
  return {
    year: years,
    invested,
    value,
    gains: value - invested,
    growthPct: invested > 0 ? ((value - invested) / invested) * 100 : 0,
  };
}

export function projection(c: Pick<CalcInputs, "initial" | "monthly" | "rate" | "years">) {
  const yearly = [];
  for (let y = 0; y <= c.years; y++) yearly.push(projectionAt(c, y));
  return { ...projectionAt(c, c.years), yearly };
}

// ---------- Alerts, tips, insights ----------

export interface Alert {
  id: string;
  kind: "budget" | "spending" | "goals";
  level: "warning" | "danger" | "success";
  title: string;
  message: string;
}

export function budgetAlerts(s: FinanceState, now: Date, fmt: Fmt): Alert[] {
  const key = monthKey(now);
  const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const cur = new Map(byCategory(expensesIn(s.expenses, key)).map((r) => [r.category, r.amount]));
  const prev = new Map(
    byCategory(expensesIn(s.expenses, prevKey)).map((r) => [r.category, r.amount]),
  );
  const out: Alert[] = [];
  for (const c of CATEGORIES) {
    const spent = cur.get(c) ?? 0;
    const limit = s.budget.limits[c] ?? 0;
    if (limit > 0 && spent > limit) {
      out.push({
        id: `over-${c}`,
        kind: "budget",
        level: "danger",
        title: `${c} budget exceeded`,
        message: `You spent ${fmt(spent)} against a limit of ${fmt(limit)} (${fmt(spent - limit)} over).`,
      });
    } else if (limit > 0 && spent >= limit * 0.8) {
      out.push({
        id: `near-${c}`,
        kind: "budget",
        level: "warning",
        title: `${c} is close to its limit`,
        message: `${fmt(spent)} of ${fmt(limit)} used (${Math.round((spent / limit) * 100)}%).`,
      });
    }
    const before = prev.get(c) ?? 0;
    if (before > 0 && spent - before >= 500 && spent > before * 1.25) {
      out.push({
        id: `spike-${c}`,
        kind: "spending",
        level: "warning",
        title: `${c} spending is up`,
        message: `${fmt(spent)} this month vs ${fmt(before)} last month (+${Math.round(((spent - before) / before) * 100)}%).`,
      });
    }
  }
  const m = monthSummary(s, key, key);
  if (s.budget.savingsTarget > 0 && m.savings >= s.budget.savingsTarget) {
    out.push({
      id: "savings-goal",
      kind: "goals",
      level: "success",
      title: "Monthly savings goal reached",
      message: `You have ${fmt(m.savings)} available against a goal of ${fmt(s.budget.savingsTarget)}.`,
    });
  }
  for (const g of s.goals) {
    if (g.target > 0 && g.saved >= g.target) {
      out.push({
        id: `goal-${g.id}`,
        kind: "goals",
        level: "success",
        title: `${g.name} goal reached`,
        message: `You have saved ${fmt(g.saved)} of ${fmt(g.target)}.`,
      });
    }
  }
  return out.filter((a) => s.settings.notify[a.kind]);
}

const DISCRETIONARY: Category[] = ["Entertainment", "Shopping", "Food", "Transport", "Other"];

/** Suggested cut: about 30% of the category, rounded to the nearest ₹500. */
export function suggestedCut(spent: number) {
  if (spent < 1000) return 0;
  return Math.max(500, Math.round((spent * 0.3) / 500) * 500);
}

export function optimizerTips(s: FinanceState, now: Date, fmt: Fmt) {
  const key = monthKey(now);
  const m = monthSummary(s, key, key);
  return byCategory(expensesIn(s.expenses, key))
    .filter((r) => DISCRETIONARY.includes(r.category))
    .map((r) => ({ ...r, cut: suggestedCut(r.amount) }))
    .filter((r) => r.cut > 0)
    .slice(0, 4)
    .map((r) => ({
      category: r.category,
      cut: r.cut,
      text: `You spent ${fmt(r.amount)} on ${r.category.toLowerCase()} this month. Reducing this category by ${fmt(r.cut)} could increase your monthly savings to ${fmt(m.savings + r.cut)}.`,
    }));
}

export function activeRisk(s: FinanceState): { profile: RiskProfile; assessed: boolean } {
  return s.risk
    ? { profile: s.risk.profile, assessed: true }
    : { profile: s.profile.riskPreference, assessed: false };
}

export function insights(s: FinanceState, now: Date, fmt: Fmt): string[] {
  const key = monthKey(now);
  const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const m = monthSummary(s, key, key);
  const out: string[] = [];
  if (m.income > 0) {
    out.push(
      `Your savings rate is ${Math.round(m.rate)}% this month${m.estimated ? " (based on your estimated expenses)" : ""}.`,
    );
  }
  const cur = byCategory(expensesIn(s.expenses, key));
  const prev = new Map(
    byCategory(expensesIn(s.expenses, prevKey)).map((r) => [r.category, r.amount]),
  );
  const rise = cur
    .map((r) => ({ ...r, diff: r.amount - (prev.get(r.category) ?? r.amount) }))
    .filter((r) => r.diff > 0)
    .sort((a, b) => b.diff - a.diff)[0];
  if (rise) {
    out.push(
      `Your ${rise.category.toLowerCase()} expenses have increased by ${fmt(rise.diff)} compared with last month.`,
    );
  }
  const top = cur[0];
  if (top && m.expenses > 0) {
    out.push(
      `${top.category} is your largest category at ${Math.round((top.amount / m.expenses) * 100)}% of this month's spending.`,
    );
  }
  const emergency = s.goals.find((g) => g.name.toLowerCase().includes("emergency"));
  if (m.expenses > 0) {
    const cover = (emergency?.saved ?? 0) / m.expenses;
    if (cover < 6) {
      out.push(
        `Your emergency fund covers about ${cover.toFixed(1)} months of expenses. You could increase your emergency fund contribution.`,
      );
    }
  }
  const risk = activeRisk(s);
  const topic =
    risk.profile === "Conservative"
      ? "lower-risk, debt-oriented investment education"
      : risk.profile === "Moderate"
        ? "diversified investment education"
        : "long-term, equity-oriented investment education";
  out.push(
    `Based on your ${risk.assessed ? "assessed" : "selected"} ${risk.profile.toLowerCase()} risk profile, explore ${topic}.`,
  );
  return out;
}

/** Illustrative educational mix by risk profile. Not a recommendation. */
export function modelMix(profile: RiskProfile) {
  const mixes: Record<RiskProfile, [string, number][]> = {
    Conservative: [
      ["Fixed & recurring deposits", 40],
      ["Government schemes & PPF", 30],
      ["Debt mutual funds", 20],
      ["Index funds", 10],
    ],
    Moderate: [
      ["Index & equity mutual funds", 50],
      ["Debt mutual funds", 20],
      ["Government schemes & PPF", 15],
      ["Fixed deposits", 15],
    ],
    Aggressive: [
      ["Equity mutual funds", 45],
      ["Index funds & ETFs", 35],
      ["Debt mutual funds", 10],
      ["Government schemes & PPF", 10],
    ],
  };
  return mixes[profile].map(([name, pct]) => ({ name, pct }));
}
