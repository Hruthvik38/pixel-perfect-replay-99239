/** Returns the signed-in user's id for a request's bearer token, or null. */
export async function verifiedUserId(request: Request): Promise<string | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!url || !key || token.split(".").length !== 3) return null;
  // Supabase Auth checks the token itself, so a forged or expired one is refused.
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: unknown; email_confirmed_at?: unknown };
  return typeof user.id === "string" && user.email_confirmed_at ? user.id : null;
}
