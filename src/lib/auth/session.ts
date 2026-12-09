// Browser-side account helpers: the "Remember me" choice, the profile query and sign-out.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AccountProfile {
  id: string;
  full_name: string;
  username: string;
  email: string;
}

export const profileQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AccountProfile> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, username, email")
        .eq("id", userId)
        .single();
      if (error) throw error;
      return data;
    },
  });

// "Remember me" off: the sign-in ends with the browser session. A cookie without an
// expiry lives exactly that long and is shared by every tab.
const SESSION_ONLY_KEY = "finora-session-only";
const ALIVE_COOKIE = "finora-live";
/** Set by the page's first script when a password-recovery link is opened. */
export const RECOVERY_KEY = "finora-recovery";

const hasAliveCookie = () => document.cookie.split("; ").includes(`${ALIVE_COOKIE}=1`);

export function applyRememberChoice(remember: boolean) {
  try {
    if (remember) {
      localStorage.removeItem(SESSION_ONLY_KEY);
      return;
    }
    document.cookie = `${ALIVE_COOKIE}=1; path=/; SameSite=Lax`;
    // Where the browser refuses the cookie (some embedded previews), stay signed in
    // rather than sign the person out on every page load.
    if (hasAliveCookie()) localStorage.setItem(SESSION_ONLY_KEY, "1");
  } catch {
    // Storage unavailable: nothing to remember.
  }
}

/** Ends a sign-in made without "Remember me" once the browser has been closed. */
export async function enforceRememberChoice() {
  try {
    if (localStorage.getItem(SESSION_ONLY_KEY) !== "1" || hasAliveCookie()) return;
    localStorage.removeItem(SESSION_ONLY_KEY);
  } catch {
    return;
  }
  await supabase.auth.signOut({ scope: "local" });
}

export async function signOutEverywhere(queryClient: QueryClient) {
  await queryClient.cancelQueries();
  queryClient.clear();
  try {
    localStorage.removeItem(SESSION_ONLY_KEY);
  } catch {
    // ignore
  }
  await supabase.auth.signOut();
}

export const authRedirect = (path: string) => `${window.location.origin}${path}`;
