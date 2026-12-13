import { describe, expect, it } from "vitest";
import {
  budgetAlerts,
  lumpSumFutureValue,
  monthKey,
  monthSummary,
  projection,
  savingsRate,
  sipFutureValue,
  suggestAllocation,
  suggestedCut,
} from "@/lib/finance/calc";
import {
  assistantRequestSchema,
  buildAssistantContext,
  contextToText,
} from "@/lib/finance/assistant";
import {
  advisorRequestSchema,
  buildAdvisorContext,
  goalPlans,
  goalsFit,
  horizonOf,
  kindsFor,
  monthlyPlan,
} from "@/lib/finance/advisor";
import { assessRisk } from "@/lib/finance/risk";
import { buildSample } from "@/lib/finance/sample";

const now = new Date(2026, 11, 9);
const fmt = (n: number) => `₹${n}`;

describe("budget rules", () => {
  it("savings rate is available balance over income", () => {
    expect(savingsRate(50000, 25000)).toBe(50);
    expect(savingsRate(0, 100)).toBe(0);
  });

  it("suggests ₹5,000 / ₹17,000 / ₹3,000 for ₹25,000 available", () => {
    expect(suggestAllocation(25000)).toEqual({ emergency: 5000, investing: 17000, goals: 3000 });
    expect(suggestAllocation(-10)).toEqual({ emergency: 0, investing: 0, goals: 0 });
  });

  it("sample month shows ₹50,000 income, ₹25,000 expenses, ₹25,000 saved", () => {
    const s = buildSample(now);
    const m = monthSummary(s, monthKey(now), monthKey(now));
    expect([m.income, m.expenses, m.savings, m.rate]).toEqual([50000, 25000, 25000, 50]);
  });

  it("counts credit card spending as an expense but does not take it out of income", () => {
    const base = buildSample(now);
    const tpl = base.expenses[0]!;
    const date = tpl.date.replace(/^\d{4}-\d{2}/, monthKey(now));
    const s = {
      ...base,
      expenses: [
        { ...tpl, id: "upi", amount: 1000, method: "UPI" as const, date },
        { ...tpl, id: "card", amount: 2000, method: "Credit Card" as const, date },
      ],
    };
    const m = monthSummary(s, monthKey(now), monthKey(now));
    expect([m.income, m.expenses, m.onCredit, m.savings]).toEqual([50000, 3000, 2000, 49000]);
    expect(m.rate).toBe(98);
  });

  it("uses the onboarding estimate when a month has no transactions", () => {
    const s = { ...buildSample(now), expenses: [] };
    const m = monthSummary(s, monthKey(now), monthKey(now));
    expect(m.estimated).toBe(true);
    expect(m.expenses).toBe(25000);
  });

  it("flags exceeded and near-limit budgets and a reached savings goal", () => {
    const ids = budgetAlerts(buildSample(now), now, fmt).map((a) => a.id);
    expect(ids).toContain("over-Entertainment");
    expect(ids).toContain("near-Food");
    expect(ids).toContain("savings-goal");
  });

  it("suggests cutting ₹1,000 from ₹3,500 of entertainment", () => {
    expect(suggestedCut(3500)).toBe(1000);
    expect(suggestedCut(600)).toBe(0);
  });
});

describe("investment growth", () => {
  it("SIP uses end-of-month contributions with monthly compounding", () => {
    expect(sipFutureValue(5000, 12, 10)).toBeCloseTo(1150193.45, 0);
    expect(sipFutureValue(5000, 0, 10)).toBe(600000);
  });

  it("lump sum compounds yearly", () => {
    expect(lumpSumFutureValue(10000, 12, 10)).toBeCloseTo(31058.48, 1);
  });

  it("adds both for ₹10,000 + ₹5,000 a month at 12% over 10 years", () => {
    const p = projection({ initial: 10000, monthly: 5000, rate: 12, years: 10 });
    expect(p.invested).toBe(610000);
    expect(Math.round(p.value)).toBe(1181252);
    expect(Math.round(p.gains)).toBe(571252);
    expect(p.yearly).toHaveLength(11);
  });
});

