import { createFileRoute, Link } from "@tanstack/react-router";
import { Alert, Anchor, Button, Stack, TextInput } from "@mantine/core";
import { MailCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "@/features/auth/AuthLayout";

export const Route = createFileRoute("/recuperar-senha")({
  head: () => ({
    meta: [
      { title: "Recuperar senha · Conciliação Cirúrgica" },
      { name: "description", content: "Solicitação de recuperação de senha." },
      { property: "og:title", content: "Recuperar senha · Conciliação Cirúrgica" },
      { property: "og:description", content: "Solicitação de recuperação de senha." },
    ],
  }),
  component: RecoveryPage,
});

function RecoveryPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Informe um e-mail válido.");
    setError(null);
    setLoading(true);
    await new Promise((r) => setTimeout(r, 500));
    setLoading(false);
    setSent(true);
  }

  return (
    <AuthLayout
      title="Recuperar senha"
      subtitle="Informe o e-mail cadastrado para receber as instruções."
    >
      <form onSubmit={submit} noValidate>
        <Stack>
          {sent && (
            <Alert color="ethosGreen" icon={<MailCheck size={16} />} title="Solicitação registrada">
              Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.
              (Demonstração: nenhum e-mail é enviado.)
            </Alert>
          )}
          <TextInput
            label="E-mail"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            error={error}
          />
          <Button type="submit" loading={loading}>
            Solicitar recuperação
          </Button>
          <Anchor component={Link} to="/" size="sm" ta="center">
            Voltar ao login
          </Anchor>
        </Stack>
      </form>
    </AuthLayout>
  );
}
