import type { OriginalOccurrence } from "../models/types";

/**
 * Analytical dashboard rules.
 * Inputs are ONLY original occurrences + filters. Resolutions, balances and
 * verifications are intentionally not accepted, so they cannot affect results.
 */

export interface DashboardFilters {
  from?: string | null; // yyyy-mm-dd
  to?: string | null;
}

export interface SeriesPoint {
  label: string;
  value: number;
}

export interface DashboardResult {
  kpis: { totalOccurrences: number; materialPercent: number; medicationPercent: number };
  g01: SeriesPoint[];
  g02: SeriesPoint[];
  g02All: SeriesPoint[];
  g03: SeriesPoint[];
  g04: SeriesPoint[];
  g05: SeriesPoint[];
  g06: SeriesPoint[];
  g07: SeriesPoint[];
  g08: SeriesPoint[];
  g09: SeriesPoint[];
  g10: { month: string | null; points: SeriesPoint[] };
}

export const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function parts(localIso: string) {
  return {
    y: Number(localIso.slice(0, 4)),
    m: Number(localIso.slice(5, 7)),
    d: Number(localIso.slice(8, 10)),
    h: Number(localIso.slice(11, 13)),
  };
}

/** Monday = 0 … Sunday = 6, timezone-independent. */
export function weekdayMondayFirst(y: number, m: number, d: number) {
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Week of month (1-based), weeks running Monday→Sunday, partial weeks included. */
export function weekOfMonth(y: number, m: number, d: number) {
  const offset = weekdayMondayFirst(y, m, 1);
  return Math.floor((d - 1 + offset) / 7) + 1;
}

export function weeksInMonth(y: number, m: number) {
  return weekOfMonth(y, m, daysInMonth(y, m));
}

export function uniqueOccurrences(occurrences: readonly OriginalOccurrence[]) {
  const map = new Map<string, OriginalOccurrence>();
  for (const o of occurrences) if (!map.has(o.id)) map.set(o.id, o);
  return [...map.values()];
}

export function filterOccurrences(
  occurrences: readonly OriginalOccurrence[],
  f: DashboardFilters,
): OriginalOccurrence[] {
  return uniqueOccurrences(occurrences).filter((o) => {
    const day = o.occurredAt.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
  });
}

function countBy(
  list: OriginalOccurrence[],
  key: (o: OriginalOccurrence) => string,
): SeriesPoint[] {
  const map = new Map<string, number>();
  for (const o of list) map.set(key(o), (map.get(key(o)) ?? 0) + 1);
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
}

function percent(part: number, total: number) {
  return total === 0 ? 0 : Math.round((part / total) * 1000) / 10;
}

export function computeDashboard(
  occurrences: readonly OriginalOccurrence[],
  filters: DashboardFilters,
  g10Month?: string | null,
): DashboardResult {
  const list = filterOccurrences(occurrences, filters);
  const total = list.length;
  const materials = list.filter((o) => o.category === "material").length;

  // G01 – contiguous months between first and last occurrence
  const monthKeys = list.map((o) => o.occurredAt.slice(0, 7)).sort();
  const g01: SeriesPoint[] = [];
  if (monthKeys.length) {
    const counts = new Map<string, number>();
    for (const k of monthKeys) counts.set(k, (counts.get(k) ?? 0) + 1);
    let [y, m] = monthKeys[0]!.split("-").map(Number) as [number, number];
    const last = monthKeys[monthKeys.length - 1]!;
    for (;;) {
      const key = `${y}-${String(m).padStart(2, "0")}`;
      g01.push({ label: `${MONTHS[m - 1]}/${String(y).slice(2)}`, value: counts.get(key) ?? 0 });
      if (key === last) break;
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  const g02All = countBy(list, (o) => o.itemName);

  const g07 = WEEKDAYS.map((label) => ({ label, value: 0 }));
  const g08 = Array.from({ length: 24 }, (_, h) => ({
    label: `${String(h).padStart(2, "0")}h`,
    value: 0,
  }));
  const g09 = MONTHS.map((label) => ({ label, value: 0 }));
  for (const o of list) {
    const p = parts(o.occurredAt);
    g07[weekdayMondayFirst(p.y, p.m, p.d)]!.value += 1;
    g08[p.h]!.value += 1;
    g09[p.m - 1]!.value += 1;
  }

  // G10 – only dates belonging to the selected month
  const month: string | null = g10Month ?? monthKeys[monthKeys.length - 1] ?? null;
  let g10Points: SeriesPoint[] = [];
  if (month) {
    const [y, m] = month.split("-").map(Number) as [number, number];
    g10Points = Array.from({ length: weeksInMonth(y, m) }, (_, i) => ({
      label: `Semana ${i + 1}`,
      value: 0,
    }));
    for (const o of list) {
      if (o.occurredAt.slice(0, 7) !== month) continue;
      const p = parts(o.occurredAt);
      g10Points[weekOfMonth(p.y, p.m, p.d) - 1]!.value += 1;
    }
  }

  return {
    kpis: {
      totalOccurrences: total,
      materialPercent: percent(materials, total),
      medicationPercent: percent(total - materials, total),
    },
    g01,
    g02: g02All.slice(0, 10),
    g02All,
    g03: countBy(list, (o) => o.surgeryType),
    g04: countBy(list, (o) => o.surgeonName),
    g05: countBy(list, (o) => o.nurseName),
    g06: countBy(list, (o) => o.room),
    g07,
    g08,
    g09,
    g10: { month, points: g10Points },
  };
}
