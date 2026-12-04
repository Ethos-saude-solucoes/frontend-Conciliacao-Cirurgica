import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import type { NursingScanObservation } from "@/domain/models/types";
import { ItemsTable } from "./SurgeryInfo";

afterEach(cleanup);
const surgery = buildSeed().surgeries[0]!;
describe("Cópia dos itens", () => {
  it.each([true, false])("disponibilidade de cópia: %s", (enabled) => {
    const onCopy = vi.fn().mockResolvedValue(true);
    render(
      <MantineProvider env="test">
        <ItemsTable surgery={surgery} title="Materiais e medicamentos" copy={{ enabled, onCopy }} />
      </MantineProvider>,
    );
    const button = screen.getByRole("button", { name: `Copiar item ${surgery.items[0]!.name}` });
    if (enabled) {
      expect(button).toBeEnabled();
      fireEvent.click(button);
      expect(onCopy).toHaveBeenCalledWith(surgery.items[0]);
    } else {
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(onCopy).not.toHaveBeenCalled();
    }
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("observações de enfermagem na tabela médica", () => {
  it("renders only notes matching the current surgeryId and itemId, in chronological order", () => {
    const item = surgery.items[0]!;
    const observations: NursingScanObservation[] = [
      {
        id: "note-later",
        surgeryId: surgery.id,
        itemId: item.id,
        text: "Segunda observação",
        authorName: "Enfermeira Demo",
        authorRole: "enfermagem_circulante",
        createdAt: "2026-12-02T12:00:00.000Z",
      },
      {
        id: "note-other-item",
        surgeryId: surgery.id,
        itemId: "another-item",
        text: "Nota de outro material",
        authorName: "Enfermeira Demo",
        authorRole: "enfermagem_circulante",
        createdAt: "2026-12-02T09:00:00.000Z",
      },
      {
        id: "note-earlier",
        surgeryId: surgery.id,
        itemId: item.id,
        text: "Primeira observação",
        authorName: "Enfermeira Demo",
        authorRole: "chefia_enfermagem",
        createdAt: "2026-12-02T10:00:00.000Z",
      },
      {
        id: "note-other-surgery",
        surgeryId: "another-surgery",
        itemId: item.id,
        text: "Nota de outra cirurgia",
        authorName: "Enfermeira Demo",
        authorRole: "enfermagem_circulante",
        createdAt: "2026-12-02T08:00:00.000Z",
      },
    ];

    render(
      <MantineProvider env="test">
        <ItemsTable
          surgery={surgery}
          title="Materiais e medicamentos utilizados"
          observations={observations}
        />
      </MantineProvider>,
    );

    expect(screen.getByRole("columnheader", { name: "Observações" })).toBeInTheDocument();
    const itemRow = screen.getAllByRole("row").find((row) => row.textContent?.includes(item.name));
    expect(itemRow).toBeDefined();
    expect(itemRow).toHaveTextContent("Primeira observação");
    expect(itemRow).toHaveTextContent("Segunda observação");
    expect(itemRow!.textContent!.indexOf("Primeira observação")).toBeLessThan(
      itemRow!.textContent!.indexOf("Segunda observação"),
    );
    expect(itemRow).not.toHaveTextContent("Nota de outro material");
    expect(itemRow).not.toHaveTextContent("Nota de outra cirurgia");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
