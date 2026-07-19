import { Data, Result } from "effect"
import type { DepletionTier, Ingredient, IngredientStock, PlannedMeal, PrepTask, Quantity, Recipe, RecipeIngredient, VendorOrder } from "./entities.ts"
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
  readonly stockAfter: ReadonlyArray<IngredientStock>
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
  stock: ReadonlyArray<IngredientStock>,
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

// ---------- depletion forecast ----------

export interface DepletionProjection {
  readonly ingredientId: IngredientId
  readonly tier: DepletionTier
  /** What the pantry holds right now (leftovers excluded). */
  readonly available: Quantity
  /** Projected holding once every remaining planned meal is cooked (floored at zero). */
  readonly projected: Quantity
  /** What the remaining planned meals still need of this ingredient. */
  readonly needed: Quantity
}

const TIER_ORDER: Record<DepletionTier, number> = {
  "low-now": 0,
  "low-during-week": 1,
  "low-after-week": 2
}

/**
 * Project stock forward through the remaining uncooked planned meals.
 *
 * - low-now: a par-tracked staple already sits below par, or a needed
 *   ingredient is at zero before anything is cooked.
 * - low-during-week: the week's remaining meals need more than the pantry
 *   holds — a cook will come up short mid-week.
 * - low-after-week: the week clears, but a staple lands below par at the end.
 *
 * Quantities only combine within one unit; an ingredient's unit is taken from
 * its par level, else its first recipe use, else its first stock line.
 */
export const projectDepletion = (
  stock: ReadonlyArray<IngredientStock>,
  meals: ReadonlyArray<PlannedMeal>,
  recipes: ReadonlyArray<Recipe>,
  ingredients: ReadonlyArray<Ingredient>,
  today: DateISO
): ReadonlyArray<DepletionProjection> => {
  const recipeById = new Map(recipes.map((r) => [r.id, r]))
  const remaining = meals.filter(
    (m) => m.state._tag === "Planned" && m.date >= today && m.cookKind !== "reheat"
  )

  const need = new Map<IngredientId, Quantity>()
  for (const meal of remaining) {
    const recipe = recipeById.get(meal.recipeId)
    if (!recipe) continue
    const scale = meal.portions / recipe.servings
    for (const line of recipe.ingredients) {
      const scaled = withAmount(line.quantity, amountOf(line.quantity) * scale)
      const prior = need.get(line.ingredientId)
      if (prior === undefined || prior._tag !== scaled._tag) {
        if (prior === undefined) need.set(line.ingredientId, scaled)
        continue
      }
      need.set(line.ingredientId, withAmount(prior, amountOf(prior) + amountOf(scaled)))
    }
  }

  const projections: Array<DepletionProjection> = []
  for (const ingredient of ingredients) {
    const par = ingredient.parLevel
    const firstNeed = need.get(ingredient.id)
    const firstStock = stock.find((s) => s.ingredientId === ingredient.id)
    const unit = par ?? firstNeed ?? firstStock?.quantity
    if (unit === undefined) continue

    const available = stock
      .filter((s) => s.ingredientId === ingredient.id && s.quantity._tag === unit._tag)
      .reduce((sum, s) => sum + amountOf(s.quantity), 0)
    const needed = firstNeed !== undefined && firstNeed._tag === unit._tag ? amountOf(firstNeed) : 0
    const endOfWeek = available - needed
    const parAmount = par !== undefined && par._tag === unit._tag ? amountOf(par) : 0

    const tier: DepletionTier | null =
      available < parAmount || (parAmount === 0 && available === 0 && needed > 0)
        ? "low-now"
        : endOfWeek < 0
          ? "low-during-week"
          : parAmount > 0 && endOfWeek < parAmount
            ? "low-after-week"
            : null
    if (tier === null) continue

    projections.push({
      ingredientId: ingredient.id,
      tier,
      available: withAmount(unit, available),
      projected: withAmount(unit, Math.max(0, endOfWeek)),
      needed: withAmount(unit, needed)
    })
  }

  return projections.sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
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

/** Ordering lead time implied by how a vendor works: only deliveries wait. */
export const leadDaysFor = (method: import("./entities.ts").AcquisitionMethod): LeadTimeDays =>
  method._tag === "Delivery" ? method.leadTimeDays : (0 as LeadTimeDays)

/** Frozen ingredients move to the fridge the evening before the cook. */
export const thawDateFor = (mealDate: DateISO): DateISO => addDays(mealDate, -1)

/** The seven dates of a week, Sunday through Saturday. */
export const weekDates = (weekStart: WeekStart): ReadonlyArray<DateISO> =>
  Array.from({ length: 7 }, (_, i) => addDays(makeDateISO(weekStart), i))

/**
 * The plan that matters on `date`: the containing week (active preferred over
 * draft), else the nearest upcoming plan — the agent plans ahead.
 */
export const relevantPlan = <P extends { weekStart: WeekStart; status: string }>(
  plans: ReadonlyArray<P>,
  date: DateISO
): P | undefined => {
  const containing = plans.filter((p) => weekDates(p.weekStart).includes(date))
  const best =
    containing.find((p) => p.status === "active") ??
    containing.find((p) => p.status === "draft") ??
    containing[0]
  if (best) return best
  return [...plans]
    .filter((p) => (p.weekStart as string) >= (date as string))
    .sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1))[0]
}

/** An order slipped when its ETA lands after a meal that needs its goods. */
export const orderSlipsPast = (order: VendorOrder, mealDate: DateISO): boolean =>
  order.state._tag === "Placed" && order.state.eta !== undefined && order.state.eta > mealDate

// ---------- prep chains ----------

/** A task is ready when it isn't done and everything it depends on is done. */
export const readyTasks = (tasks: ReadonlyArray<PrepTask>): ReadonlyArray<PrepTask> => {
  const done = new Set(tasks.filter((t) => t.state._tag === "Done").map((t) => t.id))
  return tasks.filter(
    (t) => t.state._tag === "Open" && (t.dependsOn === undefined || done.has(t.dependsOn))
  )
}

/** Tasks that cannot start yet because their upstream task isn't done. */
export const blockedTasks = (tasks: ReadonlyArray<PrepTask>): ReadonlyArray<PrepTask> => {
  const done = new Set(tasks.filter((t) => t.state._tag === "Done").map((t) => t.id))
  return tasks.filter(
    (t) => t.state._tag === "Open" && t.dependsOn !== undefined && !done.has(t.dependsOn)
  )
}
