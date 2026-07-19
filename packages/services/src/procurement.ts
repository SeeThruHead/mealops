import { withSpans } from "./tracing.ts"
import { Context, Data, Effect, Layer } from "effect"
import type {
  OrderItem,
  Quantity,
  IngredientStock,
  VendorOrder,
  WeekPlan
} from "@mealops/domain/entities"
import type { DateISO, OrderId, PlanId, VendorId } from "@mealops/domain/primitives"
import { makeOrderId, makeStockItemId } from "@mealops/domain/primitives"
import { leadDaysFor, orderByDateFor } from "@mealops/domain/rules"
import {
  IngredientRepo,
  PlanNotFound,
  PlanRepo,
  RecipeRepo,
  StockRepo,
  VendorRepo
} from "./repos.ts"

export class OrderNotFound extends Data.TaggedError("OrderNotFound")<{
  readonly planId: PlanId
  readonly orderId: OrderId
}> {}

export class OrderAlreadyArrived extends Data.TaggedError("OrderAlreadyArrived")<{
  readonly orderId: OrderId
  readonly on: DateISO
}> {}

const amountOf = (q: Quantity): number =>
  q._tag === "Mass" ? q.grams : q._tag === "Volume" ? q.millilitres : q.count

const scaled = (q: Quantity, factor: number): Quantity =>
  q._tag === "Mass"
    ? { ...q, grams: (q.grams * factor) as never }
    : q._tag === "Volume"
      ? { ...q, millilitres: (q.millilitres * factor) as never }
      : { ...q, count: Math.ceil(q.count * factor) as never }

const plus = (q: Quantity, n: number): Quantity =>
  q._tag === "Mass"
    ? { ...q, grams: (q.grams + n) as never }
    : q._tag === "Volume"
      ? { ...q, millilitres: (q.millilitres + n) as never }
      : { ...q, count: Math.ceil(q.count + n) as never }

const minus = (q: Quantity, n: number): Quantity =>
  q._tag === "Mass"
    ? { ...q, grams: Math.max(0, q.grams - n) as never }
    : q._tag === "Volume"
      ? { ...q, millilitres: Math.max(0, q.millilitres - n) as never }
      : { ...q, count: Math.max(0, Math.ceil(q.count - n)) as never }

/**
 * ProcurementService — turns "what the week needs" minus "what the pantry has"
 * into per-vendor orders with order-by dates computed from lead times.
 */
