import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { addDays } from "./rules.ts"
import { makeDateISO } from "./primitives.ts"
import { SequencedPlan, projectPlan } from "./sequence.ts"

const decode = Schema.decodeUnknownSync(SequencedPlan)

const cook = (id: string, recipeId: string, state: unknown = { _tag: "Planned" }) => ({
  _tag: "Cook",
  id,
  slot: "dinner",
  recipeId,
  cookKind: "cook",
  portions: 1,
  state
})

const plan = (days: ReadonlyArray<unknown>) =>
  decode({ id: "p-1", status: "active", theme: "test", days, orders: [] })

const floating = (id: string, items: ReadonlyArray<unknown>) => ({
  id,
  placement: { _tag: "Floating" },
  items
})

const dates = (p: ReturnType<typeof plan>, today: string) =>
  projectPlan(p, makeDateISO(today), addDays).days.map((d) => `${d.day.id}@${d.date}`)

describe("projectPlan", () => {
  it("lays floating days out consecutively from today", () => {
    const p = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d2", [cook("m-2", "r-b")]),
      floating("d3", [cook("m-3", "r-c")])
    ])
    expect(dates(p, "2026-07-21")).toEqual(["d1@2026-07-21", "d2@2026-07-22", "d3@2026-07-23"])
  })

  it("collapses when a day is removed — no gap, no rewrite", () => {
    const full = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d2", [cook("m-2", "r-b")]),
      floating("d3", [cook("m-3", "r-c")])
    ])
    const without = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d3", [cook("m-3", "r-c")])
    ])
    expect(dates(full, "2026-07-21").at(2)).toBe("d3@2026-07-23")
    expect(dates(without, "2026-07-21").at(1)).toBe("d3@2026-07-22")
  })

  it("the whole tail shifts by moving today, with no writes at all", () => {
    const p = plan([floating("d1", [cook("m-1", "r-a")]), floating("d2", [cook("m-2", "r-b")])])
    expect(dates(p, "2026-07-21")).toEqual(["d1@2026-07-21", "d2@2026-07-22"])
    expect(dates(p, "2026-07-22")).toEqual(["d1@2026-07-22", "d2@2026-07-23"])
  })

  it("Sunday stays roast day: floating days flow around a pin instead of displacing it", () => {
    const p = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d2", [cook("m-2", "r-b")]),
      {
        id: "sunday",
        placement: { _tag: "Pinned", date: "2026-07-26", reason: "roast day" },
        items: [cook("m-roast", "r-roast")]
      },
      floating("d4", [cook("m-4", "r-d")])
    ])
    expect(dates(p, "2026-07-24")).toEqual([
      "d1@2026-07-24",
      "d2@2026-07-25",
      "sunday@2026-07-26",
      "d4@2026-07-27"
    ])
  })

  it("a floating day that would land on the pin is pushed past it, never dropped", () => {
    const p = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d2", [cook("m-2", "r-b")]),
      floating("d3", [cook("m-3", "r-c")]),
      {
        id: "sunday",
        placement: { _tag: "Pinned", date: "2026-07-26", reason: "roast day" },
        items: [cook("m-roast", "r-roast")]
      }
    ])
    const out = dates(p, "2026-07-24")
    expect(out).toEqual(["d1@2026-07-24", "d2@2026-07-25", "d3@2026-07-27", "sunday@2026-07-26"])
    expect(out).toHaveLength(4)
  })

  it("history keeps its stamped date; the floating tail starts at today", () => {
    const p = plan([
      floating("done", [cook("m-old", "r-a", { _tag: "Cooked", on: "2026-07-19" })]),
      floating("next", [cook("m-1", "r-b")])
    ])
    expect(dates(p, "2026-07-21")).toEqual(["done@2026-07-19", "next@2026-07-21"])
  })

  it("a pin the sequence has already passed is reported, not silently moved", () => {
    const p = plan([
      floating("d1", [cook("m-1", "r-a")]),
      floating("d2", [cook("m-2", "r-b")]),
      {
        id: "stale",
        placement: { _tag: "Pinned", date: "2026-07-21", reason: "roast day" },
        items: [cook("m-roast", "r-roast")]
      }
    ])
    const projection = projectPlan(p, makeDateISO("2026-07-21"), addDays)
    expect(projection.conflicts).toEqual([
      { dayId: "stale", reason: "pinned to 2026-07-21, which the sequence has already passed" }
    ])
  })

  it("rejects two days pinned to the same date", () => {
    expect(() =>
      plan([
        { id: "a", placement: { _tag: "Pinned", date: "2026-07-26", reason: "roast" }, items: [] },
        { id: "b", placement: { _tag: "Pinned", date: "2026-07-26", reason: "also roast" }, items: [] }
      ])
    ).toThrow()
  })

  it("rejects pins that run backwards against the sequence", () => {
    expect(() =>
      plan([
        { id: "a", placement: { _tag: "Pinned", date: "2026-07-27", reason: "later" }, items: [] },
        { id: "b", placement: { _tag: "Pinned", date: "2026-07-26", reason: "earlier" }, items: [] }
      ])
    ).toThrow()
  })
})
