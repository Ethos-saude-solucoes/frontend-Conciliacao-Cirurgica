import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Badge,
  Button,
  Card,
  Group,
  Pagination,
  SimpleGrid,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { ClipboardCheck, Eye, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import {
  isSurgeryLinkedToUser,
  pendingDivergenceCount,
  professionalIdOf,
  surgeonState,
  SURGEON_TONE,
} from "@/domain/rules/surgery";
import { isClinicalRole, ROLE_LABEL } from "@/domain/models/types";
import { useSession } from "@/features/auth/session";
import { useConciliation } from "@/infrastructure/repositories";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { BrDateInput } from "@/shared/ui/BrDateInput";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, RoleGate } from "@/shared/ui/States";
import { SurgeonStateBadge } from "@/shared/ui/StatusBadges";
import { SortableTh, type SortState } from "@/shared/ui/SortableTh";
import { compareValues } from "@/shared/lib/sort";
import { NursingSurgeriesTable } from "@/features/surgeries/NursingSurgeriesTable";

export const Route = createFileRoute("/_authenticated/minhas-cirurgias")({
  head: () => ({
    meta: [
      { title: "Minhas cirurgias · Conciliação Cirúrgica" },
      {
        name: "description",
        content:
          "Cirurgias vinculadas ao profissional médico ou anestesista e situação da conferência.",
      },
      { property: "og:title", content: "Minhas cirurgias · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content:
          "Cirurgias vinculadas ao profissional médico ou anestesista e situação da conferência.",
      },
    ],
  }),
  component: () => (
    <RoleGate
      allow={["medico", "cirurgiao", "anestesista", "enfermagem_circulante", "chefia_enfermagem"]}
    >
      <MySurgeries />
    </RoleGate>
  ),
});

const PAGE = 12;

