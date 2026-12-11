import { Badge, Box, Card, Group, Stack, Text, UnstyledButton } from "@mantine/core"
import { IconClock, IconFlame, IconUsers } from "@tabler/icons-react"
import { heroGradient } from "./heroGradient.ts"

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
  const card = (
    <Card padding={0} style={{ overflow: "hidden", height: "100%" }}>
      <Box h={140} style={{ background: heroGradient(name) }} />
      <Stack gap={6} p="lg">
        <Text
          fz={20}
          fw={600}
          lh={1.2}
          style={{ fontFamily: "var(--mantine-font-family-headings)" }}
        >
          {name}
        </Text>
        {summary && (
          <Text size="sm" c="dimmed" lineClamp={2}>
            {summary}
          </Text>
        )}
        <Group gap="md" mt={4} c="stone.6">
          {totalMinutes !== undefined && (
            <Group gap={4}>
              <IconClock size={15} stroke={1.7} />
              <Text size="xs">{totalMinutes} min</Text>
            </Group>
          )}
          <Group gap={4}>
            <IconUsers size={15} stroke={1.7} />
            <Text size="xs">{servings}</Text>
          </Group>
          {macrosPerServing && (
            <Group gap={4}>
              <IconFlame size={15} stroke={1.7} />
              <Text size="xs">
                {macrosPerServing.kcal} kcal · {Math.round(macrosPerServing.proteinG)}g protein
              </Text>
            </Group>
          )}
        </Group>
        {tags.length > 0 && (
          <Group gap={4} mt={2}>
            {tags.map((t) => (
              <Badge key={t} size="sm" color="stone" variant="light" styles={{ label: { textTransform: "none" } }}>
                {t}
              </Badge>
            ))}
          </Group>
        )}
      </Stack>
    </Card>
  )

  if (!onOpen) return card

  return (
    <UnstyledButton
      onClick={onOpen}
      aria-label={`Open recipe: ${name}`}
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      {card}
    </UnstyledButton>
  )
}
