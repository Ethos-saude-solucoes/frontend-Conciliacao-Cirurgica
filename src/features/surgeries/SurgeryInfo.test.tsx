import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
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
