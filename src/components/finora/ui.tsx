import { animate, motion, useMotionValue, useReducedMotion } from "framer-motion";
import { Info, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { DISCLAIMER } from "@/lib/finance/investments";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9 shrink-0", className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path
        d="M16 44l11-12 8 7 13-17"
        fill="none"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
      <circle cx="48" cy="22" r="4.5" className="fill-primary-foreground" />
    </svg>
  );
}

export function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.7, ease: "easeOut", onUpdate: setShown });
    return () => controls.stop();
  }, [value, reduce, mv]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

export function Money({ value, className }: { value: number; className?: string }) {
  const { money } = useFinance();
  return <span className={cn("tabular-nums", className)}>{money(value)}</span>;
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  delay = 0,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: "easeOut" }}
      className={cn(
        "print-avoid-break rounded-2xl border border-border/70 bg-card p-5 text-card-foreground shadow-soft sm:p-6",
        className,
      )}
    >
      {(title || action) && (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0 print:hidden">{action}</div>}
        </header>
      )}
      {children}
    </motion.section>
  );
}

const TONES = {
  emerald: "bg-primary/12 text-primary",
  purple: "bg-purple/12 text-purple",
  blue: "bg-blue/12 text-blue",
  navy: "bg-navy/10 text-navy dark:bg-navy dark:text-navy-foreground",
  amber: "bg-warning/15 text-warning",
} as const;

export function StatCard({
  label,
  icon: Icon,
  tone = "emerald",
  hint,
  children,
  delay = 0,
}: {
  label: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  hint?: ReactNode;
  children: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
      whileHover={{ y: -2 }}
      className="print-avoid-break rounded-2xl border border-border/70 bg-card p-5 shadow-soft"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-sm font-medium text-muted-foreground">{label}</p>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONES[tone])}>
          <Icon className="size-4.5" />
        </span>
      </div>
      <p className="figure mt-3 truncate text-[1.7rem] leading-tight text-foreground">{children}</p>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </motion.div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <p className="mt-1 text-sm font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Disclaimer({ className }: { className?: string }) {
  return (
    <p className={cn("flex gap-2 text-xs leading-relaxed text-muted-foreground", className)}>
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>{DISCLAIMER}</span>
    </p>
  );
}

export function Pill({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: "muted" | "emerald" | "purple" | "amber" | "red" | "blue";
  className?: string;
}) {
  const tones = {
    muted: "bg-muted text-muted-foreground",
    emerald: "bg-primary/12 text-primary",
    purple: "bg-purple/12 text-purple",
    amber: "bg-warning/15 text-warning",
    red: "bg-destructive/12 text-destructive",
    blue: "bg-blue/12 text-blue",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Progress bar that turns amber near the limit and red beyond it. */
export function Meter({ value, max, invert = false }: { value: number; max: number; invert?: boolean }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  const color = invert
    ? "bg-primary"
    : pct > 100
      ? "bg-destructive"
      : pct >= 80
        ? "bg-warning"
        : "bg-primary";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <motion.div
        className={cn("h-full rounded-full", color)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
    </div>
  );
}

export function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error?: string | undefined;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs text-destructive">{error}</span>
      ) : hint ? (
        <span className="block text-xs text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  );
}

export const CHART_COLORS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `var(--chart-${i})`);

export function ChartTip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string; payload?: { fill?: string } }[];
  label?: string | number;
}) {
  const { money } = useFinance();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs shadow-soft">
      {label !== undefined && label !== "" && <p className="mb-1 font-medium">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-muted-foreground">
          <span
            className="size-2 rounded-full"
            style={{ background: p.color ?? p.payload?.fill ?? "var(--chart-1)" }}
          />
          {p.name}
          <span className="ml-auto pl-3 font-medium text-foreground tabular-nums">
            {money(Number(p.value ?? 0))}
          </span>
        </p>
      ))}
    </div>
  );
}

export function PageIntro({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      </div>
      {action && <div className="flex flex-wrap gap-2 print:hidden">{action}</div>}
    </div>
  );
}
