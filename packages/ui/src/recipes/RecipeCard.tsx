import { Badge, Card, Group, Stack, Text } from "@mantine/core"
import { tokens } from "../theme.ts"

export interface RecipeMacros {
  readonly kcal: number
  readonly proteinG: number
  readonly carbsG?: number
  readonly fatG?: number
}

export interface RecipeCardProps {
  readonly name: string
  readonly summary?: string
  readonly servings: number
  readonly totalMinutes?: number
  readonly macrosPerServing?: RecipeMacros
  readonly tags?: ReadonlyArray<string>
  readonly onOpen?: () => void
}

export function RecipeCard({
  name,
  summary,
  servings,
  totalMinutes,
  macrosPerServing,
  tags = [],
  onOpen
}: RecipeCardProps) {
  return (
    <Card
      component={onOpen ? "button" : "div"}
      onClick={onOpen}
      style={onOpen ? { cursor: "pointer", textAlign: "left", width: "100%" } : undefined}
      aria-label={onOpen ? `Open recipe: ${name}` : undefined}
    >
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Text fw={600} size="lg">
            {name}
          </Text>
          {totalMinutes !== undefined && (
            <Badge variant="outline" color="gray">
              {totalMinutes} min
            </Badge>
          )}
        </Group>
        {summary && (
          <Text size="sm" c="dimmed" lineClamp={2}>
            {summary}
          </Text>
        )}
        <Group gap="xs">
          <Badge variant="outline" color="gray">
            {servings} {servings === 1 ? "serving" : "servings"}
          </Badge>
          {macrosPerServing && (
            <>
              <Badge color={tokens.macro.kcal} variant="outline">
                {macrosPerServing.kcal} kcal
              </Badge>
              <Badge color={tokens.macro.protein} variant="outline">
                {Math.round(macrosPerServing.proteinG)}g protein
              </Badge>
            </>
          )}
          {tags.map((t) => (
            <Badge key={t} color="teal" variant="dot">
              {t}
            </Badge>
          ))}
        </Group>
      </Stack>
    </Card>
  )
}
