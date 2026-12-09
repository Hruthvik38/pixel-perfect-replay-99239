import { createFileRoute } from "@tanstack/react-router";
import { FileSpreadsheet, Percent, PiggyBank, Printer, Receipt, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Donut, IncomeExpenseBar } from "@/components/finora/charts";
import { Disclaimer, Logo, Meter, PageIntro, Panel, Pill, StatCard } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { activeRisk, modelMix, monthLabel, projection, toISO } from "@/lib/finance/calc";
import { buildReportSheets, PERIOD_LABEL, reportData, type Period } from "@/lib/finance/report";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Financial Reports – Finora AI" },
      { name: "description", content: "Monthly, quarterly and annual financial reports you can download as Excel or print as a PDF." },
      { property: "og:title", content: "Financial Reports – Finora AI" },
      { property: "og:description", content: "Monthly, quarterly and annual financial reports you can download as Excel or print as a PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reports,
});

type Xlsx = typeof import("xlsx");

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function Reports() {
  const { state, now, money } = useFinance();
  const [period, setPeriod] = useState<Period>("monthly");
  const xlsx = useRef<Xlsx | null>(null);

  // Load the spreadsheet writer ahead of the click so the download starts immediately.
  useEffect(() => {
    void import("xlsx").then((m) => (xlsx.current = m));
  }, []);

  const r = reportData(state, period, now);
  const risk = activeRisk(state);
  const mix = modelMix(risk.profile);
  const p = projection(state.calc);

  async function downloadExcel() {
    try {
      const XLSX = xlsx.current ?? (await import("xlsx"));
      const wb = XLSX.utils.book_new();
      for (const sheet of buildReportSheets(state, period, now)) {
        const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
        ws["!cols"] = [{ wch: 34 }, { wch: 22 }, { wch: 20 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 30 }];
        XLSX.utils.book_append_sheet(wb, ws, sheet.name);
      }
      const data = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
      downloadBlob(
        new Blob([data], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
        `finora-${period}-report-${toISO(now)}.xlsx`,
      );
      toast.success("Excel report downloaded");
    } catch {
      toast.error("The report could not be created. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <PageIntro
        title="Financial Reports"
        text="A summary of your income, spending, savings and investment plan."
        action={
          <>
            <Button variant="outline" className="rounded-xl" onClick={() => window.print()}>
              <Printer /> Print / Save as PDF
            </Button>
            <Button className="rounded-xl" onClick={() => void downloadExcel()}>
              <FileSpreadsheet /> Download Excel
            </Button>
          </>
        }
      />

      <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)} className="print:hidden">
        <TabsList className="rounded-xl bg-muted/70 p-1">
          {(Object.keys(PERIOD_LABEL) as Period[]).map((k) => (
            <TabsTrigger key={k} value={k} className="rounded-lg">{PERIOD_LABEL[k]}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-navy p-6 text-navy-foreground">
        <div className="flex min-w-0 items-center gap-4">
          <Logo className="size-11" />
          <div className="min-w-0">
            <p className="text-lg font-semibold">{PERIOD_LABEL[period]} financial report</p>
            <p className="truncate text-sm text-navy-foreground/70">{r.range} · Prepared for {state.profile.name || "you"}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {state.isSample && <Pill tone="purple" className="bg-navy-foreground/15 text-navy-foreground">Illustrative sample data</Pill>}
          {r.estimated && <Pill className="bg-navy-foreground/15 text-navy-foreground">Includes estimated expenses</Pill>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Income" icon={Wallet} hint={`${r.months.length} month${r.months.length === 1 ? "" : "s"} with data`}>{money(r.income)}</StatCard>
        <StatCard label="Total expenses" icon={Receipt} tone="purple">{money(r.expenses)}</StatCard>
        <StatCard label="Total savings" icon={PiggyBank} tone="blue">{money(r.savings)}</StatCard>
        <StatCard label="Savings percentage" icon={Percent} tone="navy">{Math.round(r.rate)}%</StatCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Income and expenses" description="By month in this period" className="lg:col-span-2">
          <IncomeExpenseBar data={r.months} />
        </Panel>
        <Panel title="Expense category analysis">
          {r.cats.length ? (
            <Donut data={r.cats.map((c) => ({ name: c.category, value: c.amount }))} centerLabel="Spent" centerValue={money(r.expenses)} />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">No transactions recorded in this period.</p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Budget performance" description="Budget for the period against actual spending">
          {r.budget.length ? (
            <ul className="space-y-4">
              {r.budget.map((b) => (
                <li key={b.category}>
                  <div className="mb-1.5 flex justify-between gap-3 text-sm">
                    <span className="font-medium">{b.category}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {money(b.spent)}{b.limit > 0 ? ` of ${money(b.limit)}` : " · no limit set"}
                    </span>
                  </div>
                  <Meter value={b.spent} max={b.limit} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Set category limits in the Budget Planner to see performance.</p>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel title="Investment allocation" description={`Illustrative ${risk.profile.toLowerCase()} mix of ${money(state.budget.investing)} a month`}>
            <ul className="space-y-2.5 text-sm">
              {mix.map((x) => (
                <li key={x.name} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{x.name} · {x.pct}%</span>
                  <span className="font-medium tabular-nums">{money((state.budget.investing * x.pct) / 100)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              Hypothetical projection: {money(state.calc.initial)} plus {money(state.calc.monthly)} a month for {state.calc.years} years at an assumed {state.calc.rate}% a year gives about {money(p.value)} on {money(p.invested)} invested. Not guaranteed; actual values can be lower and losses are possible.
            </p>
          </Panel>
          <Panel title="Financial goal progress">
            {state.goals.length ? (
              <ul className="space-y-4">
                {state.goals.map((g) => (
                  <li key={g.id}>
                    <div className="mb-1.5 flex justify-between gap-3 text-sm">
                      <span className="font-medium">{g.name}</span>
                      <span className="text-muted-foreground tabular-nums">{money(g.saved)} of {money(g.target)}</span>
                    </div>
                    <Meter value={g.saved} max={g.target} invert />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">No goals added yet.</p>
            )}
          </Panel>
        </div>
      </div>

      <Panel title="Monthly summary">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="pb-2 font-medium">Month</th>
                <th className="pb-2 text-right font-medium">Income</th>
                <th className="pb-2 text-right font-medium">Expenses</th>
                <th className="pb-2 text-right font-medium">Savings</th>
                <th className="pb-2 text-right font-medium">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 tabular-nums">
              {r.months.map((m) => (
                <tr key={m.key}>
                  <td className="py-2.5">{monthLabel(m.key, true)}{m.estimated && " (estimate)"}</td>
                  <td className="py-2.5 text-right">{money(m.income)}</td>
                  <td className="py-2.5 text-right">{money(m.expenses)}</td>
                  <td className="py-2.5 text-right font-medium">{money(m.savings)}</td>
                  <td className="py-2.5 text-right">{Math.round(m.rate)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="hidden print:block">
        <Disclaimer />
      </div>
    </div>
  );
}
