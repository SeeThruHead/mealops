import { Accordion, Badge, Card, Group, Stack, Table, Text, Title } from "@mantine/core"
import { useEffect, useState } from "react"
import type { PlanFull } from "@mealops/domain"
import { api } from "../api.ts"

export function PlanPage() {
  const [plan, setPlan] = useState<PlanFull | null>(null)
  useEffect(() => {
    api.currentPlan().then(setPlan).catch(() => setPlan(null))
  }, [])

  if (!plan) return <Text c="dimmed">No active plan. Ask your meal-planning agent for one.</Text>

  const dates = [...new Set(plan.meals.map((m) => m.date))].sort()

  return (
    <Stack>
      <Group>
        <Title order={2}>Week of {plan.weekStart}</Title>
        <Badge size="lg">{plan.theme}</Badge>
      </Group>
      {plan.notes && <Text c="dimmed">{plan.notes}</Text>}
      <Accordion multiple defaultValue={dates}>
        {dates.map((date) => {
          const meals = plan.meals.filter((m) => m.date === date)
          const kcal = meals.reduce((a, m) => a + m.kcal, 0)
          const protein = meals.reduce((a, m) => a + m.proteinG, 0)
          return (
            <Accordion.Item key={date} value={date}>
              <Accordion.Control>
                <Group justify="space-between" pr="md">
                  <Text fw={600}>{date}</Text>
                  <Text size="sm" c="dimmed">
                    {kcal} kcal · {Math.round(protein)}g protein
                  </Text>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Table>
                  <Table.Tbody>
                    {meals.map((m) => (
                      <Table.Tr key={m.id}>
                        <Table.Td w={100}>
                          <Badge variant="light">{m.slot}</Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text fw={500}>{m.title}</Text>
                          {m.description && (
                            <Text size="xs" c="dimmed">
                              {m.description}
                            </Text>
                          )}
                        </Table.Td>
                        <Table.Td w={80}>
                          <Badge color={m.cookType === "cook" ? "orange" : "gray"} variant="light">
                            {m.cookType}
                          </Badge>
                        </Table.Td>
                        <Table.Td w={150} ta="right">
                          <Text size="sm">
                            {m.kcal} kcal · {Math.round(m.proteinG)}g
                          </Text>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
                {meals.some((m) => m.recipe) && (
                  <Card withBorder mt="sm">
                    {meals
                      .filter((m) => m.recipe)
                      .map((m) => (
                        <div key={m.id}>
                          <Text fw={600} size="sm">
                            {m.title}
                          </Text>
                          <Text size="sm" style={{ whiteSpace: "pre-wrap" }}>
                            {m.recipe}
                          </Text>
                        </div>
                      ))}
                  </Card>
                )}
              </Accordion.Panel>
            </Accordion.Item>
          )
        })}
      </Accordion>
    </Stack>
  )
}
