import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthHeading, AuthLayout, FormError } from "@/components/auth/AuthLayout";
import { Field } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/auth/errors";
import { authRedirect } from "@/lib/auth/session";
import { emailSchema } from "@/lib/auth/validation";

const DESCRIPTION = "Reset the password for your Finora AI account by email.";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password – Finora AI" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Forgot password – Finora AI" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter a valid email address");
      return;
    }
    setFieldError("");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: authRedirect("/reset-password"),
    });
    setBusy(false);
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    setSentTo(parsed.data);
  }

  const back = (
    <Link
      to="/auth"
      className="mt-6 flex items-center justify-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" /> Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthLayout>
        <div className="space-y-5 text-center">
          <div className="mx-auto grid size-20 place-items-center rounded-full bg-primary/12 text-primary">
            <MailCheck className="size-9" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
          {/* Same answer whether or not the address has an account, so it can't be used to find accounts. */}
          <p className="text-sm leading-relaxed text-muted-foreground">
            If an account exists for{" "}
            <span className="font-medium break-all text-foreground">{sentTo}</span>, a link to set a
            new password is on its way. It can take a minute, and may land in spam.
          </p>
          <Button
            variant="outline"
            className="h-11 w-full rounded-xl"
            onClick={() => setSentTo("")}
          >
            Use a different email
          </Button>
        </div>
        {back}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthHeading
        title="Forgot your password?"
        text="Enter your registered email and we'll send you a link to set a new one."
      />
      <form className="space-y-4" noValidate onSubmit={(e) => void submit(e)}>
        {formError && <FormError>{formError}</FormError>}
        <Field label="Email address" error={fieldError || undefined}>
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            maxLength={255}
            placeholder="you@example.com"
            className="h-11 rounded-xl"
          />
        </Field>
        <Button type="submit" className="h-11 w-full rounded-xl" disabled={busy}>
          {busy && <Spinner />}
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      {back}
    </AuthLayout>
  );
}
