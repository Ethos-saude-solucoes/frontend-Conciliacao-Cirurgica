import { describe, expect, it } from "vitest";
import type { OriginalOccurrence, Surgery, ClinicalRole } from "../models/types";
import { createInMemoryRepository } from "@/infrastructure/repositories/inMemoryRepository";
import { computeDashboard } from "./analytics";
import { divergenceBalance } from "./divergence";
import { surgeonState, verificationEligibility } from "./surgery";

export const surgery: Surgery = {
  id: "s",
  code: "CX-1",
  procedure: "Procedimento fictício",
  scheduledAt: "2026-03-01T08:00:00",
  surgeonId: "a",
  surgeonName: "Médico A",
  surgeonIds: ["a", "b"],
  anesthetistId: "c",
  anesthetistName: "Anestesista C",
  circulatingNurseName: "Enfermagem",
  room: "Sala 1",
  patientName: "Paciente fictício",
  patientBirthDate: "1980-01-01",
  performed: true,
  items: [],
};
const occurrence = (id: string, date: string, required = false): OriginalOccurrence => ({
  id,
  surgeryId: "s",
  surgeryCode: "CX-1",
  surgeryType: "Procedimento fictício",
  surgeonId: "a",
  surgeonName: "Médico A",
  nurseName: "Enfermagem",
  room: "Sala 1",
  itemName: id === "1" ? "Material" : "Medicamento",
  category: id === "1" ? "material" : "medicamento",
  originalQuantity: 5,
  requiresVerificationObservation: required,
  occurredAt: date,
});
const occurrences = [
  occurrence("1", "2026-03-01T08:00:00", true),
  occurrence("2", "2026-03-31T23:59:59"),
];
function fresh(pending = true, performed = true) {
  return createInMemoryRepository(
    {
      surgeries: [{ ...surgery, performed }],
      occurrences: pending ? occurrences : [],
      resolutions: [],
      verifications: [],
    },
    { now: () => "2026-10-23T12:00:00" },
  );
}
function state(repo: ReturnType<typeof fresh>, id: string, role: ClinicalRole = "cirurgiao") {
  const s = repo.getSnapshot();
  return surgeonState(s.surgeries[0]!, s.occurrences, s.resolutions, s.verifications, role, id);
}
function resolve(
  repo: ReturnType<typeof fresh>,
  id: string,
  quantity: number,
  justification = "Conferido",
) {
  return repo.addResolution({
    occurrenceId: id,
    quantity,
    justification,
    professional: "Farmácia fictícia",
  });
}

describe("Verificações da Farmácia", () => {
  it.each([0, -1, 6, 1.5, NaN, Infinity])("rejeita quantidade inválida %s", (quantity) => {
    expect(() => resolve(fresh(), "1", quantity)).toThrow();
  });
  it("exige observação apenas no item configurado", () => {
    const repo = fresh();
    expect(() => resolve(repo, "1", 1, "  ")).toThrow(/observação/);
    expect(() => resolve(repo, "2", 1, "")).not.toThrow();
  });
  it("mantém registros independentes e libera somente após zerar todas as divergências", () => {
    const repo = fresh();
    const originals = repo.getSnapshot().occurrences;
    const first = resolve(repo, "1", 3);
    expect(divergenceBalance(occurrences[0]!, repo.getSnapshot().resolutions)).toMatchObject({
      pending: 2,
      status: "parcial",
    });
    resolve(repo, "1", 2);
    expect(state(repo, "a")).toBe("pending");
    expect(() => resolve(repo, "1", 1)).toThrow();
    resolve(repo, "2", 5, "");
    expect(state(repo, "a")).toBe("awaiting_verification");
    expect(repo.getSnapshot().resolutions).toHaveLength(3);
    expect(repo.getSnapshot().resolutions[0]).toEqual(first);
    expect(new Set(repo.getSnapshot().resolutions.map((r) => r.id)).size).toBe(3);
    expect(first).toMatchObject({
      professional: "Farmácia fictícia",
      createdAt: "2026-10-23T12:00:00",
      occurrenceId: "1",
      quantity: 3,
    });
    expect(repo.getSnapshot().occurrences).toBe(originals);
  });
});

