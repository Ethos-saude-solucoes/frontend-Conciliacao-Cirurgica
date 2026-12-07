import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SaepForm, ScanningEvent, SignOutForm, Surgery } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "./clinicalWorkflowRepository";

const surgery: Surgery = {
  id: "surgery-test",
  code: "TEST-1",
  procedure: "Test",
  scheduledAt: "2026-01-01T08:00:00",
  surgeonId: "doctor-1",
  surgeonName: "Doctor",
  anesthetistId: "anesthetist-1",
  anesthetistName: "Anesthetist",
  circulatingNurseName: "Nurse",
  room: "1",
  patientName: "Patient",
  patientBirthDate: "1980-01-01",
  performed: true,
  items: [
    {
      id: "item-1",
      name: "Gauze",
      category: "material",
      quantity: 2,
      unit: "un",
      requiresVerificationObservation: false,
    },
  ],
};
const metadata = {
  createdBy: "user-1",
  createdAt: "2026-01-01T00:00:00",
  updatedBy: "user-1",
  updatedAt: "2026-01-01T00:00:00",
  version: 0,
};
const saep: SaepForm = {
  ...metadata,
  id: "saep-1",
  surgeryId: surgery.id,
  status: "nao_iniciado",
  identification: { etiquetaPaciente: "Patient", data: "01/01/2026" },
  checkInCc: { itensVerificados: [], cirurgiaProposta: "", alergia: false, horarioChegada: "" },
  perioperative: {
    chegadaSala: "",
    inicioAnestesia: "",
    inicioCirurgia: "",
    terminoCirurgia: "",
    terminoAnestesia: "",
    anestesista: "",
    tipoAnestesia: [],
    cirurgiaRealizada: "",
    numeroSala: "",
    cirurgiao: "",
    residente: "",
    circulante: "",
    enfermeiro: "",
  },
  surgicalSpecimens: { especimesEnviados: [] },
  patientDestination: { destino: "", saidaSala: "" },
  nursingNote: { anestesia: "", avp: "", curativos: "", dispositivos: "" },
};
const completeSaep: SaepForm = {
  ...saep,
  checkInCc: { ...saep.checkInCc, cirurgiaProposta: "Test", horarioChegada: "07:00" },
  perioperative: {
    ...saep.perioperative,
    chegadaSala: "07:10",
    inicioAnestesia: "07:20",
    inicioCirurgia: "07:30",
    terminoCirurgia: "08:00",
    terminoAnestesia: "08:10",
    anestesista: "Anesthetist",
    cirurgiaRealizada: "Test",
    numeroSala: "1",
    cirurgiao: "Doctor",
    circulante: "Nurse",
    enfermeiro: "Nurse",
  },
  patientDestination: { destino: "uti", saidaSala: "08:30" },
};
const signOut: SignOutForm = {
  ...metadata,
  id: "signout-1",
  surgeryId: surgery.id,
  status: "nao_iniciado",
  section1: {
    procedimentoRealizado: "",
    especialidade: "",
    contagemCompressas: false,
    contagemGazes: false,
    fornecidas: "",
    conferencia: "",
    contagemInstrumentos: false,
    instrumentosFornecidos: "",
    instrumentosConferencia: "",
    curativosDispositivos: false,
    breveDescricao: "",
    reservaHemocomponente: false,
  },
  specimens: [],
};
const completeSignOut: SignOutForm = {
  ...signOut,
  section1: {
    ...signOut.section1,
    procedimentoRealizado: "Colecistectomia",
    especialidade: "Cirurgia Geral",
  },
};

beforeEach(() => localStorage.clear());

