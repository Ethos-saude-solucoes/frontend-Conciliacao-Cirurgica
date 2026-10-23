import { Button, Group, Modal, NumberInput, Stack, Text, TextInput, Textarea } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useEffect, useState } from "react";
import type { OriginalOccurrence, Resolution } from "@/domain/models/types";
import {
  divergenceBalance,
  validateResolutionQuantity,
  validateVerificationObservation,
} from "@/domain/rules/divergence";
import { repository } from "@/infrastructure/repositories";

export function ResolutionModal({
  occurrence,
  resolutions,
  professional,
  onClose,
}: {
  occurrence: OriginalOccurrence | null;
  resolutions: readonly Resolution[];
  /** Not shown in the form; still recorded on the resolution for traceability. */
  professional: string;
  onClose: () => void;
}) {
  const [qty, setQty] = useState<number | string>(1);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ qty?: string; note?: string }>({});

  useEffect(() => {
    if (occurrence) {
      setQty(1);
      setNote("");
      setErrors({});
    }
  }, [occurrence]);

  if (!occurrence) return <Modal opened={false} onClose={onClose} />;
  const b = divergenceBalance(occurrence, resolutions);
  const n = typeof qty === "number" ? qty : Number(qty);

  function submit() {
    const e: typeof errors = {};
    const qErr = validateResolutionQuantity(n, b.pending);
    if (qErr) e.qty = qErr;
    const oErr = validateVerificationObservation(note, occurrence!.requiresVerificationObservation);
    if (oErr) e.note = oErr;
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      // Timestamp and responsible professional are recorded internally by the repository.
      repository.addResolution({
        occurrenceId: occurrence!.id,
        quantity: n,
        justification: note,
        professional,
      });
      const remaining = b.pending - n;
      notifications.show({
        color: "ethosGreen",
        title: remaining === 0 ? "Divergência verificada" : "Verificação parcial registrada",
        message:
          remaining === 0
            ? `${occurrence!.id} foi integralmente verificada.`
            : `Saldo pendente: ${remaining}.`,
      });
      onClose();
    } catch (err) {
      notifications.show({
        color: "red",
        title: "Não foi possível registrar",
        message: err instanceof Error ? err.message : "Erro inesperado.",
      });
    }
  }

  return (
    <Modal
      opened
      onClose={onClose}
      title={<Text fw={700}>Registrar verificação</Text>}
      size="md"
      centered
    >
      <Stack>
        <TextInput
          label="Divergência selecionada"
          value={`${occurrence.id} — ${occurrence.itemName}`}
          readOnly
        />
        <NumberInput
          label="Quantidade a verificar"
          min={1}
          max={b.pending}
          allowDecimal={false}
          value={qty}
          onChange={setQty}
          error={errors.qty}
          disabled={b.pending === 0}
        />
        <Textarea
          label="Observação"
          withAsterisk={occurrence.requiresVerificationObservation}
          required={occurrence.requiresVerificationObservation}
          description={
            occurrence.requiresVerificationObservation ? "Obrigatória para este item." : "Opcional."
          }
          autosize
          minRows={3}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          error={errors.note}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Cancelar
          </Button>
          <Button color="ethosGreen" onClick={submit} disabled={b.pending === 0}>
            Registrar verificação
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
