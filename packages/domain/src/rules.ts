import { Data, Result } from "effect"
import type { DepletionTier, Ingredient, IngredientStock, MeasurementProfile, CookItem, PrepItem, Quantity, Recipe, RecipeIngredient, VendorOrder } from "./entities.ts"
import { makeCount, makeDateISO, makeGrams, makeLeadTimeDays, makeMillilitres, type DateISO, type IngredientId, type LeadTimeDays, type PortionCount, type WeekStart } from "./primitives.ts"

export class UnitMismatch extends Data.TaggedError("UnitMismatch")<{
  readonly left: Quantity["_tag"]
  readonly right: Quantity["_tag"]
}> {}

export class InsufficientStock extends Data.TaggedError("InsufficientStock")<{
  readonly ingredientId: IngredientId
  readonly needed: Quantity
  readonly available: Quantity | null
}> {}

const amountOf = (q: Quantity): number =>
  q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count

export const withAmount = (q: Quantity, amount: number): Quantity =>
  q._tag === "Mass"
    ? { _tag: "Mass", grams: makeGrams(amount) }
    : q._tag === "Volume"
      ? { _tag: "Volume", millilitres: makeMillilitres(amount) }
      : { _tag: "Pieces", count: makeCount(amount) }

export const KitchenVolumeUnit = {
  tsp: 5,
  tbsp: 15,
  cup: 250
} as const
export type KitchenVolumeUnitName = keyof typeof KitchenVolumeUnit

export const volumeOf = (amount: number, unit: KitchenVolumeUnitName): Quantity => ({
  _tag: "Volume",
  millilitres: makeMillilitres(amount * KitchenVolumeUnit[unit])
})

export const convertQuantity = (
  q: Quantity,
  target: Quantity["_tag"],
  profile: MeasurementProfile | undefined
): Quantity | null => {
  if (q._tag === target) return q
  if (profile === undefined) return null
  const grams = (): number | null =>
    q._tag === "Mass"
      ? q.grams
      : q._tag === "Volume" && profile.density !== undefined
        ? q.millilitres * profile.density
        : q._tag === "Pieces" && profile.pieceMassGrams !== undefined
          ? q.count * profile.pieceMassGrams
          : null
  const g = grams()
  const density = profile.density
  if (g === null) return null
  const asTarget: Partial<Record<Quantity["_tag"], () => Quantity | null>> = {
    Mass: () => ({ _tag: "Mass", grams: makeGrams(g) }),
    Volume: () =>
      density === undefined ? null : { _tag: "Volume", millilitres: makeMillilitres(g / density) }
  }
  return asTarget[target]?.() ?? null
}

export const netOfTare = (
  grossGrams: number,
  profile: MeasurementProfile | undefined
): Quantity | null =>
  profile?.tareGrams === undefined || grossGrams < profile.tareGrams
    ? null
    : { _tag: "Mass", grams: makeGrams(grossGrams - profile.tareGrams) }

export const addQuantities = (
  left: Quantity,
  right: Quantity
): Result.Result<Quantity, UnitMismatch> =>
  left._tag === right._tag
    ? Result.succeed(withAmount(left, amountOf(left) + amountOf(right)))
    : Result.fail(new UnitMismatch({ left: left._tag, right: right._tag }))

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

export const parFraction = (have: Quantity, par: Quantity): number | null =>
  have._tag === par._tag && amountOf(par) > 0
    ? Math.min(1, amountOf(have) / amountOf(par))
    : null

export const isBelowPar = (have: Quantity, par: Quantity): boolean => {
  const f = parFraction(have, par)
  return f !== null && f < 1
}

export interface CookOutcome {

  readonly stockAfter: ReadonlyArray<IngredientStock>

  readonly shortfalls: ReadonlyArray<InsufficientStock>
}

