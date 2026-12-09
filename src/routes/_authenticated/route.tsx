import {
  createFileRoute,
  Outlet,
  redirect,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/finora/AppShell";
import { ImportOffer } from "@/components/finora/ImportOffer";
import { Logo } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { enforceRememberChoice, profileQueryOptions } from "@/lib/auth/session";
import { FinanceProvider } from "@/store/finance";

// Everything under this folder needs a signed-in person with a verified email.
// The session lives in the browser, so the check runs there (ssr: false).
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    await enforceRememberChoice();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw redirect({ to: "/auth" });
    if (!user.email_confirmed_at) {
      await supabase.auth.signOut({ scope: "local" });
      toast.error("Please verify your email before opening your finances.");
      throw redirect({ to: "/auth" });
    }
    return { userId: user.id };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(profileQueryOptions(context.userId)),
  pendingMs: 0,
  pendingComponent: CheckingSession,
  component: SignedInLayout,
  errorComponent: AccountError,
  notFoundComponent: () => null,
});

function CheckingSession() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background bg-page"
      role="status"
    >
      <Logo className="size-12 animate-pulse" />
      <p className="text-sm text-muted-foreground">Opening your account…</p>
    </div>
  );
}

function SignedInLayout() {
  const { userId } = Route.useRouteContext();
  return (
    <FinanceProvider key={userId} userId={userId}>
      <AppShell>
        <Outlet />
      </AppShell>
      <ImportOffer />
    </FinanceProvider>
  );
}

function AccountError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">We couldn't open your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            className="rounded-xl"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() =>
              void supabase.auth
                .signOut()
                .then(() => router.navigate({ to: "/auth", replace: true }))
            }
          >
            Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
