import type { ItemCategory } from "./shared";
import type { ClinicalRole } from "./user";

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
