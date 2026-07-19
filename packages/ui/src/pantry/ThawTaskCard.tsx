import { Card, Checkbox, Group, Text } from "@mantine/core"
import { IconSnowflake } from "@tabler/icons-react"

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
