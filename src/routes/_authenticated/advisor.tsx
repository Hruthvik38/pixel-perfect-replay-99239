import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, Check, GitCompareArrows, Info, ListChecks, RotateCcw, Scale, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AdvisorPlan } from "@/components/finora/AdvisorPlan";
import { PageIntro, Panel, Pill } from "@/components/finora/ui";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { activeRisk, monthKey, monthSummary } from "@/lib/finance/calc";
import { INVESTMENTS, LEARNING, type Investment } from "@/lib/finance/investments";
import { assessRisk, RISK_DESCRIPTIONS, RISK_QUESTIONS } from "@/lib/finance/risk";
import type { RiskProfile } from "@/lib/finance/types";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";

export const Route = createFileRoute("/_authenticated/advisor")({
  head: () => ({
    meta: [
      { title: "AI Investment Advisor – Finora AI" },
      { name: "description", content: "Assess your risk profile, compare investment categories and learn the basics of investing in India." },
      { property: "og:title", content: "AI Investment Advisor – Finora AI" },
      { property: "og:description", content: "Assess your risk profile, compare investment categories and learn the basics of investing in India." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Advisor,
});

const TONE: Record<RiskProfile, "blue" | "emerald" | "purple"> = { Conservative: "blue", Moderate: "emerald", Aggressive: "purple" };

function Dots({ level, label }: { level: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1" role="img" aria-label={`${label}: ${level} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={cn("h-1.5 w-4 rounded-full", i <= level ? "bg-primary" : "bg-muted")} />
      ))}
    </span>
  );
}

function RiskMeter({ score, profile }: { score: number; profile: RiskProfile }) {
  const angle = -90 + (score / 100) * 180;
  return (
    <div className="mx-auto w-full max-w-xs text-center">
      <svg viewBox="0 0 200 118" className="w-full" role="img" aria-label={`Risk score ${score} out of 100: ${profile}`}>
        <path d="M 16 100 A 84 84 0 0 1 71.3 21.1" fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-blue" />
        <path d="M 76.9 19.3 A 84 84 0 0 1 147 30.4" fill="none" strokeWidth="14" className="stroke-primary" />
        <path d="M 151.7 33.8 A 84 84 0 0 1 184 100" fill="none" strokeWidth="14" strokeLinecap="round" className="stroke-purple" />
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "100px 100px", transition: "transform 0.8s ease-out" }}>
          <line x1="100" y1="100" x2="100" y2="34" strokeWidth="4" strokeLinecap="round" className="stroke-foreground" />
        </g>
        <circle cx="100" cy="100" r="7" className="fill-foreground" />
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
        <span>Conservative</span>
        <span>Moderate</span>
        <span>Aggressive</span>
      </div>
      <p className="figure mt-3 text-3xl">{profile}</p>
      <p className="text-sm text-muted-foreground tabular-nums">Risk score {score} / 100</p>
    </div>
  );
}

function InvestmentCard({ inv, suggested, selected, onToggle }: { inv: Investment; suggested: boolean; selected: boolean; onToggle: () => void }) {
  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={cn("flex flex-col rounded-2xl border bg-card p-5 shadow-soft", suggested ? "border-primary/40" : "border-border/70")}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold">{inv.name}</h3>
        {suggested && <Pill tone="emerald">Matches your profile</Pill>}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">{inv.description}</p>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
          <dt className="text-muted-foreground">Risk level</dt>
          <dd className="flex flex-wrap items-center gap-2">{inv.risk} <Dots level={inv.riskLevel} label="Risk" /></dd>
        </div>
        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
          <dt className="text-muted-foreground">Return assumption</dt>
          <dd>{inv.returns}</dd>
        </div>
        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
          <dt className="text-muted-foreground">Horizon</dt>
          <dd>{inv.horizon}</dd>
        </div>
        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-2">
          <dt className="text-muted-foreground">Liquidity</dt>
          <dd>{inv.liquidity}</dd>
        </div>
      </dl>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-semibold tracking-wide text-primary uppercase">Advantages</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {inv.advantages.map((a) => <li key={a}>+ {a}</li>)}
          </ul>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold tracking-wide text-destructive uppercase">Limitations</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {inv.limitations.map((a) => <li key={a}>− {a}</li>)}
          </ul>
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-muted/60 p-3 text-sm"><span className="font-medium">Suitable for:</span> {inv.suitability}</p>
      <Button variant={selected ? "default" : "outline"} size="sm" className="mt-4 self-start rounded-lg" onClick={onToggle} aria-pressed={selected}>
        {selected ? <Check /> : <GitCompareArrows />} {selected ? "Added to comparison" : "Compare"}
      </Button>
    </motion.article>
  );
}

