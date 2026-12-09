import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/AuthLayout";
import { fieldErrors, PasswordField } from "@/components/auth/PasswordField";
import { Field, PageIntro, Panel } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAccount } from "@/hooks/use-account";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage, initialsOf } from "@/lib/auth/errors";
import { profileQueryOptions } from "@/lib/auth/session";
import { fullNameSchema, newPasswordSchema, usernameSchema } from "@/lib/auth/validation";

const DESCRIPTION = "Your Finora AI profile: name, username, email and password.";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My Profile – Finora AI" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "My Profile – Finora AI" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

const input = "h-10 rounded-xl";

function ProfileForm() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const [fullName, setFullName] = useState(account.full_name);
  const [username, setUsername] = useState(account.username);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = fullNameSchema.safeParse(fullName);
    const user = usernameSchema.safeParse(username);
    const next: Record<string, string> = {};
    if (!name.success) next["fullName"] = name.error.issues[0]?.message ?? "Enter your full name";
    if (!user.success) next["username"] = user.error.issues[0]?.message ?? "Enter a username";
    setErrors(next);
    if (!name.success || !user.success) return;
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name.data, username: user.data })
      .eq("id", account.id);
    setBusy(false);
    if (error) {
      if (error.code === "23505")
        setErrors({ username: "That username is taken. Try another one." });
      else toast.error("Your profile couldn't be saved. Please try again.");
      return;
    }
    setUsername(user.data);
    await queryClient.invalidateQueries({ queryKey: profileQueryOptions(account.id).queryKey });
    toast.success("Profile saved");
  }

  return (
    <Panel title="My profile" description="Shown in the top bar and the account menu">
      <div className="mb-5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-gradient-navy text-lg font-semibold text-navy-foreground">
          {initialsOf(account.full_name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{account.full_name}</p>
          <p className="truncate text-sm text-muted-foreground">@{account.username}</p>
        </div>
      </div>
      <form className="space-y-4" noValidate onSubmit={(e) => void submit(e)}>
        <Field label="Full name" error={errors["fullName"]}>
          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={100}
            autoComplete="name"
            className={input}
          />
        </Field>
        <Field
          label="Username"
          error={errors["username"]}
          hint="Letters, numbers and underscores. Display only: you sign in with your email."
        >
          <Input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={20}
            autoComplete="username"
            className={input}
          />
        </Field>
        <Field label="Email address" hint="Your sign-in email. It can't be changed here.">
          <Input value={account.email} readOnly disabled className={input} />
        </Field>
        <Button type="submit" className="rounded-xl" disabled={busy}>
          {busy && <Spinner />} Save profile
        </Button>
      </form>
    </Panel>
  );
}

function SecurityForm() {
  const account = useAccount();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
    const next = parsed.success ? {} : fieldErrors(parsed.error.issues);
    if (!current) next["current"] = "Enter your current password";
    setErrors(next);
    if (!parsed.success || !current) return;
    setBusy(true);
    // Confirms it is really the account owner before the password changes.
    const check = await supabase.auth.signInWithPassword({
      email: account.email,
      password: current,
    });
    if (check.error) {
      setBusy(false);
      if (check.error.code === "invalid_credentials")
        setErrors({ current: "That is not your current password." });
      else setFormError(authErrorMessage(check.error));
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      setBusy(false);
      setFormError(authErrorMessage(error));
      return;
    }
    // Other devices have to sign in again with the new password.
    await supabase.auth.signOut({ scope: "others" });
    setBusy(false);
    setCurrent("");
    setPassword("");
    setConfirmPassword("");
    toast.success("Password changed. Other devices have been signed out.");
  }

  return (
    <Panel title="Security" description="Change the password you sign in with">
      <form
        id="security"
        className="scroll-mt-24 space-y-4"
        noValidate
        onSubmit={(e) => void submit(e)}
      >
        {formError && <FormError>{formError}</FormError>}
        <PasswordField
          label="Current password"
          value={current}
          onChange={setCurrent}
          error={errors["current"]}
          autoComplete="current-password"
        />
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          error={errors["password"]}
          autoComplete="new-password"
          showStrength
        />
        <PasswordField
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          error={errors["confirmPassword"]}
          autoComplete="new-password"
        />
        <Button type="submit" className="rounded-xl" disabled={busy}>
          {busy && <Spinner />} Change password
        </Button>
      </form>
    </Panel>
  );
}

function AccountPage() {
  return (
    <div className="space-y-6">
      <PageIntro title="My Profile" text="Your account details and sign-in security." />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ProfileForm />
        <SecurityForm />
      </div>
    </div>
  );
}
