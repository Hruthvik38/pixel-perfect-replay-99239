import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, CircleAlert, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading, AuthLayout, FormError } from "@/components/auth/AuthLayout";
import { fieldErrors, PasswordField } from "@/components/auth/PasswordField";
import { Field } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, isProfileConflict, isUnverifiedEmail } from "@/lib/auth/errors";
import { applyRememberChoice, authRedirect } from "@/lib/auth/session";
import { signInSchema, signUpSchema, usernameSchema } from "@/lib/auth/validation";
import { checkUsername } from "@/lib/username.functions";

const DESCRIPTION =
  "Sign in to Finora AI or create your account to track expenses, plan budgets and learn about investing.";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "signup" } =>
    s["mode"] === "signup" ? { mode: "signup" } : {},
  head: () => ({
    meta: [
      { title: "Sign in – Finora AI" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Sign in – Finora AI" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const input = "h-11 rounded-xl";
const RESEND_WAIT = 60;

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  // Someone already signed in (or arriving from the verification email) goes straight in.
  useEffect(() => {
    if (/error_code=|error=/.test(window.location.hash)) {
      setNotice("That link has expired or was already used. Sign in, or ask for a new one.");
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user.email_confirmed_at) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const view = sentTo ? "sent" : mode === "signup" ? "signup" : "signin";
  return (
    <AuthLayout>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0, x: view === "signin" ? -16 : 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: view === "signin" ? 16 : -16 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          {view === "sent" && sentTo ? (
            <CheckEmail email={sentTo} onBack={() => setSentTo(null)} />
          ) : view === "signup" ? (
            <SignUpForm onSent={setSentTo} />
          ) : (
            <SignInForm notice={notice} />
          )}
        </motion.div>
      </AnimatePresence>
    </AuthLayout>
  );
}

function ResendLink({ email }: { email: string }) {
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: authRedirect("/auth") },
    });
    setBusy(false);
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    setWait(RESEND_WAIT);
    toast.success("Verification email sent again");
  }

  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 w-full rounded-xl"
      disabled={busy || wait > 0}
      onClick={() => void resend()}
    >
      {busy && <Spinner />}
      {wait > 0 ? `Send again in ${wait}s` : "Resend verification email"}
    </Button>
  );
}

function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const navigate = Route.useNavigate();
  return (
    <div className="space-y-6 text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="mx-auto grid size-20 place-items-center rounded-full bg-primary/12 text-primary"
      >
        <MailCheck className="size-9" />
      </motion.div>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Your account is created. We sent a verification link to{" "}
          <span className="font-medium break-all text-foreground">{email}</span>. Open it to unlock
          your dashboard.
        </p>
      </div>
      <ol className="space-y-2 rounded-2xl bg-muted/60 p-4 text-left text-sm text-muted-foreground">
        <li>1. Open the email from Finora AI (check spam too).</li>
        <li>2. Click the verification link.</li>
        <li>3. Sign in and set up your finances.</li>
      </ol>
      <div className="space-y-3">
        <ResendLink email={email} />
        <Button
          type="button"
          className="h-11 w-full rounded-xl"
          onClick={() => {
            onBack();
            void navigate({ to: "/auth", search: {} });
          }}
        >
          Go to sign in
        </Button>
      </div>
    </div>
  );
}

function SignInForm({ notice }: { notice: string }) {
  const navigate = Route.useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [unverified, setUnverified] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setUnverified(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error || !data.user) {
      setBusy(false);
      if (error && isUnverifiedEmail(error)) setUnverified(parsed.data.email);
      setFormError(authErrorMessage(error ?? {}));
      return;
    }
    applyRememberChoice(remember);
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", data.user.id)
      .maybeSingle();
    toast.success(profile?.full_name ? `Welcome back, ${profile.full_name}` : "Welcome back");
    void navigate({ to: "/dashboard" });
  }

  return (
    <>
      <AuthHeading title="Welcome back" text="Sign in to your Finora AI account." />
      <form className="space-y-4" noValidate onSubmit={(e) => void submit(e)}>
        {notice && !formError && (
          <p className="flex gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            {notice}
          </p>
        )}
        {formError && <FormError>{formError}</FormError>}
        {unverified && <ResendLink email={unverified} />}
        <Field label="Email address" error={errors["email"]}>
          <Input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors(({ email: _fixed, ...rest }) => rest);
            }}
            autoComplete="email"
            maxLength={255}
            placeholder="you@example.com"
            className={input}
          />
        </Field>
        <PasswordField
          label="Password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            setErrors(({ password: _fixed, ...rest }) => rest);
          }}
          error={errors["password"]}
          autoComplete="current-password"
          action={
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          }
        />
        <label className="flex items-center gap-2.5 text-sm">
          <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
          Remember me
          <span className="text-xs text-muted-foreground">(stay signed in on this device)</span>
        </label>
        <Button type="submit" className="h-11 w-full rounded-xl" disabled={busy}>
          {busy ? <Spinner /> : null}
          {busy ? "Signing in…" : "Sign In"}
          {!busy && <ArrowRight />}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to Finora AI?{" "}
        <Link
          to="/auth"
          search={{ mode: "signup" }}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </>
  );
}

