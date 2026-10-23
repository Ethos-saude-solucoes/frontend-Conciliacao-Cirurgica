import { Badge, Box, Card, Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SeriesPoint } from "@/domain/rules/analytics";
import { CHART_COLORS } from "@/shared/theme/theme";

export function ChartCard({
  code,
  title,
  action,
  children,
}: {
  code: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <Group justify="space-between" mb="md" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <Badge color="ethos" variant="filled">
            {code}
          </Badge>
          <Text fw={700} size="sm">
            {title}
          </Text>
        </Group>
        {action}
      </Group>
      {children}
    </Card>
  );
}

const tooltipProps = {
  formatter: (v: number) => [`${v} ocorrência(s)`, ""] as [string, string],
  separator: "",
};

export function VerticalBars({
  data,
  color = CHART_COLORS.primary,
}: {
  data: SeriesPoint[];
  color?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: -16, right: 8 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
        <XAxis dataKey="label" fontSize={11} interval={0} tickLine={false} />
        <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
        <Tooltip {...tooltipProps} />
        <Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HorizontalBars({
  data,
  color = CHART_COLORS.navy,
}: {
  data: SeriesPoint[];
  color?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 34)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} horizontal={false} />
        <XAxis type="number" allowDecimals={false} fontSize={11} />
        <YAxis type="category" dataKey="label" width={170} fontSize={11} tickLine={false} />
        <Tooltip {...tooltipProps} />
        <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLine({ data }: { data: SeriesPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ left: -16, right: 8 }}>
        <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
        <XAxis dataKey="label" fontSize={11} tickLine={false} />
        <YAxis allowDecimals={false} fontSize={11} tickLine={false} />
        <Tooltip {...tooltipProps} />
        <Line
          type="monotone"
          dataKey="value"
          stroke={CHART_COLORS.primary}
          strokeWidth={3}
          dot={{ r: 4, fill: CHART_COLORS.primary }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

const SLICE_COLORS = ["#0B3D91", "#1E6FD9", "#00B388", "#F59E0B", "#E5484D", "#7C8BA1", "#47D2A9"];

/** Pie (inner=0) or donut chart; tooltip shows count and percentage. Zero slices are kept in the legend. */
export function ProportionChart({ data, donut = false }: { data: SeriesPoint[]; donut?: boolean }) {
  const total = data.reduce((a, p) => a + p.value, 0);
  const pct = (v: number) =>
    total ? ((v / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "0";
  return (
    <ResponsiveContainer width="100%" height={280}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius={donut ? 60 : 0}
          outerRadius={100}
          paddingAngle={donut ? 2 : 0}
          stroke="#fff"
        >
          {data.map((p, i) => (
            <Cell key={p.label} fill={SLICE_COLORS[i % SLICE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          formatter={(v: number, name: string) => [`${v} ocorrência(s) · ${pct(v)}%`, name]}
        />
        <Legend
          layout="vertical"
          align="right"
          verticalAlign="middle"
          iconType="circle"
          wrapperStyle={{ fontSize: 12 }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Pyramid: rooms sorted with the fewest occurrences at the top and the most at the base. */
export function PyramidChart({ data }: { data: SeriesPoint[] }) {
  const sorted = [...data].sort((a, b) => a.value - b.value);
  const max = Math.max(1, ...sorted.map((p) => p.value));
  return (
    <Stack gap={6} py="sm" style={{ minHeight: 260, justifyContent: "center" }}>
      {sorted.map((p) => (
        <Group key={p.label} gap="sm" wrap="nowrap" title={`${p.label}: ${p.value} ocorrência(s)`}>
          <Text size="xs" w={64} ta="right" c="dimmed" fw={600}>
            {p.label}
          </Text>
          <Box style={{ flex: 1, display: "flex", justifyContent: "center" }}>
            <Box
              style={{
                width: `${Math.max(8, (p.value / max) * 100)}%`,
                background: CHART_COLORS.green,
                color: "#fff",
                borderRadius: 6,
                height: 30,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              {p.value}
            </Box>
          </Box>
        </Group>
      ))}
    </Stack>
  );
}
