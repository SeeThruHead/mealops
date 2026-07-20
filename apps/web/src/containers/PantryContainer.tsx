import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import type { Quantity, StockHolding } from "@mealops/domain/entities"
import {
  makeCount,
  makeGrams,
  makeGramsPerMillilitre,
  makeKcal,
  makeMillilitres,
  makeProteinGrams
} from "@mealops/domain/primitives"
import { PantryPage, type IngredientConfigVM, type PantryItem } from "@mealops/ui"
import { ingredientSaveMut } from "../atoms/mutations.ts"
import { ingredientsAtom, pantryAtom, pantryForecastAtom, valueOr } from "../atoms/queries.ts"
import { quantityLabel } from "../lib.ts"
import { Query } from "./Query.tsx"

const basisToQuantity = (amount: number, unit: "g" | "ml" | "pieces"): Quantity =>
  unit === "g"
    ? { _tag: "Mass", grams: makeGrams(amount) }
    : unit === "ml"
      ? { _tag: "Volume", millilitres: makeMillilitres(amount) }
      : { _tag: "Pieces", count: makeCount(Math.round(amount)) }

const basisFromQuantity = (q: Quantity): { basisAmount: number; basisUnit: "g" | "ml" | "pieces" } =>
  q._tag === "Mass"
    ? { basisAmount: q.grams, basisUnit: "g" }
    : q._tag === "Volume"
      ? { basisAmount: q.millilitres, basisUnit: "ml" }
      : { basisAmount: q.count, basisUnit: "pieces" }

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
        ingredientId: s.ingredientId,
        name: nameOf.get(s.ingredientId) ?? (s.ingredientId),
        quantity: quantityLabel(s.quantity),
        quantityValue: amount(s.quantity),
        location: s.location,
        category: categoryOf.get(s.ingredientId),
        parFraction:
          par && par._tag === s.quantity._tag ? amount(s.quantity) / amount(par) : undefined,
        note: s.note
      }
    })

  const forecast = valueOr(useAtomValue(pantryForecastAtom), [])
  const saveIngredient = useAtomSet(ingredientSaveMut)
  const ingredientById = new Map<string, (typeof ingredients)[number]>(
    ingredients.map((i) => [i.id, i])
  )
  const configs: ReadonlyMap<string, IngredientConfigVM> = new Map(
    ingredients.map((i) => [
      i.id,
      {
        id: i.id,
        name: i.name,
        density: i.measurement?.density,
        pieceMassGrams: i.measurement?.pieceMassGrams,
        tareGrams: i.measurement?.tareGrams,
        nutrition:
          i.nutrition !== undefined
            ? {
                ...basisFromQuantity(i.nutrition.basis),
                kcal: i.nutrition.kcal,
                proteinG: i.nutrition.proteinG,
                carbsG: i.nutrition.carbsG,
                fatG: i.nutrition.fatG
              }
            : undefined
      }
    ])
  )

  return (
    <PantryPage
      items={items}
      configs={configs}
      onSaveConfig={(v) => {
        const existing = ingredientById.get(v.id)
        if (existing === undefined) return
        const measurement = {
          ...(v.density !== undefined ? { density: makeGramsPerMillilitre(v.density) } : {}),
          ...(v.pieceMassGrams !== undefined ? { pieceMassGrams: makeGrams(v.pieceMassGrams) } : {}),
          ...(v.tareGrams !== undefined ? { tareGrams: makeGrams(v.tareGrams) } : {})
        }
        saveIngredient({
          ingredient: {
            ...existing,
            ...(Object.keys(measurement).length > 0 ? { measurement } : {}),
            ...(v.nutrition !== undefined
              ? {
                  nutrition: {
                    basis: basisToQuantity(v.nutrition.basisAmount, v.nutrition.basisUnit),
                    kcal: makeKcal(v.nutrition.kcal),
                    proteinG: makeProteinGrams(v.nutrition.proteinG),
                    ...(v.nutrition.carbsG !== undefined ? { carbsG: makeGrams(v.nutrition.carbsG) } : {}),
                    ...(v.nutrition.fatG !== undefined ? { fatG: makeGrams(v.nutrition.fatG) } : {})
                  }
                }
              : {})
          }
        })
      }}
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
