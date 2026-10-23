/** Internal key "cirurgiao" is kept for compatibility; it is shown as "Profissional médico". */
export type Role = "farmacia" | "chefia" | "cirurgiao" | "anestesista";

/** Roles that review surgeries they are linked to (Minhas cirurgias / Conferência). */
export type ClinicalRole = "cirurgiao" | "anestesista";

export const CLINICAL_ROLES: readonly ClinicalRole[] = ["cirurgiao", "anestesista"];

export function isClinicalRole(role: Role): role is ClinicalRole {
  return role === "cirurgiao" || role === "anestesista";
}

export const ROLE_LABEL: Record<Role, string> = {
  farmacia: "Farmácia",
  chefia: "Chefia de Enfermagem",
  cirurgiao: "Profissional médico",
  anestesista: "Anestesista",
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Canonical professional identity; each demo account represents one professional. */
  surgeonId?: string;
  /** Present only for role "anestesista": links the user to surgeries. */
  anesthetistId?: string;
}

export type ItemCategory = "material" | "medicamento";

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  material: "Material",
  medicamento: "Medicamento",
};

export interface UsedItem {
  id: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  unit: string;
  /** When true, the Farmácia/Chefia verification must include an observation. */
  requiresVerificationObservation: boolean;
}

export interface Surgery {
  id: string;
  code: string;
  procedure: string;
  /** Local date-time without timezone, e.g. 2026-03-14T08:30:00 */
  scheduledAt: string;
  surgeonId: string;
  surgeonName: string;
  /** Additional linked professionals; primary fields remain compatible with hospital data. */
  surgeonIds?: readonly string[];
  anesthetistIds?: readonly string[];
  anesthetistId: string;
  anesthetistName: string;
  nurseName: string;
  room: string;
  patientName: string;
  /** ISO date, e.g. 1968-04-12 */
  patientBirthDate: string;
  performed: boolean;
  items: UsedItem[];
}

/**
 * Immutable snapshot of a divergence as originally identified.
 * Never changes after creation; the analytical dashboard reads only this.
 */
export interface OriginalOccurrence {
  readonly id: string;
  readonly surgeryId: string;
  readonly surgeryCode: string;
  readonly surgeryType: string;
  readonly surgeonId: string;
  readonly surgeonName: string;
  readonly nurseName: string;
  readonly room: string;
  readonly itemName: string;
  readonly category: ItemCategory;
  readonly originalQuantity: number;
  /** Copied from the item when the occurrence was identified. */
  readonly requiresVerificationObservation: boolean;
  /** Provisionally the original surgery date-time. */
  readonly occurredAt: string;
}

/**
 * Operational record of a Farmácia/Chefia "verificação" (internally still called Resolution),
 * stored separately from occurrences.
 */
export interface Resolution {
  id: string;
  occurrenceId: string;
  quantity: number;
  justification: string;
  professional: string;
  createdAt: string;
}

/** Clinical conference ("conferência") by one professional, recorded per surgery, professional and role. */
export interface Verification {
  surgeryId: string;
  role: ClinicalRole;
  /** surgeonId or anesthetistId of the professional who confirmed. */
  professionalId: string;
  verifiedAt: string;
}
