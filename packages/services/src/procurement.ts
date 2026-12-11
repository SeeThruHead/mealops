import { Context, Data, Effect, Layer, Option } from "effect"
import {
  AcquisitionMethod,
  CookState,
  IngredientStock,
  OrderState,
  Quantity,
  type MeasurementProfile,
  type OrderItem,
  type VendorOrder,
  type WeekPlan
} from "@mealops/domain/entities"

interface Need {
  readonly qty: Quantity
  readonly earliest: DateISO
}

interface VendorEntry {
  readonly items: ReadonlyArray<OrderItem>
  readonly orderBy: DateISO
}

import type { DateISO, IngredientId, OrderId, PlanId, VendorId } from "@mealops/domain/primitives"
import { makeOrderId, makeStockItemId } from "@mealops/domain/primitives"
import { cooksOf } from "@mealops/domain/entities"
import { amountOf, convertQuantity, isSameUnit, leadDaysFor, orderByDateFor, withAmount } from "@mealops/domain/rules"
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

const wholeForPieces = (q: Quantity, amount: number): number =>
  Quantity.match(q, {
    Mass: () => amount,
    Volume: () => amount,
    Pieces: () => Math.ceil(amount)
  })

const scaled = (q: Quantity, factor: number): Quantity =>
  withAmount(q, wholeForPieces(q, amountOf(q) * factor))

const plus = (q: Quantity, n: number): Quantity =>
  withAmount(q, wholeForPieces(q, amountOf(q) + n))

