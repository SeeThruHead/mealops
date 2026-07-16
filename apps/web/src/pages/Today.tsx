import {
  Badge,
  Card,
  Checkbox,
  Group,
  Progress,
  Stack,
  Text,
  Title
} from "@mantine/core"
import { useEffect, useState } from "react"
import type { DaySummary } from "@mealops/domain"
import { api } from "../api.ts"

const slotColor: Record<string, string> = {
  breakfast: "yellow",
  lunch: "green",
  dinner: "blue",
  dessert: "grape",
  snack: "gray"
}

export function TodayPage() {
  const [day, setDay] = useState<DaySummary | null>(null)
  const load = () => api.today().then(setDay).catch(() => setDay(null))
  useEffect(() => {
    load()
  }, [])

  if (!day) return <Text c="dimmed">No plan loaded for today yet.</Text>

  const kcalPct = Math.min(100, (day.totals.kcal / day.targets.kcal) * 100)
  const proteinPct = Math.min(100, (day.totals.proteinG / day.targets.proteinG) * 100)
  const eaten = day.meals.filter((m) => m.eaten)
  const eatenKcal = eaten.reduce((a, m) => a + m.kcal, 0)
  const eatenProtein = eaten.reduce((a, m) => a + m.proteinG, 0)

  return (
    <Stack>
      <Title order={2}>{day.date}</Title>

      <Card withBorder>
        <Text size="sm" fw={600} mb={4}>
          Calories: {eatenKcal} eaten / {day.totals.kcal} planned / {day.targets.kcal} target
        </Text>
        <Progress value={kcalPct} color={day.totals.kcal > day.targets.kcal * 1.1 ? "red" : "teal"} />
        <Text size="sm" fw={600} mt="sm" mb={4}>
          Protein: {Math.round(eatenProtein)}g eaten / {Math.round(day.totals.proteinG)}g planned /{" "}
          {day.targets.proteinG}g target
        </Text>
        <Progress value={proteinPct} color="indigo" />
      </Card>

      {day.ordersDue.length > 0 && (
        <Card withBorder bg="var(--mantine-color-red-light)">
          <Title order={4}>⚠️ Orders due today</Title>
          {day.ordersDue.map((o) => (
            <Text key={o.id} size="sm">
              <b>{o.vendor}</b>: {o.items.map((i) => `${i.name} (${i.quantity})`).join(", ")}
            </Text>
          ))}
        </Card>
      )}

      {day.meals.map((m) => (
        <Card key={m.id} withBorder>
          <Group justify="space-between">
            <Group>
              <Checkbox
                checked={m.eaten}
                onChange={(e) => {
                  api.setMealEaten(m.id, e.currentTarget.checked).then(load)
                }}
                label={
                  <Group gap="xs">
                    <Badge color={slotColor[m.slot]}>{m.slot}</Badge>
                    <Text fw={600}>{m.title}</Text>
                    <Badge variant="light" color={m.cookType === "cook" ? "orange" : "gray"}>
                      {m.cookType}
                    </Badge>
                  </Group>
                }
              />
            </Group>
            <Text size="sm" c="dimmed">
              {m.kcal} kcal · {Math.round(m.proteinG)}g protein
            </Text>
          </Group>
          {m.description && (
            <Text size="sm" c="dimmed" mt="xs">
              {m.description}
            </Text>
          )}
        </Card>
      ))}

      {day.tasks.length > 0 && (
        <Card withBorder>
          <Title order={4} mb="xs">
            Kitchen tasks
          </Title>
          {day.tasks.map((t) => (
            <Checkbox
              key={t.id}
              mb={6}
              checked={t.done}
              onChange={(e) => {
                api.setTaskDone(t.id, e.currentTarget.checked).then(load)
              }}
              label={`${t.title}${t.details ? ` — ${t.details}` : ""}`}
            />
          ))}
        </Card>
      )}
    </Stack>
  )
}
