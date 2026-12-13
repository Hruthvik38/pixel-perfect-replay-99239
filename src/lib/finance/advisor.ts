// The Investment Advisor's "My plan": how the monthly investing amount is split, and what
// each goal needs. Pure and rule-based; the optional AI explanation only explains these figures.
import { z } from "zod";
import { activeRisk, modelMix, monthKey, monthSummary, sum } from "./calc";
import { formatMoney } from "./format";
import { INVESTMENTS } from "./investments";
import { CURRENCIES, RISK_PROFILES, type FinanceState, type RiskProfile } from "./types";

/** Time frames a goal can be given on the advisor page, in years. */
export const GOAL_YEARS = [1, 2, 3, 5, 7, 10, 15, 20] as const;

/** Splits the monthly investing amount by the profile's illustrative mix; parts add up exactly. */
export function monthlyPlan(profile: RiskProfile, monthly: number) {
  const mix = modelMix(profile);
  const total = Math.max(0, Math.round(monthly));
  let left = total;
  return mix.map((x, i) => {
    const amount = i === mix.length - 1 ? left : Math.round((total * x.pct) / 100);
    left -= amount;
    return { name: x.name, pct: x.pct, amount, yearly: amount * 12 };
  });
}

export type Horizon = "Short term" | "Medium term" | "Long term";

/** Under 3 years is short, 3 to under 7 is medium, 7 or more is long. */
export const horizonOf = (years: number): Horizon =>
  years < 3 ? "Short term" : years < 7 ? "Medium term" : "Long term";

const HORIZON_REASON: Record<Horizon, string> = {
  "Short term":
    "Money needed within three years has little time to recover from a fall, so steadier, easy-to-withdraw options are usually considered.",
  "Medium term":
    "Three to seven years leaves some time to ride out ups and downs, so a mix of steadier and growth-oriented options is usually considered.",
  "Long term":
    "Seven years or more gives time to stay invested through market falls, so growth-oriented options are usually considered, within your risk profile.",
};

// Investment ids by time frame; short-term money ignores the profile and stays in steadier options.
const KINDS: Record<Horizon, Record<RiskProfile, string[]>> = {
  "Short term": {
    Conservative: ["fd", "rd", "debt-mf"],
    Moderate: ["fd", "rd", "debt-mf"],
    Aggressive: ["fd", "rd", "debt-mf"],
  },
  "Medium term": {
    Conservative: ["debt-mf", "fd", "govt"],
    Moderate: ["debt-mf", "index-mf", "fd"],
    Aggressive: ["index-mf", "debt-mf", "etf"],
  },
  "Long term": {
    Conservative: ["ppf", "govt", "index-mf"],
    Moderate: ["index-mf", "equity-mf", "ppf"],
    Aggressive: ["equity-mf", "index-mf", "etf"],
  },
};

export function kindsFor(years: number, profile: RiskProfile) {
  return KINDS[horizonOf(years)][profile].flatMap((id) => {
    const inv = INVESTMENTS.find((i) => i.id === id);
    return inv ? [inv.name] : [];
  });
}

export interface GoalPlan {
  id: string;
  name: string;
  remaining: number;
  /** Null until the person picks a time frame. */
  years: number | null;
  horizon: Horizon | null;
  /** Amount to set aside each month to reach the goal in time, before any growth. */
  monthly: number | null;
  kinds: string[];
  reason: string;
}

export function goalPlans(s: FinanceState): GoalPlan[] {
  const { profile } = activeRisk(s);
  return s.goals.map((g) => {
    const remaining = Math.max(0, g.target - g.saved);
    const years = g.years && g.years > 0 ? g.years : null;
    const horizon = years ? horizonOf(years) : null;
    return {
      id: g.id,
      name: g.name,
      remaining,
      years,
      horizon,
      monthly: years ? Math.ceil(remaining / (years * 12)) : null,
      kinds: years ? kindsFor(years, profile) : [],
      reason: horizon ? HORIZON_REASON[horizon] : "",
    };
  });
}