export const consumeForCook = (
  stock: ReadonlyArray<IngredientStock>,
  ingredients: ReadonlyArray<RecipeIngredient>,
  recipeServings: PortionCount,
  portionsCooked: PortionCount,
  profiles?: ReadonlyMap<IngredientId, MeasurementProfile | undefined>
): CookOutcome => {
  const scale = portionsCooked / recipeServings
  const working = stock.map((s) => ({ ...s }))
  const shortfalls: Array<InsufficientStock> = []

  for (const line of ingredients) {
    const profile = profiles?.get(line.ingredientId)
    let remaining = withAmount(line.quantity, amountOf(line.quantity) * scale)
    for (const item of working) {
      if (item.ingredientId !== line.ingredientId) continue
      if (quantityIsEmpty(remaining)) break
      if (item.quantity._tag === remaining._tag) {
        const take = Math.min(amountOf(item.quantity), amountOf(remaining))
        item.quantity = withAmount(item.quantity, amountOf(item.quantity) - take)
        remaining = withAmount(remaining, amountOf(remaining) - take)
        continue
      }
      const inItemUnit = convertQuantity(remaining, item.quantity._tag, profile)
      if (inItemUnit === null) continue
      const take = Math.min(amountOf(item.quantity), amountOf(inItemUnit))
      item.quantity = withAmount(item.quantity, amountOf(item.quantity) - take)
      const leftover = withAmount(inItemUnit, amountOf(inItemUnit) - take)
      remaining = convertQuantity(leftover, remaining._tag, profile) ?? leftover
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

export interface DepletionProjection {
  readonly ingredientId: IngredientId
  readonly tier: DepletionTier

  readonly available: Quantity

  readonly projected: Quantity

  readonly needed: Quantity
}

const TIER_ORDER: Record<DepletionTier, number> = {
  "low-now": 0,
  "low-during-week": 1,
  "low-after-week": 2
}

export const projectDepletion = (
  stock: ReadonlyArray<IngredientStock>,
  meals: ReadonlyArray<CookItem>,
  recipes: ReadonlyArray<Recipe>,
  ingredients: ReadonlyArray<Ingredient>,
  today: DateISO
): ReadonlyArray<DepletionProjection> => {
  const recipeById = new Map(recipes.map((r) => [r.id, r]))
  const remaining = meals.filter(
    (m) => m.state._tag === "Planned" && m.date >= today && m.cookKind !== "reheat"
  )

  const profileById = new Map(ingredients.map((i) => [i.id, i.measurement]))
  const need = new Map<IngredientId, Quantity>()
  for (const meal of remaining) {
    const recipe = recipeById.get(meal.recipeId)
    if (!recipe) continue
    const scale = meal.portions / recipe.servings
    for (const line of recipe.ingredients) {
      const scaled = withAmount(line.quantity, amountOf(line.quantity) * scale)
      const prior = need.get(line.ingredientId)
      if (prior === undefined) {
        need.set(line.ingredientId, scaled)
        continue
      }
      const addable =
        prior._tag === scaled._tag
          ? scaled
          : convertQuantity(scaled, prior._tag, profileById.get(line.ingredientId))
      if (addable === null) continue
      need.set(line.ingredientId, withAmount(prior, amountOf(prior) + amountOf(addable)))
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
      .filter((s) => s.ingredientId === ingredient.id)
      .reduce((sum, s) => {
        const inUnit =
          s.quantity._tag === unit._tag
            ? s.quantity
            : convertQuantity(s.quantity, unit._tag, ingredient.measurement)
        return inUnit === null ? sum : sum + amountOf(inUnit)
      }, 0)
    const neededQ =
      firstNeed === undefined
        ? null
        : firstNeed._tag === unit._tag
          ? firstNeed
          : convertQuantity(firstNeed, unit._tag, ingredient.measurement)
    const needed = neededQ === null ? 0 : amountOf(neededQ)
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

export const addDays = (date: DateISO, days: number): DateISO => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return makeDateISO(d.toISOString().slice(0, 10))
}

export const orderByDateFor = (mealDate: DateISO, leadDays: LeadTimeDays): DateISO =>
  addDays(mealDate, -leadDays)

export const leadDaysFor = (method: import("./entities.ts").AcquisitionMethod): LeadTimeDays =>
  method._tag === "Delivery" ? method.leadTimeDays : makeLeadTimeDays(0)

export const thawDateFor = (mealDate: DateISO): DateISO => addDays(mealDate, -1)

export const weekDates = (weekStart: WeekStart): ReadonlyArray<DateISO> =>
  Array.from({ length: 7 }, (_, i) => addDays(makeDateISO(weekStart), i))

export const planLastDate = <P extends { weekStart: WeekStart; items?: ReadonlyArray<{ date: DateISO }> }>(
  plan: P
): DateISO => {
  const calendarEnd = addDays(makeDateISO(plan.weekStart), 6)
  return (plan.items ?? []).reduce((latest, i) => (i.date > latest ? i.date : latest), calendarEnd)
}

export const planCovers = <
  P extends { weekStart: WeekStart; items?: ReadonlyArray<{ date: DateISO }> }
>(
  plan: P,
  date: DateISO
): boolean => date >= String(plan.weekStart) && date <= planLastDate(plan)

export const relevantPlan = <
  P extends {
    weekStart: WeekStart
    status: string
    items?: ReadonlyArray<{ date: DateISO }>
  }
>(
  plans: ReadonlyArray<P>,
  date: DateISO
): P | undefined => {
  const containing = plans
    .filter((p) => planCovers(p, date))
    .toSorted((a, b) => (a.weekStart < b.weekStart ? 1 : -1))
  const best =
    containing.find((p) => p.status === "active") ??
    containing.find((p) => p.status === "draft") ??
    containing[0]
  if (best) return best
  return plans
    .filter((p) => String(p.weekStart) >= String(date))
    .toSorted((a, b) => (a.weekStart < b.weekStart ? -1 : 1))[0]
}

export const orderSlipsPast = (order: VendorOrder, mealDate: DateISO): boolean =>
  order.state._tag === "Placed" && order.state.eta !== undefined && order.state.eta > mealDate

