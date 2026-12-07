import type {
  ItemCategory,
  OriginalOccurrence,
  Resolution,
  Surgery,
  UsedItem,
  Verification,
} from "@/domain/models/types";
import type { ConciliationSnapshot } from "@/domain/repositories/ConciliationRepository";

/** All data below is fictitious and generated deterministically. */
export const REFERENCE_DATE = "2026-10-20T12:00:00";

export const SURGEONS = [
  { id: "cir-01", name: "Dr. Rafael Moreira" },
  { id: "cir-02", name: "Dra. Helena Duarte" },
];
export const ANESTHETISTS = [
  { id: "ane-01", name: "Dra. Beatriz Sampaio" },
  { id: "ane-02", name: "Dr. Eduardo Kato" },
];
export const NURSES = [
  "Enf. Mariana Costa",
  "Enf. Lucas Prado",
];
const CIRCULATING_NURSE_IDS = new Map(
  NURSES.map((name, index) => [name, `circ-${String(index + 1).padStart(2, "0")}`]),
);
export const ROOMS = ["Sala 01", "Sala 02", "Sala 03", "Sala 04", "Sala 05", "Sala 06"];
export const PROCEDURES = [
  "Mastectomia",
  "Colectomia",
  "Tireoidectomia",
  "Gastrectomia",
  "Histerectomia",
  "Prostatectomia",
  "Nefrectomia",
  "Laparotomia exploradora",
];
const PATIENT_FIRST = [
  "Maria",
  "João",
  "Ana",
  "José",
  "Francisca",
  "Antônio",
  "Lúcia",
  "Carlos",
  "Helena",
  "Paulo",
  "Rita",
  "Marcos",
];
const PATIENT_LAST = [
  "Silva",
  "Santos",
  "Oliveira",
  "Souza",
  "Pereira",
  "Lima",
  "Ferreira",
  "Costa",
  "Almeida",
  "Gomes",
];
const PROFESSIONALS = [
  "Ana Ribeiro (Farmácia)",
  "Carla Mendes (Chefia de Enfermagem)",
  "Tiago Alves (Farmácia)",
];