/** What the goals with a time frame need each month, against the amount set aside for goals. */
export function goalsFit(plans: GoalPlan[], goalsBudget: number) {
  const needed = sum(plans.map((p) => p.monthly ?? 0));
  return { needed, budget: goalsBudget, shortfall: Math.max(0, needed - goalsBudget) };
}

const amount = z.number().finite().min(-1e12).max(1e12);
const label = z.string().max(160);

export const advisorContextSchema = z.object({
  currency: z.enum(CURRENCIES),
  isSample: z.boolean(),
  riskProfile: z.enum(RISK_PROFILES),
  assessed: z.boolean(),
  score: z.number().min(0).max(100).nullable(),
  notes: z.array(z.string().max(400)).max(10),
  income: amount,
  available: amount,
  investing: amount,
  goalsBudget: amount,
  plan: z.array(z.object({ name: label, pct: z.number().min(0).max(100), amount })).max(8),
  goals: z
    .array(
      z.object({
        name: label,
        remaining: amount,
        years: z.number().min(0).max(60).nullable(),
        horizon: label.nullable(),
        monthly: amount.nullable(),
        kinds: z.array(label).max(5),
      }),
    )
    .max(20),
});
export type AdvisorContext = z.infer<typeof advisorContextSchema>;
export const advisorRequestSchema = z.object({ context: advisorContextSchema });
export type AdvisorRequest = z.infer<typeof advisorRequestSchema>;

export function buildAdvisorContext(s: FinanceState, now: Date): AdvisorContext {
  const key = monthKey(now);
  const m = monthSummary(s, key, key);
  const risk = activeRisk(s);
  return {
    currency: s.settings.currency,
    isSample: s.isSample,
    riskProfile: risk.profile,
    assessed: risk.assessed,
    score: s.risk ? Math.min(100, Math.max(0, s.risk.score)) : null,
    notes: (s.risk?.notes ?? []).slice(0, 10).map((n) => n.slice(0, 400)),
    income: m.income,
    available: m.savings,
    investing: s.budget.investing,
    goalsBudget: s.budget.goals,
    plan: monthlyPlan(risk.profile, s.budget.investing).map(({ name, pct, amount }) => ({
      name,
      pct,
      amount,
    })),
    goals: goalPlans(s)
      .slice(0, 20)
      .map((g) => ({
        name: g.name.slice(0, 160),
        remaining: g.remaining,
        years: g.years,
        horizon: g.horizon,
        monthly: g.monthly,
        kinds: g.kinds,
      })),
  };
}

/** Plain-text rendering of the plan for the model prompt. */
export function advisorContextToText(c: AdvisorContext) {
  return [
    `Currency: ${c.currency}; write amounts like ${formatMoney(123456, c.currency)}.`,
    c.isSample ? "These figures are illustrative sample data, not the person's real finances." : "",
    `Risk profile: ${c.riskProfile} (${c.assessed ? `from the app's seven-question assessment${c.score === null ? "" : `, score ${c.score} out of 100`}` : "self-selected, assessment not taken"}).`,
    ...c.notes.map((n) => `- Assessment note: ${n}`),
    `Monthly income ${c.income}, available after expenses ${c.available}.`,
    `Monthly investing amount ${c.investing}, split by the app's rule for this profile:`,
    ...c.plan.map((p) => `- ${p.name}: ${p.pct}% = ${p.amount} a month`),
    `Monthly amount set aside for goals: ${c.goalsBudget}.`,
    "Goals (amount still needed / time frame / monthly amount needed with no growth assumed / kinds of investment the app's rule lists):",
    ...c.goals.map((g) =>
      g.years === null
        ? `- ${g.name}: ${g.remaining} still needed; no time frame set`
        : `- ${g.name}: ${g.remaining} / ${g.years} years (${g.horizon}) / ${g.monthly} / ${g.kinds.join(", ")}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
