import { Badge, Box, Checkbox, Grid, Group, List, Stack, Table, Text, Title } from "@mantine/core"
import { IconClock, IconFlame, IconUsers } from "@tabler/icons-react"
import { heroGradient } from "./heroGradient.ts"
import type { RecipeMacros } from "./RecipeCard.tsx"

export interface RecipeIngredientLine {
  readonly name: string
  /** Display quantity, e.g. "450 g", "2 tbsp", "1 whole" */
  readonly quantity: string
  readonly note?: string
  /** True when the pantry currently holds enough of this ingredient. */
  readonly inStock?: boolean
}

export interface RecipeDetailProps {
  readonly name: string
  readonly summary?: string
  readonly servings: number
  readonly totalMinutes?: number
  readonly macrosPerServing?: RecipeMacros
  readonly ingredients: ReadonlyArray<RecipeIngredientLine>
  readonly steps: ReadonlyArray<string>
  readonly tags?: ReadonlyArray<string>
  /** Controlled checklist of completed step indexes (kitchen mode). */
  readonly completedSteps?: ReadonlySet<number>
  readonly onToggleStep?: (index: number) => void
}

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" c="stone.5" style={{ letterSpacing: "0.12em" }}>
    {children}
  </Text>
)

export function RecipeDetail({
  name,
  summary,
  servings,
  totalMinutes,
  macrosPerServing,
  ingredients,
  steps,
  tags = [],
  completedSteps,
  onToggleStep
}: RecipeDetailProps) {
  return (
    <Stack gap="lg">
      <Box
        h={180}
        style={{ background: heroGradient(name), borderRadius: "var(--mantine-radius-lg)" }}
      />
      <Stack gap={6}>
        {tags.length > 0 && <Kicker>{tags.join("  ·  ").toUpperCase()}</Kicker>}
        <Title order={1} fz={34} lh={1.1}>
          {name}
        </Title>
        {summary && (
          <Text c="dimmed" fz="md">
            {summary}
          </Text>
        )}
        <Group gap="lg" mt={4} c="stone.6">
          {totalMinutes !== undefined && (
            <Group gap={5}>
              <IconClock size={16} stroke={1.7} />
              <Text size="sm">{totalMinutes} minutes</Text>
            </Group>
          )}
          <Group gap={5}>
            <IconUsers size={16} stroke={1.7} />
            <Text size="sm">
              {servings} {servings === 1 ? "serving" : "servings"}
            </Text>
          </Group>
          {macrosPerServing && (
            <Group gap={5}>
              <IconFlame size={16} stroke={1.7} />
              <Text size="sm">
                {macrosPerServing.kcal} kcal · {Math.round(macrosPerServing.proteinG)}g protein
                {macrosPerServing.carbsG !== undefined && ` · ${Math.round(macrosPerServing.carbsG)}g carbs`}
                {macrosPerServing.fatG !== undefined && ` · ${Math.round(macrosPerServing.fatG)}g fat`}
                {" / serving"}
              </Text>
            </Group>
          )}
        </Group>
      </Stack>

      <Grid gutter="xl">
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Kicker>INGREDIENTS</Kicker>
          <Table mt="xs" withRowBorders={false} verticalSpacing={6}>
            <Table.Tbody>
              {ingredients.map((i) => (
                <Table.Tr key={i.name}>
                  <Table.Td w={90} p={0} pr="sm" style={{ verticalAlign: "top" }}>
                    <Text size="sm" fw={600} c="terracotta.6">
                      {i.quantity}
                    </Text>
                  </Table.Td>
                  <Table.Td p={0}>
                    <Group gap={6} wrap="nowrap" align="baseline">
                      <Text size="sm">
                        {i.name}
                        {i.note && (
                          <Text span c="dimmed">
                            {" "}
                            — {i.note}
                          </Text>
                        )}
                      </Text>
                      {i.inStock !== undefined && (
                        <Badge size="xs" color={i.inStock ? "sage" : "terracotta"} variant="light">
                          {i.inStock ? "in stock" : "need"}
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 7 }}>
          <Kicker>METHOD</Kicker>
          {onToggleStep ? (
            <Stack gap="sm" mt="xs">
              {steps.map((step, idx) => (
                <Checkbox
                  key={idx}
                  size="md"
                  color="terracotta"
                  checked={completedSteps?.has(idx) ?? false}
                  onChange={() => onToggleStep(idx)}
                  label={<Text size="md">{step}</Text>}
                />
              ))}
            </Stack>
          ) : (
            <List type="ordered" spacing="sm" mt="xs">
              {steps.map((step, idx) => (
                <List.Item key={idx}>
                  <Text size="md">{step}</Text>
                </List.Item>
              ))}
            </List>
          )}
        </Grid.Col>
      </Grid>
    </Stack>
  )
}
