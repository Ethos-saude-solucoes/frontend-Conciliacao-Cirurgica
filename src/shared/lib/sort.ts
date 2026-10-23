export function compareValues(a: string | number, b: string | number, dir: "asc" | "desc") {
  const result =
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "pt-BR");
  return dir === "asc" ? result : -result;
}
