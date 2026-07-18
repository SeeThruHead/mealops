import { Badge, Group, Stack, Text } from "@mantine/core"
import { IconAlertTriangle, IconCircleCheck, IconTrendingDown } from "@tabler/icons-react"
import type { ReactNode } from "react"

export type DepletionTierKey = "low-now" | "low-during-week" | "low-after-week"

export interface DepletionItem {
  readonly ingredientId: string
  readonly name: string
  readonly tier: DepletionTierKey
  /** Display quantity on hand, e.g. "400 g" */
  readonly available: string
  /** Display quantity projected at week's end, e.g. "0 g" */
  readonly projected: string
  /** When the pantry holds none, what the week still needs, e.g. "300 g" — shown instead of "0 → 0". */
  readonly needed?: string
}

export const depletionDetail = (item: DepletionItem): string =>
  item.needed !== undefined ? `need ${item.needed}` : `${item.available} → ${item.projected}`

export interface PantryStatusPanelProps {
  readonly items: ReadonlyArray<DepletionItem>
}

const TIERS: ReadonlyArray<{
  readonly key: DepletionTierKey
  readonly title: string
  readonly color: string
  readonly icon: ReactNode
}> = [
  { key: "low-now", title: "Low now", color: "red", icon: <IconAlertTriangle size={15} stroke={1.8} /> },
  { key: "low-during-week", title: "Runs out this week", color: "amber", icon: <IconTrendingDown size={15} stroke={1.8} /> },
  { key: "low-after-week", title: "Low after the week", color: "stone", icon: <IconTrendingDown size={15} stroke={1.8} /> }
]

/**
 * The pantry's forward-looking status rail: what needs attention now,
 * what the planned week will drain, and what next week starts short on.
 */
export function PantryStatusPanel({ items }: PantryStatusPanelProps) {
  if (items.length === 0) {
    return (
      <Group gap={8} py="xs">
        <IconCircleCheck size={17} stroke={1.8} color="var(--mantine-color-sage-6)" />
        <Text size="sm" c="dimmed">
          Pantry covers the week, staples at par.
        </Text>
      </Group>
    )
  }
  return (
    <Stack gap="md">
      {TIERS.map((tier) => {
        const lines = items.filter((i) => i.tier === tier.key)
        if (lines.length === 0) return null
        return (
          <Stack key={tier.key} gap={6}>
            <Group gap={6} c={`${tier.color}.6`}>
              {tier.icon}
              <Text size="xs" fw={700} tt="uppercase" style={{ letterSpacing: "0.1em" }}>
                {tier.title}
              </Text>
              <Badge size="sm" color={tier.color} variant="light">
                {lines.length}
              </Badge>
            </Group>
            {lines.map((line) => (
              <Group key={line.ingredientId} justify="space-between" wrap="nowrap" pl={21}>
                <Text size="sm">{line.name}</Text>
                <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
                  {depletionDetail(line)}
                </Text>
              </Group>
            ))}
          </Stack>
        )
      })}
    </Stack>
  )
}
