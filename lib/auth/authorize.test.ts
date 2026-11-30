import { describe, expect, it } from "vitest";

import {
  ADMIN_LOGIN_PATH,
  CURATOR_ROLE,
  UNAUTHORIZED_FLAG,
  decideAdminAccess,
  getTrustedRole,
  isCurator,
  type AuthorizableUser,
} from "./authorize";

/**
 * Unit tests for the auth/authorization boundary (Requirement 6.1).
 *
 * These cover the ONLY definition of "who counts as a curator" and the
 * middleware redirect decision. The critical invariant from the approved model:
 * authorization reads ONLY the TRUSTED `app_metadata.role` claim and MUST NEVER
 * be fooled by the user-editable `user_metadata`.
 */

const curator: AuthorizableUser = {
  app_metadata: { role: CURATOR_ROLE },
  user_metadata: {},
};

const plainUser: AuthorizableUser = {
  app_metadata: {},
  user_metadata: {},
};

/** The attack case: curator claim smuggled into user-editable metadata. */
const userMetadataImposter: AuthorizableUser = {
  app_metadata: {},
  user_metadata: { role: CURATOR_ROLE },
};

describe("getTrustedRole", () => {
  it("returns the app_metadata.role when present", () => {
    expect(getTrustedRole(curator)).toBe(CURATOR_ROLE);
  });

  it("ignores user_metadata.role entirely", () => {
    expect(getTrustedRole(userMetadataImposter)).toBeNull();
  });

  it("returns null for a null user", () => {
    expect(getTrustedRole(null)).toBeNull();
  });

  it("returns null when app_metadata.role is not a string", () => {
    expect(getTrustedRole({ app_metadata: { role: 123 } })).toBeNull();
    expect(getTrustedRole({ app_metadata: { role: null } })).toBeNull();
  });
});

describe("isCurator", () => {
  it("allows a user with the trusted app_metadata curator claim", () => {
    expect(isCurator(curator)).toBe(true);
  });

  it("denies a user with no curator claim", () => {
    expect(isCurator(plainUser)).toBe(false);
  });

  it("denies a user whose curator claim is only in user_metadata (not fooled)", () => {
    expect(isCurator(userMetadataImposter)).toBe(false);
  });

  it("denies a null user", () => {
    expect(isCurator(null)).toBe(false);
    expect(isCurator(undefined)).toBe(false);
  });

  it("denies a non-curator role value", () => {
    expect(isCurator({ app_metadata: { role: "editor" } })).toBe(false);
  });
});

describe("decideAdminAccess", () => {
  it("always allows the login page, even when unauthenticated", () => {
    expect(decideAdminAccess(ADMIN_LOGIN_PATH, null)).toEqual({
      type: "allow",
    });
  });

  it("redirects an unauthenticated request to the login page", () => {
    expect(decideAdminAccess("/admin", null)).toEqual({
      type: "redirect",
      to: ADMIN_LOGIN_PATH,
    });
  });

  it("redirects a nested admin path when unauthenticated", () => {
    expect(decideAdminAccess("/admin/entries/new", null)).toEqual({
      type: "redirect",
      to: ADMIN_LOGIN_PATH,
    });
  });

  it("redirects an authenticated non-curator with the unauthorized flag", () => {
    expect(decideAdminAccess("/admin", plainUser)).toEqual({
      type: "redirect",
      to: `${ADMIN_LOGIN_PATH}?${UNAUTHORIZED_FLAG}=1`,
    });
  });

  it("is NOT fooled by a user_metadata-only curator claim", () => {
    expect(decideAdminAccess("/admin", userMetadataImposter)).toEqual({
      type: "redirect",
      to: `${ADMIN_LOGIN_PATH}?${UNAUTHORIZED_FLAG}=1`,
    });
  });

  it("allows an authenticated curator", () => {
    expect(decideAdminAccess("/admin", curator)).toEqual({ type: "allow" });
  });

  it("allows an authenticated curator on a nested admin path", () => {
    expect(decideAdminAccess("/admin/entries/123", curator)).toEqual({
      type: "allow",
    });
  });
});
