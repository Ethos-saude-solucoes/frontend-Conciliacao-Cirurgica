import { createFileRoute } from "@tanstack/react-router";
import {
  Alert,
  Button,
  Card,
  Group,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { FlaskConical, Info, Package, Sigma } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { computeDashboard, MONTHS, type DashboardFilters } from "@/domain/rules/analytics";
import { PeriodFilter } from "@/features/dashboard/PeriodFilter";
import {
  ChartCard,
  HorizontalBars,
  ProportionChart,
  PyramidChart,
  TrendLine,
  VerticalBars,
} from "@/features/dashboard/ChartCard";
import { useConciliation } from "@/infrastructure/repositories";
import { PageHeader } from "@/shared/ui/PageHeader";
import { EmptyState, RoleGate } from "@/shared/ui/States";
import { CHART_COLORS } from "@/shared/theme/theme";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard analítico · Conciliação Cirúrgica" },
      {
        name: "description",
        content: "Análise histórica das divergências originais identificadas.",
      },
      { property: "og:title", content: "Dashboard analítico · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Análise histórica das divergências originais identificadas.",
      },
    ],
  }),
  component: () => (
    <RoleGate allow={["farmacia", "chefia"]}>
      <Dashboard />
    </RoleGate>
  ),
});

function Kpi({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <Group wrap="nowrap">
        <ThemeIcon size={48} radius="md" variant="light">
          {icon}
        </ThemeIcon>
        <Stack gap={0}>
          <Text size="xs" c="dimmed" fw={700} tt="uppercase">
            {label}
          </Text>
          <Text fz={30} fw={700} c="ethos.9" lh={1.15}>
            {value}
          </Text>
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        </Stack>
      </Group>
    </Card>
  );
}

function Dashboard() {
  // Only original occurrences are read here. Resolutions are deliberately not used.
  const { occurrences } = useConciliation();
  const [filters, setFilters] = useState<DashboardFilters>({});
  const [g10Month, setG10Month] = useState<string | null>(null);
  const [allItems, setAllItems] = useState(false);

  const result = useMemo(
    () => computeDashboard(occurrences, filters, g10Month),
    [occurrences, filters, g10Month],
  );
  const monthOptions = useMemo(
    () =>
      [...new Set(occurrences.map((o) => o.occurredAt.slice(0, 7)))]
        .sort()
        .reverse()
        .map((m) => ({
          value: m,
          label: `${MONTHS[Number(m.slice(5, 7)) - 1]}/${m.slice(0, 4)}`,
        })),
    [occurrences],
  );
  const { kpis } = result;
  const empty = kpis.totalOccurrences === 0;

  return (
    <>
      <PageHeader
        eyebrow="Analítico"
        title="Dashboard de divergências"
        description="Indicadores calculados exclusivamente sobre as ocorrências originais identificadas."
      />
      <Alert color="ethos" icon={<Info size={16} />} mb="lg" variant="light">
        Verificações, saldos e conferências não alteram estes indicadores. Utiliza-se
        provisoriamente a data original da cirurgia como referência temporal.
      </Alert>
      <PeriodFilter value={filters} onChange={setFilters} />

      <SimpleGrid cols={{ base: 1, md: 3 }} mb="lg">
        <Kpi
          icon={<Sigma size={22} />}
          label="Total histórico de ocorrências"
          value={String(kpis.totalOccurrences)}
          hint="IDs únicos de ocorrências originais"
        />
        <Kpi
          icon={<Package size={22} />}
          label="Materiais"
          value={`${kpis.materialPercent.toLocaleString("pt-BR")}%`}
          hint="das ocorrências originais"
        />
        <Kpi
          icon={<FlaskConical size={22} />}
          label="Medicamentos"
          value={`${kpis.medicationPercent.toLocaleString("pt-BR")}%`}
          hint="das ocorrências originais"
        />
      </SimpleGrid>

      {empty ? (
        <Card>
          <EmptyState
            title="Sem ocorrências para os filtros selecionados"
            description="Ajuste os filtros para visualizar os gráficos."
          />
        </Card>
      ) : (
        <SimpleGrid cols={{ base: 1, lg: 2 }}>
          <ChartCard code="G01" title="Evolução temporal das divergências">
            <TrendLine data={result.g01} />
          </ChartCard>
          <ChartCard
            code="G02"
            title="Top 10 itens com mais ocorrências"
            action={
              <Button size="xs" variant="subtle" onClick={() => setAllItems(true)}>
                Ver todos
              </Button>
            }
          >
            <HorizontalBars data={result.g02} />
          </ChartCard>
          <ChartCard code="G03" title="Ocorrências por tipo de cirurgia">
            <HorizontalBars data={result.g03} color={CHART_COLORS.primary} />
          </ChartCard>
          <ChartCard code="G04" title="Ocorrências por cirurgião">
            <HorizontalBars data={result.g04} color={CHART_COLORS.green} />
          </ChartCard>
          <ChartCard code="G05" title="Ocorrências por profissional de enfermagem">
            <HorizontalBars data={result.g05} />
          </ChartCard>
          <ChartCard code="G06" title="Ocorrências por sala cirúrgica">
            <PyramidChart data={result.g06} />
          </ChartCard>
          <ChartCard code="G07" title="Ocorrências por dia da semana">
            <ProportionChart data={result.g07} donut />
          </ChartCard>
          <ChartCard code="G08" title="Ocorrências por hora do dia">
            <VerticalBars data={result.g08} color={CHART_COLORS.navy} />
          </ChartCard>
          <ChartCard code="G09" title="Ocorrências por mês">
            <VerticalBars data={result.g09} />
          </ChartCard>
          <ChartCard
            code="G10"
            title="Ocorrências por semana do mês"
            action={
              <Select
                size="xs"
                w={130}
                data={monthOptions}
                value={result.g10.month}
                onChange={setG10Month}
                aria-label="Mês de referência"
                allowDeselect={false}
              />
            }
          >
            <ProportionChart data={result.g10.points} />
            <Text size="xs" c="dimmed" mt={4}>
              Semanas de segunda a domingo; apenas datas do mês selecionado.
            </Text>
          </ChartCard>
        </SimpleGrid>
      )}

      <Modal
        opened={allItems}
        onClose={() => setAllItems(false)}
        title={<Text fw={700}>Todos os itens (G02)</Text>}
        size="lg"
        centered
      >
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>#</Table.Th>
              <Table.Th>Item</Table.Th>
              <Table.Th ta="right">Ocorrências</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {result.g02All.map((p, i) => (
              <Table.Tr key={p.label}>
                <Table.Td>{i + 1}</Table.Td>
                <Table.Td>{p.label}</Table.Td>
                <Table.Td ta="right" fw={700}>
                  {p.value}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Modal>
    </>
  );
}
