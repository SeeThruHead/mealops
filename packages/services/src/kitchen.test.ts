import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { Quantity, Recipe, StockHolding, WeekPlan } from "@mealops/domain/entities"
import { cooksOf, prepsOf } from "@mealops/domain/entities"
import {
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeMealId,
  makePlanId,
  makePortionCount,
  makeRecipeId,
  makeStockItemId,
  makeTaskId,
  makeWeekStart
} from "@mealops/domain/primitives"
import { Kitchen, kitchenLive } from "./kitchen.ts"
import { Pantry, pantryLive } from "./pantry.ts"
import { ingredientRepoInMemory, planRepoInMemory, recipeRepoInMemory, stockRepoInMemory } from "./repos.ts"

const grams = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })

const braiseRecipe: Recipe = {
  id: makeRecipeId("r-braise"),
  name: "Dutch-oven chuck braise",
  servings: makePortionCount(4),
  ingredients: [
    { ingredientId: makeIngredientId("i-chuck"), quantity: grams(1200) },
    { ingredientId: makeIngredientId("i-stock"), quantity: grams(500) }
  ],
  steps: ["Sear hard.", "Low oven 3h."],
  tags: ["braise"]
}

const stock: ReadonlyArray<StockHolding> = [
  {
    _tag: "IngredientStock",
    id: makeStockItemId("s-chuck"),
    ingredientId: makeIngredientId("i-chuck"),
    location: "fridge",
    quantity: grams(1300)
  },
  {
    _tag: "IngredientStock",
    id: makeStockItemId("s-stock"),
    ingredientId: makeIngredientId("i-stock"),
    location: "fridge",
    quantity: grams(1500)
  }
]

const plan: WeekPlan = {
  id: makePlanId("p-1"),
  weekStart: makeWeekStart("2026-07-19"),
  status: "active",
  theme: "test",
  items: [
    {
      _tag: "Cook" as const,
      id: makeMealId("m-braise"),
      date: makeDateISO("2026-07-21"),
      slot: "dinner",
      recipeId: braiseRecipe.id,
      cookKind: "cook",
      portions: makePortionCount(4),
      state: { _tag: "Planned" }
    },
    {
      _tag: "Prep" as const,
      id: makeTaskId("t-butcher"),
      date: makeDateISO("2026-07-19"),
      title: "Butcher chicken",
      state: { _tag: "Open" }
    },
    {
      _tag: "Prep" as const,
      id: makeTaskId("t-stock"),
      date: makeDateISO("2026-07-19"),
      title: "Carcass → stock",
      state: { _tag: "Open" }
    }
  ],
  orders: []
}

const testLayer = Layer.mergeAll(kitchenLive, pantryLive).pipe(
  Layer.provide(
    Layer.mergeAll(stockRepoInMemory(stock), planRepoInMemory([plan]), recipeRepoInMemory([braiseRecipe]), ingredientRepoInMemory([]))
  )
)

const run = <A, E>(program: Effect.Effect<A, E, Kitchen | Pantry>): Promise<A> =>
  Effect.runPromise(Effect.orDie(program.pipe(Effect.provide(testLayer))))

describe("Kitchen", () => {
  it("cooking the braise consumes stock; cooked food is never stock", async () => {
    const result = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        const pantry = yield* Pantry
        const report = yield* kitchen.cookMeal(plan.id, makeMealId("m-braise"), makeDateISO("2026-07-21"))
        const fridge = yield* pantry.inLocation("fridge")
        return { report, fridge }
      })
    )
    expect(result.report.shortfalls).toHaveLength(0)
    expect(cooksOf(result.report.plan.items).at(0)?.state).toEqual({ _tag: "Cooked", on: "2026-07-21" })
    const chuck = result.fridge.find((s) => s.ingredientId === "i-chuck")
    expect(chuck?.quantity).toEqual(grams(100))
    expect(result.fridge).toHaveLength(2)
  })

  it("cooking twice is a domain error", async () => {
    const outcome = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        yield* kitchen.cookMeal(plan.id, makeMealId("m-braise"), makeDateISO("2026-07-21"))
        return yield* kitchen
          .cookMeal(plan.id, makeMealId("m-braise"), makeDateISO("2026-07-21"))
          .pipe(Effect.flip)
      })
    )
    expect(outcome._tag).toBe("MealAlreadyCooked")
  })

  it("reheat meals mark cooked and consume nothing", async () => {
    const reheatPlan: WeekPlan = {
      ...plan,
      id: makePlanId("p-2"),
      items: [
        {
          _tag: "Cook" as const,
          id: makeMealId("m-reheat"),
          date: makeDateISO("2026-07-22"),
          slot: "lunch",
          recipeId: braiseRecipe.id,
          cookKind: "reheat",
          portions: makePortionCount(1),
          state: { _tag: "Planned" }
        }
      ]
    }
    const layer = Layer.mergeAll(kitchenLive, pantryLive).pipe(
      Layer.provide(
        Layer.mergeAll(
          stockRepoInMemory(stock),
          planRepoInMemory([reheatPlan]),
          recipeRepoInMemory([braiseRecipe]),
          ingredientRepoInMemory([])
        )
      )
    )
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        const pantry = yield* Pantry
        const rep = yield* kitchen.cookMeal(reheatPlan.id, makeMealId("m-reheat"), makeDateISO("2026-07-22"))
        return { rep, pantry: yield* pantry.wholePantry() }
      }).pipe(Effect.provide(layer), Effect.orDie)
    )
    expect(cooksOf(result.rep.plan.items).at(0)?.state).toEqual({ _tag: "Cooked", on: "2026-07-22" })
    expect(result.rep.shortfalls).toHaveLength(0)
    expect(result.pantry).toEqual(stock)
  })

  it("completing a task marks it Done", async () => {
    const updated = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        return yield* kitchen.completeTask(plan.id, makeTaskId("t-butcher"))
      })
    )
    expect(prepsOf(updated.items).find((t) => t.id === "t-butcher")?.state).toEqual({ _tag: "Done" })
  })
})
