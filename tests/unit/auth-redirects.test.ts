import { describe, expect, it } from "vitest";
import {
  matchesPrefix,
  PROTECTED_PREFIXES,
  safeNextPath,
  SIGNED_OUT_ONLY,
} from "@/lib/auth/redirects";

describe("safeNextPath (blocks open redirects after login)", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/recordings/123/edit", "/recordings/123/edit"],
    ["/dashboard?tab=all", "/dashboard?tab=all"],
  ])("allows internal path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    ["absolute URL", "https://evil.example"],
    ["protocol-relative", "//evil.example"],
    ["backslash trick", "/\\evil.example"],
    ["javascript URL", "javascript:alert(1)"],
    ["no leading slash", "dashboard"],
    ["control characters", "/dash\nboard"],
    ["empty", ""],
    ["not a string", 42],
    ["undefined", undefined],
  ])("falls back for %s", (_label, input) => {
    expect(safeNextPath(input)).toBe("/dashboard");
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath("https://evil.example", "/reset-password")).toBe("/reset-password");
  });
});

describe("route matching", () => {
  it("protects creator routes and their sub-paths", () => {
    expect(matchesPrefix("/dashboard", PROTECTED_PREFIXES)).toBe(true);
    expect(matchesPrefix("/recordings/abc/edit", PROTECTED_PREFIXES)).toBe(true);
    expect(matchesPrefix("/settings", PROTECTED_PREFIXES)).toBe(true);
    expect(matchesPrefix("/upload", PROTECTED_PREFIXES)).toBe(true);
  });

  it("never protects the public listening page", () => {
    expect(matchesPrefix("/listen/abc123", PROTECTED_PREFIXES)).toBe(false);
    expect(matchesPrefix("/", PROTECTED_PREFIXES)).toBe(false);
  });

  it("does not match look-alike paths", () => {
    expect(matchesPrefix("/dashboardx", PROTECTED_PREFIXES)).toBe(false);
    expect(matchesPrefix("/login-help", SIGNED_OUT_ONLY)).toBe(false);
  });
});