const minus = (q: Quantity, n: number): Quantity =>
  withAmount(q, Math.max(0, wholeForPieces(q, amountOf(q) - n)))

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

          const onHandIn = (ingredientId: IngredientId, unit: Quantity, profile: Option.Option<MeasurementProfile>) =>
            stock
              .filter((s) => s.ingredientId === ingredientId)
              .reduce(
                (sum, s) =>
                  sum +
                  Option.match(
                    isSameUnit(s.quantity, unit)
                      ? Option.some(s.quantity)
                      : convertQuantity(s.quantity, unit._tag, profile),
                    { onNone: () => 0, onSome: amountOf }
                  ),
                0
              )

          const profileOf = (ingredientId: IngredientId) =>
            Option.fromUndefinedOr(catalog.get(ingredientId)?.measurement)

          const cookable = cooksOf(plan.items).filter(
            (m) => !CookState.isAnyOf(["Cooked"])(m.state) && m.date >= today && m.cookKind !== "reheat"
          )

          const lines = (yield* Effect.forEach(cookable, (meal) =>
            recipeRepo.get(meal.recipeId).pipe(
              Effect.orElseSucceed(() => null),
              Effect.map((recipe) =>
                recipe === null
                  ? []
                  : recipe.ingredients.map((line) => ({
                      ingredientId: line.ingredientId,
                      need: scaled(line.quantity, meal.portions / recipe.servings),
                      date: meal.date
                    }))
              )
            )
          )).flat()

          const needs = lines.reduce((acc: ReadonlyMap<IngredientId, Need>, line) => {
            const existing = acc.get(line.ingredientId)

            const merged: Option.Option<Need> =
              existing === undefined
                ? Option.some({ qty: line.need, earliest: line.date })
                : Option.map(
                    isSameUnit(existing.qty, line.need)
                      ? Option.some(line.need)
                      : convertQuantity(line.need, existing.qty._tag, profileOf(line.ingredientId)),
                    (addable) => ({
                      qty: plus(existing.qty, amountOf(addable)),
                      earliest: existing.earliest < line.date ? existing.earliest : line.date
                    })
                  )

            return Option.match(merged, {
              onNone: () => acc,
              onSome: (n) => new Map([...acc, [line.ingredientId, n]])
            })
          }, new Map<IngredientId, Need>())

          const shortfalls = [...needs].flatMap(([ingredientId, need]) => {
            const net = minus(need.qty, onHandIn(ingredientId, need.qty, profileOf(ingredientId)))

            return amountOf(net) > 0
              ? [[ingredientId, { qty: net, earliest: need.earliest }] as const]
              : []
          })

          const vendors = new Map((yield* vendorRepo.all()).map((v) => [v.id, v]))

          const byVendor = shortfalls.reduce(
            (acc: ReadonlyMap<VendorId, VendorEntry>, [ingredientId, shortfall]) => {
              const preferred = catalog.get(ingredientId)?.preferredVendor
              const vendor = preferred === undefined ? undefined : vendors.get(preferred)

              if (vendor === undefined) return acc
              const orderBy = orderByDateFor(shortfall.earliest, leadDaysFor(vendor.method))
              const entry = acc.get(vendor.id) ?? { items: [], orderBy }

              return new Map([
                ...acc,
                [
                  vendor.id,
                  {
                    items: [...entry.items, { ingredientId, quantity: shortfall.qty, received: false }],
                    orderBy: orderBy < entry.orderBy ? orderBy : entry.orderBy
                  }
                ]
              ])
            },
            new Map<VendorId, VendorEntry>()
          )

          const household = yield* householdRepo.get().pipe(Effect.orElseSucceed(() => null))
          const store = household?.defaultStore
          const storeVendor = store === undefined ? undefined : vendors.get(store)

          const foldsIntoTrip = (vendorId: VendorId, entry: VendorEntry, storeId: VendorId) => {
            const method = vendors.get(vendorId)?.method

            if (vendorId === storeId || method === undefined) return false

            return AcquisitionMethod.match(method, {
              Delivery: (delivery) => delivery.foldBelow !== undefined && entry.items.length < delivery.foldBelow,
              WalkUp: () => false,
              SelfSourced: () => false
            })
          }

          const parTopUps = (storeId: VendorId, current: ReadonlyMap<VendorId, VendorEntry>) => {
            const ordered = new Set(
              [...current.values()].flatMap((o) => o.items.map((i) => i.ingredientId))
            )

            return [...catalog.values()].flatMap((meta): ReadonlyArray<OrderItem> => {
              const par = meta.parLevel
              const skip = par === undefined || ordered.has(meta.id)
              const gap = skip ? 0 : amountOf(par) - onHandIn(meta.id, par, Option.fromUndefinedOr(meta.measurement))

              return skip || par === undefined || gap <= 0
                ? []
                : [
                    {
                      ingredientId: meta.id,
                      quantity: withAmount(par, wholeForPieces(par, gap)),
                      note: "restock to par",
                      received: false
                    }
                  ]
            })
          }

          const withStoreTrip = (storeId: VendorId): ReadonlyMap<VendorId, VendorEntry> => {
            const entries = [...byVendor]
            const folded = entries.filter(([id, e]) => foldsIntoTrip(id, e, storeId))
            const standalone = entries.filter(([id, e]) => !foldsIntoTrip(id, e, storeId) && id !== storeId)

            const seed = byVendor.get(storeId) ?? {
              items: [],
              orderBy: folded.at(0)?.[1].orderBy ?? today
            }

            const trip = folded.reduce(
              (acc: VendorEntry, [, e]) => ({
                items: [...acc.items, ...e.items],
                orderBy: e.orderBy < acc.orderBy ? e.orderBy : acc.orderBy
              }),
              seed
            )

            const merged = new Map<VendorId, VendorEntry>([...standalone, [storeId, trip]])
            const topUps = parTopUps(storeId, merged)
            const final = { items: [...trip.items, ...topUps], orderBy: trip.orderBy }

            return final.items.length === 0
              ? new Map(standalone)
              : new Map([...standalone, [storeId, final]])
          }

          const orders = storeVendor === undefined ? byVendor : withStoreTrip(storeVendor.id)

          const kept = plan.orders.filter((o) => !OrderState.isAnyOf(["Proposed"])(o.state))

          const proposed: Array<VendorOrder> = [...orders].map(([vendor, o]) => ({
            id: makeOrderId(`order-${planId}-${vendor}`),
            vendor,
            state: OrderState.cases.Proposed.make({}),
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
                ? { ...o, state: OrderState.cases.Placed.make(eta !== undefined ? { eta } : {}) }
                : o
            )
          })
        }),

      recordArrival: (planId, orderId, arrivedOn) =>
        Effect.gen(function* () {
          const plan = yield* planRepo.get(planId)
          const order = plan.orders.find((o) => o.id === orderId)

          if (!order) return yield* new OrderNotFound({ planId, orderId })

          if (OrderState.isAnyOf(["Arrived"])(order.state)) {
            return yield* new OrderAlreadyArrived({ orderId, on: order.state.on })
          }

          yield* Effect.forEach(
            order.items,
            (item) =>
              ingredientRepo.get(item.ingredientId).pipe(
                Effect.orElseSucceed(() => null),
                Effect.flatMap((meta) =>
                  stockRepo.upsert(
                    IngredientStock.make({
                      id: makeStockItemId(`arrived-${orderId}-${item.ingredientId}`),
                      ingredientId: item.ingredientId,
                      location: meta?.defaultLocation ?? "pantry",
                      quantity: item.quantity
                    })
                  )
                )
              ),
            { discard: true }
          )

          return yield* planRepo.upsert({
            ...plan,
            orders: plan.orders.map((o) =>
              o.id === orderId
                ? {
                    ...o,
                    state: OrderState.cases.Arrived.make({ on: arrivedOn }),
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
            if (!OrderState.isAnyOf(["Placed"])(o.state) || o.state.eta === undefined) return false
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
