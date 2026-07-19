import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { IngredientStock, StockHolding } from "@mealops/domain/entities"
import {
  makeCount,
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeStockItemId,
  type IngredientId
} from "@mealops/domain/primitives"
import type { Quantity } from "@mealops/domain/entities"
import { Pantry, pantryLive } from "./pantry.ts"
import { stockRepoInMemory } from "./repos.ts"

const grams = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })
const pieces = (n: number): Quantity => ({ _tag: "Pieces", count: makeCount(n) })

const wholeChicken: IngredientStock = {
  _tag: "IngredientStock",
  id: makeStockItemId("s-whole-chicken"),
  ingredientId: makeIngredientId("i-whole-chicken"),
  location: "fridge",
  quantity: pieces(1),
  eatMeDown: false
}

const soySauce: IngredientStock = {
  _tag: "IngredientStock",
  id: makeStockItemId("s-soy"),
  ingredientId: makeIngredientId("i-soy"),
  location: "pantry",
  quantity: grams(120),
  eatMeDown: false
}

const runWith = <A, E>(
  initial: ReadonlyArray<StockHolding>,
  program: Effect.Effect<A, E, Pantry>
): Promise<A> =>
  Effect.runPromise(
    program.pipe(Effect.provide(pantryLive.pipe(Layer.provide(stockRepoInMemory(initial))))) as Effect.Effect<A, never>
  )

describe("Pantry", () => {
  it("butchering a whole chicken transforms it into parts + carcass", async () => {
    const after = await runWith(
      [wholeChicken],
      Effect.gen(function* () {
        const pantry = yield* Pantry
        yield* pantry.transformStock(wholeChicken.id, [
          {
            _tag: "IngredientStock",
            id: makeStockItemId("s-breasts"),
            ingredientId: makeIngredientId("i-chicken-breast"),
            location: "fridge",
            quantity: pieces(2),
            eatMeDown: false
          },
          {
            _tag: "IngredientStock",
            id: makeStockItemId("s-carcass"),
            ingredientId: makeIngredientId("i-carcass"),
            location: "fridge",
            quantity: pieces(1),
            eatMeDown: false
          }
        ])
        return yield* pantry.wholePantry()
      })
    )
    expect(after.map((i) => i.ingredientId).sort()).toEqual(["i-carcass", "i-chicken-breast"])
  })

  it("flags staples below par with how empty they are", async () => {
    const par = new Map<IngredientId, Quantity>([[makeIngredientId("i-soy"), grams(500)]])
    const low = await runWith(
      [soySauce],
      Effect.gen(function* () {
        const pantry = yield* Pantry
        return yield* pantry.belowPar(par)
      })
    )
    expect(low).toHaveLength(1)
    expect(low[0].fraction).toBeCloseTo(0.24)
  })

  it("correcting stock to zero deletes the line", async () => {
    const all = await runWith(
      [soySauce],
      Effect.gen(function* () {
        const pantry = yield* Pantry
        yield* pantry.correctStock(soySauce.id, grams(0))
        return yield* pantry.wholePantry()
      })
    )
    expect(all).toHaveLength(0)
  })
})
