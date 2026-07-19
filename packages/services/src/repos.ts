import { Context, Data, Effect, Layer } from "effect"
import type { StockHolding } from "@mealops/domain/entities"
import type { StockItemId } from "@mealops/domain/primitives"

/**
 * Repository interfaces are derived from what services need — nothing more.
 * In-memory implementations live here for service tests; SQLite
 * implementations arrive in packages/persistence and must pass the same
 * contract tests.
 */

export class StockNotFound extends Data.TaggedError("StockNotFound")<{
  readonly id: StockItemId
}> {}

export interface StockRepoApi {
  readonly all: () => Effect.Effect<ReadonlyArray<StockHolding>>
  readonly get: (id: StockItemId) => Effect.Effect<StockHolding, StockNotFound>
  readonly upsert: (item: StockHolding) => Effect.Effect<StockHolding>
  readonly remove: (id: StockItemId) => Effect.Effect<void, StockNotFound>
  readonly replaceAll: (items: ReadonlyArray<StockHolding>) => Effect.Effect<void>
}

export class StockRepo extends Context.Service<StockRepo, StockRepoApi>()("mealops/StockRepo") {}

/** In-memory StockRepo for tests and prototyping. */
export const stockRepoInMemory = (
  initial: ReadonlyArray<StockHolding> = []
): Layer.Layer<StockRepo> =>
  Layer.effect(StockRepo)(
    Effect.sync(() => {
      const items = new Map<StockItemId, StockHolding>(initial.map((i) => [i.id, i]))
      return {
        all: () => Effect.sync(() => [...items.values()]),
        get: (id) =>
          Effect.suspend(() => {
            const item = items.get(id)
            return item ? Effect.succeed(item) : Effect.fail(new StockNotFound({ id }))
          }),
        upsert: (item) =>
          Effect.sync(() => {
            items.set(item.id, item)
            return item
          }),
        remove: (id) =>
          Effect.suspend(() => {
            if (!items.has(id)) return Effect.fail(new StockNotFound({ id }))
            items.delete(id)
            return Effect.void
          }),
        replaceAll: (next) =>
          Effect.sync(() => {
            items.clear()
            for (const item of next) items.set(item.id, item)
          })
      } satisfies StockRepoApi
    })
  )

// ---------- recipes ----------

import type { Recipe, WeekPlan } from "@mealops/domain/entities"
import type { PlanId, RecipeId } from "@mealops/domain/primitives"

export class RecipeNotFound extends Data.TaggedError("RecipeNotFound")<{
  readonly id: RecipeId
}> {}

export interface RecipeRepoApi {
  readonly all: () => Effect.Effect<ReadonlyArray<Recipe>>
  readonly get: (id: RecipeId) => Effect.Effect<Recipe, RecipeNotFound>
  readonly upsert: (recipe: Recipe) => Effect.Effect<Recipe>
}

export class RecipeRepo extends Context.Service<RecipeRepo, RecipeRepoApi>()("mealops/RecipeRepo") {}

export const recipeRepoInMemory = (
  initial: ReadonlyArray<Recipe> = []
): Layer.Layer<RecipeRepo> =>
  Layer.effect(RecipeRepo)(
    Effect.sync(() => {
      const recipes = new Map<RecipeId, Recipe>(initial.map((r) => [r.id, r]))
      return {
        all: () => Effect.sync(() => [...recipes.values()]),
        get: (id) =>
          Effect.suspend(() => {
            const r = recipes.get(id)
            return r ? Effect.succeed(r) : Effect.fail(new RecipeNotFound({ id }))
          }),
        upsert: (recipe) =>
          Effect.sync(() => {
            recipes.set(recipe.id, recipe)
            return recipe
          })
      } satisfies RecipeRepoApi
    })
  )

// ---------- week plans ----------

export class PlanNotFound extends Data.TaggedError("PlanNotFound")<{
  readonly id: PlanId
}> {}

export interface PlanRepoApi {
  readonly all: () => Effect.Effect<ReadonlyArray<WeekPlan>>
  readonly get: (id: PlanId) => Effect.Effect<WeekPlan, PlanNotFound>
  readonly upsert: (plan: WeekPlan) => Effect.Effect<WeekPlan>
}

export class PlanRepo extends Context.Service<PlanRepo, PlanRepoApi>()("mealops/PlanRepo") {}

export const planRepoInMemory = (
  initial: ReadonlyArray<WeekPlan> = []
): Layer.Layer<PlanRepo> =>
  Layer.effect(PlanRepo)(
    Effect.sync(() => {
      const plans = new Map<PlanId, WeekPlan>(initial.map((p) => [p.id, p]))
      return {
        all: () => Effect.sync(() => [...plans.values()]),
        get: (id) =>
          Effect.suspend(() => {
            const p = plans.get(id)
            return p ? Effect.succeed(p) : Effect.fail(new PlanNotFound({ id }))
          }),
        upsert: (plan) =>
          Effect.sync(() => {
            plans.set(plan.id, plan)
            return plan
          })
      } satisfies PlanRepoApi
    })
  )

// ---------- ingredient catalog ----------

