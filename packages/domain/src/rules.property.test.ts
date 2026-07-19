import { Result } from "effect"
import { FastCheck as fc } from "effect/testing"
import { describe, expect, it } from "vitest"
import type { IngredientStock, PrepTask, Quantity, Recipe, RecipeIngredient } from "./entities.ts"
import {
  makeCount,
  makeGrams,
  makeIngredientId,
  makeMillilitres,
  makePortionCount,
  makeRecipeId,
  makeStockItemId,
  makeTaskId,
  makeDateISO
} from "./primitives.ts"
import {
  addQuantities,
  blockedTasks,
  consumeForCook,
  parFraction,
  readyTasks,
  subtractQuantity
} from "./rules.ts"

const amountOf = (q: Quantity): number =>
  q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count

const unitArb = fc.constantFrom("Mass", "Volume", "Pieces" as const)
const amountArb = fc.integer({ min: 0, max: 10_000 })

const quantityOf = (tag: string, n: number): Quantity =>
  tag === "Mass"
    ? { _tag: "Mass", grams: makeGrams(n) }
    : tag === "Volume"
      ? { _tag: "Volume", millilitres: makeMillilitres(n) }
      : { _tag: "Pieces", count: makeCount(n) }

const quantityArb = fc.tuple(unitArb, amountArb).map(([t, n]) => quantityOf(t, n))

const INGREDIENTS = ["i-a", "i-b", "i-c"] as const

const stockArb: fc.Arbitrary<IngredientStock> = fc
  .tuple(fc.uuid(), fc.constantFrom(...INGREDIENTS), fc.constantFrom("fridge", "pantry", "freezer" as const), amountArb)
  .map(([id, ing, loc, n]) => ({
    _tag: "IngredientStock",
    id: makeStockItemId(id),
    ingredientId: makeIngredientId(ing),
    location: loc,
    quantity: quantityOf("Mass", n),
    eatMeDown: false
  }))

const lineArb: fc.Arbitrary<RecipeIngredient> = fc
  .tuple(fc.constantFrom(...INGREDIENTS), fc.integer({ min: 1, max: 5_000 }))
  .map(([ing, n]) => ({ ingredientId: makeIngredientId(ing), quantity: quantityOf("Mass", n) }))

describe("quantity arithmetic properties", () => {
  it("same-unit add/subtract round-trips and floors at zero", () => {
    fc.assert(
      fc.property(unitArb, amountArb, amountArb, (unit, a, b) => {
        const qa = quantityOf(unit, a)
        const qb = quantityOf(unit, b)
        const sum = Result.getOrThrow(addQuantities(qa, qb))
        expect(amountOf(sum)).toBe(a + b)
        const back = Result.getOrThrow(subtractQuantity(sum, qb))
        expect(amountOf(back)).toBe(a)
        const floored = Result.getOrThrow(subtractQuantity(qa, sum))
        expect(amountOf(floored)).toBe(0)
      })
    )
  })

  it("cross-unit arithmetic always fails typed, never coerces", () => {
    fc.assert(
      fc.property(quantityArb, quantityArb, (a, b) => {
        fc.pre(a._tag !== b._tag)
        expect(Result.isFailure(addQuantities(a, b))).toBe(true)
        expect(Result.isFailure(subtractQuantity(a, b))).toBe(true)
      })
    )
  })

  it("parFraction is null or within [0, 1]", () => {
    fc.assert(
      fc.property(quantityArb, quantityArb, (have, par) => {
        const f = parFraction(have, par)
        if (f !== null) {
          expect(f).toBeGreaterThanOrEqual(0)
          expect(f).toBeLessThanOrEqual(1)
        } else {
          expect(have._tag !== par._tag || amountOf(par) === 0).toBe(true)
        }
      })
    )
  })
})

describe("consumeForCook properties", () => {
  const recipeOf = (lines: ReadonlyArray<RecipeIngredient>): Recipe => ({
    id: makeRecipeId("r-p"),
    name: "prop",
    servings: makePortionCount(1),
    ingredients: lines,
    steps: ["cook"],
    tags: []
  })

  it("conserves mass: consumed per ingredient = min(need, available); no line goes negative or grows", () => {
    fc.assert(
      fc.property(
        fc.array(stockArb, { maxLength: 8 }),
        fc.array(lineArb, { minLength: 1, maxLength: 4 }),
        (stock, lines) => {
          const recipe = recipeOf(lines)
          const { stockAfter, shortfalls } = consumeForCook(
            stock,
            recipe.ingredients,
            makePortionCount(1),
            makePortionCount(1)
          )
          const before = new Map(stock.map((s) => [s.id, amountOf(s.quantity)]))
          for (const s of stockAfter) {
            expect(amountOf(s.quantity)).toBeGreaterThan(0)
            expect(amountOf(s.quantity)).toBeLessThanOrEqual(before.get(s.id) ?? 0)
          }
          const totalBefore = (ing: string) =>
            stock.filter((s) => String(s.ingredientId) === ing).reduce((n, s) => n + amountOf(s.quantity), 0)
          const totalAfter = (ing: string) =>
            stockAfter.filter((s) => String(s.ingredientId) === ing).reduce((n, s) => n + amountOf(s.quantity), 0)
          const need = new Map<string, number>()
          for (const line of lines) {
            const k = String(line.ingredientId)
            need.set(k, (need.get(k) ?? 0) + amountOf(line.quantity))
          }
          for (const [ing, needed] of need) {
            const consumed = totalBefore(ing) - totalAfter(ing)
            expect(consumed).toBe(Math.min(needed, totalBefore(ing)))
          }
          for (const s of shortfalls) {
            expect(amountOf(s.needed)).toBeGreaterThan(0)
          }
        }
      )
    )
  })
})

describe("prep chain properties", () => {
  const taskArb = (ids: ReadonlyArray<string>): fc.Arbitrary<PrepTask> =>
    fc
      .tuple(
        fc.constantFrom(...ids),
        fc.boolean(),
        fc.option(fc.constantFrom(...ids), { nil: undefined })
      )
      .map(([id, done, dep]) => ({
        id: makeTaskId(id),
        date: makeDateISO("2026-07-19"),
        title: `task ${id}`,
        ...(dep !== undefined && dep !== id ? { dependsOn: makeTaskId(dep) } : {}),
        state: done ? { _tag: "Done" as const } : { _tag: "Open" as const }
      }))

  it("ready and blocked partition the open tasks exactly", () => {
    const ids = ["t-1", "t-2", "t-3", "t-4"]
    fc.assert(
      fc.property(fc.uniqueArray(taskArb(ids), { selector: (t) => t.id, maxLength: 4 }), (tasks) => {
        const ready = readyTasks(tasks)
        const blocked = blockedTasks(tasks)
        const open = tasks.filter((t) => t.state._tag === "Open")
        const readyIds = new Set(ready.map((t) => t.id))
        for (const t of blocked) expect(readyIds.has(t.id)).toBe(false)
        expect(ready.length + blocked.length).toBe(open.length)
      })
    )
  })
})

describe("branded constructor properties", () => {
  it("makeGrams accepts every non-negative finite number and rejects negatives", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1e9, noNaN: true }), (n) => {
        expect(makeGrams(n)).toBe(n)
      })
    )
    fc.assert(
      fc.property(fc.double({ min: -1e9, max: -0.000001, noNaN: true }), (n) => {
        expect(() => makeGrams(n)).toThrow()
      })
    )
  })
})
