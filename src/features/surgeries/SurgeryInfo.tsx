import {
  ActionIcon,
  Badge,
  Card,
  Checkbox,
  Tooltip,
  Group,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import {
  Check,
  Copy,
  CalendarClock,
  DoorOpen,
  HeartPulse,
  Stethoscope,
  Syringe,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  CATEGORY_LABEL,
  ROLE_LABEL,
  type ItemCategory,
  type NursingScanObservation,
  type Surgery,
  type UsedItem,
} from "@/domain/models/types";
import { formatDateTime } from "@/shared/lib/format";
import { EmptyState } from "@/shared/ui/States";

function Field({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <Group gap="sm" wrap="nowrap" align="flex-start">
      <Text c="ethos.6" mt={2}>
        {icon}
      </Text>
      <Stack gap={0}>
        <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
          {label}
        </Text>
        <Text fw={600}>{value}</Text>
      </Stack>
    </Group>
  );
}

export function SurgeryInfoCard({ surgery, status }: { surgery: Surgery; status: ReactNode }) {
  return (
    <Card>
      <Group justify="space-between" mb="md" wrap="wrap">
        <Stack gap={2}>
          <Text size="sm" c="dimmed" fw={600}>
            {surgery.code}
          </Text>
          <Title order={3} c="ethos.9">
            {surgery.procedure}
          </Title>
        </Stack>
        {status}
      </Group>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 5 }}>
        <Field
          icon={<CalendarClock size={18} />}
          label="Data e horário"
          value={formatDateTime(surgery.scheduledAt)}
        />
        <Field icon={<DoorOpen size={18} />} label="Sala" value={surgery.room} />
        <Field icon={<Stethoscope size={18} />} label="Cirurgião" value={surgery.surgeonName} />
        <Field icon={<Syringe size={18} />} label="Anestesista" value={surgery.anesthetistName} />
        <Field
          icon={<HeartPulse size={18} />}
          label="Enfermagem"
          value={surgery.circulatingNurseName}
        />
      </SimpleGrid>
    </Card>
  );
}

function CopyItemButton({
  item,
  enabled,
  disabledReason,
  onCopy,
}: {
  item: UsedItem;
  enabled: boolean;
  disabledReason?: string | null | undefined;
  onCopy: (item: UsedItem) => Promise<boolean>;
}) {
  const [done, setDone] = useState(false);
  return (
    <Tooltip
      label={done ? "Copiado" : enabled ? "Copiar item" : (disabledReason ?? "Cópia indisponível")}
      multiline
      maw={260}
    >
      <ActionIcon
        variant={done ? "filled" : "light"}
        color={done ? "ethosGreen" : "ethos"}
        aria-label={`Copiar item ${item.name}`}
        disabled={!enabled}
        onClick={async () => {
          if (!enabled) return;
          if (await onCopy(item)) {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }
        }}
      >
        {done ? <Check size={16} /> : <Copy size={16} />}
      </ActionIcon>
    </Tooltip>
  );
}

