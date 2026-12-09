import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RestoreBackupButton } from "@/components/finora/BackupRestore";
import { Field, Logo } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { monthKey, suggestAllocation } from "@/lib/finance/calc";
import { toNumber } from "@/lib/finance/format";
import { RISK_DESCRIPTIONS } from "@/lib/finance/risk";
import { GOAL_TYPES, RISK_PROFILES, type Goal, type RiskProfile } from "@/lib/finance/types";
import { useAccount } from "@/hooks/use-account";
import { cn } from "@/lib/utils";
import { newId, useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({
    meta: [
      { title: "Get started – Finora AI" },
      { name: "description", content: "Set up your financial profile: income, expenses, savings, goals and risk tolerance." },
      { property: "og:title", content: "Get started – Finora AI" },
      { property: "og:description", content: "Set up your financial profile: income, expenses, savings, goals and risk tolerance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Onboarding,
});

const STEPS = ["About you", "Income", "Expenses & savings", "Goals & risk"];
const GOAL_TARGETS: Record<string, number> = {
  "Higher education": 500000,
  "Buying a vehicle": 300000,
  "Buying a house": 2000000,
  Retirement: 5000000,
  "Wealth creation": 1000000,
};

function Onboarding() {
  const { state, ready, update, loadSample } = useFinance();
  const account = useAccount();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({
    name: "",
    salary: "",
    other: "",
    fixed: "",
    variable: "",
    savings: "",
    investments: "",
    goals: [] as string[],
    horizon: 5,
    risk: "Moderate" as RiskProfile,
  });

  // A new account starts with the name given at sign-up.
  useEffect(() => {
    if (ready && !state.onboarded) setF((p) => (p.name ? p : { ...p, name: account.full_name }));
  }, [ready, state.onboarded, account.full_name]);

  // Prefill when a returning user updates their profile.
  useEffect(() => {
    if (!ready || !state.onboarded) return;
    const str = (n: number) => (n ? String(n) : "");
    setF({
      name: state.profile.name,
      salary: str(state.incomes.filter((i) => i.type === "Salary").reduce((a, i) => a + i.amount, 0)),
      other: str(state.incomes.filter((i) => i.type === "Other").reduce((a, i) => a + i.amount, 0)),
      fixed: str(state.profile.fixedExpenses),
      variable: str(state.profile.variableExpenses),
      savings: str(state.profile.currentSavings),
      investments: str(state.holdings.reduce((a, h) => a + h.amount, 0)),
      goals: state.goals.map((g) => g.name),
      horizon: state.profile.horizonYears,
      risk: state.profile.riskPreference,
    });
  }, [ready, state.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  function validate() {
    const e: Record<string, string> = {};
    const nonNeg = (k: "other" | "fixed" | "variable" | "savings" | "investments") => {
      if (f[k] !== "" && toNumber(f[k]) < 0) e[k] = "Enter 0 or more";
    };
    if (step === 0 && f.name.trim().length < 2) e["name"] = "Please enter your full name";
    if (step === 1) {
      if (toNumber(f.salary) <= 0) e["salary"] = "Enter your monthly salary";
      nonNeg("other");
    }
    if (step === 2) (["fixed", "variable", "savings", "investments"] as const).forEach(nonNeg);
    if (step === 3 && f.goals.length === 0) e["goals"] = "Pick at least one goal";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function finish() {
    const salary = toNumber(f.salary);
    const other = toNumber(f.other);
    const fixed = toNumber(f.fixed);
    const variable = toNumber(f.variable);
    const savings = toNumber(f.savings);
    const invested = toNumber(f.investments);
    const today = `${monthKey(new Date())}-01`;
    update((s) => {
      const keep = s.onboarded && !s.isSample;
      const existingOther = s.incomes.filter((i) => i.type === "Other");
      const sameOther = keep && existingOther.reduce((a, i) => a + i.amount, 0) === other;
      const otherIncomes = sameOther
        ? existingOther
        : other > 0
          ? [{ id: newId(), title: "Other income", amount: other, type: "Other" as const, date: today }]
          : [];
      const goals: Goal[] = f.goals.map((name) => {
        const existing = keep ? s.goals.find((g) => g.name === name) : undefined;
        if (existing) return existing;
        const isEmergency = name === "Emergency fund";
        return {
          id: newId(),
          name,
          target: isEmergency ? Math.max(10000, (fixed + variable) * 6) : (GOAL_TARGETS[name] ?? 100000),
          saved: isEmergency ? savings : 0,
        };
      });
      const available = salary + other - fixed - variable;
      const heldBefore = s.holdings.reduce((a, h) => a + h.amount, 0);
      return {
        ...s,
        onboarded: true,
        isSample: false,
        profile: {
          name: f.name.trim(),
          fixedExpenses: fixed,
          variableExpenses: variable,
          currentSavings: savings,
          horizonYears: f.horizon,
          riskPreference: f.risk,
        },
        incomes: [{ id: newId(), title: "Monthly salary", amount: salary, type: "Salary", date: today }, ...otherIncomes],
        expenses: keep ? s.expenses : [],
        goals,
        holdings:
          keep && heldBefore === invested
            ? s.holdings
            : invested > 0
              ? [{ id: newId(), name: "Existing investments", category: "Other", amount: invested }]
              : [],
        budget: keep
          ? s.budget
          : { limits: {}, ...suggestAllocation(available), savingsTarget: Math.max(0, available) },
        risk: keep ? s.risk : null,
      };
    });
    toast.success("Your financial overview is ready");
    void navigate({ to: "/dashboard" });
  }

  const next = () => {
    if (!validate()) return;
    if (step === STEPS.length - 1) finish();
    else setStep(step + 1);
  };

  const money = (k: "salary" | "other" | "fixed" | "variable" | "savings" | "investments", label: string, hint?: string) => (
    <Field label={label} error={errors[k]} {...(hint ? { hint } : {})}>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
        <Input
          type="number"
          inputMode="numeric"
          min={0}
          value={f[k]}
          onChange={(e) => set(k, e.target.value)}
          placeholder="0"
          className="h-11 rounded-xl pl-7 tabular-nums"
        />
      </div>
    </Field>
  );

  return (
    <div className="grid min-h-screen bg-background bg-page lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden flex-col justify-between bg-gradient-navy p-10 text-navy-foreground lg:flex">
        <div className="flex items-center gap-3">
          <Logo />
          <span className="text-lg font-semibold">Finora AI</span>
        </div>
        <div>
          <p className="text-sm tracking-widest text-navy-foreground/60 uppercase">Smart Expense and Investment Advisor</p>
          <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-tight">
            Earn Smart. Spend Wise.
            <br />
            Save Better. Invest Smarter.
          </h1>
          <ol className="mt-10 flex flex-wrap items-center gap-3 text-sm text-navy-foreground/80">
            {["Earning", "Spending", "Saving", "Investing"].map((s, i) => (
              <li key={s} className="flex items-center gap-3">
                {i > 0 && <ArrowRight className="size-4 text-primary" />}
                <span className="rounded-full border border-navy-foreground/15 px-3 py-1">{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-navy-foreground/50">An educational platform. Not financial advice.</p>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-lg">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo />
            <span className="text-lg font-semibold">Finora AI</span>
          </div>
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-medium">
              Step {step + 1} of {STEPS.length} · {STEPS[step]}
            </span>
            <span className="text-muted-foreground tabular-nums">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
          </div>
          <div
            className="mb-8 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={step + 1}
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-label="Onboarding progress"
          >
            <motion.div
              className="h-full rounded-full bg-primary"
              animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            />
          </div>

          <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-soft sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                {step === 0 && (
                  <>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight">Welcome to Finora AI</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        A few questions to build your financial overview. It takes about a minute.
                      </p>
                    </div>
                    <Field label="Full name" error={errors["name"]}>
                      <Input
                        value={f.name}
                        onChange={(e) => set("name", e.target.value)}
                        placeholder="e.g. Priya Nair"
                        maxLength={60}
                        className="h-11 rounded-xl"
                        autoFocus
                      />
                    </Field>
                  </>
                )}
                {step === 1 && (
                  <>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight">What do you earn?</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Monthly amounts after tax, in Indian Rupees.</p>
                    </div>
                    {money("salary", "Monthly salary")}
                    {money("other", "Other sources of income", "Freelance work, stipend, rent received. Leave empty if none.")}
                  </>
                )}
                {step === 2 && (
                  <>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight">Spending and savings</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Rough estimates are fine. You can refine them later.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {money("fixed", "Monthly fixed expenses", "Rent, bills, EMIs")}
                      {money("variable", "Monthly variable expenses", "Food, travel, shopping")}
                      {money("savings", "Current savings")}
                      {money("investments", "Existing investments")}
                    </div>
                  </>
                )}
                {step === 3 && (
                  <>
                    <div>
                      <h2 className="text-2xl font-semibold tracking-tight">Goals and risk</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Choose what you are saving for and how you feel about risk.</p>
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-medium">Financial goals</p>
                      <div className="flex flex-wrap gap-2">
                        {GOAL_TYPES.map((g) => {
                          const on = f.goals.includes(g);
                          return (
                            <button
                              key={g}
                              type="button"
                              aria-pressed={on}
                              onClick={() => set("goals", on ? f.goals.filter((x) => x !== g) : [...f.goals, g])}
                              className={cn(
                                "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                                on ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted",
                              )}
                            >
                              {on && <Check className="size-3.5" />}
                              {g}
                            </button>
                          );
                        })}
                      </div>
                      {errors["goals"] && <p className="mt-2 text-xs text-destructive">{errors["goals"]}</p>}
                    </div>
                    <div>
                      <div className="mb-3 flex justify-between text-sm">
                        <span className="font-medium">Investment time horizon</span>
                        <span className="tabular-nums">
                          {f.horizon} {f.horizon === 1 ? "year" : "years"}
                        </span>
                      </div>
                      <Slider
                        value={[f.horizon]}
                        min={1}
                        max={30}
                        step={1}
                        onValueChange={(v) => set("horizon", v[0] ?? 5)}
                        aria-label="Investment time horizon in years"
                      />
                    </div>
                    <div>
                      <p className="mb-2 text-sm font-medium">Risk tolerance</p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {RISK_PROFILES.map((r) => (
                          <button
                            key={r}
                            type="button"
                            aria-pressed={f.risk === r}
                            onClick={() => set("risk", r)}
                            className={cn(
                              "rounded-xl border p-3 text-left transition-colors",
                              f.risk === r ? "border-primary bg-primary/8" : "border-border hover:bg-muted",
                            )}
                          >
                            <p className="text-sm font-semibold">{r}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{RISK_DESCRIPTIONS[r].summary}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="mt-8 flex items-center justify-between gap-3">
              <Button variant="ghost" className="rounded-xl" disabled={step === 0} onClick={() => setStep(step - 1)}>
                <ArrowLeft /> Back
              </Button>
              <Button className="h-11 rounded-xl px-6" onClick={next}>
                {step === STEPS.length - 1 ? "See my dashboard" : "Continue"} <ArrowRight />
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Just exploring?{" "}
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => {
                loadSample();
                toast.success("Sample project data loaded");
                void navigate({ to: "/dashboard" });
              }}
            >
              Load the sample project data
            </button>
          </p>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Have a backup file?{" "}
            <RestoreBackupButton variant="link" label="Restore your saved data" onRestored={() => void navigate({ to: "/dashboard" })} />
          </p>
        </div>
      </main>
    </div>
  );
}
