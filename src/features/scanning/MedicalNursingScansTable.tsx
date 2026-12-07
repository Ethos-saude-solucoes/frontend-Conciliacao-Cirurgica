import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Alert, Badge, Button, Card, Group, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { formatSelectedItems } from "@/domain/rules/surgery";
import type { Surgery, UsedItem } from "@/domain/models/types";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import type { ClinicalWorkflowRepository } from "@/domain/repositories/ConciliationRepository";
import { ItemsTable } from "@/features/surgeries/SurgeryInfo";

const REFRESH_INTERVAL_MS = 10_000;

function formatSyncTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

export function MedicalNursingScansTable({
  surgery,
  canCopy,
  copyDisabledReason,
  repository = clinicalWorkflowRepository,
}: {
  surgery: Surgery;
  canCopy: boolean;
  copyDisabledReason: string | null;
  repository?: ClinicalWorkflowRepository;
}) {
  useSyncExternalStore(
    repository.subscribeWorkflow,
    repository.getWorkflowSnapshot,
    repository.getWorkflowSnapshot,
  );
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [lastSyncedAt, setLastSyncedAt] = useState<string>();
  const [syncError, setSyncError] = useState("");
  const consolidated = repository.getConsolidatedScans(surgery.id, "enfermagem");
  const items: UsedItem[] = useMemo(
    () =>
      consolidated.map((scan) => ({
        id: scan.itemId,
        name: scan.nome,
        category: scan.categoria,
        quantity: scan.quantidade,
        unit: scan.unidadeMedida,
        requiresVerificationObservation: false,
      })),
    [consolidated],
  );
  const observations = useMemo(
    () => consolidated.flatMap((scan) => scan.observations),
    [consolidated],
  );

  const synchronize = useCallback(
    (simulateFailure = false) => {
      try {
        repository.simulateScanRefresh(surgery.id, "enfermagem", simulateFailure);
        setLastSyncedAt(new Date().toISOString());
        setSyncError("");
      } catch {
        setSyncError(
          "Não foi possível atualizar as bipagens e observações da Enfermagem. Os últimos dados carregados permanecem visíveis.",
        );
      }
    },
    [repository, surgery.id],
  );

  useEffect(() => {
    synchronize();
    const timer = window.setInterval(() => synchronize(), REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [synchronize]);

  const copyItems = async (itemsToCopy: readonly UsedItem[], selected: ReadonlySet<string>) => {
    if (!canCopy || itemsToCopy.length === 0) return false;
    const text = formatSelectedItems(itemsToCopy, selected);
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      notifications.show({
        color: "ethosGreen",
        title: "Itens copiados",
        message: text,
      });
      return true;
    } catch {
      notifications.show({
        color: "red",
        title: "Falha ao copiar",
        message: "O navegador bloqueou o acesso à área de transferência.",
      });
      return false;
    }
  };

  const copySelected = () => copyItems(items, selectedIds);

  return (
    <Card withBorder>
      <Stack gap="sm">
        <Group justify="space-between" align="center" wrap="wrap">
          <Group gap="xs">
            <Badge color="gray">{items.length} item(ns)</Badge>
            <Text size="sm" c="dimmed" aria-live="polite">
              {lastSyncedAt
                ? `Última sincronização: ${formatSyncTime(lastSyncedAt)}`
                : "Sincronizando bipagens..."}
            </Text>
          </Group>
          <Group gap="xs">
            <Button size="xs" variant="default" onClick={() => synchronize(true)}>
              Simular falha
            </Button>
            {syncError && (
              <Button size="xs" variant="light" onClick={() => synchronize()}>
                Tentar novamente
              </Button>
            )}
          </Group>
        </Group>

        {syncError && (
          <Alert color="red" title="Falha de sincronização" role="alert">
            {syncError}
          </Alert>
        )}

        <ItemsTable
          surgery={surgery}
          items={items}
          observations={observations}
          showItemIds
          title="Materiais e medicamentos utilizados"
          copy={{
            enabled: canCopy,
            reason: copyDisabledReason,
            onCopy: (item) => copyItems([item], new Set([item.id])),
          }}
          selection={{
            selected: selectedIds,
            onChange: setSelectedIds,
          }}
        />

        <Group justify="flex-end">
          <Button
            leftSection={<span aria-hidden>▣</span>}
            disabled={!canCopy || selectedIds.size === 0}
            onClick={copySelected}
          >
            Copiar selecionados ({selectedIds.size})
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
