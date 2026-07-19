import { useAtomRefresh, useAtomValue } from "@effect/atom-react"
import type { StockHolding } from "@mealops/domain/entities"
import { PantryPage, type PantryItem } from "@mealops/ui"
import { ingredientsAtom, pantryAtom, pantryForecastAtom, valueOr } from "../atoms/queries.ts"
import { quantityLabel } from "../lib.ts"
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
  const nameOf = new Map(ingredients.map((i) => [i.id, i.name]))
  const categoryOf = new Map(ingredients.map((i) => [i.id, i.category]))
  const parOf = new Map(
    ingredients.flatMap((i) => (i.parLevel !== undefined ? [[i.id, i.parLevel] as const] : []))
  )

  const items: ReadonlyArray<PantryItem> = stock.map((s) => {
      const par = parOf.get(s.ingredientId)
      const amount = (q: typeof s.quantity) =>
        q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count
      return {
        id: s.id,
        name: nameOf.get(s.ingredientId) ?? (s.ingredientId),
        quantity: quantityLabel(s.quantity),
        quantityValue: amount(s.quantity),
        location: s.location,
        category: categoryOf.get(s.ingredientId),
        parFraction:
          par && par._tag === s.quantity._tag ? amount(s.quantity) / amount(par) : undefined,
        eatMeDown: s.eatMeDown,
        note: s.note
      }
    })

  const forecast = valueOr(useAtomValue(pantryForecastAtom), [])

  return (
    <PantryPage
      items={items}
      forecast={forecast.map((f) => ({
        ingredientId: f.ingredientId,
        name: f.name,
        tier: f.tier,
        available: quantityLabel(f.available),
        projected: quantityLabel(f.projected),
        needed:
          (f.available._tag === "Mass"
            ? f.available.grams
            : f.available._tag === "Volume"
              ? f.available.millilitres
              : f.available.count) === 0
            ? quantityLabel(f.needed)
            : undefined
      }))}
    />
  )
}
