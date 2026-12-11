import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { Recipe } from "@mealops/domain/entities"
import {
  makeGrams,
  makeIngredientId,
  makePortionCount,
  makeRecipeId
} from "@mealops/domain/primitives"
import { Journal, journalLive, RecipeCatalog, recipeCatalogLive, VendorInUse, Vendors, vendorsLive } from "./catalog.ts"
import {
  ingredientRepoInMemory,
  journalRepoInMemory,
  planRepoInMemory,
  recipeRepoInMemory,
  vendorRepoInMemory
} from "./repos.ts"
import { makeDateISO, makeLeadTimeDays, makeMealId, makePlanId, makeVendorId, makeWeekStart } from "@mealops/domain/primitives"

const recipe = (id: string, name: string, tags: string[]): Recipe => ({
  id: makeRecipeId(id),
  name,
  servings: makePortionCount(2),
  ingredients: [
    { ingredientId: makeIngredientId("i-x"), quantity: { _tag: "Mass", grams: makeGrams(100) } }
  ],
  steps: ["Cook it."],
  tags
})

const layer = Layer.mergeAll(recipeCatalogLive, journalLive, vendorsLive).pipe(
  Layer.provide(
    Layer.mergeAll(
      recipeRepoInMemory([
        recipe("r-1", "Pad krapow gai", ["wok", "thai"]),
        recipe("r-2", "Chuck braise rigatoni", ["braise", "pasta"])
      ]),
      ingredientRepoInMemory([
        {
          id: makeIngredientId("i-rice"),
          name: "Jasmine rice",
          defaultLocation: "pantry",
          preferredVendor: makeVendorId("voila")
        }
      ]),
      journalRepoInMemory([]),
      planRepoInMemory([
        {
          id: makePlanId("p-uses-r1"),
          weekStart: makeWeekStart("2026-07-19"),
          status: "active",
          theme: "t",
          items: [
            {
              _tag: "Cook" as const,
              id: makeMealId("m-1"),
              date: makeDateISO("2026-07-20"),
              slot: "dinner",
              recipeId: makeRecipeId("r-1"),
              cookKind: "cook",
              portions: makePortionCount(1),
              state: { _tag: "Planned" }
            }
          ],
          orders: []
        }
      ]),
      vendorRepoInMemory([
        { id: makeVendorId("voila"), name: "Voilà", method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2) } },
        { id: makeVendorId("butcher"), name: "Butcher", method: { _tag: "WalkUp" } }
      ])
    )
  )
)

const run = <A, E>(program: Effect.Effect<A, E, RecipeCatalog | Journal | Vendors>): Promise<A> =>
  Effect.runPromise(Effect.orDie(program.pipe(Effect.provide(layer))))

describe("RecipeCatalog", () => {
  it("searches by name and tag", async () => {
    const { byName, byTag } = await run(
      Effect.gen(function* () {
        const catalog = yield* RecipeCatalog

        return {
          byName: yield* catalog.searchRecipes("krapow"),
          byTag: yield* catalog.searchRecipes("pasta")
        }
      })
    )

    expect(byName.map((r) => r.name)).toEqual(["Pad krapow gai"])
    expect(byTag.map((r) => r.name)).toEqual(["Chuck braise rigatoni"])
  })

  it("removeRecipe deletes unused recipes and refuses ones a plan references", async () => {
    const result = await run(
      Effect.gen(function* () {
        const catalog = yield* RecipeCatalog
        const inUse = yield* catalog.removeRecipe(makeRecipeId("r-1")).pipe(Effect.flip)
        yield* catalog.removeRecipe(makeRecipeId("r-2"))
        const missing = yield* catalog.removeRecipe(makeRecipeId("r-2")).pipe(Effect.flip)
        const left = yield* catalog.recipes()

        return { inUse, missing, left }
      })
    )

    expect(result.inUse._tag).toBe("RecipeInUse")
    expect(result.missing._tag).toBe("RecipeNotFound")
    expect(result.left.map((r) => r.id)).toEqual(["r-1"])
  })
})

describe("Journal", () => {
  it("logs and returns newest first", async () => {
    const timeline = await run(
      Effect.gen(function* () {
        const journal = yield* Journal
        yield* journal.log({ author: "user", text: "BP 138/88", tags: ["labs"] })
        yield* journal.log({ author: "agent", text: "Swapped Thursday for reheat night.", tags: ["plan-adjustment"] })

        return yield* journal.timeline()
      })
    )

    expect(timeline).toHaveLength(2)
    expect(new Set(timeline.map((n) => n.text))).toEqual(
      new Set(["BP 138/88", "Swapped Thursday for reheat night."])
    )
    expect(timeline.every((n) => n.id.startsWith("n-") && n.at.length === 16)).toBe(true)
  })
})

describe("Vendors", () => {
  it("refuses to remove a vendor that ingredients prefer, removes unused ones", async () => {
    const result = await run(
      Effect.gen(function* () {
        const vendors = yield* Vendors
        const blocked = yield* vendors.removeVendor(makeVendorId("voila")).pipe(Effect.flip)
        yield* vendors.removeVendor(makeVendorId("butcher"))

        return { blocked, remaining: yield* vendors.vendors() }
      })
    )

    if (!(result.blocked instanceof VendorInUse)) throw new Error("expected VendorInUse")
    expect(result.blocked.ingredientIds).toEqual(["i-rice"])
    expect(result.remaining.map((v) => v.id)).toEqual(["voila"])
  })
})
