import type {
  ConsolidatedScanItem,
  MedicalPieceVerification,
  NewNursingScanObservation,
  NursingScanObservation,
  SaepForm,
  ScanItemObservation,
  ScanningEvent,
  SignOutForm,
  TasySubmission,
  TasySyncAttempt,
  TasySyncStatus,
  Surgery,
} from "@/domain/models/types";
import { validateSaep as validateSaepFields } from "@/domain/rules/saepValidation";
import { validateNursingObservationText } from "@/domain/rules/scanning";
import {
  validateMedicalPieceVerification,
  validateSignOut,
  validateSpecimenList,
} from "@/domain/rules/signOutValidation";
import type {
  ClinicalWorkflowRepository,
  ClinicalWorkflowSnapshot,
} from "@/domain/repositories/ConciliationRepository";

const STORAGE_KEY = "conciliacao:clinical-workflow:v1";
const MAX_SIMULATED_REFRESH_EVENTS = 3;
type Persisted = ClinicalWorkflowSnapshot;

const initialSnapshot = (surgeries: readonly Surgery[]): Persisted => ({
  saepForms: [],
  signOutForms: [],
  medicalPieceVerifications: [],
  tasySubmissions: [],
  scanObservations: [],
  scanningEvents: surgeries.flatMap((surgery) =>
    surgery.items.flatMap((item, index) => {
      const nursingEvent: ScanningEvent = {
        id: `seed:${surgery.id}:nursing:${item.id}`,
        surgeryId: surgery.id,
        itemId: item.id,
        codigo: item.id,
        nome: item.name,
        categoria: item.category,
        quantidade: item.quantity,
        unidadeMedida: item.unit,
        origem: "enfermagem",
        timestamp: surgery.scheduledAt,
      };
      const anesthesiaEvent: ScanningEvent | null =
        index % 2 === 0
          ? {
              ...nursingEvent,
              id: `seed:${surgery.id}:anesthesia:${item.id}`,
              origem: "anestesia",
              quantidade: 1,
            }
          : null;
      return anesthesiaEvent ? [nursingEvent, anesthesiaEvent] : [nursingEvent];
    }),
  ),
});

function appendAudit<
  T extends {
    createdBy: string;
    createdAt: string;
    updatedBy: string;
    updatedAt: string;
    version: number;
  },
>(value: T, actorId: string, now: string, previous?: T): T {
  return {
    ...value,
    createdBy: previous?.createdBy ?? actorId,
    createdAt: previous?.createdAt ?? now,
    updatedBy: actorId,
    updatedAt: now,
    version: (previous?.version ?? 0) + 1,
  };
}

const validTime = (value: string) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const validDate = (value: string) => {
  if (value === "") return true;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return false;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return (
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() === Number(month) - 1 &&
    date.getUTCDate() === Number(day)
  );
};

function validateSaep(form: SaepForm, finalizing = false) {
  if (
    form.checkInCc.alergiaDescricao !== undefined &&
    form.checkInCc.alergiaDescricao.length > 200
  ) {
    throw new Error("Allergy description exceeds 200 characters.");
  }
  if (finalizing && form.checkInCc.alergia && !form.checkInCc.alergiaDescricao?.trim()) {
    throw new Error("Allergy description is required when allergy is reported.");
  }
  if (
    form.perioperative.outroTipoAnestesia !== undefined &&
    form.perioperative.outroTipoAnestesia.length > 120
  ) {
    throw new Error("Other anesthesia description exceeds 120 characters.");
  }
  if (
    finalizing &&
    form.perioperative.tipoAnestesia.includes("outra") &&
    !form.perioperative.outroTipoAnestesia?.trim()
  ) {
    throw new Error("Other anesthesia description is required.");
  }
  const times = [
    form.checkInCc.horarioChegada,
    form.patientDestination.saidaSala,
    form.perioperative.chegadaSala,
    form.perioperative.inicioAnestesia,
    form.perioperative.inicioCirurgia,
    form.perioperative.terminoCirurgia,
    form.perioperative.terminoAnestesia,
  ];
  if (times.some((value) => !validTime(value)) || !validDate(form.identification.data)) {
    throw new Error("SAEP date or time has an invalid format.");
  }
  if (
    [
      form.surgicalSpecimens.quantidadeAnatomopatologico,
      form.surgicalSpecimens.quantidadeCongelacao,
      form.surgicalSpecimens.quantidadeCultura,
    ].some((quantity) => quantity !== undefined && (!Number.isInteger(quantity) || quantity < 0))
  ) {
    throw new Error("Specimen quantities must be non-negative integers.");
  }
}

