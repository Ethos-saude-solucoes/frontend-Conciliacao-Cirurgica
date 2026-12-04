import { MantineProvider } from "@mantine/core";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { User } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import { TasySubmissionPanel } from "./TasySubmissionPanel";

const surgery = buildSeed().surgeries[0]!;
const nurse: User = {
  id: "nurse-tasy",
  name: "Enfermeira",
  email: "nurse@example.com",
  role: "enfermagem_circulante",
};
const doctor: User = {
  id: "doctor-tasy",
  name: "Médica",
  email: "doctor@example.com",
  role: "medico",
  surgeonId: surgery.surgeonId,
};
const mount = (user: User, repository = createClinicalWorkflowRepository([surgery])) =>
  render(
    <MantineProvider env="test">
      <TasySubmissionPanel surgery={surgery} user={user} workflowRepository={repository} />
    </MantineProvider>,
  );

describe("Tasy submission panel", () => {
  it("shows the initial state and blocks sending while the repository reports pending", async () => {
    const repository = createClinicalWorkflowRepository([surgery]);
    mount(nurse, repository);
    expect(screen.getByText("Não enviado")).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "Enviar para o Tasy" });
    expect(button).toBeEnabled();
    act(() =>
      repository.recordTasyTransition(surgery.id, "pendente", nurse.id, nurse.name, "Processing"),
    );
    expect(await screen.findAllByText("Pendente")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Enviar para o Tasy" })).toBeDisabled();
  });

  it("lets a physician view the status and history without simulation controls", () => {
    const repository = createClinicalWorkflowRepository([surgery]);
    repository.recordTasyTransition(surgery.id, "pendente", nurse.id, nurse.name, "Processing");
    repository.recordTasyTransition(surgery.id, "falha", nurse.id, nurse.name, "Timeout simulado");
    mount(doctor, repository);
    expect(screen.getAllByText("Falha")).toHaveLength(2);
    expect(screen.getAllByText("Timeout simulado")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Reenviar para o Tasy" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Desfecho da simulação")).not.toBeInTheDocument();
  });
});
