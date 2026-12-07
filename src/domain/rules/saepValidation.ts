import type { SaepForm } from "@/domain/models/types";

export type SaepErrors = Record<string, string>; //define como dicionario, chave:valor, sendo caminho do campo e mensagem de erro
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/; //define o padrão para validação de hora (HH:MM)

//validação de data
export function isValidSaepDate(value: string) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return false;
  const [, d, m, y] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return date.getUTCFullYear() === Number(y) && date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d);
}

export const isValidSaepTime = (value: string) => timePattern.test(value);

//validação de campos obrigatorios 
export function validateSaep(form: SaepForm, finalizing: boolean): SaepErrors {
  const errors: SaepErrors = {};
  const required = (key: string, value: string) => {
    if (finalizing && !value.trim()) errors[key] = "Campo obrigatório para finalizar.";
  };

  //validação de horários 
  const times: [string, string][] = [
    ["checkInCc.horarioChegada", form.checkInCc.horarioChegada],
    ["perioperative.chegadaSala", form.perioperative.chegadaSala],
    ["perioperative.inicioAnestesia", form.perioperative.inicioAnestesia],
    ["perioperative.inicioCirurgia", form.perioperative.inicioCirurgia],
    ["perioperative.terminoCirurgia", form.perioperative.terminoCirurgia],
    ["perioperative.terminoAnestesia", form.perioperative.terminoAnestesia],
    ["patientDestination.saidaSala", form.patientDestination.saidaSala],
  ];
  if (form.identification.data && !isValidSaepDate(form.identification.data)) errors["identification.data"] = "Use uma data real no formato DD/MM/AAAA.";
  if (finalizing && !isValidSaepDate(form.identification.data)) errors["identification.data"] = "Informe uma data válida no formato DD/MM/AAAA.";
  times.forEach(([key, value]) => {
    if (value && !isValidSaepTime(value)) errors[key] = "Use o formato HH:MM (00:00 a 23:59).";
    if (finalizing && !value) errors[key] = "Campo obrigatório para finalizar.";
  });
//define os campos obrigatorios 
  required("identification.etiquetaPaciente", form.identification.etiquetaPaciente);
  required("checkInCc.cirurgiaProposta", form.checkInCc.cirurgiaProposta);
  required("perioperative.anestesista", form.perioperative.anestesista);
  required("perioperative.cirurgiaRealizada", form.perioperative.cirurgiaRealizada);
  required("perioperative.numeroSala", form.perioperative.numeroSala);
  required("perioperative.cirurgiao", form.perioperative.cirurgiao);
  required("perioperative.circulante", form.perioperative.circulante);
  required("perioperative.enfermeiro", form.perioperative.enfermeiro);
  if (finalizing && !form.patientDestination.destino) errors["patientDestination.destino"] = "Selecione o destino do paciente.";
  
  //campos para validação condicional
  if (form.checkInCc.alergia && !form.checkInCc.alergiaDescricao?.trim() && finalizing) errors["checkInCc.alergiaDescricao"] = "Descreva a alergia informada.";
  if (form.perioperative.tipoAnestesia.includes("outra") && !form.perioperative.outroTipoAnestesia?.trim() && finalizing) errors["perioperative.outroTipoAnestesia"] = "Descreva o tipo de anestesia.";
  const quantities = [
    ["surgicalSpecimens.quantidadeAnatomopatologico", "anatomopatologico", form.surgicalSpecimens.quantidadeAnatomopatologico],
    ["surgicalSpecimens.quantidadeCongelacao", "congelacao", form.surgicalSpecimens.quantidadeCongelacao],
    ["surgicalSpecimens.quantidadeCultura", "cultura", form.surgicalSpecimens.quantidadeCultura],
  ] as const;
  quantities.forEach(([key, specimen, value]) => {
    if (form.surgicalSpecimens.especimesEnviados.includes(specimen) && (value === undefined || !Number.isInteger(value) || value <= 0) && finalizing) errors[key] = "Informe uma quantidade inteira maior que zero.";
  });
  return errors;
}
