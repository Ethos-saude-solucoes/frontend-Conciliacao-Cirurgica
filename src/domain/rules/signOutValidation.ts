import type {
  AnatomicalSpecimen,
  MedicalPieceVerification,
  SignOutForm,
} from "@/domain/models/types";

export type SignOutErrors = Record<string, string>;
export const MAX_ANATOMICAL_SPECIMENS = 15;

export function validateSpecimenList(
  specimens: readonly AnatomicalSpecimen[],
  finalizing = false,
): SignOutErrors {
  const errors: SignOutErrors = {};
  if (specimens.length > MAX_ANATOMICAL_SPECIMENS)
    errors["specimens"] = "O limite institucional é de 15 peças anatômicas.";
  if (new Set(specimens.map(({ id }) => id)).size !== specimens.length)
    errors["specimens"] = "Cada peça precisa ter um identificador único.";
  if (finalizing)
    specimens.forEach((specimen, index) => {
      if (!specimen.nome.trim()) errors[`specimens.${index}.nome`] = "Informe o nome da peça.";
      if (!specimen.liquido.trim())
        errors[`specimens.${index}.liquido`] = "Selecione o líquido ou a condição da peça.";
      if (specimen.congelacao === null)
        errors[`specimens.${index}.congelacao`] = "Informe se a peça irá para congelação.";
    });
  return errors;
}

export function validateSignOut(
  form: SignOutForm,
  finalizing = false,
  medical?: MedicalPieceVerification,
): SignOutErrors {
  const errors = validateSpecimenList(form.specimens, finalizing);
  if (!finalizing) return errors;
  const required = (key: string, value: string) => {
    if (!value.trim()) errors[key] = "Campo obrigatório para finalizar.";
  };
  required("section1.procedimentoRealizado", form.section1.procedimentoRealizado);
  required("section1.especialidade", form.section1.especialidade);
  [
    "contagemCompressas",
    "contagemGazes",
    "contagemInstrumentos",
    "curativosDispositivos",
    "reservaHemocomponente",
  ].forEach((field) => {
    if (form.section1[field as keyof typeof form.section1] === null)
      errors[`section1.${field}`] = "Selecione Sim ou Não.";
  });
  if (form.section1.contagemGazes) {
    required("section1.fornecidas", form.section1.fornecidas);
    required("section1.conferencia", form.section1.conferencia);
  }
  if (form.section1.contagemInstrumentos) {
    required("section1.instrumentosFornecidos", form.section1.instrumentosFornecidos);
    required("section1.instrumentosConferencia", form.section1.instrumentosConferencia);
  }
  if (form.section1.curativosDispositivos)
    required("section1.breveDescricao", form.section1.breveDescricao);
  if (medical?.equipeMedicaConferiu) {
    required("medical.confirmacaoTexto", medical.confirmacaoTexto);
    required("medical.crm", medical.crm);
  }
  return errors;
}

export function validateMedicalPieceVerification(record: MedicalPieceVerification): SignOutErrors {
  const errors: SignOutErrors = {};
  if (record.equipeMedicaConferiu && !record.crm.trim())
    errors["crm"] = "Informe o CRM para confirmar a conferência.";
  if (record.equipeMedicaConferiu && !record.confirmacaoTexto.trim())
    errors["confirmacaoTexto"] = "Registre a confirmação das peças.";
  return errors;
}
