import { MantineProvider } from "@mantine/core";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/domain/models/types";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { createClinicalWorkflowRepository } from "@/infrastructure/repositories/clinicalWorkflowRepository";
import { canViewNursingScans, NursingScansPanel } from "./NursingScansPanel";

const surgery = buildSeed().surgeries[0]!;
const nurse: User = {
  id: "nurse-scan",
  name: "Enfermeira Demo",
  email: "nurse-scan@example.com",
  role: "enfermagem_circulante",
};
const mount = (repository = createClinicalWorkflowRepository([surgery]), user: User = nurse) =>
  render(
    <MantineProvider env="test">
      <NursingScansPanel surgery={surgery} user={user} repository={repository} />
    </MantineProvider>,
  );

afterEach(() => vi.useRealTimers());

describe("Nursing scans consultation", () => {
  it("limits nursing scan visibility to nursing and surgical profiles", () => {
    expect(canViewNursingScans("anestesista")).toBe(false);
    expect(canViewNursingScans("enfermagem_circulante")).toBe(true);
    expect(canViewNursingScans("chefia_enfermagem")).toBe(true);
    expect(canViewNursingScans("cirurgiao")).toBe(true);
  });

  it("renders compact table rows without selection or copy actions", () => {
    mount();
    expect(screen.getByText("Bipagens da Enfermagem")).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    ["Item", "Categoria", "Quantidade", "Observação"].forEach((heading) =>
      expect(screen.getByRole("columnheader", { name: heading })).toBeInTheDocument(),
    );
    expect(screen.getAllByText(/ID:/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Nenhuma observa/).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Adicionar observa/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /copiar|excluir|finalizar/i }),
    ).not.toBeInTheDocument();
  });

  it("retains loaded rows on simulated sync failure and offers retry", async () => {
    mount();
    const rowCount = screen.getAllByRole("row").length;
    fireEvent.click(screen.getByRole("button", { name: "Simular falha" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/dados carregados continuam/i);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(rowCount);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("opens a modal for one item and appends observations with automatic metadata", () => {
    const repository = createClinicalWorkflowRepository([surgery], {
      now: () => "2026-12-02T12:30:00.000Z",
    });
    mount(repository);
    const itemRow = screen.getAllByRole("row")[1]!;
    fireEvent.click(within(itemRow).getByRole("button", { name: /Adicionar observa/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Observações do Item" })).toBeInTheDocument();
    expect(screen.getByText(/Nenhuma observação registrada para este item/)).toBeInTheDocument();

    const textarea = screen.getByLabelText("Nova observação");
    expect(textarea).toHaveAttribute("maxLength", "200");
    expect(screen.getByText("0/200 caracteres")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Registrar observação" });
    expect(submit).toBeDisabled();
    fireEvent.change(textarea, { target: { value: "   " } });
    expect(submit).toBeDisabled();
    fireEvent.change(textarea, { target: { value: "Material conferido" } });
    fireEvent.click(submit);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(itemRow).getByText("Material conferido")).toBeInTheDocument();
    expect(within(itemRow).getByText(/Enfermeira Demo.*Enfermagem Circulante/)).toBeInTheDocument();
    expect(within(itemRow).getByText(/02\/12\/2026/)).toBeInTheDocument();

    expect(screen.getAllByText("Material conferido")).toHaveLength(1);
    expect(screen.getAllByText(/Enfermeira Demo.*Enfermagem Circulante/)).toHaveLength(1);
    expect(screen.getAllByText(/02\/12\/2026/).length).toBeGreaterThan(0);
    expect(repository.getWorkflowSnapshot().scanObservations).toMatchObject([
      { text: "Material conferido", authorName: nurse.name, authorRole: nurse.role },
    ]);
    expect(within(itemRow).getByRole("button", { name: /Adicionar observa/ })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /editar|excluir|remover/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shares nursing observations with linked surgeons in read-only mode", () => {
    const repository = createClinicalWorkflowRepository([surgery]);
    repository.addNursingItemObservation({
      surgeryId: surgery.id,
      itemId: surgery.items[0]!.id,
      text: "Registrado pela circulante",
      authorName: nurse.name,
      authorRole: nurse.role,
    });
    const surgeon: User = {
      id: "u-cir",
      name: surgery.surgeonName,
      email: "cirurgiao@demo.hospital",
      role: "cirurgiao",
      surgeonId: surgery.surgeonId,
    };

    mount(repository, surgeon);
    expect(screen.getByText(surgery.items[0]!.name)).toBeInTheDocument();
    const firstRow = screen.getAllByRole("row")[1]!;
    fireEvent.click(within(firstRow).getByRole("button", { name: /ver observa/i }));
    expect(screen.getAllByText("Registrado pela circulante")).toHaveLength(2);
    expect(screen.queryByLabelText("Nova observação")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar observação" })).not.toBeInTheDocument();
  });

  it("keeps simulated quantities finite and stable across refresh cycles and remounts", async () => {
    vi.useFakeTimers();
    const repository = createClinicalWorkflowRepository([surgery]);
    const initialEventCount = repository.getScans(surgery.id, "enfermagem").length;
    const firstMount = mount(repository);
    expect(repository.getScans(surgery.id, "enfermagem")).toHaveLength(initialEventCount + 1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(repository.getScans(surgery.id, "enfermagem")).toHaveLength(initialEventCount + 3);
    firstMount.unmount();
    const afterRemount = repository.getScans(surgery.id, "enfermagem").length;
    mount(repository);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(repository.getScans(surgery.id, "enfermagem")).toHaveLength(afterRemount);
    expect(
      new Set(repository.getScans(surgery.id, "enfermagem").map((event) => event.id)).size,
    ).toBe(afterRemount);
    const rows = repository.getConsolidatedScans(surgery.id, "enfermagem");
    expect(new Set(rows.map((item) => item.itemId)).size).toBe(rows.length);
    expect(screen.getAllByRole("row")).toHaveLength(rows.length + 1);
  });
});
