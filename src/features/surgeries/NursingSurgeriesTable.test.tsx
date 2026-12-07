import { MantineProvider } from "@mantine/core";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { NursingSurgeriesTable } from "./NursingSurgeriesTable";

describe("Nursing surgeries table", () => {
  it("shows surgery situation without the divergences column", () => {
    const surgery = buildSeed().surgeries[0]!;
    render(
      <MantineProvider env="test">
        <NursingSurgeriesTable
          surgeries={[surgery]}
          renderAction={() => <button>Ver detalhes</button>}
        />
      </MantineProvider>,
    );

    expect(screen.getByRole("columnheader", { name: "Situação" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Divergências" })).not.toBeInTheDocument();
    expect(screen.getByText(surgery.performed ? "REALIZADA" : "NÃO REALIZADA")).toBeInTheDocument();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Código",
      "Procedimento",
      "Data e horário",
      "Sala",
      "Situação",
      "Ação",
    ]);
  });
});
