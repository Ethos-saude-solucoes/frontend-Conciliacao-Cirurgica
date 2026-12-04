import { jsPDF } from "jspdf";
import type {
  SaepAnesthesiaType,
  SaepCheckInItem,
  SaepForm,
  SaepPatientDestination,
  SaepSpecimenType,
  SignOutForm,
  Surgery,
} from "@/domain/models/types";

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const LEFT = 16;
const RIGHT = 194;
const BODY_WIDTH = RIGHT - LEFT;
const FOOTER_Y = 272;
const VALUE = (text: string | null | undefined) => text?.trim() || "Não informado";
const yesNo = (value: boolean | null | undefined) =>
  value === null || value === undefined ? "Não informado" : value ? "Sim" : "Não";

const CHECK_IN_LABELS: Record<SaepCheckInItem, string> = {
  identificacao_paciente: "Identificação do paciente",
  jejum: "Jejum",
  banho_pre_operatorio: "Banho pré-operatório",
  retirada_proteses_adornos: "Retirada de próteses e adornos",
  tcle_assinado: "TCLE assinado",
};
const ANESTHESIA_LABELS: Record<SaepAnesthesiaType, string> = {
  geral: "Geral",
  sedacao: "Sedação",
  raquidiana: "Raquidiana",
  peridural: "Peridural",
  outra: "Outra",
};
const SPECIMEN_LABELS: Record<SaepSpecimenType, string> = {
  anatomopatologico: "Anatomopatológico",
  congelacao: "Congelação",
  cultura: "Cultura",
};
const DESTINATION_LABELS: Record<Exclude<SaepPatientDestination, "">, string> = {
  repai: "REPAI",
  uti: "UTI",
  uci: "UCI",
  alta_hospitalar: "Alta hospitalar",
  obito: "Óbito",
};

type PdfOptions = { generatedAt?: string; onText?: (text: string) => void };

class A4Report {
  readonly doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  private y = 16;
  private readonly generatedAt: string;
  private readonly auditLines: string[] = [];

  constructor(private readonly options: PdfOptions = {}) {
    this.generatedAt = options.generatedAt ?? new Date().toISOString();
  }

  text(value: string | string[], x = LEFT, y = this.y) {
    this.doc.text(value, x, y);
    this.options.onText?.(Array.isArray(value) ? value.join("\n") : value);
  }

  header(title: string, surgery: Surgery, version: string) {
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(13);
    const titleLines = this.doc.splitTextToSize(title, BODY_WIDTH);
    const metaY = 12 + titleLines.length * 5.4 + 2;
    const headerHeight = metaY + 16;
    this.doc.setFillColor(18, 59, 87);
    this.doc.rect(0, 0, PAGE_WIDTH, headerHeight, "F");
    this.doc.setTextColor(255, 255, 255);
    this.doc.text(titleLines, LEFT, 12);
    this.options.onText?.(titleLines.join("\n"));
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(8.5);
    this.doc.text(
      `Cirurgia ${surgery.code}  |  Paciente: ${VALUE(surgery.patientName)}`,
      LEFT,
      metaY,
    );
    this.doc.text(
      `Data/horário: ${VALUE(surgery.scheduledAt?.replace("T", " "))}  |  Sala: ${VALUE(surgery.room)}`,
      LEFT,
      metaY + 5.5,
    );
    this.doc.text(
      `Procedimento: ${VALUE(surgery.procedure)}  |  Versão: ${version}`,
      LEFT,
      metaY + 11,
    );
    this.options.onText?.(`Cirurgia ${surgery.code}  |  Paciente: ${VALUE(surgery.patientName)}`);
    this.options.onText?.(
      `Data/horário: ${VALUE(surgery.scheduledAt?.replace("T", " "))}  |  Sala: ${VALUE(surgery.room)}`,
    );
    this.options.onText?.(`Procedimento: ${VALUE(surgery.procedure)}  |  Versão: ${version}`);
    this.doc.setTextColor(25, 40, 52);
    this.y = headerHeight + 8;
  }

  section(title: string) {
    this.ensure(13);
    this.doc.setFillColor(230, 238, 244);
    this.doc.roundedRect(LEFT, this.y - 4, BODY_WIDTH, 9, 1.5, 1.5, "F");
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(10);
    this.text(title, LEFT + 3, this.y + 2);
    this.y += 11;
  }

  field(label: string, value: string) {
    this.doc.setFontSize(9);
    this.doc.setFont("helvetica", "bold");
    const labelLines = this.doc.splitTextToSize(`${label}:`, BODY_WIDTH);
    const labelHeight = labelLines.length * 4.2;
    this.ensure(labelHeight + 8);
    this.text(labelLines, LEFT, this.y);
    this.y += labelHeight;
    this.doc.setFont("helvetica", "normal");
    const valueLines = this.doc.splitTextToSize(value, BODY_WIDTH - 4);
    this.ensure(valueLines.length * 4.2 + 4);
    this.text(valueLines, LEFT + 3, this.y);
    this.y += valueLines.length * 4.2 + 3;
  }