describe("risk assessment", () => {
  it("rates high answers as Aggressive", () => {
    expect(assessRisk([3, 3, 3, 3, 3, 3, 3], 0.5).profile).toBe("Aggressive");
  });
  it("rates low answers as Conservative", () => {
    expect(assessRisk([0, 1, 0, 0, 0, 1, 0], 0.5).profile).toBe("Conservative");
  });
  it("never rates above Moderate without an emergency fund", () => {
    expect(assessRisk([3, 3, 3, 3, 3, 0, 3], 0.5).profile).toBe("Moderate");
  });
  it("never rates above Moderate when expenses use over 80% of income", () => {
    expect(assessRisk([3, 3, 3, 3, 3, 3, 3], 0.9).profile).toBe("Moderate");
  });
  it("rates a horizon under a year as Conservative", () => {
    expect(assessRisk([3, 0, 3, 3, 3, 3, 3], 0.5).profile).toBe("Conservative");
  });
});

describe("backup and restore", () => {
  it("restores exactly what was exported", async () => {
    const { buildBackup, parseBackup } = await import("@/lib/finance/backup");
    const s = buildSample(now);
    const r = parseBackup(buildBackup(s, now));
    expect(r.ok && r.state).toEqual(s);
  });

  it("rejects other files and damaged backups without returning data", async () => {
    const { buildBackup, parseBackup } = await import("@/lib/finance/backup");
    expect(parseBackup("not json").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ hello: "world" })).ok).toBe(false);
    const file = JSON.parse(buildBackup(buildSample(now), now));
    file.data.expenses[0].amount = "lots";
    expect(parseBackup(JSON.stringify(file)).ok).toBe(false);
    file.data.expenses[0].amount = 100;
    file.version = 99;
    expect(parseBackup(JSON.stringify(file)).ok).toBe(false);
  });
});

describe("assistant summary", () => {
  const sample = buildSample(now);
  const ctx = buildAssistantContext(sample, now);

  it("carries the month totals and each category's spending against its limit", () => {
    const key = monthKey(now);
    const m = monthSummary(sample, key, key);
    expect(ctx).toMatchObject({
      income: m.income,
      expenses: m.expenses,
      available: m.savings,
    });
    const spent = ctx.categories.reduce((a, c) => a + c.spent, 0);
    expect(spent).toBe(m.expenses);
    for (const c of ctx.categories) expect(c.limit).toBe(sample.budget.limits[c.category] ?? 0);
    expect(contextToText(ctx)).toContain("illustrative sample data");
  });

  it("is accepted by the request check, which refuses an empty or oversized question", () => {
    const ok = { context: ctx, messages: [{ role: "user", text: "Where did my money go?" }] };
    expect(assistantRequestSchema.safeParse(ok).success).toBe(true);
    expect(assistantRequestSchema.safeParse({ context: ctx, messages: [] }).success).toBe(false);
    const huge = { context: ctx, messages: [{ role: "user", text: "x".repeat(12001) }] };
    expect(assistantRequestSchema.safeParse(huge).success).toBe(false);
  });
});

describe("saved state recovery", () => {
  it("fills missing parts with defaults and never trusts a non-object", async () => {
    const { restoreSavedState } = await import("@/lib/finance/backup");
    const { EMPTY_STATE } = await import("@/lib/finance/types");
    expect(restoreSavedState(null)).toEqual(EMPTY_STATE);
    expect(restoreSavedState([1, 2])).toEqual(EMPTY_STATE);
    const partial = restoreSavedState({ onboarded: true, profile: { name: "Aarav" } });
    expect(partial.onboarded).toBe(true);
    expect(partial.profile.name).toBe("Aarav");
    expect(partial.profile.horizonYears).toBe(EMPTY_STATE.profile.horizonYears);
    expect(partial.settings.notify.budget).toBe(true);
  });
});