function assertValid(errors: Record<string, string>, label: string) {
  if (Object.keys(errors).length) throw new Error(`${label}: ${Object.values(errors).join(" ")}`);
}

export function createClinicalWorkflowRepository(
  surgeries: readonly Surgery[],
  options: { persist?: boolean; now?: () => string } = {},
): ClinicalWorkflowRepository & { restore(): void } {
  const now = options.now ?? (() => new Date().toISOString());
  let snapshot = initialSnapshot(surgeries);
  let observationSequence = 0;
  const listeners = new Set<() => void>();

  const publish = () => {
    if (options.persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        /* keep mock usable in memory */
      }
    }
    listeners.forEach((listener) => listener());
  };
  const surgeryExists = (surgeryId: string) => {
    if (!surgeries.some((surgery) => surgery.id === surgeryId))
      throw new Error("Surgery not found.");
  };
  const surgeryForm = (surgeryId: string) =>
    snapshot.signOutForms.find((form) => form.surgeryId === surgeryId);
  const appendObservation = (observation: NursingScanObservation) => {
    if (
      observation.authorRole !== "enfermagem_circulante" &&
      observation.authorRole !== "chefia_enfermagem" &&
      observation.authorRole !== "chefia"
    ) {
      throw new Error("This role cannot add nursing scan observations.");
    }
    surgeryExists(observation.surgeryId);
    if (
      !snapshot.scanningEvents.some(
        (event) =>
          event.surgeryId === observation.surgeryId &&
          event.itemId === observation.itemId &&
          event.origem === "enfermagem",
      )
    )
      throw new Error("Nursing scan item not found.");
    const validationError = validateNursingObservationText(observation.text);
    if (validationError) throw new Error(validationError);
    if (snapshot.scanObservations.some((entry) => entry.id === observation.id))
      throw new Error("Observation IDs are append-only and unique.");
    snapshot = { ...snapshot, scanObservations: [...snapshot.scanObservations, observation] };
    publish();
    return observation;
  };

  return {
    getWorkflowSnapshot: () => snapshot,
    subscribeWorkflow(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSaepForm(surgeryId) {
      return snapshot.saepForms.find((form) => form.surgeryId === surgeryId);
    },
    getSignOutForm(surgeryId) {
      return surgeryForm(surgeryId);
    },
    getMedicalPieceVerification(surgeryId) {
      return snapshot.medicalPieceVerifications.find((record) => record.surgeryId === surgeryId);
    },
    getTasySubmission(surgeryId) {
      return snapshot.tasySubmissions.find((record) => record.surgeryId === surgeryId);
    },
    restore() {
      if (!options.persist || typeof window === "undefined") return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Persisted;
        for (const form of parsed.saepForms) {
          surgeryExists(form.surgeryId);
          validateSaep(form, form.status === "finalizado");
        }
        for (const form of parsed.signOutForms) {
          surgeryExists(form.surgeryId);
          assertValid(
            validateSpecimenList(form.specimens, form.status === "finalizado"),
            "Invalid specimens",
          );
          if (form.status === "finalizado")
            assertValid(validateSignOut(form, true), "Invalid Sign Out form");
        }
        for (const record of parsed.medicalPieceVerifications) {
          surgeryExists(record.surgeryId);
          assertValid(
            validateMedicalPieceVerification(record),
            "Invalid medical piece verification",
          );
        }
        const tasySubmissions = [...(parsed.tasySubmissions ?? [])];
        const currentSubmissionSurgeryIds = new Set(
          tasySubmissions.map((submission) => submission.surgeryId),
        );
        for (const legacyForm of parsed.signOutForms as (SignOutForm & {
          tasyStatus?: TasySyncStatus;
          tasyAttempts?: import("@/domain/models/types").TasySyncAttempt[];
        })[]) {
          if (
            !legacyForm.tasyAttempts?.length ||
            currentSubmissionSurgeryIds.has(legacyForm.surgeryId)
          )
            continue;
          const lastAttempt = legacyForm.tasyAttempts[legacyForm.tasyAttempts.length - 1]!;
          tasySubmissions.push({
            surgeryId: legacyForm.surgeryId,
            status: legacyForm.tasyStatus ?? lastAttempt.status,
            message: lastAttempt.message,
            ...(lastAttempt.protocol ? { protocol: lastAttempt.protocol } : {}),
            tasySubmissionHistory: legacyForm.tasyAttempts,
            createdBy: legacyForm.createdBy,
            createdAt: legacyForm.createdAt,
            updatedBy: lastAttempt.updatedBy,
            updatedAt: lastAttempt.updatedAt,
            version: legacyForm.version,
          });
        }
        if (
          new Set(tasySubmissions.map((submission) => submission.surgeryId)).size !==
          tasySubmissions.length
        )
          throw new Error("Duplicate Tasy submission for surgery.");
        for (const submission of tasySubmissions) {
          surgeryExists(submission.surgeryId);
          if (!Array.isArray(submission.tasySubmissionHistory))
            throw new Error("Invalid Tasy history.");
          if (
            submission.tasySubmissionHistory.some(
              (entry) => !entry.message || !entry.attemptedAt || !entry.updatedBy,
            )
          )
            throw new Error("Invalid Tasy transition record.");
        }
        const eventIds = parsed.scanningEvents.map((event) => event.id);
        const observationIds = parsed.scanObservations.map((entry) => entry.id);
        if (new Set(eventIds).size !== eventIds.length) throw new Error("Duplicate scan event ID.");
        if (new Set(observationIds).size !== observationIds.length)
          throw new Error("Duplicate observation ID.");
        if (
          parsed.scanningEvents.some(
            (event) => !surgeries.some((surgery) => surgery.id === event.surgeryId),
          )
        )
          throw new Error("Unknown surgery scan event.");
        const scanObservations = parsed.scanObservations.map((entry) => {
          const legacy = entry as ScanItemObservation & {
            texto?: string;
            autorNome?: string;
            autorRole?: NursingScanObservation["authorRole"];
          };
          const observation: NursingScanObservation = {
            id: legacy.id,
            surgeryId: legacy.surgeryId,
            itemId: legacy.itemId,
            text: legacy.text ?? legacy.texto ?? "",
            authorName: legacy.authorName ?? legacy.autorNome ?? "Enfermagem",
            authorRole: legacy.authorRole ?? legacy.autorRole ?? "enfermagem_circulante",
            createdAt: legacy.createdAt,
          };
          if (validateNursingObservationText(observation.text))
            throw new Error("Invalid observation.");
          return observation;
        });
        if (
          scanObservations.some(
            (entry) =>
              !parsed.scanningEvents.some(
                (event) =>
                  event.surgeryId === entry.surgeryId &&
                  event.itemId === entry.itemId &&
                  event.origem === "enfermagem",
              ),
          )
        )
          throw new Error("Observation references an unknown nursing scan.");
        snapshot = {
          ...initialSnapshot(surgeries),
          ...parsed,
          tasySubmissions,
          scanObservations,
          signOutForms: parsed.signOutForms.map((form) => {
            const normalized = { ...form } as SignOutForm & Record<string, unknown>;
            delete normalized["rectificationHistory"];
            delete normalized["revisions"];
            delete normalized["medicalPieceVerificationId"];
            delete normalized["tasyStatus"];
            delete normalized["tasyAttempts"];
            return {
              ...normalized,
              ...(form.status === "finalizado" && !form.finalizadoPor
                ? { finalizadoPor: form.updatedBy }
                : {}),
              ...(form.status === "finalizado" && !form.finalizadoEm
                ? { finalizadoEm: form.updatedAt }
                : {}),
            };
          }),
        };
        publish();
      } catch {
        try {
          window.localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* unavailable storage */
        }
      }
    },
    saveSaepDraft(form, actorId) {
      surgeryExists(form.surgeryId);
      validateSaep(form);
      const previous = snapshot.saepForms.find((entry) => entry.surgeryId === form.surgeryId);
      if (previous?.status === "finalizado") throw new Error("Finalized SAEP forms are immutable.");
      const draft = { ...form };
      delete draft.finalizadoPor;
      delete draft.finalizadoEm;
      const next = appendAudit({ ...draft, status: "rascunho" as const }, actorId, now(), previous);
      snapshot = {
        ...snapshot,
        saepForms: [
          ...snapshot.saepForms.filter((entry) => entry.surgeryId !== form.surgeryId),
          next,
        ],
      };
      publish();
      return next;
    },
    finalizeSaep(surgeryId, actorId) {
      surgeryExists(surgeryId);
      const previous = snapshot.saepForms.find((entry) => entry.surgeryId === surgeryId);
      if (!previous) throw new Error("Save a draft before finalizing.");
      if (previous.status === "finalizado") throw new Error("Finalized SAEP forms are immutable.");
      const errors = validateSaepFields(previous, true);
      if (Object.keys(errors).length)
        throw new Error(`SAEP validation failed: ${Object.values(errors).join(" ")}`);
      const next = appendAudit(
        { ...previous, status: "finalizado" as const, finalizadoPor: actorId, finalizadoEm: now() },
        actorId,
        now(),
        previous,
      );
      snapshot = {
        ...snapshot,
        saepForms: snapshot.saepForms.map((entry) =>
          entry.surgeryId === surgeryId ? next : entry,
        ),
      };
      publish();
      return next;
    },
    saveSignOutDraft(form, actorId) {
      surgeryExists(form.surgeryId);
      assertValid(validateSpecimenList(form.specimens), "Invalid specimens");
      const previous = surgeryForm(form.surgeryId);
      if (previous?.status === "finalizado")
        throw new Error("Finalized Sign Out forms are immutable.");
      const draft = { ...form };
      delete draft.finalizadoPor;
      delete draft.finalizadoEm;
      const next = {
        ...appendAudit(
          {
            ...draft,
            status: "rascunho" as const,
          },
          actorId,
          now(),
          previous,
        ),
        version: previous?.version ?? form.version ?? 0,
      };
      snapshot = {
        ...snapshot,
        signOutForms: [
          ...snapshot.signOutForms.filter((entry) => entry.surgeryId !== form.surgeryId),
          next,
        ],
      };
      publish();
      return next;
    },
    finalizeSignOut(surgeryId, actorId, actorLabel = actorId) {
      const previous = surgeryForm(surgeryId);
      if (!previous) throw new Error("Save a draft before finalizing.");
      if (previous.status === "finalizado")
        throw new Error("Finalized Sign Out forms are immutable.");
      const medical = snapshot.medicalPieceVerifications.find(
        (record) => record.surgeryId === surgeryId,
      );
      assertValid(validateSignOut(previous, true, medical), "Sign Out validation failed");
      const timestamp = now();
      const next = {
        ...appendAudit(
          {
            ...previous,
            status: "finalizado" as const,
            finalizadoPor: actorLabel,
            finalizadoEm: timestamp,
          },
          actorId,
          timestamp,
          previous,
        ),
        version: 1,
      };
      snapshot = {
        ...snapshot,
        signOutForms: snapshot.signOutForms.map((entry) =>
          entry.surgeryId === surgeryId ? next : entry,
        ),
      };
      publish();
      return next;
    },
    saveMedicalPieceVerification(record) {
      surgeryExists(record.surgeryId);
      assertValid(
        validateMedicalPieceVerification(record),
        "Medical verification validation failed",
      );
      const previous = snapshot.medicalPieceVerifications.find(
        (entry) => entry.surgeryId === record.surgeryId,
      );
      const timestamp = now();
      const saved = appendAudit(
        { ...record, registradoEm: timestamp },
        record.createdBy || record.registradoPor,
        timestamp,
        previous,
      );
      snapshot = {
        ...snapshot,
        medicalPieceVerifications: [
          ...snapshot.medicalPieceVerifications.filter(
            (entry) => entry.surgeryId !== record.surgeryId,
          ),
          saved,
        ],
      };
      publish();
      return saved;
    },
    recordTasyTransition(surgeryId, status, actorId, actorName, message, requestedProtocol) {
      surgeryExists(surgeryId);
      const previous = snapshot.tasySubmissions.find((record) => record.surgeryId === surgeryId);
      const previousStatus = previous?.status ?? "nao_enviado";
      if (status === "pendente" && previousStatus === "pendente")
        throw new Error("A Tasy submission is already pending.");
      if (status === "enviado" && previousStatus !== "pendente")
        throw new Error("Only a pending submission can be marked as sent.");
      if (status === "confirmado" && previousStatus !== "enviado")
        throw new Error("Only a sent submission can be confirmed.");
      if (status === "falha" && previousStatus !== "pendente" && previousStatus !== "enviado")
        throw new Error("A submission failure requires a pending or sent attempt.");
      const timestamp = now();
      const protocol =
        status === "confirmado"
          ? (requestedProtocol ??
            `TASY-${timestamp.slice(0, 4)}-${String(Math.floor(100000 + Math.random() * 900000))}`)
          : undefined;
      const attempt: TasySyncAttempt = appendAudit(
        {
          id: `TASY-STATE-${surgeryId}-${(previous?.tasySubmissionHistory.length ?? 0) + 1}`,
          surgeryId,
          status,
          attemptedAt: timestamp,
          actorName,
          message,
          ...(protocol ? { protocol } : {}),
          createdBy: actorId,
          createdAt: timestamp,
          updatedBy: actorId,
          updatedAt: timestamp,
          version: 0,
        },
        actorId,
        timestamp,
      );
      const submission: TasySubmission = {
        ...appendAudit(
          {
            surgeryId,
            status,
            message,
            tasySubmissionHistory: [...(previous?.tasySubmissionHistory ?? []), attempt],
            createdBy: previous?.createdBy ?? actorId,
            createdAt: previous?.createdAt ?? timestamp,
            updatedBy: actorId,
            updatedAt: timestamp,
            version: previous?.version ?? 0,
          },
          actorId,
          timestamp,
          previous,
        ),
        ...(protocol ? { protocol } : {}),
      };
      snapshot = {
        ...snapshot,
        tasySubmissions: [
          ...snapshot.tasySubmissions.filter((record) => record.surgeryId !== surgeryId),
          submission,
        ],
      };
      publish();
      return submission;
    },
    getScans(surgeryId, origin) {
      return snapshot.scanningEvents.filter(
        (event) => event.surgeryId === surgeryId && event.origem === origin,
      );
    },
    getConsolidatedScans(surgeryId, origin) {
      const grouped = new Map<string, ConsolidatedScanItem>();
      const seenEventIds = new Set<string>();
      for (const event of snapshot.scanningEvents) {
        if (
          event.surgeryId !== surgeryId ||
          event.origem !== origin ||
          seenEventIds.has(event.id)
        ) {
          continue;
        }
        seenEventIds.add(event.id);
        const key =
          origin === "anestesia" ? `${event.itemId}\u0000${event.unidadeMedida}` : event.itemId;
        const current = grouped.get(key);
        if (current) {
          current.quantidade += event.quantidade;
          current.eventIds.push(event.id);
        } else
          grouped.set(key, {
            surgeryId,
            itemId: event.itemId,
            codigo: event.codigo,
            nome: event.nome,
            categoria: event.categoria,
            quantidade: event.quantidade,
            unidadeMedida: event.unidadeMedida,
            origem: event.origem,
            eventIds: [event.id],
            observations: [],
          });
      }
      return [...grouped.values()].map((item) => ({
        ...item,
        observations:
          origin === "enfermagem"
            ? snapshot.scanObservations
                .filter(
                  (observation) =>
                    observation.surgeryId === surgeryId && observation.itemId === item.itemId,
                )
                .sort((first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt))
            : [],
      }));
    },
    addNursingItemObservation(input: NewNursingScanObservation) {
      let id = "";
      do {
        observationSequence += 1;
        id = `NOBS-${input.surgeryId}-${observationSequence}`;
      } while (snapshot.scanObservations.some((entry) => entry.id === id));
      const observation: NursingScanObservation = {
        ...input,
        id,
        createdAt: now(),
      };
      return appendObservation(observation);
    },
    addScanObservation(observation) {
      return appendObservation(observation);
    },
    simulateScanRefresh(surgeryId, origin, fail = false) {
      surgeryExists(surgeryId);
      if (fail) throw new Error("Simulated scan synchronization failure.");
      const surgery = surgeries.find((entry) => entry.id === surgeryId)!;
      const existingEvents = snapshot.scanningEvents.filter(
        (event) =>
          event.surgeryId === surgeryId &&
          event.origem === origin &&
          event.id.startsWith(`sim:${surgeryId}:`),
      );
      if (existingEvents.length >= MAX_SIMULATED_REFRESH_EVENTS) return [];
      const existingIds = new Set(snapshot.scanningEvents.map((event) => event.id));
      const slot = Array.from(
        { length: MAX_SIMULATED_REFRESH_EVENTS },
        (_, index) => index + 1,
      ).find((candidate) => !existingIds.has(`sim:${surgeryId}:${origin}:${candidate}`));
      if (slot === undefined) return [];
      const item = surgery.items[(slot - 1) % surgery.items.length];
      if (!item) return [];
      const event: ScanningEvent = {
        id: `sim:${surgeryId}:${origin}:${slot}`,
        surgeryId,
        itemId: item.id,
        codigo: item.id,
        nome: item.name,
        categoria: item.category,
        quantidade: 1,
        unidadeMedida: item.unit,
        origem: origin,
        timestamp: now(),
      };
      if (snapshot.scanningEvents.some((entry) => entry.id === event.id)) return [];
      snapshot = { ...snapshot, scanningEvents: [...snapshot.scanningEvents, event] };
      publish();
      return [event];
    },
    startScanRefresh(surgeryId, origin, intervalMs, shouldFail, onError) {
      if (!Number.isFinite(intervalMs) || intervalMs <= 0)
        throw new Error("Refresh interval must be positive.");
      const timer = setInterval(() => {
        try {
          this.simulateScanRefresh(surgeryId, origin, shouldFail?.() ?? false);
        } catch (error) {
          onError?.(error instanceof Error ? error : new Error("Unknown synchronization failure."));
        }
      }, intervalMs);
      return () => clearInterval(timer);
    },
  };
}
