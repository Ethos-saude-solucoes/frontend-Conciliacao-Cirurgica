import { createFileRoute, Link } from "@tanstack/react-router";
import { Button, Stack } from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import { DivergenceTable } from "@/features/divergences/DivergenceTable";
import { useSession } from "@/features/auth/session";
import { SurgeryInfoCard } from "@/features/surgeries/SurgeryInfo";
import { isClinicalRole, ROLE_LABEL } from "@/domain/models/types";
import {
  isLinkedTo,
  professionalIdOf,
  occurrencesOf,
  operationalIndicator,
} from "@/domain/rules/surgery";
import { useConciliation } from "@/infrastructure/repositories";
import { PageHeader } from "@/shared/ui/PageHeader";
import { ErrorState, RoleGate } from "@/shared/ui/States";
import { OperationalBadge } from "@/shared/ui/StatusBadges";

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
    <RoleGate allow={["farmacia", "chefia", "cirurgiao", "anestesista"]}>
      <SurgeryDetail />
    </RoleGate>
  ),
});

function SurgeryDetail() {
  const { id } = Route.useParams();
  const user = useSession();
  const { surgeries, occurrences, resolutions } = useConciliation();
  const clinical = !!user && isClinicalRole(user.role);
  const surgery = surgeries.find(
    (s) =>
      s.id === id &&
      (!clinical ||
        (user && isClinicalRole(user.role) && isLinkedTo(s, user.role, professionalIdOf(user)))),
  );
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
          <Button
            component={Link}
            to={clinical ? "/minhas-cirurgias" : "/cirurgias"}
            variant="default"
            leftSection={<ArrowLeft size={16} />}
          >
            Voltar à listagem
          </Button>
        }
      />
      <SurgeryInfoCard
        surgery={surgery}
        status={
          <OperationalBadge value={operationalIndicator(surgery, occurrences, resolutions)} />
        }
      />
      <DivergenceTable
        occurrences={occurrencesOf(surgery.id, occurrences)}
        resolutions={resolutions}
        canResolve={!clinical && surgery.performed}
        showHistory={!clinical}
        professional={user ? `${user.name} (${ROLE_LABEL[user.role]})` : undefined}
      />
    </Stack>
  );
}