function Advisor() {
  const { state, now, update } = useFinance();
  const [tab, setTab] = useState("risk");
  const [retake, setRetake] = useState(false);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [compare, setCompare] = useState<string[]>(["index-mf", "debt-mf", "fd"]);

  const risk = activeRisk(state);
  const key = monthKey(now);
  const m = monthSummary(state, key, key);
  const showQuiz = !state.risk || retake;
  const question = RISK_QUESTIONS[idx];
  const suggested = INVESTMENTS.filter((i) => i.suits.includes(risk.profile));
  const others = INVESTMENTS.filter((i) => !i.suits.includes(risk.profile));
  const chosen = INVESTMENTS.filter((i) => compare.includes(i.id));

  const toggle = (id: string) =>
    setCompare((c) => {
      if (c.includes(id)) return c.filter((x) => x !== id);
      if (c.length >= 3) {
        toast.error("You can compare up to three categories. Remove one first.");
        return c;
      }
      return [...c, id];
    });

  function nextQuestion() {
    if (answers[idx] === undefined) {
      toast.error("Choose an answer to continue");
      return;
    }
    if (idx < RISK_QUESTIONS.length - 1) {
      setIdx(idx + 1);
      return;
    }
    const result = assessRisk(answers.map((a) => a ?? 0), m.income > 0 ? m.expenses / m.income : 0);
    update((s) => ({ ...s, risk: result }));
    setRetake(false);
    setIdx(0);
    toast.success(`Your risk profile: ${result.profile}`);
  }

  const cmpRows: { label: string; render: (i: Investment) => ReactNode }[] = [
    { label: "Risk", render: (i) => <span className="flex flex-col gap-1.5">{i.risk}<Dots level={i.riskLevel} label="Risk" /></span> },
    { label: "Potential returns", render: (i) => i.returns },
    { label: "Liquidity", render: (i) => <span className="flex flex-col gap-1.5">{i.liquidity}<Dots level={i.liquidityLevel} label="Liquidity" /></span> },
    { label: "Investment duration", render: (i) => i.horizon },
    { label: "Tax considerations", render: (i) => i.tax },
    { label: "Advantages", render: (i) => <ul className="space-y-1">{i.advantages.map((a) => <li key={a}>+ {a}</li>)}</ul> },
    { label: "Limitations", render: (i) => <ul className="space-y-1">{i.limitations.map((a) => <li key={a}>− {a}</li>)}</ul> },
  ];

  return (
    <div className="space-y-6">
      <PageIntro
        title="AI Investment Advisor"
        text="Understand your risk profile and learn about investment categories that may fit it."
        action={
          <Button asChild variant="outline" className="rounded-xl">
            <Link to="/portfolio">Open growth calculator <ArrowRight /></Link>
          </Button>
        }
      />

      <div className="flex gap-3 rounded-2xl border border-blue/25 bg-blue/6 p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-blue" />
        <p>
          These are educational categories and amounts chosen by simple rules, not guaranteed or personalised investment instructions. Only the optional explanation on the My plan tab is AI-generated, and it is educational too, not advice. Return figures are illustrative assumptions; rates and tax rules change, so check current terms before investing.
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap justify-start gap-1 rounded-xl bg-muted/70 p-1">
          <TabsTrigger value="risk" className="rounded-lg"><ShieldCheck className="mr-1.5 size-4" /> Risk assessment</TabsTrigger>
          <TabsTrigger value="plan" className="rounded-lg"><ListChecks className="mr-1.5 size-4" /> My plan</TabsTrigger>
          <TabsTrigger value="options" className="rounded-lg"><Scale className="mr-1.5 size-4" /> Investment options</TabsTrigger>
          <TabsTrigger value="compare" className="rounded-lg"><GitCompareArrows className="mr-1.5 size-4" /> Compare</TabsTrigger>
          <TabsTrigger value="learn" className="rounded-lg"><BookOpen className="mr-1.5 size-4" /> Learning center</TabsTrigger>
        </TabsList>

        <TabsContent value="risk" className="mt-5">
          {showQuiz && question ? (
            <Panel className="mx-auto max-w-2xl">
              <div className="mb-2 flex justify-between text-sm">
                <span className="font-medium">Question {idx + 1} of {RISK_QUESTIONS.length}</span>
                <span className="text-muted-foreground tabular-nums">{Math.round((idx / RISK_QUESTIONS.length) * 100)}% done</span>
              </div>
              <div className="mb-6 h-2 overflow-hidden rounded-full bg-muted">
                <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${((idx + 1) / RISK_QUESTIONS.length) * 100}%` }} />
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={idx} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                  <h2 className="text-xl font-semibold tracking-tight">{question.q}</h2>
                  <div className="mt-5 grid gap-2.5" role="radiogroup" aria-label={question.q}>
                    {question.options.map((o, i) => {
                      const on = answers[idx] === i;
                      return (
                        <button
                          key={o}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setAnswers((a) => { const n = [...a]; n[idx] = i; return n; })}
                          className={cn(
                            "flex items-center gap-3 rounded-xl border p-4 text-left text-sm transition-colors",
                            on ? "border-primary bg-primary/8" : "border-border hover:bg-muted",
                          )}
                        >
                          <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                            {on && <Check className="size-3" />}
                          </span>
                          {o}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </AnimatePresence>
              <div className="mt-6 flex justify-between gap-3">
                <Button variant="ghost" className="rounded-xl" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ArrowLeft /> Back</Button>
                <Button className="rounded-xl" onClick={nextQuestion}>
                  {idx === RISK_QUESTIONS.length - 1 ? "See my risk profile" : "Next"} <ArrowRight />
                </Button>
              </div>
            </Panel>
          ) : state.risk ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Your risk profile">
                <RiskMeter score={state.risk.score} profile={state.risk.profile} />
              </Panel>
              <Panel
                title={`What ${state.risk.profile.toLowerCase()} means`}
                description={RISK_DESCRIPTIONS[state.risk.profile].summary}
                delay={0.05}
                action={
                  <Button variant="outline" size="sm" className="rounded-lg" onClick={() => { setAnswers([]); setIdx(0); setRetake(true); }}>
                    <RotateCcw /> Retake
                  </Button>
                }
              >
                <ul className="space-y-2 text-sm">
                  {RISK_DESCRIPTIONS[state.risk.profile].points.map((p) => (
                    <li key={p} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" /> {p}</li>
                  ))}
                </ul>
                {state.risk.notes.length > 0 && (
                  <div className="mt-5 rounded-xl bg-muted/60 p-4">
                    <p className="text-sm font-medium">Why your result was adjusted</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                      {state.risk.notes.map((n) => <li key={n}>• {n}</li>)}
                    </ul>
                  </div>
                )}
                <p className="mt-5 text-xs text-muted-foreground">
                  Your result combines all seven answers with your investment horizon, emergency savings and how much of your income goes to expenses. You chose “{state.profile.riskPreference}” as your preference at sign-up.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button className="rounded-xl" onClick={() => setTab("plan")}>See my monthly plan <ArrowRight /></Button>
                  <Button variant="outline" className="rounded-xl" onClick={() => setTab("options")}>See matching investment options</Button>
                </div>
              </Panel>
            </div>
          ) : null}
        </TabsContent>

        <TabsContent value="plan" className="mt-5">
          <AdvisorPlan />
        </TabsContent>

        <TabsContent value="options" className="mt-5 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Showing educational options for a</span>
            <Pill tone={TONE[risk.profile]}>{risk.profile} profile</Pill>
            <span className="text-muted-foreground">{risk.assessed ? "(from your assessment)" : "(self-selected, take the assessment to refine it)"}</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {suggested.map((inv) => <InvestmentCard key={inv.id} inv={inv} suggested selected={compare.includes(inv.id)} onToggle={() => toggle(inv.id)} />)}
          </div>
          <div>
            <h2 className="mb-3 text-base font-semibold">Other categories to learn about</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {others.map((inv) => <InvestmentCard key={inv.id} inv={inv} suggested={false} selected={compare.includes(inv.id)} onToggle={() => toggle(inv.id)} />)}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="compare" className="mt-5">
          <Panel title="Compare investment categories" description={`Pick up to three · ${compare.length} selected`}>
            <div className="mb-5 flex flex-wrap gap-2">
              {INVESTMENTS.map((i) => {
                const on = compare.includes(i.id);
                return (
                  <button key={i.id} type="button" aria-pressed={on} onClick={() => toggle(i.id)} className={cn("flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors", on ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted")}>
                    {on && <Check className="size-3.5" />} {i.name}
                  </button>
                );
              })}
            </div>
            {chosen.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">Select a category above to start comparing.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
                  <thead>
                    <tr>
                      <th className="w-40 border-b border-border py-3 pr-4 text-left text-xs font-medium text-muted-foreground">Field</th>
                      {chosen.map((i) => <th key={i.id} className="border-b border-border px-4 py-3 text-left font-semibold">{i.name}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {cmpRows.map((r) => (
                      <tr key={r.label}>
                        <th className="border-b border-border/70 py-3 pr-4 text-left align-top font-medium">{r.label}</th>
                        {chosen.map((i) => <td key={i.id} className="border-b border-border/70 px-4 py-3 align-top text-muted-foreground">{r.render(i)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="learn" className="mt-5">
          <Panel title="Investment learning center" description="Plain-language explanations for beginners" className="mx-auto max-w-3xl">
            <Accordion type="single" collapsible>
              {LEARNING.map((l) => (
                <AccordionItem key={l.title} value={l.title}>
                  <AccordionTrigger className="text-left text-sm font-medium">{l.title}</AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{l.body}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
