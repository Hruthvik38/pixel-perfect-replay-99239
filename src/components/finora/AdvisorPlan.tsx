import { Link } from "@tanstack/react-router";
import { ArrowRight, Sparkles, Square, Target, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { EmptyState, Meter, Money, Panel, Pill } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { readAnswer } from "@/lib/answer-stream";
import {
  buildAdvisorContext,
  GOAL_YEARS,
  goalPlans,
  goalsFit,
  monthlyPlan,
  type AdvisorRequest,
} from "@/lib/finance/advisor";
import { activeRisk } from "@/lib/finance/calc";
import { useFinance } from "@/store/finance";

const NOT_SET = "none";
const HORIZON_TONE = {
  "Short term": "blue",
  "Medium term": "emerald",
  "Long term": "purple",
} as const;

/** The advisor's "My plan" tab: rule-based split and goal figures, with an optional AI explanation. */
export function AdvisorPlan() {
  const { state, now, money, update } = useFinance();
  const risk = activeRisk(state);
  const investing = state.budget.investing;
  const plan = monthlyPlan(risk.profile, investing);
  const goals = goalPlans(state);
  const fit = goalsFit(goals, state.budget.goals);
  const timed = goals.filter((g) => g.years !== null).length;

  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const setYears = (id: string, value: string) =>
    update((s) => ({
      ...s,
      goals: s.goals.map((g) => {
        if (g.id !== id) return g;
        const next = { ...g };
        if (value === NOT_SET) delete next.years;
        else next.years = Number(value);
        return next;
      }),
    }));

  async function explain() {
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    setAnswer("");
    const body: AdvisorRequest = { context: buildAdvisorContext(state, now) };
    // Only the Stop button or leaving the page cancels this request.
    const failure = await readAnswer("/api/advisor", body, controller.signal, setAnswer);
    if (abortRef.current === controller) abortRef.current = null;
    setError(failure);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Monthly investing plan"
          description={`How ${money(investing)} a month could be split for a ${risk.profile.toLowerCase()} profile`}
        >
          <Pill tone="purple" className="mb-4 max-w-full rounded-xl py-1 whitespace-normal">
            Rule-based illustration · not a recommendation
          </Pill>
          {investing > 0 ? (
            <>
              <ul className="space-y-4">
                {plan.map((p) => (
                  <li key={p.name}>
                    <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm">
                      <span className="min-w-0">
                        {p.name} <span className="text-muted-foreground">· {p.pct}%</span>
                      </span>
                      <Money value={p.amount} className="font-semibold" />
                    </div>
                    <Meter value={p.pct} max={100} invert />
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      About {money(p.yearly)} a year
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs text-muted-foreground">
                Uses the monthly investing amount from your Budget Planner
                {risk.assessed
                  ? " and your assessed risk profile"
                  : " and your self-selected risk profile"}
                . Change either and this split updates.
              </p>
            </>
          ) : (
            <EmptyState
              icon={Wallet}
              title="No monthly investing amount yet"
              text="Set how much you invest each month in the Budget Planner to see it split here."
              action={
                <Button asChild size="sm" className="rounded-lg">
                  <Link to="/budget">
                    Open Budget Planner <ArrowRight />
                  </Link>
                </Button>
              }
            />
          )}
        </Panel>

        <Panel
          title="Your goals"
          description="Pick a time frame to see what each goal needs a month"
          delay={0.05}
        >
          {goals.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No savings goals yet"
              text="Add a goal in the Budget Planner, then choose its time frame here."
              action={
                <Button asChild size="sm" className="rounded-lg">
                  <Link to="/budget">
                    Add a goal <ArrowRight />
                  </Link>
                </Button>
              }
            />
          ) : (
            <>
              <ul className="space-y-3">
                {goals.map((g) => (
                  <li key={g.id} className="rounded-xl border border-border/70 p-4">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{g.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {g.remaining > 0
                            ? `${money(g.remaining)} still needed`
                            : "Target reached"}
                        </p>
                      </div>
                      <Select
                        value={g.years === null ? NOT_SET : String(g.years)}
                        onValueChange={(v) => setYears(g.id, v)}
                      >
                        <SelectTrigger
                          className="h-9 w-32 rounded-lg"
                          aria-label={`Time frame for ${g.name}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NOT_SET}>Time frame</SelectItem>
                          {GOAL_YEARS.map((y) => (
                            <SelectItem key={y} value={String(y)}>
                              {y} {y === 1 ? "year" : "years"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {g.horizon && g.monthly !== null && (
                      <div className="mt-3 space-y-2 text-sm">
                        <p className="flex flex-wrap items-center gap-2">
                          <Pill tone={HORIZON_TONE[g.horizon]}>{g.horizon}</Pill>
                          <span>
                            Set aside <span className="font-semibold">{money(g.monthly)}</span> a
                            month
                          </span>
                        </p>
                        <p className="text-muted-foreground">{g.reason}</p>
                        <p className="flex flex-wrap gap-1.5">
                          {g.kinds.map((k) => (
                            <Pill key={k}>{k}</Pill>
                          ))}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {timed > 0 && (
                <p className="mt-4 rounded-xl bg-muted/60 p-3 text-sm">
                  These goals need <span className="font-semibold">{money(fit.needed)}</span> a
                  month in total.{" "}
                  {fit.shortfall > 0
                    ? `You set aside ${money(fit.budget)} a month for goals, which is ${money(fit.shortfall)} short.`
                    : `That fits within the ${money(fit.budget)} a month you set aside for goals.`}
                </p>
              )}
              <p className="mt-4 text-xs text-muted-foreground">
                Monthly amounts divide what is still needed evenly over the time frame and assume no
                growth. Kinds of investment are listed by simple rules for learning, not as
                recommendations.
              </p>
            </>
          )}
        </Panel>
      </div>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <Sparkles className="size-4 text-purple" /> Explain my plan
          </span>
        }
        description="A plain-language explanation of your risk profile, the split and your goals"
        delay={0.1}
        action={
          busy ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => abortRef.current?.abort()}
            >
              <Square /> Stop
            </Button>
          ) : (
            <Button size="sm" className="rounded-lg" onClick={() => void explain()}>
              <Sparkles /> {answer ? "Explain again" : "Explain my plan"}
            </Button>
          )
        }
      >
        <Pill tone="purple" className="mb-4 max-w-full rounded-xl py-1 whitespace-normal">
          AI-generated · educational, not advice
        </Pill>
        {answer ? (
          <div className="text-sm leading-relaxed" aria-live="polite">
            <MessageResponse>{answer}</MessageResponse>
          </div>
        ) : busy ? (
          <Shimmer className="text-sm">Writing your explanation…</Shimmer>
        ) : (
          <p className="text-sm text-muted-foreground">
            Sends your risk profile, the split above and your goals to an AI model, which explains
            them. It does not change the figures, name products or predict returns.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </Panel>
    </div>
  );
}
