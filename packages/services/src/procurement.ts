import { Context, Data, Effect, Layer } from "effect"
import type {
  OrderItem,
  Quantity,
  IngredientStock,
  VendorOrder,
  WeekPlan
} from "@mealops/domain/entities"
import type { DateISO, IngredientId, OrderId, PlanId, VendorId } from "@mealops/domain/primitives"
import { makeOrderId, makeStockItemId } from "@mealops/domain/primitives"
import { cooksOf } from "@mealops/domain/entities"
import { convertQuantity, leadDaysFor, orderByDateFor, withAmount } from "@mealops/domain/rules"
import {
  HouseholdRepo,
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
  withAmount(q, q._tag === "Pieces" ? Math.ceil(q.count * factor) : amountOf(q) * factor)

const plus = (q: Quantity, n: number): Quantity =>
  withAmount(q, q._tag === "Pieces" ? Math.ceil(q.count + n) : amountOf(q) + n)

const minus = (q: Quantity, n: number): Quantity =>
  withAmount(q, Math.max(0, q._tag === "Pieces" ? Math.ceil(q.count - n) : amountOf(q) - n))

export interface ProcurementApi {

  readonly proposeOrders: (
    planId: PlanId,
    today: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound>

  readonly markPlaced: (
    planId: PlanId,
    orderId: OrderId,
    eta?: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound | OrderNotFound>

  readonly recordArrival: (
    planId: PlanId,
    orderId: OrderId,
    arrivedOn: DateISO
  ) => Effect.Effect<WeekPlan, PlanNotFound | OrderNotFound | OrderAlreadyArrived>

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
  PlanRepo | RecipeRepo | StockRepo | IngredientRepo | VendorRepo | HouseholdRepo
> = Layer.effect(Procurement)(
  Effect.gen(function* () {
    const planRepo = yield* PlanRepo
    const recipeRepo = yield* RecipeRepo
    const stockRepo = yield* StockRepo
    const ingredientRepo = yield* IngredientRepo
    const vendorRepo = yield* VendorRepo
    const householdRepo = yield* HouseholdRepo

    const api = {
      proposeOrders: (planId, today) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          const stock = yield* stockRepo.all()
          const catalog = new Map((yield* ingredientRepo.all()).map((i) => [i.id, i]))

          const needs = new Map<IngredientId, { qty: Quantity; earliest: DateISO }>()
          for (const meal of cooksOf(plan.items)) {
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
              } else {
                const addable =
                  existing.qty._tag === need._tag
                    ? need
                    : convertQuantity(need, existing.qty._tag, catalog.get(line.ingredientId)?.measurement)
                if (addable !== null) {
                  needs.set(line.ingredientId, {
                    qty: plus(existing.qty, amountOf(addable)),
                    earliest: existing.earliest < meal.date ? existing.earliest : meal.date
                  })
                }
              }
            }
          }

          const shortfalls = new Map<IngredientId, { qty: Quantity; earliest: DateISO }>()
          for (const [ingredientId, need] of needs) {
            const profile = catalog.get(ingredientId)?.measurement
            const onHand = stock
              .filter(
                (s): s is IngredientStock =>
                  s._tag === "IngredientStock" && s.ingredientId === ingredientId
              )
              .reduce((sum, s) => {
                const inUnit =
                  s.quantity._tag === need.qty._tag
                    ? s.quantity
                    : convertQuantity(s.quantity, need.qty._tag, profile)
                return inUnit === null ? sum : sum + amountOf(inUnit)
              }, 0)
            const net = minus(need.qty, onHand)
            if (amountOf(net) > 0) shortfalls.set(ingredientId, { qty: net, earliest: need.earliest })
          }

          const vendors = new Map((yield* vendorRepo.all()).map((v) => [v.id, v]))
          const byVendor = new Map<VendorId, { items: Array<OrderItem>; orderBy: DateISO }>()
          for (const [ingredientId, shortfall] of shortfalls) {
            const meta = catalog.get(ingredientId)
            const vendor = meta?.preferredVendor !== undefined ? vendors.get(meta.preferredVendor) : undefined
            if (!vendor) continue
            const orderBy = orderByDateFor(shortfall.earliest, leadDaysFor(vendor.method))
            const entry = byVendor.get(vendor.id) ?? { items: [], orderBy }
            entry.items.push({
              ingredientId,
              quantity: shortfall.qty,
              received: false
            })
            if (orderBy < entry.orderBy) entry.orderBy = orderBy
            byVendor.set(vendor.id, entry)
          }

          const household = yield* householdRepo.get().pipe(Effect.orElseSucceed(() => null))
          const store = household?.defaultStore
          const storeVendor = store !== undefined ? vendors.get(store) : undefined
          if (storeVendor !== undefined) {
            const proposedEntries = Array.from(byVendor.entries())
            for (const [vendorId, order] of proposedEntries) {
              if (vendorId === storeVendor.id) continue
              const method = vendors.get(vendorId)?.method
              if (
                method?._tag !== "Delivery" ||
                method.foldBelow === undefined ||
                order.items.length >= method.foldBelow
              ) {
                continue
              }
              const trip = byVendor.get(storeVendor.id) ?? { items: [], orderBy: order.orderBy }
              trip.items.push(...order.items)
              if (order.orderBy < trip.orderBy) trip.orderBy = order.orderBy
              byVendor.set(storeVendor.id, trip)
              byVendor.delete(vendorId)
            }

            const orderedIds = new Set(
              [...byVendor.values()].flatMap((o) => o.items.map((i) => i.ingredientId))
            )
            for (const meta of catalog.values()) {
              const par = meta.parLevel
              if (par === undefined || orderedIds.has(meta.id)) continue
              const onHand = stock
                .filter(
                  (s): s is IngredientStock =>
                    s._tag === "IngredientStock" && s.ingredientId === meta.id
                )
                .reduce((sum, s) => {
                  const inUnit =
                    s.quantity._tag === par._tag
                      ? s.quantity
                      : convertQuantity(s.quantity, par._tag, meta.measurement)
                  return inUnit === null ? sum : sum + amountOf(inUnit)
                }, 0)
              const gap = amountOf(par) - onHand
              if (gap <= 0) continue
              const trip = byVendor.get(storeVendor.id) ?? { items: [], orderBy: today }
              trip.items.push({
                ingredientId: meta.id,
                quantity: withAmount(par, par._tag === "Pieces" ? Math.ceil(gap) : gap),
                note: "restock to par",
                received: false
              })
              byVendor.set(storeVendor.id, trip)
            }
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
              quantity: item.quantity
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
    } satisfies ProcurementApi
    return {
      proposeOrders: Effect.fn("Procurement.proposeOrders")(api.proposeOrders),
      markPlaced: Effect.fn("Procurement.markPlaced")(api.markPlaced),
      recordArrival: Effect.fn("Procurement.recordArrival")(api.recordArrival),
      slippedOrders: Effect.fn("Procurement.slippedOrders")(api.slippedOrders)
    } satisfies ProcurementApi
  })
)
