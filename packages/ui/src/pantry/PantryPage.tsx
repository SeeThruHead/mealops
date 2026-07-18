import { Badge, Box, Chip, Divider, Group, SegmentedControl, Select, Stack, Table, Text, TextInput, Title } from "@mantine/core"
import { IconSearch } from "@tabler/icons-react"
import { useState, type ReactNode } from "react"
import { EatMeDownFlag, ParLevelIndicator, type PantryItem } from "./PantryTable.tsx"
import { PantryStatusPanel, type DepletionItem } from "./PantryStatusPanel.tsx"
import type { IngredientCategoryKey, StockLocation } from "../theme.ts"
import { tokens } from "../theme.ts"

export type PantrySort = "name" | "quantity" | "par"

const compare: Record<PantrySort, (a: PantryItem, b: PantryItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  quantity: (a, b) => (a.quantityValue ?? 0) - (b.quantityValue ?? 0),
  par: (a, b) => (a.parFraction ?? Infinity) - (b.parFraction ?? Infinity)
}

const LOCATIONS: ReadonlyArray<StockLocation> = ["fridge", "freezer", "pantry"]

/**
 * The pantry page: one compact control cluster, then a DENSE table grouped by
 * category — no full-width name-vs-value stretching. The forecast + leftovers
 * live in the rail beside it (PantryPage below), not above the fold.
 */
export function PantryBrowser({ items }: { items: ReadonlyArray<PantryItem> }) {
  const [location, setLocation] = useState<StockLocation>("fridge")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState<IngredientCategoryKey | null>(null)
  const [eatMeDownOnly, setEatMeDownOnly] = useState(false)
  const [sort, setSort] = useState<PantrySort>("name")

  const categories = [
    ...new Set(items.map((i) => i.category).filter((c): c is IngredientCategoryKey => c !== undefined))
  ].sort()

  const q = search.trim().toLowerCase()
  const filtered = [...items]
    .filter((i) => i.location === location)
    .filter((i) => (q === "" ? true : i.name.toLowerCase().includes(q)))
    .filter((i) => (category === null ? true : i.category === category))
    .filter((i) => (eatMeDownOnly ? i.eatMeDown === true : true))
    .sort(compare[sort])

  const count = (loc: StockLocation) => items.filter((i) => i.location === loc).length

  const groups = new Map<string, Array<PantryItem>>()
  for (const item of filtered) {
    const key = item.category ?? "other"
    groups.set(key, [...(groups.get(key) ?? []), item])
  }

  return (
    <Stack gap="sm">
      <Group gap="sm" align="center">
        <SegmentedControl
          value={location}
          onChange={(v) => setLocation(v as StockLocation)}
          data={LOCATIONS.map((loc) => ({
            value: loc,
            label: `${loc.charAt(0).toUpperCase() + loc.slice(1)} · ${count(loc)}`
          }))}
        />
        <TextInput
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          placeholder="Search…"
          aria-label="Search the pantry"
          leftSection={<IconSearch size={15} stroke={1.8} />}
          w={200}
        />
        <Select
          value={sort}
          onChange={(v) => v && setSort(v as PantrySort)}
          aria-label="Sort by"
          data={[
            { value: "name", label: "Name" },
            { value: "quantity", label: "Quantity" },
            { value: "par", label: "Lowest par" }
          ]}
          w={130}
        />
        <Chip checked={eatMeDownOnly} onChange={setEatMeDownOnly} size="sm" color="amber">
          Eat me down
        </Chip>
        {categories.map((c) => (
          <Chip
            key={c}
            checked={category === c}
            onChange={() => setCategory(category === c ? null : c)}
            size="sm"
            color="terracotta"
          >
            {c}
          </Chip>
        ))}
      </Group>

      {filtered.length === 0 ? (
        <Text c="dimmed" py="md">
          Nothing in the {location} matches.
        </Text>
      ) : (
        <Table verticalSpacing={4} withRowBorders={false} layout="fixed">
          <Table.Tbody>
            {[...groups].map(([cat, rows]) => (
              <GroupRows key={cat} category={cat} rows={rows} />
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  )
}

function GroupRows({ category, rows }: { category: string; rows: ReadonlyArray<PantryItem> }) {
  return (
    <>
      <Table.Tr>
        <Table.Td colSpan={4} pt={10} pb={2}>
          <Group gap={6}>
            <Box
              w={7}
              h={7}
              style={{
                borderRadius: 7,
                background: `var(--mantine-color-${tokens.ingredientCategory[category as IngredientCategoryKey] ?? "stone"}-5)`
              }}
            />
            <Text size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.1em" }}>
              {category}
            </Text>
            <Text size="xs" c="dimmed">
              {rows.length}
            </Text>
          </Group>
        </Table.Td>
      </Table.Tr>
      {rows.map((item) => (
        <Table.Tr key={item.id}>
          <Table.Td>
            <Text size="sm" fw={500} lineClamp={1}>
              {item.name}
              {item.note && (
                <Text span size="xs" c="dimmed">
                  {"  "}
                  {item.note}
                </Text>
              )}
            </Text>
          </Table.Td>
          <Table.Td w={90}>
            <Text size="sm" ta="right" style={{ fontVariantNumeric: "tabular-nums" }}>
              {item.quantity}
            </Text>
          </Table.Td>
          <Table.Td w={110}>
            {item.parFraction !== undefined && <ParLevelIndicator fraction={item.parFraction} />}
          </Table.Td>
          <Table.Td w={110}>{item.eatMeDown && <EatMeDownFlag />}</Table.Td>
        </Table.Tr>
      ))}
    </>
  )
}

export interface PantryLeftoverVM {
  readonly id: string
  readonly name: string
  readonly portions: number
  readonly ageDays: number
  readonly location: "fridge" | "freezer"
}

export interface PantryPageProps {
  readonly items: ReadonlyArray<PantryItem>
  readonly forecast: ReadonlyArray<DepletionItem>
  readonly leftovers: ReadonlyArray<PantryLeftoverVM>
  readonly onTakeLeftover?: (id: string) => void
  /** Rendered leftover cards (container supplies real LeftoverCard elements). */
  readonly leftoverCards?: ReactNode
}

/** Two-column pantry: dense browser left, forecast + leftovers rail right. */
export function PantryPage({ items, forecast, leftoverCards }: PantryPageProps) {
  return (
    <Stack maw={1360}>
      <Title order={2}>Pantry</Title>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 24, alignItems: "start" }}>
        <PantryBrowser items={items} />
        <Stack gap="md">
          <div>
            <Group gap={6} mb={4}>
              <Text size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.1em" }}>
                The week ahead
              </Text>
              <Badge size="sm" variant="light" color="stone">
                {forecast.length}
              </Badge>
            </Group>
            <PantryStatusPanel items={forecast} />
          </div>
          {leftoverCards && (
            <>
              <Divider />
              <div>
                <Text size="xs" fw={700} tt="uppercase" c="dimmed" mb={6} style={{ letterSpacing: "0.1em" }}>
                  Leftovers
                </Text>
                <Stack gap="sm">{leftoverCards}</Stack>
              </div>
            </>
          )}
        </Stack>
      </div>
    </Stack>
  )
}
