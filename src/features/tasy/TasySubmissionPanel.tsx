import { useState, useSyncExternalStore } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { AlertTriangle, CheckCircle2, CircleDashed, Clock3, Send } from "lucide-react";
import type { ClinicalWorkflowRepository } from "@/domain/repositories/ConciliationRepository";
import type { Surgery, TasySyncStatus, User } from "@/domain/models/types";
import { ROLE_LABEL } from "@/domain/models/types";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";

const STATE = {
  nao_enviado: { label: "Não enviado", color: "gray", icon: CircleDashed },
  pendente: { label: "Pendente", color: "yellow", icon: Clock3 },
  enviado: { label: "Enviado", color: "blue", icon: Send },
  confirmado: { label: "Confirmado", color: "green", icon: CheckCircle2 },
  falha: { label: "Falha", color: "red", icon: AlertTriangle },
} satisfies Record<TasySyncStatus, { label: string; color: string; icon: typeof CircleDashed }>;

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function TasySubmissionPanel({
  surgery,
  user,
  workflowRepository = clinicalWorkflowRepository,
}: {
  surgery: Surgery;
  user: User;
  workflowRepository?: Pick<
    ClinicalWorkflowRepository,
    "subscribeWorkflow" | "getWorkflowSnapshot" | "recordTasyTransition"
  >;
}) {
  const workflow = useSyncExternalStore(
    workflowRepository.subscribeWorkflow,
    workflowRepository.getWorkflowSnapshot,
    workflowRepository.getWorkflowSnapshot,
  );
  const submission = workflow.tasySubmissions.find((entry) => entry.surgeryId === surgery.id);
  const status = submission?.status ?? "nao_enviado";
  const canOperate = user.role === "chefia" || user.role === "enfermagem_circulante";
  const [outcome, setOutcome] = useState("normal");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const StateIcon = STATE[status].icon;

  const send = async () => {
    if (sending || status === "pendente") return;
    setSending(true);
    setError("");
    const actorName = `${user.name} (${ROLE_LABEL[user.role]})`;
    try {
      workflowRepository.recordTasyTransition(
        surgery.id,
        "pendente",
        user.id,
        actorName,
        "Envio simulado iniciado; aguardando processamento.",
      );
      await wait(350);
      if (outcome === "failure") {
        workflowRepository.recordTasyTransition(
          surgery.id,
          "falha",
          user.id,
          actorName,
          "Falha simulada de comunicação: timeout ao aguardar resposta do Tasy.",
        );
      } else {
        workflowRepository.recordTasyTransition(
          surgery.id,
          "enviado",
          user.id,
          actorName,
          "Documento transmitido ao barramento simulado; aguardando confirmação.",
        );
        await wait(350);
        workflowRepository.recordTasyTransition(
          surgery.id,
          "confirmado",
          user.id,
          actorName,
          "Confirmação simulada recebida do Tasy.",
        );
      }
    } catch {
      setError(
        "Não foi possível registrar a transição simulada. Os formulários permanecem preservados.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Card withBorder radius="md" padding="lg">
      <Stack gap="sm">
        <Group justify="space-between">
          <div>
            <Title order={3}>Envio simulado ao Tasy</Title>
            <Text size="sm" c="dimmed">
              Controle de integração isolado dos PDFs e dos formulários clínicos.
            </Text>
          </div>
          <Badge color={STATE[status].color} leftSection={<StateIcon size={13} />}>
            {STATE[status].label}
          </Badge>
        </Group>
        {submission?.protocol && (
          <Text size="sm">
            Protocolo: <strong>{submission.protocol}</strong>
          </Text>
        )}
        {status === "falha" && (
          <Alert color="red" title="Falha no envio">
            {submission?.message}
          </Alert>
        )}
        {canOperate && (
          <Group align="end">
            <Select
              label="Desfecho da simulação"
              data={[
                { value: "normal", label: "Fluxo normal (Pendente → Enviado → Confirmado)" },
                { value: "failure", label: "Simular falha de comunicação" },
              ]}
              value={outcome}
              onChange={(value) => setOutcome(value ?? "normal")}
              disabled={sending || status === "pendente"}
              w={{ base: "100%", md: 360 }}
            />
            <Button
              leftSection={sending ? <Loader size={14} color="white" /> : <Send size={15} />}
              onClick={send}
              loading={sending}
              disabled={status === "pendente"}
            >
              {status === "falha" ? "Reenviar para o Tasy" : "Enviar para o Tasy"}
            </Button>
          </Group>
        )}
        {error && (
          <Alert color="red" title="Simulação não concluída">
            {error}
          </Alert>
        )}
        <Text fw={600} mt="xs">
          Histórico de tentativas
        </Text>
        {submission?.tasySubmissionHistory.length ? (
          <Stack gap="xs">
            {submission.tasySubmissionHistory.map((attempt) => {
              const AttemptIcon = STATE[attempt.status].icon;
              return (
                <Card key={attempt.id} withBorder padding="sm" radius="sm">
                  <Group justify="space-between" align="flex-start">
                    <Group align="flex-start" gap="xs">
                      <Badge
                        color={STATE[attempt.status].color}
                        leftSection={<AttemptIcon size={12} />}
                      >
                        {STATE[attempt.status].label}
                      </Badge>
                      <div>
                        <Text size="sm">{attempt.message}</Text>
                        <Text size="xs" c="dimmed">
                          {attempt.attemptedAt} · {attempt.actorName ?? attempt.updatedBy}
                        </Text>
                        {attempt.protocol && <Text size="xs">Protocolo: {attempt.protocol}</Text>}
                      </div>
                    </Group>
                  </Group>
                </Card>
              );
            })}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            Nenhuma tentativa registrada.
          </Text>
        )}
      </Stack>
    </Card>
  );
}
