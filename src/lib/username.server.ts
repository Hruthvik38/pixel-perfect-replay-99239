import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Whether no profile uses this (already normalised) username. Returns yes or no only. */
export async function isUsernameFree(username: string) {
  const { count, error } = await supabaseAdmin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("username", username);
  if (error) {
    console.error("username check failed", error.message);
    throw new Error("Username check failed");
  }
  return (count ?? 0) === 0;
}
