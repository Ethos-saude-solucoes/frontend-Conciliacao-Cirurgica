import { Group, Table, UnstyledButton } from "@mantine/core";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";

export type SortState<K extends string> = { key: K; dir: "asc" | "desc" };

export function SortableTh<K extends string>({
  k,
  sort,
  onSort,
  children,
}: {
  k: K;
  sort: SortState<K>;
  onSort: (s: SortState<K>) => void;
  children: ReactNode;
}) {
  const active = sort.key === k;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <Table.Th
      className="sortable-th"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <UnstyledButton
        onClick={() => onSort({ key: k, dir: active && sort.dir === "asc" ? "desc" : "asc" })}
      >
        <Group gap={4} wrap="nowrap">
          {children}
          <Icon size={13} opacity={active ? 1 : 0.4} />
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
}
