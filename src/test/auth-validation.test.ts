import { describe, expect, it } from "vitest";
import {
  fullNameSchema,
  newPasswordSchema,
  passwordSchema,
  passwordStrength,
  signUpSchema,
  usernameSchema,
} from "@/lib/auth/validation";

const valid = {
  fullName: "Aarav Sharma",
  username: "Aarav_01",
  email: "aarav@example.com",
  password: "Finora123",
  confirmPassword: "Finora123",
};

describe("password rule", () => {
  it("needs 8 characters with uppercase, lowercase and a number", () => {
    expect(passwordSchema.safeParse("Finora123").success).toBe(true);
    expect(passwordSchema.safeParse("Fin0ra1").success).toBe(false);
    expect(passwordSchema.safeParse("finora123").success).toBe(false);
    expect(passwordSchema.safeParse("FINORA123").success).toBe(false);
    expect(passwordSchema.safeParse("FinoraAbc").success).toBe(false);
  });

  it("requires the confirmation to match", () => {
    expect(
      newPasswordSchema.safeParse({ password: "Finora123", confirmPassword: "Finora124" }).success,
    ).toBe(false);
    expect(
      newPasswordSchema.safeParse({ password: "Finora123", confirmPassword: "Finora123" }).success,
    ).toBe(true);
  });
});

describe("full name rule", () => {
  it("accepts letters and spaces and trims surrounding spaces", () => {
    expect(fullNameSchema.parse("  Hruthvik Kumar  ")).toBe("Hruthvik Kumar");
    expect(fullNameSchema.safeParse("José Silva").success).toBe(true);
    expect(fullNameSchema.safeParse("ಹೃತ್ವಿಕ್").success).toBe(true);
  });

  it.each(["12345", "Hruthvik123", "Hruthvik@", "Anne-Marie", "O'Neil", "Name_", "Name🙂"])(
    "rejects numbers or special characters in %s, including at sign-up",
    (fullName) => {
      expect(fullNameSchema.safeParse(fullName).success).toBe(false);
      expect(signUpSchema.safeParse({ ...valid, fullName }).success).toBe(false);
    },
  );
});

describe("username rule", () => {
  it("lowercases and accepts letters, numbers and underscores", () => {
    expect(usernameSchema.parse("  Aarav_01 ")).toBe("aarav_01");
  });
  it("rejects short names and other characters", () => {
    expect(usernameSchema.safeParse("ab").success).toBe(false);
    expect(usernameSchema.safeParse("aarav sharma").success).toBe(false);
    expect(usernameSchema.safeParse("aarav@home").success).toBe(false);
  });
});

describe("sign-up form", () => {
  it("accepts a complete form and normalises the username", () => {
    const r = signUpSchema.safeParse(valid);
    expect(r.success && r.data.username).toBe("aarav_01");
  });
  it("rejects a bad email and a mismatched confirmation", () => {
    expect(signUpSchema.safeParse({ ...valid, email: "aarav@" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, confirmPassword: "Finora12" }).success).toBe(false);
  });
});

describe("password strength", () => {
  it("rises from weak to strong", () => {
    expect(passwordStrength("").score).toBe(0);
    expect(passwordStrength("abc").score).toBeLessThanOrEqual(1);
    expect(passwordStrength("Finora123").score).toBe(3);
    expect(passwordStrength("Finora123!").label).toBe("Strong");
  });
});

describe("sign-in failure messages", () => {
  it("explains wrong credentials and an unverified email differently", async () => {
    const { authErrorMessage, isUnverifiedEmail } = await import("@/lib/auth/errors");
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe("Incorrect email or password.");
    expect(isUnverifiedEmail({ code: "email_not_confirmed" })).toBe(true);
    expect(authErrorMessage({ code: "email_not_confirmed" })).toMatch(/verify your email/i);
    expect(authErrorMessage({ status: 429 })).toMatch(/too many attempts/i);
  });
});
