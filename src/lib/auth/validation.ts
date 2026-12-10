import { z } from "zod";

// Pure sign-up and password rules: shared by the forms and by any server-side check.

export const PASSWORD_MIN = 8;
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

export const normalizeUsername = (raw: string) => raw.trim().toLowerCase();

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .max(255, "Email must be under 255 characters")
  .email("Enter a valid email address");

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(72, "Use at most 72 characters")
  .regex(/[A-Z]/, "Add an uppercase letter")
  .regex(/[a-z]/, "Add a lowercase letter")
  .regex(/[0-9]/, "Add a number");

export const usernameSchema = z
  .string()
  .transform(normalizeUsername)
  .pipe(
    z
      .string()
      .min(USERNAME_MIN, `Use at least ${USERNAME_MIN} characters`)
      .max(USERNAME_MAX, `Use at most ${USERNAME_MAX} characters`)
      .regex(/^[a-z0-9_]+$/, "Use only letters, numbers and underscores"),
  );

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Enter your full name")
  .max(100, "Name must be under 100 characters")
  .regex(/^[\p{L}][\p{L}\p{M} ]*$/u, "Use only letters and spaces in your full name");

const matching = <T extends { password: string; confirmPassword: string }>(v: T) =>
  v.password === v.confirmPassword;
const mismatch = { message: "Passwords do not match", path: ["confirmPassword"] };

export const signUpSchema = z
  .object({
    fullName: fullNameSchema,
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine(matching, mismatch);

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine(matching, mismatch);

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const STRENGTH_LABELS = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;

/** 0-4: one point each for length, mixed case, a number, and a symbol or 12+ characters. */
export function passwordStrength(password: string) {
  let score = 0;
  if (password.length >= PASSWORD_MIN) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;
  if (password.length < PASSWORD_MIN) score = Math.min(score, 1);
  return { score, label: STRENGTH_LABELS[score] };
}
