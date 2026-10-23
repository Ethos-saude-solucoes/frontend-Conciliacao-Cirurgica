import type {
  ClinicalRole,
  OriginalOccurrence,
  Resolution,
  Surgery,
  Verification,
} from "../models/types";

export interface ConciliationSnapshot {
  surgeries: readonly Surgery[];
  occurrences: readonly OriginalOccurrence[];
  resolutions: readonly Resolution[];
  verifications: readonly Verification[];
}

export interface NewResolutionInput {
  occurrenceId: string;
  quantity: number;
  justification: string;
  professional: string;
}

/** Contract to be implemented later by an HTTP adapter (Spring Boot API). */
export interface ConciliationRepository {
  getSnapshot(): ConciliationSnapshot;
  subscribe(listener: () => void): () => void;
  addResolution(input: NewResolutionInput): Resolution;
  verifySurgery(surgeryId: string, role: ClinicalRole, professionalId: string): Verification;
}
