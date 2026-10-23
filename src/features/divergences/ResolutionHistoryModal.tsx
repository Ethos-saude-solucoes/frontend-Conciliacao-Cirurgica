import { Modal, Stack, Text, Timeline, Group, Badge } from "@mantine/core";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import type { OriginalOccurrence, Resolution } from "@/domain/models/types";
import { divergenceBalance, resolutionsFor } from "@/domain/rules/divergence";
import { formatDateTime } from "@/shared/lib/format";
import { DivergenceBadge } from "@/shared/ui/StatusBadges";

export function ResolutionHistoryModal({
  occurrence,
  resolutions,
  onClose,
}: {
  occurrence: OriginalOccurrence | null;
  resolutions: readonly Resolution[];
  onClose: () => void;
}) {
  if (!occurrence) return <Modal opened={false} onClose={onClose} />;
  const list = resolutionsFor(occurrence.id, resolutions);
  const b = divergenceBalance(occurrence, resolutions);
  return (
    <Modal
      opened
      onClose={onClose}
      title={<Text fw={700}>Histórico de verificações · {occurrence.id}</Text>}
      size="lg"
      centered
    >
      <Stack>
        <Group justify="space-between">
          <Text fw={600}>{occurrence.itemName}</Text>
          <DivergenceBadge value={b.status} />
        </Group>
        <Timeline bulletSize={26} lineWidth={2} active={list.length}>
          <Timeline.Item
            bullet={<AlertTriangle size={14} />}
            color="red"
            title="Ocorrência original identificada"
          >
            <Text size="sm" c="dimmed">
              {formatDateTime(occurrence.occurredAt)} · Quantidade divergente:{" "}
              <b>{occurrence.originalQuantity}</b>
            </Text>
          </Timeline.Item>
          {list.map((r) => (
            <Timeline.Item
              key={r.id}
              bullet={<CheckCircle2 size={14} />}
              color="ethosGreen"
              title={`Verificação ${r.id} · ${r.quantity} unidade(s)`}
            >
              <Text size="sm">{r.justification}</Text>
              <Text size="xs" c="dimmed">
                {r.professional} · {formatDateTime(r.createdAt)}
              </Text>
            </Timeline.Item>
          ))}
        </Timeline>
        {list.length === 0 && (
          <Text size="sm" c="dimmed">
            Nenhuma verificação registrada até o momento.
          </Text>
        )}
        <Group gap="xs">
          <Badge color="gray">Original: {b.original}</Badge>
          <Badge color="ethosGreen">Verificada: {b.resolved}</Badge>
          <Badge color={b.pending ? "red" : "gray"}>Pendente: {b.pending}</Badge>
        </Group>
      </Stack>
    </Modal>
  );
}
