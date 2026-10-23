import { describe, expect, it } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createInMemoryRepository } from "@/infrastructure/repositories/inMemoryRepository";
import { computeDashboard, weekOfMonth, weeksInMonth, type DashboardFilters } from "./analytics";
import { divergenceBalance, validateResolutionQuantity } from "./divergence";
import { operationalIndicator, surgeonState, verificationEligibility } from "./surgery";

const fresh = () => createInMemoryRepository(buildSeed(), { now: () => "2026-10-20T13:00:00" });

const filterSets: DashboardFilters[] = [
  {},
  { from: "2026-01-01", to: "2026-01-31" },
  { from: "2026-03-01", to: "2026-08-31" },
];

function snapshotDashboards(repo: ReturnType<typeof fresh>) {
  const occ = repo.getSnapshot().occurrences;
  return filterSets.map((f) => computeDashboard(occ, f, "2026-06"));
}

describe("Dashboard invariance", () => {
  it("partial resolution does not change KPIs or the ten series", () => {
    const repo = fresh();
    const before = snapshotDashboards(repo);
    const s = repo.getSnapshot();
    const occ = s.occurrences.find((o) => divergenceBalance(o, s.resolutions).pending > 1)!;
    repo.addResolution({
      occurrenceId: occ.id,
      quantity: 1,
      justification: "teste",
      professional: "x",
    });
    expect(snapshotDashboards(repo)).toEqual(before);
  });

  it("complete resolution does not change the dashboard", () => {
    const repo = fresh();
    const before = snapshotDashboards(repo);
    const s = repo.getSnapshot();
    const occ = s.occurrences.find((o) => divergenceBalance(o, s.resolutions).pending > 0)!;
    const { pending } = divergenceBalance(occ, s.resolutions);
    repo.addResolution({
      occurrenceId: occ.id,
      quantity: pending,
      justification: "teste",
      professional: "x",
    });
    expect(divergenceBalance(occ, repo.getSnapshot().resolutions).pending).toBe(0);
    expect(snapshotDashboards(repo)).toEqual(before);
  });

  it("surgeon verification does not change the dashboard", () => {
    const repo = fresh();
    const before = snapshotDashboards(repo);
    const s = repo.getSnapshot();
    const target = s.surgeries.find(
      (x) =>
        surgeonState(x, s.occurrences, s.resolutions, s.verifications, "cirurgiao", x.surgeonId) ===
        "awaiting_verification",
    )!;
    repo.verifySurgery(target.id, "cirurgiao", target.surgeonId);
    expect(snapshotDashboards(repo)).toEqual(before);
  });
});

describe("Resolution rules", () => {
  it("rejects zero, negative and above-pending quantities", () => {
    expect(validateResolutionQuantity(0, 3)).not.toBeNull();
    expect(validateResolutionQuantity(-1, 3)).not.toBeNull();
    expect(validateResolutionQuantity(4, 3)).not.toBeNull();
    expect(validateResolutionQuantity(3, 3)).toBeNull();
  });

  it("partial resolution keeps the surgery red", () => {
    const repo = fresh();
    const s = repo.getSnapshot();
    const occ = s.occurrences.find((o) => divergenceBalance(o, s.resolutions).pending > 1)!;
    const surgery = s.surgeries.find((x) => x.id === occ.surgeryId)!;
    repo.addResolution({
      occurrenceId: occ.id,
      quantity: 1,
      justification: "parcial",
      professional: "x",
    });
    const after = repo.getSnapshot();
    expect(operationalIndicator(surgery, after.occurrences, after.resolutions)).toBe("pending");
  });

  it("repository refuses resolutions above the pending balance", () => {
    const repo = fresh();
    const s = repo.getSnapshot();
    const occ = s.occurrences.find((o) => divergenceBalance(o, s.resolutions).pending > 0)!;
    const { pending } = divergenceBalance(occ, s.resolutions);
    expect(() =>
      repo.addResolution({
        occurrenceId: occ.id,
        quantity: pending + 1,
        justification: "x",
        professional: "x",
      }),
    ).toThrow();
  });
});

describe("Surgeon verification rules", () => {
  it("only awaiting-verification surgeries allow copy and verify", () => {
    expect(verificationEligibility("not_performed").canVerify).toBe(false);
    expect(verificationEligibility("pending").canVerify).toBe(false);
    expect(verificationEligibility("verified").canCopy).toBe(false);
    expect(verificationEligibility("awaiting_verification")).toMatchObject({
      canCopy: true,
      canVerify: true,
    });
  });

  it("cannot verify twice", () => {
    const repo = fresh();
    const s = repo.getSnapshot();
    const t = s.surgeries.find(
      (x) =>
        surgeonState(x, s.occurrences, s.resolutions, s.verifications, "cirurgiao", x.surgeonId) ===
        "awaiting_verification",
    )!;
    repo.verifySurgery(t.id, "cirurgiao", t.surgeonId);
    expect(() => repo.verifySurgery(t.id, "cirurgiao", t.surgeonId)).toThrow();
  });
});

describe("Calendar series", () => {
  it("G09 always has 12 months", () => {
    expect(
      computeDashboard(buildSeed().occurrences, { from: "2026-02-01", to: "2026-02-28" }).g09,
    ).toHaveLength(12);
  });

  it("weeks run Monday to Sunday including partial weeks", () => {
    // June 2026 starts on Monday → 5 weeks; March 2026 starts Sunday → 6 weeks
    expect(weeksInMonth(2026, 6)).toBe(5);
    expect(weeksInMonth(2026, 3)).toBe(6);
    expect(weekOfMonth(2026, 3, 1)).toBe(1);
    expect(weekOfMonth(2026, 3, 2)).toBe(2);
  });

  it("G10 counts only dates in the selected month", () => {
    const occ = buildSeed().occurrences;
    const r = computeDashboard(occ, {}, "2026-06");
    const inJune = occ.filter((o) => o.occurredAt.startsWith("2026-06")).length;
    expect(r.g10.points.reduce((s, p) => s + p.value, 0)).toBe(inJune);
  });
});
