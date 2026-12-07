import { Table } from "@mantine/core";
import type { ReactNode } from "react";
import { formatDateTime } from "@/shared/lib/format";
import { SurgeryPerformedBadge } from "@/shared/ui/StatusBadges";
import type { Surgery } from "@/domain/models/types";

export function NursingSurgeriesTable({
  surgeries,
  renderAction,
}: {
  surgeries: readonly Surgery[];
  renderAction: (surgery: Surgery) => ReactNode;
}) {
  return (
    <Table.ScrollContainer
      minWidth={900}
      mt="md"
      style={{ border: "1px solid #E2E8F0", borderRadius: 12 }}
    >
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Código</Table.Th>
            <Table.Th>Procedimento</Table.Th>
            <Table.Th>Data e horário</Table.Th>
            <Table.Th>Sala</Table.Th>
            <Table.Th>Situação</Table.Th>
            <Table.Th>Ação</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {surgeries.map((surgery) => (
            <Table.Tr key={surgery.id}>
              <Table.Td fw={700} c="ethos.9">
                {surgery.code}
              </Table.Td>
              <Table.Td>{surgery.procedure}</Table.Td>
              <Table.Td>{formatDateTime(surgery.scheduledAt)}</Table.Td>
              <Table.Td>{surgery.room}</Table.Td>
              <Table.Td>
                <SurgeryPerformedBadge performed={surgery.performed} />
              </Table.Td>
              <Table.Td>{renderAction(surgery)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