describe("Conferência individual", () => {
  it("permits anesthetist confirmation only when performed without pending divergences", () => {
    const performedWithoutPending = fresh(false);
    const performedWithPending = fresh(true);
    const notPerformed = fresh(false, false);

    expect(state(performedWithoutPending, "c", "anestesista")).toBe("awaiting_verification");
    expect(
      verificationEligibility(state(performedWithoutPending, "c", "anestesista")).canVerify,
    ).toBe(true);
    expect(state(performedWithPending, "c", "anestesista")).toBe("pending");
    expect(verificationEligibility(state(performedWithPending, "c", "anestesista")).canVerify).toBe(
      false,
    );
    expect(state(notPerformed, "c", "anestesista")).toBe("not_performed");
    expect(verificationEligibility(state(notPerformed, "c", "anestesista")).canVerify).toBe(false);

    performedWithoutPending.verifySurgery("s", "anestesista", "c");
    expect(state(performedWithoutPending, "c", "anestesista")).toBe("verified");
    expect(
      verificationEligibility(state(performedWithoutPending, "c", "anestesista")),
    ).toMatchObject({
      canCopy: false,
      canVerify: false,
    });
  });

  it.each([
    ["a", "cirurgiao"],
    ["b", "cirurgiao"],
    ["c", "anestesista"],
  ] as const)("%s confirma independentemente", (id, role) => {
    const repo = fresh(false);
    const before = computeDashboard(repo.getSnapshot().occurrences, {});
    repo.verifySurgery("s", role, id);
    expect(state(repo, id, role)).toBe("verified");
    expect(verificationEligibility(state(repo, id, role))).toMatchObject({
      canCopy: false,
      canVerify: false,
    });
    expect(() => repo.verifySurgery("s", role, id)).toThrow();
    for (const [other, otherRole] of [
      ["a", "cirurgiao"],
      ["b", "cirurgiao"],
      ["c", "anestesista"],
    ] as const) {
      if (other === id) continue;
      expect(state(repo, other, otherRole)).toBe("awaiting_verification");
      expect(verificationEligibility(state(repo, other, otherRole)).canCopy).toBe(true);
      expect(() => repo.verifySurgery("s", otherRole, other)).not.toThrow();
    }
    expect(computeDashboard(repo.getSnapshot().occurrences, {})).toEqual(before);
  });
  it("bloqueia pendências, cirurgia não realizada e usuário não vinculado", () => {
    expect(() => fresh().verifySurgery("s", "cirurgiao", "a")).toThrow();
    expect(() => fresh(false, false).verifySurgery("s", "cirurgiao", "a")).toThrow();
    expect(() => fresh(false).verifySurgery("s", "cirurgiao", "outro")).toThrow();
    expect(() => fresh(false).verifySurgery("s", "anestesista", "a")).toThrow();
    expect(state(fresh(false, false), "a")).toBe("not_performed");
  });
  it("verificações e conferências não alteram as dez séries históricas", () => {
    const repo = fresh();
    const before = computeDashboard(repo.getSnapshot().occurrences, {});
    resolve(repo, "1", 3);
    expect(computeDashboard(repo.getSnapshot().occurrences, {})).toEqual(before);
    resolve(repo, "1", 2);
    resolve(repo, "2", 5);
    for (const [id, role] of [
      ["a", "cirurgiao"],
      ["c", "anestesista"],
    ] as const) {
      repo.verifySurgery("s", role, id);
      expect(computeDashboard(repo.getSnapshot().occurrences, {})).toEqual(before);
    }
  });
});

describe("Dashboard com valores conhecidos", () => {
  it("calcula KPIs e G01 a G10 com semanas parciais e seis semanas", () => {
    const r = computeDashboard(occurrences, {}, "2026-03");
    expect(r.kpis).toEqual({ totalOccurrences: 2, materialPercent: 50, medicationPercent: 50 });
    expect(r.g01).toEqual([{ label: "Mar/26", value: 2 }]);
    expect(r.g02).toEqual([
      { label: "Material", value: 1 },
      { label: "Medicamento", value: 1 },
    ]);
    for (const key of ["g03", "g04", "g05", "g06"] as const) expect(r[key]).toHaveLength(1);
    expect(r.g03[0]).toEqual({ label: "Procedimento fictício", value: 2 });
    expect(r.g04[0]).toEqual({ label: "Médico A", value: 2 });
    expect(r.g05[0]).toEqual({ label: "Enfermagem", value: 2 });
    expect(r.g06[0]).toEqual({ label: "Sala 1", value: 2 });
    expect(r.g07.filter((p) => p.value)).toEqual([
      { label: "Ter", value: 1 },
      { label: "Dom", value: 1 },
    ]);
    expect(r.g08.filter((p) => p.value)).toEqual([
      { label: "08h", value: 1 },
      { label: "23h", value: 1 },
    ]);
    expect(r.g09.filter((p) => p.value)).toEqual([{ label: "Mar", value: 2 }]);
    expect(r.g10.points.map((p) => p.value)).toEqual([1, 0, 0, 0, 0, 1]);
    expect(
      computeDashboard(occurrences, {}, "2026-04").g10.points.every((p) => p.value === 0),
    ).toBe(true);
  });
  it("inclui limites de datas e elimina duplicatas pelo ID", () => {
    expect(
      computeDashboard([...occurrences, occurrences[0]!], { from: "2026-03-01", to: "2026-03-31" })
        .kpis.totalOccurrences,
    ).toBe(2);
    expect(
      computeDashboard(occurrences, { from: "2026-03-31", to: "2026-03-31" }).kpis.totalOccurrences,
    ).toBe(1);
  });
  it.each([{ from: "2027-01-01" }, { from: "2026-04-01", to: "2026-03-01" }])(
    "zera períodos vazios ou invertidos",
    (filters) => {
      const r = computeDashboard(occurrences, filters);
      expect(r.kpis).toEqual({ totalOccurrences: 0, materialPercent: 0, medicationPercent: 0 });
      expect(r.g01).toEqual([]);
      for (const key of ["g02", "g03", "g04", "g05", "g06", "g07", "g08", "g09"] as const)
        expect(r[key].every((p) => p.value === 0)).toBe(true);
    },
  );
});
