import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Database, Moon, RotateCcw, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ExportBackupButton, RestoreBackupButton } from "@/components/finora/BackupRestore";
import { ConfirmDialog } from "@/components/finora/dialogs";
import { Field, PageIntro, Panel, Pill } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { activeRisk, totalIncome } from "@/lib/finance/calc";
import { toNumber } from "@/lib/finance/format";
import { CURRENCIES, RISK_PROFILES, type Currency, type RiskProfile } from "@/lib/finance/types";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings – Finora AI" },
      { name: "description", content: "Manage your profile, income, goals, risk preference, theme, currency, notifications and saved data." },
      { property: "og:title", content: "Settings – Finora AI" },
      { property: "og:description", content: "Manage your profile, income, goals, risk preference, theme, currency, notifications and saved data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const NOTIFY = [
  { key: "budget", label: "Budget limits", text: "When you approach or exceed a category limit" },
  { key: "spending", label: "Spending increases", text: "When a category rises sharply from last month" },
  { key: "goals", label: "Savings goals", text: "When you reach a savings target or goal" },
] as const;

function SettingsPage() {
  const { state, update, money, theme, setTheme, loadSample, reset, browserCopy, importBrowserCopy } = useFinance();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<"reset" | "sample" | "import" | null>(null);
  const [name, setName] = useState(state.profile.name);
  const [fixed, setFixed] = useState(String(state.profile.fixedExpenses || ""));
  const [variable, setVariable] = useState(String(state.profile.variableExpenses || ""));
  const [savings, setSavings] = useState(String(state.profile.currentSavings || ""));
  const [horizon, setHorizon] = useState(String(state.profile.horizonYears));
  const [error, setError] = useState("");
  const risk = activeRisk(state);

  useEffect(() => {
    setName(state.profile.name);
    setFixed(String(state.profile.fixedExpenses || ""));
    setVariable(String(state.profile.variableExpenses || ""));
    setSavings(String(state.profile.currentSavings || ""));
    setHorizon(String(state.profile.horizonYears));
  }, [state.profile]);

  function saveProfile() {
    if (name.trim().length < 2) {
      setError("Please enter your full name");
      return;
    }
    if ([fixed, variable, savings].some((v) => toNumber(v) < 0) || toNumber(horizon) < 1) {
      setError("Amounts must be 0 or more, and the horizon at least 1 year");
      return;
    }
    setError("");
    update((s) => ({
      ...s,
      profile: {
        ...s.profile,
        name: name.trim(),
        fixedExpenses: toNumber(fixed),
        variableExpenses: toNumber(variable),
        currentSavings: toNumber(savings),
        horizonYears: Math.round(toNumber(horizon)),
      },
    }));
    toast.success("Profile saved");
  }

  const input = "h-10 rounded-xl";
  return (
    <div className="space-y-6">
      <PageIntro title="Settings" text="Your details and preferences are saved in your account." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Personal information" description="Used across your dashboard and reports">
          <form className="space-y-4" noValidate onSubmit={(e) => { e.preventDefault(); saveProfile(); }}>
            <Field label="Full name">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={input} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Monthly fixed expenses (estimate)">
                <Input type="number" min={0} value={fixed} onChange={(e) => setFixed(e.target.value)} placeholder="0" className={input} />
              </Field>
              <Field label="Monthly variable expenses (estimate)">
                <Input type="number" min={0} value={variable} onChange={(e) => setVariable(e.target.value)} placeholder="0" className={input} />
              </Field>
              <Field label="Current savings">
                <Input type="number" min={0} value={savings} onChange={(e) => setSavings(e.target.value)} placeholder="0" className={input} />
              </Field>
              <Field label="Investment horizon (years)">
                <Input type="number" min={1} max={40} value={horizon} onChange={(e) => setHorizon(e.target.value)} className={input} />
              </Field>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="rounded-xl">Save profile</Button>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel title="Monthly income" description={`${money(totalIncome(state))} a month from ${state.incomes.length} source${state.incomes.length === 1 ? "" : "s"}`} action={<Button asChild variant="outline" size="sm" className="rounded-lg"><Link to="/expenses">Manage income</Link></Button>}>
            <ul className="space-y-2 text-sm">
              {state.incomes.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="truncate text-muted-foreground">{i.title}</span>
                  <span className="font-medium tabular-nums">{money(i.amount)}</span>
                </li>
              ))}
              {state.incomes.length === 0 && <li className="text-muted-foreground">No income added yet.</li>}
            </ul>
          </Panel>
          <Panel title="Financial goals" description={`${state.goals.length} goal${state.goals.length === 1 ? "" : "s"}`} action={<Button asChild variant="outline" size="sm" className="rounded-lg"><Link to="/budget">Manage goals</Link></Button>}>
            <div className="flex flex-wrap gap-2">
              {state.goals.map((g) => <Pill key={g.id}>{g.name}</Pill>)}
              {state.goals.length === 0 && <p className="text-sm text-muted-foreground">No goals added yet.</p>}
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Risk profile" description={risk.assessed ? `Assessed as ${risk.profile} (score ${state.risk?.score ?? 0}/100)` : "Your own preference. The assessment refines it."} action={<Button asChild variant="outline" size="sm" className="rounded-lg"><Link to="/advisor">{risk.assessed ? "Retake assessment" : "Take assessment"}</Link></Button>}>
          <p className="mb-2 text-sm font-medium">Risk preference</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {RISK_PROFILES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={state.profile.riskPreference === r}
                onClick={() => {
                  update((s) => ({ ...s, profile: { ...s.profile, riskPreference: r as RiskProfile } }));
                  toast.success(`Risk preference set to ${r}`);
                }}
                className={cn("rounded-xl border p-3 text-sm font-medium transition-colors", state.profile.riskPreference === r ? "border-primary bg-primary/8 text-primary" : "border-border hover:bg-muted")}
              >
                {r}
              </button>
            ))}
          </div>
          {state.risk && (
            <Button variant="ghost" size="sm" className="mt-3 rounded-lg" onClick={() => { update((s) => ({ ...s, risk: null })); toast.success("Assessment cleared. Your preference is used again."); }}>
              Clear assessment result
            </Button>
          )}
        </Panel>

        <Panel title="Appearance and currency">
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium">Theme</p>
              <div className="grid grid-cols-2 gap-2">
                {(["light", "dark"] as const).map((t) => (
                  <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)} className={cn("flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium capitalize transition-colors", theme === t ? "border-primary bg-primary/8 text-primary" : "border-border hover:bg-muted")}>
                    {t === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />} {t}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Currency" hint="Changes the symbol only. Amounts are not converted.">
              <Select value={state.settings.currency} onValueChange={(v) => { update((s) => ({ ...s, settings: { ...s.settings, currency: v as Currency } })); toast.success(`Currency set to ${v}`); }}>
                <SelectTrigger className={input} aria-label="Currency"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c === "INR" ? "INR – Indian Rupee (₹)" : c === "USD" ? "USD – US Dollar ($)" : c === "EUR" ? "EUR – Euro (€)" : "GBP – British Pound (£)"}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </Panel>
      </div>

      <Panel
        title="Backup and restore"
        description="Keep a copy of your finances in a file, or bring one back"
      >
        <div className="grid gap-3 md:grid-cols-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/70 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Export a backup file</p>
              <p className="text-xs text-muted-foreground">
                Saves your profile, income, {state.expenses.length} expenses, budgets, goals, portfolio and preferences in one file.
              </p>
            </div>
            <ExportBackupButton />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/70 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Restore from a backup file</p>
              <p className="text-xs text-muted-foreground">Replaces what is saved in your account with the contents of a backup.</p>
            </div>
            <RestoreBackupButton label="Restore" />
          </div>
        </div>
        {browserCopy && (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-purple/30 bg-purple/8 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium">Import the finances saved in this browser</p>
              <p className="text-xs text-muted-foreground">
                {browserCopy.expenses.length} expenses and {browserCopy.incomes.length} income sources from before you had an account are still stored here.
              </p>
            </div>
            <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setConfirm("import")}>Import</Button>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          The backup file is not encrypted and contains your financial details, so keep it somewhere private.
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Notification preferences" description="Choose which alerts appear in the bell and the Budget Planner">
          <ul className="space-y-3">
            {NOTIFY.map((n) => (
              <li key={n.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/70 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{n.label}</p>
                  <p className="text-xs text-muted-foreground">{n.text}</p>
                </div>
                <Switch
                  checked={state.settings.notify[n.key]}
                  aria-label={n.label}
                  onCheckedChange={(v) => update((s) => ({ ...s, settings: { ...s.settings, notify: { ...s.settings.notify, [n.key]: v } } }))}
                />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Demo data" description="Load the sample project figures or clear everything">
          <div className="space-y-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border/70 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Load sample project data</p>
                <p className="text-xs text-muted-foreground">₹50,000 salary, ₹25,000 expenses and six months of illustrative history.</p>
              </div>
              <Button variant="outline" size="sm" className="rounded-lg" onClick={() => setConfirm("sample")}><Database /> Load</Button>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-destructive/30 p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Reset all data</p>
                <p className="text-xs text-muted-foreground">Deletes your financial profile, transactions, budgets, goals and investments from your account. Your sign-in stays.</p>
              </div>
              <Button variant="destructive" size="sm" className="rounded-lg" onClick={() => setConfirm("reset")}><RotateCcw /> Reset</Button>
            </div>
          </div>
        </Panel>
      </div>

      <ConfirmDialog
        open={confirm === "sample"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Replace your data with the sample?"
        text="Everything you have entered will be replaced by the illustrative sample project data."
        confirmLabel="Load sample data"
        onConfirm={() => {
          loadSample();
          setConfirm(null);
          toast.success("Sample project data loaded");
        }}
      />
      <ConfirmDialog
        open={confirm === "import"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Replace your account's finances with this browser's copy?"
        text="Everything saved in your account now will be replaced by the finances stored in this browser, which are then removed from the browser."
        confirmLabel="Import"
        onConfirm={() => {
          importBrowserCopy();
          setConfirm(null);
          toast.success("Your finances are now saved in your account");
        }}
      />
      <ConfirmDialog
        open={confirm === "reset"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Reset all data?"
        text="This permanently deletes the finances saved in your account and takes you back to the welcome steps. You stay signed in."
        confirmLabel="Reset everything"
        onConfirm={() => {
          reset();
          setConfirm(null);
          toast.success("All data has been reset");
          void navigate({ to: "/onboarding" });
        }}
      />
    </div>
  );
}
