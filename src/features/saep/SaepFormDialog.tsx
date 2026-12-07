import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Grid,
  Group,
  Modal,
  NumberInput,
  Radio,
  Stack,
  Text,
  TextInput,
  Textarea,
  Badge,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import type { SaepForm, Surgery, User } from "@/domain/models/types";
import { validateSaep } from "@/domain/rules/saepValidation";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import { downloadSaepPdf } from "@/infrastructure/pdf/pdfGenerators";
import { DownloadPdfButton } from "@/features/documents/DownloadPdfButton";

const checkInOptions = [
  ["identificacao_paciente", "Identificação do paciente"],
  ["jejum", "Jejum"],
  ["banho_pre_operatorio", "Banho pré-operatório"],
  ["retirada_proteses_adornos", "Retirada de próteses e adornos"],
  ["tcle_assinado", "TCLE assinado"],
];
const anesthesiaOptions = [
  ["geral", "Geral"],
  ["sedacao", "Sedação"],
  ["raquidiana", "Raquidiana"],
  ["peridural", "Peridural"],
  ["outra", "Outra"],
];
const specimenOptions = [
  ["anatomopatologico", "Anatomopatológico"],
  ["congelacao", "Congelação"],
  ["cultura", "Cultura"],
];

function blankForm(surgery: Surgery, user: User): SaepForm {
  const time = new Date().toISOString();
  return {
    id: `SAEP-${surgery.id}`,
    surgeryId: surgery.id,
    status: "nao_iniciado",
    createdBy: user.id,
    createdAt: time,
    updatedBy: user.id,
    updatedAt: time,
    version: 0,
    identification: { etiquetaPaciente: surgery.patientName, data: "" },
    checkInCc: {
      itensVerificados: [],
      cirurgiaProposta: surgery.procedure,
      alergia: false,
      horarioChegada: "",
    },
    perioperative: {
      chegadaSala: "",
      inicioAnestesia: "",
      inicioCirurgia: "",
      terminoCirurgia: "",
      terminoAnestesia: "",
      anestesista: surgery.anesthetistName,
      tipoAnestesia: [],
      cirurgiaRealizada: "",
      numeroSala: surgery.room,
      cirurgiao: surgery.surgeonName,
      residente: "",
      circulante: user.role === "enfermagem_circulante" ? user.name : "",
      enfermeiro: "",
    },
    surgicalSpecimens: { especimesEnviados: [] },
    patientDestination: { destino: "", saidaSala: "" },
    nursingNote: { anestesia: "", avp: "", curativos: "", dispositivos: "" },
  };
}

