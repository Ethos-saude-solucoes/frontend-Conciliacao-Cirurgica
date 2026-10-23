import { Alert, Button, Center, Loader, Stack, Text, ThemeIcon } from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { Inbox, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { Role } from "@/domain/models/types";
import { useSession } from "@/features/auth/session";

export function LoadingState({ label = "Carregando..." }: { label?: string }) {
  return (
    <Center py={80}>
      <Stack align="center" gap="xs">
        <Loader />
        <Text size="sm" c="dimmed">
          {label}
        </Text>
      </Stack>
    </Center>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <Center py={48}>
      <Stack align="center" gap={6}>
        <ThemeIcon size={48} radius="xl" variant="light" color="gray">
          <Inbox size={22} />
        </ThemeIcon>
        <Text fw={600}>{title}</Text>
        {description && (
          <Text size="sm" c="dimmed" ta="center" maw={380}>
            {description}
          </Text>
        )}
      </Stack>
    </Center>
  );
}

export function ErrorState({ title, description }: { title: string; description: string }) {
  return (
    <Alert color="red" title={title} icon={<ShieldAlert size={18} />} radius="lg">
      <Text size="sm">{description}</Text>
      <Button component={Link} to="/" variant="light" color="red" size="xs" mt="sm">
        Voltar ao início
      </Button>
    </Alert>
  );
}

/** Frontend-only role gate. Production authorization must be enforced by the backend. */
export function RoleGate({ allow, children }: { allow: Role[]; children: ReactNode }) {
  const user = useSession();
  if (!user || !allow.includes(user.role)) {
    return (
      <ErrorState
        title="Acesso restrito"
        description="Seu perfil não tem permissão para acessar esta área."
      />
    );
  }
  return <>{children}</>;
}
