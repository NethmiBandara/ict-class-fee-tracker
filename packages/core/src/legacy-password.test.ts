import assert from "node:assert/strict";
import { test } from "node:test";
import {
  hashLegacyPassword,
  matchesGoogleIdentity,
  verifyLegacyPassword,
} from "./legacy-password.ts";

test("the original scrypt password still matches", async () => {
  const stored = await hashLegacyPassword("class-password");
  assert.equal(await verifyLegacyPassword("class-password", stored), true);
  assert.equal(await verifyLegacyPassword("other-password", stored), false);
});

test("a Google-only marker is not a password", async () => {
  assert.equal(await verifyLegacyPassword("class-password", "google$abc"), false);
  assert.equal(await verifyLegacyPassword("", "scrypt$salt$hash"), false);
});

test("Google matches the linked class account only", () => {
  const account = {
    email: "teacher@school.lk",
    googleSub: "google-sub-1",
  };
  assert.equal(
    matchesGoogleIdentity(account, {
      sub: "google-sub-1",
      email: "teacher@school.lk",
      emailVerified: true,
    }),
    true,
  );
  assert.equal(
    matchesGoogleIdentity(account, {
      sub: "someone-else",
      email: "teacher@school.lk",
      emailVerified: true,
    }),
    false,
  );
  assert.equal(
    matchesGoogleIdentity(account, {
      sub: "google-sub-1",
      email: "teacher@school.lk",
      emailVerified: false,
    }),
    false,
  );
});
