import { useSyncExternalStore } from "react";
import { buildSeed } from "../mocks/seed";
import { createInMemoryRepository } from "./inMemoryRepository";
import { createClinicalWorkflowRepository } from "./clinicalWorkflowRepository";

/** Single app-wide repository. Swap for an HTTP adapter when the API exists. */
export const repository = createInMemoryRepository(buildSeed(), { persist: true });
export const clinicalWorkflowRepository = createClinicalWorkflowRepository(
  repository.getSnapshot().surgeries,
  { persist: true },
);

export function useConciliation() {
  return useSyncExternalStore(
    repository.subscribe,
    repository.getSnapshot,
    repository.getServerSnapshot,
  );
}
