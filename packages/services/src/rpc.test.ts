import { Effect, Layer } from "effect"
import { RpcTest, type RpcClient, type RpcGroup } from "effect/unstable/rpc"
import { describe, expect, it } from "vitest"
import type { WeekPlan } from "@mealops/domain/entities"
import {
  makeDateISO,
  makeGrams,
  makeIngredientId,
  makeKcal,
  makePlanId,
  makeProteinGrams,
  makeStockItemId,
  makeVendorId,
  makeWeekStart
} from "@mealops/domain/primitives"
import { MealOpsRpcs, rpcHandlers } from "./rpc.ts"
import { guidanceLive, guidanceRepoInMemory, defaultGuidance } from "./guidance.ts"
import { planningLive } from "./planning.ts"
import { pantryLive } from "./pantry.ts"
import { forecastLive } from "./forecast.ts"
import { appearanceLive, appearanceRepoInMemory } from "./appearance.ts"
import { kitchenLive } from "./kitchen.ts"
import { procurementLive } from "./procurement.ts"
import { recipeCatalogLive, journalLive, householdLive, vendorsLive } from "./catalog.ts"
import {
  householdRepoInMemory,
  vendorRepoInMemory,
  ingredientRepoInMemory,
  journalRepoInMemory,
  planRepoInMemory,
  recipeRepoInMemory,
  stockRepoInMemory
} from "./repos.ts"

const emptyWeek: WeekPlan = {
  id: makePlanId("p-1"),
  weekStart: makeWeekStart("2026-07-19"),
  status: "draft",
  theme: "rpc test",
  meals: [],
  tasks: [],
  orders: []
}

const testLayer = rpcHandlers.pipe(
  Layer.provide(
    Layer.mergeAll(
      appearanceLive,
      guidanceLive,
      planningLive,
      pantryLive,
      forecastLive,
      kitchenLive,
      procurementLive,
      recipeCatalogLive,
      vendorsLive,
      journalLive,
      householdLive
    )
  ),
  Layer.provide(
    Layer.mergeAll(
      appearanceRepoInMemory(),
      guidanceRepoInMemory(),
      stockRepoInMemory(),
      planRepoInMemory(),
      recipeRepoInMemory(),
      ingredientRepoInMemory([
        {
          id: makeIngredientId("i-rice"),
          name: "Jasmine rice",
          defaultLocation: "pantry",
          category: "grain",
          preferredVendor: makeVendorId("voila"),
          parLevel: { _tag: "Mass", grams: makeGrams(3000) }
        }
      ]),
      journalRepoInMemory(),
      householdRepoInMemory(),
      vendorRepoInMemory()
    )
  )
)

type Client = RpcClient.RpcClient<typeof MealOpsRpcs extends RpcGroup.RpcGroup<infer Rpcs> ? Rpcs : never>

const run = <A, E>(program: (client: Client) => Effect.Effect<A, E>): Promise<A> =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* RpcTest.makeClient(MealOpsRpcs)
        return yield* program(client)
      })
    ).pipe(Effect.provide(testLayer)) as Effect.Effect<A, never>
  )

describe("MealOpsRpcs handlers (in-memory transport)", () => {
  it("guidance round-trips: defaults first, then the saved value", async () => {
    const result = await run((c) =>
      Effect.gen(function* () {
        const fresh = yield* c.guidanceRead()
        const saved = yield* c.guidanceUpdate({
          value: { calorieTarget: makeKcal(1800), proteinTarget: makeProteinGrams(140), guidance: "heart health" }
        })
        const readBack = yield* c.guidanceRead()
        return { fresh, saved, readBack }
      })
    )
    expect(result.fresh).toEqual(defaultGuidance)
    expect(result.readBack).toEqual(result.saved)
    expect(result.readBack.calorieTarget).toBe(1800)
  })

  it("maps NoCurrentPlan onto RpcFailure", async () => {
    const failure = await run((c) => c.planFor({ date: makeDateISO("2026-07-20") }).pipe(Effect.flip))
    expect(failure._tag).toBe("RpcFailure")
    expect((failure as { reason: string }).reason).toBe("NoCurrentPlan")
  })

  it("maps WeekAlreadyPlanned onto RpcFailure when redrafting an active week", async () => {
    const failure = await run((c) =>
      Effect.gen(function* () {
        yield* c.planDraft({ plan: emptyWeek })
        yield* c.planActivate({ planId: emptyWeek.id })
        return yield* c.planDraft({ plan: { ...emptyWeek, id: makePlanId("p-2") } }).pipe(Effect.flip)
      })
    )
    expect(failure._tag).toBe("RpcFailure")
    expect((failure as { reason: string }).reason).toBe("WeekAlreadyPlanned")
  })

  it("maps StockNotFound onto RpcFailure for a bogus transform source", async () => {
    const failure = await run((c) =>
      c.pantryTransform({ sourceId: makeStockItemId("s-ghost"), products: [] }).pipe(Effect.flip)
    )
    expect(failure._tag).toBe("RpcFailure")
    expect((failure as { reason: string }).reason).toBe("StockNotFound")
    expect((failure as { detail?: string }).detail).toContain("s-ghost")
  })

  it("pantryForecast reports an empty par staple as low-now", async () => {
    const lines = await run((c) => c.pantryForecast({ date: makeDateISO("2026-07-20") }))
    expect(lines).toHaveLength(1)
    expect(lines[0].name).toBe("Jasmine rice")
    expect(lines[0].tier).toBe("low-now")
  })
})
