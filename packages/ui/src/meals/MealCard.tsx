import { Badge, Button, Card, Group, Stack, Text } from "@mantine/core"
import { CookTypeBadge, type CookType } from "../badges/CookTypeBadge.tsx"
import { MealSlotBadge, type MealSlot } from "../badges/MealSlotBadge.tsx"
import { tokens } from "../theme.ts"

export interface MealCardProps {
  readonly title: string
  readonly slot: MealSlot
  readonly cookType: CookType
  readonly description?: string
  readonly kcalPerPortion?: number
  readonly proteinGPerPortion?: number
  readonly portions?: number
  readonly cooked?: boolean
  /** Fires the MealCooked event: consumes ingredients (reheats consume nothing). */
  readonly onCooked?: () => void
  readonly onOpenRecipe?: () => void
}

export function MealCard({
  title,
  slot,
  cookType,
  description,
  kcalPerPortion,
  proteinGPerPortion,
  portions,
  cooked = false,
  onCooked,
  onOpenRecipe
}: MealCardProps) {
  return (
    <Card opacity={cooked ? 0.65 : 1}>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs">
            <MealSlotBadge slot={slot} />
            <CookTypeBadge cookType={cookType} />
            {portions !== undefined && portions > 1 && (
              <Badge variant="outline" color="gray">
                {portions} portions
              </Badge>
            )}
          </Group>
          <Group gap="xs" wrap="nowrap">
            {kcalPerPortion !== undefined && (
              <Badge color={tokens.macro.kcal} variant="outline">
                {kcalPerPortion} kcal
              </Badge>
            )}
            {proteinGPerPortion !== undefined && (
              <Badge color={tokens.macro.protein} variant="outline">
                {Math.round(proteinGPerPortion)}g protein
              </Badge>
            )}
          </Group>
        </Group>
        <Text fw={600} size="lg">
          {title}
        </Text>
        {description && (
          <Text size="sm" c="dimmed">
            {description}
          </Text>
        )}
        <Group gap="xs">
          {onOpenRecipe && (
            <Button variant="light" size="xs" onClick={onOpenRecipe}>
              Recipe
            </Button>
          )}
          {onCooked && !cooked && (
            <Button size="xs" color="teal" aria-label={`Mark cooked: ${title}`} onClick={onCooked}>
              Mark cooked
            </Button>
          )}
          {cooked && (
            <Badge color="teal" variant="filled">
              Cooked ✓
            </Badge>
          )}
        </Group>
      </Stack>
    </Card>
  )
}
