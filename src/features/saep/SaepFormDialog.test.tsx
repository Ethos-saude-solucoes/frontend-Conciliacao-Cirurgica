import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import type { User } from "@/domain/models/types";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import { SaepFormDialog } from "./SaepFormDialog";

const surgery = buildSeed().surgeries[0]!;
const user: User = { id: "nurse", name: "Enfermeira", email: "nurse@example.com", role: "enfermagem_circulante" };
const renderDialog = () => render(<MantineProvider env="test"><SaepFormDialog surgery={surgery} user={user} opened onClose={() => undefined} /></MantineProvider>);

describe("SAEP form", () => {
  it("renders all six sections and their 31 institutional fields", () => {
    renderDialog();
    ["1. Identificação", "2. Check-in Centro Cirúrgico", "3. Perioperatório", "4. Espécimes Cirúrgicos", "5. Destino do Paciente", "6. Anotação de Enfermagem"].forEach((section) => expect(screen.getByText(section)).toBeInTheDocument());
    ["Etiqueta/Paciente", "Data (DD/MM/AAAA)", "Itens verificados no check-in", "Cirurgia proposta", "Alergia", "Horário de chegada (HH:MM)", "Chegada na sala (HH:MM)", "Início da anestesia (HH:MM)", "Início da cirurgia (HH:MM)", "Término da cirurgia (HH:MM)", "Término da anestesia (HH:MM)", "Anestesista", "Tipo de anestesia", "Cirurgia realizada", "Número da sala", "Cirurgião(a)", "Residente", "Circulante", "Enfermeiro(a)", "Espécimes enviados", "Destino do paciente", "Saída da sala (HH:MM)", "Anestesia", "AVP", "Curativos", "Dispositivos"].forEach((label) => expect(screen.getByText(label)).toBeInTheDocument());
  });

  it("shows allergy, other anesthesia and specimen quantity fields conditionally", async () => {
    renderDialog();
    expect(screen.queryByLabelText("Qual alergia?")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Alergia", { selector: "input" }));
    await waitFor(() => expect(screen.getByText("Qual alergia?")).toBeInTheDocument());
    fireEvent.click(screen.getByLabelText("Outra", { selector: "input" }));
    expect(screen.getByText("Outro tipo de anestesia")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Anatomopatológico", { selector: "input" }));
    expect(screen.getByText("Quantidade de peças anatomopatológicas")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Congelação", { selector: "input" }));
    expect(screen.getByText("Quantidade de peças para congelação")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Cultura", { selector: "input" }));
    expect(screen.getByText("Quantidade de amostras para cultura")).toBeInTheDocument();
  });

  it("masks date and time input to digits and their institutional formats", () => {
    renderDialog();
    const date = screen.getByPlaceholderText("DD/MM/AAAA");
    const time = screen.getAllByPlaceholderText("HH:MM")[0]!;
    fireEvent.change(date, { target: { value: "ab12032026xyz" } });
    fireEvent.change(time, { target: { value: "0a945x" } });
    expect(date).toHaveValue("12/03/2026");
    expect(time).toHaveValue("09:45");
  });

  it("saves an incomplete draft and closes the dialog automatically", async () => {
    const draftSurgery = { ...surgery, id: `saep-draft-${Date.now()}` };
    const saveDraft = vi
      .spyOn(clinicalWorkflowRepository, "saveSaepDraft")
      .mockImplementation((form) => form);
    const onClose = vi.fn();
    render(
      <MantineProvider env="test">
        <SaepFormDialog surgery={draftSurgery} user={user} opened onClose={onClose} />
      </MantineProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: /salvar rascunho/i }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(saveDraft).toHaveBeenCalledWith(expect.objectContaining({
      surgeryId: draftSurgery.id,
      status: "nao_iniciado",
    }), user.id);
    saveDraft.mockRestore();
  });
});
