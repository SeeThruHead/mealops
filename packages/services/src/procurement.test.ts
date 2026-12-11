import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import { OrderState, type Ingredient, type Quantity, type Recipe, type StockHolding, type Vendor, type WeekPlan } from "@mealops/domain/entities"
import {
  makeCount,
  makeDateISO,
  makeGrams,
  makeHouseholdId,
  makeMillilitres,
  makeIngredientId,
  makeLeadTimeDays,
  makeVendorId,
  makeMealId,
  makePlanId,
  makePortionCount,
  makeRecipeId,
  makeStockItemId,
  makeWeekStart,
  type LeadTimeDays
} from "@mealops/domain/primitives"
import { Pantry, pantryLive } from "./pantry.ts"
import { Procurement, procurementLive } from "./procurement.ts"
import {
  householdRepoInMemory,
  ingredientRepoInMemory,
  vendorRepoInMemory,
  planRepoInMemory,
  recipeRepoInMemory,
  stockRepoInMemory
} from "./repos.ts"

const grams = (n: number): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })

const vendors: ReadonlyArray<Vendor> = [
  { id: makeVendorId("voila"), name: "Voilà", method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2) } },
  { id: makeVendorId("fishmonger"), name: "Fishmonger", method: { _tag: "WalkUp" } }
]

const ingredients: ReadonlyArray<Ingredient> = [
  {
    id: makeIngredientId("i-rice"),
    name: "Jasmine rice",
    defaultLocation: "pantry",
    preferredVendor: makeVendorId("voila")
  },
  {
    id: makeIngredientId("i-salmon"),
    name: "Salmon fillet",
    defaultLocation: "fridge",
    preferredVendor: makeVendorId("fishmonger")
  }
]

const salmonRice: Recipe = {
  id: makeRecipeId("r-salmon"),
  name: "Salmon, rice, veg",
  servings: makePortionCount(1),
  ingredients: [
    { ingredientId: makeIngredientId("i-salmon"), quantity: grams(200) },
    { ingredientId: makeIngredientId("i-rice"), quantity: grams(150) }
  ],
  steps: ["Cook."],
  tags: []
}

const stock: ReadonlyArray<StockHolding> = [
  {
    _tag: "IngredientStock",
    id: makeStockItemId("s-rice"),
    ingredientId: makeIngredientId("i-rice"),
    location: "pantry",
    quantity: grams(100)
  }
]

const plan: WeekPlan = {
  id: makePlanId("p-1"),
  weekStart: makeWeekStart("2026-07-19"),
  status: "active",
  theme: "test",
  items: [
    {
      _tag: "Cook" as const,
      id: makeMealId("m-salmon"),
      date: makeDateISO("2026-07-22"),
      slot: "dinner",
      recipeId: salmonRice.id,
      cookKind: "cook",
      portions: makePortionCount(1),
      state: { _tag: "Planned" }
    }
  ],
  orders: []
}

const layer = Layer.mergeAll(procurementLive, pantryLive).pipe(
  Layer.provide(
    Layer.mergeAll(
      householdRepoInMemory(),
      vendorRepoInMemory(vendors),
      stockRepoInMemory(stock),
      planRepoInMemory([plan]),
      recipeRepoInMemory([salmonRice]),
      ingredientRepoInMemory(ingredients)
    )
  )
)

const run = <A, E>(program: Effect.Effect<A, E, Procurement | Pantry>): Promise<A> =>
  Effect.runPromise(Effect.orDie(program.pipe(Effect.provide(layer))))

