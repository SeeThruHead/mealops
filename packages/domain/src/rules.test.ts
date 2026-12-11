import { Option, Result } from "effect"
import { describe, expect, it } from "vitest"
import type { IngredientStock } from "./entities.ts"
import {
  addQuantities,
  consumeForCook,
  convertQuantity,
  isBelowPar,
  netOfTare,
  orderByDateFor,
  thawDateFor,
  volumeOf,
  weekDates
} from "./rules.ts"
import { makeGramsPerMillilitre, makeMillilitres } from "./primitives.ts"
import {
  makeCount,
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeLeadTimeDays,
  makePortionCount,
  makeStockItemId,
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
      quantity: grams(1000)
    },
    {
      _tag: "IngredientStock",
      id: makeStockItemId("s-chicken"),
      ingredientId: makeIngredientId("i-chicken"),
      location: "freezer",
      quantity: grams(300)
    }
  ]

  it("consumes scaled ingredient amounts from stock", () => {
    const { stockAfter, shortfalls } = consumeForCook(
      stock,
      [
        { ingredientId: makeIngredientId("i-rice"), quantity: grams(150) },
        { ingredientId: makeIngredientId("i-chicken"), quantity: grams(150) }
      ],
      makePortionCount(2),
      makePortionCount(4)
    )

    expect(shortfalls).toHaveLength(0)
    const rice = stockAfter.find((s) => s.ingredientId === "i-rice")
    expect(rice?.quantity).toEqual(grams(700))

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
    expect(shortfalls.at(0)?.ingredientId).toBe("i-chicken")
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


describe("measurement conversions", () => {
  const soy = {
    density: makeGramsPerMillilitre(1.2),
    tareGrams: makeGrams(500)
  }

  const thighs = { pieceMassGrams: makeGrams(250) }

  it("kitchen volume units canonicalize to millilitres", () => {
    expect(volumeOf(2, "tbsp")).toEqual({ _tag: "Volume", millilitres: 30 })
    expect(volumeOf(1, "tsp")).toEqual({ _tag: "Volume", millilitres: 5 })
    expect(volumeOf(0.5, "cup")).toEqual({ _tag: "Volume", millilitres: 125 })
  })

  it("density unlocks Mass↔Volume both ways", () => {
    expect(convertQuantity({ _tag: "Volume", millilitres: makeMillilitres(15) }, "Mass", Option.some(soy)))
      .toEqual(Option.some({ _tag: "Mass", grams: 18 }))
    expect(convertQuantity({ _tag: "Mass", grams: makeGrams(600) }, "Volume", Option.some(soy)))
      .toEqual(Option.some({ _tag: "Volume", millilitres: 500 }))
  })

  it("piece mass unlocks Pieces→Mass; conversions are never assumed", () => {
    expect(convertQuantity({ _tag: "Pieces", count: makeCount(4) }, "Mass", Option.some(thighs)))
      .toEqual(Option.some({ _tag: "Mass", grams: 1000 }))
    expect(Option.isNone(convertQuantity({ _tag: "Pieces", count: makeCount(4) }, "Volume", Option.some(thighs)))).toBe(true)
    expect(Option.isNone(convertQuantity({ _tag: "Mass", grams: makeGrams(100) }, "Volume", Option.none()))).toBe(true)
    expect(Option.isNone(convertQuantity({ _tag: "Mass", grams: makeGrams(100) }, "Pieces", Option.some(thighs)))).toBe(true)
  })

  it("tare turns a gross bottle weight into net contents", () => {
    expect(netOfTare(2500, Option.some(soy))).toEqual(Option.some({ _tag: "Mass", grams: 2000 }))
    expect(Option.isNone(netOfTare(400, Option.some(soy)))).toBe(true)
    expect(Option.isNone(netOfTare(2500, Option.none()))).toBe(true)
  })
})

describe("consumeForCook with earned conversions", () => {
  it("drains mass stock against a pieces recipe line via piece mass", () => {
    const stock: ReadonlyArray<IngredientStock> = [
      {
        _tag: "IngredientStock",
        id: makeStockItemId("s-thighs"),
        ingredientId: makeIngredientId("i-thigh"),
        location: "fridge",
        quantity: { _tag: "Mass", grams: makeGrams(1000) }
      }
    ]

    const profiles = new Map([
      [makeIngredientId("i-thigh"), { pieceMassGrams: makeGrams(250) }]
    ])

    const { stockAfter, shortfalls } = consumeForCook(
      stock,
      [{ ingredientId: makeIngredientId("i-thigh"), quantity: { _tag: "Pieces", count: makeCount(2) } }],
      makePortionCount(1),
      makePortionCount(1),
      profiles
    )

    expect(shortfalls).toHaveLength(0)
    expect(stockAfter.at(0)?.quantity).toEqual({ _tag: "Mass", grams: 500 })
  })

  it("without a profile the mismatch still reports, never coerces", () => {
    const stock: ReadonlyArray<IngredientStock> = [
      {
        _tag: "IngredientStock",
        id: makeStockItemId("s-soy"),
        ingredientId: makeIngredientId("i-soy"),
        location: "pantry",
        quantity: { _tag: "Mass", grams: makeGrams(500) }
      }
    ]

    const { stockAfter, shortfalls } = consumeForCook(
      stock,
      [{ ingredientId: makeIngredientId("i-soy"), quantity: volumeOf(1, "tbsp") }],
      makePortionCount(1),
      makePortionCount(1)
    )

    expect(shortfalls).toHaveLength(1)
    expect(stockAfter.at(0)?.quantity).toEqual({ _tag: "Mass", grams: 500 })
  })
})
