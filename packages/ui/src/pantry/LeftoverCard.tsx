import { Badge, Button, Card, Checkbox, Group, Stack, Text } from "@mantine/core"
import { IconSnowflake } from "@tabler/icons-react"
import { tokens } from "../theme.ts"

export interface LeftoverCardProps {
  readonly name: string
  readonly portions: number
  readonly ageDays: number
  readonly location: "fridge" | "freezer"
  /** Fires LeftoverConsumed for one portion — pantry accuracy, not eating-tracking. */
  readonly onTakePortion?: () => void
}

export function LeftoverCard({ name, portions, ageDays, location, onTakePortion }: LeftoverCardProps) {
  const stale = location === "fridge" && ageDays >= tokens.leftoverWarnAfterDays
  return (
    <Card>
      <Group justify="space-between" wrap="nowrap">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600}>{name}</Text>
            <Badge color={tokens.stockLocation[location]}>{location}</Badge>
            {stale && (
              <Badge color="red" variant="filled">
                {ageDays}d old — eat or toss
              </Badge>
            )}
          </Group>
          <Text size="sm" c="dimmed">
            {portions} {portions === 1 ? "portion" : "portions"} · {ageDays}{" "}
            {ageDays === 1 ? "day" : "days"} old
          </Text>
        </Stack>
        {onTakePortion && portions > 0 && (
          <Button size="xs" variant="light" onClick={onTakePortion}>
            Take portion
          </Button>
        )}
      </Group>
    </Card>
  )
}

export interface ThawTaskCardProps {
  readonly itemName: string
  /** What the thawed item is for, e.g. "Salmon night tomorrow". */
  readonly forMeal: string
  readonly done: boolean
  readonly onToggle: () => void
}

export function ThawTaskCard({ itemName, forMeal, done, onToggle }: ThawTaskCardProps) {
  return (
    <Card py="xs">
      <Checkbox
        size="md"
        checked={done}
        onChange={onToggle}
        label={
          <Group gap="xs">
            <Text fw={500} td={done ? "line-through" : undefined}>
              <IconSnowflake size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
              Move {itemName} to the fridge
            </Text>
            <Text size="sm" c="dimmed">
              for {forMeal}
            </Text>
          </Group>
        }
      />
    </Card>
  )
}