  audit(...lines: string[]) {
    this.auditLines.push(...lines);
  }

  finish() {
    this.audit("PDF gerado em: " + this.generatedAt);
    const totalPages = this.doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page += 1) {
      this.doc.setPage(page);
      this.doc.setDrawColor(190, 201, 210);
      this.doc.line(LEFT, FOOTER_Y - 5, RIGHT, FOOTER_Y - 5);
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(65, 78, 87);
      const pageFooter =
        page === totalPages ? this.auditLines : ["Documento institucional · Conciliação Cirúrgica"];
      const text = this.doc.splitTextToSize(pageFooter.join("  |  "), BODY_WIDTH);
      this.text(text, LEFT, FOOTER_Y);
      const pageLabel = `Página ${page}/${totalPages}`;
      this.doc.text(pageLabel, RIGHT, PAGE_HEIGHT - 8, { align: "right" });
      this.options.onText?.(pageLabel);
    }
    return this.doc;
  }

  blankField(label: string, height = 12) {
    this.ensure(height + 10);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(9);
    this.text(`${label}:`, LEFT, this.y);
    this.y += 2;
    this.doc.setDrawColor(90, 105, 115);
    this.doc.rect(LEFT, this.y, BODY_WIDTH, height);
    this.y += height + 5;
  }

  private ensure(height: number) {
    if (this.y + height <= FOOTER_Y - 9) return;
    this.doc.addPage("a4", "portrait");
    this.y = 17;
  }
}

export function buildSignOutPdf(
  form: SignOutForm,
  surgery: Surgery,
  options: PdfOptions = {},
) {
  const report = new A4Report(options);
  const version = `v${form.version}`;
  report.header("REGISTRO DE SAÍDA DE SALA E PEÇAS ANATÔMICAS", surgery, version);
  report.section("Bloco 1 — Saída de Sala (Enfermagem)");
  report.field("1. Procedimento realizado", VALUE(form.section1.procedimentoRealizado));
  report.field("2. Especialidade", VALUE(form.section1.especialidade));
  report.field("3. Contagem de compressas", yesNo(form.section1.contagemCompressas));
  report.field("4. Contagem de gazes", yesNo(form.section1.contagemGazes));
  report.field("5. Fornecidas (gazes)", VALUE(form.section1.fornecidas));
  report.field("6. Conferência (gazes)", VALUE(form.section1.conferencia));
  report.field("7. Contagem de instrumentos", yesNo(form.section1.contagemInstrumentos));
  report.field("8. Fornecidos (instrumentos)", VALUE(form.section1.instrumentosFornecidos));
  report.field("9. Conferência (instrumentos)", VALUE(form.section1.instrumentosConferencia));
  report.field("10. Curativos e dispositivos", yesNo(form.section1.curativosDispositivos));
  report.field("11. Breve descrição", VALUE(form.section1.breveDescricao));
  report.field("12. Reserva de hemocomponente", yesNo(form.section1.reservaHemocomponente));

  report.section("Bloco 2 — Peças Anatômicas Cadastradas");
  if (form.specimens.length === 0)
    report.field("Peças anatômicas", "Nenhuma peça anatômica cadastrada");
  form.specimens.forEach((specimen, index) => {
    report.field(
      `Peça #${String(index + 1).padStart(2, "0")} · Nome da peça`,
      VALUE(specimen.nome),
    );
    report.field(`Peça #${String(index + 1).padStart(2, "0")} · Líquido`, VALUE(specimen.liquido));
    report.field(
      `Peça #${String(index + 1).padStart(2, "0")} · Congelação`,
      yesNo(specimen.congelacao),
    );
  });

  report.section("Bloco 3 — Conferência Final Médica (preenchimento manual)");
  report.blankField("Conferência final das peças anatômicas", 14);
  report.blankField("Observações", 18);
  report.blankField("Cirurgião/Médico responsável — assinatura e nome", 14);
  report.blankField("CRM", 10);
  report.blankField("Data e horário", 10);
  const status =
    form.status === "finalizado"
      ? "Finalizado"
      : form.status === "rascunho"
        ? "Rascunho"
        : "Não iniciado";
  report.audit(
    `Status: ${status}`,
    `Responsável pela finalização/atualização: ${VALUE(form.finalizadoPor ?? form.updatedBy)}`,
    `Finalizado em: ${VALUE(form.finalizadoEm)}`,
  );
  return report.finish();
}

