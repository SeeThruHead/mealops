import { Context, Data, Effect, Layer } from "effect"
import type { Household, Ingredient, JournalDraft, JournalNote, Recipe } from "@mealops/domain/entities"
import { cooksOf } from "@mealops/domain/entities"
import { makeDateTimeMinute, makeNoteId } from "@mealops/domain/primitives"
import type { IngredientId, PlanId, RecipeId } from "@mealops/domain/primitives"
import {
  HouseholdRepo,
  IngredientNotFound,
  IngredientRepo,
  JournalRepo,
  NoHousehold,
  PlanRepo,
  RecipeNotFound,
  RecipeRepo
} from "./repos.ts"

export class RecipeInUse extends Data.TaggedError("RecipeInUse")<{
  readonly id: RecipeId
  readonly planIds: ReadonlyArray<PlanId>
}> {}

export interface RecipeCatalogApi {
  readonly recipes: () => Effect.Effect<ReadonlyArray<Recipe>>
  readonly recipe: (id: RecipeId) => Effect.Effect<Recipe, RecipeNotFound>
  readonly saveRecipe: (recipe: Recipe) => Effect.Effect<Recipe>
  readonly removeRecipe: (id: RecipeId) => Effect.Effect<void, RecipeNotFound | RecipeInUse>
  readonly searchRecipes: (query: string) => Effect.Effect<ReadonlyArray<Recipe>>
  readonly ingredients: () => Effect.Effect<ReadonlyArray<Ingredient>>
  readonly ingredient: (id: IngredientId) => Effect.Effect<Ingredient, IngredientNotFound>
  readonly saveIngredient: (ingredient: Ingredient) => Effect.Effect<Ingredient>
}

export class RecipeCatalog extends Context.Service<RecipeCatalog, RecipeCatalogApi>()(
  "mealops/RecipeCatalog"
) {}

export const recipeCatalogLive: Layer.Layer<RecipeCatalog, never, RecipeRepo | IngredientRepo | PlanRepo> =
  Layer.effect(RecipeCatalog)(
    Effect.gen(function* () {
      const recipes = yield* RecipeRepo
      const ingredients = yield* IngredientRepo
      const plans = yield* PlanRepo

      const api = {
        recipes: () => recipes.all(),
        recipe: (id) => recipes.get(id),
        saveRecipe: (r) => recipes.upsert(r),
        removeRecipe: (id) =>
          Effect.gen(function* () {
            yield* recipes.get(id)

            const using = (yield* plans.all())
              .filter((p) => cooksOf(p.items).some((m) => m.recipeId === id))
              .map((p) => p.id)

            if (using.length > 0) return yield* new RecipeInUse({ id, planIds: using })

            return yield* recipes.remove(id)
          }),
        searchRecipes: (query) =>
          recipes.all().pipe(
            Effect.map((all) => {
              const q = query.toLowerCase()

              return all.filter(
                (r) =>
                  r.name.toLowerCase().includes(q) ||
                  r.tags.some((t) => t.toLowerCase().includes(q))
              )
            })
          ),
        ingredients: () => ingredients.all(),
        ingredient: (id) => ingredients.get(id),
        saveIngredient: (i) => ingredients.upsert(i)
      } satisfies RecipeCatalogApi

    return {
      recipes: Effect.fn("RecipeCatalog.recipes")(api.recipes),
      recipe: Effect.fn("RecipeCatalog.recipe")(api.recipe),
      saveRecipe: Effect.fn("RecipeCatalog.saveRecipe")(api.saveRecipe),
      removeRecipe: Effect.fn("RecipeCatalog.removeRecipe")(api.removeRecipe),
      searchRecipes: Effect.fn("RecipeCatalog.searchRecipes")(api.searchRecipes),
      ingredients: Effect.fn("RecipeCatalog.ingredients")(api.ingredients),
      ingredient: Effect.fn("RecipeCatalog.ingredient")(api.ingredient),
      saveIngredient: Effect.fn("RecipeCatalog.saveIngredient")(api.saveIngredient)
    } satisfies RecipeCatalogApi
    })
  )

