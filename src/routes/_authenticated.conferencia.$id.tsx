import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { Alert, Button, Group, Modal, Stack, Text, Tooltip } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { ArrowLeft, CheckCircle2, Info } from "lucide-react";
import { useState } from "react";
import {
  isLinkedTo,
  professionalIdOf,
  surgeonState,
  verificationEligibility,
} from "@/domain/rules/surgery";
import { isClinicalRole, ROLE_LABEL } from "@/domain/models/types";
import { useSession } from "@/features/auth/session";
import { SurgeryInfoCard } from "@/features/surgeries/SurgeryInfo";
import { repository, useConciliation } from "@/infrastructure/repositories";
import { formatDateTime } from "@/shared/lib/format";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, RoleGate } from "@/shared/ui/States";
import { SurgeonStateBadge } from "@/shared/ui/StatusBadges";
import { MedicalNursingScansTable } from "@/features/scanning/MedicalNursingScansTable";
import { AnesthesiaScansTable } from "@/features/scanning/AnesthesiaScansTable";

export const Route = createFileRoute("/_authenticated/conferencia/$id")({
  head: () => ({
    meta: [
      { title: "Conferência da cirurgia · Conciliação Cirúrgica" },
      {
        name: "description",
        content: "Conferência dos materiais utilizados pelo profissional médico ou anestesista.",
      },
      { property: "og:title", content: "Conferência · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Conferência dos materiais utilizados pelo profissional médico ou anestesista.",
      },
    ],
  }),
  component: () => (
    <RoleGate allow={["medico", "cirurgiao", "anestesista"]}>
      <Verification />
    </RoleGate>
  ),
});

function Verification() {
  const { id } = Route.useParams();
  const user = useSession();
  const { surgeries, occurrences, resolutions, verifications } = useConciliation();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const role = user && isClinicalRole(user.role) ? user.role : "medico";
  const pid = professionalIdOf(user);
  const surgery = surgeries.find((s) => s.id === id && isLinkedTo(s, role, pid));
  if (!surgery)
    return (
      <ErrorState
        title="Cirurgia indisponível"
        description="A cirurgia não existe ou não está vinculada ao seu usuário."
      />
    );

  const state = surgeonState(surgery, occurrences, resolutions, verifications, role, pid!);
  if (state === "pending" && role !== "anestesista")
    return <Navigate to="/cirurgias/$id" params={{ id }} replace />;
  const elig = verificationEligibility(state);
  const verification = verifications.find(
    (v) => v.surgeryId === surgery.id && v.role === role && v.professionalId === pid,
  );

  function verify() {
    if (!elig.canVerify) return setConfirmOpen(false);
    try {
      repository.verifySurgery(surgery!.id, role, pid!);
      notifications.show({
        color: "ethosGreen",
        title: "Conferência confirmada",
        message: `${surgery!.code} foi verificada.`,
      });
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Não foi possível confirmar",
        message: err instanceof Error ? err.message : "Erro inesperado.",
      });
    }
    setConfirmOpen(false);
  }

  return (
    <Stack>
      <PageHeader
        eyebrow={`Conferência · ${ROLE_LABEL[role]}`}
        title={surgery.code}
        actions={
          <Button
            component={Link}
            to="/minhas-cirurgias"
            variant="default"
            leftSection={<ArrowLeft size={16} />}
          >
            Minhas cirurgias
          </Button>
        }
      />
      <SurgeryInfoCard surgery={surgery} status={<SurgeonStateBadge value={state} />} />

      {verification ? (
        <Alert color="ethosGreen" icon={<CheckCircle2 size={16} />} title="Cirurgia verificada">
          Conferência registrada em {formatDateTime(verification.verifiedAt)}. Os detalhes
          permanecem disponíveis para consulta.
        </Alert>
      ) : elig.reason ? (
        <Alert color="gray" icon={<Info size={16} />} title="Conferência indisponível">
          {elig.reason}
        </Alert>
      ) : (
        <Alert color="yellow" icon={<Info size={16} />} title="Aguardando sua conferência">
          Não há divergências pendentes. Copie a lista, confira os materiais e confirme a
          verificação.
        </Alert>
      )}

      <Group>
        <Tooltip label={elig.reason} disabled={elig.canVerify} multiline w={280}>
          <span>
            <Button
              color="ethosGreen"
              leftSection={<CheckCircle2 size={16} />}
              disabled={!elig.canVerify}
              onClick={() => setConfirmOpen(true)}
            >
              Confirmar verificação
            </Button>
          </span>
        </Tooltip>
      </Group>

      {user?.role === "medico" || user?.role === "cirurgiao" ? (
        <MedicalNursingScansTable
          surgery={surgery}
          canCopy={elig.canCopy}
          copyDisabledReason={elig.reason}
        />
      ) : (
        <AnesthesiaScansTable
          surgery={surgery}
          canCopy={elig.canCopy}
          copyDisabledReason={elig.reason}
        />
      )}

      <Modal
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={<Text fw={700}>Confirmar verificação</Text>}
        centered
      >
        <Stack>
          <Text size="sm">
            Confirma que conferiu os materiais utilizados em <b>{surgery.code}</b>? Após a
            confirmação, a lista não poderá ser copiada novamente.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button color="ethosGreen" onClick={verify}>
              Confirmar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
