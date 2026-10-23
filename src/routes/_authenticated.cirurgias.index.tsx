import { createFileRoute } from "@tanstack/react-router";
import { SurgeryList } from "@/features/surgeries/SurgeryList";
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
  component: () => (
    <RoleGate allow={["farmacia", "chefia"]}>
      <PageHeader
        eyebrow="Operacional"
        title="Cirurgias"
        description="Acompanhe as cirurgias e identifique divergências pendentes de materiais e medicamentos."
      />
      <SurgeryList />
    </RoleGate>
  ),
});
