import { ActionIcon, Badge, Box, Chip, Divider, Group, SegmentedControl, Select, Stack, Table, Text, TextInput, Title } from "@mantine/core"
import { IconAdjustments, IconSearch } from "@tabler/icons-react"
import { useState, type ReactNode } from "react"
import { ParLevelIndicator, type PantryItem } from "./PantryTable.tsx"
import { IngredientConfigDrawer, type IngredientConfigVM } from "./IngredientConfigDrawer.tsx"
import { PantryStatusPanel, type DepletionItem } from "./PantryStatusPanel.tsx"
import type { IngredientCategoryKey, StockLocation } from "../theme.ts"
import { asIngredientCategory, asStockLocation, memberOf, tokens } from "../theme.ts"

export type PantrySort = "name" | "quantity" | "par"

const compare: Record<PantrySort, (a: PantryItem, b: PantryItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  quantity: (a, b) => (a.quantityValue ?? 0) - (b.quantityValue ?? 0),
  par: (a, b) => (a.parFraction ?? Infinity) - (b.parFraction ?? Infinity)
}

const LOCATIONS: ReadonlyArray<StockLocation> = ["fridge", "freezer", "pantry"]

const asPantrySort = memberOf(["name", "quantity", "par"] as const)

const groupKeyOf = (item: PantryItem): string => item.category ?? "other"

export function PantryBrowser({ items, onConfigure }: {
  items: ReadonlyArray<PantryItem>
  onConfigure?: (ingredientId: string) => void
}) {
  const [location, setLocation] = useState<StockLocation>("fridge")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState<IngredientCategoryKey | null>(null)
  const [sort, setSort] = useState<PantrySort>("name")

  const categories = [
    ...new Set(items.map((i) => i.category).filter((c): c is IngredientCategoryKey => c !== undefined))
  ].sort()

  const q = search.trim().toLowerCase()

  const filtered = [...items]
    .filter((i) => i.location === location)
    .filter((i) => (q === "" ? true : i.name.toLowerCase().includes(q)))
    .filter((i) => (category === null ? true : i.category === category))
    .sort(compare[sort])

  const count = (loc: StockLocation) => items.filter((i) => i.location === loc).length

  const groupKeys = [...new Set(filtered.map(groupKeyOf))]
  const groups = new Map(groupKeys.map((key) => [key, filtered.filter((item) => groupKeyOf(item) === key)]))

  return (
    <Stack gap="sm">
      <Group gap="sm" align="center">
        <SegmentedControl
          value={location}
          onChange={(v) => {
            const loc = asStockLocation(v)

            if (loc) setLocation(loc)
          }}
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
          onChange={(v) => {
            const s = asPantrySort(v)

            if (s) setSort(s)
          }}
          aria-label="Sort by"
          data={[
            { value: "name", label: "Name" },
            { value: "quantity", label: "Quantity" },
            { value: "par", label: "Lowest par" }
          ]}
          w={130}
        />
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
              <GroupRows key={cat} category={cat} rows={rows} onConfigure={onConfigure} />
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  )
}

const categoryTone = (category: string): string => {
  const key = asIngredientCategory(category)

  return key ? tokens.ingredientCategory[key] : "stone"
}

function GroupRows({ category, rows, onConfigure }: {
  category: string
  rows: ReadonlyArray<PantryItem>
  onConfigure?: (ingredientId: string) => void
}) {
  return (
    <>
      <Table.Tr>
        <Table.Td colSpan={5} pt={10} pb={2}>
          <Group gap={6}>
            <Box
              w={7}
              h={7}
              style={{
                borderRadius: 7,
                background: `var(--mantine-color-${categoryTone(category)}-5)`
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
      {rows.map((item) => {
        const configureId = item.ingredientId

        return (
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
          <Table.Td w={40} ta="right">
            {onConfigure && configureId !== undefined && (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={`Configure: ${item.name}`}
                onClick={() => onConfigure(configureId)}
              >
                <IconAdjustments size={14} />
              </ActionIcon>
            )}
          </Table.Td>
        </Table.Tr>
        )
      })}
    </>
  )
}

export interface PantryPageProps {
  readonly items: ReadonlyArray<PantryItem>
  readonly forecast: ReadonlyArray<DepletionItem>
  readonly configs?: ReadonlyMap<string, IngredientConfigVM>
  readonly onSaveConfig?: (value: IngredientConfigVM) => void
}

export function PantryPage({ items, forecast, configs, onSaveConfig }: PantryPageProps) {
  const [configuring, setConfiguring] = useState<string | null>(null)
  const active = configuring !== null ? (configs?.get(configuring) ?? null) : null

  return (
    <Stack maw={1360}>
      <Title order={2}>Pantry</Title>
      {onSaveConfig && (
        <IngredientConfigDrawer
          ingredient={active}
          onClose={() => setConfiguring(null)}
          onSave={(v) => {
            onSaveConfig(v)
            setConfiguring(null)
          }}
        />
      )}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 340px", gap: 24, alignItems: "start" }}>
        <PantryBrowser
          items={items}
          onConfigure={onSaveConfig && configs ? setConfiguring : undefined}
        />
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
        </Stack>
      </div>
    </Stack>
  )
}
