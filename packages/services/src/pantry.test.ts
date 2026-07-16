import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { StockItem } from "@mealops/domain/entities"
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

const wholeChicken: StockItem = {
  id: makeStockItemId("s-whole-chicken"),
  ingredientId: makeIngredientId("i-whole-chicken"),
  location: "fridge",
  quantity: pieces(1),
  eatMeDown: false
}

const soySauce: StockItem = {
  id: makeStockItemId("s-soy"),
  ingredientId: makeIngredientId("i-soy"),
  location: "pantry",
  quantity: grams(120),
  eatMeDown: false
}

const braise: StockItem = {
  id: makeStockItemId("s-braise"),
  ingredientId: makeIngredientId("i-braise-leftover"),
  location: "fridge",
  quantity: pieces(3),
  eatMeDown: false,
  cookedOn: makeDateISO("2026-07-12")
}

const runWith = <A, E>(
  initial: ReadonlyArray<StockItem>,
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
            id: makeStockItemId("s-breasts"),
            ingredientId: makeIngredientId("i-chicken-breast"),
            location: "fridge",
            quantity: pieces(2),
            eatMeDown: false
          },
          {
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

  it("taking the last leftover portion removes the line", async () => {
    const result = await runWith(
      [{ ...braise, quantity: pieces(1) }],
      Effect.gen(function* () {
        const pantry = yield* Pantry
        const after = yield* pantry.takeLeftover(braise.id)
        const all = yield* pantry.wholePantry()
        return { after, all }
      })
    )
    expect(result.after).toBeNull()
    expect(result.all).toHaveLength(0)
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

  it("finds stale fridge leftovers but not frozen ones", async () => {
    const frozen: StockItem = { ...braise, id: makeStockItemId("s-frozen"), location: "freezer" }
    const stale = await runWith(
      [braise, frozen],
      Effect.gen(function* () {
        const pantry = yield* Pantry
        return yield* pantry.staleLeftovers(makeDateISO("2026-07-16"), 3)
      })
    )
    expect(stale.map((s) => s.id)).toEqual(["s-braise"])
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
