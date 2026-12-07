import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Grid,
  Modal,
  Radio,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import type { AnatomicalSpecimen, SignOutForm, Surgery, User } from "@/domain/models/types";
import { ROLE_LABEL } from "@/domain/models/types";
import { validateSignOut } from "@/domain/rules/signOutValidation";
import { clinicalWorkflowRepository } from "@/infrastructure/repositories";
import { downloadSignOutPdf } from "@/infrastructure/pdf/pdfGenerators";
import { DownloadPdfButton } from "@/features/documents/DownloadPdfButton";

function blankSignOut(surgery: Surgery, user: User): SignOutForm {
  const timestamp = new Date().toISOString();
  return {
    id: `SIGNOUT-${surgery.id}`,
    surgeryId: surgery.id,
    status: "nao_iniciado",
    section1: {
      procedimentoRealizado: surgery.procedure,
      especialidade: "",
      contagemCompressas: null,
      contagemGazes: null,
      fornecidas: "",
      conferencia: "",
      contagemInstrumentos: null,
      instrumentosFornecidos: "",
      instrumentosConferencia: "",
      curativosDispositivos: null,
      breveDescricao: "",
      reservaHemocomponente: null,
    },
    specimens: [],
    createdBy: user.id,
    createdAt: timestamp,
    updatedBy: user.id,
    updatedAt: timestamp,
    version: 0,
  };
}

function actorLabel(user: User) {
  return `${user.name} (${ROLE_LABEL[user.role]} · ${user.id})`;
}

