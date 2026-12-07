import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConsolidatedScanItem, Surgery } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import type { ClinicalWorkflowRepository } from "@/domain/repositories/ConciliationRepository";
import { MedicalNursingScansTable } from "./MedicalNursingScansTable";

const surgery: Surgery = buildSeed().surgeries[0]!;
const feed: ConsolidatedScanItem[] = [
  {
    surgeryId: surgery.id,
    itemId: "SCAN-ONLY-01",
    codigo: "SCAN-ONLY-01",
    nome: "Item exclusivo do feed de enfermagem",
    categoria: "material",
    quantidade: 2,
    unidadeMedida: "un",
    origem: "enfermagem",
    eventIds: ["event-nursing-1"],
    observations: [
      {
        id: "observation-1",
        surgeryId: surgery.id,
        itemId: "SCAN-ONLY-01",
        text: "Manter embalagem junto ao prontuário.",
        authorName: "Enf. Patrícia Lopes",
        authorRole: "enfermagem_circulante",
        createdAt: "2026-12-02T11:30:00.000Z",
      },
    ],
  },
  {
    surgeryId: surgery.id,
    itemId: "SCAN-ONLY-02",
    codigo: "SCAN-ONLY-02",
    nome: "Segundo item do feed",
    categoria: "medicamento",
    quantidade: 1,
    unidadeMedida: "amp",
    origem: "enfermagem",
    eventIds: ["event-nursing-2"],
    observations: [],
  },
];

function createRepository() {
  const base = createClinicalWorkflowRepository([surgery]);
  const getConsolidatedScans = vi.fn((surgeryId: string, origin: "enfermagem" | "anestesia") =>
    surgeryId === surgery.id && origin === "enfermagem" ? feed : [],
  );
  return {
    repository: { ...base, getConsolidatedScans } as ClinicalWorkflowRepository,
    getConsolidatedScans,
  };
}

function mount(repository = createRepository().repository, canCopy = true) {
  return render(
    <MantineProvider env="test">
      <MedicalNursingScansTable
        surgery={surgery}
        canCopy={canCopy}
        copyDisabledReason={canCopy ? null : "Conferência já finalizada."}
        repository={repository}
      />
    </MantineProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Medical nursing scan table", () => {
  it("uses consolidated nursing scans rather than static surgery items and shows complete read-only observations", () => {
    const { repository, getConsolidatedScans } = createRepository();
    mount(repository);

    expect(
      getConsolidatedScans.mock.calls.every(
        ([surgeryId, origin]) => surgeryId === surgery.id && origin === "enfermagem",
      ),
    ).toBe(true);
    expect(screen.getByText("Item exclusivo do feed de enfermagem")).toBeInTheDocument();
    expect(screen.queryByText(surgery.items[0]!.name)).not.toBeInTheDocument();
    expect(screen.getByText("Manter embalagem junto ao prontuário.")).toBeInTheDocument();
    expect(screen.getByText(/Enf\. Patrícia Lopes.*Enfermagem Circulante/)).toBeInTheDocument();
    expect(screen.getAllByText(/02\/12\/2026/).length).toBeGreaterThan(0);
    expect(screen.getByText("Nenhuma observação registrada")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /editar|excluir|adicionar observação/i }),
    ).not.toBeInTheDocument();

    ["Código/ID", "Nome", "Categoria", "Quantidade", "Unidade de medida", "Observações"].forEach(
      (heading) => {
        expect(
          screen.getByRole("columnheader", { name: new RegExp(heading, "i") }),
        ).toBeInTheDocument();
      },
    );
    expect(screen.getByRole("checkbox", { name: "Selecionar todos os itens" })).toBeInTheDocument();
  });

  it("distinguishes absent observations from a synchronization failure and keeps the last rows visible", async () => {
    mount();
    expect(screen.getByText("Nenhuma observação registrada")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Simular falha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /não foi possível atualizar.*observações/i,
    );
    expect(screen.getByText("Item exclusivo do feed de enfermagem")).toBeInTheDocument();
    expect(screen.getByText("Manter embalagem junto ao prontuário.")).toBeInTheDocument();
  });

  it("preserves selected item IDs during automatic refresh", async () => {
    vi.useFakeTimers();
    mount();
    const checkbox = screen.getByRole("checkbox", {
      name: "Selecionar Item exclusivo do feed de enfermagem",
    });
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(
      screen.getByRole("checkbox", { name: "Selecionar Item exclusivo do feed de enfermagem" }),
    ).toBeChecked();
    expect(screen.getByRole("button", { name: "Copiar selecionados (1)" })).toBeEnabled();
  });

  it("copies one item and multiple selected items using name, quantity, and unit", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    mount();

    fireEvent.click(
      screen.getByRole("button", { name: "Copiar item Item exclusivo do feed de enfermagem" }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("Item exclusivo do feed de enfermagem - 2 un"),
    );

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar Item exclusivo do feed de enfermagem" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Segundo item do feed" }));
    fireEvent.click(screen.getByRole("button", { name: "Copiar selecionados (2)" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(
        "Item exclusivo do feed de enfermagem - 2 un\nSegundo item do feed - 1 amp",
      ),
    );
  });

  it("disables selection and copy actions after the individual verification is finalized", () => {
    mount(undefined, false);
    expect(screen.getByRole("checkbox", { name: "Selecionar todos os itens" })).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Selecionar Item exclusivo do feed de enfermagem" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Copiar item Item exclusivo do feed de enfermagem" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copiar selecionados (0)" })).toBeDisabled();
    expect(screen.getByText("Manter embalagem junto ao prontuário.")).toBeInTheDocument();
  });
});
