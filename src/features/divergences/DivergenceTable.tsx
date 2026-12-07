import { Badge, Button, Card, Group, Table, Text, Title } from "@mantine/core";
import { CheckSquare, History } from "lucide-react";
import { useState } from "react";
import { CATEGORY_LABEL, type OriginalOccurrence, type Resolution } from "@/domain/models/types";
import { divergenceBalance } from "@/domain/rules/divergence";
import { DivergenceBadge } from "@/shared/ui/StatusBadges";
import { EmptyState } from "@/shared/ui/States";
import { ResolutionHistoryModal } from "./ResolutionHistoryModal";
import { ResolutionModal } from "./ResolutionModal";

export function DivergenceTable({
  occurrences,
  resolutions,
  canResolve,
  professional,
  showHistory = true,
}: {
  occurrences: readonly OriginalOccurrence[];
  resolutions: readonly Resolution[];
  canResolve: boolean;
  showHistory?: boolean;
  professional?: string | undefined;
}) {
  const [resolving, setResolving] = useState<OriginalOccurrence | null>(null);
  const [history, setHistory] = useState<OriginalOccurrence | null>(null);

  return (
    <Card p={{ base: "md", sm: 22 }} style={{ minWidth: 0 }}>
      <Group justify="space-between" mb="sm">
        <Title order={5}>Divergências identificadas</Title>
        <Badge color={occurrences.length ? "red" : "gray"}>
          {occurrences.length} ocorrência(s)
        </Badge>
      </Group>
      {occurrences.length === 0 ? (
        <EmptyState
          title="Nenhuma divergência identificada"
          description="Não há ocorrências registradas para esta cirurgia."
        />
      ) : (
        <Table.ScrollContainer
          minWidth={720}
          style={{ border: "1px solid #E2E8F0", borderRadius: 12 }}
        >
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Ocorrência</Table.Th>
                <Table.Th>Item</Table.Th>
                <Table.Th>Categoria</Table.Th>
                <Table.Th ta="right">Pendente</Table.Th>
                <Table.Th>Situação</Table.Th>
                {(canResolve || showHistory) && <Table.Th ta="right">Ações</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {occurrences.map((o) => {
                const b = divergenceBalance(o, resolutions);
                return (
                  <Table.Tr key={o.id} className={b.pending > 0 ? "row-red" : "row-green"}>
                    <Table.Td fw={700}>{o.id}</Table.Td>
                    <Table.Td>{o.itemName}</Table.Td>
                    <Table.Td>{CATEGORY_LABEL[o.category]}</Table.Td>
                    <Table.Td ta="right">
                      <Text span fw={700} c={b.pending > 0 ? "red.7" : "dimmed"}>
                        {b.pending}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <DivergenceBadge value={b.status} />
                    </Table.Td>
                    {(canResolve || showHistory) && (
                      <Table.Td>
                        <Group gap={6} wrap="nowrap" justify="flex-end">
                          {showHistory && (
                            <Button
                              size="xs"
                              variant="default"
                              leftSection={<History size={14} />}
                              onClick={() => setHistory(o)}
                              aria-label={`Histórico de verificações de ${o.id}`}
                            >
                              Histórico
                            </Button>
                          )}
                          {canResolve && (
                            <Button
                              size="xs"
                              leftSection={<CheckSquare size={14} />}
                              disabled={b.pending === 0}
                              onClick={() => setResolving(o)}
                              aria-label={`Verificar ${o.id}`}
                            >
                              Verificar
                            </Button>
                          )}
                        </Group>
                      </Table.Td>
                    )}
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
      {canResolve && professional && (
        <ResolutionModal
          occurrence={resolving}
          resolutions={resolutions}
          professional={professional}
          onClose={() => setResolving(null)}
        />
      )}
      {showHistory && (
        <ResolutionHistoryModal
          occurrence={history}
          resolutions={resolutions}
          onClose={() => setHistory(null)}
        />
      )}
    </Card>
  );
}
