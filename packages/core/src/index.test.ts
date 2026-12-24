import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { displayStudentNumber } from "./validation.ts";

test("the shared package entry stays safe for client components", () => {
  const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.equal(source.includes("legacy-password"), false);
  assert.equal(source.includes("node:crypto"), false);
  assert.equal(displayStudentNumber(1), "ICT001");
});

