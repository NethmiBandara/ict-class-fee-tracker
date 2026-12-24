import assert from "node:assert/strict";
import { test } from "node:test";
import {
  displayStudentNumber,
  isStudentNumber,
  matchStoredStudentNumber,
  nextStudentNumber,
  normalizeStudentNumber,
  rosterLoginCodes,
  rosterStudentId,
} from "./validation.ts";

test("student numbers keep IT001 and accept ICT001", () => {
  assert.equal(isStudentNumber("IT001"), true);
  assert.equal(isStudentNumber("IT035"), true);
  assert.equal(isStudentNumber("IT23"), true);
  assert.equal(isStudentNumber("IT023"), true);
  assert.equal(isStudentNumber("IT1000"), true);
  assert.equal(isStudentNumber("ICT001"), true);
  assert.equal(isStudentNumber("ICT036"), true);
  assert.equal(isStudentNumber("ICT23"), true);
  assert.equal(isStudentNumber("ICT1000"), true);
  assert.equal(isStudentNumber("IT000"), false);
  assert.equal(isStudentNumber("ICT000"), false);
  assert.equal(isStudentNumber("S1"), false);
  assert.equal(isStudentNumber("IT0"), false);
});

test("IT23 matches the stored IT023 or ICT023 code", () => {
  assert.equal(matchStoredStudentNumber("IT23", ["IT001", "IT023", "ICT099"]), "IT023");
  assert.equal(matchStoredStudentNumber("it-23", ["IT23"]), "IT23");
  assert.equal(matchStoredStudentNumber("IT023", ["IT23"]), "IT23");
  assert.equal(matchStoredStudentNumber("IT23", ["IT23", "IT023"]), "IT23");
  assert.equal(matchStoredStudentNumber("ICT1", ["ICT001"]), "ICT001");
  assert.equal(matchStoredStudentNumber("IT23", ["ICT023"]), "ICT023");
  assert.equal(matchStoredStudentNumber("ICT23", ["IT023"]), "IT023");
  assert.equal(matchStoredStudentNumber("IT0023", ["IT23", "IT023"]), null);
});

test("teacher labels use the ICT prefix", () => {
  assert.equal(displayStudentNumber("IT023"), "ICT023");
  assert.equal(displayStudentNumber("IT23"), "ICT023");
  assert.equal(displayStudentNumber("ICT001"), "ICT001");
  assert.equal(displayStudentNumber(23), "ICT023");
  assert.equal(displayStudentNumber(36), "ICT036");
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
  assert.equal(nextStudentNumber(["IT001", "IT035", "S4"]), "ICT036");
  assert.equal(nextStudentNumber(["IT035", "ICT001", "ICT008"]), "ICT036");
  assert.equal(nextStudentNumber(["ICT999"]), "ICT1000");
  assert.equal(nextStudentNumber(["IT023", "ICT23"]), "ICT024");
});

test("login numbers follow the class roster order", () => {
  const codes = rosterLoginCodes([1, 2, 14, 26, 39], ["IT001", "IT002", "IT003", "IT004"]);
  assert.equal(codes.get(1), "ICT001");
  assert.equal(codes.get(14), "ICT003");
  assert.equal(codes.get(26), "ICT004");
  assert.equal(codes.get(39), "ICT005");
  assert.equal(rosterStudentId("IT23", [1, 2, 14, 23, 26], ["IT001", "IT002", "IT003", "IT023"]), 23);
  assert.equal(rosterStudentId("ICT004", [1, 2, 14, 26], ["IT001", "IT002", "IT003", "IT004"]), 26);
});
