import { Badge, Button, Card, Group, Stack, Text, TextInput, Title } from "@mantine/core"
import { useEffect, useState } from "react"
import type { Order, PlanFull } from "@mealops/domain"
import { api } from "../api.ts"

const vendorEmoji: Record<string, string> = {
  voila: "🛒",
  butcher: "🥩",
  fishmonger: "🐟",
  other: "📦"
}

function OrderCard({ order, onChange }: { order: Order; onChange: () => void }) {
  const [eta, setEta] = useState(order.etaDate ?? "")
  return (
    <Card withBorder>
      <Group justify="space-between">
        <Group>
          <Title order={4}>
            {vendorEmoji[order.vendor]} {order.vendor}
          </Title>
          <Badge color={order.status === "arrived" ? "green" : order.status === "ordered" ? "blue" : "yellow"}>
            {order.status}
          </Badge>
        </Group>
        <Text size="sm" c="dimmed">
          order by {order.orderByDate}
          {order.etaDate ? ` · ETA ${order.etaDate}` : ""}
        </Text>
      </Group>
      <Stack gap={2} mt="xs">
        {order.items.map((i) => (
          <Text key={i.id} size="sm">
            • {i.name} — {i.quantity}
            {i.note ? ` (${i.note})` : ""}
          </Text>
        ))}
      </Stack>
      {order.notes && (
        <Text size="xs" c="dimmed" mt="xs">
          {order.notes}
        </Text>
      )}
      <Group mt="sm">
        {order.status === "pending" && (
          <Button
            size="xs"
            onClick={() => api.updateOrder(order.id, { status: "ordered" }).then(onChange)}
          >
            Mark ordered
          </Button>
        )}
        {order.status === "ordered" && (
          <Button
            size="xs"
            color="green"
            onClick={() => api.updateOrder(order.id, { status: "arrived" }).then(onChange)}
          >
            Mark arrived
          </Button>
        )}
        <TextInput
          size="xs"
          placeholder="ETA date (YYYY-MM-DD)"
          value={eta}
          onChange={(e) => setEta(e.currentTarget.value)}
          w={180}
        />
        <Button
          size="xs"
          variant="light"
          onClick={() => api.updateOrder(order.id, { etaDate: eta || null }).then(onChange)}
        >
          Set ETA
        </Button>
      </Group>
    </Card>
  )
}

export function OrdersPage() {
  const [plan, setPlan] = useState<PlanFull | null>(null)
  const load = () => api.currentPlan().then(setPlan).catch(() => setPlan(null))
  useEffect(() => {
    load()
  }, [])

  if (!plan) return <Text c="dimmed">No active plan.</Text>

  return (
    <Stack>
      <Title order={2}>Orders — week of {plan.weekStart}</Title>
      {plan.orders.map((o) => (
        <OrderCard key={o.id} order={o} onChange={load} />
      ))}
    </Stack>
  )
}