describe("Procurement", () => {
  it("proposes per-vendor orders net of pantry, with lead-time order-by dates", async () => {
    const updated = await run(
      Effect.gen(function* () {
        const proc = yield* Procurement

        return yield* proc.proposeOrders(plan.id, makeDateISO("2026-07-19"))
      })
    )

    expect(updated.orders).toHaveLength(2)
    const voila = updated.orders.find((o) => o.vendor === "voila")
    const fish = updated.orders.find((o) => o.vendor === "fishmonger")

    if (!voila || !fish) throw new Error("expected voila and fishmonger orders")

    expect(voila.items.at(0)?.quantity).toEqual(grams(50))
    expect(voila.orderBy).toBe("2026-07-20")

    expect(fish.items.at(0)?.quantity).toEqual(grams(200))
    expect(fish.orderBy).toBe("2026-07-22")
  })

  it("arrival turns order items into stock at default locations", async () => {
    const { fridge, pantry } = await run(
      Effect.gen(function* () {
        const proc = yield* Procurement
        const pantrySvc = yield* Pantry
        const withOrders = yield* proc.proposeOrders(plan.id, makeDateISO("2026-07-19"))
        const fish = withOrders.orders.find((o) => o.vendor === "fishmonger")

        if (!fish) throw new Error("expected fishmonger order")
        yield* proc.markPlaced(plan.id, fish.id)
        yield* proc.recordArrival(plan.id, fish.id, makeDateISO("2026-07-22"))

        return {
          fridge: yield* pantrySvc.inLocation("fridge"),
          pantry: yield* pantrySvc.inLocation("pantry")
        }
      })
    )

    expect(fridge.some((s) => s.ingredientId === "i-salmon")).toBe(true)
    expect(pantry.some((s) => s.ingredientId === "i-rice")).toBe(true)
  })

  it("refuses to re-arrive an arrived order", async () => {
    const miss = await run(
      Effect.gen(function* () {
        const proc = yield* Procurement
        const withOrders = yield* proc.proposeOrders(plan.id, makeDateISO("2026-07-19"))
        const fish = withOrders.orders.find((o) => o.vendor === "fishmonger")

        if (!fish) throw new Error("expected fishmonger order")
        yield* proc.markPlaced(plan.id, fish.id)
        yield* proc.recordArrival(plan.id, fish.id, makeDateISO("2026-07-22"))

        return yield* proc.recordArrival(plan.id, fish.id, makeDateISO("2026-07-23")).pipe(Effect.flip)
      })
    )

    expect(miss._tag).toBe("OrderAlreadyArrived")
  })

  it("flags orders whose ETA lands after the needed-by date", async () => {
    const slipped = await run(
      Effect.gen(function* () {
        const proc = yield* Procurement
        const withOrders = yield* proc.proposeOrders(plan.id, makeDateISO("2026-07-19"))
        const voila = withOrders.orders.find((o) => o.vendor === "voila")

        if (!voila) throw new Error("expected voila order")

        yield* proc.markPlaced(plan.id, voila.id, makeDateISO("2026-07-24"))

        return yield* proc.slippedOrders(plan.id)
      })
    )

    expect(slipped).toHaveLength(1)
    expect(slipped.at(0)?.vendor).toBe("voila")
  })
})

describe("procurement economics", () => {
  const economicVendors: ReadonlyArray<Vendor> = [
    {
      id: makeVendorId("voila"),
      name: "Voilà",
      method: { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(2), foldBelow: makeCount(3) }
    },
    { id: makeVendorId("loblaws"), name: "Loblaws", method: { _tag: "WalkUp" } }
  ]

  const economicIngredients: ReadonlyArray<Ingredient> = [
    {
      id: makeIngredientId("i-rice"),
      name: "Jasmine rice",
      defaultLocation: "pantry",
      preferredVendor: makeVendorId("voila")
    },
    {
      id: makeIngredientId("i-soy"),
      name: "Soy sauce",
      defaultLocation: "pantry",
      preferredVendor: makeVendorId("loblaws"),
      parLevel: { _tag: "Volume", millilitres: makeMillilitres(500) }
    }
  ]

  const soyStock: ReadonlyArray<StockHolding> = [
    {
      _tag: "IngredientStock",
      id: makeStockItemId("s-soy"),
      ingredientId: makeIngredientId("i-soy"),
      location: "pantry",
      quantity: { _tag: "Volume", millilitres: makeMillilitres(200) }
    }
  ]

  const economicLayer = Layer.mergeAll(procurementLive, pantryLive).pipe(
    Layer.provide(
      Layer.mergeAll(
        householdRepoInMemory({
          id: makeHouseholdId("h-1"),
          members: [],
          defaultStore: makeVendorId("loblaws")
        }),
        vendorRepoInMemory(economicVendors),
        stockRepoInMemory(soyStock),
        planRepoInMemory([plan]),
        recipeRepoInMemory([salmonRice]),
        ingredientRepoInMemory(economicIngredients)
      )
    )
  )

  it("folds sub-threshold delivery orders into the default store trip and restocks pars", async () => {
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const procurement = yield* Procurement

        return yield* procurement.proposeOrders(plan.id, makeDateISO("2026-07-19"))
      }).pipe(Effect.provide(economicLayer), Effect.orDie)
    )

    const proposed = result.orders.filter((o) => OrderState.isAnyOf(["Proposed"])(o.state))
    expect(proposed.map((o) => o.vendor)).toEqual(["loblaws"])
    const trip = proposed[0]

    if (trip === undefined) throw new Error("expected a trip order")
    const riceLine = trip.items.find((i) => i.ingredientId === "i-rice")
    expect(riceLine?.quantity).toEqual(grams(150))
    const soyLine = trip.items.find((i) => i.ingredientId === "i-soy")
    expect(soyLine?.note).toBe("restock to par")
    expect(soyLine?.quantity).toEqual({ _tag: "Volume", millilitres: 300 })
  })
})
