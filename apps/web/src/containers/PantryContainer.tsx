import { Divider, Stack, Title } from "@mantine/core"
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { IngredientStock, StockHolding } from "@mealops/domain/entities"
import { LeftoverCard, PantryBrowser, PantryStatusPanel, type PantryItem } from "@mealops/ui"
import { ingredientsAtom, pantryAtom, pantryForecastAtom, recipesAtom, valueOr } from "../atoms/queries.ts"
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

function PantryView({ stock }: { stock: ReadonlyArray<StockHolding> }) {
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const takeLeftover = useAtomSet(takeLeftoverMut)

  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const recipeName = (id: string) => recipes.find((r) => (r.id as string) === id)?.name ?? id
  const nameOf = new Map(ingredients.map((i) => [i.id as string, i.name]))
  const categoryOf = new Map(ingredients.map((i) => [i.id as string, i.category]))
  const parOf = new Map(
    ingredients.filter((i) => i.parLevel !== undefined).map((i) => [i.id as string, i.parLevel!])
  )

  const items: ReadonlyArray<PantryItem> = stock
    .filter((s): s is IngredientStock => s._tag === "IngredientStock")
    .map((s) => {
      const par = parOf.get(s.ingredientId as string)
      const amount = (q: typeof s.quantity) =>
        q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count
      return {
        id: s.id as string,
        name: nameOf.get(s.ingredientId as string) ?? (s.ingredientId as string),
        quantity: quantityLabel(s.quantity),
        quantityValue: amount(s.quantity),
        location: s.location,
        category: categoryOf.get(s.ingredientId as string),
        parFraction:
          par && par._tag === s.quantity._tag ? amount(s.quantity) / amount(par) : undefined,
        eatMeDown: s.eatMeDown,
        note: s.note
      }
    })

  const leftoverItems = leftovers(stock)

  const forecast = valueOr(useAtomValue(pantryForecastAtom), [])

  return (
    <Stack>
      <Title order={2}>Pantry</Title>
      <PantryStatusPanel
        items={forecast.map((f) => ({
          ingredientId: f.ingredientId as string,
          name: f.name,
          tier: f.tier,
          available: quantityLabel(f.available),
          projected: quantityLabel(f.projected),
          needed:
            (f.available._tag === "Mass" ? f.available.grams : f.available._tag === "Volume" ? f.available.millilitres : f.available.count) === 0
              ? quantityLabel(f.needed)
              : undefined
        }))}
      />
      <Divider />
      <PantryBrowser items={items} />
      {leftoverItems.length > 0 && (
        <>
          <Divider label="Leftovers" labelPosition="left" />
          {leftoverItems.map((l) => (
            <LeftoverCard
              key={l.id as string}
              name={recipeName(l.recipeId as string)}
              portions={l.portions as number}
              ageDays={ageDays(l.cookedOn as string, today())}
              location={l.location}
              onTakePortion={() => takeLeftover({ id: l.id })}
            />
          ))}
        </>
      )}
    </Stack>
  )
}
