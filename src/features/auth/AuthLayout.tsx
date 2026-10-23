import { Box, Card, Group, SimpleGrid, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { ClipboardCheck, LineChart, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogos } from "@/shared/ui/Brand";

const FEATURES = [
  { icon: ClipboardCheck, text: "Rastreabilidade de divergências de materiais e medicamentos" },
  { icon: ShieldCheck, text: "Verificações parciais com histórico preservado" },
  { icon: LineChart, text: "Análise histórica das ocorrências originais" },
];

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing={0} mih="100vh">
      <Box className="brand-panel" p={{ base: "xl", md: 56 }} visibleFrom="md">
        <Stack justify="space-between" h="100%">
          <BrandLogos height={32} />
          <Stack gap="lg" maw={460}>
            <Title order={1} fz={40} lh={1.1}>
              Conciliação Cirúrgica
            </Title>
            <Text size="lg" opacity={0.85}>
              Acompanhamento e análise de divergências em procedimentos cirúrgicos.
            </Text>
            <Stack gap="sm" mt="md">
              {FEATURES.map(({ icon: Icon, text }) => (
                <Group key={text} gap="sm" wrap="nowrap">
                  <ThemeIcon variant="white" color="ethos" radius="md">
                    <Icon size={16} />
                  </ThemeIcon>
                  <Text size="sm">{text}</Text>
                </Group>
              ))}
            </Stack>
          </Stack>
          <Text size="xs" opacity={0.7}>
            MVP demonstrativo · dados fictícios
          </Text>
        </Stack>
      </Box>
      <Box
        className="soft-bg"
        p={{ base: "md", sm: "xl" }}
        style={{ display: "grid", placeItems: "center" }}
      >
        <Stack w="100%" maw={440} gap="md">
          <Box hiddenFrom="md">
            <BrandLogos height={26} />
          </Box>
          <Card p="xl">
            <Stack gap={4} mb="lg">
              <Title order={3} c="ethos.9">
                {title}
              </Title>
              <Text size="sm" c="dimmed">
                {subtitle}
              </Text>
            </Stack>
            {children}
          </Card>
        </Stack>
      </Box>
    </SimpleGrid>
  );
}
