import { describe, expect, it } from "vitest";
import type { MedicalPieceVerification, SignOutForm } from "@/domain/models/types";
import {
  validateMedicalPieceVerification,
  validateSignOut,
  validateSpecimenList,
} from "./signOutValidation";

const draft: SignOutForm = {
  id: "so-1",
  surgeryId: "s-1",
  status: "rascunho",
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
  createdBy: "n",
  createdAt: "",
  updatedBy: "n",
  updatedAt: "",
  version: 0,
};
const medical: MedicalPieceVerification = {
  id: "m-1",
  surgeryId: "s-1",
  observacao: "",
  equipeMedicaConferiu: true,
  confirmacaoTexto: "",
  crm: "",
  registradoPor: "",
  registradoEm: "",
  createdBy: "d",
  createdAt: "",
  updatedBy: "d",
  updatedAt: "",
  version: 0,
};

describe("Sign Out validation", () => {
  it("accepts an empty specimen list and rejects blank or over-limit specimen rows at finalization", () => {
    expect(validateSpecimenList([], true)).toEqual({});
    expect(
      validateSpecimenList(
        Array.from({ length: 16 }, (_, i) => ({
          id: `${i}`,
          nome: "",
          liquido: "",
          congelacao: false,
        })),
        true,
      ),
    ).toHaveProperty("specimens");
    expect(
      validateSpecimenList([{ id: "1", nome: "", liquido: "", congelacao: false }], true),
    ).toMatchObject({
      "specimens.0.nome": expect.any(String),
      "specimens.0.liquido": expect.any(String),
    });
  });

  it("requires the nursing identification and count details when their count option is yes", () => {
    const errors = validateSignOut(draft, true);
    expect(errors["section1.procedimentoRealizado"]).toBeTruthy();
    expect(errors["section1.especialidade"]).toBeTruthy();
    const withCounts = {
      ...draft,
      section1: {
        ...draft.section1,
        procedimentoRealizado: "X",
        especialidade: "Y",
        contagemGazes: true,
      },
    };
    expect(validateSignOut(withCounts, true)).toHaveProperty("section1.fornecidas");
    expect(validateSignOut(withCounts, true)).toHaveProperty("section1.conferencia");
  });

  it("requires CRM and confirmation text only when medical verification is confirmed", () => {
    expect(validateMedicalPieceVerification(medical)).toHaveProperty("crm");
    expect(
      validateSignOut(
        {
          ...draft,
          section1: { ...draft.section1, procedimentoRealizado: "X", especialidade: "Y" },
        },
        true,
        medical,
      ),
    ).toHaveProperty("medical.crm");
    expect(validateMedicalPieceVerification({ ...medical, equipeMedicaConferiu: false })).toEqual(
      {},
    );
  });
});
