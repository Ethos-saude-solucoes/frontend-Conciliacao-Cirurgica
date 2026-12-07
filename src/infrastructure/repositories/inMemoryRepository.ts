import type { Resolution, Verification } from "@/domain/models/types";
import type {
  ConciliationRepository,
  ConciliationSnapshot,
  NewResolutionInput,
} from "@/domain/repositories/ConciliationRepository";
import {
  divergenceBalance,
  validateResolutionQuantity,
  validateVerificationObservation,
} from "@/domain/rules/divergence";
import { isLinkedTo, surgeonState, verificationEligibility } from "@/domain/rules/surgery";
import { z } from "zod";

const STORAGE_KEY = "conciliacao:operacional:v2";
const storedRecords = z.object({
  resolutions: z.array(
    z.object({
      id: z.string().min(1),
      occurrenceId: z.string().min(1),
      quantity: z.number().int().positive(),
      justification: z.string(),
      professional: z.string().min(1),
      createdAt: z.string().min(1),
    }),
  ),
  verifications: z.array(
    z.object({
      surgeryId: z.string().min(1),
      role: z.enum(["cirurgiao", "medico", "anestesista"]),
      professionalId: z.string().min(1),
      verifiedAt: z.string().min(1),
    }),
  ),
});

function nowLocalIso() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export interface InMemoryRepository extends ConciliationRepository {
  getServerSnapshot(): ConciliationSnapshot;
  /** Loads operational records saved in this browser (demo persistence). */
  restore(): void;
}

export function createInMemoryRepository(
  seed: ConciliationSnapshot,
  opts: { persist?: boolean; now?: () => string } = {},
): InMemoryRepository {
  const now = opts.now ?? nowLocalIso;
  let added: { resolutions: Resolution[]; verifications: Verification[] } = {
    resolutions: [],
    verifications: [],
  };
  let snapshot: ConciliationSnapshot = seed;
  const listeners = new Set<() => void>();

  const rebuild = () => {
    // occurrences & surgeries keep the same (frozen) references: never rewritten
    snapshot = {
      surgeries: seed.surgeries,
      occurrences: seed.occurrences,
      resolutions: [...seed.resolutions, ...added.resolutions],
      verifications: [...seed.verifications, ...added.verifications],
    };
    if (opts.persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(added));
      } catch {
        // Storage can be disabled/full. The demo remains usable in memory.
      }
    }
    listeners.forEach((l) => l());
  };

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => seed,
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    restore() {
      if (!opts.persist || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const restored = storedRecords.parse(JSON.parse(raw));
          // Replay against a disposable repository before accepting persisted state.
          // This also validates balances, observations, linkage and duplicate conferences.
          const validator = createInMemoryRepository(seed);
          const ids = new Set(seed.resolutions.map((r) => r.id));
          for (const record of restored.resolutions) {
            if (ids.has(record.id)) throw new Error("Registro de verificação duplicado.");
            ids.add(record.id);
            validator.addResolution(record);
          }
          for (const record of restored.verifications) {
            validator.verifySurgery(record.surgeryId, record.role, record.professionalId);
          }
          added = restored;
          rebuild();
        }
      } catch {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          // Unavailable storage does not prevent consultation of the mock seed.
        }
      }
    },
    addResolution(input: NewResolutionInput) {
      const occ = snapshot.occurrences.find((o) => o.id === input.occurrenceId);
      if (!occ) throw new Error("Divergência não encontrada.");
      const { pending } = divergenceBalance(occ, snapshot.resolutions);
      const err = validateResolutionQuantity(input.quantity, pending);
      if (err) throw new Error(err);
      const obsErr = validateVerificationObservation(
        input.justification,
        occ.requiresVerificationObservation,
      );
      if (obsErr) throw new Error(obsErr);
      const res: Resolution = {
        id: `RS-${String(snapshot.resolutions.length + 1).padStart(4, "0")}`,
        occurrenceId: occ.id,
        quantity: input.quantity,
        justification: input.justification.trim(),
        professional: input.professional,
        createdAt: now(),
      };
      added = { ...added, resolutions: [...added.resolutions, res] };
      rebuild();
      return res;
    },
    verifySurgery(surgeryId, role, professionalId) {
      const s = snapshot.surgeries.find((x) => x.id === surgeryId);
      if (!s) throw new Error("Cirurgia não encontrada.");
      if (!isLinkedTo(s, role, professionalId))
        throw new Error("Cirurgia não vinculada a este profissional.");
      const state = surgeonState(
        s,
        snapshot.occurrences,
        snapshot.resolutions,
        snapshot.verifications,
        role,
        professionalId,
      );
      const elig = verificationEligibility(state);
      if (!elig.canVerify) throw new Error(elig.reason ?? "Conferência indisponível.");
      const v: Verification = { surgeryId, role, professionalId, verifiedAt: now() };
      added = { ...added, verifications: [...added.verifications, v] };
      rebuild();
      return v;
    },
  };
}
