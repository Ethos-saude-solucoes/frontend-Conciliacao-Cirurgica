import { describe, expect, it } from "vitest";
import { formatItemLine, OPERATIONAL_TONE, SURGEON_TONE } from "./surgery";

describe("Option A row tones", () => {
  it("operational: pending red, clear green, not performed neutral", () => {
    expect(OPERATIONAL_TONE).toEqual({ pending: "red", clear: "green", neutral: "neutral" });
  });
  it("surgeon: awaiting verification is amber, verified green", () => {
    expect(SURGEON_TONE.awaiting_verification).toBe("amber");
    expect(SURGEON_TONE.verified).toBe("green");
    expect(SURGEON_TONE.pending).toBe("red");
    expect(SURGEON_TONE.not_performed).toBe("neutral");
  });
});

describe("item copy", () => {
  it("formats as 'Item - qty unit'", () => {
    expect(formatItemLine({ name: "Dipirona 1 g", quantity: 3, unit: "amp" })).toBe(
      "Dipirona 1 g - 3 amp",
    );
  });
});
