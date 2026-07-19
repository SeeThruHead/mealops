import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { Household, Ingredient, Quantity, Recipe, StockHolding, Vendor, WeekPlan } from "@mealops/domain/entities"
import {
  makeDateISO,
  makeDateTimeMinute,
  makeEmail,
  makeGrams,
  makeHouseholdId,
  makeIngredientId,
  makeKcal,
  makeLeadTimeDays,
  makeMealId,
  makeNoteId,
  makePlanId,
  makePortionCount,
  makeProteinGrams,
  makeRecipeId,
  makeStockItemId,
  makeUserId,
  makeVendorId,
  makeWeekStart
} from "@mealops/domain/primitives"
import {
  HouseholdRepo,
  VendorRepo,
  vendorRepoInMemory,
  IngredientRepo,
  JournalRepo,
  PlanRepo,
  RecipeRepo,
  StockRepo,
  householdRepoInMemory,
  ingredientRepoInMemory,
  journalRepoInMemory,
  planRepoInMemory,
  recipeRepoInMemory,
  stockRepoInMemory
} from "@mealops/services/repos"
import { GuidanceRepo, defaultGuidance, guidanceRepoInMemory } from "@mealops/services/guidance"
import { AppearanceRepo, appearanceRepoInMemory, defaultAppearance } from "@mealops/services/appearance"
import { sqliteClient, sqliteRepos } from "./index.ts"

const grams = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })

const stockItem: StockHolding = {
  _tag: "IngredientStock",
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
      state: { _tag: "Planned" }
    }
  ],
  tasks: [],
  orders: []
}

const ingredient: Ingredient = {
  id: makeIngredientId("i-rice"),
  name: "Jasmine rice",
  defaultLocation: "pantry",
  category: "grain",
  preferredVendor: makeVendorId("voila"),
  parLevel: grams(3000)
}

const household: Household = {
  id: makeHouseholdId("h-1"),
  members: [{ id: makeUserId("u-1"), name: "Shane", email: makeEmail("shane@example.com") }]
}

const vendor: Vendor = {
  id: makeVendorId("v-voila"),
  name: "Voilà",
  method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2) }
}

type Repos = StockRepo | RecipeRepo | PlanRepo | JournalRepo | IngredientRepo | HouseholdRepo | GuidanceRepo | AppearanceRepo | VendorRepo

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

    it("replaceAll swaps the whole pantry; duplicate ids are last-write-wins", async () => {
      const other: StockHolding = { ...stockItem, id: makeStockItemId("s-2") }
      const dupe: StockHolding = { ...stockItem, id: makeStockItemId("s-2"), eatMeDown: true }
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* StockRepo
          yield* repo.upsert(stockItem)
          yield* repo.replaceAll([other, dupe])
          return yield* repo.all()
        })
      )
      expect(result).toHaveLength(1)
      expect(result[0]!.id).toBe("s-2")
      expect((result[0] as { eatMeDown: boolean }).eatMeDown).toBe(true)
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

    it("ingredients round-trip with optional fields and typed misses", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* IngredientRepo
          yield* repo.upsert(ingredient)
          const loaded = yield* repo.get(ingredient.id)
          const all = yield* repo.all()
          const miss = yield* repo.get(makeIngredientId("i-missing")).pipe(Effect.flip)
          return { loaded, all, miss }
        })
      )
      expect(result.loaded).toEqual(ingredient)
      expect(result.all).toHaveLength(1)
      expect(result.miss._tag).toBe("IngredientNotFound")
    })

    it("household is a single row: empty fails typed, save then get round-trips", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* HouseholdRepo
          const empty = yield* repo.get().pipe(Effect.flip)
          yield* repo.save(household)
          const loaded = yield* repo.get()
          const updated = yield* repo.get()
          return { empty, loaded, updated }
        })
      )
      expect(result.empty._tag).toBe("NoHousehold")
      expect(result.loaded).toEqual(household)
    })

    it("vendors round-trip with their acquisition method, and removal misses typed", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* VendorRepo
          yield* repo.upsert(vendor)
          const loaded = yield* repo.get(vendor.id)
          yield* repo.upsert({ ...vendor, method: { _tag: "WalkUp" } })
          const switched = yield* repo.get(vendor.id)
          yield* repo.remove(vendor.id)
          const miss = yield* repo.get(vendor.id).pipe(Effect.flip)
          return { loaded, switched, miss }
        })
      )
      expect(result.loaded).toEqual(vendor)
      expect(result.switched.method._tag).toBe("WalkUp")
      expect(result.miss._tag).toBe("VendorNotFound")
    })

    it("guidance always reads: defaults before any save, then persists updates", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* GuidanceRepo
          const fresh = yield* repo.get()
          yield* repo.save({ calorieTarget: makeKcal(1800), proteinTarget: makeProteinGrams(140), guidance: "heart health first" })
          const saved = yield* repo.get()
          return { fresh, saved }
        })
      )
      expect(result.fresh).toEqual(defaultGuidance)
      expect(result.saved.calorieTarget).toBe(1800)
      expect(result.saved.guidance).toBe("heart health first")
    })

    it("appearance always reads: flagship default, then the saved palette", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* AppearanceRepo
          const fresh = yield* repo.get()
          yield* repo.save({ palette: "oxblood", colorScheme: "dark" })
          const saved = yield* repo.get()
          return { fresh, saved }
        })
      )
      expect(result.fresh).toEqual(defaultAppearance)
      expect(result.saved.palette).toBe("oxblood")
      expect(result.saved.colorScheme).toBe("dark")
    })

    it("journal orders newest first", async () => {
      const timeline = await run(
        Effect.gen(function* () {
          const journal = yield* JournalRepo
          yield* journal.append({
            id: makeNoteId("n-1"),
            at: makeDateTimeMinute("2026-07-15 08:00"),
            author: "user",
            text: "older",
            tags: []
          })
          yield* journal.append({
            id: makeNoteId("n-2"),
            at: makeDateTimeMinute("2026-07-16 08:00"),
            author: "agent",
            text: "newer",
            tags: []
          })
          return yield* journal.newestFirst()
        })
      )
      expect(timeline.map((n) => n.text)).toEqual(["newer", "older"])
    })

    it("journal same-minute notes tie-break by id; duplicate id overwrites", async () => {
      const at = makeDateTimeMinute("2026-07-16 09:00")
      const timeline = await run(
        Effect.gen(function* () {
          const journal = yield* JournalRepo
          yield* journal.append({ id: makeNoteId("n-a"), at, author: "user", text: "first", tags: [] })
          yield* journal.append({ id: makeNoteId("n-b"), at, author: "user", text: "second", tags: [] })
          yield* journal.append({ id: makeNoteId("n-b"), at, author: "user", text: "second-edited", tags: [] })
          return yield* journal.newestFirst()
        })
      )
      expect(timeline.map((n) => n.text)).toEqual(["second-edited", "first"])
    })
  })
}

contract("in-memory", () =>
  Layer.mergeAll(
    stockRepoInMemory(),
    recipeRepoInMemory(),
    planRepoInMemory(),
    journalRepoInMemory(),
    ingredientRepoInMemory(),
    householdRepoInMemory(),
    guidanceRepoInMemory(),
    appearanceRepoInMemory(),
    vendorRepoInMemory()
  )
)

contract("sqlite (:memory:)", () =>
  sqliteRepos.pipe(Layer.provide(sqliteClient(":memory:"))) as Layer.Layer<Repos>
)
