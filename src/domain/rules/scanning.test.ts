import { describe, expect, it } from "vitest";
import { validateNursingObservationText } from "./scanning";

describe("nursing scan observation validation", () => {
  it("requires non-whitespace text and enforces the 200-character limit", () => {
    expect(validateNursingObservationText("")).toBeTruthy();
    expect(validateNursingObservationText("   ")).toBeTruthy();
    expect(validateNursingObservationText("a".repeat(200))).toBeUndefined();
    expect(validateNursingObservationText("a".repeat(201))).toMatch(/200/);
  });
});
