import type { User } from "@/domain/models/types";

/** Fictitious demo accounts. Not real credentials. */
export const DEMO_PASSWORD = "demo1234";

export const DEMO_USERS: User[] = [
  { id: "u-farm", name: "Ana Ribeiro", email: "farmacia@demo.hospital", role: "farmacia" },
  { id: "u-chef", name: "Carla Mendes", email: "chefia@demo.hospital", role: "chefia" },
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
