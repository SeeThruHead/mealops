import { Effect } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/unstable/http"
import type { HttpServerRequest } from "effect/unstable/http"
import { Db } from "@mealops/db"
import type { PlanInput, Profile } from "@mealops/domain"

const today = (): string => new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" })

const json = (body: unknown, status = 200) => HttpServerResponse.jsonUnsafe(body, { status })

const readJson = (request: HttpServerRequest.HttpServerRequest): Effect.Effect<any> =>
  Effect.promise(async () => {
    const web = request.source as Request
    return web.json()
  })

const idParam = Effect.gen(function* () {
  const ctx = yield* HttpRouter.RouteContext
  return Number(ctx.params.id)
})

export const ApiRoutes = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const db = yield* Db

    yield* router.add("GET", "/api/health", json({ ok: true }))

    // -- profile / targets ---------------------------------------------------
    yield* router.add("GET", "/api/profile", Effect.sync(() => json(db.getProfile())))
    yield* router.add("PUT", "/api/profile", (request) =>
      readJson(request).pipe(Effect.map((body: Partial<Profile>) => json(db.updateProfile(body))))
    )

    // -- plans ---------------------------------------------------------------
    yield* router.add("GET", "/api/plans", Effect.sync(() => json(db.listPlans())))
    yield* router.add(
      "GET",
      "/api/plans/current",
      Effect.sync(() => {
        const plan = db.currentPlan(today())
        return plan ? json(plan) : json({ error: "no current plan" }, 404)
      })
    )
    yield* router.add("GET", "/api/plans/:id", idParam.pipe(
      Effect.map((id) => {
        const plan = db.getPlan(id)
        return plan ? json(plan) : json({ error: "not found" }, 404)
      })
    ))
    yield* router.add("POST", "/api/plans", (request) =>
      readJson(request).pipe(Effect.map((body: PlanInput) => json(db.createPlan(body), 201)))
    )
    yield* router.add("PATCH", "/api/plans/:id", (request) =>
      Effect.gen(function* () {
        const id = yield* idParam
        const body = yield* readJson(request)
        if (typeof body.status === "string") db.setPlanStatus(id, body.status)
        return json(db.getPlan(id))
      })
    )

    // -- day view (what do I eat/do today) ------------------------------------
    yield* router.add("GET", "/api/today", Effect.sync(() => json(db.daySummary(today()))))
    yield* router.add("GET", "/api/day/:date", Effect.gen(function* () {
      const ctx = yield* HttpRouter.RouteContext
      return json(db.daySummary(String(ctx.params.date)))
    }))

    // -- meal / order / task updates ------------------------------------------
    yield* router.add("PATCH", "/api/meals/:id", (request) =>
      Effect.gen(function* () {
        const id = yield* idParam
        const body = yield* readJson(request)
        if (typeof body.eaten === "boolean") db.setMealEaten(id, body.eaten)
        return json({ ok: true })
      })
    )
    yield* router.add("PATCH", "/api/orders/:id", (request) =>
      Effect.gen(function* () {
        const id = yield* idParam
        const body = yield* readJson(request)
        db.updateOrder(id, body)
        return json({ ok: true })
      })
    )
    yield* router.add("PATCH", "/api/tasks/:id", (request) =>
      Effect.gen(function* () {
        const id = yield* idParam
        const body = yield* readJson(request)
        if (typeof body.done === "boolean") db.setTaskDone(id, body.done)
        return json({ ok: true })
      })
    )

    // -- weights ---------------------------------------------------------------
    yield* router.add("GET", "/api/weights", Effect.sync(() => json(db.listWeights())))
    yield* router.add("POST", "/api/weights", (request) =>
      readJson(request).pipe(
        Effect.map((body) => json(db.addWeight(body.date ?? today(), body.weightLb, body.note ?? ""), 201))
      )
    )
  })
)
