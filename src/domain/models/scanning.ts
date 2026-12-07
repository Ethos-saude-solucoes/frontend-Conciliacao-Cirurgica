import type { ItemCategory } from "./shared";
import type { Role } from "./user";

export type ScanOrigin = "enfermagem" | "anestesia";

export interface ScanningEvent {
  id: string;
  surgeryId: string;
  itemId: string;
  codigo: string;
  nome: string;
  categoria: ItemCategory;
  quantidade: number;
  unidadeMedida: string;
  origem: ScanOrigin;
  timestamp: string;
}

export interface NursingScanObservation {
  id: string;
  surgeryId: string;
  itemId: string;
  text: string;
  authorName: string;
  authorRole: Role;
  createdAt: string;
}

/** Compatibility name retained for existing workflow snapshot consumers. */
export type ScanItemObservation = NursingScanObservation;

export type NewNursingScanObservation = Pick<
  NursingScanObservation,
  "surgeryId" | "itemId" | "text" | "authorName" | "authorRole"
>;

export interface ConsolidatedScanItem {
  surgeryId: string;
  itemId: string;
  codigo: string;
  nome: string;
  categoria: ItemCategory;
  quantidade: number;
  unidadeMedida: string;
  origem: ScanOrigin;
  eventIds: string[];
  observations: ScanItemObservation[];
}
