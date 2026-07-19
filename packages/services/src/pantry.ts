import { Context, Effect, Layer } from "effect"
import type { IngredientStock, Quantity, StockHolding, StockLocation } from "@mealops/domain/entities"
import type { IngredientId, StockItemId } from "@mealops/domain/primitives"
import { isBelowPar, parFraction, quantityIsEmpty, withAmount } from "@mealops/domain/rules"
import { StockRepo, StockNotFound } from "./repos.ts"

export interface PantryApi {
  readonly wholePantry: () => Effect.Effect<ReadonlyArray<StockHolding>>
  readonly inLocation: (location: StockLocation) => Effect.Effect<ReadonlyArray<StockHolding>>

  readonly stockArrived: (item: StockHolding) => Effect.Effect<StockHolding>

  readonly transformStock: (
    sourceId: StockItemId,
    products: ReadonlyArray<StockHolding>
  ) => Effect.Effect<ReadonlyArray<StockHolding>, StockNotFound>

  readonly correctStock: (
    id: StockItemId,
    quantity: Quantity
  ) => Effect.Effect<IngredientStock | null, StockNotFound>

  readonly belowPar: (
    parLevels: ReadonlyMap<IngredientId, Quantity>
  ) => Effect.Effect<ReadonlyArray<{ ingredientId: IngredientId; have: Quantity; fraction: number }>>
}

export class Pantry extends Context.Service<Pantry, PantryApi>()("mealops/Pantry") {}

export const pantryLive: Layer.Layer<Pantry, never, StockRepo> = Layer.effect(Pantry)(
  Effect.gen(function* () {
    const repo = yield* StockRepo

    const api = {
      wholePantry: () => repo.all(),

      inLocation: (location) =>
        repo.all().pipe(Effect.map((items) => items.filter((i) => i.location === location))),

      stockArrived: (item) => repo.upsert(item),

      transformStock: (sourceId, products) =>
        Effect.gen(function* () {
          yield* repo.get(sourceId)
          yield* repo.remove(sourceId)
          const out: Array<StockHolding> = []
          for (const p of products) out.push(yield* repo.upsert(p))
          return out
        }),

      correctStock: (id, quantity) =>
        Effect.gen(function* () {
          const item = yield* repo.get(id)
          if (quantityIsEmpty(quantity)) {
            yield* repo.remove(id)
            return null
          }
          return yield* repo.upsert({ ...item, quantity })
        }),

      belowPar: (parLevels) =>
        repo.all().pipe(
          Effect.map((all) => {
            const items = all
            const result: Array<{ ingredientId: IngredientId; have: Quantity; fraction: number }> = []
            for (const [ingredientId, par] of parLevels) {
              const total = items
                .filter((i) => i.ingredientId === ingredientId && i.quantity._tag === par._tag)
                .reduce(
                  (sum, i) =>
                    sum +
                    (i.quantity._tag === "Mass"
                      ? i.quantity.grams
                      : i.quantity._tag === "Volume"
                        ? i.quantity.millilitres
                        : i.quantity.count),
                  0
                )
              const have: Quantity = withAmount(par, total)
              if (isBelowPar(have, par)) {
                result.push({ ingredientId, have, fraction: parFraction(have, par) ?? 0 })
              }
            }
            return result
          })
        )
    } satisfies PantryApi
    return {
      wholePantry: Effect.fn("Pantry.wholePantry")(api.wholePantry),
      inLocation: Effect.fn("Pantry.inLocation")(api.inLocation),
      stockArrived: Effect.fn("Pantry.stockArrived")(api.stockArrived),
      transformStock: Effect.fn("Pantry.transformStock")(api.transformStock),
      correctStock: Effect.fn("Pantry.correctStock")(api.correctStock),
      belowPar: Effect.fn("Pantry.belowPar")(api.belowPar)
    } satisfies PantryApi
  })
)
