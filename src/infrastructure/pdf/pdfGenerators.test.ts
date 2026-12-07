import { describe, expect, it } from "vitest";
import type { SaepForm, SignOutForm } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import { buildSaepPdf, buildSignOutPdf, pdfFileName } from "./pdfGenerators";

const surgery = buildSeed().surgeries[0]!;
const metadata = {
  createdBy: "nurse-1",
  createdAt: "2026-04-03T10:00:00.000Z",
  updatedBy: "nurse-1",
  updatedAt: "2026-04-03T10:00:00.000Z",
  version: 1,
};
const signOut: SignOutForm = {
  ...metadata,
  id: "so-1", surgeryId: surgery.id, status: "finalizado",
  finalizadoPor: "Enfermeira", finalizadoEm: "2026-04-03T10:00:00.000Z",
  specimens: [{ id: "p1", nome: "Vesicula biliar", liquido: "Formol 10%", congelacao: false }],
  section1: { procedimentoRealizado: "Colecistectomia", especialidade: "Cirurgia Geral", contagemCompressas: true, contagemGazes: true, fornecidas: "10", conferencia: "10 conferidas", contagemInstrumentos: false, instrumentosFornecidos: "", instrumentosConferencia: "", curativosDispositivos: true, breveDescricao: "Curativo limpo", reservaHemocomponente: false },
};
const saep: SaepForm = {
  ...metadata,
  id: "saep-1",
  surgeryId: surgery.id,
  status: "finalizado",
  finalizadoPor: "Enfermeira",
  finalizadoEm: "2026-04-03T10:00:00.000Z",
  identification: { etiquetaPaciente: "Paciente Exemplo", data: "03/04/2026" },
  checkInCc: {
    itensVerificados: ["identificacao_paciente", "jejum"],
    cirurgiaProposta: "Colecistectomia",
    alergia: true,
    alergiaDescricao: "Dipirona",
    horarioChegada: "07:00",
  },
  perioperative: {
    chegadaSala: "07:10",
    inicioAnestesia: "07:20",
    inicioCirurgia: "07:30",
    terminoCirurgia: "08:30",
    terminoAnestesia: "08:40",
    anestesista: "Dr. Anestesista",
    tipoAnestesia: ["geral", "outra"],
    outroTipoAnestesia: "Bloqueio local",
    cirurgiaRealizada: "Colecistectomia",
    numeroSala: "2",
    cirurgiao: "Dra. Cirurgiã",
    residente: "Dr. Residente",
    circulante: "Enfermeira",
    enfermeiro: "Enfermeiro",
  },
  surgicalSpecimens: {
    especimesEnviados: ["anatomopatologico", "congelacao", "cultura"],
    quantidadeAnatomopatologico: 1,
    quantidadeCongelacao: 2,
    quantidadeCultura: 3,
  },
  patientDestination: { destino: "uti", saidaSala: "09:00" },
  nursingNote: { anestesia: "Geral", avp: "AVP pérvio", curativos: "Limpo", dispositivos: "Sonda" },
};

describe("A4 client-side clinical PDFs", () => {
  it("generates an A4 Sign Out PDF with nursing fields, specimens and blank manual medical fields", () => {
    const text: string[] = [];
    const pdf = buildSignOutPdf(signOut, surgery, {
      generatedAt: "2026-04-05T11:12:13.000Z",
      onText: (value) => text.push(value),
    });
    const content = text.join("\n");
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(297, 1);
    [
      "REGISTRO DE SAÍDA DE SALA E PEÇAS ANATÔMICAS",
      "Procedimento realizado",
      "Especialidade",
      "Contagem de compressas",
      "Contagem de gazes",
      "Fornecidas (gazes)",
      "Conferência (gazes)",
      "Contagem de instrumentos",
      "Fornecidos (instrumentos)",
      "Conferência (instrumentos)",
      "Curativos e dispositivos",
      "Breve descrição",
      "Reserva de hemocomponente",
      "Formol 10%",
      "Congelação",
      "Bloco 3",
      "CRM",
      "CRM",
      "Finalizado",
      "2026-04-05T11:12:13.000Z",
    ].forEach((value) => expect(content).toContain(value));
    expect(pdf.output("arraybuffer").byteLength).toBeGreaterThan(0);
    expect(pdfFileName("saida-sala-pecas", surgery.code)).toMatch(/^saida-sala-pecas-.*\.pdf$/);
  });

  it("generates an A4 SAEP PDF containing the six sections and saved answers", () => {
    const text: string[] = [];
    const pdf = buildSaepPdf(saep, surgery, {
      generatedAt: "2026-04-05T11:12:13.000Z",
      onText: (value) => text.push(value),
    });
    const content = text.join("\n");
    [
      "FORM INT CC N° 001",
      "Seção 1 — Identificação",
      "Seção 2 — Check-in Centro Cirúrgico",
      "Seção 3 — Perioperatório",
      "Seção 4 — Espécimes Cirúrgicos",
      "Seção 5 — Destino do Paciente",
      "Seção 6 — Anotação de Enfermagem",
      "Dipirona",
      "Bloqueio local",
      "Quantidade de amostras para cultura",
      "UTI",
      "AVP pérvio",
      "2026-04-05T11:12:13.000Z",
    ].forEach((value) => expect(content).toContain(value));
    expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(210, 1);
    expect(pdf.output("arraybuffer").byteLength).toBeGreaterThan(0);
  });

  it("keeps PDF generation independent from Tasy transitions and clinical occurrence history", () => {
    const seed = buildSeed();
    const occurrences = structuredClone(seed.occurrences);
    const repository = createClinicalWorkflowRepository(seed.surgeries);
    repository.saveSignOutDraft({ ...signOut, status: "rascunho" }, "nurse-1");
    const savedBefore = repository.getSignOutForm(surgery.id);
    const output = buildSignOutPdf(signOut, surgery).output("arraybuffer");
    expect(output.byteLength).toBeGreaterThan(0);
    expect(repository.getTasySubmission(surgery.id)).toBeUndefined();
    repository.recordTasyTransition(surgery.id, "pendente", "nurse-1", "Enfermeira", "Envio");
    repository.recordTasyTransition(surgery.id, "falha", "nurse-1", "Enfermeira", "Timeout");
    expect(repository.getSignOutForm(surgery.id)).toEqual(savedBefore);
    expect(repository.getTasySubmission(surgery.id)?.status).toBe("falha");
    expect(seed.occurrences).toEqual(occurrences);
  });
});
