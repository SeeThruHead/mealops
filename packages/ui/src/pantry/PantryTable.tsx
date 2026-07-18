import { Badge, Group, Progress, Table, Tabs, Text, Tooltip } from "@mantine/core"
import { tokens, type IngredientCategoryKey, type StockLocation } from "../theme.ts"

export interface PantryItem {
  readonly id: string
  readonly name: string
  /** Display quantity in the item's native unit, e.g. "850 ml", "6 breasts", "1.2 kg" */
  readonly quantity: string
  /** Numeric amount in the item's native unit, for sorting within a location. */
  readonly quantityValue?: number
  readonly location: StockLocation
  readonly category?: IngredientCategoryKey
  /** 0..1 fraction of par level, when the item is a par-tracked staple. */
  readonly parFraction?: number
  /** Flagged for burn-down: planner should prioritize using this up. */
  readonly eatMeDown?: boolean
  readonly note?: string
}

export interface ParLevelIndicatorProps {
  readonly fraction: number
}

export function ParLevelIndicator({ fraction }: ParLevelIndicatorProps) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100
  const color = pct < 35 ? "red" : pct < 70 ? "yellow" : "green"
  return (
    <Tooltip label={`${Math.round(pct)}% of par level`}>
      <Progress value={pct} color={color} w={90} aria-label={`${Math.round(pct)}% of par level`} />
    </Tooltip>
  )
}

export function EatMeDownFlag() {
  return (
    <Badge color="orange" variant="filled" size="sm">
      eat me down
    </Badge>
  )
}

export interface StockLocationTabsProps {
  readonly items: ReadonlyArray<PantryItem>
  readonly activeLocation: StockLocation
  readonly onLocationChange: (location: StockLocation) => void
}

const LOCATIONS: ReadonlyArray<StockLocation> = ["fridge", "freezer", "pantry"]

export function StockLocationTabs({ items, activeLocation, onLocationChange }: StockLocationTabsProps) {
  return (
    <Tabs value={activeLocation} onChange={(v) => v && onLocationChange(v as StockLocation)}>
      <Tabs.List>
        {LOCATIONS.map((loc) => {
          const count = items.filter((i) => i.location === loc).length
          return (
            <Tabs.Tab
              key={loc}
              value={loc}
              rightSection={
                <Badge size="xs" color={tokens.stockLocation[loc]} variant="light" circle>
                  {count}
                </Badge>
              }
            >
              {loc.charAt(0).toUpperCase() + loc.slice(1)}
            </Tabs.Tab>
          )
        })}
      </Tabs.List>
    </Tabs>
  )
}

export interface PantryTableProps {
  readonly items: ReadonlyArray<PantryItem>
  readonly location: StockLocation
}

export function PantryTable({ items, location }: PantryTableProps) {
  const visible = items.filter((i) => i.location === location)
  if (visible.length === 0) {
    return (
      <Text c="dimmed" py="md" ta="center">
        Nothing in the {location}.
      </Text>
    )
  }
  return (
    <Table>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Item</Table.Th>
          <Table.Th>Quantity</Table.Th>
          <Table.Th>Par</Table.Th>
          <Table.Th></Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {visible.map((item) => (
          <Table.Tr key={item.id}>
            <Table.Td>
              <Text size="sm" fw={500}>
                {item.name}
              </Text>
              {item.note && (
                <Text size="xs" c="dimmed">
                  {item.note}
                </Text>
              )}
            </Table.Td>
            <Table.Td w={120}>
              <Text size="sm">{item.quantity}</Text>
            </Table.Td>
            <Table.Td w={110}>
              {item.parFraction !== undefined && <ParLevelIndicator fraction={item.parFraction} />}
            </Table.Td>
            <Table.Td w={200} ta="right">
              <Group gap={4} justify="flex-end">
                {item.category && (
                  <Badge size="sm" color={tokens.ingredientCategory[item.category]} variant="light">
                    {item.category}
                  </Badge>
                )}
                {item.eatMeDown && <EatMeDownFlag />}
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}
