import { Data, Result } from "effect"
import type { PrepTask, Quantity, RecipeIngredient, StockItem, VendorOrder } from "./entities.ts"
import { makeCount, makeDateISO, makeGrams, makeMillilitres, type DateISO, type IngredientId, type LeadTimeDays, type PortionCount, type WeekStart } from "./primitives.ts"

// ---------- errors (part of the domain language) ----------

/** You tried to add grams to millilitres, or similar nonsense. */
export class UnitMismatch extends Data.TaggedError("UnitMismatch")<{
  readonly left: Quantity["_tag"]
  readonly right: Quantity["_tag"]
}> {}

/** The pantry doesn't hold enough of an ingredient to cook the meal. */
export class InsufficientStock extends Data.TaggedError("InsufficientStock")<{
  readonly ingredientId: IngredientId
  readonly needed: Quantity
  readonly available: Quantity | null
}> {}

// ---------- quantity arithmetic ----------

const amountOf = (q: Quantity): number =>
  q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count

const withAmount = (q: Quantity, amount: number): Quantity =>
  q._tag === "Mass"
    ? { _tag: "Mass", grams: makeGrams(amount) }
    : q._tag === "Volume"
      ? { _tag: "Volume", millilitres: makeMillilitres(amount) }
      : { _tag: "Pieces", count: makeCount(amount) }

/** Add two quantities of the same unit. Different units are a domain error, not a coercion. */
export const addQuantities = (
  left: Quantity,
  right: Quantity
): Result.Result<Quantity, UnitMismatch> =>
  left._tag === right._tag
    ? Result.succeed(withAmount(left, amountOf(left) + amountOf(right)))
    : Result.fail(new UnitMismatch({ left: left._tag, right: right._tag }))

/** Subtract `taken` from `from`, flooring at zero. Same-unit only. */
export const subtractQuantity = (
  from: Quantity,
  taken: Quantity
): Result.Result<Quantity, UnitMismatch> =>
  from._tag === taken._tag
    ? Result.succeed(withAmount(from, Math.max(0, amountOf(from) - amountOf(taken))))
    : Result.fail(new UnitMismatch({ left: from._tag, right: taken._tag }))

export const quantityIsAtLeast = (have: Quantity, need: Quantity): boolean =>
  have._tag === need._tag && amountOf(have) >= amountOf(need)

export const quantityIsEmpty = (q: Quantity): boolean => amountOf(q) === 0

/** How full a staple is against its par level, 0..1. */
export const parFraction = (have: Quantity, par: Quantity): number | null =>
  have._tag === par._tag && amountOf(par) > 0
    ? Math.min(1, amountOf(have) / amountOf(par))
    : null

export const isBelowPar = (have: Quantity, par: Quantity): boolean => {
  const f = parFraction(have, par)
  return f !== null && f < 1
}

// ---------- cooking is consumption ----------

export interface CookOutcome {
  /** Stock after the meal's ingredients are consumed (empty lines removed). */
  readonly stockAfter: ReadonlyArray<StockItem>
  /** Ingredients the pantry couldn't fully cover. Empty when the cook is clean. */
  readonly shortfalls: ReadonlyArray<InsufficientStock>
}

/**
 * The MealCooked rule: cooking a recipe at a portion multiplier consumes
 * ingredients from stock immediately — whether anyone eats it is irrelevant.
 * Stock lines for the same ingredient are drained in order (fridge first is
 * the caller's ordering choice).
 */
export const consumeForCook = (
  stock: ReadonlyArray<StockItem>,
  ingredients: ReadonlyArray<RecipeIngredient>,
  recipeServings: PortionCount,
  portionsCooked: PortionCount
): CookOutcome => {
  const scale = portionsCooked / recipeServings
  const working = stock.map((s) => ({ ...s }))
  const shortfalls: Array<InsufficientStock> = []

  for (const line of ingredients) {
    let remaining = withAmount(line.quantity, amountOf(line.quantity) * scale)
    for (const item of working) {
      if (item.ingredientId !== line.ingredientId) continue
      if (item.quantity._tag !== remaining._tag) continue
      if (quantityIsEmpty(remaining)) break
      const take = Math.min(amountOf(item.quantity), amountOf(remaining))
      item.quantity = withAmount(item.quantity, amountOf(item.quantity) - take)
      remaining = withAmount(remaining, amountOf(remaining) - take)
    }
    if (!quantityIsEmpty(remaining)) {
      const available = stock
        .filter((s) => s.ingredientId === line.ingredientId && s.quantity._tag === line.quantity._tag)
        .reduce<Quantity | null>(
          (acc, s) => (acc === null ? s.quantity : withAmount(acc, amountOf(acc) + amountOf(s.quantity))),
          null
        )
      shortfalls.push(
        new InsufficientStock({ ingredientId: line.ingredientId, needed: remaining, available })
      )
    }
  }

  return {
    stockAfter: working.filter((s) => !quantityIsEmpty(s.quantity)),
    shortfalls
  }
}

// ---------- procurement timing ----------

const addDays = (date: DateISO, days: number): DateISO => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return makeDateISO(d.toISOString().slice(0, 10))
}

/**
 * When must an order go in so the goods are in hand the day the meal is cooked?
 * Order-by = meal date minus the vendor's lead time.
 */
export const orderByDateFor = (mealDate: DateISO, leadDays: LeadTimeDays): DateISO =>
  addDays(mealDate, -leadDays)

/** Frozen ingredients move to the fridge the evening before the cook. */
export const thawDateFor = (mealDate: DateISO): DateISO => addDays(mealDate, -1)

/** The seven dates of a week, Sunday through Saturday. */
export const weekDates = (weekStart: WeekStart): ReadonlyArray<DateISO> =>
  Array.from({ length: 7 }, (_, i) => addDays(makeDateISO(weekStart), i))

/** An order slipped when its ETA lands after a meal that needs its goods. */
export const orderSlipsPast = (order: VendorOrder, mealDate: DateISO): boolean =>
  order.eta !== undefined && order.eta > mealDate

// ---------- prep chains ----------

/** A task is ready when it isn't done and everything it depends on is done. */
export const readyTasks = (tasks: ReadonlyArray<PrepTask>): ReadonlyArray<PrepTask> => {
  const done = new Set(tasks.filter((t) => t.done).map((t) => t.id))
  return tasks.filter((t) => !t.done && (t.dependsOn === undefined || done.has(t.dependsOn)))
}

/** Tasks that cannot start yet because their upstream task isn't done. */
export const blockedTasks = (tasks: ReadonlyArray<PrepTask>): ReadonlyArray<PrepTask> => {
  const done = new Set(tasks.filter((t) => t.done).map((t) => t.id))
  return tasks.filter((t) => !t.done && t.dependsOn !== undefined && !done.has(t.dependsOn))
}