export interface JournalApi {
  readonly log: (draft: JournalDraft) => Effect.Effect<JournalNote>
  readonly timeline: () => Effect.Effect<ReadonlyArray<JournalNote>>
}

export class Journal extends Context.Service<Journal, JournalApi>()("mealops/Journal") {}

const pad2 = (n: number) => String(n).padStart(2, "0")

const localMinute = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`

export const journalLive: Layer.Layer<Journal, never, JournalRepo> = Layer.effect(Journal)(
  Effect.gen(function* () {
    const repo = yield* JournalRepo

    const api = {
      log: (draft) =>
        Effect.sync(() => ({
          ...draft,
          id: makeNoteId(`n-${crypto.randomUUID().slice(0, 8)}`),
          at: makeDateTimeMinute(localMinute(new Date()))
        })).pipe(Effect.flatMap((note) => repo.append(note))),
      timeline: () => repo.newestFirst()
    } satisfies JournalApi

    return {
      log: Effect.fn("Journal.log")(api.log),
      timeline: Effect.fn("Journal.timeline")(api.timeline)
    } satisfies JournalApi
  })
)

export interface HouseholdApi {
  readonly household: () => Effect.Effect<Household, NoHousehold>
  readonly saveHousehold: (household: Household) => Effect.Effect<Household>
}

export class HouseholdService extends Context.Service<HouseholdService, HouseholdApi>()(
  "mealops/HouseholdService"
) {}

export const householdLive: Layer.Layer<HouseholdService, never, HouseholdRepo> = Layer.effect(
  HouseholdService
)(
  Effect.gen(function* () {
    const repo = yield* HouseholdRepo

    const api = {
      household: () => repo.get(),
      saveHousehold: (h) => repo.save(h)
    } satisfies HouseholdApi

    return {
      household: Effect.fn("HouseholdService.household")(api.household),
      saveHousehold: Effect.fn("HouseholdService.saveHousehold")(api.saveHousehold)
    } satisfies HouseholdApi
  })
)

import { VendorRepo, type VendorRepoApi } from "./repos.ts"
import type { Vendor } from "@mealops/domain/entities"
import type { VendorId } from "@mealops/domain/primitives"
import { VendorNotFound } from "./repos.ts"

export class VendorInUse extends Data.TaggedError("VendorInUse")<{
  readonly id: VendorId
  readonly ingredientIds: ReadonlyArray<IngredientId>
}> {}

export interface VendorsApi {
  readonly vendors: () => Effect.Effect<ReadonlyArray<Vendor>>
  readonly saveVendor: (vendor: Vendor) => Effect.Effect<Vendor>
  readonly removeVendor: (id: VendorId) => Effect.Effect<void, VendorNotFound | VendorInUse>
}

export class Vendors extends Context.Service<Vendors, VendorsApi>()("mealops/Vendors") {}

export const vendorsLive: Layer.Layer<Vendors, never, VendorRepo | IngredientRepo> = Layer.effect(
  Vendors
)(
  Effect.gen(function* () {
    const repo: VendorRepoApi = yield* VendorRepo
    const ingredientRepo = yield* IngredientRepo

    const api = {
      vendors: () => repo.all(),
      saveVendor: (vendor) => repo.upsert(vendor),
      removeVendor: (id) =>
        Effect.gen(function* () {
          yield* repo.get(id)
          const users = (yield* ingredientRepo.all()).filter((i) => i.preferredVendor === id)

          if (users.length > 0) {
            return yield* new VendorInUse({ id, ingredientIds: users.map((i) => i.id) })
          }

          yield* repo.remove(id)
        })
    } satisfies VendorsApi

    return {
      vendors: Effect.fn("Vendors.vendors")(api.vendors),
      saveVendor: Effect.fn("Vendors.saveVendor")(api.saveVendor),
      removeVendor: Effect.fn("Vendors.removeVendor")(api.removeVendor)
    } satisfies VendorsApi
  })
)
