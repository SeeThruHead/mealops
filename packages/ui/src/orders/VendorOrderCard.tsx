import { IconHome, IconTruck, IconWalk } from "@tabler/icons-react"
import type { ReactNode } from "react"
import { Badge, Button, Card, Checkbox, Group, Stack, Text, Title } from "@mantine/core"
import { tokens, type OrderStatusKey } from "../theme.ts"

export type AcquisitionKind = "Delivery" | "WalkUp" | "SelfSourced"

const methodIcon: Record<AcquisitionKind, ReactNode> = {
  Delivery: <IconTruck size={20} stroke={1.7} />,
  WalkUp: <IconWalk size={20} stroke={1.7} />,
  SelfSourced: <IconHome size={20} stroke={1.7} />
}

export interface OrderLineItem {
  readonly id: string
  readonly name: string
  readonly quantity: string
  readonly note?: string
  readonly received?: boolean
}

export interface VendorOrderCardProps {
  readonly vendorName: string
  readonly methodKind: AcquisitionKind
  readonly status: OrderStatusKey
  readonly orderByDate: string
  readonly etaDate?: string
  readonly items: ReadonlyArray<OrderLineItem>
  readonly notes?: string
  readonly dueToday?: boolean
  readonly onMarkPlaced?: () => void
  readonly onMarkArrived?: () => void
  readonly onToggleItem?: (itemId: string) => void
}

export function VendorOrderCard({
  vendorName,
  methodKind,
  status,
  orderByDate,
  etaDate,
  items,
  notes,
  dueToday = false,
  onMarkPlaced,
  onMarkArrived,
  onToggleItem
}: VendorOrderCardProps) {
  return (
    <Card style={dueToday ? { borderColor: "var(--mantine-color-red-5)" } : undefined}>
      <Stack gap="xs">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs">
            <Title order={4}>
              {methodIcon[methodKind]} {vendorName}
            </Title>
            <Badge color={tokens.orderStatus[status]}>{status}</Badge>
            {dueToday && status === "proposed" && (
              <Badge color="red" variant="filled">
                order today
              </Badge>
            )}
          </Group>
          <Text size="sm" c="dimmed">
            order by {orderByDate}
            {etaDate ? ` · ETA ${etaDate}` : ""}
          </Text>
        </Group>

        <Stack gap={4}>
          {items.map((item) =>
            onToggleItem ? (
              <Checkbox
                key={item.id}
                checked={item.received ?? false}
                onChange={() => onToggleItem(item.id)}
                label={
                  <Text size="sm" td={item.received ? "line-through" : undefined}>
                    {item.name} — {item.quantity}
                    {item.note ? ` (${item.note})` : ""}
                  </Text>
                }
              />
            ) : (
              <Text key={item.id} size="sm">
                • {item.name} — {item.quantity}
                {item.note ? ` (${item.note})` : ""}
              </Text>
            )
          )}
        </Stack>

        {notes && (
          <Text size="xs" c="dimmed">
            {notes}
          </Text>
        )}

        <Group gap="xs">
          {status === "proposed" && onMarkPlaced && (
            <Button size="xs" onClick={onMarkPlaced}>
              Mark placed
            </Button>
          )}
          {status === "placed" && onMarkArrived && (
            <Button size="xs" color="green" onClick={onMarkArrived}>
              Mark arrived
            </Button>
          )}
        </Group>
      </Stack>
    </Card>
  )
}

export interface ShoppingListProps {
  readonly orders: ReadonlyArray<VendorOrderCardProps & { readonly id: string }>
}

export function ShoppingList({ orders }: ShoppingListProps) {
  if (orders.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="md">
        Nothing to order. You're stocked.
      </Text>
    )
  }

  return (
    <Stack>
      {orders.map(({ id, ...order }) => (
        <VendorOrderCard key={id} {...order} />
      ))}
    </Stack>
  )
}
