import {
  AppShell,
  Skeleton,
  Avatar,
  Burger,
  Button,
  Group,
  Menu,
  NavLink,
  Stack,
  Text,
  Title
} from "@mantine/core"
import { useDisclosure } from "@mantine/hooks"
import { useMantineColorScheme } from "@mantine/core"
import {
  IconBook2,
  IconCalendarWeek,
  IconChefHat,
  IconLayoutDashboard,
  IconMoon,
  IconNotebook,
  IconSettings,
  IconShoppingCart,
  IconSun,
  IconToolsKitchen2
} from "@tabler/icons-react"
import type { ReactNode } from "react"

export interface NavItem {
  readonly key: string
  readonly label: string
  readonly icon: ReactNode
}

const iconProps = { size: 18, stroke: 1.7 } as const

export const DEFAULT_NAV: ReadonlyArray<NavItem> = [
  { key: "today", label: "Today", icon: <IconLayoutDashboard {...iconProps} /> },
  { key: "calendar", label: "Calendar", icon: <IconCalendarWeek {...iconProps} /> },
  { key: "pantry", label: "Pantry", icon: <IconToolsKitchen2 {...iconProps} /> },
  { key: "recipes", label: "Recipes", icon: <IconBook2 {...iconProps} /> },
  { key: "orders", label: "Orders", icon: <IconShoppingCart {...iconProps} /> },
  { key: "journal", label: "Journal", icon: <IconNotebook {...iconProps} /> },
  { key: "settings", label: "Settings", icon: <IconSettings {...iconProps} /> }
]

export interface AppFrameProps {
  readonly nav?: ReadonlyArray<NavItem>
  readonly activeKey: string
  readonly onNavigate: (key: string) => void
  readonly userName?: string
  readonly children: ReactNode
}

export function AppFrame({ nav = DEFAULT_NAV, activeKey, onNavigate, userName, children }: AppFrameProps) {
  const [opened, { toggle, close }] = useDisclosure()
  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Toggle navigation" />
            <Group gap={8}>
              <IconChefHat size={24} stroke={1.6} />
              <Title order={3}>MealOps</Title>
            </Group>
          </Group>
          <Group gap="xs">
            <SchemeToggle />
          {userName && (
            <Menu position="bottom-end">
              <Menu.Target>
                <Button variant="subtle" px="xs" aria-label="User menu">
                  <Group gap="xs">
                    <Avatar radius="xl" size="sm" color="teal">
                      {userName.slice(0, 2).toUpperCase()}
                    </Avatar>
                    <Text size="sm" visibleFrom="sm">
                      {userName}
                    </Text>
                  </Group>
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Signed in via Tailscale</Menu.Label>
                <Menu.Item onClick={() => onNavigate("settings")}>Settings</Menu.Item>
              </Menu.Dropdown>
            </Menu>
          )}
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="xs">
        {nav.map((item) => (
          <NavLink
            key={item.key}
            component="button"
            label={item.label}
            leftSection={item.icon}
            active={item.key === activeKey}
            onClick={() => {
              onNavigate(item.key)
              close()
            }}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  )
}

function SchemeToggle() {
  const { colorScheme, toggleColorScheme } = useMantineColorScheme()
  return (
    <Button
      variant="subtle"
      color="stone"
      px="xs"
      aria-label={colorScheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => toggleColorScheme()}
    >
      {colorScheme === "dark" ? <IconSun size={18} /> : <IconMoon size={18} />}
    </Button>
  )
}

export interface EmptyStateProps {
  readonly icon?: string
  readonly title: string
  readonly hint?: string
  readonly actionLabel?: string
  readonly onAction?: () => void
}

export function EmptyState({ icon = "🍽️", title, hint, actionLabel, onAction }: EmptyStateProps) {
  return (
    <Stack align="center" py="xl" gap="xs">
      <Text fz={42} aria-hidden>
        {icon}
      </Text>
      <Text fw={600}>{title}</Text>
      {hint && (
        <Text size="sm" c="dimmed" ta="center" maw={360}>
          {hint}
        </Text>
      )}
      {actionLabel && onAction && (
        <Button mt="sm" variant="light" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Stack>
  )
}

export interface ErrorStateProps {
  readonly title?: string
  readonly detail?: string
  readonly onRetry?: () => void
}

export function ErrorState({ title = "Something broke", detail, onRetry }: ErrorStateProps) {
  return (
    <Stack align="center" py="xl" gap="xs">
      <Text fz={42} aria-hidden>
        💥
      </Text>
      <Text fw={600}>{title}</Text>
      {detail && (
        <Text size="sm" c="dimmed" ta="center" maw={420} ff="monospace">
          {detail}
        </Text>
      )}
      {onRetry && (
        <Button mt="sm" color="red" variant="light" onClick={onRetry}>
          Retry
        </Button>
      )}
    </Stack>
  )
}

export interface LoadingStateProps {
  /** Rough shape of what's loading: rows of skeleton cards. */
  readonly rows?: number
}

export function LoadingState({ rows = 3 }: LoadingStateProps) {
  return (
    <Stack py="md" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={72} radius="md" />
      ))}
    </Stack>
  )
}
