import { Badge } from "@mantine/core";
import { AlertTriangle, CheckCircle2, CircleDashed, Clock3 } from "lucide-react";
import {
  OPERATIONAL_LABEL,
  SURGEON_STATE_LABEL,
  type OperationalIndicator,
  type SurgeonState,
} from "@/domain/rules/surgery";
import { DIVERGENCE_STATUS_LABEL, type DivergenceStatus } from "@/domain/rules/divergence";

const ICON = { size: 12 };

export function OperationalBadge({ value }: { value: OperationalIndicator }) {
  const map = {
    neutral: { color: "gray", icon: <CircleDashed {...ICON} /> },
    pending: { color: "red", icon: <AlertTriangle {...ICON} /> },
    clear: { color: "ethosGreen", icon: <CheckCircle2 {...ICON} /> },
  }[value];
  return (
    <Badge color={map.color} leftSection={map.icon}>
      {OPERATIONAL_LABEL[value]}
    </Badge>
  );
}

export function SurgeonStateBadge({ value }: { value: SurgeonState }) {
  const map = {
    not_performed: { color: "gray", icon: <CircleDashed {...ICON} /> },
    pending: { color: "red", icon: <AlertTriangle {...ICON} /> },
    awaiting_verification: { color: "yellow", icon: <Clock3 {...ICON} /> },
    verified: { color: "ethosGreen", icon: <CheckCircle2 {...ICON} /> },
  }[value];
  return (
    <Badge color={map.color} leftSection={map.icon}>
      {SURGEON_STATE_LABEL[value]}
    </Badge>
  );
}

export function SurgeryPerformedBadge({ performed }: { performed: boolean }) {
  return (
    <Badge color={performed ? "ethosGreen" : "gray"}>
      {performed ? "REALIZADA" : "NÃO REALIZADA"}
    </Badge>
  );
}

export function DivergenceBadge({ value }: { value: DivergenceStatus }) {
  const color = { pendente: "red", parcial: "orange", resolvida: "ethosGreen" }[value];
  return <Badge color={color}>{DIVERGENCE_STATUS_LABEL[value]}</Badge>;
}
