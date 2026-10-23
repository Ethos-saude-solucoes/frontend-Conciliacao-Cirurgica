import { compareValues } from "@/shared/lib/sort";
import {
  Button,
  Card,
  Group,
  Pagination,
  Select,
  SimpleGrid,
  Table,
  Text,
  TextInput,
  Badge,
} from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { Eye, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  operationalIndicator,
  pendingDivergenceCount,
  OPERATIONAL_LABEL,
  OPERATIONAL_TONE,
  type OperationalIndicator,
} from "@/domain/rules/surgery";
import { BrDateInput } from "@/shared/ui/BrDateInput";
import { useConciliation } from "@/infrastructure/repositories";
import { formatDateTime, uniqueSorted } from "@/shared/lib/format";
import { OperationalBadge } from "@/shared/ui/StatusBadges";
import { SortableTh, type SortState } from "@/shared/ui/SortableTh";
import { EmptyState } from "@/shared/ui/States";

type Key =
  | "code"
  | "procedure"
  | "scheduledAt"
  | "surgeonName"
  | "nurseName"
  | "room"
  | "indicator"
  | "pending";
const PAGE = 12;

export function SurgeryList() {
  const { surgeries, occurrences, resolutions } = useConciliation();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [room, setRoom] = useState<string | null>(null);
  const [surgeon, setSurgeon] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [sort, setSort] = useState<SortState<Key>>({ key: "scheduledAt", dir: "desc" });
  const [page, setPage] = useState(1);

  const rows = useMemo(
    () =>
      surgeries.map((s) => ({
        s,
        indicator: operationalIndicator(s, occurrences, resolutions),
        pending: pendingDivergenceCount(s.id, occurrences, resolutions),
        total: occurrences.filter((o) => o.surgeryId === s.id).length,
      })),
    [surgeries, occurrences, resolutions],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const order: Record<OperationalIndicator, number> = { pending: 0, clear: 1, neutral: 2 };
    return rows
      .filter(({ s, indicator }) => {
        const day = s.scheduledAt.slice(0, 10);
        if (
          term &&
          !`${s.code} ${s.procedure} ${s.surgeonName} ${s.nurseName}`.toLowerCase().includes(term)
        )
          return false;
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (room && s.room !== room) return false;
        if (surgeon && s.surgeonName !== surgeon) return false;
        if (status && indicator !== status) return false;
        return true;
      })
      .sort((a, b) => {
        const v = (r: typeof a) =>
          sort.key === "indicator"
            ? order[r.indicator]
            : sort.key === "pending"
              ? r.pending
              : r.s[sort.key];
        return compareValues(v(a), v(b), sort.dir);
      });
  }, [rows, q, from, to, room, surgeon, status, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE, current * PAGE);
  const reset = () => {
    setQ("");
    setFrom("");
    setTo("");
    setRoom(null);
    setSurgeon(null);
    setStatus(null);
    setPage(1);
  };
  const onFilter =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <Card p={{ base: "md", sm: 22 }} style={{ minWidth: 0 }}>
      <div className="list-filters">
        <SimpleGrid cols={{ base: 1, xs: 2, md: 3, xl: 6 }} spacing="md" verticalSpacing="sm">
          <TextInput
            label="Buscar"
            placeholder="Código, procedimento..."
            leftSection={<Search size={14} />}
            value={q}
            onChange={(e) => onFilter(setQ)(e.currentTarget.value)}
          />
          <BrDateInput label="De" value={from} onChange={onFilter(setFrom)} />
          <BrDateInput label="Até" value={to} onChange={onFilter(setTo)} />
          <Select
            label="Sala"
            placeholder="Todas"
            clearable
            data={uniqueSorted(surgeries.map((s) => s.room))}
            value={room}
            onChange={onFilter(setRoom)}
          />
          <Select
            label="Cirurgião"
            placeholder="Todos"
            clearable
            data={uniqueSorted(surgeries.map((s) => s.surgeonName))}
            value={surgeon}
            onChange={onFilter(setSurgeon)}
          />
          <Select
            label="Situação"
            placeholder="Todas"
            clearable
            data={(Object.keys(OPERATIONAL_LABEL) as OperationalIndicator[]).map((k) => ({
              value: k,
              label: OPERATIONAL_LABEL[k],
            }))}
            value={status}
            onChange={onFilter(setStatus)}
          />
        </SimpleGrid>
        <Group justify="space-between" mt="sm">
          <Text size="sm" c="dimmed">
            {filtered.length} cirurgia(s) encontrada(s)
          </Text>
          <Button variant="subtle" size="xs" leftSection={<X size={14} />} onClick={reset}>
            Limpar filtros
          </Button>
        </Group>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Nenhuma cirurgia encontrada"
          description="Ajuste os filtros para ver outros resultados."
        />
      ) : (
        <Table.ScrollContainer
          minWidth={1080}
          mt="md"
          style={{ border: "1px solid #E2E8F0", borderRadius: 12 }}
        >
          <Table striped={false}>
            <Table.Thead>
              <Table.Tr>
                <SortableTh k="code" sort={sort} onSort={setSort}>
                  Código
                </SortableTh>
                <SortableTh k="procedure" sort={sort} onSort={setSort}>
                  Procedimento
                </SortableTh>
                <SortableTh k="scheduledAt" sort={sort} onSort={setSort}>
                  Data e horário
                </SortableTh>
                <SortableTh k="surgeonName" sort={sort} onSort={setSort}>
                  Cirurgião
                </SortableTh>
                <SortableTh k="nurseName" sort={sort} onSort={setSort}>
                  Enfermagem
                </SortableTh>
                <SortableTh k="room" sort={sort} onSort={setSort}>
                  Sala
                </SortableTh>
                <SortableTh k="indicator" sort={sort} onSort={setSort}>
                  Situação
                </SortableTh>
                <SortableTh k="pending" sort={sort} onSort={setSort}>
                  Divergências
                </SortableTh>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visible.map(({ s, indicator, pending, total }) => (
                <Table.Tr key={s.id} className={`row-${OPERATIONAL_TONE[indicator]}`}>
                  <Table.Td fw={700} c="ethos.9">
                    {s.code}
                  </Table.Td>
                  <Table.Td>{s.procedure}</Table.Td>
                  <Table.Td>{formatDateTime(s.scheduledAt)}</Table.Td>
                  <Table.Td>{s.surgeonName}</Table.Td>
                  <Table.Td>{s.nurseName}</Table.Td>
                  <Table.Td>{s.room}</Table.Td>
                  <Table.Td>
                    <OperationalBadge value={indicator} />
                  </Table.Td>
                  <Table.Td>
                    {total === 0 ? (
                      <Text size="sm" c="dimmed">
                        —
                      </Text>
                    ) : (
                      <Badge
                        color={pending > 0 ? "red" : "gray"}
                        variant={pending > 0 ? "filled" : "light"}
                      >
                        {pending} pendente(s) de {total}
                      </Badge>
                    )}
                  </Table.Td>
                  <Table.Td style={{ whiteSpace: "nowrap" }}>
                    <Button
                      renderRoot={(props) => (
                        <Link to="/cirurgias/$id" params={{ id: s.id }} {...props} />
                      )}
                      size="xs"
                      variant="light"
                      leftSection={<Eye size={14} />}
                    >
                      Detalhes
                    </Button>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      <Group justify="flex-end" pt="md">
        <Pagination total={pages} value={current} onChange={setPage} size="sm" />
      </Group>
    </Card>
  );
}
