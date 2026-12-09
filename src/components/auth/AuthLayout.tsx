import { motion } from "framer-motion";
import { GraduationCap, PiggyBank, Receipt } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/finora/ui";

const HIGHLIGHTS = [
  { icon: Receipt, label: "Smart Expense Tracking" },
  { icon: PiggyBank, label: "Personalized Budget Planning" },
  { icon: GraduationCap, label: "AI Investment Education" },
];

const BARS = [38, 52, 46, 68, 62, 84, 100];

/** Abstract wealth-growth graphic: rising bars with a trend line, drawn from the brand tokens. */
function GrowthGraphic() {
  return (
    <div className="relative rounded-3xl border border-navy-foreground/10 bg-navy-foreground/5 p-6 backdrop-blur-sm">
      <div className="flex items-center justify-between text-xs text-navy-foreground/60">
        <span>Illustrative growth</span>
        <span className="rounded-full bg-primary/20 px-2.5 py-1 font-medium text-primary">
          Save · Invest · Grow
        </span>
      </div>
      <div className="relative mt-6 h-40">
        <div className="absolute inset-0 flex items-end gap-3">
          {BARS.map((h, i) => (
            <motion.div
              key={i}
              initial={{ height: 0 }}
              animate={{ height: `${h}%` }}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.07, ease: "easeOut" }}
              className={
                i === BARS.length - 1
                  ? "flex-1 rounded-t-lg bg-primary"
                  : i % 2 === 0
                    ? "flex-1 rounded-t-lg bg-navy-foreground/15"
                    : "flex-1 rounded-t-lg bg-purple/50"
              }
            />
          ))}
        </div>
        <svg
          viewBox="0 0 280 160"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-hidden
        >
          <motion.path
            d="M4 118 C 50 104, 70 110, 104 86 S 170 76, 200 48 S 250 22, 276 8"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-primary"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.2, delay: 0.4, ease: "easeInOut" }}
          />
        </svg>
      </div>
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-gradient-navy text-navy-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="pointer-events-none absolute -top-32 -right-24 size-96 rounded-full bg-primary/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-purple/25 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Logo className="size-10" />
          <span>
            <span className="block text-lg font-semibold">Finora AI</span>
            <span className="block text-xs text-navy-foreground/60">
              Smart Expense & Investment Advisor
            </span>
          </span>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="relative max-w-lg space-y-8 py-10"
        >
          <div className="space-y-4">
            <h2 className="text-4xl leading-tight font-semibold tracking-tight text-balance xl:text-5xl">
              Take control of your financial future.
            </h2>
            <p className="text-base leading-relaxed text-navy-foreground/70">
              Track your expenses, build better savings habits and make smarter investment
              decisions.
            </p>
          </div>
          <GrowthGraphic />
        </motion.div>
        <ul className="relative grid gap-3 xl:grid-cols-3">
          {HIGHLIGHTS.map((h) => (
            <li key={h.label} className="flex items-center gap-2.5 text-sm text-navy-foreground/80">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-navy-foreground/10 text-primary">
                <h.icon className="size-4" />
              </span>
              {h.label}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex min-w-0 flex-col items-center justify-center bg-page px-4 py-10 sm:px-8">
        <div className="mb-6 flex items-center gap-3 lg:hidden">
          <Logo className="size-10" />
          <span className="text-lg font-semibold">Finora AI</span>
        </div>
        <div className="w-full max-w-md rounded-3xl border border-border/70 bg-card p-6 text-card-foreground shadow-soft sm:p-8">
          {children}
        </div>
        <p className="mt-6 max-w-md text-center text-xs text-muted-foreground">
          Finora AI is an educational project. It does not give financial advice.
        </p>
      </main>
    </div>
  );
}

export function AuthHeading({ title, text }: { title: string; text: ReactNode }) {
  return (
    <div className="mb-6 space-y-1.5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/8 px-3 py-2.5 text-sm text-destructive"
    >
      {children}
    </p>
  );
}
