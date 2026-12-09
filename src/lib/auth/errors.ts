// Turns a Supabase Auth failure into a sentence a person can act on.
// Pure: takes only the error's code, status and message.

export interface AuthFailure {
  code?: string | undefined;
  status?: number | undefined;
  message?: string | undefined;
}

export const GENERIC_AUTH_ERROR = "Something went wrong. Please try again.";

export function isUnverifiedEmail(e: AuthFailure) {
  return e.code === "email_not_confirmed" || /email not confirmed/i.test(e.message ?? "");
}

export function authErrorMessage(e: AuthFailure): string {
  const message = e.message ?? "";
  if (isUnverifiedEmail(e)) {
    return "Please verify your email first. Open the link we sent you, then sign in.";
  }
  if (e.code === "invalid_credentials" || /invalid login credentials/i.test(message)) {
    return "Incorrect email or password.";
  }
  if (
    e.code === "user_already_exists" ||
    e.code === "email_exists" ||
    /already registered/i.test(message)
  ) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (
    e.code === "over_email_send_rate_limit" ||
    e.code === "over_request_rate_limit" ||
    e.status === 429
  ) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (e.code === "same_password") return "Choose a password different from your current one.";
  if (e.code === "weak_password")
    return "That password is too easy to guess. Choose a stronger one.";
  if (e.code === "signup_disabled") return "New sign-ups are switched off for this app.";
  if (e.code === "email_address_invalid")
    return "That email address can't be used. Try another one.";
  if (e.code === "user_banned") return "This account has been disabled.";
  if (e.code === "session_not_found" || e.code === "session_expired" || e.status === 401) {
    return "Your session has ended. Please sign in again.";
  }
  if (/failed to fetch|network/i.test(message)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  return GENERIC_AUTH_ERROR;
}

/** Supabase reports a failed sign-up trigger this way; here that means the username was taken. */
export function isProfileConflict(e: AuthFailure) {
  return /database error saving new user/i.test(e.message ?? "");
}

export function initialsOf(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "F"
  );
}
