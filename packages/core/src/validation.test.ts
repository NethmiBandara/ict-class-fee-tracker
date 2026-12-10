import assert from "node:assert/strict";
import { test } from "node:test";
import { isStudentNumber, nextStudentNumber, normalizeStudentNumber } from "./validation.ts";

test("student numbers keep IT001 and accept ICT001", () => {
  assert.equal(isStudentNumber("IT001"), true);
  assert.equal(isStudentNumber("IT035"), true);
  assert.equal(isStudentNumber("IT1000"), true);
  assert.equal(isStudentNumber("ICT001"), true);
  assert.equal(isStudentNumber("ICT036"), true);
  assert.equal(isStudentNumber("ICT1000"), true);
  assert.equal(isStudentNumber("IT000"), false);
  assert.equal(isStudentNumber("ICT000"), false);
  assert.equal(isStudentNumber("S1"), false);
  assert.equal(isStudentNumber("IT01"), false);
  assert.equal(isStudentNumber("ICT01"), false);
});

test("a typed student number can include spaces or hidden characters", () => {
  assert.equal(normalizeStudentNumber(" IT001 "), "IT001");
  assert.equal(normalizeStudentNumber("it 001"), "IT001");
  assert.equal(normalizeStudentNumber("IT-001"), "IT001");
  assert.equal(normalizeStudentNumber("ICT001\u200b"), "ICT001");
  assert.equal(isStudentNumber(normalizeStudentNumber("IT 001")), true);
  assert.equal(isStudentNumber(normalizeStudentNumber("ict-002")), true);
});

test("the next student number is the next ICT number", () => {
  assert.equal(nextStudentNumber([]), "ICT001");
  assert.equal(nextStudentNumber(["IT001", "IT035", "S4"]), "ICT001");
  assert.equal(nextStudentNumber(["IT035", "ICT001", "ICT008"]), "ICT009");
  assert.equal(nextStudentNumber(["ICT999"]), "ICT1000");
});
