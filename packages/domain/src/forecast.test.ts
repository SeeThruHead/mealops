import { describe, expect, it } from "vitest"
import type { Ingredient, PlannedMeal, Quantity, Recipe, IngredientStock } from "./entities.ts"
import { projectDepletion } from "./rules.ts"
import {
  makeCount,
  makeVendorId,
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeKcal,
  makeMealId,
  makePortionCount,
  makeProteinGrams,
  makeRecipeId,
  makeStockItemId
} from "./primitives.ts"

const g = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })
const pcs = (n: number): Quantity => ({ _tag: "Pieces", count: makeCount(n) })

const ing = (id: string, parLevel?: Quantity): Ingredient => ({
  id: makeIngredientId(id),
  name: id,
  defaultLocation: "pantry",
  preferredVendor: makeVendorId("voila"),
  ...(parLevel ? { parLevel } : {})
})

const stock = (id: string, ingredientId: string, quantity: Quantity): IngredientStock => ({
  _tag: "IngredientStock",
  id: makeStockItemId(id),
  ingredientId: makeIngredientId(ingredientId),
  location: "pantry",
  quantity,
  eatMeDown: false
})

const recipe = (id: string, lines: ReadonlyArray<[string, Quantity]>): Recipe => ({
  id: makeRecipeId(id),
  name: id,
  servings: makePortionCount(2),
  ingredients: lines.map(([ingredientId, quantity]) => ({
    ingredientId: makeIngredientId(ingredientId),
    quantity
  })),
  steps: ["cook it"],
  macrosPerServing: { kcal: makeKcal(500), protein: makeProteinGrams(40) },
  tags: []
})

const meal = (id: string, date: string, recipeId: string, cooked = false): PlannedMeal => ({
  id: makeMealId(id),
  date: makeDateISO(date),
  slot: "dinner",
  recipeId: makeRecipeId(recipeId),
  cookKind: "cook",
  portions: makePortionCount(2),
  state: cooked ? { _tag: "Cooked", on: makeDateISO(date) } : { _tag: "Planned" }
})

const TODAY = makeDateISO("2026-07-21")

describe("projectDepletion", () => {
  it("flags a par staple already below par as low-now", () => {
    const result = projectDepletion(
      [stock("s1", "rice", g(400))],
      [],
      [],
      [ing("rice", g(1000))],
      TODAY
    )
    expect(result).toHaveLength(1)
    expect(result[0].tier).toBe("low-now")
  })

  it("flags an ingredient the week's meals will exhaust as low-during-week", () => {
    const result = projectDepletion(
      [stock("s1", "chicken", g(500))],
      [meal("m1", "2026-07-22", "r1"), meal("m2", "2026-07-24", "r1")],
      [recipe("r1", [["chicken", g(400)]])],
      [ing("chicken")],
      TODAY
    )
    expect(result).toHaveLength(1)
    expect(result[0].tier).toBe("low-during-week")
    expect(result[0].projected).toEqual(g(0))
  })

  it("flags a staple that ends the week below par as low-after-week", () => {
    const result = projectDepletion(
      [stock("s1", "rice", g(1200))],
      [meal("m1", "2026-07-22", "r1")],
      [recipe("r1", [["rice", g(600)]])],
      [ing("rice", g(1000))],
      TODAY
    )
    expect(result).toHaveLength(1)
    expect(result[0].tier).toBe("low-after-week")
    expect(result[0].projected).toEqual(g(600))
  })

  it("ignores cooked meals, past meals, and healthy stock", () => {
    const result = projectDepletion(
      [stock("s1", "chicken", g(500))],
      [
        meal("m1", "2026-07-19", "r1"), // past
        meal("m2", "2026-07-22", "r1", true) // already cooked
      ],
      [recipe("r1", [["chicken", g(400)]])],
      [ing("chicken")],
      TODAY
    )
    expect(result).toHaveLength(0)
  })

  it("sorts low-now ahead of later tiers and skips unit mismatches", () => {
    const result = projectDepletion(
      [stock("s1", "rice", g(1200)), stock("s2", "eggs", pcs(2))],
      [meal("m1", "2026-07-22", "r1")],
      [recipe("r1", [["rice", g(600)]])],
      [ing("eggs", pcs(12)), ing("rice", g(1000))],
      TODAY
    )
    expect(result.map((r) => r.tier)).toEqual(["low-now", "low-after-week"])
    expect(result[0].ingredientId).toBe("eggs")
  })
})
