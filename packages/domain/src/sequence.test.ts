import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { addDays } from "./rules.ts"
import {
  makeDateISO,
  makeMealId,
  makePortionCount,
  makeRecipeId,
  makeTaskId
} from "./primitives.ts"
import { DayShape, FlowPlan, projectQueue, queueFromDatedItems } from "./sequence.ts"

const decode = Schema.decodeUnknownSync(FlowPlan)
const shape = Schema.decodeUnknownSync(DayShape)({ slots: ["lunch", "dinner", "dessert"] })

const meal = (id: string, recipeId: string, prep: ReadonlyArray<unknown> = []) => ({
  _tag: "Meal",
  id,
  slot: "dinner",
  recipeId,
  cookKind: "cook",
  portions: 1,
  prep,
  state: { _tag: "Planned" }
})

const plan = (queue: ReadonlyArray<unknown>, fixedDays: ReadonlyArray<unknown> = []) =>
  decode({ id: "p-1", status: "active", theme: "test", queue, fixedDays, orders: [] })

const project = (p: FlowPlan, today: string) =>
  projectQueue(p, makeDateISO(today), shape, addDays)

const layout = (p: FlowPlan, today: string) =>
  project(p, today).days.map(
    (d) => `${d.date}: ${[...d.meals.map((m) => m.id), ...d.prep.map((x) => x.prep.id)].join("+")}`
  )

describe("projectQueue", () => {
  it("buckets the queue into days by the view's slot count", () => {
    const p = plan([meal("m-1", "r-a"), meal("m-2", "r-b"), meal("m-3", "r-c"), meal("m-4", "r-d")])
    expect(layout(p, "2026-07-21")).toEqual(["2026-07-21: m-1+m-2+m-3", "2026-07-22: m-4"])
  })

  it("moving today shifts everything with no writes", () => {
    const p = plan([meal("m-1", "r-a"), meal("m-2", "r-b")])
    expect(layout(p, "2026-07-21")).toEqual(["2026-07-21: m-1+m-2"])
    expect(layout(p, "2026-07-23")).toEqual(["2026-07-23: m-1+m-2"])
  })

  it("prep travels with its meal, so skipping a day can never strand it", () => {
    const withPrep = [
      meal("m-1", "r-a"),
      meal("m-2", "r-b"),
      meal("m-3", "r-c"),
      meal("m-dessert", "r-creami", [
        { id: "t-pint", title: "Whisk & freeze a pint", leadDays: 1, state: { _tag: "Open" } }
      ])
    ]

    const p = plan(withPrep)
    expect(layout(p, "2026-07-21")).toEqual([
      "2026-07-21: m-1+m-2+m-3+t-pint",
      "2026-07-22: m-dessert"
    ])

    const skipped = plan(withPrep, [{ date: "2026-07-21", reason: "not eating today", entries: [] }])
    expect(layout(skipped, "2026-07-21")).toEqual([
      "2026-07-21: ",
      "2026-07-22: m-1+m-2+m-3+t-pint",
      "2026-07-23: m-dessert"
    ])
  })

  it("an empty fixed day is a day off: the queue flows around it, consuming nothing", () => {
    const p = plan(
      [meal("m-1", "r-a"), meal("m-2", "r-b")],
      [{ date: "2026-07-22", reason: "eating out", entries: [] }]
    )

    const days = project(p, "2026-07-22").days
    expect(days.map((d) => `${d.date}:${d.meals.length}`)).toEqual(["2026-07-22:0", "2026-07-23:2"])
  })

  it("Sunday stays roast day and its contents do not come from the queue", () => {
    const p = plan(
      [meal("m-1", "r-a"), meal("m-2", "r-b")],
      [{ date: "2026-07-26", reason: "roast day", entries: [meal("m-roast", "r-roast")] }]
    )

    const days = project(p, "2026-07-25").days
    expect(days.map((d) => `${d.date}:${d.meals.map((m) => m.id).join(",")}`)).toEqual([
      "2026-07-25:m-1,m-2",
      "2026-07-26:m-roast"
    ])
  })

  it("prep whose lead has already passed lands today and is reported as late", () => {
    const p = plan([
      meal("m-1", "r-a", [
        { id: "t-late", title: "Thaw the patties", leadDays: 1, state: { _tag: "Open" } }
      ])
    ])

    const projection = project(p, "2026-07-21")
    expect(projection.latePrep.map((x) => x.prep.id)).toEqual(["t-late"])
    expect(projection.days.at(0)?.prep.map((x) => x.prep.id)).toEqual(["t-late"])
  })

  it("refuses a settled entry in the queue — finished work belongs to history", () => {
    expect(() =>
      plan([{ ...meal("m-1", "r-a"), state: { _tag: "Cooked", on: "2026-07-20" } }])
    ).toThrow()
  })

  it("adapts dated items into a queue: settled work drops out, slot order is preserved", () => {
    const dated = [
      {
        _tag: "Cook" as const,
        id: makeMealId("m-dinner"),
        date: makeDateISO("2026-07-21"),
        slot: "dinner" as const,
        recipeId: makeRecipeId("r-b"),
        cookKind: "cook" as const,
        portions: makePortionCount(1),
        state: { _tag: "Planned" as const }
      },
      {
        _tag: "Cook" as const,
        id: makeMealId("m-lunch"),
        date: makeDateISO("2026-07-21"),
        slot: "lunch" as const,
        recipeId: makeRecipeId("r-a"),
        cookKind: "cook" as const,
        portions: makePortionCount(1),
        state: { _tag: "Planned" as const }
      },
      {
        _tag: "Cook" as const,
        id: makeMealId("m-done"),
        date: makeDateISO("2026-07-20"),
        slot: "dinner" as const,
        recipeId: makeRecipeId("r-old"),
        cookKind: "cook" as const,
        portions: makePortionCount(1),
        state: { _tag: "Cooked" as const, on: makeDateISO("2026-07-20") }
      },
      {
        _tag: "Prep" as const,
        id: makeTaskId("t-1"),
        date: makeDateISO("2026-07-21"),
        title: "Whisk pints",
        state: { _tag: "Open" as const }
      }
    ]

    const queue = queueFromDatedItems(dated)
    expect(queue.map((e) => e.id)).toEqual(["t-1", "m-lunch", "m-dinner"])
    expect(queue.every((e) => !("date" in e))).toBe(true)
  })

  it("refuses two fixed days on the same date", () => {
    expect(() =>
      plan(
        [],
        [
          { date: "2026-07-26", reason: "roast", entries: [] },
          { date: "2026-07-26", reason: "also roast", entries: [] }
        ]
      )
    ).toThrow()
  })
})
