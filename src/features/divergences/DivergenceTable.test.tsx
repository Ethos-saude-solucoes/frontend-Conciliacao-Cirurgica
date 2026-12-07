import { MantineProvider } from "@mantine/core";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSeed } from "@/infrastructure/mocks/seed";
import { DivergenceTable } from "./DivergenceTable";

vi.mock("./ResolutionHistoryModal", () => ({ ResolutionHistoryModal: () => null }));
vi.mock("./ResolutionModal", () => ({ ResolutionModal: () => null }));
afterEach(cleanup);

describe("Divergence consultation", () => {
  it("shows original divergence details without operational actions for clinical profiles", () => {
    const occurrence = buildSeed().occurrences[0]!;
    render(
      <MantineProvider env="test">
        <DivergenceTable
          occurrences={[occurrence]}
          resolutions={[]}
          canResolve={false}
          showHistory={false}
        />
      </MantineProvider>,
    );
    expect(screen.getByText(occurrence.itemName)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
  });
});
