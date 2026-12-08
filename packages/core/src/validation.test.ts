import assert from "node:assert/strict";
import { test } from "node:test";
import { isStudentNumber, nextStudentNumber } from "./validation.ts";

test("student numbers look like IT001", () => {
  assert.equal(isStudentNumber("IT001"), true);
  assert.equal(isStudentNumber("IT035"), true);
  assert.equal(isStudentNumber("IT1000"), true);
  assert.equal(isStudentNumber("IT000"), false);
  assert.equal(isStudentNumber("S1"), false);
  assert.equal(isStudentNumber("IT01"), false);
});

test("the next student number follows the highest IT number", () => {
  assert.equal(nextStudentNumber([]), "IT001");
  assert.equal(nextStudentNumber(["IT001", "IT008", "S4"]), "IT009");
  assert.equal(nextStudentNumber(["IT999"]), "IT1000");
});