import type { Ingredient } from "@mealops/domain/entities"
import type { IngredientId } from "@mealops/domain/primitives"

export class IngredientNotFound extends Data.TaggedError("IngredientNotFound")<{
  readonly id: IngredientId
}> {}

export interface IngredientRepoApi {
  readonly all: () => Effect.Effect<ReadonlyArray<Ingredient>>
  readonly get: (id: IngredientId) => Effect.Effect<Ingredient, IngredientNotFound>
  readonly upsert: (ingredient: Ingredient) => Effect.Effect<Ingredient>
}

export class IngredientRepo extends Context.Service<IngredientRepo, IngredientRepoApi>()(
  "mealops/IngredientRepo"
) {}

export const ingredientRepoInMemory = (
  initial: ReadonlyArray<Ingredient> = []
): Layer.Layer<IngredientRepo> =>
  Layer.effect(IngredientRepo)(
    Effect.sync(() => {
      const items = new Map<IngredientId, Ingredient>(initial.map((i) => [i.id, i]))
      return {
        all: () => Effect.sync(() => [...items.values()]),
        get: (id) =>
          Effect.suspend(() => {
            const i = items.get(id)
            return i ? Effect.succeed(i) : Effect.fail(new IngredientNotFound({ id }))
          }),
        upsert: (ingredient) =>
          Effect.sync(() => {
            items.set(ingredient.id, ingredient)
            return ingredient
          })
      } satisfies IngredientRepoApi
    })
  )

// ---------- vendors ----------

import type { Vendor } from "@mealops/domain/entities"
import type { VendorId } from "@mealops/domain/primitives"

export class VendorNotFound extends Data.TaggedError("VendorNotFound")<{
  readonly id: VendorId
}> {}

export interface VendorRepoApi {
  readonly all: () => Effect.Effect<ReadonlyArray<Vendor>>
  readonly get: (id: VendorId) => Effect.Effect<Vendor, VendorNotFound>
  readonly upsert: (vendor: Vendor) => Effect.Effect<Vendor>
  readonly remove: (id: VendorId) => Effect.Effect<void>
}

export class VendorRepo extends Context.Service<VendorRepo, VendorRepoApi>()(
  "mealops/VendorRepo"
) {}

export const vendorRepoInMemory = (
  initial: ReadonlyArray<Vendor> = []
): Layer.Layer<VendorRepo> =>
  Layer.effect(VendorRepo)(
    Effect.sync(() => {
      const items = new Map<VendorId, Vendor>(initial.map((v) => [v.id, v]))
      return {
        all: () => Effect.sync(() => [...items.values()]),
        get: (id) =>
          Effect.suspend(() => {
            const v = items.get(id)
            return v ? Effect.succeed(v) : Effect.fail(new VendorNotFound({ id }))
          }),
        upsert: (vendor) =>
          Effect.sync(() => {
            items.set(vendor.id, vendor)
            return vendor
          }),
        remove: (id) =>
          Effect.sync(() => {
            items.delete(id)
          })
      } satisfies VendorRepoApi
    })
  )

// ---------- journal ----------

import type { Household, JournalNote } from "@mealops/domain/entities"

export interface JournalRepoApi {
  readonly append: (note: JournalNote) => Effect.Effect<JournalNote>
  readonly newestFirst: () => Effect.Effect<ReadonlyArray<JournalNote>>
}

export class JournalRepo extends Context.Service<JournalRepo, JournalRepoApi>()(
  "mealops/JournalRepo"
) {}

export const journalRepoInMemory = (
  initial: ReadonlyArray<JournalNote> = []
): Layer.Layer<JournalRepo> =>
  Layer.effect(JournalRepo)(
    Effect.sync(() => {
      const notes = new Map<string, JournalNote>(initial.map((n) => [n.id as string, n]))
      return {
        append: (note) =>
          Effect.sync(() => {
            notes.set(note.id as string, note)
            return note
          }),
        newestFirst: () =>
          Effect.sync(() =>
            [...notes.values()].sort((a, b) =>
              a.at === b.at ? (a.id < b.id ? 1 : -1) : a.at < b.at ? 1 : -1
            )
          )
      } satisfies JournalRepoApi
    })
  )

// ---------- household (single row) ----------

export class NoHousehold extends Data.TaggedError("NoHousehold") {}

export interface HouseholdRepoApi {
  readonly get: () => Effect.Effect<Household, NoHousehold>
  readonly save: (household: Household) => Effect.Effect<Household>
}

export class HouseholdRepo extends Context.Service<HouseholdRepo, HouseholdRepoApi>()(
  "mealops/HouseholdRepo"
) {}

export const householdRepoInMemory = (initial?: Household): Layer.Layer<HouseholdRepo> =>
  Layer.effect(HouseholdRepo)(
    Effect.sync(() => {
      let household: Household | undefined = initial
      return {
        get: () =>
          Effect.suspend(() =>
            household ? Effect.succeed(household) : Effect.fail(new NoHousehold())
          ),
        save: (h) =>
          Effect.sync(() => {
            household = h
            return h
          })
      } satisfies HouseholdRepoApi
    })
  )