export interface ProcurementApi {
  /**
   * Derive proposed orders for every uncooked meal on/after `today`.
   * Replaces existing PROPOSED orders on the plan; placed/arrived stay put.
   */
  readonly proposeOrders: (
    planId: PlanId,
    today: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound>

  readonly markPlaced: (
    planId: PlanId,
    orderId: OrderId,
    eta?: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound | OrderNotFound>

  /** Delivery intake: order becomes stock at each ingredient's default location. */
  readonly recordArrival: (
    planId: PlanId,
    orderId: OrderId,
    arrivedOn: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound | OrderNotFound | OrderAlreadyArrived>

  /** Orders whose ETA lands after the day their goods were needed. */
  readonly slippedOrders: (
    planId: PlanId
  ) => Effect.Effect<ReadonlyArray<VendorOrder>, PlanNotFound>
}

export class Procurement extends Context.Service<Procurement, ProcurementApi>()(
  "mealops/Procurement"
) {}

const addDaysRaw = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export const procurementLive: Layer.Layer<
  Procurement,
  never,
  PlanRepo | RecipeRepo | StockRepo | IngredientRepo | VendorRepo
> = Layer.effect(Procurement)(
  Effect.gen(function* () {
    const planRepo = yield* PlanRepo
    const recipeRepo = yield* RecipeRepo
    const stockRepo = yield* StockRepo
    const ingredientRepo = yield* IngredientRepo
    const vendorRepo = yield* VendorRepo

    return withSpans("Procurement", {
      proposeOrders: (planId, today) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          const stock = yield* stockRepo.all()
          const catalog = new Map((yield* ingredientRepo.all()).map((i) => [i.id, i]))

          // total need per ingredient across future, uncooked meals; track earliest meal date
          const needs = new Map<string, { qty: Quantity; earliest: DateISO }>()
          for (const meal of plan.meals) {
            if (meal.state._tag === "Cooked" || meal.date < today || meal.cookKind === "reheat") continue
            const recipe = yield* recipeRepo
              .get(meal.recipeId)
              .pipe(Effect.orElseSucceed(() => null))
            if (!recipe) continue
            const factor = meal.portions / recipe.servings
            for (const line of recipe.ingredients) {
              const need = scaled(line.quantity, factor)
              const existing = needs.get(line.ingredientId)
              if (!existing) {
                needs.set(line.ingredientId, { qty: need, earliest: meal.date })
              } else if (existing.qty._tag === need._tag) {
                needs.set(line.ingredientId, {
                  qty: plus(existing.qty, amountOf(need)),
                  earliest: existing.earliest < meal.date ? existing.earliest : meal.date
                })
              }
            }
          }

          // net out pantry holdings
          const shortfalls = new Map<string, { qty: Quantity; earliest: DateISO }>()
          for (const [ingredientId, need] of needs) {
            const onHand = stock
              .filter(
                (s): s is IngredientStock =>
                  s._tag === "IngredientStock" &&
                  s.ingredientId === ingredientId &&
                  s.quantity._tag === need.qty._tag
              )
              .reduce((sum, s) => sum + amountOf(s.quantity), 0)
            const net = minus(need.qty, onHand)
            if (amountOf(net) > 0) shortfalls.set(ingredientId, { qty: net, earliest: need.earliest })
          }

          // group by vendor with order-by from the earliest meal that needs the goods;
          // ingredients with no preferred vendor are ambient — nothing to order from anyone
          const vendors = new Map((yield* vendorRepo.all()).map((v) => [v.id, v]))
          const byVendor = new Map<VendorId, { items: Array<OrderItem>; orderBy: DateISO }>()
          for (const [ingredientId, shortfall] of shortfalls) {
            const meta = catalog.get(ingredientId as never)
            const vendor = meta?.preferredVendor !== undefined ? vendors.get(meta.preferredVendor) : undefined
            if (!vendor) continue
            const orderBy = orderByDateFor(shortfall.earliest, leadDaysFor(vendor.method))
            const entry = byVendor.get(vendor.id) ?? { items: [], orderBy }
            entry.items.push({
              ingredientId: ingredientId as never,
              quantity: shortfall.qty,
              received: false
            })
            if (orderBy < entry.orderBy) entry.orderBy = orderBy
            byVendor.set(vendor.id, entry)
          }

          const kept = plan.orders.filter((o) => o.state._tag !== "Proposed")
          const proposed: Array<VendorOrder> = [...byVendor].map(([vendor, o]) => ({
            id: makeOrderId(`order-${planId}-${vendor}`),
            vendor,
            state: { _tag: "Proposed" },
            orderBy: o.orderBy,
            items: o.items
          }))

          return yield* planRepo.upsert({ ...plan, orders: [...kept, ...proposed] })
        }),

      markPlaced: (planId, orderId, eta) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          if (!plan.orders.some((o) => o.id === orderId)) {
            return yield* new OrderNotFound({ planId, orderId })
          }
          return yield* planRepo.upsert({
            ...plan,
            orders: plan.orders.map((o) =>
              o.id === orderId
                ? { ...o, state: { _tag: "Placed" as const, ...(eta !== undefined ? { eta } : {}) } }
                : o
            )
          })
        }),

      recordArrival: (planId, orderId, arrivedOn) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          const order = plan.orders.find((o) => o.id === orderId)
          if (!order) return yield* new OrderNotFound({ planId, orderId })
          if (order.state._tag === "Arrived") {
            return yield* new OrderAlreadyArrived({ orderId, on: order.state.on })
          }
          for (const item of order.items) {
            const meta = yield* ingredientRepo
              .get(item.ingredientId)
              .pipe(Effect.orElseSucceed(() => null))
            const stockItem: IngredientStock = {
              _tag: "IngredientStock",
              id: makeStockItemId(`arrived-${orderId}-${item.ingredientId}`),
              ingredientId: item.ingredientId,
              location: meta?.defaultLocation ?? "pantry",
              quantity: item.quantity,
              eatMeDown: false
            }
            yield* stockRepo.upsert(stockItem)
          }
          return yield* planRepo.upsert({
            ...plan,
            orders: plan.orders.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    state: { _tag: "Arrived" as const, on: arrivedOn },
                    items: o.items.map((i) => ({ ...i, received: true }))
                  }
                : o
            )
          })
        }),

      slippedOrders: (planId) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          const vendors = new Map((yield* vendorRepo.all()).map((v) => [v.id, v]))
          return plan.orders.filter((o) => {
            if (o.state._tag !== "Placed" || o.state.eta === undefined) return false
            const method = vendors.get(o.vendor)?.method
            if (method === undefined) return false
            const neededBy = addDaysRaw(o.orderBy, leadDaysFor(method))
            return o.state.eta > neededBy
          })
        })
    } satisfies ProcurementApi)
  })
)