export function buildSaepPdf(form: SaepForm, surgery: Surgery, options: PdfOptions = {}) {
  const report = new A4Report(options);
  report.header(
    "FORM INT CC N° 001 — SISTEMATIZAÇÃO DA ASSISTÊNCIA DE ENFERMAGEM PERIOPERATÓRIA (SAEP)",
    surgery,
    `v${form.version}`,
  );
  report.section("Seção 1 — Identificação (perguntas 1 e 2)");
  report.field("1. Etiqueta/Paciente", VALUE(form.identification.etiquetaPaciente));
  report.field("2. Data", VALUE(form.identification.data));

  report.section("Seção 2 — Check-in Centro Cirúrgico (perguntas 3 a 7)");
  report.field(
    "3. Itens verificados no check-in",
    form.checkInCc.itensVerificados.map((item) => CHECK_IN_LABELS[item]).join(", ") ||
      "Nenhum item selecionado",
  );
  report.field("4. Cirurgia proposta", VALUE(form.checkInCc.cirurgiaProposta));
  report.field("5. Alergia", yesNo(form.checkInCc.alergia));
  report.field(
    "6. Qual alergia?",
    form.checkInCc.alergia ? VALUE(form.checkInCc.alergiaDescricao) : "Não se aplica",
  );
  report.field("7. Horário de chegada", VALUE(form.checkInCc.horarioChegada));

  report.section("Seção 3 — Perioperatório (perguntas 8 a 21)");
  [
    ["8. Chegada na sala", form.perioperative.chegadaSala],
    ["9. Início da anestesia", form.perioperative.inicioAnestesia],
    ["10. Início da cirurgia", form.perioperative.inicioCirurgia],
    ["11. Término da cirurgia", form.perioperative.terminoCirurgia],
    ["12. Término da anestesia", form.perioperative.terminoAnestesia],
    ["13. Anestesista", form.perioperative.anestesista],
    [
      "14. Tipo de anestesia",
      form.perioperative.tipoAnestesia.map((type) => ANESTHESIA_LABELS[type]).join(", ") ||
        "Não informado",
    ],
    [
      "15. Outro tipo de anestesia",
      form.perioperative.tipoAnestesia.includes("outra")
        ? VALUE(form.perioperative.outroTipoAnestesia)
        : "Não se aplica",
    ],
    ["16. Cirurgia realizada", form.perioperative.cirurgiaRealizada],
    ["17. Número da sala", form.perioperative.numeroSala],
    ["18. Cirurgião(a)", form.perioperative.cirurgiao],
    ["19. Residente", form.perioperative.residente],
    ["20. Circulante", form.perioperative.circulante],
    ["21. Enfermeiro(a)", form.perioperative.enfermeiro],
  ].forEach(([label, value]) => report.field(label ?? "", VALUE(value)));

  report.section("Seção 4 — Espécimes Cirúrgicos (perguntas 22 a 25)");
  report.field(
    "22. Espécimes enviados",
    form.surgicalSpecimens.especimesEnviados.map((item) => SPECIMEN_LABELS[item]).join(", ") ||
      "Nenhum espécime selecionado",
  );
  report.field(
    "23. Quantidade de peças anatomopatológicas",
    form.surgicalSpecimens.especimesEnviados.includes("anatomopatologico")
      ? String(form.surgicalSpecimens.quantidadeAnatomopatologico ?? "Não informado")
      : "Não se aplica",
  );
  report.field(
    "24. Quantidade de peças para congelação",
    form.surgicalSpecimens.especimesEnviados.includes("congelacao")
      ? String(form.surgicalSpecimens.quantidadeCongelacao ?? "Não informado")
      : "Não se aplica",
  );
  report.field(
    "25. Quantidade de amostras para cultura",
    form.surgicalSpecimens.especimesEnviados.includes("cultura")
      ? String(form.surgicalSpecimens.quantidadeCultura ?? "Não informado")
      : "Não se aplica",
  );

  report.section("Seção 5 — Destino do Paciente (perguntas 26 e 27)");
  report.field(
    "26. Destino do paciente",
    form.patientDestination.destino
      ? DESTINATION_LABELS[form.patientDestination.destino]
      : "Não informado",
  );
  report.field("27. Saída da sala", VALUE(form.patientDestination.saidaSala));

  report.section("Seção 6 — Anotação de Enfermagem (perguntas 28 a 31)");
  report.field("28. Anestesia", VALUE(form.nursingNote.anestesia));
  report.field("29. AVP", VALUE(form.nursingNote.avp));
  report.field("30. Curativos", VALUE(form.nursingNote.curativos));
  report.field("31. Dispositivos", VALUE(form.nursingNote.dispositivos));

  const status =
    form.status === "finalizado"
      ? "Finalizado"
      : form.status === "rascunho"
        ? "Rascunho"
        : "Não iniciado";
  report.audit(
    `Status do formulário: ${status}`,
    `Responsável: ${VALUE(form.finalizadoPor ?? form.updatedBy)}`,
    `Finalizado em: ${VALUE(form.finalizadoEm)}`,
  );
  return report.finish();
}

export function pdfFileName(kind: "saep" | "saida-sala-pecas", surgeryCode: string) {
  const safeCode = surgeryCode
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9-]/g, "-");
  return `${kind}-${safeCode}.pdf`;
}

export function downloadSignOutPdf(
  form: SignOutForm,
  surgery: Surgery,
  options?: PdfOptions,
) {
  return buildSignOutPdf(form, surgery, options).save(
    pdfFileName("saida-sala-pecas", surgery.code),
  );
}

export function downloadSaepPdf(form: SaepForm, surgery: Surgery, options?: PdfOptions) {
  return buildSaepPdf(form, surgery, options).save(pdfFileName("saep", surgery.code));
}

export type { PdfOptions };
