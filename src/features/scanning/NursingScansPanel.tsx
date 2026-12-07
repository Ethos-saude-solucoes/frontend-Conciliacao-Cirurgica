import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Modal,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
  Tooltip,
} from "@mantine/core";
import { MessageSquare } from "lucide-react";
import { CATEGORY_LABEL, ROLE_LABEL } from "@/domain/models/types";
import type { Role, Surgery, User } from "@/domain/models/types";
import { MAX_NURSING_OBSERVATION_LENGTH } from "@/domain/rules/scanning";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import type { ClinicalWorkflowRepository } from "@/domain/repositories/ConciliationRepository";

const SYNC_INTERVAL_MS = 10_000;

export function canViewNursingScans(role: Role) {
  return ["chefia", "chefia_enfermagem", "enfermagem_circulante", "medico", "cirurgiao"].includes(
    role,
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(value));
}

export function NursingScansPanel({
  surgery,
  user,
  repository = clinicalWorkflowRepository,
  canAddObservations = ["enfermagem_circulante", "chefia_enfermagem", "chefia"].includes(user.role),
}: {
  surgery: Surgery;
  user: User;
  repository?: ClinicalWorkflowRepository;
  canAddObservations?: boolean;
}) {
  const snapshot = useSyncExternalStore(
    repository.subscribeWorkflow,
    repository.getWorkflowSnapshot,
    repository.getWorkflowSnapshot,
  );
  const [draft, setDraft] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string>();
  const [syncError, setSyncError] = useState("");
  const [observationError, setObservationError] = useState("");
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const items = repository.getConsolidatedScans(surgery.id, "enfermagem");
  const selectedItem = items.find((item) => item.itemId === selectedItemId) ?? null;

  const synchronize = useCallback(
    (simulateFailure = false) => {
      try {
        repository.simulateScanRefresh(surgery.id, "enfermagem", simulateFailure);
        setLastSyncedAt(new Date().toISOString());
        setSyncError("");
      } catch {
        setSyncError(
          "A sincronização está atrasada. Os últimos dados carregados continuam disponíveis.",
        );
      }
    },
    [repository, surgery.id],
  );

  useEffect(() => {
    synchronize();
    const timer = window.setInterval(() => synchronize(), SYNC_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [synchronize]);

  const openObservationModal = (itemId: string) => {
    setDraft("");
    setObservationError("");
    setSelectedItemId(itemId);
  };
  const closeObservationModal = () => {
    setSelectedItemId(null);
    setDraft("");
    setObservationError("");
  };
  const addObservation = () => {
    if (!selectedItem) return;
    if (!draft.trim() || draft.length > MAX_NURSING_OBSERVATION_LENGTH) {
      setObservationError("Digite uma observação válida com até 200 caracteres.");
      return;
    }
    try {
      repository.addNursingItemObservation({
        surgeryId: surgery.id,
        itemId: selectedItem.itemId,
        text: draft,
        authorName: user.name,
        authorRole: user.role,
      });
      setDraft("");
      setObservationError("");
      setSelectedItemId(null);
    } catch (error) {
      setObservationError(
        error instanceof Error ? error.message : "Não foi possível salvar a observação.",
      );
    }
  };

  return (
    <>
      <Card withBorder radius="md" p="lg">
        <Stack gap="md">
          <Group justify="space-between" align="flex-start" wrap="wrap">
            <div>
              <Title order={3}>Bipagens da Enfermagem</Title>
              <Text size="sm" c="dimmed">
                Consulta das bipagens vinculadas a esta cirurgia.
              </Text>
            </div>
            <Stack gap={6} align="flex-end">
              <Group gap="xs">
                <Badge color="gray" tt="uppercase">
                  {items.length} item(ns)
                </Badge>
                <Badge variant="light" color="blue" tt="uppercase">
                  Atualização automática
                </Badge>
              </Group>
              <Group gap="xs" align="center">
                <Text size="xs" c="dimmed" aria-live="polite">
                  {lastSyncedAt
                    ? `Última sincronização: ${formatDateTime(lastSyncedAt)}`
                    : "Aguardando sincronização"}
                </Text>
                <Button size="xs" variant="default" onClick={() => synchronize(true)}>
                  Simular falha
                </Button>
                {syncError && (
                  <Button size="xs" variant="light" onClick={() => synchronize(false)}>
                    Tentar novamente
                  </Button>
                )}
              </Group>
            </Stack>
          </Group>

          {syncError && (
            <Alert color="red" title="Falha na sincronização" role="alert">
              {syncError}
            </Alert>
          )}

          {items.length === 0 ? (
            <Text c="dimmed">Nenhuma bipagem de enfermagem registrada.</Text>
          ) : (
            <Table.ScrollContainer minWidth={760}>
              <Table highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Item</Table.Th>
                    <Table.Th>Categoria</Table.Th>
                    <Table.Th ta="right">Quantidade</Table.Th>
                    <Table.Th ta="left" pl="xl">Observação</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {items.map((item) => (
                    <Table.Tr key={item.itemId}>
                      <Table.Td>
                        <Text fw={600}>{item.nome}</Text>
                        <Text size="xs" c="dimmed">
                          Código/ID: {item.codigo}
                        </Text>
                      </Table.Td>
                      <Table.Td>{CATEGORY_LABEL[item.categoria]}</Table.Td>
                      <Table.Td ta="right" fw={700} style={{ whiteSpace: "nowrap" }}>
                        {item.quantidade} {item.unidadeMedida}
                      </Table.Td>
                      <Table.Td style={{ maxWidth: 420, whiteSpace: "normal" }}>
                        <Stack gap="xs">
                          {item.observations.length === 0 ? (
                            <Text size="xs" c="dimmed">
                              {"Nenhuma observa\u00e7\u00e3o registrada"}
                            </Text>
                          ) : (
                            item.observations.map((observation) => (
                              <div key={observation.id}>
                                <Text
                                  size="sm"
                                  style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}
                                >
                                  {observation.text}
                                </Text>
                                <Text size="xs" c="dimmed">
                                  {observation.authorName} {"\u00b7"} {ROLE_LABEL[observation.authorRole]} {"\u00b7 "}
                                  {formatDateTime(observation.createdAt)}
                                </Text>
                              </div>
                            ))
                          )}
                          <Tooltip
                            label={
                              canAddObservations
                                ? "Ver / Adicionar observa\u00e7\u00e3o"
                                : "Ver observa\u00e7\u00f5es"
                            }
                            withArrow
                          >
                            <Button
                              size="compact-xs"
                              variant="subtle"
                              color="blue"
                              leftSection={<MessageSquare size={14} />}
                              aria-label={`${canAddObservations ? "Adicionar observa\u00e7\u00e3o" : "Ver observa\u00e7\u00f5es"} de ${item.nome}`}
                              onClick={() => openObservationModal(item.itemId)}
                              style={{ alignSelf: "flex-start", whiteSpace: "normal" }}
                            >
                              {canAddObservations
                                ? "+ Adicionar observa\u00e7\u00e3o"
                                : "Ver observa\u00e7\u00f5es"}
                            </Button>
                          </Tooltip>
                        </Stack>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Stack>
      </Card>

      <Modal
        opened={selectedItem !== null}
        onClose={closeObservationModal}
        title="Observações do Item"
        size="md"
      >
        {selectedItem && (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              {selectedItem.nome} · Código/ID: {selectedItem.itemId} ({selectedItem.quantidade}{" "}
              {selectedItem.unidadeMedida})
            </Text>

            <Stack gap="xs" mah={240} style={{ overflowY: "auto" }}>
              {selectedItem.observations.length === 0 ? (
                <Text size="sm" c="dimmed">
                  Nenhuma observação registrada para este item.
                </Text>
              ) : (
                selectedItem.observations.map((observation, index) => (
                  <Stack key={observation.id} gap="xs">
                    {index > 0 && <Divider />}
                    <Text size="sm">{observation.text}</Text>
                    <Text size="xs" c="dimmed">
                      {observation.authorName} · {ROLE_LABEL[observation.authorRole]} ·{" "}
                      {formatDateTime(observation.createdAt)}
                    </Text>
                  </Stack>
                ))
              )}
            </Stack>

            {canAddObservations && (
              <Textarea
                label="Nova observação"
                placeholder="Registre uma observação para este item"
                value={draft}
                maxLength={MAX_NURSING_OBSERVATION_LENGTH}
                onChange={(event) => setDraft(event.currentTarget.value)}
                description={`${draft.length}/${MAX_NURSING_OBSERVATION_LENGTH} caracteres`}
                autosize
                minRows={3}
              />
            )}
            {canAddObservations && observationError && (
              <Alert color="red" title="Observação não registrada" role="alert">
                {observationError}
              </Alert>
            )}
            <Group justify="flex-end">
              <Button variant="default" onClick={closeObservationModal}>
                Fechar
              </Button>
              {canAddObservations && (
                <Button
                  disabled={!draft.trim() || draft.length > MAX_NURSING_OBSERVATION_LENGTH}
                  onClick={addObservation}
                >
                  Registrar observação
                </Button>
              )}
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
