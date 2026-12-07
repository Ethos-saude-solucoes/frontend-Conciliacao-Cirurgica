import { compareValues } from "@/shared/lib/sort";
import { createFileRoute } from "@tanstack/react-router";
import { Card, Group, Pagination, Table, Text } from "@mantine/core";
import { useMemo, useState } from "react";
import { CATEGORY_LABEL, type OriginalOccurrence } from "@/domain/models/types";
import { filterOccurrences, type DashboardFilters } from "@/domain/rules/analytics";
import { AnalyticsFilters } from "@/features/dashboard/AnalyticsFilters";
import { useConciliation } from "@/infrastructure/repositories";
import { formatDateTime } from "@/shared/lib/format";
import { PageHeader } from "@/shared/ui/PageHeader";
import { SortableTh, type SortState } from "@/shared/ui/SortableTh";
import { EmptyState, RoleGate } from "@/shared/ui/States";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({
    meta: [
      { title: "Histórico analítico · Conciliação Cirúrgica" },
      { name: "description", content: "Exploração das ocorrências originais de divergência." },
      { property: "og:title", content: "Histórico analítico · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Exploração das ocorrências originais de divergência.",
      },
    ],
  }),
  component: () => (
    <RoleGate allow={["chefia"]}>
      <HistoryPage />
    </RoleGate>
  ),
});

type Key = keyof Pick<
  OriginalOccurrence,
  | "id"
  | "occurredAt"
  | "surgeryCode"
  | "surgeryType"
  | "surgeonName"
  | "nurseName"
  | "room"
  | "itemName"
  | "category"
  | "originalQuantity"
>;
const PAGE = 15;

function HistoryPage() {
  const { occurrences } = useConciliation();
  const [filters, setFilters] = useState<DashboardFilters>({});
  const [sort, setSort] = useState<SortState<Key>>({ key: "occurredAt", dir: "desc" });
  const [page, setPage] = useState(1);

  const list = useMemo(
    () =>
      filterOccurrences(occurrences, filters).sort((a, b) =>
        compareValues(a[sort.key], b[sort.key], sort.dir),
      ),
    [occurrences, filters, sort],
  );
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const current = Math.min(page, pages);
  const th = (k: Key, label: string) => (
    <SortableTh k={k} sort={sort} onSort={setSort}>
      {label}
    </SortableTh>
  );

  return (
    <>
      <PageHeader
        eyebrow="Analítico"
        title="Histórico de ocorrências originais"
        description="Registros conforme identificados originalmente. Verificações operacionais ficam no detalhamento de cada divergência."
      />
      <AnalyticsFilters
        onReset={() => setSort({ key: "occurredAt", dir: "desc" })}
        value={filters}
        onChange={(f) => {
          setFilters(f);
          setPage(1);
        }}
      />
      <Card p={0}>
        {list.length === 0 ? (
          <EmptyState title="Nenhuma ocorrência encontrada" />
        ) : (
          <Table.ScrollContainer minWidth={1100}>
            <Table>
              <Table.Thead>
                <Table.Tr>
                  {th("id", "Ocorrência")}
                  {th("occurredAt", "Data original")}
                  {th("surgeryCode", "Cirurgia")}
                  {th("surgeryType", "Procedimento")}
                  {th("surgeonName", "Cirurgião")}
                  {th("nurseName", "Enfermagem")}
                  {th("room", "Sala")}
                  {th("itemName", "Item")}
                  {th("category", "Categoria")}
                  {th("originalQuantity", "Qtd. original")}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {list.slice((current - 1) * PAGE, current * PAGE).map((o) => (
                  <Table.Tr key={o.id}>
                    <Table.Td fw={700}>{o.id}</Table.Td>
                    <Table.Td>{formatDateTime(o.occurredAt)}</Table.Td>
                    <Table.Td>{o.surgeryCode}</Table.Td>
                    <Table.Td>{o.surgeryType}</Table.Td>
                    <Table.Td>{o.surgeonName}</Table.Td>
                    <Table.Td>{o.nurseName}</Table.Td>
                    <Table.Td>{o.room}</Table.Td>
                    <Table.Td>{o.itemName}</Table.Td>
                    <Table.Td>{CATEGORY_LABEL[o.category]}</Table.Td>
                    <Table.Td ta="right" fw={600}>
                      {o.originalQuantity}
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        <Group justify="space-between" p="md">
          <Text size="sm" c="dimmed">
            {list.length} ocorrência(s)
          </Text>
          <Pagination total={pages} value={current} onChange={setPage} size="sm" />
        </Group>
      </Card>
    </>
  );
}
