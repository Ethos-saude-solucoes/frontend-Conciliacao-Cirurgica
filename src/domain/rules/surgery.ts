import type {
  ClinicalRole,
  OriginalOccurrence,
  Resolution,
  Surgery,
  User,
  Verification,
} from "../models/types";
import { CATEGORY_LABEL, isClinicalRole } from "../models/types";
import { divergenceBalance } from "./divergence";

/** Indicator used by Farmácia / Chefia listings. */
export type OperationalIndicator = "neutral" | "pending" | "clear";

export const OPERATIONAL_LABEL: Record<OperationalIndicator, string> = {
  neutral: "Não realizada",
  pending: "Divergências pendentes",
  clear: "Sem pendências",
};

/** State shown to the surgeon. */
export type SurgeonState = "not_performed" | "pending" | "awaiting_verification" | "verified";

export const SURGEON_STATE_LABEL: Record<SurgeonState, string> = {
  not_performed: "Não realizada",
  pending: "Com divergências pendentes",
  awaiting_verification: "Sem pendências — aguardando conferência",
  verified: "Verificada",
};

export function occurrencesOf(surgeryId: string, occurrences: readonly OriginalOccurrence[]) {
  return occurrences.filter((o) => o.surgeryId === surgeryId);
}

export function pendingDivergenceCount(
  surgeryId: string,
  occurrences: readonly OriginalOccurrence[],
  resolutions: readonly Resolution[],
): number {
  return occurrencesOf(surgeryId, occurrences).filter(
    (o) => divergenceBalance(o, resolutions).pending > 0,
  ).length;
}

export function operationalIndicator(
  surgery: Surgery,
  occurrences: readonly OriginalOccurrence[],
  resolutions: readonly Resolution[],
): OperationalIndicator {
  if (!surgery.performed) return "neutral";
  return pendingDivergenceCount(surgery.id, occurrences, resolutions) > 0 ? "pending" : "clear";
}

/** Professional id of the user for the given clinical role (surgeonId / anesthetistId). */
export function professionalIdOf(user: User | null | undefined): string | undefined {
  if (!user) return undefined;
  if (user.role === "cirurgiao" || user.role === "medico") return user.surgeonId;
  if (user.role === "anestesista") return user.anesthetistId;
  return undefined;
}

/** Whether the surgery is linked to this professional in the given role. */
export function isLinkedTo(
  surgery: Surgery,
  role: ClinicalRole,
  professionalId: string | undefined,
) {
  if (!professionalId) return false;
  return role === "cirurgiao" || role === "medico"
    ? surgery.surgeonId === professionalId ||
        (surgery.surgeonIds?.includes(professionalId) ?? false)
    : surgery.anesthetistId === professionalId ||
        (surgery.anesthetistIds?.includes(professionalId) ?? false);
}

/** Returns whether the signed-in user may see this surgery in their linked-surgery view. */
export function isSurgeryLinkedToUser(surgery: Surgery, user: User): boolean {
  if (user.role === "farmacia" || user.role === "chefia") return true;
  if (user.role === "chefia_enfermagem") return !!user.id && surgery.headNurseId === user.id;
  if (isClinicalRole(user.role)) {
    const professionalId = professionalIdOf(user);
    return isLinkedTo(surgery, user.role, professionalId);
  }
  if (user.role !== "enfermagem_circulante") return false;

  const nurseId = user.circulatingNurseId;
  return (
    (nurseId !== undefined && surgery.circulatingNurseId === nurseId) ||
    (nurseId !== undefined && (surgery.circulatingNurseIds?.includes(nurseId) ?? false)) ||
    surgery.nurseName === user.name
  );
}

/** Individual conference: matching a role alone must never close another professional's work. */
export function isVerified(
  surgeryId: string,
  verifications: readonly Verification[],
  role: ClinicalRole,
  professionalId: string,
) {
  return verificationOf(surgeryId, verifications, role, professionalId) !== undefined;
}

export function verificationOf(
  surgeryId: string,
  verifications: readonly Verification[],
  role: ClinicalRole,
  professionalId: string,
) {
  return verifications.find(
    (v) => v.surgeryId === surgeryId && v.role === role && v.professionalId === professionalId,
  );
}

export function surgeonState(
  surgery: Surgery,
  occurrences: readonly OriginalOccurrence[],
  resolutions: readonly Resolution[],
  verifications: readonly Verification[],
  role: ClinicalRole,
  professionalId: string,
): SurgeonState {
  if (!surgery.performed) return "not_performed";
  if (pendingDivergenceCount(surgery.id, occurrences, resolutions) > 0) return "pending";
  return isVerified(surgery.id, verifications, role, professionalId)
    ? "verified"
    : "awaiting_verification";
}

export interface VerificationEligibility {
  canCopy: boolean;
  canVerify: boolean;
  reason: string | null;
}

export function verificationEligibility(state: SurgeonState): VerificationEligibility {
  switch (state) {
    case "not_performed":
      return {
        canCopy: false,
        canVerify: false,
        reason: "A cirurgia ainda não foi realizada; a conferência não está disponível.",
      };
    case "pending":
      return {
        canCopy: false,
        canVerify: false,
        reason:
          "Há divergências pendentes. A conferência será liberada após a verificação integral.",
      };
    case "verified":
      return {
        canCopy: false,
        canVerify: false,
        reason: "Esta cirurgia já foi verificada. A lista não pode ser copiada novamente.",
      };
    case "awaiting_verification":
      return { canCopy: true, canVerify: true, reason: null };
  }
}

export function formatItemList(surgery: Surgery): string {
  const lines = surgery.items.map(
    (i) => `${i.name} — ${i.quantity} ${i.unit} (${CATEGORY_LABEL[i.category]})`,
  );
  return [`${surgery.code} · ${surgery.procedure}`, ...lines].join("\n");
}

/** Single-line copy text for one used item, e.g. "Dipirona 1 g - 3 amp". */
export function formatItemLine(item: { name: string; quantity: number; unit: string }): string {
  return `${item.name} - ${item.quantity} ${item.unit}`;
}

/** Copy text for the selected items: list order preserved, one line per item. */
export function formatSelectedItems(
  items: readonly { id: string; name: string; quantity: number; unit: string }[],
  selectedIds: ReadonlySet<string>,
): string {
  return items
    .filter((i) => selectedIds.has(i.id))
    .map(formatItemLine)
    .join("\n");
}

/** Option A row tone for operational (Farmácia/Chefia) listings. */
export type RowTone = "red" | "green" | "amber" | "neutral";

export const OPERATIONAL_TONE: Record<OperationalIndicator, RowTone> = {
  neutral: "neutral",
  pending: "red",
  clear: "green",
};

export const SURGEON_TONE: Record<SurgeonState, RowTone> = {
  not_performed: "neutral",
  pending: "red",
  awaiting_verification: "amber",
  verified: "green",
};
