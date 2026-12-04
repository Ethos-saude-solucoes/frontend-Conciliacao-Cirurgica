/** Internal key "cirurgiao" is kept for compatibility; it is shown as "Profissional médico". */
export type Role =
  | "farmacia"
  | "chefia"
  | "chefia_enfermagem"
  | "enfermagem_circulante"
  | "medico"
  | "cirurgiao"
  | "anestesista";

/** Roles that review surgeries they are linked to (Minhas cirurgias / Conferência). */

export type ClinicalRole = "medico" | "cirurgiao" | "anestesista";

export const CLINICAL_ROLES: readonly ClinicalRole[] = ["medico", "cirurgiao", "anestesista"];

export type LinkedSurgeryRole = ClinicalRole | "enfermagem_circulante" | "chefia_enfermagem";

export function isClinicalRole(role: Role): role is ClinicalRole {
  return role === "medico" || role === "cirurgiao" || role === "anestesista";
}

export function isLinkedSurgeryRole(role: Role): role is LinkedSurgeryRole {
  return isClinicalRole(role) || role === "enfermagem_circulante" || role === "chefia_enfermagem";
}

export const ROLE_LABEL: Record<Role, string> = {
  farmacia: "Farmácia",
  chefia: "Chefia de Enfermagem",
  chefia_enfermagem: "Chefia de Enfermagem",
  enfermagem_circulante: "Enfermagem Circulante",
  medico: "Profissional Médico",
  cirurgiao: "Profissional Médico",
  anestesista: "Anestesista",
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  //esses ids são usados para linkar o usuário às suas cirurgias
  surgeonId?: string;
  anesthetistId?: string;
  circulatingNurseId?: string;
}
