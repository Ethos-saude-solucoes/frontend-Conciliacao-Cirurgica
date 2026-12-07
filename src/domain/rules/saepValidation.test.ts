import { describe, expect, it } from "vitest";
import { isValidSaepDate, isValidSaepTime } from "./saepValidation";

describe("SAEP date and time formats", () => {
  it.each([["29/02/2024", true], ["31/02/2026", false], ["1/01/2026", false], ["01-01-2026", false]])("validates date %s", (value, valid) => {
    expect(isValidSaepDate(value)).toBe(valid);
  });
  it.each([["00:00", true], ["23:59", true], ["24:00", false], ["12:60", false], ["1:05", false]])("validates time %s", (value, valid) => {
    expect(isValidSaepTime(value)).toBe(valid);
  });
});
