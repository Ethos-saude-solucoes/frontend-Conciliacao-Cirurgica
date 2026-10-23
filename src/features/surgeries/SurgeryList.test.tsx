import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { SurgeryList } from "./SurgeryList";

vi.mock("@/infrastructure/repositories", async () => {
  const { buildSeed } = await import("@/infrastructure/mocks/seed");
  const seed = buildSeed();
  return { useConciliation: () => ({ ...seed, surgeries: seed.surgeries.slice(0, 2) }) };
});
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    to: string;
    params?: { id: string };
    children: ReactNode;
  }) => (
    <a href={to.replace("$id", params?.id ?? "")} {...props}>
      {children}
    </a>
  ),
}));
afterEach(cleanup);

describe("Lista geral de cirurgias", () => {
  it("pesquisa, mostra ausência de dados e limpa filtros", () => {
    render(
      <MantineProvider env="test">
        <SurgeryList />
      </MantineProvider>,
    );
    expect(screen.getByText("2 cirurgia(s) encontrada(s)")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Detalhes" })).toHaveLength(2);
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar" }), {
      target: { value: "CC-2026-0001" },
    });
    expect(screen.getByText("1 cirurgia(s) encontrada(s)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Detalhes" })).toHaveAttribute(
      "href",
      "/cirurgias/cx-0001",
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar" }), {
      target: { value: "inexistente" },
    });
    expect(screen.getByText("Nenhuma cirurgia encontrada")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByText("2 cirurgia(s) encontrada(s)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Código" })).toBeInTheDocument();
  });
});