export function SaepFormDialog({
  surgery,
  user,
  opened,
  onClose,
}: {
  surgery: Surgery;
  user: User;
  opened: boolean;
  onClose: () => void;
}) {
  const stored = useSyncExternalStore(
    clinicalWorkflowRepository.subscribeWorkflow,
    clinicalWorkflowRepository.getWorkflowSnapshot,
    clinicalWorkflowRepository.getWorkflowSnapshot,
  ).saepForms.find((form) => form.surgeryId === surgery.id);
  const [draft, setDraft] = useState<SaepForm>(() => stored ?? blankForm(surgery, user));
  useEffect(() => {
    if (opened) setDraft(stored ?? blankForm(surgery, user));
  }, [opened, stored, surgery, user]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const form = draft;
  const readonly =
    form.status === "finalizado" ||
    (user.role !== "chefia" && user.role !== "enfermagem_circulante");
  const update = (section: keyof SaepForm, field: string, value: unknown) => {
    setDraft(
      (current) =>
        ({
          ...current,
          [section]: { ...(current[section] as object), [field]: value },
        }) as SaepForm,
    );
  };
  const timeFields = [
    "horarioChegada",
    "chegadaSala",
    "inicioAnestesia",
    "inicioCirurgia",
    "terminoCirurgia",
    "terminoAnestesia",
    "saidaSala",
  ];
  const input = (
    section: keyof SaepForm,
    field: string,
    label: string,
    props: Record<string, unknown> = {},
  ) => {
    const values = form[section] as unknown as Record<string, unknown>;
    const value = String(values[field] ?? "");
    const key = `${section}.${field}`;
    return (
      <TextInput
        label={label}
        value={value}
        onChange={(event) => {
          const entered = event.currentTarget.value;
          if (field !== "data" && !timeFields.includes(field)) {
            update(section, field, entered);
            return;
          }
          const digits = entered.replace(/\D/g, "").slice(0, field === "data" ? 8 : 4);
          const masked =
            field === "data"
              ? digits.length > 4
                ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
                : digits.length > 2
                  ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                  : digits
              : digits.length > 2
                ? `${digits.slice(0, 2)}:${digits.slice(2)}`
                : digits;
          update(section, field, masked);
        }}
        error={errors[key]}
        disabled={readonly}
        {...props}
      />
    );
  };
  const finalErrors = useMemo(() => Object.values(errors), [errors]);
  const handleSave = () => {
    const validation = validateSaep(form, false);
    setErrors(validation);
    if (Object.keys(validation).length) {
      setSubmitError("Corrija os formatos destacados antes de salvar.");
      return;
    }
    setSaving(true);
    setSubmitError("");
    try {
      const { alergiaDescricao, ...checkInWithoutAllergy } = form.checkInCc;
      const { outroTipoAnestesia, ...perioperativeWithoutOther } = form.perioperative;
      const cleaned: SaepForm = {
        ...form,
        checkInCc: form.checkInCc.alergia ? form.checkInCc : checkInWithoutAllergy,
        perioperative: form.perioperative.tipoAnestesia.includes("outra")
          ? form.perioperative
          : perioperativeWithoutOther,
        surgicalSpecimens: {
          ...form.surgicalSpecimens,
          ...(!form.surgicalSpecimens.especimesEnviados.includes("anatomopatologico")
            ? { quantidadeAnatomopatologico: undefined }
            : {}),
          ...(!form.surgicalSpecimens.especimesEnviados.includes("congelacao")
            ? { quantidadeCongelacao: undefined }
            : {}),
          ...(!form.surgicalSpecimens.especimesEnviados.includes("cultura")
            ? { quantidadeCultura: undefined }
            : {}),
        } as SaepForm["surgicalSpecimens"],
      };
      void alergiaDescricao;
      void outroTipoAnestesia;
      clinicalWorkflowRepository.saveSaepDraft(cleaned, user.id);
      notifications.show({
        title: "Rascunho salvo",
        message: "Os dados do SAEP foram armazenados.",
        color: "green",
      });
      onClose();
    } catch {
      setSubmitError("Não foi possível salvar o SAEP. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };
  const handleFinalize = () => {
    const validation = validateSaep(form, true);
    setErrors(validation);
    if (Object.keys(validation).length) {
      setSubmitError("Preencha os campos obrigatórios e corrija os valores destacados.");
      return;
    }
    try {
      clinicalWorkflowRepository.saveSaepDraft(form, user.id);
      const finalized = clinicalWorkflowRepository.finalizeSaep(surgery.id, user.id);
      downloadSaepPdf(finalized, surgery);
      setSubmitError("");
      notifications.show({
        title: "SAEP finalizado",
        message: "O formulário entrou em modo de consulta.",
        color: "green",
      });
      onClose();
    } catch {
      setSubmitError("Não foi possível finalizar o SAEP. Verifique os dados e tente novamente.");
    }
  };
  const checks = (section: keyof SaepForm, field: string, label: string, options: string[][]) => {
    const selected = (form[section] as unknown as Record<string, unknown>)[field] as string[];
    return (
      <Checkbox.Group
        label={label}
        value={selected}
        onChange={(value) => update(section, field, value)}
      >
        <Group mt="xs">
          {options.map(([value, text]) => (
            <Checkbox key={value} value={value} label={text} disabled={readonly} />
          ))}
        </Group>
      </Checkbox.Group>
    );
  };
  const number = (field: string, label: string) => (
    <NumberInput
      label={label}
      min={1}
      allowDecimal={false}
      value={
        (form.surgicalSpecimens[field as keyof typeof form.surgicalSpecimens] as
          number | undefined) ?? ""
      }
      onChange={(value) =>
        update("surgicalSpecimens", field, typeof value === "number" ? value : undefined)
      }
      error={errors[`surgicalSpecimens.${field}`]}
      disabled={readonly}
    />
  );
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Formulário Institucional SAEP · ${surgery.code}`}
      size="100%"
    >
      <Stack gap="lg">
        <Group>
          <Badge
            color={
              form.status === "finalizado"
                ? "green"
                : form.status === "rascunho"
                  ? "yellow"
                  : "gray"
            }
          >
            {form.status === "finalizado"
              ? "Finalizado"
              : form.status === "rascunho"
                ? "Rascunho"
                : "Não iniciado"}
          </Badge>
          {form.status === "finalizado" && (
            <Text size="sm">
              Finalizado por {form.finalizadoPor ?? form.updatedBy} em{" "}
              {form.finalizadoEm ?? form.updatedAt} · versão {form.version.toFixed(1)}
            </Text>
          )}
        </Group>
        {submitError && (
          <Alert color="red" title="Não foi possível concluir">
            {submitError}
          </Alert>
        )}
        {finalErrors.length > 0 && (
          <Alert color="red" title="Campos a revisar">
            {finalErrors.join(" · ")}
          </Alert>
        )}
        <section>
          <Text fw={700} mb="sm">
            1. Identificação
          </Text>
          <Grid>
            <Grid.Col span={{ base: 12, md: 6 }}>
              {input("identification", "etiquetaPaciente", "Etiqueta/Paciente", {
                required: !readonly,
              })}
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 6 }}>
              {input("identification", "data", "Data (DD/MM/AAAA)", {
                placeholder: "DD/MM/AAAA",
                required: !readonly,
              })}
            </Grid.Col>
          </Grid>
        </section>
        <section>
          <Text fw={700} mb="sm">
            2. Check-in Centro Cirúrgico
          </Text>
          <Stack>
            {checks(
              "checkInCc",
              "itensVerificados",
              "Itens verificados no check-in",
              checkInOptions,
            )}
            {input("checkInCc", "cirurgiaProposta", "Cirurgia proposta", { required: !readonly })}
            <Checkbox
              label="Alergia"
              checked={form.checkInCc.alergia}
              onChange={(event) => update("checkInCc", "alergia", event.currentTarget.checked)}
              disabled={readonly}
            />
            {form.checkInCc.alergia &&
              input("checkInCc", "alergiaDescricao", "Qual alergia?", { required: !readonly })}
            {input("checkInCc", "horarioChegada", "Horário de chegada (HH:MM)", {
              placeholder: "HH:MM",
            })}
          </Stack>
        </section>
        <section>
          <Text fw={700} mb="sm">
            3. Perioperatório
          </Text>
          <Grid>
            {(
              [
                ["chegadaSala", "Chegada na sala"],
                ["inicioAnestesia", "Início da anestesia"],
                ["inicioCirurgia", "Início da cirurgia"],
                ["terminoCirurgia", "Término da cirurgia"],
                ["terminoAnestesia", "Término da anestesia"],
              ] as const
            ).map(([field, label]) => (
              <Grid.Col span={{ base: 12, md: 4 }} key={field}>
                {input("perioperative", field, `${label} (HH:MM)`, { placeholder: "HH:MM" })}
              </Grid.Col>
            ))}
            {(
              [
                ["anestesista", "Anestesista"],
                ["cirurgiaRealizada", "Cirurgia realizada"],
                ["numeroSala", "Número da sala"],
                ["cirurgiao", "Cirurgião(a)"],
                ["residente", "Residente"],
                ["circulante", "Circulante"],
                ["enfermeiro", "Enfermeiro(a)"],
              ] as const
            ).map(([field, label]) => (
              <Grid.Col span={{ base: 12, md: 6 }} key={field}>
                {input("perioperative", field, label, {
                  required:
                    [
                      "anestesista",
                      "cirurgiaRealizada",
                      "numeroSala",
                      "cirurgiao",
                      "circulante",
                      "enfermeiro",
                    ].includes(field) && !readonly,
                })}
              </Grid.Col>
            ))}
            <Grid.Col span={12}>
              {checks("perioperative", "tipoAnestesia", "Tipo de anestesia", anesthesiaOptions)}
            </Grid.Col>
            {form.perioperative.tipoAnestesia.includes("outra") && (
              <Grid.Col span={12}>
                {input("perioperative", "outroTipoAnestesia", "Outro tipo de anestesia")}
              </Grid.Col>
            )}
          </Grid>
        </section>
        <section>
          <Text fw={700} mb="sm">
            4. Espécimes Cirúrgicos
          </Text>
          <Stack>
            {checks(
              "surgicalSpecimens",
              "especimesEnviados",
              "Espécimes enviados",
              specimenOptions,
            )}
            <Grid>
              {form.surgicalSpecimens.especimesEnviados.includes("anatomopatologico") && (
                <Grid.Col span={{ base: 12, md: 4 }}>
                  {number("quantidadeAnatomopatologico", "Quantidade de peças anatomopatológicas")}
                </Grid.Col>
              )}
              {form.surgicalSpecimens.especimesEnviados.includes("congelacao") && (
                <Grid.Col span={{ base: 12, md: 4 }}>
                  {number("quantidadeCongelacao", "Quantidade de peças para congelação")}
                </Grid.Col>
              )}
              {form.surgicalSpecimens.especimesEnviados.includes("cultura") && (
                <Grid.Col span={{ base: 12, md: 4 }}>
                  {number("quantidadeCultura", "Quantidade de amostras para cultura")}
                </Grid.Col>
              )}
            </Grid>
          </Stack>
        </section>
        <section>
          <Text fw={700} mb="sm">
            5. Destino do Paciente
          </Text>
          <Radio.Group
            label="Destino do paciente"
            withAsterisk
            value={form.patientDestination.destino}
            onChange={(value) => update("patientDestination", "destino", value)}
            error={errors["patientDestination.destino"]}
          >
            <Group mt="xs">
              {[
                ["repai", "REPAI"],
                ["uti", "UTI"],
                ["uci", "UCI"],
                ["alta_hospitalar", "Alta hospitalar"],
                ["obito", "Óbito"],
              ].map(([value, label]) => (
                <Radio key={value} value={value} label={label} disabled={readonly} />
              ))}
            </Group>
          </Radio.Group>
          {input("patientDestination", "saidaSala", "Saída da sala (HH:MM)", {
            placeholder: "HH:MM",
          })}
        </section>
        <section>
          <Text fw={700} mb="sm">
            6. Anotação de Enfermagem
          </Text>
          <Grid>
            {(
              [
                ["anestesia", "Anestesia"],
                ["avp", "AVP"],
                ["curativos", "Curativos"],
                ["dispositivos", "Dispositivos"],
              ] as const
            ).map(([field, label]) => (
              <Grid.Col span={{ base: 12, md: 6 }} key={field}>
                <Textarea
                  label={label}
                  minRows={3}
                  value={form.nursingNote[field]}
                  onChange={(event) => update("nursingNote", field, event.currentTarget.value)}
                  disabled={readonly}
                />
              </Grid.Col>
            ))}
          </Grid>
        </section>
        <Group justify="flex-end">
          {form.status === "finalizado" && (
            <DownloadPdfButton
              label="Baixar SAEP"
              onDownload={() => {
                downloadSaepPdf(form, surgery);
                onClose();
              }}
            />
          )}
          {!readonly && (
            <>
              <Button loading={saving} variant="light" onClick={handleSave}>
                Salvar rascunho
              </Button>
              <Button onClick={handleFinalize}>Finalizar e baixar SAEP</Button>
            </>
          )}
        </Group>
      </Stack>
    </Modal>
  );
}
