import { withSpans } from "./tracing.ts"
import { Context, Data, Effect, Layer } from "effect"
import type { IngredientStock, Leftover, Quantity, StockHolding, StockLocation } from "@mealops/domain/entities"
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
  ) => Effect.Effect<IngredientStock | null, StockNotFound | NotIngredientStock>

  /** A leftover portion left the fridge (pantry accuracy, not eating-tracking). */
  readonly takeLeftover: (id: StockItemId) => Effect.Effect<Leftover | null, StockNotFound | NotLeftover>

  /** Staples currently below their par level, with how-empty they are. */
  readonly belowPar: (
    parLevels: ReadonlyMap<IngredientId, Quantity>
  ) => Effect.Effect<ReadonlyArray<{ ingredientId: IngredientId; have: Quantity; fraction: number }>>

  /** Leftovers older than `warnAfterDays`, judged against `today`. */
  readonly staleLeftovers: (
    today: DateISO,
    warnAfterDays: number
  ) => Effect.Effect<ReadonlyArray<Leftover>>
}

/** You aimed a stock correction at a leftover, or leftover-taking at raw stock. */
export class NotIngredientStock extends Data.TaggedError("NotIngredientStock")<{
  readonly id: StockItemId
}> {}
export class NotLeftover extends Data.TaggedError("NotLeftover")<{
  readonly id: StockItemId
}> {}

export class Pantry extends Context.Service<Pantry, PantryApi>()("mealops/Pantry") {}

const ageInDays = (from: DateISO, to: DateISO): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

export const pantryLive: Layer.Layer<Pantry, never, StockRepo> = Layer.effect(Pantry)(
  Effect.gen(function* () {
    const repo = yield* StockRepo

    const takeOnePortion = (item: Leftover): Leftover | null => {
      const next = item.portions - 1
      return next <= 0 ? null : { ...item, portions: next as never }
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
          const out: Array<StockHolding> = []
          for (const p of products) out.push(yield* repo.upsert(p))
          return out
        }),

      correctStock: (id, quantity) =>
        Effect.gen(function* () {
          const item = yield* repo.get(id)
          if (item._tag !== "IngredientStock") return yield* new NotIngredientStock({ id })
          if (quantityIsEmpty(quantity)) {
            yield* repo.remove(id)
            return null
          }
          return (yield* repo.upsert({ ...item, quantity })) as IngredientStock
        }),

      takeLeftover: (id) =>
        Effect.gen(function* () {
          const item = yield* repo.get(id)
          if (item._tag !== "Leftover") return yield* new NotLeftover({ id })
          const next = takeOnePortion(item)
          if (next === null) {
            yield* repo.remove(id)
            return null
          }
          return (yield* repo.upsert(next)) as Leftover
        }),

      belowPar: (parLevels) =>
        repo.all().pipe(
          Effect.map((all) => {
            const items = all.filter((h): h is IngredientStock => h._tag === "IngredientStock")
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
              (i): i is Leftover =>
                i._tag === "Leftover" &&
                i.location === "fridge" &&
                ageInDays(i.cookedOn, today) >= warnAfterDays
            )
          )
        )
    } satisfies PantryApi)
  })
)
