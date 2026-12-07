import { describe, expect, it } from "vitest";
import { isClinicalRole, isLinkedSurgeryRole } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { DEMO_USERS } from "@/infrastructure/mocks/users";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import { isSurgeryLinkedToUser } from "./surgery";

describe("linked surgery access", () => {
  it("limits circ-01 to its surgeries and excludes surgeries assigned only to circ-02", () => {
    const surgeries = buildSeed().surgeries;
    const circ01 = DEMO_USERS.find((user) => user.circulatingNurseId === "circ-01")!;
    const circ02 = DEMO_USERS.find((user) => user.circulatingNurseId === "circ-02")!;
    const mine = surgeries.filter((surgery) => isSurgeryLinkedToUser(surgery, circ01));
    const theirs = surgeries.filter((surgery) => isSurgeryLinkedToUser(surgery, circ02));

    expect(circ01.role).toBe("enfermagem_circulante");
    expect(mine.length).toBeGreaterThan(0);
    expect(
      mine.every(
        (surgery) =>
          surgery.circulatingNurseId === "circ-01" || surgery.nurseIds?.includes("circ-01"),
      ),
    ).toBe(true);
    expect(theirs.length).toBeGreaterThan(0);
    const circ02Only = surgeries.filter(
      (surgery) =>
        surgery.circulatingNurseId === "circ-02" && !surgery.nurseIds?.includes("circ-01"),
    );
    expect(circ02Only.length).toBeGreaterThan(0);
    expect(circ02Only.every((surgery) => !mine.includes(surgery))).toBe(true);
  });

  it("keeps circulating nursing linked but outside clinical verification roles", () => {
    expect(isClinicalRole("enfermagem_circulante")).toBe(false);
    expect(isLinkedSurgeryRole("enfermagem_circulante")).toBe(true);
    expect(isLinkedSurgeryRole("medico")).toBe(true);
    expect(isLinkedSurgeryRole("chefia")).toBe(false);
  });

  it("shows an anesthetist only the surgeries assigned to that anesthetist account", () => {
    const surgeries = buildSeed().surgeries;
    const anesthetist = DEMO_USERS.find((user) => user.role === "anestesista")!;
    const mine = surgeries.filter((surgery) => isSurgeryLinkedToUser(surgery, anesthetist));

    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((surgery) => surgery.anesthetistId === anesthetist.anesthetistId)).toBe(true);
    expect(surgeries.some((surgery) => surgery.anesthetistId !== anesthetist.anesthetistId)).toBe(
      true,
    );
  });

  it("links a reference surgery to the demo nurse, surgeon, and anesthetist by their assigned ids", () => {
    const surgeries = buildSeed().surgeries;
    const nurse = DEMO_USERS.find((user) => user.circulatingNurseId === "circ-01")!;
    const surgeon = DEMO_USERS.find((user) => user.role === "cirurgiao")!;
    const anesthetist = DEMO_USERS.find((user) => user.role === "anestesista")!;
    const shared = surgeries.filter((surgery) =>
      [nurse, surgeon, anesthetist].every((user) =>
        isSurgeryLinkedToUser(surgery, user),
      ),
    );

    expect(shared.length).toBeGreaterThanOrEqual(1);
    const workflow = createClinicalWorkflowRepository(shared);
    for (const surgery of shared) {
      expect(workflow.getScans(surgery.id, "enfermagem").length).toBeGreaterThan(0);
      expect(workflow.getScans(surgery.id, "anestesia").length).toBeGreaterThan(0);
    }
  });

  it("keeps pharmacy and nursing management access to all surgeries", () => {
    const surgeries = buildSeed().surgeries;
    for (const role of ["farmacia", "chefia"] as const) {
      const user = DEMO_USERS.find((candidate) => candidate.role === role)!;
      expect(surgeries.every((surgery) => isSurgeryLinkedToUser(surgery, user))).toBe(true);
    }
  });
});
