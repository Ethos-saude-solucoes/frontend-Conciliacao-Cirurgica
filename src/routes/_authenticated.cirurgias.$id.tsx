import { createFileRoute, Link } from "@tanstack/react-router";
import { Button, Group, Stack } from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import { DivergenceTable } from "@/features/divergences/DivergenceTable";
import { useSession } from "@/features/auth/session";
import { SurgeryInfoCard } from "@/features/surgeries/SurgeryInfo";
import { isLinkedSurgeryRole, ROLE_LABEL } from "@/domain/models/types";
import {
  isSurgeryLinkedToUser,
  occurrencesOf,
  operationalIndicator,
  surgeonState,
  verificationEligibility,
} from "@/domain/rules/surgery";
import { useConciliation } from "@/infrastructure/repositories";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, RoleGate } from "@/shared/ui/States";
import { OperationalBadge } from "@/shared/ui/StatusBadges";
import { useState, useSyncExternalStore } from "react";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import { SaepFormDialog } from "@/features/saep/SaepFormDialog";
import { SignOutDialog } from "@/features/signout/SignOutDialog";
import { TasySubmissionPanel } from "@/features/tasy/TasySubmissionPanel";
import { canViewNursingScans, NursingScansPanel } from "@/features/scanning/NursingScansPanel";
import { AnesthesiaScansTable } from "@/features/scanning/AnesthesiaScansTable";

export const Route = createFileRoute("/_authenticated/cirurgias/$id")({
  head: () => ({
    meta: [
      { title: "Detalhes da cirurgia · Conciliação Cirúrgica" },
      { name: "description", content: "Dados gerais e divergências identificadas da cirurgia." },
      { property: "og:title", content: "Detalhes da cirurgia · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Dados gerais e divergências identificadas da cirurgia.",
      },
    ],
  }),
  component: () => (
    <RoleGate
      allow={[
        "farmacia",
        "chefia",
        "chefia_enfermagem",
        "enfermagem_circulante",
        "medico",
        "cirurgiao",
        "anestesista",
      ]}
    >
      <SurgeryDetail />
    </RoleGate>
  ),
});

function SurgeryDetail() {
  const [saepOpen, setSaepOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const { id } = Route.useParams();
  const user = useSession();
  const { surgeries, occurrences, resolutions, verifications } = useConciliation();
  const operational = user?.role === "farmacia" || user?.role === "chefia";
  const surgery = surgeries.find((s) => s.id === id && !!user && isSurgeryLinkedToUser(s, user));
  const workflow = useSyncExternalStore(
    clinicalWorkflowRepository.subscribeWorkflow,
    clinicalWorkflowRepository.getWorkflowSnapshot,
    clinicalWorkflowRepository.getWorkflowSnapshot,
  );
  const saep = workflow.saepForms.find((form) => form.surgeryId === id);
  const signOut = workflow.signOutForms.find((form) => form.surgeryId === id);
  const anesthetistState =
    user?.role === "anestesista" && surgery?.anesthetistId
      ? surgeonState(
          surgery,
          occurrences,
          resolutions,
          verifications,
          "anestesista",
          user.anesthetistId ?? "",
        )
      : undefined;
  const anesthetistEligibility =
    anesthetistState === undefined ? undefined : verificationEligibility(anesthetistState);
  if (!surgery)
    return (
      <ErrorState title="Cirurgia não encontrada" description="Verifique o código informado." />
    );

  return (
    <Stack>
      <PageHeader
        eyebrow="Detalhamento"
        title={surgery.code}
        actions={
          <Group gap="xs" wrap="wrap">
            <Button
              component={Link}
              to={user && isLinkedSurgeryRole(user.role) ? "/minhas-cirurgias" : "/cirurgias"}
              variant="default"
              leftSection={<ArrowLeft size={16} />}
            >
              Voltar à listagem
            </Button>
            {(user?.role === "chefia" || user?.role === "enfermagem_circulante") && (
              <Button onClick={() => setSaepOpen(true)}>
                {saep?.status === "finalizado"
                  ? "Consultar SAEP"
                  : saep?.status === "rascunho"
                    ? "Continuar SAEP"
                    : "Preencher SAEP"}
              </Button>
            )}
            {(user?.role === "chefia" ||
              user?.role === "enfermagem_circulante" ||
              user?.role === "medico" ||
              user?.role === "cirurgiao") && (
              <Button onClick={() => setSignOutOpen(true)}>
                {user.role === "medico" || user.role === "cirurgiao"
                  ? "Consultar Saída de Sala"
                  : signOut?.status === "finalizado"
                    ? "Consultar Saída de Sala"
                    : signOut?.status === "rascunho"
                      ? "Continuar Saída de Sala"
                      : "Preencher Saída de Sala"}
              </Button>
            )}
          </Group>
        }
      />
      <SurgeryInfoCard
        surgery={surgery}
        status={
          <OperationalBadge value={operationalIndicator(surgery, occurrences, resolutions)} />
        }
      />
      {user && canViewNursingScans(user.role) && (
        <NursingScansPanel surgery={surgery} user={user} />
      )}
      {user?.role === "anestesista" && anesthetistEligibility && (
        <AnesthesiaScansTable
          surgery={surgery}
          canCopy={anesthetistEligibility.canCopy}
          copyDisabledReason={anesthetistEligibility.reason}
        />
      )}
      {user && (
        <SaepFormDialog
          surgery={surgery}
          user={user}
          opened={saepOpen}
          onClose={() => setSaepOpen(false)}
        />
      )}
      {user && (
        <SignOutDialog
          surgery={surgery}
          user={user}
          opened={signOutOpen}
          onClose={() => setSignOutOpen(false)}
        />
      )}
      {(user?.role === "chefia" ||
        user?.role === "enfermagem_circulante" ||
        user?.role === "medico") && <TasySubmissionPanel surgery={surgery} user={user} />}
      <DivergenceTable
        occurrences={occurrencesOf(surgery.id, occurrences)}
        resolutions={resolutions}
        canResolve={!!operational && surgery.performed}
        showHistory={!!operational}
        professional={user ? `${user.name} (${ROLE_LABEL[user.role]})` : undefined}
      />
    </Stack>
  );
}
