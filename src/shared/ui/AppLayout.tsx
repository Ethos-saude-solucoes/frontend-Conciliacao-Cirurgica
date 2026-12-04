import {
  ActionIcon,
  AppShell,
  Avatar,
  Badge,
  Group,
  Menu,
  NavLink,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  ClipboardList,
  History,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { isLinkedSurgeryRole, ROLE_LABEL, type User } from "@/domain/models/types";
import { applyRowIntensity } from "@/shared/theme/rowTones";
import { session } from "@/features/auth/session";
import { BrandLogos } from "./Brand";

type NavItem = {
  to: "/cirurgias" | "/dashboard" | "/historico" | "/minhas-cirurgias";
  label: string;
  icon: typeof BarChart3;
};

const STAFF_NAV: NavItem[] = [
  { to: "/cirurgias", label: "Cirurgias", icon: ClipboardList },
  { to: "/dashboard", label: "Dashboard analítico", icon: BarChart3 },
  { to: "/historico", label: "Histórico analítico", icon: History },
];
const SURGEON_NAV: NavItem[] = [
  { to: "/minhas-cirurgias", label: "Minhas cirurgias", icon: Stethoscope },
];

export function AppLayout({ user, children }: { user: User; children: ReactNode }) {
  useEffect(() => {
    applyRowIntensity(isLinkedSurgeryRole(user.role) ? "leve" : "atual");
  }, [user.role]);
  const [expanded, setExpanded] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const items = isLinkedSurgeryRole(user.role)
    ? SURGEON_NAV
    : STAFF_NAV.filter((item) => item.to !== "/historico");
  const initials = user.name
    .replace(/^(Dra?\.)\s/, "")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");
  const isActive = (to: string) =>
    pathname.startsWith(to) ||
    (to === "/cirurgias" && pathname.startsWith("/cirurgias")) ||
    (to === "/minhas-cirurgias" &&
      (pathname.startsWith("/conferencia") || pathname.startsWith("/cirurgias/")));

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: expanded ? 248 : 76, breakpoint: 0 }}
      padding="lg"
    >
      <AppShell.Header className="app-header">
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="md" wrap="nowrap">
            <Tooltip label={expanded ? "Recolher menu" : "Expandir menu"}>
              <ActionIcon
                variant="default"
                size="lg"
                onClick={() => setExpanded((v) => !v)}
                aria-label="Alternar menu"
              >
                {expanded ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
              </ActionIcon>
            </Tooltip>
            <BrandLogos height={26} />
            <Text fw={700} c="ethos.9" visibleFrom="md">
              Conciliação Cirúrgica
            </Text>
          </Group>
          <Group gap="sm" wrap="nowrap">
            <Badge color="ethosGreen" leftSection={<ShieldCheck size={12} />} visibleFrom="lg">
              Ambiente de demonstração
            </Badge>
            <Menu position="bottom-end" shadow="md">
              <Menu.Target>
                <UnstyledButton aria-label="Menu do usuário">
                  <Group gap="xs" wrap="nowrap">
                    <Avatar color="ethos" variant="filled" radius="xl" size="md">
                      {initials}
                    </Avatar>
                    <Stack gap={0} visibleFrom="sm">
                      <Text size="sm" fw={700} lh={1.2}>
                        {user.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {ROLE_LABEL[user.role]}
                      </Text>
                    </Stack>
                  </Group>
                </UnstyledButton>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>{user.email}</Menu.Label>
                <Menu.Item
                  color="red"
                  leftSection={<LogOut size={14} />}
                  onClick={() => {
                    session.logout();
                    navigate({ to: "/" });
                  }}
                >
                  Sair
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <Stack gap={6}>
          {items.map(({ to, label, icon: Icon }) => (
            <Tooltip key={to} label={label} position="right" disabled={expanded}>
              <NavLink
                component={Link}
                to={to}
                active={isActive(to)}
                label={expanded ? label : undefined}
                leftSection={<Icon size={20} />}
                aria-label={label}
                style={{ borderRadius: 12, justifyContent: expanded ? undefined : "center" }}
                fw={600}
              />
            </Tooltip>
          ))}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main className="soft-bg app-main">{children}</AppShell.Main>
    </AppShell>
  );
}
