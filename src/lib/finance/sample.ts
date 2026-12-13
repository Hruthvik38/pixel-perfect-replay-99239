import { monthKey, suggestAllocation } from "./calc";
import { EMPTY_STATE, type Category, type Expense, type FinanceState, type PaymentMethod } from "./types";

type Row = [title: string, category: Category, method: PaymentMethod, day: number, recurring: boolean];

const ROWS: Row[] = [
  ["Monthly rent", "Rent", "Net Banking", 1, true],
  ["Electricity & internet", "Bills & Utilities", "UPI", 3, true],
  ["Groceries", "Food", "UPI", 2, false],
  ["Dining out", "Food", "Credit Card", 6, false],
  ["Metro & cab rides", "Transport", "UPI", 4, false],
  ["Clothing", "Shopping", "Debit Card", 5, false],
  ["Movies & streaming", "Entertainment", "Credit Card", 5, true],
  ["Weekend outing", "Entertainment", "UPI", 7, false],
  ["Pharmacy", "Healthcare", "Cash", 8, false],
  ["Online course", "Education", "Debit Card", 9, false],
];

// Amounts per row; index 0 is the current month (total ₹25,000), then older months.
const AMOUNTS: number[][] = [
  [10000, 1500, 3000, 2500, 2000, 2000, 1500, 2000, 500, 0],
  [10000, 1450, 2800, 2000, 2100, 1800, 1400, 1600, 400, 0],
  [10000, 1600, 2900, 2600, 2200, 2500, 1500, 1300, 0, 1200],
  [10000, 1550, 2700, 1900, 1900, 1500, 1400, 1100, 600, 0],
  [10000, 1700, 3100, 2400, 2300, 2800, 1500, 900, 0, 0],
  [10000, 1500, 2600, 2100, 2000, 1700, 1400, 1200, 300, 1200],
];

/** Illustrative demo data from the project presentation, dated relative to `now`. */
export function buildSample(now: Date): FinanceState {
  const expenses: Expense[] = [];
  AMOUNTS.forEach((amounts, offset) => {
    const first = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = monthKey(first);
    ROWS.forEach(([title, category, method, day, recurring], i) => {
      const amount = amounts[i] ?? 0;
      if (amount <= 0) return;
      const d = offset === 0 ? Math.min(day, now.getDate()) : day * 3 - 2;
      expenses.push({
        id: `sample-${offset}-${i}`,
        title,
        amount,
        category,
        method,
        recurring,
        description: "",
        date: `${key}-${String(d).padStart(2, "0")}`,
      });
    });
  });
  const payday = `${monthKey(now)}-01`;
  return {
    ...EMPTY_STATE,
    onboarded: true,
    isSample: true,
    profile: {
      name: "Aarav Sharma",
      fixedExpenses: 11500,
      variableExpenses: 13500,
      currentSavings: 60000,
      horizonYears: 10,
      riskPreference: "Moderate",
    },
    incomes: [{ id: "sample-salary", title: "Monthly salary", amount: 50000, type: "Salary", date: payday }],
    expenses,
    transfers: [
      {
        id: "sample-transfer-1",
        title: "Emergency fund top-up",
        amount: 5000,
        date: `${monthKey(now)}-02`,
        from: "Bank account",
        to: "Savings account",
        note: "",
      },
      {
        id: "sample-transfer-2",
        title: "Cash withdrawal",
        amount: 2000,
        date: `${monthKey(now)}-03`,
        from: "Bank account",
        to: "Cash",
        note: "",
      },
    ],
    budget: {
      limits: {
        Rent: 10000,
        Food: 6000,
        Transport: 2500,
        Shopping: 2500,
        Entertainment: 3000,
        Education: 1500,
        Healthcare: 1000,
        "Bills & Utilities": 2000,
        Other: 1000,
      },
      ...suggestAllocation(25000),
      savingsTarget: 20000,
    },
    goals: [
      { id: "sample-g1", name: "Emergency fund", target: 150000, saved: 60000 },
      { id: "sample-g2", name: "Buying a vehicle", target: 300000, saved: 45000 },
      { id: "sample-g3", name: "Wealth creation", target: 1000000, saved: 120000 },
    ],
    holdings: [
      { id: "sample-h1", name: "Nifty 50 index fund (demo)", category: "Index Mutual Funds", amount: 60000 },
      { id: "sample-h2", name: "PPF account (demo)", category: "Public Provident Fund (PPF)", amount: 40000 },
      { id: "sample-h3", name: "Bank fixed deposit (demo)", category: "Fixed Deposits", amount: 50000 },
    ],
  };
}
