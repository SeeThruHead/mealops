import { withSpans } from "./tracing.ts"
import { Context, Effect, Layer } from "effect"
import type { Quantity, StockItem, StockLocation } from "@mealops/domain/entities"
import type { DateISO, IngredientId, StockItemId } from "@mealops/domain/primitives"
import { isBelowPar, parFraction, quantityIsEmpty } from "@mealops/domain/rules"
import { StockRepo, StockNotFound } from "./repos.ts"

/**
 * PantryService — the app's single source of truth for what food exists.
 *
 * The language of the pantry:
 * - stock ARRIVES (delivery, off-plan purchase)
 * - stock TRANSFORMS (whole chicken → parts + carcass)
 * - stock is CONSUMED by cooking (KitchenService calls into stock updates)
 * - leftovers are STORED and later TAKEN
 * - reality drifts, so stock can be CORRECTED
 */
export interface PantryApi {
  readonly wholePantry: () => Effect.Effect<ReadonlyArray<StockItem>>
  readonly inLocation: (location: StockLocation) => Effect.Effect<ReadonlyArray<StockItem>>

  /** Delivery arrived or something was bought off-plan. */
  readonly stockArrived: (item: StockItem) => Effect.Effect<StockItem>

  /**
   * One thing becomes others: butcher a whole chicken into breasts, thighs,
   * and a carcass. The source disappears; the products appear.
   */
  readonly transformStock: (
    sourceId: StockItemId,
    products: ReadonlyArray<StockItem>
  ) => Effect.Effect<ReadonlyArray<StockItem>, StockNotFound>

  /** Audit correction: reality said otherwise. Zero quantity removes the line. */
  readonly correctStock: (
    id: StockItemId,
    quantity: Quantity
  ) => Effect.Effect<StockItem | null, StockNotFound>

  /** A leftover portion left the fridge (pantry accuracy, not eating-tracking). */
  readonly takeLeftover: (id: StockItemId) => Effect.Effect<StockItem | null, StockNotFound>

  /** Staples currently below their par level, with how-empty they are. */
  readonly belowPar: (
    parLevels: ReadonlyMap<IngredientId, Quantity>
  ) => Effect.Effect<ReadonlyArray<{ ingredientId: IngredientId; have: Quantity; fraction: number }>>

  /** Leftovers older than `warnAfterDays`, judged against `today`. */
  readonly staleLeftovers: (
    today: DateISO,
    warnAfterDays: number
  ) => Effect.Effect<ReadonlyArray<StockItem>>
}

export class Pantry extends Context.Service<Pantry, PantryApi>()("mealops/Pantry") {}

const ageInDays = (from: DateISO, to: DateISO): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

export const pantryLive: Layer.Layer<Pantry, never, StockRepo> = Layer.effect(Pantry)(
  Effect.gen(function* () {
    const repo = yield* StockRepo

    const decrementPieces = (item: StockItem): StockItem | null => {
      if (item.quantity._tag !== "Pieces") return null
      const next = item.quantity.count - 1
      return next <= 0 ? null : { ...item, quantity: { _tag: "Pieces", count: next as never } }
    }

    return withSpans("Pantry", {
      wholePantry: () => repo.all(),

      inLocation: (location) =>
        repo.all().pipe(Effect.map((items) => items.filter((i) => i.location === location))),

      stockArrived: (item) => repo.upsert(item),

      transformStock: (sourceId, products) =>
        Effect.gen(function* () {
          yield* repo.get(sourceId) // must exist
          yield* repo.remove(sourceId)
          const out: Array<StockItem> = []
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

      takeLeftover: (id) =>
        Effect.gen(function* () {
          const item = yield* repo.get(id)
          const next = decrementPieces(item)
          if (next === null) {
            yield* repo.remove(id)
            return null
          }
          return yield* repo.upsert(next)
        }),

      belowPar: (parLevels) =>
        repo.all().pipe(
          Effect.map((items) => {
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
        ),

      staleLeftovers: (today, warnAfterDays) =>
        repo.all().pipe(
          Effect.map((items) =>
            items.filter(
              (i) =>
                i.cookedOn !== undefined &&
                i.location === "fridge" &&
                ageInDays(i.cookedOn, today) >= warnAfterDays
            )
          )
        )
    } satisfies PantryApi)
  })
)
