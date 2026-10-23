import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import {
  Button,
  Center,
  ColorSchemeScript,
  Group,
  MantineProvider,
  Stack,
  Text,
  Title,
  mantineHtmlProps,
} from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import { useEffect, type ReactNode } from "react";

import mantineCss from "@mantine/core/styles.css?url";
import notificationsCss from "@mantine/notifications/styles.css?url";
import datesCss from "@mantine/dates/styles.css?url";
import { DatesProvider } from "@mantine/dates";
import "dayjs/locale/pt-br";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { theme } from "../shared/theme/theme";

function NotFoundComponent() {
  return (
    <Center mih="100vh">
      <Stack align="center" gap="xs">
        <Title order={1} c="ethos.9">
          404
        </Title>
        <Text c="dimmed">A página procurada não existe ou foi movida.</Text>
        <Button component={Link} to="/" mt="md">
          Ir para o início
        </Button>
      </Stack>
    </Center>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <Center mih="100vh">
      <Stack align="center" gap="xs">
        <Title order={3}>Não foi possível carregar a página</Title>
        <Text c="dimmed" size="sm">
          Ocorreu um erro inesperado. Tente novamente.
        </Text>
        <Group mt="md">
          <Button
            onClick={() => {
              router.invalidate();
              reset();
            }}
          >
            Tentar novamente
          </Button>
          <Button component="a" href="/" variant="default">
            Início
          </Button>
        </Group>
      </Stack>
    </Center>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Conciliação Cirúrgica" },
      {
        name: "description",
        content:
          "Acompanhamento de divergências de materiais e medicamentos em procedimentos cirúrgicos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap",
      },
      { rel: "stylesheet", href: mantineCss },
      { rel: "stylesheet", href: notificationsCss },
      { rel: "stylesheet", href: datesCss },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="light" />
        <HeadContent />
      </head>
      <body>
        <MantineProvider theme={theme} defaultColorScheme="light">
          <DatesProvider settings={{ locale: "pt-br", firstDayOfWeek: 1 }}>
            {children}
          </DatesProvider>
        </MantineProvider>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <Notifications position="top-right" />
      <Outlet />
    </QueryClientProvider>
  );
}
