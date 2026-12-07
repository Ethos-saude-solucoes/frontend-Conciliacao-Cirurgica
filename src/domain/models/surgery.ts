import type { ItemCategory } from "./shared";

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
  surgeonIds?: readonly string[];
  anesthetistIds?: readonly string[];
  anesthetistId: string;
  anesthetistName: string;
  circulatingNurseId?: string; // a qual usuária aquela cirurgia pertence em minhas cirurgias
  circulatingNurseName: string;
  nurseIds?: readonly string[]; //permite vincular circulantes adicionais para que todas as envolvidas enxerguem aquela cirurgia no seu perfil.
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
