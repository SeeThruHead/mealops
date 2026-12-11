import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import type { WeekPlan } from "@mealops/domain/entities"
import { cooksOf, isCookItem, prepsOf } from "@mealops/domain/entities"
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
  items: [
    {
      _tag: "Cook" as const,
      id: makeMealId("m-1"),
      date: makeDateISO("2026-07-21"),
      slot: "dinner",
      recipeId: makeRecipeId("r-wok"),
      cookKind: "cook",
      portions: makePortionCount(1),
      state: { _tag: "Planned" }
    }
  ],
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

        return cooksOf(swapped.items).at(0)
      })
    )

    expect(result?.recipeId).toBe("r-reheat-braise")
    expect(result?.cookKind).toBe("reheat")

    const err = await run(
      [
        {
          ...basePlan("p-1", "active"),
          items: basePlan("p-1", "active").items.map((m) =>
            isCookItem(m) ? { ...m, state: { _tag: "Cooked" as const, on: makeDateISO("2026-07-21") } } : m
          )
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

        return cooksOf(updated.items)
      })
    )

    expect(meals).toHaveLength(0)

    const err = await run(
      [
        {
          ...basePlan("p-1", "active"),
          items: basePlan("p-1", "active").items.map((m) =>
            isCookItem(m) ? { ...m, state: { _tag: "Cooked" as const, on: makeDateISO("2026-07-21") } } : m
          )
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
      _tag: "Prep" as const,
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
        const removed = yield* planning.removeTask(makePlanId("p-1"), makeTaskId("t-new"))
        const missing = yield* planning.removeTask(makePlanId("p-1"), makeTaskId("t-new")).pipe(Effect.flip)

        return { withTask, dupe, removed, missing }
      })
    )

    expect(prepsOf(result.withTask.items).map((t) => t.id)).toEqual(["t-new"])
    expect(result.dupe._tag).toBe("PlanAmendmentRejected")
    expect(prepsOf(result.removed.items)).toHaveLength(0)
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

  it("rescheduling moves an item in place, keeping its id", async () => {
    const moved = await run(
      [basePlan("p-1", "active")],
      Effect.gen(function* () {
        const planning = yield* Planning

        return yield* planning.rescheduleItem(makePlanId("p-1"), "m-1", makeDateISO("2026-07-23"))
      })
    )

    expect(cooksOf(moved.items)).toHaveLength(1)
    expect(cooksOf(moved.items)[0]?.id).toBe("m-1")
    expect(cooksOf(moved.items)[0]?.date).toBe("2026-07-23")
  })

  it("a cooked meal cannot be rescheduled", async () => {
    const cooked = basePlan("p-1", "active")

    const err = await run(
      [
        {
          ...cooked,
          items: cooked.items.map((i) =>
            isCookItem(i) ? { ...i, state: { _tag: "Cooked" as const, on: makeDateISO("2026-07-21") } } : i
          )
        }
      ],
      Effect.gen(function* () {
        const planning = yield* Planning

        return yield* planning
          .rescheduleItem(makePlanId("p-1"), "m-1", makeDateISO("2026-07-23"))
          .pipe(Effect.flip)
      })
    )

    expect(err._tag).toBe("ItemAlreadySettled")
  })

  it("slipping a day pushes it and everything after forward, leaving settled items put", async () => {
    const base = basePlan("p-1", "active")

    const outcome = await run(
      [
        {
          ...base,
          items: [
            ...base.items,
            {
              _tag: "Cook" as const,
              id: makeMealId("m-done"),
              date: makeDateISO("2026-07-22"),
              slot: "lunch" as const,
              recipeId: makeRecipeId("r-wok"),
              cookKind: "cook" as const,
              portions: makePortionCount(1),
              state: { _tag: "Cooked" as const, on: makeDateISO("2026-07-22") }
            },
            {
              _tag: "Prep" as const,
              id: makeTaskId("t-later"),
              date: makeDateISO("2026-07-24"),
              title: "Whisk pints",
              state: { _tag: "Open" as const }
            }
          ]
        }
      ],
      Effect.gen(function* () {
        const planning = yield* Planning

        return yield* planning.slipDay(makePlanId("p-1"), makeDateISO("2026-07-21"), 1)
      })
    )

    expect(outcome.moved).toEqual(["m-1", "t-later"])
    expect(outcome.stranded).toHaveLength(0)
    const byId = new Map<string, string>(outcome.plan.items.map((i) => [i.id, i.date]))
    expect(byId.get("m-1")).toBe("2026-07-22")
    expect(byId.get("t-later")).toBe("2026-07-25")
    expect(byId.get("m-done")).toBe("2026-07-22")
  })

  it("a slip that would land on another plan's day strands the item instead of moving it", async () => {
    const nextWeek: WeekPlan = {
      ...basePlan("p-2", "draft"),
      weekStart: makeWeekStart("2026-07-26"),
      items: []
    }

    const base = basePlan("p-1", "active")

    const outcome = await run(
      [
        {
          ...base,
          items: base.items.map((i) => ({ ...i, date: makeDateISO("2026-07-25") }))
        },
        nextWeek
      ],
      Effect.gen(function* () {
        const planning = yield* Planning

        return yield* planning.slipDay(makePlanId("p-1"), makeDateISO("2026-07-25"), 1)
      })
    )

    expect(outcome.moved).toHaveLength(0)
    expect(outcome.stranded).toEqual([
      { itemId: "m-1", reason: "2026-07-26 belongs to plan p-2" }
    ])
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
