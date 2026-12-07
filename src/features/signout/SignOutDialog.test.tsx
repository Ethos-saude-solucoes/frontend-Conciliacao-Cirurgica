import { MantineProvider } from "@mantine/core";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { User } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { SignOutDialog } from "./SignOutDialog";

const surgery = buildSeed().surgeries[0]!;
const nurse: User = {
  id: "nurse-signout",
  name: "Enfermeira",
  email: "nurse@example.com",
  role: "enfermagem_circulante",
};
const doctor: User = {
  id: "doctor-signout",
  name: "Dra. MÃ©dica",
  email: "doctor@example.com",
  role: "medico",
  surgeonId: surgery.surgeonId,
};
const mount = (user: User = nurse) =>
  render(
    <MantineProvider env="test">
      <SignOutDialog surgery={surgery} user={user} opened onClose={() => undefined} />
    </MantineProvider>,
  );

describe("Sign Out dialog", () => {
  it("renders all twelve nursing fields and does not show medical fields to nursing", () => {
    mount();
    [
      "Procedimento realizado",
      "Especialidade",
      "Contagem de compressas",
      "Contagem de gazes",
      "Fornecidas (gazes)",
      "Contagem de instrumentos",
      "Fornecidos (instrumentos)",
      "Curativos e dispositivos",
    ].forEach((label) => expect(screen.getByText(label)).toBeInTheDocument());
    expect(screen.getByLabelText(/Fornecidas.*gazes/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Breve descri/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Breve descri/)).toBeInTheDocument();
    expect(screen.getAllByLabelText(/instrumentos/).length).toBeGreaterThan(1);
    expect(
      screen.queryByText("SeÃ§Ã£o 3 â€” ConferÃªncia Final MÃ©dica das PeÃ§as AnatÃ´micas"),
    ).not.toBeInTheDocument();
  });

  it("shows medical users a read-only form without the medical confirmation section", () => {
    render(
      <MantineProvider env="test">
        <SignOutDialog
          surgery={buildSeed().surgeries[1]!}
          user={doctor}
          opened
          onClose={() => undefined}
        />
      </MantineProvider>,
    );
    expect(screen.getByLabelText("Procedimento realizado")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Baixar PDF/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Confer?ncia Final M?dica/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText("CRM")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Finalizar/ })).not.toBeInTheDocument();
  });

  it("adds up to fifteen pieces, displays the limit, disables addition and allows removal", () => {
    mount();
    const add = screen.getByRole("button", { name: /Adicionar Pe/ });
    for (let i = 0; i < 15; i++) fireEvent.click(add);
    expect(screen.getByText(/15\/15/)).toBeInTheDocument();
    expect(screen.getByText(/Limite institucional/)).toBeInTheDocument();
    expect(add).toBeDisabled();
    const first = (screen.getByText(/#01/).closest("div[style]") ??
      screen.getByText(/#01/).parentElement!) as HTMLElement;
    fireEvent.click(within(first).getByRole("button", { name: /Remover/ }));
    expect(screen.getByText(/14\/15/)).toBeInTheDocument();
    expect(add).toBeEnabled();
  }, 15000);

  it("makes a finalized form read-only and removes draft actions", async () => {
    const flowSurgery = buildSeed().surgeries[1]!;
    render(
      <MantineProvider env="test">
        <SignOutDialog surgery={flowSurgery} user={nurse} opened onClose={() => undefined} />
      </MantineProvider>,
    );
    fireEvent.change(screen.getByLabelText("Especialidade"), {
      target: { value: "Cirurgia Geral" },
    });
    screen
      .getAllByRole("radio")
      .filter((radio) => (radio as HTMLInputElement).value === "nao")
      .forEach((radio) => fireEvent.click(radio));
    fireEvent.click(screen.getByRole("button", { name: /Finalizar/ }));
    await screen.findByText(/Finalizado por/);
    expect(screen.getByLabelText("Especialidade")).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Salvar rascunho/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Finalizar/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Baixar PDF/ })).toBeInTheDocument();
  });
});
