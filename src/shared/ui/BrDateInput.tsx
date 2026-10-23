import { DateInput } from "@mantine/dates";
import { Calendar } from "lucide-react";

const toDate = (v: string) => (v ? new Date(`${v}T00:00:00`) : null);
const toIso = (d: Date | null) =>
  d
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
    : "";

/** Date field displayed as dd/MM/aaaa; value is an ISO day string ("" = empty). */
export function BrDateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <DateInput
      label={label}
      placeholder="dd/mm/aaaa"
      valueFormat="DD/MM/YYYY"
      clearable
      leftSection={<Calendar size={14} />}
      value={toDate(value)}
      onChange={(d) => onChange(toIso(d))}
    />
  );
}
