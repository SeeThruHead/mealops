import { IconBuildingStore, IconFish, IconMeat, IconPackage } from "@tabler/icons-react"
import type { ReactNode } from "react"
import { Badge, Button, Card, Checkbox, Group, Stack, Text, Title } from "@mantine/core"
import { tokens, type OrderStatusKey, type VendorKey } from "../theme.ts"

const vendorLabels: Record<VendorKey, string> = {
  voila: "Voilà",
  butcher: "Butcher",
  fishmonger: "Fishmonger",
  other: "Other"
}

const vendorIcon: Record<VendorKey, ReactNode> = {
  voila: <IconBuildingStore size={20} stroke={1.7} />,
  butcher: <IconMeat size={20} stroke={1.7} />,
  fishmonger: <IconFish size={20} stroke={1.7} />,
  other: <IconPackage size={20} stroke={1.7} />
}

export interface OrderLineItem {
  readonly id: string
  readonly name: string
  readonly quantity: string
  readonly note?: string
  /** Checked off during delivery intake / shopping trip. */
  readonly received?: boolean
}

export interface VendorOrderCardProps {
  readonly vendor: VendorKey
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
  vendor,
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
              {vendorIcon[vendor]} {vendorLabels[vendor]}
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
