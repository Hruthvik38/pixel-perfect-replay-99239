// Backup file format and saved-state recovery for a person's finances.
import { z } from "zod";
import {
  CATEGORIES,
  CURRENCIES,
  PAYMENT_METHODS,
  RISK_PROFILES,
  TRANSFER_ACCOUNTS,
  EMPTY_STATE,
  type Budget,
  type FinanceState,
} from "./types";

export const BACKUP_APP = "finora-ai";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

const amount = z.number().finite().nonnegative();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const text = z.string().max(300);

const stateSchema = z.object({
  onboarded: z.boolean(),
  isSample: z.boolean(),
  profile: z.object({
    name: text,
    fixedExpenses: amount,
    variableExpenses: amount,
    currentSavings: amount,
    horizonYears: z.number().finite().positive(),
    riskPreference: z.enum(RISK_PROFILES),
  }),
  incomes: z.array(
    z.object({ id: text, title: text, amount, type: z.enum(["Salary", "Other"]), date }),
  ),
  expenses: z.array(
    z.object({
      id: text,
      title: text,
      amount,
      category: z.enum(CATEGORIES),
      date,
      method: z.enum(PAYMENT_METHODS),
      description: text,
      recurring: z.boolean(),
    }),
  ),
  // Backups made before transfers existed have none.
  transfers: z
    .array(
      z.object({
        id: text,
        title: text,
        amount,
        date,
        from: z.enum(TRANSFER_ACCOUNTS),
        to: z.enum(TRANSFER_ACCOUNTS),
        note: text,
      }),
    )
    .default([]),
  budget: z.object({
    limits: z.record(z.string(), amount),
    emergency: amount,
    investing: amount,
    goals: amount,
    savingsTarget: amount,
  }),
  goals: z.array(
    z.object({
      id: text,
      name: text,
      target: amount,
      saved: amount,
      years: z.number().positive().max(60).optional(),
    }),
  ),
  holdings: z.array(z.object({ id: text, name: text, category: text, amount })),
  risk: z
    .object({
      score: z.number().finite(),
      profile: z.enum(RISK_PROFILES),
      answers: z.array(z.number()),
      notes: z.array(z.string()),
    })
    .nullable(),
  calc: z.object({
    initial: z.number().finite(),
    monthly: z.number().finite(),
    rate: z.number().finite(),
    years: z.number().finite(),
    compareRates: z.array(z.number().finite()),
  }),
  settings: z.object({
    currency: z.enum(CURRENCIES),
    notify: z.object({ budget: z.boolean(), spending: z.boolean(), goals: z.boolean() }),
  }),
});

const fileSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.number(),
  exportedAt: z.string(),
  data: z.unknown(),
});

export function buildBackup(state: FinanceState, now: Date) {
  return JSON.stringify(
    { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data: state },
    null,
    2,
  );
}

export type BackupResult =
  | { ok: true; state: FinanceState; exportedAt: string }
  | { ok: false; error: string };

export function parseBackup(raw: string): BackupResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not a Finora AI backup." };
  }
  const file = fileSchema.safeParse(json);
  if (!file.success) return { ok: false, error: "This file is not a Finora AI backup." };
  if (file.data.version > BACKUP_VERSION) {
    return { ok: false, error: "This backup was made by a newer version of Finora AI." };
  }
  const parsed = stateSchema.safeParse(file.data.data);
  if (!parsed.success) {
    return { ok: false, error: "This backup is damaged or incomplete, so nothing was changed." };
  }
  const d = parsed.data;
  const limits: Budget["limits"] = {};
  for (const c of CATEGORIES) {
    const v = d.budget.limits[c];
    if (v !== undefined) limits[c] = v;
  }
  return {
    ok: true,
    exportedAt: file.data.exportedAt,
    state: {
      ...d,
      budget: { ...d.budget, limits },
      goals: d.goals.map(({ years, ...g }) => (years === undefined ? g : { ...g, years })),
    },
  };
}

/** Rebuilds a saved state from storage, filling anything missing with the defaults. */
export function restoreSavedState(raw: unknown): FinanceState {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return EMPTY_STATE;
  const p = raw as Partial<FinanceState>;
  return {
    ...EMPTY_STATE,
    ...p,
    transfers: Array.isArray(p.transfers) ? p.transfers : [],
    profile: { ...EMPTY_STATE.profile, ...p.profile },
    budget: { ...EMPTY_STATE.budget, ...p.budget },
    calc: { ...EMPTY_STATE.calc, ...p.calc },
    settings: {
      ...EMPTY_STATE.settings,
      ...p.settings,
      notify: { ...EMPTY_STATE.settings.notify, ...p.settings?.notify },
    },
  };
}
