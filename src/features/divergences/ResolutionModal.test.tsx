import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { ResolutionModal } from "./ResolutionModal";

const { addResolution } = vi.hoisted(() => ({ addResolution: vi.fn() }));
vi.mock("@/infrastructure/repositories", () => ({ repository: { addResolution } }));
vi.mock("@mantine/notifications", () => ({ notifications: { show: vi.fn() } }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const occurrence = {
  ...buildSeed().occurrences[0]!,
  originalQuantity: 5,
  requiresVerificationObservation: true,
};
function open(required = true) {
  const onClose = vi.fn();
  render(
    <MantineProvider env="test">
      <ResolutionModal
        occurrence={{ ...occurrence, requiresVerificationObservation: required }}
        resolutions={[]}
        professional="Farmácia fictícia"
        onClose={onClose}
      />
    </MantineProvider>,
  );
  return onClose;
}
describe("Modal de verificação", () => {
  it("abre com campos simplificados, valida observação e registra a quantidade", async () => {
    const close = open();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByLabelText(/responsável/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Registrar verificação" }));
    expect(
      await screen.findByText("A observação é obrigatória para este item."),
    ).toBeInTheDocument();
    expect(addResolution).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: /Observação/ }), {
      target: { value: "Conferido" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Registrar verificação" }));
    expect(addResolution).toHaveBeenCalledWith(
      expect.objectContaining({
        quantity: 1,
        justification: "Conferido",
        professional: "Farmácia fictícia",
      }),
    );
    expect(close).toHaveBeenCalledOnce();
  });
  it("permite observação opcional e fechar sem registrar", () => {
    const close = open(false);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(close).toHaveBeenCalledOnce();
    expect(addResolution).not.toHaveBeenCalled();
  });
  it("exibe erro do repositório e mantém o formulário aberto", async () => {
    const close = open(false);
    addResolution.mockImplementationOnce(() => {
      throw new Error("Saldo atualizado");
    });
    fireEvent.click(screen.getByRole("button", { name: "Registrar verificação" }));
    await waitFor(() => expect(addResolution).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
  });
});