describe("Clinical workflow mock repository", () => {
  it("persists drafts and restores them without touching original occurrences", () => {
    const seed = buildSeed();
    const repo = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
      now: () => "2026-01-02T00:00:00",
    });
    const saved = repo.saveSaepDraft(saep, "user-2");
    repo.saveSignOutDraft(signOut, "user-2");
    const restored = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
    });
    restored.restore();
    expect(restored.getWorkflowSnapshot().saepForms[0]).toEqual(saved);
    expect(restored.getWorkflowSnapshot().signOutForms[0]?.surgeryId).toBe(surgery.id);
    expect(seed.occurrences).toEqual(buildSeed().occurrences);
  });

  it("restores a draft, finalizes it with audit metadata, and leaves dashboard occurrences untouched", () => {
    const seed = buildSeed();
    const occurrencesBefore = structuredClone(seed.occurrences);
    const first = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
      now: () => "2026-01-02T00:00:00.000Z",
    });
    first.saveSaepDraft(completeSaep, "user-1");
    const reloaded = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
      now: () => "2026-01-03T00:00:00.000Z",
    });
    reloaded.restore();
    expect(reloaded.getSaepForm(surgery.id)?.status).toBe("rascunho");
    const finalized = reloaded.finalizeSaep(surgery.id, "user-1");
    expect(finalized.status).toBe("finalizado");
    expect(finalized.finalizadoPor).toBe("user-1");
    expect(finalized.finalizadoEm).toBe("2026-01-03T00:00:00.000Z");
    expect(finalized.version).toBeGreaterThan(1);
    expect(seed.occurrences).toEqual(occurrencesBefore);
  });

  it("enforces the 15 specimen limit and prevents edits after finalization", () => {
    const noSpecimensRepo = createClinicalWorkflowRepository([surgery]);
    noSpecimensRepo.saveSignOutDraft(completeSignOut, "user-1");
    expect(noSpecimensRepo.finalizeSignOut(surgery.id, "user-1").specimens).toHaveLength(0);

    const repo = createClinicalWorkflowRepository([surgery]);
    const specimens = Array.from({ length: 16 }, (_, index) => ({
      id: `piece-${index}`,
      nome: "Specimen",
      liquido: "Formalin",
      congelacao: false,
    }));
    expect(() => repo.saveSignOutDraft({ ...completeSignOut, specimens }, "user-1")).toThrow(/15/);
    repo.saveSignOutDraft({ ...completeSignOut, specimens: specimens.slice(0, 15) }, "user-1");
    const finalized = repo.finalizeSignOut(
      surgery.id,
      "user-1",
      "Enfermeira (Enfermagem Circulante)",
    );
    expect(finalized.version).toBe(1);
    expect(finalized.finalizadoPor).toContain("Enfermagem Circulante");
    expect(() =>
      repo.saveSignOutDraft(
        { ...finalized, section1: { ...finalized.section1, breveDescricao: "Atualizado" } },
        "user-2",
      ),
    ).toThrow(/immutable/i);
    expect(repo.getSignOutForm(surgery.id)).toEqual(finalized);
  });

  it("stores medical confirmation separately and requires CRM when confirmed", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    repo.saveSignOutDraft(completeSignOut, "user-1");
    const nursingRecord = repo.getSignOutForm(surgery.id);
    const record = {
      id: "medical-1",
      surgeryId: surgery.id,
      observacao: "",
      equipeMedicaConferiu: true,
      confirmacaoTexto: "Peças conferidas",
      crm: "",
      registradoPor: "Doctor",
      registradoEm: "",
      ...metadata,
    };
    expect(() => repo.saveMedicalPieceVerification(record)).toThrow(/CRM/);
    const saved = repo.saveMedicalPieceVerification({ ...record, crm: "CRM 12345" });
    expect(repo.getMedicalPieceVerification(surgery.id)).toEqual(saved);
    expect(repo.getSignOutForm(surgery.id)).toEqual(nursingRecord);
  });

  it("persists all Tasy states, blocks duplicate pending sends, and does not modify documents or occurrences", () => {
    const seed = buildSeed();
    const occurrenceSnapshot = structuredClone(seed.occurrences);
    const repo = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
      now: () => "2026-04-03T10:11:12.000Z",
    });
    const nursingBefore = repo.saveSignOutDraft(completeSignOut, "nurse-1");
    expect(repo.getTasySubmission(surgery.id)).toBeUndefined();
    const pending = repo.recordTasyTransition(
      surgery.id,
      "pendente",
      "nurse-1",
      "Enfermeira",
      "Início do envio",
    );
    expect(pending.status).toBe("pendente");
    expect(() =>
      repo.recordTasyTransition(surgery.id, "pendente", "nurse-1", "Enfermeira", "Duplicado"),
    ).toThrow(/already pending/i);
    repo.recordTasyTransition(surgery.id, "enviado", "nurse-1", "Enfermeira", "Transmitido");
    const confirmed = repo.recordTasyTransition(
      surgery.id,
      "confirmado",
      "nurse-1",
      "Enfermeira",
      "Confirmado",
    );
    expect(confirmed.protocol).toMatch(/^TASY-2026-\d{6}$/);
    repo.recordTasyTransition(surgery.id, "pendente", "nurse-1", "Enfermeira", "Reenvio");
    const failed = repo.recordTasyTransition(
      surgery.id,
      "falha",
      "nurse-1",
      "Enfermeira",
      "Timeout simulado",
    );
    expect(failed.tasySubmissionHistory.map((entry) => entry.status)).toEqual([
      "pendente",
      "enviado",
      "confirmado",
      "pendente",
      "falha",
    ]);
    expect(failed.tasySubmissionHistory[2]?.protocol).toBe(confirmed.protocol);
    expect(failed.tasySubmissionHistory[4]?.message).toBe("Timeout simulado");
    expect(repo.getSignOutForm(surgery.id)).toEqual(nursingBefore);
    expect(seed.occurrences).toEqual(occurrenceSnapshot);

    const reloaded = createClinicalWorkflowRepository([...seed.surgeries, surgery], {
      persist: true,
    });
    reloaded.restore();
    expect(reloaded.getTasySubmission(surgery.id)).toEqual(failed);
  });

  it("validates conditional SAEP fields and tracks Tasy mock attempts separately", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    repo.saveSaepDraft({ ...saep, checkInCc: { ...saep.checkInCc, alergia: true } }, "user-1");
    expect(() => repo.finalizeSaep(surgery.id, "user-1")).toThrow(/alergia/i);
    repo.saveSaepDraft(
      { ...saep, perioperative: { ...saep.perioperative, tipoAnestesia: ["outra"] } },
      "user-1",
    );
    expect(() => repo.finalizeSaep(surgery.id, "user-1")).toThrow(/anestesia/i);
    repo.saveSaepDraft(
      { ...completeSaep, patientDestination: { ...completeSaep.patientDestination, destino: "" } },
      "user-1",
    );
    expect(() => repo.finalizeSaep(surgery.id, "user-1")).toThrow(/destino/i);
    const specimenForm: SaepForm = {
      ...completeSaep,
      surgicalSpecimens: {
        especimesEnviados: ["anatomopatologico", "congelacao", "cultura"],
        quantidadeAnatomopatologico: 0,
        quantidadeCongelacao: 0,
        quantidadeCultura: 0,
      },
    };
    repo.saveSaepDraft(specimenForm, "user-1");
    expect(() => repo.finalizeSaep(surgery.id, "user-1")).toThrow(/maior que zero|quantidade/i);
    expect(() =>
      repo.saveSaepDraft(
        { ...saep, identification: { ...saep.identification, data: "31/02/2026" } },
        "user-1",
      ),
    ).toThrow(/format/);
    repo.saveSaepDraft(completeSaep, "user-1");
    repo.finalizeSaep(surgery.id, "user-1");
    expect(repo.getSaepForm(surgery.id)?.finalizadoPor).toBe("user-1");
    expect(repo.getSaepForm(surgery.id)?.finalizadoEm).toBeTruthy();
    expect(() =>
      repo.saveSaepDraft(
        {
          ...completeSaep,
          identification: { ...completeSaep.identification, etiquetaPaciente: "Alterado" },
        },
        "user-2",
      ),
    ).toThrow(/immutable/i);
    repo.saveSignOutDraft(completeSignOut, "user-1");
    const finalized = repo.finalizeSignOut(surgery.id, "user-1");
    expect(repo.getSignOutForm(surgery.id)?.version).toBe(finalized.version);
    expect(repo.getWorkflowSnapshot().saepForms[0]?.status).toBe("finalizado");
  });

  it("accepts append-only observations up to 200 characters", () => {
    const repo = createClinicalWorkflowRepository([surgery], { persist: true });
    const note = (id: string, text: string) => ({
      id,
      surgeryId: surgery.id,
      itemId: "item-1",
      text,
      authorName: "Nurse",
      authorRole: "enfermagem_circulante" as const,
      createdAt: "2026-01-01T00:00:00",
    });
    repo.addScanObservation(note("obs-1", "a".repeat(200)));
    expect(() => repo.addScanObservation(note("obs-empty", "   "))).toThrow(/empty|vazia/i);
    expect(() => repo.addScanObservation(note("obs-2", "a".repeat(201)))).toThrow(/200/);
    expect(() => repo.addScanObservation(note("obs-1", "changed"))).toThrow(/append-only/);
    expect(repo.getWorkflowSnapshot().scanObservations).toHaveLength(1);
    expect(repo.getConsolidatedScans(surgery.id, "enfermagem")[0]?.observations).toHaveLength(1);
    repo.simulateScanRefresh(surgery.id, "enfermagem");
    const restored = createClinicalWorkflowRepository([surgery], { persist: true });
    restored.restore();
    expect(restored.getWorkflowSnapshot().scanObservations[0]?.text).toBe("a".repeat(200));
    expect(restored.getConsolidatedScans(surgery.id, "enfermagem")[0]?.observations).toHaveLength(
      1,
    );
  });

  it("shares observations by surgery and item across repository restores, while rejecting clinical authors", () => {
    const nurseRepository = createClinicalWorkflowRepository([surgery], { persist: true });
    nurseRepository.addNursingItemObservation({
      surgeryId: surgery.id,
      itemId: "item-1",
      text: "Nota compartilhada",
      authorName: "Enfermeira",
      authorRole: "enfermagem_circulante",
    });

    const linkedProfileRepository = createClinicalWorkflowRepository([surgery], { persist: true });
    linkedProfileRepository.restore();
    expect(
      linkedProfileRepository.getConsolidatedScans(surgery.id, "enfermagem")[0]?.observations,
    ).toMatchObject([{ surgeryId: surgery.id, itemId: "item-1", text: "Nota compartilhada" }]);
    expect(() =>
      linkedProfileRepository.addNursingItemObservation({
        surgeryId: surgery.id,
        itemId: "item-1",
        text: "Nota médica não permitida",
        authorName: "Cirurgião",
        authorRole: "cirurgiao",
      }),
    ).toThrow(/cannot add nursing scan observations/i);
  });

  it("deduplicates scan events by unique event id and consolidates only within origin", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    const nursing = repo.getScans(surgery.id, "enfermagem");
    const anesthesia = repo.getScans(surgery.id, "anestesia");
    expect(new Set(nursing.map((event) => event.id)).size).toBe(nursing.length);
    expect(nursing.every((event) => event.origem === "enfermagem")).toBe(true);
    expect(anesthesia.every((event) => event.origem === "anestesia")).toBe(true);
    expect(repo.getConsolidatedScans(surgery.id, "enfermagem")[0]?.quantidade).toBe(2);
    expect(repo.getConsolidatedScans(surgery.id, "anestesia")[0]?.quantidade).toBe(1);
  });

  it("consolidates anesthesia quantities by item and unit without mixing nursing scans", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    const anesthesia = repo.getScans(surgery.id, "anestesia");
    const nursing = repo.getScans(surgery.id, "enfermagem");
    const consolidated = repo.getConsolidatedScans(surgery.id, "anestesia");

    expect(consolidated.every((item) => item.origem === "anestesia")).toBe(true);
    expect(consolidated.every((item) => item.observations.length === 0)).toBe(true);
    expect(new Set(anesthesia.map((event) => event.id)).size).toBe(anesthesia.length);
    for (const item of consolidated) {
      const events = anesthesia.filter(
        (event) => event.itemId === item.itemId && event.unidadeMedida === item.unidadeMedida,
      );
      expect(item.quantidade).toBe(events.reduce((sum, event) => sum + event.quantidade, 0));
      expect(new Set(item.eventIds).size).toBe(item.eventIds.length);
    }
    expect(
      consolidated.some((item) => nursing.some((event) => event.id === item.eventIds[0])),
    ).toBe(false);
  });

  it("keeps anesthesia consolidations separate when one itemId arrives with different units", () => {
    const initial = createClinicalWorkflowRepository([surgery]);
    const snapshot = initial.getWorkflowSnapshot();
    const initialAnesthesiaScan = snapshot.scanningEvents.find(
      (event) =>
        event.surgeryId === surgery.id && event.itemId === "item-1" && event.origem === "anestesia",
    )!;
    const addedScan = {
      ...initialAnesthesiaScan,
      id: "anesthesia-item-1-amp-extra",
      quantidade: 2,
      unidadeMedida: "amp",
    };
    localStorage.setItem(
      "conciliacao:clinical-workflow:v1",
      JSON.stringify({ ...snapshot, scanningEvents: [...snapshot.scanningEvents, addedScan] }),
    );
    const restored = createClinicalWorkflowRepository([surgery], { persist: true });
    restored.restore();

    const byItem = restored
      .getConsolidatedScans(surgery.id, "anestesia")
      .filter((item) => item.itemId === "item-1");
    expect(byItem.map((item) => item.unidadeMedida).sort()).toEqual(["amp", "un"]);
    expect(byItem.find((item) => item.unidadeMedida === "amp")?.quantidade).toBe(2);
    expect(byItem.find((item) => item.unidadeMedida === "un")?.quantidade).toBe(1);
  });

  it("consolidates only nursing scans by itemId and keeps observations linked after refresh", () => {
    const singleItemSurgery = { ...surgery, items: [surgery.items[0]!] };
    const repo = createClinicalWorkflowRepository([singleItemSurgery], {
      now: () => "2026-01-01T00:00:00.000Z",
    });
    const originalNursing = repo.getScans(surgery.id, "enfermagem");
    const originalAnesthesia = repo.getScans(surgery.id, "anestesia");
    const saved = repo.addNursingItemObservation({
      surgeryId: surgery.id,
      itemId: surgery.items[0]!.id,
      text: "Conferir embalagem",
      authorName: "Enfermeira Demo",
      authorRole: "enfermagem_circulante",
    });
    const before = repo.getConsolidatedScans(surgery.id, "enfermagem");
    repo.simulateScanRefresh(surgery.id, "enfermagem");
    const after = repo.getConsolidatedScans(surgery.id, "enfermagem");
    expect(repo.getScans(surgery.id, "enfermagem")).toHaveLength(originalNursing.length + 1);
    expect(repo.getScans(surgery.id, "anestesia")).toEqual(originalAnesthesia);
    expect(after).toHaveLength(1);
    expect(after[0]?.quantidade).toBe((before[0]?.quantidade ?? 0) + 1);
    expect(after[0]?.observations).toEqual([saved]);
  });

  it("simulates actionable refresh and controlled synchronization failure", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    const before = repo.getScans(surgery.id, "anestesia").length;
    expect(() => repo.simulateScanRefresh(surgery.id, "anestesia", true)).toThrow(/failure/);
    expect(repo.getScans(surgery.id, "anestesia")).toHaveLength(before);
    expect(repo.simulateScanRefresh(surgery.id, "anestesia")).toHaveLength(1);
    expect(repo.getScans(surgery.id, "anestesia")).toHaveLength(before + 1);
  });

  it("caps simulated refresh events per surgery and origin across repository restores", () => {
    const repo = createClinicalWorkflowRepository([surgery], { persist: true });
    for (let index = 0; index < 5; index += 1) {
      repo.simulateScanRefresh(surgery.id, "enfermagem");
    }
    const nursingSimulated = repo
      .getScans(surgery.id, "enfermagem")
      .filter((event) => event.id.startsWith(`sim:${surgery.id}:`));
    expect(nursingSimulated).toHaveLength(3);
    expect(new Set(nursingSimulated.map((event) => event.id)).size).toBe(3);

    const restored = createClinicalWorkflowRepository([surgery], { persist: true });
    restored.restore();
    const countBeforeRefresh = restored.getScans(surgery.id, "enfermagem").length;
    expect(restored.simulateScanRefresh(surgery.id, "enfermagem")).toEqual([]);
    expect(restored.getScans(surgery.id, "enfermagem")).toHaveLength(countBeforeRefresh);

    for (let index = 0; index < 4; index += 1) {
      restored.simulateScanRefresh(surgery.id, "anestesia");
    }
    expect(
      restored
        .getScans(surgery.id, "anestesia")
        .filter((event) => event.id.startsWith(`sim:${surgery.id}:`)),
    ).toHaveLength(3);
  });

  it("counts each scan event ID once when consolidating quantities", () => {
    const repo = createClinicalWorkflowRepository([surgery]);
    const generated = repo.simulateScanRefresh(surgery.id, "enfermagem")[0]!;
    const events = repo.getWorkflowSnapshot().scanningEvents as unknown as ScanningEvent[];
    events.push({ ...generated, quantidade: 100 });

    const seen = new Set<string>();
    const uniqueEvents = events.filter((event) => {
      if (event.surgeryId !== surgery.id || event.origem !== "enfermagem" || seen.has(event.id))
        return false;
      seen.add(event.id);
      return true;
    });
    const consolidated = repo.getConsolidatedScans(surgery.id, "enfermagem");
    expect(consolidated.reduce((total, item) => total + item.quantidade, 0)).toBe(
      uniqueEvents.reduce((total, event) => total + event.quantidade, 0),
    );
    expect(consolidated.every((item) => new Set(item.eventIds).size === item.eventIds.length)).toBe(
      true,
    );
  });

  it("supports periodic refresh and reports simulated periodic failures", () => {
    vi.useFakeTimers();
    try {
      const repo = createClinicalWorkflowRepository([surgery], {
        now: () => "2026-01-01T00:00:00",
      });
      const errors: Error[] = [];
      const stop = repo.startScanRefresh(
        surgery.id,
        "anestesia",
        1000,
        () => true,
        (error) => errors.push(error),
      );
      vi.advanceTimersByTime(2000);
      stop();
      expect(errors).toHaveLength(2);
      expect(repo.getScans(surgery.id, "anestesia")).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
