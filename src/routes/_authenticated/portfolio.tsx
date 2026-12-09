import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Donut } from "@/components/finora/charts";
import { ConfirmDialog, HoldingDialog } from "@/components/finora/dialogs";
import { GrowthCalculator } from "@/components/finora/GrowthCalculator";
import { EmptyState, PageIntro, Panel, Pill } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { activeRisk, modelMix, sum } from "@/lib/finance/calc";
import { INVESTMENTS } from "@/lib/finance/investments";
import type { Holding } from "@/lib/finance/types";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/portfolio")({
  head: () => ({
    meta: [
      { title: "Investment Portfolio – Finora AI" },
      { name: "description", content: "Record your investments and see how regular investing could grow with a hypothetical SIP calculator." },
      { property: "og:title", content: "Investment Portfolio – Finora AI" },
      { property: "og:description", content: "Record your investments and see how regular investing could grow with a hypothetical SIP calculator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Portfolio,
});

function Portfolio() {
  const { state, money, update } = useFinance();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Holding | null>(null);
  const [toDelete, setToDelete] = useState<Holding | null>(null);
  const categories = useMemo(() => [...INVESTMENTS.map((i) => i.name), "Other"], []);
  const total = sum(state.holdings.map((h) => h.amount));
  const byCat = new Map<string, number>();
  for (const h of state.holdings) byCat.set(h.category, (byCat.get(h.category) ?? 0) + h.amount);
  const risk = activeRisk(state);
  const mix = modelMix(risk.profile);

  return (
    <div className="space-y-6">
      <PageIntro
        title="Investment Portfolio"
        text="What you have invested so far, and how regular investing could grow over time."
        action={
          <Button className="rounded-xl" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus /> Add investment
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Your investments" description={`${state.holdings.length} recorded · ${money(total)} invested`} className="lg:col-span-2">
          {state.holdings.length ? (
            <ul className="divide-y divide-border/70">
              {state.holdings.map((h) => (
                <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{h.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{h.category}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{money(h.amount)}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">{total > 0 ? Math.round((h.amount / total) * 100) : 0}%</p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="size-8 rounded-lg" aria-label={`Edit ${h.name}`} onClick={() => { setEditing(h); setOpen(true); }}><Pencil /></Button>
                    <Button variant="ghost" size="icon" className="size-8 rounded-lg text-destructive" aria-label={`Delete ${h.name}`} onClick={() => setToDelete(h)}><Trash2 /></Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Briefcase} title="No investments recorded" text="Add what you already hold, such as a fixed deposit, PPF or a mutual fund." action={<Button size="sm" className="rounded-lg" onClick={() => { setEditing(null); setOpen(true); }}><Plus /> Add investment</Button>} />
          )}
        </Panel>
        <Panel title="Portfolio mix" description="Amount invested by category" delay={0.05}>
          {total > 0 ? (
            <Donut data={[...byCat.entries()].map(([name, value]) => ({ name, value }))} centerLabel="Invested" centerValue={money(total)} />
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">Your mix appears once you add an investment.</p>
          )}
        </Panel>
      </div>

      <Panel
        title="Monthly investment plan"
        description={`An illustrative ${risk.profile.toLowerCase()} mix for the ${money(state.budget.investing)} a month you set aside in the Budget Planner`}
        action={<Pill tone="purple">Educational example</Pill>}
      >
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {mix.map((x) => (
            <li key={x.name} className="rounded-xl bg-muted/60 p-4">
              <p className="text-sm text-muted-foreground">{x.name}</p>
              <p className="figure mt-1 text-xl">{money((state.budget.investing * x.pct) / 100)}</p>
              <p className="text-xs text-muted-foreground tabular-nums">{x.pct}% of monthly investing</p>
            </li>
          ))}
        </ul>
      </Panel>

      <GrowthCalculator />

      <HoldingDialog open={open} onOpenChange={setOpen} editing={editing} categories={categories} />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete “${toDelete?.name ?? ""}”?`}
        text="This removes the investment from your portfolio. It cannot be undone."
        onConfirm={() => {
          if (!toDelete) return;
          const id = toDelete.id;
          update((s) => ({ ...s, holdings: s.holdings.filter((x) => x.id !== id) }));
          toast.success("Investment deleted");
          setToDelete(null);
        }}
      />
    </div>
  );
}
