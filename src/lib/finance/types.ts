export const CATEGORIES = [
  "Rent",
  "Food",
  "Transport",
  "Shopping",
  "Entertainment",
  "Education",
  "Healthcare",
  "Bills & Utilities",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PAYMENT_METHODS = ["UPI", "Debit Card", "Credit Card", "Cash", "Net Banking"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const RISK_PROFILES = ["Conservative", "Moderate", "Aggressive"] as const;
export type RiskProfile = (typeof RISK_PROFILES)[number];

export const GOAL_TYPES = [
  "Emergency fund",
  "Higher education",
  "Buying a vehicle",
  "Buying a house",
  "Retirement",
  "Wealth creation",
] as const;

export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];

export interface Income {
  id: string;
  title: string;
  amount: number;
  type: "Salary" | "Other";
  date: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: Category;
  date: string;
  method: PaymentMethod;
  description: string;
  recurring: boolean;
}

/** Places money can move between. A transfer is neither income nor an expense. */
export const TRANSFER_ACCOUNTS = [
  "Bank account",
  "Savings account",
  "Cash",
  "Digital wallet",
  "Credit card",
  "Investment account",
] as const;
export type TransferAccount = (typeof TRANSFER_ACCOUNTS)[number];

export interface Transfer {
  id: string;
  title: string;
  amount: number;
  date: string;
  from: TransferAccount;
  to: TransferAccount;
  note: string;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  /** Years the person wants to reach it in; chosen on the Investment Advisor page. */
  years?: number;
}

export interface Holding {
  id: string;
  name: string;
  category: string;
  amount: number;
}

export interface Budget {
  limits: Partial<Record<Category, number>>;
  emergency: number;
  investing: number;
  goals: number;
  savingsTarget: number;
}

export interface Profile {
  name: string;
  fixedExpenses: number;
  variableExpenses: number;
  currentSavings: number;
  horizonYears: number;
  riskPreference: RiskProfile;
}

export interface RiskResult {
  score: number;
  profile: RiskProfile;
  answers: number[];
  notes: string[];
}

export interface CalcInputs {
  initial: number;
  monthly: number;
  rate: number;
  years: number;
  compareRates: number[];
}

export interface Settings {
  currency: Currency;
  notify: { budget: boolean; spending: boolean; goals: boolean };
}

export interface FinanceState {
  onboarded: boolean;
  isSample: boolean;
  profile: Profile;
  incomes: Income[];
  expenses: Expense[];
  transfers: Transfer[];
  budget: Budget;
  goals: Goal[];
  holdings: Holding[];
  risk: RiskResult | null;
  calc: CalcInputs;
  settings: Settings;
}

export const EMPTY_STATE: FinanceState = {
  onboarded: false,
  isSample: false,
  profile: {
    name: "",
    fixedExpenses: 0,
    variableExpenses: 0,
    currentSavings: 0,
    horizonYears: 5,
    riskPreference: "Moderate",
  },
  incomes: [],
  expenses: [],
  transfers: [],
  budget: { limits: {}, emergency: 0, investing: 0, goals: 0, savingsTarget: 0 },
  goals: [],
  holdings: [],
  risk: null,
  calc: { initial: 10000, monthly: 5000, rate: 12, years: 10, compareRates: [8, 12, 15] },
  settings: { currency: "INR", notify: { budget: true, spending: true, goals: true } },
};
