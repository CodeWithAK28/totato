import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/auth/validation";
import { friendlyAuthError, GENERIC_AUTH_ERROR } from "@/lib/auth/errors";

describe("registerSchema", () => {
  const valid = { email: "Anu@Example.com ", password: "correct-horse", confirmPassword: "correct-horse" };

  it("accepts valid input and normalises the email", () => {
    const result = registerSchema.safeParse(valid);
    expect(result.success).toBe(true);
    expect(result.data?.email).toBe("anu@example.com");
  });

  it("rejects an invalid email", () => {
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });

  it("rejects a short password", () => {
    expect(
      registerSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success,
    ).toBe(false);
  });

  it("rejects a password longer than 72 characters", () => {
    const long = "a".repeat(73);
    expect(registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }).success).toBe(false);
  });

  it("reports mismatched passwords on the confirm field", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "different-one" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["confirmPassword"]);
  });
});

describe("loginSchema", () => {
  it("requires a password but doesn't enforce new-password rules", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires matching passwords", () => {
    expect(
      resetPasswordSchema.safeParse({ password: "new-password-1", confirmPassword: "new-password-2" }).success,
    ).toBe(false);
  });
});

describe("friendlyAuthError", () => {
  it("maps known Supabase codes to friendly text", () => {
    expect(friendlyAuthError({ code: "invalid_credentials" })).toMatch(/don't match/);
    expect(friendlyAuthError({ code: "email_not_confirmed" })).toMatch(/confirm your email/);
  });

  it("treats HTTP 429 as rate limiting", () => {
    expect(friendlyAuthError({ status: 429 })).toMatch(/Too many attempts/);
  });

  it("never leaks unknown error details", () => {
    expect(friendlyAuthError({ code: "some_internal_db_error" })).toBe(GENERIC_AUTH_ERROR);
    expect(friendlyAuthError(null)).toBe(GENERIC_AUTH_ERROR);
  });
});
