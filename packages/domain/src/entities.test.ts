import { describe, expect, it } from "vitest"
import { decodeRecipe, decodeStockHolding, decodeWeekPlan } from "./entities.ts"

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
      quantity: { _tag: "Pieces", count: 6 },
      eatMeDown: true
    })
    expect(s._tag === "IngredientStock" && s.eatMeDown).toBe(true)
  })
  it("rejects unknown locations and negative quantities", () => {
    expect(() =>
      decodeStockHolding({
        id: "s-2",
        ingredientId: "i-x",
        location: "garage",
        quantity: { _tag: "Pieces", count: 1 },
        eatMeDown: false
      })
    ).toThrow()
    expect(() =>
      decodeStockHolding({
        id: "s-3",
        ingredientId: "i-x",
        location: "fridge",
        quantity: { _tag: "Mass", grams: -5 },
        eatMeDown: false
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
    meals: [
      {
        id: "m-1",
        date: "2026-07-19",
        slot: "dinner",
        recipeId: "r-roast",
        cookKind: "cook",
        portions: 1,
        state: { _tag: "Planned" }
      }
    ],
    tasks: [
      { id: "t-1", date: "2026-07-19", title: "Butcher whole chicken", state: { _tag: "Open" } },
      { id: "t-2", date: "2026-07-20", title: "Carcass → stock", dependsOn: "t-1", state: { _tag: "Open" } }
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
    expect(p.tasks.at(1)?.dependsOn).toBe("t-1")
  })
  it("rejects a week that starts on a Thursday", () => {
    expect(() => decodeWeekPlan({ ...plan, weekStart: "2026-07-16" })).toThrow()
  })
  it("rejects an order with no items", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, orders: [{ ...plan.orders[0], items: [] }] })
    ).toThrow()
  })
  it("rejects a meal dated outside the plan week", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, meals: [{ ...plan.meals[0], date: "2026-07-26" }] })
    ).toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, meals: [{ ...plan.meals[0], date: "2026-07-18" }] })
    ).toThrow()
  })
  it("accepts a prep task up to a week early, rejects earlier or post-week", () => {
    const early = { id: "t-0", date: "2026-07-18", title: "Freeze pints", state: { _tag: "Open" } }
    expect(decodeWeekPlan({ ...plan, tasks: [...plan.tasks, early] }).tasks).toHaveLength(3)
    expect(() =>
      decodeWeekPlan({ ...plan, tasks: [{ ...early, date: "2026-07-12" }] })
    ).not.toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, tasks: [{ ...early, date: "2026-07-11" }] })
    ).toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, tasks: [{ ...early, date: "2026-07-26" }] })
    ).toThrow()
  })
  it("rejects duplicate ids within the plan", () => {
    expect(() =>
      decodeWeekPlan({ ...plan, meals: [plan.meals[0], { ...plan.meals[0], slot: "lunch" }] })
    ).toThrow()
    expect(() =>
      decodeWeekPlan({ ...plan, tasks: [plan.tasks[0], { ...plan.tasks[0], title: "again" }] })
    ).toThrow()
  })
  it("rejects a dangling task dependency", () => {
    expect(() =>
      decodeWeekPlan({
        ...plan,
        tasks: [{ id: "t-9", date: "2026-07-19", title: "x", dependsOn: "t-ghost", state: { _tag: "Open" } }]
      })
    ).toThrow()
  })
})
