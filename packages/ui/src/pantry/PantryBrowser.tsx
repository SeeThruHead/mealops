import { Chip, Group, Select, Stack, TextInput } from "@mantine/core"
import { IconSearch } from "@tabler/icons-react"
import { useState } from "react"
import { PantryTable, StockLocationTabs, type PantryItem } from "./PantryTable.tsx"
import type { IngredientCategoryKey, StockLocation } from "../theme.ts"

export type PantrySort = "name" | "quantity" | "par"

export interface PantryBrowserProps {
  readonly items: ReadonlyArray<PantryItem>
}

const compare: Record<PantrySort, (a: PantryItem, b: PantryItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  quantity: (a, b) => (a.quantityValue ?? 0) - (b.quantityValue ?? 0),
  par: (a, b) => (a.parFraction ?? Infinity) - (b.parFraction ?? Infinity)
}

/**
 * Pantry browsing shell: typeahead search, category chips, eat-me-down filter,
 * and sort — all applied before the location tabs and table.
 */
export function PantryBrowser({ items }: PantryBrowserProps) {
  const [location, setLocation] = useState<StockLocation>("fridge")
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState<IngredientCategoryKey | null>(null)
  const [eatMeDownOnly, setEatMeDownOnly] = useState(false)
  const [sort, setSort] = useState<PantrySort>("name")

  const categories = [...new Set(items.map((i) => i.category).filter((c): c is IngredientCategoryKey => c !== undefined))].sort()

  const q = search.trim().toLowerCase()
  const filtered = [...items]
    .filter((i) => (q === "" ? true : i.name.toLowerCase().includes(q)))
    .filter((i) => (category === null ? true : i.category === category))
    .filter((i) => (eatMeDownOnly ? i.eatMeDown === true : true))
    .sort(compare[sort])

  return (
    <Stack gap="sm">
      <Group gap="sm" align="center">
        <TextInput
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          placeholder="Search the pantry…"
          aria-label="Search the pantry"
          leftSection={<IconSearch size={15} stroke={1.8} />}
          w={260}
        />
        <Select
          value={sort}
          onChange={(v) => v && setSort(v as PantrySort)}
          aria-label="Sort by"
          data={[
            { value: "name", label: "Sort: name" },
            { value: "quantity", label: "Sort: quantity" },
            { value: "par", label: "Sort: lowest par first" }
          ]}
          w={190}
        />
        <Chip checked={eatMeDownOnly} onChange={setEatMeDownOnly} size="sm" color="amber">
          Eat me down
        </Chip>
      </Group>
      {categories.length > 0 && (
        <Group gap="xs">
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
      )}
      <StockLocationTabs items={filtered} activeLocation={location} onLocationChange={setLocation} />
      <PantryTable items={filtered} location={location} />
    </Stack>
  )
}
