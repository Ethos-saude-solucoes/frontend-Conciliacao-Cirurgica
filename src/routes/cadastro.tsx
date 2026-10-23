import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Alert, Anchor, Button, PasswordInput, Select, Stack, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useState, type FormEvent } from "react";
import { ROLE_LABEL, type Role } from "@/domain/models/types";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { session } from "@/features/auth/session";

export const Route = createFileRoute("/cadastro")({
  head: () => ({
    meta: [
      { title: "Cadastro demonstrativo · Conciliação Cirúrgica" },
      { name: "description", content: "Cadastro de usuário em ambiente de demonstração." },
      { property: "og:title", content: "Cadastro · Conciliação Cirúrgica" },
      { property: "og:description", content: "Cadastro de usuário em ambiente de demonstração." },
    ],
  }),
  component: SignupPage,
});

type Errors = Partial<Record<"name" | "email" | "password" | "confirm" | "role", string>>;

function SignupPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", role: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const n: Errors = {};
    if (form.name.trim().length < 3) n.name = "Informe o nome completo.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) n.email = "E-mail inválido.";
    if (form.password.length < 8) n.password = "A senha deve ter ao menos 8 caracteres.";
    if (form.confirm !== form.password) n.confirm = "As senhas não coincidem.";
    if (!form.role) n.role = "Selecione o perfil.";
    setErrors(n);
    setFailure(null);
    if (Object.keys(n).length) return;
    setLoading(true);
    try {
      await session.register(form.name, form.email, form.password, form.role as Role);
      notifications.show({
        color: "ethosGreen",
        title: "Cadastro criado",
        message: "Use seu e-mail e senha para entrar (válido nesta sessão).",
      });
      navigate({ to: "/" });
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "Não foi possível concluir o cadastro.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Cadastro demonstrativo"
      subtitle="Apenas para demonstração. Nenhum dado é enviado a serviços externos."
    >
      <form onSubmit={submit} noValidate>
        <Stack>
          {failure && <Alert color="red">{failure}</Alert>}
          <TextInput
            label="Nome completo"
            value={form.name}
            onChange={(e) => set("name")(e.currentTarget.value)}
            error={errors.name}
          />
          <TextInput
            label="E-mail"
            value={form.email}
            onChange={(e) => set("email")(e.currentTarget.value)}
            error={errors.email}
          />
          <PasswordInput
            label="Senha"
            value={form.password}
            onChange={(e) => set("password")(e.currentTarget.value)}
            error={errors.password}
          />
          <PasswordInput
            label="Confirmação de senha"
            value={form.confirm}
            onChange={(e) => set("confirm")(e.currentTarget.value)}
            error={errors.confirm}
          />
          <Select
            label="Perfil (cenário de demonstração)"
            data={(Object.keys(ROLE_LABEL) as Role[]).map((r) => ({
              value: r,
              label: ROLE_LABEL[r],
            }))}
            value={form.role || null}
            onChange={(v) => set("role")(v ?? "")}
            error={errors.role}
          />
          <Button type="submit" loading={loading}>
            Criar cadastro
          </Button>
          <Anchor component={Link} to="/" size="sm" ta="center">
            Voltar ao login
          </Anchor>
        </Stack>
      </form>
    </AuthLayout>
  );
}
