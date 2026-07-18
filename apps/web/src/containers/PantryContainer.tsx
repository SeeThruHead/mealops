import { Divider, Stack, Title } from "@mantine/core"
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { StockItem } from "@mealops/domain/entities"
import {
  LeftoverCard,
  PantryTable,
  StockLocationTabs,
  type PantryItem,
  type StockLocation
} from "@mealops/ui"
import { ingredientsAtom, pantryAtom, valueOr } from "../atoms/queries.ts"
import { ageDays, leftovers, quantityLabel, today } from "../lib.ts"
import { takeLeftoverMut } from "../atoms/mutations.ts"
import { Query } from "./Query.tsx"

export function PantryContainer() {
  const stockResult = useAtomValue(pantryAtom)
  const retry = useAtomRefresh(pantryAtom)
  return (
    <Query result={stockResult} onRetry={retry} rows={5}>
      {(stock) => <PantryView stock={stock} />}
    </Query>
  )
}

function PantryView({ stock }: { stock: ReadonlyArray<StockItem> }) {
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const takeLeftover = useAtomSet(takeLeftoverMut)
  const [location, setLocation] = useState<StockLocation>("fridge")

  const nameOf = new Map(ingredients.map((i) => [i.id as string, i.name]))
  const parOf = new Map(
    ingredients.filter((i) => i.parLevel !== undefined).map((i) => [i.id as string, i.parLevel!])
  )

  const items: ReadonlyArray<PantryItem> = stock
    .filter((s) => s.cookedOn === undefined)
    .map((s) => {
      const par = parOf.get(s.ingredientId as string)
      const amount = (q: typeof s.quantity) =>
        q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count
      return {
        id: s.id as string,
        name: nameOf.get(s.ingredientId as string) ?? (s.ingredientId as string),
        quantity: quantityLabel(s.quantity),
        location: s.location,
        parFraction:
          par && par._tag === s.quantity._tag ? amount(s.quantity) / amount(par) : undefined,
        eatMeDown: s.eatMeDown,
        note: s.note
      }
    })

  const leftoverItems = leftovers(stock)

  return (
    <Stack>
      <Title order={2}>Pantry</Title>
      <StockLocationTabs items={items} activeLocation={location} onLocationChange={setLocation} />
      <PantryTable items={items} location={location} />
      {leftoverItems.length > 0 && (
        <>
          <Divider label="Leftovers" labelPosition="left" />
          {leftoverItems.map((l) => (
            <LeftoverCard
              key={l.id as string}
              name={l.note ?? (l.ingredientId as string)}
              portions={l.quantity._tag === "Pieces" ? l.quantity.count : 1}
              ageDays={ageDays(l.cookedOn as string, today())}
              location={l.location === "freezer" ? "freezer" : "fridge"}
              onTakePortion={() => takeLeftover({ id: l.id })}
            />
          ))}
        </>
      )}
    </Stack>
  )
}
