import { Button, Card, Group, Text } from "@mantine/core";
import { X } from "lucide-react";
import type { DashboardFilters } from "@/domain/rules/analytics";
import { BrDateInput } from "@/shared/ui/BrDateInput";

/** Dashboard filter: period only (original occurrence date). */
export function PeriodFilter({
  value,
  onChange,
  onReset,
}: {
  value: DashboardFilters;
  onChange: (f: DashboardFilters) => void;
  onReset?: () => void;
}) {
  return (
    <Card mb="lg" p="md">
      <Group align="flex-end" gap="md" wrap="wrap">
        <div style={{ width: 180 }}>
          <BrDateInput
            label="De"
            value={value.from ?? ""}
            onChange={(v) => onChange({ ...value, from: v || null })}
          />
        </div>
        <div style={{ width: 180 }}>
          <BrDateInput
            label="Até"
            value={value.to ?? ""}
            onChange={(v) => onChange({ ...value, to: v || null })}
          />
        </div>
        <Button
          variant="subtle"
          leftSection={<X size={14} />}
          onClick={() => {
            onChange({});
            onReset?.();
          }}
        >
          Limpar filtros
        </Button>
      </Group>
      {value.from && value.to && value.from > value.to && (
        <Text c="red" size="sm" role="alert" mt="sm">
          A data inicial deve ser anterior ou igual à data final.
        </Text>
      )}
    </Card>
  );
}
