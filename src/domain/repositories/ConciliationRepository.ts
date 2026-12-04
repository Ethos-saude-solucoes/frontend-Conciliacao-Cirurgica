import type {
  ClinicalRole,
  ConsolidatedScanItem,
  SaepForm,
  SignOutForm,
  MedicalPieceVerification,
  ScanningEvent,
  ScanItemObservation,
  NewNursingScanObservation,
  NursingScanObservation,
  TasySyncStatus,
  TasySubmission,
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

export interface ClinicalWorkflowSnapshot {
  saepForms: readonly SaepForm[];
  signOutForms: readonly SignOutForm[];
  medicalPieceVerifications: readonly MedicalPieceVerification[];
  tasySubmissions: readonly TasySubmission[];
  scanningEvents: readonly ScanningEvent[];
  scanObservations: readonly NursingScanObservation[];
}

export interface ClinicalWorkflowRepository {
  getWorkflowSnapshot(): ClinicalWorkflowSnapshot;
  subscribeWorkflow(listener: () => void): () => void;
  getSaepForm(surgeryId: string): SaepForm | undefined;
  getSignOutForm(surgeryId: string): SignOutForm | undefined;
  getMedicalPieceVerification(surgeryId: string): MedicalPieceVerification | undefined;
  getTasySubmission(surgeryId: string): TasySubmission | undefined;
  saveSaepDraft(form: SaepForm, actorId: string): SaepForm;
  finalizeSaep(surgeryId: string, actorId: string): SaepForm;
  saveSignOutDraft(form: SignOutForm, actorId: string): SignOutForm;
  finalizeSignOut(surgeryId: string, actorId: string, actorLabel?: string): SignOutForm;
  saveMedicalPieceVerification(record: MedicalPieceVerification): MedicalPieceVerification;
  recordTasyTransition(
    surgeryId: string,
    status: Exclude<TasySyncStatus, "nao_enviado">,
    actorId: string,
    actorName: string,
    message: string,
    protocol?: string,
  ): TasySubmission;
  getScans(surgeryId: string, origin: ScanningEvent["origem"]): ScanningEvent[];
  getConsolidatedScans(surgeryId: string, origin: ScanningEvent["origem"]): ConsolidatedScanItem[];
  addScanObservation(observation: ScanItemObservation): ScanItemObservation;
  addNursingItemObservation(input: NewNursingScanObservation): NursingScanObservation;
  simulateScanRefresh(
    surgeryId: string,
    origin: ScanningEvent["origem"],
    fail?: boolean,
  ): ScanningEvent[];
  startScanRefresh(
    surgeryId: string,
    origin: ScanningEvent["origem"],
    intervalMs: number,
    shouldFail?: () => boolean,
    onError?: (error: Error) => void,
  ): () => void;
}
