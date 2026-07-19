import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { WeekPlan } from "@mealops/domain/entities"
import {
  makeDateISO,
  makeMealId,
  makePlanId,
  makePortionCount,
  makeRecipeId,
  makeTaskId,
  makeWeekStart
} from "@mealops/domain/primitives"
import { Planning, planningLive, type PlanningApi } from "./planning.ts"
import { planRepoInMemory } from "./repos.ts"

const basePlan = (id: string, status: WeekPlan["status"]): WeekPlan => ({
  id: makePlanId(id),
  weekStart: makeWeekStart("2026-07-19"),
  status,
  theme: "test",
  meals: [
    {
      id: makeMealId("m-1"),
      date: makeDateISO("2026-07-21"),
      slot: "dinner",
      recipeId: makeRecipeId("r-wok"),
      cookKind: "cook",
      portions: makePortionCount(1),
      state: { _tag: "Planned" }
    }
  ],
  tasks: [],
  orders: []
})

const run = <A, E>(
  initial: ReadonlyArray<WeekPlan>,
  program: Effect.Effect<A, E, Planning>
): Promise<A> =>
  Effect.runPromise(
    program.pipe(
      Effect.provide(planningLive.pipe(Layer.provide(planRepoInMemory(initial))))
    ).pipe(Effect.orDie)
  )

describe("Planning", () => {
  it("drafting over an active week is refused", async () => {
    const err = await run(
      [basePlan("p-active", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning.draftWeek(basePlan("p-new", "draft")).pipe(Effect.flip)
      })
    )
    expect(err._tag).toBe("WeekAlreadyPlanned")
  })

  it("a fresh draft replaces an old draft for the same week", async () => {
    const plans = await run(
      [{ ...basePlan("p-old", "draft"), theme: "old theme" }],
      Effect.gen(function* () {
        const planning = yield* Planning
        yield* planning.draftWeek({ ...basePlan("p-new", "draft"), theme: "new theme" })
        return yield* planning.allPlans()
      })
    )
    expect(plans).toHaveLength(1)
    expect(plans.at(0)?.theme).toBe("new theme")
    expect(plans.at(0)?.id).toBe("p-old")
  })

  it("activate flips status; planFor prefers active and finds by any date in the week", async () => {
    const found = await run(
      [basePlan("p-1", "draft")],
      Effect.gen(function* () {
        const planning = yield* Planning
        yield* planning.activateWeek(makePlanId("p-1"))
        return yield* planning.planFor(makeDateISO("2026-07-23"))
      })
    )
    expect(found.status).toBe("active")
  })

  it("swapMeal changes the recipe but refuses cooked meals", async () => {
    const result = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        const swapped = yield* planning.swapMeal(makePlanId("p-1"), makeMealId("m-1"), {
          recipeId: makeRecipeId("r-reheat-braise"),
          cookKind: "reheat"
        })
        return swapped.meals.at(0)
      })
    )
    expect(result?.recipeId).toBe("r-reheat-braise")
    expect(result?.cookKind).toBe("reheat")

    const err = await run(
      [
        {
          ...basePlan("p-1", "active"),
          meals: basePlan("p-1", "active").meals.map((m) => ({
            ...m,
            state: { _tag: "Cooked", on: makeDateISO("2026-07-21") }
          }))
        }
      ],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning
          .swapMeal(makePlanId("p-1"), makeMealId("m-1"), { cookKind: "no-cook" })
          .pipe(Effect.flip)
      })
    )
    expect(err._tag).toBe("MealAlreadyHappened")
  })

  it("removeMeal drops the meal but refuses cooked meals", async () => {
    const meals = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        const updated = yield* planning.removeMeal(makePlanId("p-1"), makeMealId("m-1"))
        return updated.meals
      })
    )
    expect(meals).toHaveLength(0)

    const err = await run(
      [
        {
          ...basePlan("p-1", "active"),
          meals: basePlan("p-1", "active").meals.map((m) => ({
            ...m,
            state: { _tag: "Cooked", on: makeDateISO("2026-07-21") }
          }))
        }
      ],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning.removeMeal(makePlanId("p-1"), makeMealId("m-1")).pipe(Effect.flip)
      })
    )
    expect(err._tag).toBe("MealAlreadyHappened")

    const missing = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning.removeMeal(makePlanId("p-1"), makeMealId("m-ghost")).pipe(Effect.flip)
      })
    )
    expect(missing._tag).toBe("MealNotFound")
  })

  it("addTask amends an active plan; invalid amendments are rejected typed", async () => {
    const task = {
      id: makeTaskId("t-new"),
      date: makeDateISO("2026-07-18"),
      title: "Whisk & freeze a pint",
      state: { _tag: "Open" } as const
    }
    const result = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        const withTask = yield* planning.addTask(makePlanId("p-1"), task)
        const dupe = yield* planning.addTask(makePlanId("p-1"), task).pipe(Effect.flip)
        const dangling = yield* planning
          .addTask(makePlanId("p-1"), {
            ...task,
            id: makeTaskId("t-dangling"),
            dependsOn: makeTaskId("t-ghost")
          })
          .pipe(Effect.flip)
        const removed = yield* planning.removeTask(makePlanId("p-1"), makeTaskId("t-new"))
        const missing = yield* planning.removeTask(makePlanId("p-1"), makeTaskId("t-new")).pipe(Effect.flip)
        return { withTask, dupe, dangling, removed, missing }
      })
    )
    expect(result.withTask.tasks.map((t) => t.id)).toEqual(["t-new"])
    expect(result.dupe._tag).toBe("PlanAmendmentRejected")
    expect(result.dangling._tag).toBe("PlanAmendmentRejected")
    expect(result.removed.tasks).toHaveLength(0)
    expect(result.missing._tag).toBe("TaskNotFound")
  })

  it("planFor falls back to the nearest upcoming plan before its week starts", async () => {
    const upcoming = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning.planFor(makeDateISO("2026-07-17"))
      })
    )
    expect(upcoming.id).toBe("p-1")
  })

  it("planFor with no plans is a typed error", async () => {
    const err = await run(
      [],
      Effect.gen(function* () {
        const planning = yield* Planning
        return yield* planning.planFor(makeDateISO("2026-07-23")).pipe(Effect.flip)
      })
    )
    expect(err._tag).toBe("NoCurrentPlan")
  })
})
