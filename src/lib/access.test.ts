import { describe, expect, it } from "bun:test";

import { isMobileOnly, mobileOnlyMayOpen, normalizeUsername, usernameToEmail } from "./access";

describe("phone-only access", () => {
  it("limits someone with only the phone role to the phone page", () => {
    expect(isMobileOnly(["mobil"])).toBe(true);
    expect(mobileOnlyMayOpen("/mobil")).toBe(true);
    expect(mobileOnlyMayOpen("/overblik")).toBe(false);
    expect(mobileOnlyMayOpen("/budget")).toBe(false);
    expect(mobileOnlyMayOpen("/mobilen")).toBe(false);
  });

  it("keeps the full app for admins and members", () => {
    expect(isMobileOnly(["admin"])).toBe(false);
    expect(isMobileOnly(["member"])).toBe(false);
    expect(isMobileOnly(["admin", "mobil"])).toBe(false);
    expect(isMobileOnly([])).toBe(false);
  });
});

describe("username sign-in", () => {
  it("treats Kristian and kristian as the same username", () => {
    expect(normalizeUsername(" Kristian ")).toBe("kristian");
    expect(usernameToEmail("Kristian")).toBe(usernameToEmail("kristian"));
    expect(usernameToEmail("kristian")).toMatch(/^kristian@/);
  });

  it("rejects anything that is not a plain username", () => {
    expect(usernameToEmail("")).toBeNull();
    expect(usernameToEmail("k")).toBeNull();
    expect(usernameToEmail("kristian@example.com")).toBeNull();
    expect(usernameToEmail("far og mor")).toBeNull();
  });
});