/** requiresVerificationObservation flags are fictitious, only for testing; real list pending with the hospital team. */
const CATALOG: { name: string; category: ItemCategory; unit: string; obs?: true }[] = [
  { name: "Fio de sutura Vicryl 3-0", category: "material", unit: "un" },
  { name: "Compressa cirúrgica", category: "material", unit: "un" },
  { name: "Luva estéril nº 7,5", category: "material", unit: "par" },
  { name: "Grampeador linear", category: "material", unit: "un", obs: true },
  { name: "Dreno de sucção", category: "material", unit: "un" },
  { name: "Bisturi descartável nº 23", category: "material", unit: "un" },
  { name: "Cateter venoso periférico", category: "material", unit: "un", obs: true },
  { name: "Seringa 20 mL", category: "material", unit: "un" },
  { name: "Cefazolina 1 g", category: "medicamento", unit: "amp" },
  { name: "Dipirona 1 g", category: "medicamento", unit: "amp" },
  { name: "Ondansetrona 4 mg", category: "medicamento", unit: "amp" },
  { name: "Heparina 5.000 UI", category: "medicamento", unit: "amp", obs: true },
  { name: "Fentanil 50 mcg/mL", category: "medicamento", unit: "amp", obs: true },
  { name: "Propofol 1%", category: "medicamento", unit: "fr", obs: true },
  { name: "Ropivacaína 0,75%", category: "medicamento", unit: "amp" },
  { name: "Dexametasona 4 mg", category: "medicamento", unit: "amp" },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const localIso = (d: Date, h: number, min: number) =>
  `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(h)}:${pad(min)}:00`;

function addHours(iso: string, hours: number) {
  const d = new Date(`${iso}Z`);
  d.setUTCHours(d.getUTCHours() + hours);
  return d.toISOString().slice(0, 19);
}

function deepFreeze<T>(arr: T[]): readonly T[] {
  arr.forEach((o) => Object.freeze(o));
  return Object.freeze(arr);
}

export function buildSeed(): ConciliationSnapshot {
  const rand = mulberry32(20260520);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!;
  const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  const surgeries: Surgery[] = [];
  const occurrences: OriginalOccurrence[] = [];
  const resolutions: Resolution[] = [];
  const verifications: Verification[] = [];

  const start = Date.UTC(2026, 0, 5);
  const end = Date.UTC(2026, 10, 20);
  let seq = 0;
  for (let t = start; t <= end; t += 86_400_000) {
    const day = new Date(t);
    const perDay = day.getUTCDay() === 0 ? (rand() < 0.15 ? 1 : 0) : rand() < 0.42 ? int(1, 2) : 0;
    for (let k = 0; k < perDay; k++) {
      seq += 1;
      const randomizedSurgeon = SURGEONS[(seq + int(0, 3)) % SURGEONS.length]!;
      const surgeon = seq <= 2 ? SURGEONS[0]! : randomizedSurgeon;
      const hour = rand() < 0.1 ? int(0, 23) : int(7, 19);
      const scheduledAt = localIso(day, hour, pick([0, 15, 30, 45]));
      const itemCount = int(4, 7);
      const chosen = [...CATALOG].sort(() => rand() - 0.5).slice(0, itemCount);
      const items: UsedItem[] = chosen.map((c, i) => ({
        id: `IT-${seq}-${i + 1}`,
        name: c.name,
        category: c.category,
        unit: c.unit,
        quantity: int(1, 6),
        requiresVerificationObservation: c.obs === true,
      }));
      // Derived from seq (not rand) so the rest of the seed stays identical.
      const anesthetist =
        seq <= 2 ? ANESTHETISTS[0]! : ANESTHETISTS[(seq * 5) % ANESTHETISTS.length]!;
      const surgery: Surgery = {
        id: `cx-${String(seq).padStart(4, "0")}`,
        code: `CC-2026-${String(seq).padStart(4, "0")}`,
        procedure: pick(PROCEDURES),
        scheduledAt,
        surgeonId: surgeon.id,
        surgeonName: surgeon.name,
        surgeonIds: [
          surgeon.id,
          SURGEONS[(SURGEONS.findIndex((s) => s.id === surgeon.id) + 1) % SURGEONS.length]!.id,
        ],
        anesthetistId: anesthetist.id,
        anesthetistName: anesthetist.name,
        ...(() => {
          // Keep the seeded rand() call for sequence compatibility, while guaranteeing
          // one demo surgery for each of the five circulating nurse accounts.
          const randomizedNurseName = pick(NURSES);
          const nurseName = seq <= NURSES.length ? NURSES[seq - 1]! : randomizedNurseName;
          const circulatingNurseId = CIRCULATING_NURSE_IDS.get(nurseName);
          const additionalNurseId = circulatingNurseId === "circ-01" ? "circ-02" : "circ-01";
          return {
            circulatingNurseName: nurseName,
            ...(circulatingNurseId
              ? {
                  circulatingNurseId,
                  ...(seq % 7 === 0 ? { nurseIds: [additionalNurseId] } : {}),
                }
              : {}),
          };
        })(),
        room: pick(ROOMS),
        // Derived from seq (not rand) so the rest of the seed stays identical.
        patientName: `${PATIENT_FIRST[(seq * 7) % PATIENT_FIRST.length]} ${PATIENT_LAST[(seq * 3) % PATIENT_LAST.length]} ${PATIENT_LAST[(seq * 11 + 4) % PATIENT_LAST.length]}`,
        patientBirthDate: `${1945 + ((seq * 13) % 55)}-${String(1 + ((seq * 5) % 12)).padStart(2, "0")}-${String(1 + ((seq * 17) % 28)).padStart(2, "0")}`,
        performed: scheduledAt < REFERENCE_DATE,
        items,
      };
      surgeries.push(surgery);
      if (!surgery.performed) continue;

      let pendingAfterSeed = 0;
      if (rand() < 0.58) {
        const divItems = [...items].sort(() => rand() - 0.5).slice(0, int(1, 3));
        for (const it of divItems) {
          const occ: OriginalOccurrence = {
            id: `OC-${String(occurrences.length + 1).padStart(4, "0")}`,
            surgeryId: surgery.id,
            surgeryCode: surgery.code,
            surgeryType: surgery.procedure,
            surgeonId: surgery.surgeonId,
            surgeonName: surgery.surgeonName,
            nurseName: surgery.circulatingNurseName,
            room: surgery.room,
            itemName: it.name,
            category: it.category,
            originalQuantity: int(1, Math.min(4, it.quantity)),
            requiresVerificationObservation: it.requiresVerificationObservation,
            occurredAt: surgery.scheduledAt,
          };
          occurrences.push(occ);
          const r = rand();
          const addRes = (quantity: number, afterHours: number) =>
            resolutions.push({
              id: `RS-${String(resolutions.length + 1).padStart(4, "0")}`,
              occurrenceId: occ.id,
              quantity,
              justification: pick([
                "Item devolvido à farmácia após conferência.",
                "Lançamento corrigido no prontuário.",
                "Consumo confirmado pela equipe de sala.",
                "Divergência de registro identificada e ajustada.",
              ]),
              professional: pick(PROFESSIONALS),
              createdAt: addHours(surgery.scheduledAt, afterHours),
            });
          if (r < 0.55) {
            if (occ.originalQuantity > 1 && rand() < 0.5) {
              const first = int(1, occ.originalQuantity - 1);
              addRes(first, 6);
              addRes(occ.originalQuantity - first, 30);
            } else addRes(occ.originalQuantity, 8);
          } else if (r < 0.8 && occ.originalQuantity > 1) {
            addRes(int(1, occ.originalQuantity - 1), 10);
            pendingAfterSeed += 1;
          } else pendingAfterSeed += 1;
        }
      }
      if (pendingAfterSeed === 0 && rand() < 0.55) {
        verifications.push({
          surgeryId: surgery.id,
          role: "cirurgiao",
          professionalId: surgery.surgeonId,
          verifiedAt: addHours(surgery.scheduledAt, 36),
        });
      }
      if (pendingAfterSeed === 0 && seq % 3 !== 0) {
        verifications.push({
          surgeryId: surgery.id,
          role: "anestesista",
          professionalId: anesthetist.id,
          verifiedAt: addHours(surgery.scheduledAt, 40),
        });
      }
    }
  }

  return {
    surgeries: deepFreeze(surgeries),
    occurrences: deepFreeze(occurrences),
    resolutions,
    verifications,
  };
}
