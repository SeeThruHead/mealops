import { Schema } from "effect"
import { CookState, MakeState, MealSlot, CookKind, TaskState } from "./entities.ts"
import {
  DateISO,
  DayId,
  MealId,
  PlanId,
  PortionCount,
  RecipeId,
  TaskId
} from "./primitives.ts"
import { PlanStatus, VendorOrder } from "./entities.ts"

export const SequencedCook = Schema.TaggedStruct("Cook", {
  id: MealId,
  slot: MealSlot,
  recipeId: RecipeId,
  cookKind: CookKind,
  portions: PortionCount,
  state: CookState
})
export type SequencedCook = typeof SequencedCook.Type

export const SequencedPrep = Schema.TaggedStruct("Prep", {
  id: TaskId,
  title: Schema.String.check(Schema.isNonEmpty()),
  details: Schema.optionalKey(Schema.String),
  state: TaskState
})
export type SequencedPrep = typeof SequencedPrep.Type

export const SequencedMake = Schema.TaggedStruct("Make", {
  id: TaskId,
  recipeId: RecipeId,
  batches: PortionCount,
  state: MakeState
})
export type SequencedMake = typeof SequencedMake.Type

export const SequencedItem = Schema.Union([SequencedCook, SequencedPrep, SequencedMake])
export type SequencedItem = typeof SequencedItem.Type

export const isSequencedCook = Schema.is(SequencedCook)
export const isSequencedPrep = Schema.is(SequencedPrep)
export const isSequencedMake = Schema.is(SequencedMake)

export const DayPlacement = Schema.Union([
  Schema.TaggedStruct("Floating", {}),
  Schema.TaggedStruct("Pinned", {
    date: DateISO,
    reason: Schema.String.check(Schema.isNonEmpty())
  })
])
export type DayPlacement = typeof DayPlacement.Type

export const isPinned = Schema.is(
  Schema.TaggedStruct("Pinned", { date: DateISO, reason: Schema.String })
)

export const PlanDay = Schema.Struct({
  id: DayId,
  placement: DayPlacement,
  items: Schema.Array(SequencedItem)
})
export type PlanDay = typeof PlanDay.Type

const allUnique = (ids: ReadonlyArray<string>): boolean => new Set(ids).size === ids.length

export const SequencedPlan = Schema.Struct({
  id: PlanId,
  status: PlanStatus,
  theme: Schema.String,
  days: Schema.Array(PlanDay),
  orders: Schema.Array(VendorOrder)
}).check(
  Schema.makeFilter(
    (p: { days: ReadonlyArray<{ id: string; items: ReadonlyArray<{ id: string }> }> }) =>
      (allUnique(p.days.map((d) => d.id)) &&
        allUnique(p.days.flatMap((d) => d.items.map((i) => i.id)))) ||
      "day and item ids must be unique within the plan"
  ),
  Schema.makeFilter(
    (p: { days: ReadonlyArray<{ placement: { _tag: string; date?: string } }> }) => {
      const pinned = p.days.flatMap((d) => (d.placement.date === undefined ? [] : [d.placement.date]))
      return allUnique(pinned) || "two days cannot be pinned to the same date"
    }
  ),
  Schema.makeFilter(
    (p: { days: ReadonlyArray<{ placement: { _tag: string; date?: string } }> }) => {
      const pinned = p.days.flatMap((d) => (d.placement.date === undefined ? [] : [d.placement.date]))
      return (
        pinned.every((d, i) => {
          const previous = pinned[i - 1]
          return previous === undefined || previous < d
        }) || "pinned days must appear in calendar order within the sequence"
      )
    }
  )
)
export type SequencedPlan = typeof SequencedPlan.Type

export const itemSettledOn = (item: SequencedItem): DateISO | undefined => {
  if (item._tag === "Cook") return item.state._tag === "Cooked" ? item.state.on : undefined
  if (item._tag === "Make") return item.state._tag === "Done" ? item.state.on : undefined
  return undefined
}

export const dayIsHistory = (day: PlanDay): boolean =>
  day.items.length > 0 && day.items.every((i) => i.state._tag !== "Planned" && i.state._tag !== "Open")

const fixedDateOf = (day: PlanDay): DateISO | undefined => {
  if (day.placement._tag === "Pinned") return day.placement.date
  const stamps = day.items.flatMap((i) => {
    const on = itemSettledOn(i)
    return on === undefined ? [] : [on]
  })
  return stamps.length === 0 ? undefined : stamps.reduce((a, b) => (a < b ? a : b))
}

export interface ProjectedDay {
  readonly day: PlanDay
  readonly date: DateISO
}

export interface Projection {
  readonly days: ReadonlyArray<ProjectedDay>
  readonly conflicts: ReadonlyArray<{ dayId: DayId; reason: string }>
}

export const projectPlan = (
  plan: SequencedPlan,
  today: DateISO,
  addDays: (date: DateISO, days: number) => DateISO
): Projection => {
  const pinnedDates = new Set(
    plan.days.flatMap((d) => (d.placement._tag === "Pinned" ? [String(d.placement.date)] : []))
  )
  const days: Array<ProjectedDay> = []
  const conflicts: Array<{ dayId: DayId; reason: string }> = []
  let cursor = today

  for (const day of plan.days) {
    const fixed = fixedDateOf(day)
    if (fixed !== undefined) {
      if (fixed < cursor && !dayIsHistory(day)) {
        conflicts.push({
          dayId: day.id,
          reason: `pinned to ${fixed}, which the sequence has already passed`
        })
      }
      days.push({ day, date: fixed })
      if (fixed >= cursor) cursor = addDays(fixed, 1)
      continue
    }
    while (pinnedDates.has(String(cursor))) cursor = addDays(cursor, 1)
    days.push({ day, date: cursor })
    cursor = addDays(cursor, 1)
  }

  return { days, conflicts }
}