function SignUpForm({ onSent }: { onSent: (email: string) => void }) {
  const navigate = Route.useNavigate();
  const check = useServerFn(checkUsername);
  const [f, setF] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  // Editing a field clears its own message, so a fixed mistake stops being flagged.
  const set = (k: keyof typeof f) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors(({ [k]: _fixed, ...rest }) => rest);
  };

  const typed = useDebounced(f.username, 400);
  const candidate = usernameSchema.safeParse(typed);
  const availability = useQuery({
    queryKey: ["username-available", candidate.success ? candidate.data : ""],
    queryFn: () => check({ data: { username: candidate.success ? candidate.data : "" } }),
    enabled: candidate.success,
    staleTime: 15_000,
    retry: false,
  });
  const settled = typed === f.username && candidate.success && !availability.isFetching;
  const taken = settled && availability.data?.available === false;
  const free = settled && availability.data?.available === true;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsed = signUpSchema.safeParse(f);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { available } = await check({ data: { username: parsed.data.username } });
      if (!available) {
        setErrors({ username: "That username is taken. Try another one." });
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: authRedirect("/auth"),
          data: { full_name: parsed.data.fullName, username: parsed.data.username },
        },
      });
      if (error) {
        if (isProfileConflict(error))
          setErrors({ username: "That username was just taken. Try another one." });
        else setFormError(authErrorMessage(error));
        return;
      }
      // Supabase answers a sign-up for an existing email with a user that has no identities.
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        setErrors({ email: "An account with this email already exists. Sign in instead." });
        return;
      }
      if (data.session) {
        applyRememberChoice(true);
        toast.success(`Welcome to Finora AI, ${parsed.data.fullName}`);
        void navigate({ to: "/dashboard" });
        return;
      }
      onSent(parsed.data.email);
    } catch {
      setFormError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const usernameError =
    errors["username"] ?? (taken ? "That username is taken. Try another one." : undefined);
  return (
    <>
      <AuthHeading title="Create your account" text="Your finances stay private to your account." />
      <form className="space-y-4" noValidate onSubmit={(e) => void submit(e)}>
        {formError && <FormError>{formError}</FormError>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" error={errors["fullName"]}>
            <Input
              value={f.fullName}
              onChange={(e) => set("fullName")(e.target.value)}
              autoComplete="name"
              maxLength={100}
              placeholder="Aarav Sharma"
              className={input}
            />
          </Field>
          <Field
            label="Username"
            error={usernameError}
            {...(free ? {} : { hint: "Letters, numbers and underscores" })}
          >
            <Input
              value={f.username}
              onChange={(e) => set("username")(e.target.value)}
              autoComplete="username"
              maxLength={20}
              placeholder="aarav_01"
              className={input}
            />
            {free && !usernameError && (
              <span className="flex items-center gap-1 text-xs text-primary">
                <CheckCircle2 className="size-3.5" /> @{candidate.success ? candidate.data : ""} is
                available
              </span>
            )}
          </Field>
        </div>
        <Field label="Email address" error={errors["email"]}>
          <Input
            type="email"
            value={f.email}
            onChange={(e) => set("email")(e.target.value)}
            autoComplete="email"
            maxLength={255}
            placeholder="you@example.com"
            className={input}
          />
        </Field>
        <PasswordField
          label="Password"
          value={f.password}
          onChange={set("password")}
          error={errors["password"]}
          autoComplete="new-password"
          showStrength
        />
        <PasswordField
          label="Confirm password"
          value={f.confirmPassword}
          onChange={set("confirmPassword")}
          error={errors["confirmPassword"]}
          autoComplete="new-password"
        />
        <Button type="submit" className="h-11 w-full rounded-xl" disabled={busy}>
          {busy ? <Spinner /> : null}
          {busy ? "Creating account…" : "Create Account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          to="/auth"
          search={{}}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
