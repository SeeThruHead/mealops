import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { Quantity, Recipe, StockItem, WeekPlan } from "@mealops/domain/entities"
import {
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeMealId,
  makeNoteId,
  makePlanId,
  makePortionCount,
  makeRecipeId,
  makeStockItemId,
  makeWeekStart
} from "@mealops/domain/primitives"
import {
  JournalRepo,
  PlanRepo,
  RecipeRepo,
  StockRepo,
  journalRepoInMemory,
  planRepoInMemory,
  recipeRepoInMemory,
  stockRepoInMemory
} from "@mealops/services/repos"
import { sqliteClient, sqliteRepos } from "./index.ts"

const grams = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })

const stockItem: StockItem = {
  id: makeStockItemId("s-1"),
  ingredientId: makeIngredientId("i-rice"),
  location: "pantry",
  quantity: grams(1000),
  eatMeDown: false
}

const recipe: Recipe = {
  id: makeRecipeId("r-1"),
  name: "Pad krapow",
  servings: makePortionCount(2),
  ingredients: [{ ingredientId: makeIngredientId("i-rice"), quantity: grams(150) }],
  steps: ["Cook."],
  tags: ["wok"]
}

const plan: WeekPlan = {
  id: makePlanId("p-1"),
  weekStart: makeWeekStart("2026-07-19"),
  status: "draft",
  theme: "contract test",
  meals: [
    {
      id: makeMealId("m-1"),
      date: makeDateISO("2026-07-20"),
      slot: "dinner",
      recipeId: recipe.id,
      cookKind: "cook",
      portions: makePortionCount(2),
      cooked: false
    }
  ],
  tasks: [],
  orders: []
}

type Repos = StockRepo | RecipeRepo | PlanRepo | JournalRepo

/** The SAME behavioral contract, run against every persistence backend. */
const contract = (name: string, layer: () => Layer.Layer<Repos>) => {
  const run = <A, E>(program: Effect.Effect<A, E, Repos>): Promise<A> =>
    Effect.runPromise(program.pipe(Effect.provide(layer())) as Effect.Effect<A, never>)

  describe(`repo contract: ${name}`, () => {
    it("stock round-trips through upsert/get/remove with typed misses", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* StockRepo
          yield* repo.upsert(stockItem)
          const loaded = yield* repo.get(stockItem.id)
          yield* repo.remove(stockItem.id)
          const miss = yield* repo.get(stockItem.id).pipe(Effect.flip)
          return { loaded, miss }
        })
      )
      expect(result.loaded).toEqual(stockItem)
      expect(result.miss._tag).toBe("StockNotFound")
    })

    it("recipes and plans round-trip as full aggregates", async () => {
      const result = await run(
        Effect.gen(function* () {
          const recipes = yield* RecipeRepo
          const plans = yield* PlanRepo
          yield* recipes.upsert(recipe)
          yield* plans.upsert(plan)
          yield* plans.upsert({ ...plan, status: "active" })
          return {
            recipe: yield* recipes.get(recipe.id),
            plan: yield* plans.get(plan.id),
            all: yield* plans.all()
          }
        })
      )
      expect(result.recipe).toEqual(recipe)
      expect(result.plan.status).toBe("active")
      expect(result.plan.meals).toEqual(plan.meals)
      expect(result.all).toHaveLength(1)
    })

    it("journal orders newest first", async () => {
      const timeline = await run(
        Effect.gen(function* () {
          const journal = yield* JournalRepo
          yield* journal.append({
            id: makeNoteId("n-1"),
            at: "2026-07-15 08:00",
            author: "user",
            text: "older",
            tags: []
          })
          yield* journal.append({
            id: makeNoteId("n-2"),
            at: "2026-07-16 08:00",
            author: "agent",
            text: "newer",
            tags: []
          })
          return yield* journal.newestFirst()
        })
      )
      expect(timeline.map((n) => n.text)).toEqual(["newer", "older"])
    })
  })
}

contract("in-memory", () =>
  Layer.mergeAll(
    stockRepoInMemory(),
    recipeRepoInMemory(),
    planRepoInMemory(),
    journalRepoInMemory()
  )
)

contract("sqlite (:memory:)", () =>
  sqliteRepos.pipe(Layer.provide(sqliteClient(":memory:"))) as Layer.Layer<Repos>
)
