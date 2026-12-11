import { Data, Option, Result } from "effect"
import { AcquisitionMethod, CookState, OrderState, Quantity, type DepletionTier, type Ingredient, type IngredientStock, type MeasurementProfile, type CookItem, type PrepItem, type Recipe, type RecipeIngredient, type VendorOrder } from "./entities.ts"
import { makeCount, makeDateISO, makeGrams, makeLeadTimeDays, makeMillilitres, type DateISO, type IngredientId, type LeadTimeDays, type PortionCount, type WeekStart } from "./primitives.ts"

export class UnitMismatch extends Data.TaggedError("UnitMismatch")<{
  readonly left: Quantity["_tag"]
  readonly right: Quantity["_tag"]
}> {}

export class InsufficientStock extends Data.TaggedError("InsufficientStock")<{
  readonly ingredientId: IngredientId
  readonly needed: Quantity
  readonly available: Option.Option<Quantity>
}> {}

export const amountOf = (q: Quantity): number =>
  Quantity.match(q, {
    Mass: (mass) => mass.grams,
    Volume: (volume) => volume.millilitres,
    Pieces: (pieces) => pieces.count
  })

export const isSameUnit = (left: Quantity, right: Quantity): boolean => Quantity.isAnyOf([right._tag])(left)

export const withAmount = (q: Quantity, amount: number): Quantity =>
  Quantity.match(q, {
    Mass: (): Quantity => Quantity.cases.Mass.make({ grams: makeGrams(amount) }),
    Volume: (): Quantity => Quantity.cases.Volume.make({ millilitres: makeMillilitres(amount) }),
    Pieces: (): Quantity => Quantity.cases.Pieces.make({ count: makeCount(amount) })
  })

export const KitchenVolumeUnit = {
  tsp: 5,
  tbsp: 15,
  cup: 250
} as const

export type KitchenVolumeUnitName = keyof typeof KitchenVolumeUnit

export const volumeOf = (amount: number, unit: KitchenVolumeUnitName): Quantity =>
  Quantity.cases.Volume.make({ millilitres: makeMillilitres(amount * KitchenVolumeUnit[unit]) })

export const densityOf = (profile: MeasurementProfile): Option.Option<number> =>
  Option.fromUndefinedOr(profile.density)

export const pieceMassOf = (profile: MeasurementProfile): Option.Option<number> =>
  Option.fromUndefinedOr(profile.pieceMassGrams)

export const tareOf = (profile: MeasurementProfile): Option.Option<number> =>
  Option.fromUndefinedOr(profile.tareGrams)

const gramsOf = (q: Quantity, profile: MeasurementProfile): Option.Option<number> =>
  Quantity.match(q, {
    Mass: (mass) => Option.some(mass.grams),
    Volume: (volume) => Option.map(densityOf(profile), (d) => volume.millilitres * d),
    Pieces: (pieces) => Option.map(pieceMassOf(profile), (m) => pieces.count * m)
  })

const gramsAs = (
  grams: number,
  target: Quantity["_tag"],
  profile: MeasurementProfile
): Option.Option<Quantity> => {
  const asUnit: Record<Quantity["_tag"], () => Option.Option<Quantity>> = {
    Mass: () => Option.some(Quantity.cases.Mass.make({ grams: makeGrams(grams) })),
    Volume: () =>
      Option.map(densityOf(profile), (d) => Quantity.cases.Volume.make({ millilitres: makeMillilitres(grams / d) })),
    Pieces: () => Option.none()
  }

  return asUnit[target]()
}

export const convertQuantity = (
  q: Quantity,
  target: Quantity["_tag"],
  profile: Option.Option<MeasurementProfile>
): Option.Option<Quantity> =>
  Quantity.isAnyOf([target])(q)
    ? Option.some(q)
    : Option.gen(function* () {
        const p = yield* profile
        const grams = yield* gramsOf(q, p)

        return yield* gramsAs(grams, target, p)
      })

export const netOfTare = (
  grossGrams: number,
  profile: Option.Option<MeasurementProfile>
): Option.Option<Quantity> =>
  Option.gen(function* () {
    const p = yield* profile
    const tare = yield* tareOf(p)

    return yield* Option.liftPredicate((g: number) => g >= tare)(grossGrams).pipe(
      Option.map((g): Quantity => Quantity.cases.Mass.make({ grams: makeGrams(g - tare) }))
    )
  })

