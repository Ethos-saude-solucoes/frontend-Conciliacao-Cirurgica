import type { User } from "@/domain/models/types";

/** Fictitious demo accounts. Not real credentials. */
export const DEMO_PASSWORD = "demo1234";

export const DEMO_USERS: User[] = [
  { id: "u-farm", name: "Ana Ribeiro", email: "farmacia@demo.hospital", role: "farmacia" },
  { id: "u-chef", name: "Carla Mendes", email: "chefia@demo.hospital", role: "chefia" },
  {
    id: "u-head-nurse",
    name: "Carla Mendes",
    email: "chefia.enfermagem@demo.hospital",
    role: "chefia_enfermagem",
  },
  {
    id: "u-circ-01",
    name: "Enf. Patrícia Lopes",
    email: "circulante1@demo.hospital",
    role: "enfermagem_circulante",
    circulatingNurseId: "circ-01",
  },
  {
    id: "u-circ-02",
    name: "Enf. Bruno Castro",
    email: "circulante2@demo.hospital",
    role: "enfermagem_circulante",
    circulatingNurseId: "circ-02",
  },
  {
    id: "u-circ-03",
    name: "Enf. Larissa Nogueira",
    email: "circulante3@demo.hospital",
    role: "enfermagem_circulante",
    circulatingNurseId: "circ-03",
  },
  {
    id: "u-circ-04",
    name: "Enf. Diego Fontes",
    email: "circulante4@demo.hospital",
    role: "enfermagem_circulante",
    circulatingNurseId: "circ-04",
  },
  {
    id: "u-circ-05",
    name: "Enf. Camila Rocha",
    email: "circulante5@demo.hospital",
    role: "enfermagem_circulante",
    circulatingNurseId: "circ-05",
  },
  {
    id: "u-cir",
    name: "Dr. Rafael Moreira",
    email: "cirurgiao@demo.hospital",
    role: "cirurgiao",
    surgeonId: "cir-01",
  },
  {
    id: "u-cir2",
    name: "Dra. Helena Duarte",
    email: "cirurgiao2@demo.hospital",
    role: "cirurgiao",
    surgeonId: "cir-02",
  },
  {
    id: "u-ane",
    name: "Dra. Beatriz Sampaio",
    email: "anestesista@demo.hospital",
    role: "anestesista",
    anesthetistId: "ane-01",
  },
  {
    id: "u-ane2",
    name: "Dr. Eduardo Kato",
    email: "anestesista2@demo.hospital",
    role: "anestesista",
    anesthetistId: "ane-02",
  },
];
