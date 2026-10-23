import type { OriginalOccurrence, Resolution } from "../models/types";

export type DivergenceStatus = "pendente" | "parcial" | "resolvida";

export const DIVERGENCE_STATUS_LABEL: Record<DivergenceStatus, string> = {
  pendente: "Pendente",
  parcial: "Parcialmente verificada",
  resolvida: "Verificada",
};

export interface DivergenceBalance {
  original: number;
  resolved: number;
  pending: number;
  status: DivergenceStatus;
}

export function resolutionsFor(occurrenceId: string, resolutions: readonly Resolution[]) {
  return resolutions
    .filter((r) => r.occurrenceId === occurrenceId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function divergenceBalance(
  occurrence: OriginalOccurrence,
  resolutions: readonly Resolution[],
): DivergenceBalance {
  const resolved = resolutionsFor(occurrence.id, resolutions).reduce((s, r) => s + r.quantity, 0);
  const pending = Math.max(0, occurrence.originalQuantity - resolved);
  const status: DivergenceStatus =
    pending === 0 ? "resolvida" : resolved > 0 ? "parcial" : "pendente";
  return { original: occurrence.originalQuantity, resolved, pending, status };
}

/** Returns an error message, or null when the quantity is valid. */
export function validateResolutionQuantity(quantity: number, pending: number): string | null {
  if (!Number.isFinite(quantity) || !Number.isInteger(quantity))
    return "Informe um número inteiro.";
  if (quantity <= 0) return "A quantidade deve ser maior que zero.";
  if (quantity > pending) return `A quantidade não pode ultrapassar o saldo pendente (${pending}).`;
  return null;
}

export const OBSERVATION_REQUIRED_MESSAGE = "A observação é obrigatória para este item.";

/** Returns an error message, or null when the observation is acceptable for the item. */
export function validateVerificationObservation(note: string, required: boolean): string | null {
  return required && !note.trim() ? OBSERVATION_REQUIRED_MESSAGE : null;
}