export const addQuantities = (
  left: Quantity,
  right: Quantity
): Result.Result<Quantity, UnitMismatch> =>
  isSameUnit(left, right)
    ? Result.succeed(withAmount(left, amountOf(left) + amountOf(right)))
    : Result.fail(new UnitMismatch({ left: left._tag, right: right._tag }))

export const subtractQuantity = (
  from: Quantity,
  taken: Quantity
): Result.Result<Quantity, UnitMismatch> =>
  isSameUnit(from, taken)
    ? Result.succeed(withAmount(from, Math.max(0, amountOf(from) - amountOf(taken))))
    : Result.fail(new UnitMismatch({ left: from._tag, right: taken._tag }))

export const quantityIsAtLeast = (have: Quantity, need: Quantity): boolean =>
  isSameUnit(have, need) && amountOf(have) >= amountOf(need)

export const quantityIsEmpty = (q: Quantity): boolean => amountOf(q) === 0

export const parFraction = (have: Quantity, par: Quantity): Option.Option<number> =>
  isSameUnit(have, par) && amountOf(par) > 0
    ? Option.some(Math.min(1, amountOf(have) / amountOf(par)))
    : Option.none()

export const isBelowPar = (have: Quantity, par: Quantity): boolean =>
  Option.match(parFraction(have, par), { onNone: () => false, onSome: (f) => f < 1 })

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

  const drawn = ingredients.reduce(
    (acc: { readonly stock: ReadonlyArray<IngredientStock>; readonly shortfalls: ReadonlyArray<InsufficientStock> }, line) => {
      const profile = Option.fromUndefinedOr(profiles?.get(line.ingredientId))
      const need = withAmount(line.quantity, amountOf(line.quantity) * scale)
      const after = drawDown(acc.stock, line.ingredientId, need, profile)

      const shortfall = quantityIsEmpty(after.remaining)
        ? []
        : [
            new InsufficientStock({
              ingredientId: line.ingredientId,
              needed: after.remaining,
              available: totalOf(stock, line.ingredientId, line.quantity._tag)
            })
          ]

      return { stock: after.stock, shortfalls: [...acc.shortfalls, ...shortfall] }
    },
    { stock, shortfalls: [] }
  )

  return {
    stockAfter: drawn.stock.filter((s) => !quantityIsEmpty(s.quantity)),
    shortfalls: drawn.shortfalls
  }
}

const totalOf = (
  stock: ReadonlyArray<IngredientStock>,
  ingredientId: IngredientId,
  unit: Quantity["_tag"]
): Option.Option<Quantity> =>
  stock
    .filter((s) => s.ingredientId === ingredientId && Quantity.isAnyOf([unit])(s.quantity))
    .reduce(
      (acc: Option.Option<Quantity>, s) =>
        Option.some(
          Option.match(acc, {
            onNone: () => s.quantity,
            onSome: (q) => withAmount(q, amountOf(q) + amountOf(s.quantity))
          })
        ),
      Option.none()
    )

const takeFrom = (
  item: IngredientStock,
  remaining: Quantity,
  profile: Option.Option<MeasurementProfile>
): { readonly item: IngredientStock; readonly remaining: Quantity } => {
  const sameUnit = isSameUnit(item.quantity, remaining)

  const wanted = sameUnit
    ? Option.some(remaining)
    : convertQuantity(remaining, item.quantity._tag, profile)

  return Option.match(wanted, {
    onNone: () => ({ item, remaining }),
    onSome: (need) => {
      const take = Math.min(amountOf(item.quantity), amountOf(need))
      const leftover = withAmount(need, amountOf(need) - take)

      const back = sameUnit
        ? Option.some(leftover)
        : convertQuantity(leftover, remaining._tag, profile)

      return {
        item: { ...item, quantity: withAmount(item.quantity, amountOf(item.quantity) - take) },
        remaining: Option.getOrElse(back, () => leftover)
      }
    }
  })
}

