import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { IngredientStock, Leftover, Quantity, Recipe, StockHolding, WeekPlan } from "@mealops/domain/entities"
import {
  makeCount,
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
import { planRepoInMemory, recipeRepoInMemory, stockRepoInMemory } from "./repos.ts"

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
    quantity: grams(1300),
    eatMeDown: false
  },
  {
    _tag: "IngredientStock",
    id: makeStockItemId("s-stock"),
    ingredientId: makeIngredientId("i-stock"),
    location: "fridge",
    quantity: grams(1500),
    eatMeDown: false
  }
]

const plan: WeekPlan = {
  id: makePlanId("p-1"),
  weekStart: makeWeekStart("2026-07-19"),
  status: "active",
  theme: "test",
  meals: [
    {
      id: makeMealId("m-braise"),
      date: makeDateISO("2026-07-21"),
      slot: "dinner",
      recipeId: braiseRecipe.id,
      cookKind: "cook",
      portions: makePortionCount(4),
      state: { _tag: "Planned" }
    }
  ],
  tasks: [
    {
      id: makeTaskId("t-butcher"),
      date: makeDateISO("2026-07-19"),
      title: "Butcher chicken",
      state: { _tag: "Open" }
    },
    {
      id: makeTaskId("t-stock"),
      date: makeDateISO("2026-07-19"),
      title: "Carcass → stock",
      dependsOn: makeTaskId("t-butcher"),
      state: { _tag: "Open" }
    }
  ],
  orders: []
}

const testLayer = Layer.mergeAll(kitchenLive, pantryLive).pipe(
  Layer.provide(
    Layer.mergeAll(stockRepoInMemory(stock), planRepoInMemory([plan]), recipeRepoInMemory([braiseRecipe]))
  )
)

const run = <A, E>(program: Effect.Effect<A, E, Kitchen | Pantry>): Promise<A> =>
  Effect.runPromise(program.pipe(Effect.provide(testLayer)) as Effect.Effect<A, never>)

describe("Kitchen", () => {
  it("cooking the braise consumes stock and banks 3 leftover portions", async () => {
    const result = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        const pantry = yield* Pantry
        const report = yield* kitchen.cookMeal(plan.id, makeMealId("m-braise"), makeDateISO("2026-07-21"))
        const fridge = yield* pantry.inLocation("fridge")
        return { report, fridge }
      })
    )
    expect(report(result).shortfalls).toHaveLength(0)
    expect(report(result).plan.meals[0].state).toEqual({ _tag: "Cooked", on: "2026-07-21" })
    expect(report(result).leftovers?.portions).toBe(3)
    expect(report(result).leftovers?.recipeId).toBe(braiseRecipe.id)
    const raw = result.fridge.filter((h): h is IngredientStock => h._tag === "IngredientStock")
    const chuck = raw.find((s) => s.ingredientId === "i-chuck")
    expect(chuck?.quantity).toEqual(grams(100)) // 1300 - 1200
    expect(
      result.fridge.some((h) => h._tag === "Leftover" && h.recipeId === braiseRecipe.id)
    ).toBe(true)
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

  it("tasksFor splits ready and blocked by the whole chain", async () => {
    const { ready, blocked } = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        return yield* kitchen.tasksFor(plan.id, makeDateISO("2026-07-19"))
      })
    )
    expect(ready.map((t) => t.title)).toEqual(["Butcher chicken"])
    expect(blocked.map((t) => t.title)).toEqual(["Carcass → stock"])
  })

  it("reheat meals draw from the oldest matching leftover bank and mint none", async () => {
    const reheatRecipe: Recipe = {
      id: makeRecipeId("r-braise-plate"),
      name: "Braise — leftover plate",
      servings: makePortionCount(1),
      reheatOf: makeRecipeId("r-braise"),
      ingredients: [
        { ingredientId: makeIngredientId("i-stock"), quantity: grams(10) }
      ],
      steps: ["Reheat gently."],
      tags: ["reheat"]
    }
    const banks: ReadonlyArray<StockHolding> = [
      {
        _tag: "Leftover",
        id: makeStockItemId("l-new"),
        recipeId: makeRecipeId("r-braise"),
        portions: makePortionCount(2),
        cookedOn: makeDateISO("2026-07-21"),
        location: "fridge"
      },
      {
        _tag: "Leftover",
        id: makeStockItemId("l-old"),
        recipeId: makeRecipeId("r-braise"),
        portions: makePortionCount(1),
        cookedOn: makeDateISO("2026-07-19"),
        location: "fridge"
      }
    ]
    const reheatPlan: WeekPlan = {
      ...plan,
      id: makePlanId("p-2"),
      meals: [
        {
          id: makeMealId("m-reheat"),
          date: makeDateISO("2026-07-22"),
          slot: "lunch",
          recipeId: reheatRecipe.id,
          cookKind: "reheat",
          portions: makePortionCount(2),
          state: { _tag: "Planned" }
        }
      ]
    }
    const layer = Layer.mergeAll(kitchenLive, pantryLive).pipe(
      Layer.provide(
        Layer.mergeAll(
          stockRepoInMemory([...stock, ...banks]),
          planRepoInMemory([reheatPlan]),
          recipeRepoInMemory([braiseRecipe, reheatRecipe])
        )
      )
    )
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        const pantry = yield* Pantry
        const rep = yield* kitchen.cookMeal(reheatPlan.id, makeMealId("m-reheat"), makeDateISO("2026-07-22"))
        const remaining = (yield* pantry.wholePantry()).filter(
          (h): h is Leftover => h._tag === "Leftover"
        )
        return { rep, remaining }
      }).pipe(Effect.provide(layer)) as unknown as Effect.Effect<{
        rep: { takenFromBank: number; leftovers: Leftover | null }
        remaining: ReadonlyArray<Leftover>
      }>
    )
    expect(result.rep.takenFromBank).toBe(2)
    expect(result.rep.leftovers).toBeNull()
    expect(result.remaining).toHaveLength(1)
    expect(result.remaining[0]!.id).toBe("l-new")
    expect(result.remaining[0]!.portions).toBe(1)
  })

  it("cook meals report zero taken from bank", async () => {
    const result = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        return yield* kitchen.cookMeal(plan.id, makeMealId("m-braise"), makeDateISO("2026-07-21"))
      })
    )
    expect((result as { takenFromBank: number }).takenFromBank).toBe(0)
  })

  it("completing the upstream task unblocks the chain", async () => {
    const { ready } = await run(
      Effect.gen(function* () {
        const kitchen = yield* Kitchen
        yield* kitchen.completeTask(plan.id, makeTaskId("t-butcher"))
        return yield* kitchen.tasksFor(plan.id, makeDateISO("2026-07-19"))
      })
    )
    expect(ready.map((t) => t.title)).toEqual(["Carcass → stock"])
  })
})

const report = (r: { report: unknown }) => r.report as {
  shortfalls: ReadonlyArray<unknown>
  plan: WeekPlan
  leftovers: Leftover | null
}
