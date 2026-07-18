import { Result } from "effect"
import { describe, expect, it } from "vitest"
import type { PrepTask, IngredientStock } from "./entities.ts"
import {
  addQuantities,
  blockedTasks,
  consumeForCook,
  isBelowPar,
  orderByDateFor,
  readyTasks,
  thawDateFor,
  weekDates
} from "./rules.ts"
import {
  makeCount,
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeLeadTimeDays,
  makePortionCount,
  makeStockItemId,
  makeTaskId,
  makeWeekStart
} from "./primitives.ts"

const grams = (n: number) => ({ _tag: "Mass", grams: makeGrams(n) }) as const
const pieces = (n: number) => ({ _tag: "Pieces", count: makeCount(n) }) as const

describe("quantity arithmetic", () => {
  it("adds same units", () => {
    const sum = addQuantities(grams(100), grams(50))
    expect(Result.isSuccess(sum)).toBe(true)
    if (Result.isSuccess(sum)) expect(sum.success).toEqual(grams(150))
  })
  it("refuses to add grams to pieces", () => {
    const sum = addQuantities(grams(100), pieces(2))
    expect(Result.isFailure(sum)).toBe(true)
  })
  it("knows when a staple is below par", () => {
    expect(isBelowPar(grams(150), grams(500))).toBe(true)
    expect(isBelowPar(grams(600), grams(500))).toBe(false)
  })
})

describe("consumeForCook (MealCooked rule)", () => {
  const stock: ReadonlyArray<IngredientStock> = [
    {
      _tag: "IngredientStock",
      id: makeStockItemId("s-rice"),
      ingredientId: makeIngredientId("i-rice"),
      location: "pantry",
      quantity: grams(1000),
      eatMeDown: false
    },
    {
      _tag: "IngredientStock",
      id: makeStockItemId("s-chicken"),
      ingredientId: makeIngredientId("i-chicken"),
      location: "freezer",
      quantity: grams(300),
      eatMeDown: true
    }
  ]

  it("consumes scaled ingredient amounts from stock", () => {
    const { stockAfter, shortfalls } = consumeForCook(
      stock,
      [
        { ingredientId: makeIngredientId("i-rice"), quantity: grams(150) },
        { ingredientId: makeIngredientId("i-chicken"), quantity: grams(150) }
      ],
      makePortionCount(2), // recipe serves 2
      makePortionCount(4) // cooking 4 portions → 2x
    )
    expect(shortfalls).toHaveLength(0)
    const rice = stockAfter.find((s) => s.ingredientId === "i-rice")
    expect(rice?.quantity).toEqual(grams(700)) // 1000 - 150*2
    // chicken 300 - 150*2 = 0 → fully drained line disappears from stock
    expect(stockAfter.find((s) => s.ingredientId === "i-chicken")).toBeUndefined()
  })

  it("reports shortfalls and removes drained lines", () => {
    const { stockAfter, shortfalls } = consumeForCook(
      stock,
      [{ ingredientId: makeIngredientId("i-chicken"), quantity: grams(400) }],
      makePortionCount(1),
      makePortionCount(1)
    )
    expect(shortfalls).toHaveLength(1)
    expect(shortfalls[0].ingredientId).toBe("i-chicken")
    expect(stockAfter.find((s) => s.ingredientId === "i-chicken")).toBeUndefined()
  })
})

describe("procurement timing", () => {
  it("derives order-by from lead time", () => {
    expect(orderByDateFor(makeDateISO("2026-07-23"), makeLeadTimeDays(2))).toBe("2026-07-21")
    expect(orderByDateFor(makeDateISO("2026-07-23"), makeLeadTimeDays(0))).toBe("2026-07-23")
  })
  it("thaw happens the day before", () => {
    expect(thawDateFor(makeDateISO("2026-08-01"))).toBe("2026-07-31")
  })
  it("expands a week from Sunday", () => {
    const dates = weekDates(makeWeekStart("2026-07-19"))
    expect(dates).toHaveLength(7)
    expect(dates[0]).toBe("2026-07-19")
    expect(dates[6]).toBe("2026-07-25")
  })
})

describe("prep chains", () => {
  const tasks: ReadonlyArray<PrepTask> = [
    {
      id: makeTaskId("t1"),
      date: makeDateISO("2026-07-19"),
      title: "Butcher chicken",
      state: { _tag: "Open" }
    },
    {
      id: makeTaskId("t2"),
      date: makeDateISO("2026-07-20"),
      title: "Carcass → stock",
      dependsOn: makeTaskId("t1"),
      state: { _tag: "Open" }
    },
    {
      id: makeTaskId("t3"),
      date: makeDateISO("2026-07-21"),
      title: "Braise",
      dependsOn: makeTaskId("t2"),
      state: { _tag: "Open" }
    }
  ]

  it("only the head of the chain is ready", () => {
    expect(readyTasks(tasks).map((t) => t.title)).toEqual(["Butcher chicken"])
    expect(blockedTasks(tasks).map((t) => t.title)).toEqual(["Carcass → stock", "Braise"])
  })

  it("completing upstream unlocks the next link", () => {
    const after = tasks.map((t) => (t.id === "t1" ? { ...t, state: { _tag: "Done" as const } } : t))
    expect(readyTasks(after).map((t) => t.title)).toEqual(["Carcass → stock"])
  })
})