const drawDown = (
  stock: ReadonlyArray<IngredientStock>,
  ingredientId: IngredientId,
  need: Quantity,
  profile: Option.Option<MeasurementProfile>
): { readonly stock: ReadonlyArray<IngredientStock>; readonly remaining: Quantity } =>
  stock.reduce(
    (acc: { readonly stock: ReadonlyArray<IngredientStock>; readonly remaining: Quantity }, item) => {
      const skip = item.ingredientId !== ingredientId || quantityIsEmpty(acc.remaining)
      const next = skip ? { item, remaining: acc.remaining } : takeFrom(item, acc.remaining, profile)

      return { stock: [...acc.stock, next.item], remaining: next.remaining }
    },
    { stock: [], remaining: need }
  )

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
    (m) => CookState.isAnyOf(["Planned"])(m.state) && m.date >= today && m.cookKind !== "reheat"
  )

  const profileById = new Map(ingredients.map((i) => [i.id, i.measurement]))

  const scaledLines = remaining.flatMap((meal) =>
    Option.match(Option.fromUndefinedOr(recipeById.get(meal.recipeId)), {
      onNone: () => [],
      onSome: (recipe) =>
        recipe.ingredients.map((line) => ({
          ingredientId: line.ingredientId,
          scaled: withAmount(
            line.quantity,
            amountOf(line.quantity) * (meal.portions / recipe.servings)
          )
        }))
    })
  )

  const need = scaledLines.reduce((acc: ReadonlyMap<IngredientId, Quantity>, line) => {
    const merged = Option.match(Option.fromUndefinedOr(acc.get(line.ingredientId)), {
      onNone: () => Option.some(line.scaled),
      onSome: (prior) =>
        Option.map(
          isSameUnit(prior, line.scaled)
            ? Option.some(line.scaled)
            : convertQuantity(
                line.scaled,
                prior._tag,
                Option.fromUndefinedOr(profileById.get(line.ingredientId))
              ),
          (addable) => withAmount(prior, amountOf(prior) + amountOf(addable))
        )
    })

    return Option.match(merged, {
      onNone: () => acc,
      onSome: (q) => new Map([...acc, [line.ingredientId, q]])
    })
  }, new Map<IngredientId, Quantity>())

  const inUnit = (q: Quantity, unit: Quantity, profile: Ingredient["measurement"]) =>
    isSameUnit(q, unit)
      ? Option.some(q)
      : convertQuantity(q, unit._tag, Option.fromUndefinedOr(profile))

  const projections = ingredients.flatMap((ingredient): ReadonlyArray<DepletionProjection> => {
    const par = Option.fromUndefinedOr(ingredient.parLevel)
    const firstNeed = Option.fromUndefinedOr(need.get(ingredient.id))

    const firstStock = Option.fromUndefinedOr(
      stock.find((s) => s.ingredientId === ingredient.id)?.quantity
    )

    const unit = Option.firstSomeOf([par, firstNeed, firstStock])

    return Option.match(unit, {
      onNone: () => [],
      onSome: (u) => {
        const available = stock
          .filter((s) => s.ingredientId === ingredient.id)
          .reduce(
            (sum, s) =>
              sum + Option.match(inUnit(s.quantity, u, ingredient.measurement), {
                onNone: () => 0,
                onSome: amountOf
              }),
            0
          )

        const needed = Option.match(
          Option.flatMap(firstNeed, (n) => inUnit(n, u, ingredient.measurement)),
          { onNone: () => 0, onSome: amountOf }
        )

        const endOfWeek = available - needed

        const parAmount = Option.match(par, {
          onNone: () => 0,
          onSome: (p) => (isSameUnit(p, u) ? amountOf(p) : 0)
        })

        const tier: DepletionTier | null =
          available < parAmount || (parAmount === 0 && available === 0 && needed > 0)
            ? "low-now"
            : endOfWeek < 0
              ? "low-during-week"
              : parAmount > 0 && endOfWeek < parAmount
                ? "low-after-week"
                : null

        return tier === null
          ? []
          : [
              {
                ingredientId: ingredient.id,
                tier,
                available: withAmount(u, available),
                projected: withAmount(u, Math.max(0, endOfWeek)),
                needed: withAmount(u, needed)
              }
            ]
      }
    })
  })

  return projections.toSorted((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier])
}

export const addDays = (date: DateISO, days: number): DateISO => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)

  return makeDateISO(d.toISOString().slice(0, 10))
}

export const orderByDateFor = (mealDate: DateISO, leadDays: LeadTimeDays): DateISO =>
  addDays(mealDate, -leadDays)

export const leadDaysFor = (method: AcquisitionMethod): LeadTimeDays =>
  AcquisitionMethod.match(method, {
    Delivery: (delivery) => delivery.leadTimeDays,
    WalkUp: () => makeLeadTimeDays(0),
    SelfSourced: () => makeLeadTimeDays(0)
  })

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
  OrderState.match(order.state, {
    Proposed: () => false,
    Placed: (placed) => placed.eta !== undefined && placed.eta > mealDate,
    Arrived: () => false
  })

