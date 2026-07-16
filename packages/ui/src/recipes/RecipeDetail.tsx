import { Badge, Checkbox, Divider, Group, List, Stack, Table, Text, Title } from "@mantine/core"
import { tokens } from "../theme.ts"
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
    <Stack>
      <Stack gap={4}>
        <Title order={2}>{name}</Title>
        {summary && <Text c="dimmed">{summary}</Text>}
        <Group gap="xs" mt={4}>
          <Badge variant="outline" color="gray">
            {servings} {servings === 1 ? "serving" : "servings"}
          </Badge>
          {totalMinutes !== undefined && (
            <Badge variant="outline" color="gray">
              {totalMinutes} min
            </Badge>
          )}
          {macrosPerServing && (
            <>
              <Badge color={tokens.macro.kcal} variant="outline">
                {macrosPerServing.kcal} kcal/serving
              </Badge>
              <Badge color={tokens.macro.protein} variant="outline">
                {Math.round(macrosPerServing.proteinG)}g protein
              </Badge>
              {macrosPerServing.carbsG !== undefined && (
                <Badge color={tokens.macro.carbs} variant="outline">
                  {Math.round(macrosPerServing.carbsG)}g carbs
                </Badge>
              )}
              {macrosPerServing.fatG !== undefined && (
                <Badge color={tokens.macro.fat} variant="outline">
                  {Math.round(macrosPerServing.fatG)}g fat
                </Badge>
              )}
            </>
          )}
          {tags.map((t) => (
            <Badge key={t} color="teal" variant="dot">
              {t}
            </Badge>
          ))}
        </Group>
      </Stack>

      <Divider label="Ingredients" labelPosition="left" />
      <Table>
        <Table.Tbody>
          {ingredients.map((i) => (
            <Table.Tr key={i.name}>
              <Table.Td w={130}>
                <Text size="sm" fw={600}>
                  {i.quantity}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm">
                  {i.name}
                  {i.note && (
                    <Text span c="dimmed">
                      {" "}
                      — {i.note}
                    </Text>
                  )}
                </Text>
              </Table.Td>
              <Table.Td w={110} ta="right">
                {i.inStock !== undefined && (
                  <Badge size="sm" color={i.inStock ? "green" : "red"} variant="light">
                    {i.inStock ? "in stock" : "need"}
                  </Badge>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <Divider label="Steps" labelPosition="left" />
      {onToggleStep ? (
        <Stack gap="sm">
          {steps.map((step, idx) => (
            <Checkbox
              key={idx}
              size="md"
              checked={completedSteps?.has(idx) ?? false}
              onChange={() => onToggleStep(idx)}
              label={<Text size="md">{step}</Text>}
            />
          ))}
        </Stack>
      ) : (
        <List type="ordered" spacing="sm">
          {steps.map((step, idx) => (
            <List.Item key={idx}>{step}</List.Item>
          ))}
        </List>
      )}
    </Stack>
  )
}
