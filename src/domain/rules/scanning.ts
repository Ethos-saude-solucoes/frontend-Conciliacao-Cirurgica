export const MAX_NURSING_OBSERVATION_LENGTH = 200;

export function validateNursingObservationText(text: string): string | undefined {
  if (!text.trim()) return "A observação não pode ficar vazia.";
  if (text.length > MAX_NURSING_OBSERVATION_LENGTH)
    return `A observação deve ter no máximo ${MAX_NURSING_OBSERVATION_LENGTH} caracteres.`;
  return undefined;
}
