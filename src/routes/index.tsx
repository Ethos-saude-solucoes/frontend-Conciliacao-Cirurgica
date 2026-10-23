import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Alert,
  Anchor,
  Button,
  Divider,
  Group,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
  Paper,
  Badge,
} from "@mantine/core";
import { AlertCircle, LogIn } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { isClinicalRole, ROLE_LABEL } from "@/domain/models/types";
import { AuthLayout } from "@/features/auth/AuthLayout";
import { homeFor, session } from "@/features/auth/session";
import { DEMO_PASSWORD, DEMO_USERS } from "@/infrastructure/mocks/users";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Entrar · Conciliação Cirúrgica" },
      {
        name: "description",
        content: "Acesso ao sistema de conciliação de materiais e medicamentos cirúrgicos.",
      },
      { property: "og:title", content: "Entrar · Conciliação Cirúrgica" },
      {
        property: "og:description",
        content: "Acesso ao sistema de conciliação de materiais e medicamentos cirúrgicos.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    session.restore();
    const u = session.get();
    if (u) navigate({ to: homeFor(u.role) });
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!email.trim()) next.email = "Informe o e-mail.";
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "E-mail inválido.";
    if (!password) next.password = "Informe a senha.";
    setErrors(next);
    setFailed(false);
    if (Object.keys(next).length) return;
    setLoading(true);
    const user = await session.login(email, password);
    setLoading(false);
    if (!user) return setFailed(true);
    navigate({ to: homeFor(user.role) });
  }

  return (
    <AuthLayout title="Acessar o sistema" subtitle="Entre com suas credenciais institucionais.">
      <form onSubmit={submit} noValidate>
        <Stack>
          {failed && (
            <Alert color="red" icon={<AlertCircle size={16} />} title="Credenciais inválidas">
              Verifique o e-mail e a senha e tente novamente.
            </Alert>
          )}
          <TextInput
            label="E-mail"
            placeholder="nome@hospital.org"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            error={errors.email}
            autoComplete="email"
          />
          <PasswordInput
            label="Senha"
            placeholder="Sua senha"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            error={errors.password}
            autoComplete="current-password"
          />
          <Group justify="space-between">
            <Anchor component={Link} to="/recuperar-senha" size="sm">
              Esqueci minha senha
            </Anchor>
            <Anchor component={Link} to="/cadastro" size="sm">
              Criar cadastro (demo)
            </Anchor>
          </Group>
          <Button type="submit" size="md" loading={loading} leftSection={<LogIn size={16} />}>
            Entrar
          </Button>
        </Stack>
      </form>
      <Divider my="lg" label="Usuários de demonstração" labelPosition="center" />
      <Stack gap="xs">
        {DEMO_USERS.map((u) => (
          <UnstyledButton
            key={u.id}
            onClick={() => {
              setEmail(u.email);
              setPassword(DEMO_PASSWORD);
              setErrors({});
              setFailed(false);
            }}
          >
            <Paper withBorder p="sm" radius="md">
              <Group justify="space-between" wrap="nowrap">
                <Stack gap={0}>
                  <Text size="sm" fw={600}>
                    {u.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {u.email}
                  </Text>
                </Stack>
                <Badge color={isClinicalRole(u.role) ? "ethosGreen" : "ethos"}>
                  {ROLE_LABEL[u.role]}
                </Badge>
              </Group>
            </Paper>
          </UnstyledButton>
        ))}
        <Text size="xs" c="dimmed" ta="center">
          Senha de demonstração: <b>{DEMO_PASSWORD}</b>
        </Text>
      </Stack>
    </AuthLayout>
  );
}
