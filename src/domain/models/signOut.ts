import type { AuditMetadata, FormStatus, TasySyncStatus } from "./shared";

export interface SignOutExitSection {
  procedimentoRealizado: string;
  especialidade: string;
  contagemCompressas: boolean | null;
  contagemGazes: boolean | null;
  fornecidas: string;
  conferencia: string;
  contagemInstrumentos: boolean | null;
  instrumentosFornecidos: string;
  instrumentosConferencia: string;
  curativosDispositivos: boolean | null;
  breveDescricao: string;
  reservaHemocomponente: boolean | null;
}

export interface AnatomicalSpecimen {
  id: string;
  nome: string;
  liquido: string;
  congelacao: boolean | null;
}

export interface MedicalPieceVerification extends AuditMetadata {
  id: string;
  surgeryId: string;
  observacao: string;
  equipeMedicaConferiu: boolean;
  confirmacaoTexto: string;
  crm: string;
  registradoPor: string;
  registradoEm: string;
}

export interface TasySyncAttempt extends AuditMetadata {
  id: string;
  surgeryId: string;
  status: Exclude<TasySyncStatus, "nao_enviado">;
  attemptedAt: string;
  message: string;
  actorName?: string;
  protocol?: string;
}

export interface TasySubmission extends AuditMetadata {
  surgeryId: string;
  status: TasySyncStatus;
  protocol?: string;
  message: string;
  tasySubmissionHistory: TasySyncAttempt[];
}

export interface SignOutForm extends AuditMetadata {
  id: string;
  surgeryId: string;
  status: FormStatus;
  finalizadoPor?: string;
  finalizadoEm?: string;
  section1: SignOutExitSection;
  specimens: AnatomicalSpecimen[];
}
