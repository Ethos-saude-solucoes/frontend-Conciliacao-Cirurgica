import { createFileRoute, Navigate } from "@tanstack/react-router";
import { SurgeryList } from "@/features/surgeries/SurgeryList";
import { useSession } from "@/features/auth/session";
import { PageHeader } from "@/shared/ui/PageHeader";
import { RoleGate } from "@/shared/ui/States";

export const Route = createFileRoute("/_authenticated/cirurgias/")({
  head: () => ({
    meta: [
      { title: "Cirurgias · Conciliação Cirúrgica" },
      { name: "description", content: "Listagem geral de cirurgias e indicadores de divergência." },
      { property: "og:title", content: "Cirurgias · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Listagem geral de cirurgias e indicadores de divergência.",
      },
    ],
  }),
  component: SurgeryIndexPage,
});

function SurgeryIndexPage() {
  const user = useSession();
  if (user?.role === "enfermagem_circulante" || user?.role === "chefia_enfermagem") {
    return <Navigate to="/minhas-cirurgias" replace />;
  }

  return (
    <RoleGate allow={["farmacia", "chefia"]}>
      <PageHeader
        eyebrow="Operacional"
        title="Cirurgias"
        description="Acompanhe cirurgias e identifique divergencias pendentes de materiais e medicamentos."
      />
      <SurgeryList />
    </RoleGate>
  );
}
