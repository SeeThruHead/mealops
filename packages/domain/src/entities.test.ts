import { describe, expect, it } from "vitest"
import { decodeRecipe, decodeStockHolding, decodeWeekPlan, prepsOf } from "./entities.ts"

const padKrapow = {
  id: "r-padkrapow",
  name: "Pad krapow gai",
  servings: 2,
  ingredients: [
    { ingredientId: "i-chicken-ground", quantity: { _tag: "Mass", grams: 400 } },
    { ingredientId: "i-jasmine-rice", quantity: { _tag: "Mass", grams: 150 }, note: "dry" },
    { ingredientId: "i-fish-sauce", quantity: { _tag: "Volume", millilitres: 15 } }
  ],
  steps: ["Cook rice.", "Wok on high, fry paste, add chicken.", "Season, fold in basil."],
  macrosPerServing: { kcal: 560, protein: 44 },
  tags: ["wok", "thai"]
}

describe("Recipe", () => {
  it("decodes a real recipe", () => {
    const r = decodeRecipe(padKrapow)
    expect(r.name).toBe("Pad krapow gai")
    expect(r.ingredients).toHaveLength(3)
  })
  it("rejects a recipe with no steps or no ingredients", () => {
    expect(() => decodeRecipe({ ...padKrapow, steps: [] })).toThrow()
    expect(() => decodeRecipe({ ...padKrapow, ingredients: [] })).toThrow()
  })
  it("rejects zero servings", () => {
    expect(() => decodeRecipe({ ...padKrapow, servings: 0 })).toThrow()
  })
})

describe("StockItem", () => {
  it("decodes freezer burn-down stock", () => {
    const s = decodeStockHolding({
      _tag: "IngredientStock",
      id: "s-1",
      ingredientId: "i-chicken-breast",
      location: "freezer",
      quantity: { _tag: "Pieces", count: 6 }
    })
    expect(s._tag === "IngredientStock" && s.location === "freezer").toBe(true)
  })
  it("rejects unknown locations and negative quantities", () => {
    expect(() =>
      decodeStockHolding({
        id: "s-2",
        ingredientId: "i-x",
        location: "garage",
        quantity: { _tag: "Pieces", count: 1 }
      })
    ).toThrow()
    expect(() =>
      decodeStockHolding({
        id: "s-3",
        ingredientId: "i-x",
        location: "fridge",
        quantity: { _tag: "Mass", grams: -5 }
      })
    ).toThrow()
  })
})

describe("WeekPlan aggregate", () => {
  const plan = {
    id: "p-1",
    weekStart: "2026-07-19",
    status: "active",
    theme: "Freezer burn-down, Thai lean",
    items: [
      {
        _tag: "Cook",
        id: "m-1",
        date: "2026-07-19",
        slot: "dinner",
        recipeId: "r-roast",
        cookKind: "cook",
        portions: 1,
        state: { _tag: "Planned" }
      },
      { _tag: "Prep", id: "t-1", date: "2026-07-19", title: "Butcher whole chicken", state: { _tag: "Open" } },
      { _tag: "Prep", id: "t-2", date: "2026-07-20", title: "Carcass → stock", state: { _tag: "Open" } }
    ],
    orders: [
      {
        id: "o-1",
        vendor: "voila",
        state: { _tag: "Proposed" },
        orderBy: "2026-07-20",
        items: [
          { ingredientId: "i-rice", quantity: { _tag: "Mass", grams: 2000 }, received: false }
        ]
      }
    ]
  }

  it("decodes a full week", () => {
    const p = decodeWeekPlan(plan)
    expect(p.weekStart).toBe("2026-07-19")
    expect(prepsOf(p.items).at(1)?.title).toBe("Carcass → stock")
  })
  it("rejects a week that starts on a Thursday", () => {
    expect(() => decodeWeekPlan({ ...plan, weekStart: "2026-07-16" })).toThrow()
  })
  it("rejects an order with no items", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, orders: [{ ...plan.orders[0], items: [] }] })
    ).toThrow()
  })
  it("rejects a cook item dated before the plan starts", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, items: [{ ...plan.items[0], date: "2026-07-18" }] })
    ).toThrow()
  })
  it("lets a slipped cook item run past the calendar week, up to the horizon", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, items: [{ ...plan.items[0], date: "2026-08-01" }] })
    ).not.toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, items: [{ ...plan.items[0], date: "2026-08-02" }] })
    ).toThrow()
  })
  it("accepts a prep item up to a week early, rejects earlier", () => {
    const early = { _tag: "Prep", id: "t-0", date: "2026-07-18", title: "Freeze pints", state: { _tag: "Open" } }
    expect(prepsOf(decodeWeekPlan({ ...plan, items: [...plan.items, early] }).items)).toHaveLength(3)
    expect(() =>
      decodeWeekPlan({ ...plan, items: [{ ...early, date: "2026-07-12" }] })
    ).not.toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, items: [{ ...early, date: "2026-07-11" }] })
    ).toThrow()
  })
  it("rejects duplicate ids within the plan", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, items: [plan.items[0], { ...plan.items[0] }] })
    ).toThrow()
  })
})