export function SignOutDialog({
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
  const snapshot = useSyncExternalStore(
    clinicalWorkflowRepository.subscribeWorkflow,
    clinicalWorkflowRepository.getWorkflowSnapshot,
    clinicalWorkflowRepository.getWorkflowSnapshot,
  );
  const stored = snapshot.signOutForms.find((form) => form.surgeryId === surgery.id);
  const [form, setForm] = useState<SignOutForm>(() => stored ?? blankSignOut(surgery, user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const isNursing = user.role === "chefia" || user.role === "enfermagem_circulante";
  const canViewForm = isNursing || user.role === "medico" || user.role === "cirurgiao";
  const readonly = !isNursing || form.status === "finalizado";

  useEffect(() => {
    if (opened) {
      setForm(stored ?? blankSignOut(surgery, user));
      setErrors({});
      setMessage("");
    }
  }, [opened, stored, surgery, user]);

  const updateSection = (field: keyof SignOutForm["section1"], value: string | boolean | null) =>
    setForm((current) => ({ ...current, section1: { ...current.section1, [field]: value } }));
  const updateSpecimen = (
    id: string,
    field: keyof AnatomicalSpecimen,
    value: string | boolean | null,
  ) =>
    setForm((current) => ({
      ...current,
      specimens: current.specimens.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  const addSpecimen = () => {
    if (form.specimens.length >= 15) return;
    setForm((current) => ({
      ...current,
      specimens: [
        ...current.specimens,
        { id: `piece-${crypto.randomUUID()}`, nome: "", liquido: "", congelacao: null },
      ],
    }));
  };
  const removeSpecimen = (id: string) =>
    setForm((current) => ({
      ...current,
      specimens: current.specimens.filter((item) => item.id !== id),
    }));
  const field = (key: keyof SignOutForm["section1"], label: string, enabled = true) => {
    const value = form.section1[key];
    if (typeof value !== "string") return null;
    return (
      <TextInput
        label={label}
        value={value}
        onChange={(event) => updateSection(key, event.currentTarget.value)}
        error={errors[`section1.${key}`]}
        disabled={readonly || !enabled}
      />
    );
  };
  const choice = (key: keyof SignOutForm["section1"], label: string) => {
    const selected = form.section1[key];
    return (
      <Radio.Group
        label={label}
        value={selected === null ? "" : selected ? "sim" : "nao"}
        error={errors[`section1.${key}`]}
        onChange={(value) => updateSection(key, value === "sim")}
      >
        <Group mt="xs">
          <Radio value="sim" label="Sim" disabled={readonly} />
          <Radio value="nao" label="Não" disabled={readonly} />
        </Group>
      </Radio.Group>
    );
  };
  const saveDraft = () => {
    const validation = validateSignOut(form);
    setErrors(validation);
    setMessage("");
    if (Object.keys(validation).length) {
      setMessage("Revise os dados destacados antes de salvar.");
      return;
    }
    setSaving(true);
    try {
      const saved = clinicalWorkflowRepository.saveSignOutDraft(form, user.id);
      setForm(saved);
      notifications.show({
        title: "Rascunho salvo",
        message: "A Saída de Sala foi salva para esta cirurgia.",
        color: "green",
      });
      onClose();
    } catch {
      setMessage("Não foi possível salvar o rascunho. Verifique os dados e tente novamente.");
    } finally {
      setSaving(false);
    }
  };
  const finalize = () => {
    const validation = validateSignOut(
      form,
      true,
      snapshot.medicalPieceVerifications.find((record) => record.surgeryId === surgery.id),
    );
    setErrors(validation);
    setMessage("");
    if (Object.keys(validation).length) {
      setMessage(
        "Preencha os campos obrigatórios e complete cada peça anatômica antes de finalizar.",
      );
      return;
    }
    try {
      clinicalWorkflowRepository.saveSignOutDraft(form, user.id);
      const saved = clinicalWorkflowRepository.finalizeSignOut(
        surgery.id,
        user.id,
        actorLabel(user),
      );
      setForm(saved);
      downloadSignOutPdf(saved, surgery);
      notifications.show({
        title: "Saída de Sala finalizada",
        message: "O formulário agora está em modo de consulta.",
        color: "green",
      });
      onClose();
    } catch {
      setMessage("Não foi possível finalizar. Verifique os campos obrigatórios.");
    }
  };
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Registro de Saída de Sala · ${surgery.code}`}
      size="xl"
    >
      <Stack gap="md">
        {canViewForm && (
          <>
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
                  Finalizado por {form.finalizadoPor} em {form.finalizadoEm} · versão {form.version}
                </Text>
              )}
            </Group>
            {message && (
              <Alert color="red" title="Ação não concluída">
                {message}
              </Alert>
            )}
            <Text fw={700}>Seção 1 — Saída de Sala / Enfermagem</Text>
            {field("procedimentoRealizado", "Procedimento realizado")}
            {field("especialidade", "Especialidade")}
            {choice("contagemCompressas", "Contagem de compressas")}
            <Stack gap="sm">
              <Grid align="end">
                <Grid.Col span={{ base: 12, md: 4 }}>
                  {choice("contagemGazes", "Contagem de gazes")}
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 8 }}>
                  <Grid>
                    <Grid.Col span={6}>
                      {field(
                        "fornecidas",
                        "Fornecidas (gazes)",
                        form.section1.contagemGazes === true,
                      )}
                    </Grid.Col>
                    <Grid.Col span={6}>
                      {field(
                        "conferencia",
                        "Conferência (gazes)",
                        form.section1.contagemGazes === true,
                      )}
                    </Grid.Col>
                  </Grid>
                </Grid.Col>
              </Grid>
              <Grid align="end">
                <Grid.Col span={{ base: 12, md: 4 }}>
                  {choice("contagemInstrumentos", "Contagem de instrumentos")}
                </Grid.Col>
                <Grid.Col span={{ base: 12, md: 8 }}>
                  <Grid>
                    <Grid.Col span={6}>
                      {field(
                        "instrumentosFornecidos",
                        "Fornecidos (instrumentos)",
                        form.section1.contagemInstrumentos === true,
                      )}
                    </Grid.Col>
                    <Grid.Col span={6}>
                      {field(
                        "instrumentosConferencia",
                        "Conferência (instrumentos)",
                        form.section1.contagemInstrumentos === true,
                      )}
                    </Grid.Col>
                  </Grid>
                </Grid.Col>
              </Grid>
            </Stack>
            {choice("curativosDispositivos", "Curativos e dispositivos")}
            {
              <Textarea
                label="Breve descrição"
                value={form.section1.breveDescricao}
                onChange={(event) => updateSection("breveDescricao", event.currentTarget.value)}
                error={errors["section1.breveDescricao"]}
                disabled={readonly || form.section1.curativosDispositivos !== true}
              />
            }
            {choice("reservaHemocomponente", "Reserva de hemocomponente")}
            <Text fw={700} mt="md">
              Seção 2 — Cadastro Dinâmico de Peças Anatômicas ({form.specimens.length}/15)
            </Text>
            {form.specimens.map((specimen, index) => (
              <Stack
                key={specimen.id}
                p="sm"
                style={{ border: "1px solid var(--mantine-color-gray-3)", borderRadius: 8 }}
              >
                <Group justify="space-between">
                  <Text fw={600}>Peça #{String(index + 1).padStart(2, "0")}</Text>
                  <Button
                    color="red"
                    variant="subtle"
                    disabled={readonly}
                    onClick={() => removeSpecimen(specimen.id)}
                  >
                    Remover peça
                  </Button>
                </Group>
                <TextInput
                  label="Nome da peça"
                  value={specimen.nome}
                  onChange={(event) =>
                    updateSpecimen(specimen.id, "nome", event.currentTarget.value)
                  }
                  error={errors[`specimens.${index}.nome`]}
                  disabled={readonly}
                  required
                />
                <Select
                  label="Líquido"
                  data={["Formol 10%", "Soro Fisiológico", "A fresco / Sem líquido", "Outro"]}
                  value={specimen.liquido || null}
                  onChange={(value) => updateSpecimen(specimen.id, "liquido", value ?? "")}
                  error={errors[`specimens.${index}.liquido`]}
                  disabled={readonly}
                  required
                />
                <Radio.Group
                  label="Congelação"
                  value={specimen.congelacao === null ? "" : specimen.congelacao ? "sim" : "nao"}
                  error={errors[`specimens.${index}.congelacao`]}
                  onChange={(value) => updateSpecimen(specimen.id, "congelacao", value === "sim")}
                >
                  <Group mt="xs">
                    <Radio value="sim" label="Sim" disabled={readonly} />
                    <Radio value="nao" label="Não" disabled={readonly} />
                  </Group>
                </Radio.Group>
              </Stack>
            ))}
            {form.specimens.length >= 15 && (
              <Alert color="yellow">
                Limite institucional máximo de 15 peças anatômicas atingido.
              </Alert>
            )}
            <Button
              variant="light"
              onClick={addSpecimen}
              disabled={readonly || form.specimens.length >= 15}
            >
              + Adicionar Peça Anatômica
            </Button>
            <Group justify="flex-end">
              {form.status === "finalizado" && (
                <DownloadPdfButton
                  label="Baixar PDF da Saída de Sala"
                  onDownload={() => {
                    downloadSignOutPdf(form, surgery);
                    onClose();
                  }}
                />
              )}
              {isNursing && (
                <>
                  {form.status !== "finalizado" && (
                    <Button variant="light" loading={saving} onClick={saveDraft}>
                      Salvar rascunho
                    </Button>
                  )}
                  {form.status !== "finalizado" && (
                    <Button onClick={finalize}>Finalizar e baixar Saída de Sala</Button>
                  )}
                </>
              )}
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
}
