import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "../mocks/seed";
import { divergenceBalance } from "@/domain/rules/divergence";
import { createInMemoryRepository } from "./inMemoryRepository";

const key = "conciliacao:operacional:v2";
beforeEach(() => localStorage.clear());
describe("Persistência demonstrativa", () => {
  it("restaura o histórico sem duplicar registros ao restaurar novamente", () => {
    const seed = buildSeed();
    const repo = createInMemoryRepository(seed, { persist: true });
    const occurrence = seed.occurrences.find(
      (o) => divergenceBalance(o, seed.resolutions).pending > 0,
    )!;
    const record = repo.addResolution({
      occurrenceId: occurrence.id,
      quantity: 1,
      justification: "Conferido",
      professional: "Farmácia",
    });
    const restored = createInMemoryRepository(seed, { persist: true });
    restored.restore();
    restored.restore();
    expect(restored.getSnapshot().resolutions).toEqual([...seed.resolutions, record]);
    expect(restored.getSnapshot().occurrences).toBe(seed.occurrences);
  });
  it.each(["{", "null", '{"resolutions":[],"verifications":[{"role":"farmacia"}]}'])(
    "ignora dados inválidos: %s",
    (raw) => {
      const seed = buildSeed();
      localStorage.setItem(key, raw);
      const repo = createInMemoryRepository(seed, { persist: true });
      expect(() => repo.restore()).not.toThrow();
      expect(repo.getSnapshot()).toBe(seed);
    },
  );
  it("mantém operação em memória se o navegador não permitir gravar", () => {
    const seed = buildSeed();
    const repo = createInMemoryRepository(seed, { persist: true });
    const occurrence = seed.occurrences.find(
      (o) => divergenceBalance(o, seed.resolutions).pending > 0,
    )!;
    const storage = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota excedida");
    });
    try {
      expect(() =>
        repo.addResolution({
          occurrenceId: occurrence.id,
          quantity: 1,
          justification: "Conferido",
          professional: "Farmácia",
        }),
      ).not.toThrow();
      expect(repo.getSnapshot().resolutions).toHaveLength(seed.resolutions.length + 1);
    } finally {
      storage.mockRestore();
    }
  });
});
