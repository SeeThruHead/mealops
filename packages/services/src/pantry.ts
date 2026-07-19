import { withSpans } from "./tracing.ts"
import { Context, Effect, Layer } from "effect"
import type { IngredientStock, Quantity, StockHolding, StockLocation } from "@mealops/domain/entities"
import type { IngredientId, StockItemId } from "@mealops/domain/primitives"
import { isBelowPar, parFraction, quantityIsEmpty } from "@mealops/domain/rules"
import { StockRepo, StockNotFound } from "./repos.ts"

/**
 * PantryService — the app's single source of truth for what food exists.
 *
 * The language of the pantry:
 * - stock ARRIVES (delivery, off-plan purchase)
 * - stock TRANSFORMS (whole chicken → parts + carcass)
 * - stock is CONSUMED by cooking (KitchenService calls into stock updates)
 * - reality drifts, so stock can be CORRECTED
 * Cooked food is never stock: leftovers are reheat meals on the plan.
 */
export interface PantryApi {
  readonly wholePantry: () => Effect.Effect<ReadonlyArray<StockHolding>>
  readonly inLocation: (location: StockLocation) => Effect.Effect<ReadonlyArray<StockHolding>>

  /** Delivery arrived or something was bought off-plan. */
  readonly stockArrived: (item: StockHolding) => Effect.Effect<StockHolding>

  /**
   * One thing becomes others: butcher a whole chicken into breasts, thighs,
   * and a carcass. The source disappears; the products appear.
   */
  readonly transformStock: (
    sourceId: StockItemId,
    products: ReadonlyArray<StockHolding>
  ) => Effect.Effect<ReadonlyArray<StockHolding>, StockNotFound>

  /** Audit correction: reality said otherwise. Zero quantity removes the line. */
  readonly correctStock: (
    id: StockItemId,
    quantity: Quantity
  ) => Effect.Effect<IngredientStock | null, StockNotFound>

  /** Staples currently below their par level, with how-empty they are. */
  readonly belowPar: (
    parLevels: ReadonlyMap<IngredientId, Quantity>
  ) => Effect.Effect<ReadonlyArray<{ ingredientId: IngredientId; have: Quantity; fraction: number }>>
}

export class Pantry extends Context.Service<Pantry, PantryApi>()("mealops/Pantry") {}

export const pantryLive: Layer.Layer<Pantry, never, StockRepo> = Layer.effect(Pantry)(
  Effect.gen(function* () {
    const repo = yield* StockRepo

    return withSpans("Pantry", {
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
              const have: Quantity =
                par._tag === "Mass"
                  ? { _tag: "Mass", grams: total as never }
                  : par._tag === "Volume"
                    ? { _tag: "Volume", millilitres: total as never }
                    : { _tag: "Pieces", count: total as never }
              if (isBelowPar(have, par)) {
                result.push({ ingredientId, have, fraction: parFraction(have, par) ?? 0 })
              }
            }
            return result
          })
        )
    } satisfies PantryApi)
  })
)