function MySurgeries() {
  const user = useSession();
  const { surgeries, occurrences, resolutions, verifications } = useConciliation();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortState<"scheduledAt" | "pending">>({
    key: "scheduledAt",
    dir: "desc",
  });

  const role = user?.role ?? "medico";
  const clinicalRole = user && isClinicalRole(user.role) ? user.role : undefined;
  const isCirculatingNurse = user?.role === "enfermagem_circulante";
  const isNursingProfile = isCirculatingNurse || user?.role === "chefia_enfermagem";
  const pid = professionalIdOf(user);
  // Only surgeries linked to the signed-in professional, in their own role.
  const mine = useMemo(
    () =>
      surgeries
        .filter((s) => user !== null && isSurgeryLinkedToUser(s, user))
        .map((s) => ({
          s,
          state:
            clinicalRole && pid
              ? surgeonState(s, occurrences, resolutions, verifications, clinicalRole, pid)
              : undefined,
          pending: pendingDivergenceCount(s.id, occurrences, resolutions),
          total: occurrences.filter((o) => o.surgeryId === s.id).length,
        }))
        .sort((a, b) => b.s.scheduledAt.localeCompare(a.s.scheduledAt)),
    [surgeries, occurrences, resolutions, verifications, user, clinicalRole, pid],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return mine
      .filter(({ s }) => {
        const day = s.scheduledAt.slice(0, 10);
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (!term) return true;
        const hay =
          `${s.code} ${s.procedure} ${s.patientName} ${formatDate(s.patientBirthDate)} ${s.patientBirthDate}`.toLowerCase();
        return hay.includes(term);
      })
      .sort((a, b) => {
        const result = compareValues(
          sort.key === "pending" ? a.pending : a.s.scheduledAt,
          sort.key === "pending" ? b.pending : b.s.scheduledAt,
          sort.dir,
        );
        return result || b.s.scheduledAt.localeCompare(a.s.scheduledAt);
      });
  }, [mine, q, from, to, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * PAGE, current * PAGE);
  const onFilter =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setPage(1);
    };

  return (
    <>
      <PageHeader
        eyebrow={ROLE_LABEL[role]}
        title="Minhas cirurgias"
        description={
          isCirculatingNurse
            ? "Acesse somente cirurgias vinculadas ao seu cadastro e os registros assistenciais."
            : "Consulte seus procedimentos e realize a conferencia dos materiais utilizados."
        }
      />
      <Card p={{ base: "md", sm: 22 }} style={{ minWidth: 0 }}>
        <div className="list-filters">
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing="md">
            <TextInput
              label="Buscar"
              placeholder="Código, procedimento, paciente ou nascimento"
              leftSection={<Search size={14} />}
              value={q}
              onChange={(e) => onFilter(setQ)(e.currentTarget.value)}
              className="surgery-search"
            />
            <BrDateInput label="De" value={from} onChange={onFilter(setFrom)} />
            <BrDateInput label="Até" value={to} onChange={onFilter(setTo)} />
          </SimpleGrid>
          <Group justify="space-between" mt="sm">
            <Text size="sm" c="dimmed">
              {filtered.length} cirurgia(s) encontrada(s)
            </Text>
            <Button
              variant="subtle"
              size="xs"
              leftSection={<X size={14} />}
              onClick={() => {
                setSort({ key: "scheduledAt", dir: "desc" });
                setQ("");
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              Limpar filtros
            </Button>
          </Group>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            title="Nenhuma cirurgia encontrada"
            description="Ajuste a pesquisa ou o período."
          />
        ) : isNursingProfile ? (
          <NursingSurgeriesTable
            surgeries={visible.map(({ s }) => s)}
            renderAction={(surgery) => (
              <Button
                renderRoot={(props) => (
                  <Link to="/cirurgias/$id" params={{ id: surgery.id }} {...props} />
                )}
                size="xs"
                w={132}
                variant="light"
                color="ethos"
                leftSection={<Eye size={14} />}
              >
                Ver detalhes
              </Button>
            )}
          />
        ) : (
          <Table.ScrollContainer
            minWidth={900}
            mt="md"
            style={{ border: "1px solid #E2E8F0", borderRadius: 12 }}
          >
            <Table>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Código</Table.Th>
                  <Table.Th>Procedimento</Table.Th>
                  <Table.Th>Data e horário</Table.Th>
                  <Table.Th>Sala</Table.Th>
                  {!isCirculatingNurse && <Table.Th>Situacao</Table.Th>}
                  {!isCirculatingNurse && (
                    <SortableTh
                      k="pending"
                      sort={sort}
                      onSort={(next) => {
                        setSort(next);
                        setPage(1);
                      }}
                    >
                      Divergencias
                    </SortableTh>
                  )}
                  <Table.Th>Ação</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {visible.map(({ s, state, pending, total }) => (
                  <Table.Tr
                    key={s.id}
                    {...(state ? { className: `row-${SURGEON_TONE[state]}` } : {})}
                  >
                    <Table.Td fw={700} c="ethos.9">
                      {s.code}
                    </Table.Td>
                    <Table.Td>{s.procedure}</Table.Td>
                    <Table.Td>{formatDateTime(s.scheduledAt)}</Table.Td>
                    <Table.Td>{s.room}</Table.Td>
                    {!isCirculatingNurse && (
                      <>
                        <Table.Td>{state && <SurgeonStateBadge value={state} />}</Table.Td>
                        <Table.Td>
                          {total === 0 ? (
                            <Text size="sm" c="dimmed">
                              -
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
                      </>
                    )}
                    <Table.Td style={{ whiteSpace: "nowrap" }}>
                      <Button
                        renderRoot={(props) => (
                          <Link
                            to={
                              !isCirculatingNurse && pending === 0
                                ? "/conferencia/$id"
                                : "/cirurgias/$id"
                            }
                            params={{ id: s.id }}
                            {...props}
                          />
                        )}
                        size="xs"
                        w={132}
                        variant={state === "awaiting_verification" ? "filled" : "light"}
                        color={state === "awaiting_verification" ? "yellow" : "ethos"}
                        leftSection={
                          state === "awaiting_verification" ? (
                            <ClipboardCheck size={14} />
                          ) : (
                            <Eye size={14} />
                          )
                        }
                      >
                        {state === "awaiting_verification" ? "Conferir" : "Ver detalhes"}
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
    </>
  );
}
