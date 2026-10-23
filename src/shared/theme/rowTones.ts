/**
 * Row background tokens for state colors. Visual-only: the selected intensity
 * is a temporary comparison aid and never affects business rules.
 */
export type RowIntensity = "atual" | "leve" | "moderada";

export const ROW_INTENSITY_LABEL: Record<RowIntensity, string> = {
  atual: "Atual",
  leve: "Levemente saturada",
  moderada: "Moderadamente saturada",
};

export const ROW_TONE_TOKENS: Record<RowIntensity, { red: string; green: string; amber: string }> =
  {
    atual: { red: "#FFF0F1", green: "#ECFDF3", amber: "#FFF7E6" },
    leve: { red: "#FFDDE1", green: "#D5F8E5", amber: "#FFEDBE" },
    moderada: { red: "#FFC4CD", green: "#B8EFD0", amber: "#FFE29A" },
  };

const KEY = "conciliacao:intensidade-cores";

export function applyRowIntensity(value: RowIntensity) {
  if (typeof document === "undefined") return;
  const t = ROW_TONE_TOKENS[value];
  const root = document.documentElement.style;
  root.setProperty("--row-red", t.red);
  root.setProperty("--row-green", t.green);
  root.setProperty("--row-amber", t.amber);
  window.localStorage.setItem(KEY, value);
}

export function storedRowIntensity(): RowIntensity {
  if (typeof window === "undefined") return "atual";
  const v = window.localStorage.getItem(KEY);
  return v === "leve" || v === "moderada" ? v : "atual";
}