describe("transaction journal", () => {
  it("lists expenses, income and transfers together, newest first", async () => {
    const { journalEntries, filterJournal, journalTotals } = await import("@/lib/finance/journal");
    const s = buildSample(now);
    const all = journalEntries(s);
    expect(all).toHaveLength(s.expenses.length + s.incomes.length + s.transfers.length);
    const dates = all.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
    const transfers = filterJournal(all, { kind: "transfer" });
    expect(transfers.map((t) => t.category)).toContain("Bank account → Savings account");
    expect(journalTotals(transfers)).toEqual({ expenses: 0, income: 0, transfers: 7000 });
    expect(filterJournal(all, { q: "emergency fund top", period: "2026-12" })).toHaveLength(1);
  });

  it("transfers never change income, expenses or savings", () => {
    const s = buildSample(now);
    const key = monthKey(now);
    const without = monthSummary({ ...s, transfers: [] }, key, key);
    expect(monthSummary(s, key, key)).toEqual(without);
    expect(without.income).toBe(50000);
  });

  it("loads backups and saved data made before transfers existed", async () => {
    const { buildBackup, parseBackup, restoreSavedState } = await import("@/lib/finance/backup");
    const { transfers: _t, ...old } = buildSample(now);
    const r = parseBackup(buildBackup(old as never, now));
    expect(r.ok && r.state.transfers).toEqual([]);
    expect(restoreSavedState(old).transfers).toEqual([]);
  });
});

describe("advisor plan", () => {
  it("splits the monthly investing amount in rupees for the risk profile, adding up exactly", () => {
    const plan = monthlyPlan("Moderate", 17000);
    expect(plan.map((p) => p.amount)).toEqual([8500, 3400, 2550, 2550]);
    expect(plan.reduce((a, p) => a + p.amount, 0)).toBe(17000);
    const odd = monthlyPlan("Aggressive", 9999);
    expect(odd.reduce((a, p) => a + p.amount, 0)).toBe(9999);
    expect(monthlyPlan("Conservative", 0).every((p) => p.amount === 0)).toBe(true);
  });

  it("works out what each goal needs a month from its time frame", () => {
    const base = buildSample(now);
    const s = {
      ...base,
      goals: [
        { id: "g1", name: "Vehicle", target: 300000, saved: 45000, years: 5 },
        { id: "g2", name: "Trip", target: 60000, saved: 0, years: 1 },
        { id: "g3", name: "Someday", target: 100000, saved: 0 },
      ],
    };
    const plans = goalPlans(s);
    expect(plans.map((p) => [p.remaining, p.monthly, p.horizon])).toEqual([
      [255000, 4250, "Medium term"],
      [60000, 5000, "Short term"],
      [100000, null, null],
    ]);
    expect(goalsFit(plans, 3000)).toEqual({ needed: 9250, budget: 3000, shortfall: 6250 });
    expect(advisorRequestSchema.safeParse({ context: buildAdvisorContext(s, now) }).success).toBe(
      true,
    );
  });

  it("keeps short-term goals in steadier options whatever the risk profile", () => {
    expect([horizonOf(2), horizonOf(3), horizonOf(7)]).toEqual([
      "Short term",
      "Medium term",
      "Long term",
    ]);
    expect(kindsFor(1, "Aggressive")).toEqual(kindsFor(1, "Conservative"));
    expect(kindsFor(1, "Aggressive")).not.toContain("Equity Mutual Funds");
    expect(kindsFor(10, "Aggressive")).toContain("Equity Mutual Funds");
  });

  it("restores a goal's time frame from a backup and loads older backups without one", async () => {
    const { buildBackup, parseBackup } = await import("@/lib/finance/backup");
    const withYears = { ...buildSample(now) };
    withYears.goals = withYears.goals.map((g, i) => (i === 0 ? { ...g, years: 5 } : g));
    const back = parseBackup(buildBackup(withYears, now));
    expect(back.ok && back.state.goals[0]?.years).toBe(5);
    expect(back.ok && back.state.goals[1]?.years).toBeUndefined();
  });
});
