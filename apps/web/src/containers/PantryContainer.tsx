import { Divider, Stack, Title } from "@mantine/core"
import { useAtomRefresh, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import {
  LeftoverCard,
  PantryTable,
  StockLocationTabs,
  type PantryItem,
  type StockLocation
} from "@mealops/ui"
import { ingredientsAtom, pantryAtom, valueOr } from "../atoms/queries.ts"
import { ageDays, leftovers, quantityLabel, today } from "../lib.ts"
import { rpc } from "../rpc.ts"

export function PantryContainer() {
  const stock = valueOr(useAtomValue(pantryAtom), [])
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const load = useAtomRefresh(pantryAtom)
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
              onTakePortion={() => rpc((c) => c.pantryTakeLeftover({ id: l.id })).then(load)}
            />
          ))}
        </>
      )}
    </Stack>
  )
}
