import type { AuditMetadata, FormStatus } from "./shared";

export type SaepCheckInItem =
  | "identificacao_paciente"
  | "jejum"
  | "banho_pre_operatorio"
  | "retirada_proteses_adornos"
  | "tcle_assinado";

export type SaepAnesthesiaType = "geral" | "sedacao" | "raquidiana" | "peridural" | "outra";

export type SaepSpecimenType = "anatomopatologico" | "congelacao" | "cultura";

export type SaepPatientDestination = "repai" | "uti" | "uci" | "alta_hospitalar" | "obito";

export interface SaepIdentificationSection {
  etiquetaPaciente: string;
  data: string;
}

export interface SaepCheckInSection {
  itensVerificados: SaepCheckInItem[];
  cirurgiaProposta: string;
  alergia: boolean;
  alergiaDescricao?: string;
  horarioChegada: string;
}

export interface SaepPerioperativeSection {
  chegadaSala: string;
  inicioAnestesia: string;
  inicioCirurgia: string;
  terminoCirurgia: string;
  terminoAnestesia: string;
  anestesista: string;
  tipoAnestesia: SaepAnesthesiaType[];
  outroTipoAnestesia?: string;
  cirurgiaRealizada: string;
  numeroSala: string;
  cirurgiao: string;
  residente: string;
  circulante: string;
  enfermeiro: string;
}

export interface SaepSurgicalSpecimensSection {
  especimesEnviados: SaepSpecimenType[];
  quantidadeAnatomopatologico?: number;
  quantidadeCongelacao?: number;
  quantidadeCultura?: number;
}

export interface SaepPatientDestinationSection {
  destino: SaepPatientDestination | "";
  saidaSala: string;
}

export interface SaepNursingNoteSection {
  anestesia: string;
  avp: string;
  curativos: string;
  dispositivos: string;
}

export interface SaepForm extends AuditMetadata {
  id: string;
  surgeryId: string;
  status: FormStatus;
  finalizadoPor?: string;
  finalizadoEm?: string;
  identification: SaepIdentificationSection;
  checkInCc: SaepCheckInSection;
  perioperative: SaepPerioperativeSection;
  surgicalSpecimens: SaepSurgicalSpecimensSection;
  patientDestination: SaepPatientDestinationSection;
  nursingNote: SaepNursingNoteSection;
}
