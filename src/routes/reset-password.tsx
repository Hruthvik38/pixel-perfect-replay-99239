import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthHeading, AuthLayout, FormError } from "@/components/auth/AuthLayout";
import { fieldErrors, PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { supabase } from "@/integrations/supabase/client";
import { authErrorMessage } from "@/lib/auth/errors";
import { RECOVERY_KEY } from "@/lib/auth/session";
import { newPasswordSchema } from "@/lib/auth/validation";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password – Finora AI" },
      { name: "description", content: "Choose a new password for your Finora AI account." },
      { property: "og:title", content: "Set a new password – Finora AI" },
      { property: "og:description", content: "Choose a new password for your Finora AI account." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  // "ready" only for someone who arrived through a recovery email in this tab.
  const [stage, setStage] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let recovering = false;
    try {
      recovering = sessionStorage.getItem(RECOVERY_KEY) === "1";
    } catch {
      // no session storage: treated as an invalid link
    }
    void supabase.auth.getSession().then(({ data }) => {
      setStage(recovering && data.session ? "ready" : "invalid");
    });
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      setBusy(false);
      setFormError(authErrorMessage(error));
      return;
    }
    sessionStorage.removeItem(RECOVERY_KEY);
    await supabase.auth.signOut();
    toast.success("Password updated. Sign in with your new password.");
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <AuthLayout>
      {stage === "checking" && (
        <div
          className="flex flex-col items-center gap-3 py-10 text-sm text-muted-foreground"
          role="status"
        >
          <Spinner className="size-6" /> Checking your reset link…
        </div>
      )}
      {stage === "invalid" && (
        <>
          <AuthHeading
            title="This reset link can't be used"
            text="It has expired, was already used, or was opened in a different browser. Ask for a new one and open it here."
          />
          <Button asChild className="h-11 w-full rounded-xl">
            <Link to="/forgot-password">Send a new reset link</Link>
          </Button>
          <Link
            to="/auth"
            className="mt-5 block text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </>
      )}
      {stage === "ready" && (
        <>
          <AuthHeading
            title="Set a new password"
            text="Choose a password you haven't used here before."
          />
          <form className="space-y-4" noValidate onSubmit={(e) => void submit(e)}>
            {formError && <FormError>{formError}</FormError>}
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
            <Button type="submit" className="h-11 w-full rounded-xl" disabled={busy}>
              {busy && <Spinner />}
              {busy ? "Saving…" : "Update password"}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
