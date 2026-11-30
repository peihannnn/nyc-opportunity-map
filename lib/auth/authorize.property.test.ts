import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  CURATOR_ROLE,
  decideAdminAccess,
  isCurator,
  type AuthorizableUser,
} from "./authorize";

/**
 * Property tests for the curator authorization boundary (Requirement 6.1).
 *
 * The governing invariant of the approved auth model: a user is a curator if
 * and only if its TRUSTED `app_metadata.role` equals `'curator'`. Nothing in
 * the user-editable `user_metadata` may ever change that outcome. These
 * properties assert that across arbitrary metadata shapes.
 */

/** Arbitrary role value: sometimes the curator role, sometimes anything else. */
const roleArb = fc.oneof(
  fc.constant(CURATOR_ROLE),
  fc.string(),
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
  fc.constant(undefined),
);

/** Arbitrary metadata object that may or may not carry a `role` key. */
const metadataArb = fc.option(
  fc.record({ role: roleArb }, { requiredKeys: [] }),
  { nil: undefined },
);

const userArb: fc.Arbitrary<AuthorizableUser> = fc.record({
  app_metadata: metadataArb,
  user_metadata: metadataArb,
});

describe("authorize properties", () => {
  it("isCurator is true iff app_metadata.role === 'curator', regardless of user_metadata", () => {
    fc.assert(
      fc.property(userArb, (user) => {
        const expected = user.app_metadata?.role === CURATOR_ROLE;
        expect(isCurator(user)).toBe(expected);
      }),
      { numRuns: 300 },
    );
  });

  it("user_metadata.role can never grant curator access on its own", () => {
    // Force app_metadata to lack the curator role; vary user_metadata freely.
    const nonCuratorAppMeta = fc.option(
      fc.record(
        {
          role: fc.oneof(fc.string(), fc.integer(), fc.constant(null)),
        },
        { requiredKeys: [] },
      ),
      { nil: undefined },
    );

    fc.assert(
      fc.property(nonCuratorAppMeta, metadataArb, (appMeta, userMeta) => {
        fc.pre(appMeta?.role !== CURATOR_ROLE);
        const user: AuthorizableUser = {
          app_metadata: appMeta,
          user_metadata: userMeta,
        };
        expect(isCurator(user)).toBe(false);
        // And the middleware decision must deny admin access too.
        expect(decideAdminAccess("/admin", user).type).toBe("redirect");
      }),
      { numRuns: 300 },
    );
  });

  it("a curator claim always grants admin access on non-login paths", () => {
    fc.assert(
      fc.property(metadataArb, (userMeta) => {
        const user: AuthorizableUser = {
          app_metadata: { role: CURATOR_ROLE },
          user_metadata: userMeta,
        };
        expect(decideAdminAccess("/admin", user)).toEqual({ type: "allow" });
      }),
      { numRuns: 200 },
    );
  });
});
