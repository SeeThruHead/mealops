import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { Recipe } from "@mealops/domain/entities"
import {
  makeDateTimeMinute,
  makeGrams,
  makeIngredientId,
  makeNoteId,
  makePortionCount,
  makeRecipeId
} from "@mealops/domain/primitives"
import { Journal, journalLive, RecipeCatalog, recipeCatalogLive, Vendors, vendorsLive } from "./catalog.ts"
import {
  ingredientRepoInMemory,
  journalRepoInMemory,
  recipeRepoInMemory,
  vendorRepoInMemory
} from "./repos.ts"
import { makeLeadTimeDays, makeVendorId } from "@mealops/domain/primitives"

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
      vendorRepoInMemory([
        { id: makeVendorId("voila"), name: "Voilà", method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2) } },
        { id: makeVendorId("butcher"), name: "Butcher", method: { _tag: "WalkUp" } }
      ])
    )
  )
)

const run = <A, E>(program: Effect.Effect<A, E, RecipeCatalog | Journal | Vendors>): Promise<A> =>
  Effect.runPromise(program.pipe(Effect.provide(layer)) as Effect.Effect<A, never>)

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
})

describe("Journal", () => {
  it("logs and returns newest first", async () => {
    const timeline = await run(
      Effect.gen(function* () {
        const journal = yield* Journal
        yield* journal.log({
          id: makeNoteId("n-1"),
          at: makeDateTimeMinute("2026-07-15 08:00"),
          author: "user",
          text: "BP 138/88",
          tags: ["labs"]
        })
        yield* journal.log({
          id: makeNoteId("n-2"),
          at: makeDateTimeMinute("2026-07-16 09:00"),
          author: "agent",
          text: "Swapped Thursday for reheat night.",
          tags: ["plan-adjustment"]
        })
        return yield* journal.timeline()
      })
    )
    expect(timeline.map((n) => n.id)).toEqual(["n-2", "n-1"])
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
    expect(result.blocked._tag).toBe("VendorInUse")
    expect((result.blocked as { ingredientIds: ReadonlyArray<string> }).ingredientIds).toEqual(["i-rice"])
    expect(result.remaining.map((v) => v.id)).toEqual(["voila"])
  })
})
