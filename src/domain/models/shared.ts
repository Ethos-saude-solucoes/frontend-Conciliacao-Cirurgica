export type ItemCategory = "material" | "medicamento";

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  material: "Material",
  medicamento: "Medicamento",
};

export type FormStatus = "nao_iniciado" | "rascunho" | "finalizado";

export type TasySyncStatus = "nao_enviado" | "pendente" | "enviado" | "confirmado" | "falha";

export interface AuditMetadata {
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  version: number;
}