export function ItemsTable({
  surgery,
  category,
  title,
  copy,
  selection,
  observations,
  items: itemsOverride,
  showItemIds = false,
}: {
  surgery: Surgery;
  category?: ItemCategory;
  title: string;
  /** When provided, shows a per-item copy column. */
  copy?: { enabled: boolean; reason?: string | null; onCopy: (item: UsedItem) => Promise<boolean> };
  /** When provided (with copy), shows a selection checkbox column. Selection is only for copying. */
  selection?: { selected: ReadonlySet<string>; onChange: (next: Set<string>) => void };
  /** Read-only nursing notes filtered by surgeryId and itemId. */
  observations?: readonly NursingScanObservation[];
  items?: readonly (UsedItem & { displayId?: string })[];
  showItemIds?: boolean;
}) {
  const sourceItems = itemsOverride ?? surgery.items;
  const items = category ? sourceItems.filter((i) => i.category === category) : sourceItems;
  const sel = copy && selection ? selection : undefined;
  const selectable = !!copy?.enabled;
  const allSelected = !!sel && items.length > 0 && items.every((i) => sel.selected.has(i.id));
  const someSelected = !!sel && items.some((i) => sel.selected.has(i.id));
  const toggle = (id: string) => {
    if (!sel || !selectable) return;
    const next = new Set(sel.selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    sel.onChange(next);
  };
  return (
    <Card>
      <Group justify="space-between" mb="sm">
        <Title order={5}>{title}</Title>
        <Badge color="gray">{items.length} item(ns)</Badge>
      </Group>
      {items.length === 0 ? (
        <EmptyState title="Nenhum item registrado" />
      ) : (
        <Table.ScrollContainer minWidth={showItemIds ? 1050 : observations ? 720 : 560}>
          <Table>
            <Table.Thead>
              <Table.Tr>
                {sel && (
                  <Table.Th w={56}>
                    <Checkbox
                      aria-label="Selecionar todos os itens"
                      checked={allSelected}
                      indeterminate={someSelected && !allSelected}
                      disabled={!selectable}
                      onChange={() =>
                        sel.onChange(allSelected ? new Set() : new Set(items.map((i) => i.id)))
                      }
                    />
                  </Table.Th>
                )}
                {showItemIds && <Table.Th>Código/ID</Table.Th>}
                <Table.Th>{showItemIds ? "Nome" : "Item"}</Table.Th>
                {!category && <Table.Th>Categoria</Table.Th>}
                <Table.Th ta="right">Quantidade</Table.Th>
                {showItemIds && <Table.Th>Unidade de medida</Table.Th>}
                {observations && <Table.Th>Observações</Table.Th>}
                {copy && (
                  <Table.Th ta="center" w={80}>
                    Copiar
                  </Table.Th>
                )}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((i) => {
                const itemObservations = (observations ?? [])
                  .filter((note) => note.surgeryId === surgery.id && note.itemId === i.id)
                  .sort(
                    (first, second) => Date.parse(first.createdAt) - Date.parse(second.createdAt),
                  );
                return (
                  <Table.Tr key={i.id}>
                    {sel && (
                      <Table.Td>
                        <Checkbox
                          aria-label={`Selecionar ${i.name}`}
                          checked={sel.selected.has(i.id)}
                          disabled={!selectable}
                          onChange={() => toggle(i.id)}
                        />
                      </Table.Td>
                    )}
                    {showItemIds && (
                      <Table.Td>{("displayId" in i && i.displayId) || i.id}</Table.Td>
                    )}
                    <Table.Td>{i.name}</Table.Td>
                    {!category && <Table.Td>{CATEGORY_LABEL[i.category]}</Table.Td>}
                    <Table.Td ta="right" fw={600}>
                      {showItemIds ? i.quantity : `${i.quantity} ${i.unit}`}
                    </Table.Td>
                    {showItemIds && <Table.Td>{i.unit}</Table.Td>}
                    {observations && (
                      <Table.Td>
                        {itemObservations.length === 0 ? (
                          <Text size="sm" c="dimmed">
                            Nenhuma observação registrada
                          </Text>
                        ) : (
                          itemObservations.map((note) => (
                            <Stack key={note.id} gap={0} mb="xs">
                              <Text size="sm">{note.text}</Text>
                              <Text size="xs" c="dimmed">
                                {note.authorName} · {ROLE_LABEL[note.authorRole]} ·{" "}
                                {formatDateTime(note.createdAt)}
                              </Text>
                            </Stack>
                          ))
                        )}
                      </Table.Td>
                    )}
                    {copy && (
                      <Table.Td ta="center">
                        <CopyItemButton
                          item={i}
                          enabled={copy.enabled}
                          disabledReason={copy.reason}
                          onCopy={copy.onCopy}
                        />
                      </Table.Td>
                    )}
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </Card>
  );
}
