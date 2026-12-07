import { MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConsolidatedScanItem, ScanOrigin, Surgery } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import type { ClinicalWorkflowRepository } from "@/domain/repositories/ConciliationRepository";
import { AnesthesiaScansTable } from "./AnesthesiaScansTable";

const surgery: Surgery = buildSeed().surgeries[0]!;
const anesthesiaFeed: ConsolidatedScanItem[] = [
  {
    surgeryId: surgery.id,
    itemId: "AN-001",
    codigo: "AN-001",
    nome: "Item do feed anestésico",
    categoria: "medicamento",
    quantidade: 3,
    unidadeMedida: "amp",
    origem: "anestesia",
    eventIds: ["an-event-1", "an-event-2"],
    observations: [
      {
        id: "nursing-note",
        surgeryId: surgery.id,
        itemId: "AN-001",
        text: "Observação privada da enfermagem",
        authorName: "Enfermeira",
        authorRole: "enfermagem_circulante",
        createdAt: "2026-12-02T08:00:00.000Z",
      },
    ],
  },
  {
    surgeryId: surgery.id,
    itemId: "AN-002",
    codigo: "AN-002",
    nome: "Segundo item anestésico",
    categoria: "material",
    quantidade: 1,
    unidadeMedida: "un",
    origem: "anestesia",
    eventIds: ["an-event-3"],
    observations: [],
  },
];

function createFeedRepository() {
  const base = createClinicalWorkflowRepository([surgery]);
  const getConsolidatedScans = vi.fn((surgeryId: string, origin: ScanOrigin) =>
    surgeryId === surgery.id && origin === "anestesia" ? anesthesiaFeed : [],
  );
  return {
    repository: { ...base, getConsolidatedScans } as ClinicalWorkflowRepository,
    getConsolidatedScans,
  };
}

function mount(
  repository: ClinicalWorkflowRepository = createFeedRepository().repository,
  canCopy = true,
) {
  return render(
    <MantineProvider env="test">
      <>
        <Notifications />
        <AnesthesiaScansTable
          surgery={surgery}
          canCopy={canCopy}
          copyDisabledReason={canCopy ? null : "Conferência já finalizada."}
          repository={repository}
        />
      </>
    </MantineProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Anesthesia scans table", () => {
  it("reads only the linked surgery anesthesia feed and excludes nursing notes", () => {
    const { repository, getConsolidatedScans } = createFeedRepository();
    mount(repository);

    expect(
      getConsolidatedScans.mock.calls.every(
        ([surgeryId, origin]) => surgeryId === surgery.id && origin === "anestesia",
      ),
    ).toBe(true);
    expect(screen.getByText("Item do feed anestésico")).toBeInTheDocument();
    expect(screen.queryByText(surgery.items[0]!.name)).not.toBeInTheDocument();
    expect(screen.queryByText("Observação privada da enfermagem")).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Observações" })).not.toBeInTheDocument();
    ["Código/ID", "Nome", "Categoria", "Quantidade", "Unidade de medida", "Copiar"].forEach(
      (heading) => expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument(),
    );
    expect(screen.getByRole("checkbox", { name: "Selecionar todos os itens" })).toBeInTheDocument();
  });

  it("shows the last feed on sync failure and refreshes anesthesia quantities without losing selection", async () => {
    vi.useFakeTimers();
    const repository = createClinicalWorkflowRepository([surgery]);
    const before = repository.getScans(surgery.id, "anestesia").length;
    const initialQuantity = repository
      .getScans(surgery.id, "anestesia")
      .reduce((total, event) => total + event.quantidade, 0);
    mount(repository);
    expect(repository.getScans(surgery.id, "anestesia")).toHaveLength(before + 1);
    expect(screen.getByRole("button", { name: "Simular falha" })).toBeInTheDocument();

    const firstItem = repository.getConsolidatedScans(surgery.id, "anestesia")[0]!;
    const checkbox = screen.getByRole("checkbox", { name: `Selecionar ${firstItem.nome}` });
    fireEvent.click(checkbox);
    await act(async () => vi.advanceTimersByTimeAsync(10_000));

    expect(repository.getScans(surgery.id, "anestesia")).toHaveLength(before + 2);
    expect(
      repository
        .getScans(surgery.id, "anestesia")
        .reduce((total, event) => total + event.quantidade, 0),
    ).toBe(initialQuantity + 2);
    expect(screen.getByRole("checkbox", { name: `Selecionar ${firstItem.nome}` })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Simular falha" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/falha|não foi possível atualizar/i);
    expect(screen.getByRole("checkbox", { name: `Selecionar ${firstItem.nome}` })).toBeChecked();
  });

  it("copies one or multiple selected anesthesia items with visual feedback", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    mount();

    fireEvent.click(screen.getByRole("button", { name: "Copiar item Item do feed anestésico" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Item do feed anestésico - 3 amp"));

    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Item do feed anestésico" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Selecionar Segundo item anestésico" }));
    fireEvent.click(screen.getByRole("button", { name: "Copiar selecionados (2)" }));
    await waitFor(() =>
      expect(writeText).toHaveBeenLastCalledWith(
        "Item do feed anestésico - 3 amp\nSegundo item anestésico - 1 un",
      ),
    );
    expect(screen.getAllByText("Itens copiados").length).toBeGreaterThan(0);
  });

  it("blocks checkboxes, individual copy, and bulk copy after verification", () => {
    mount(undefined, false);
    expect(screen.getByRole("checkbox", { name: "Selecionar todos os itens" })).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "Selecionar Item do feed anestésico" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Copiar item Item do feed anestésico" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copiar selecionados (0)" })).toBeDisabled();
    expect(screen.getByText("Item do feed anestésico")).toBeInTheDocument();
  });
});
