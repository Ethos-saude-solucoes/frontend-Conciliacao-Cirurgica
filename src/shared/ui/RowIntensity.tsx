import { Select } from "@mantine/core";
import { Palette } from "lucide-react";
import { useEffect, useState } from "react";
import {
  applyRowIntensity,
  ROW_INTENSITY_LABEL,
  storedRowIntensity,
  type RowIntensity,
} from "@/shared/theme/rowTones";

/** Temporary selector to compare row color intensities. */
export function RowIntensitySelector() {
  const [value, setValue] = useState<RowIntensity>("atual");
  useEffect(() => {
    const v = storedRowIntensity();
    setValue(v);
    applyRowIntensity(v);
  }, []);
  return (
    <Select
      aria-label="Intensidade das cores (temporário)"
      title="Intensidade das cores (temporário)"
      size="xs"
      w={210}
      leftSection={<Palette size={14} />}
      allowDeselect={false}
      data={(Object.keys(ROW_INTENSITY_LABEL) as RowIntensity[]).map((k) => ({
        value: k,
        label: ROW_INTENSITY_LABEL[k],
      }))}
      value={value}
      onChange={(v) => {
        if (!v) return;
        setValue(v as RowIntensity);
        applyRowIntensity(v as RowIntensity);
      }}
      visibleFrom="sm"
    />
  );
}
