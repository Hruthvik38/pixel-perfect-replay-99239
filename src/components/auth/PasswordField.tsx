import { Check, Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { PASSWORD_MIN, passwordStrength } from "@/lib/auth/validation";
import { cn } from "@/lib/utils";

const TONES = [
  "bg-destructive",
  "bg-destructive",
  "bg-warning",
  "bg-chart-2",
  "bg-primary",
] as const;

export function PasswordStrength({ password }: { password: string }) {
  const { score, label } = passwordStrength(password);
  const rules = [
    { ok: password.length >= PASSWORD_MIN, text: `${PASSWORD_MIN}+ characters` },
    { ok: /[A-Z]/.test(password), text: "Uppercase letter" },
    { ok: /[a-z]/.test(password), text: "Lowercase letter" },
    { ok: /[0-9]/.test(password), text: "Number" },
  ];
  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 rounded-full transition-colors",
                password && i <= Math.max(score, 1) ? TONES[score] : "bg-muted",
              )}
            />
          ))}
        </div>
        <span className="w-16 text-right text-xs font-medium text-muted-foreground">
          {password ? label : ""}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {rules.map((r) => (
          <li
            key={r.text}
            className={cn(
              "flex items-center gap-1.5",
              r.ok ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Check className={cn("size-3.5", !r.ok && "opacity-30")} />
            {r.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PasswordField({
  label,
  value,
  onChange,
  error,
  autoComplete,
  showStrength = false,
  action,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  autoComplete: "current-password" | "new-password";
  showStrength?: boolean;
  action?: React.ReactNode;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {action}
      </div>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={72}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 rounded-xl pr-11"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
      {showStrength && <PasswordStrength password={value} />}
    </div>
  );
}

/** Field errors keyed by field name, from a failed zod parse. */
export function fieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const key = String(i.path[0] ?? "form");
    if (!(key in out)) out[key] = i.message;
  }
  return out;
}
