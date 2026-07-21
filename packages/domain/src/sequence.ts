import { Schema } from "effect"
import {
  CookKind,
  CookState,
  MakeState,
  MealSlot,
  PlanStatus,
  TaskState,
  VendorOrder
} from "./entities.ts"
import { DateISO, MealId, PlanId, PortionCount, RecipeId, TaskId } from "./primitives.ts"

export const LeadDays = Schema.Number.check(
  Schema.isInt(),
  Schema.isBetween({ minimum: 0, maximum: 7 })
).pipe(Schema.brand("LeadDays"))
export type LeadDays = typeof LeadDays.Type

export const OwnedPrep = Schema.Struct({
  id: TaskId,
  title: Schema.String.check(Schema.isNonEmpty()),
  details: Schema.optionalKey(Schema.String),
  leadDays: LeadDays,
  state: TaskState
})
export type OwnedPrep = typeof OwnedPrep.Type

export const QueuedMeal = Schema.TaggedStruct("Meal", {
  id: MealId,
  slot: MealSlot,
  recipeId: RecipeId,
  cookKind: CookKind,
  portions: PortionCount,
  prep: Schema.Array(OwnedPrep),
  state: CookState
})
export type QueuedMeal = typeof QueuedMeal.Type

export const QueuedMake = Schema.TaggedStruct("Make", {
  id: TaskId,
  recipeId: RecipeId,
  batches: PortionCount,
  state: MakeState
})
export type QueuedMake = typeof QueuedMake.Type

export const QueueEntry = Schema.Union([QueuedMeal, QueuedMake])
export type QueueEntry = typeof QueueEntry.Type

export const isQueuedMeal = Schema.is(QueuedMeal)
export const isQueuedMake = Schema.is(QueuedMake)

export const FixedDay = Schema.Struct({
  date: DateISO,
  reason: Schema.String.check(Schema.isNonEmpty()),
  entries: Schema.Array(QueueEntry)
})
export type FixedDay = typeof FixedDay.Type

const allUnique = (ids: ReadonlyArray<string>): boolean => new Set(ids).size === ids.length

export const FlowPlan = Schema.Struct({
  id: PlanId,
  status: PlanStatus,
  theme: Schema.String,
  queue: Schema.Array(QueueEntry),
  fixedDays: Schema.Array(FixedDay),
  orders: Schema.Array(VendorOrder)
}).check(
  Schema.makeFilter(
    (p: { queue: ReadonlyArray<{ state: { _tag: string } }> }) =>
      p.queue.every((e) => e.state._tag === "Planned" || e.state._tag === "Open") ||
      "the queue holds only unfinished work — settled entries belong to history"
  ),
  Schema.makeFilter(
    (p: { fixedDays: ReadonlyArray<{ date: string }> }) =>
      allUnique(p.fixedDays.map((d) => d.date)) || "a date can have at most one fixed day"
  )
)
export type FlowPlan = typeof FlowPlan.Type

export const DayShape = Schema.Struct({
  slots: Schema.Array(MealSlot).check(Schema.isNonEmpty())
})
export type DayShape = typeof DayShape.Type

export interface PlacedPrep {
  readonly prep: OwnedPrep
  readonly forMeal: MealId
}

export interface ProjectedDay {
  readonly date: DateISO
  readonly fixed: string | undefined
  readonly meals: ReadonlyArray<QueuedMeal>
  readonly makes: ReadonlyArray<QueuedMake>
  readonly prep: ReadonlyArray<PlacedPrep>
}

export interface Projection {
  readonly days: ReadonlyArray<ProjectedDay>
  readonly latePrep: ReadonlyArray<PlacedPrep>
}

interface Bucket {
  readonly meals: ReadonlyArray<QueuedMeal>
  readonly makes: ReadonlyArray<QueuedMake>
}

const bucketQueue = (queue: ReadonlyArray<QueueEntry>, perDay: number): ReadonlyArray<Bucket> => {
  const seeded: ReadonlyArray<Bucket> = [{ meals: [], makes: [] }]
  const filled = queue.reduce((buckets: ReadonlyArray<Bucket>, entry) => {
    const head = buckets.at(-1) ?? { meals: [], makes: [] }
    const rest = buckets.slice(0, -1)
    return isQueuedMake(entry)
      ? [...rest, { meals: head.meals, makes: [...head.makes, entry] }]
      : head.meals.length < perDay
        ? [...rest, { meals: [...head.meals, entry], makes: head.makes }]
        : [...buckets, { meals: [entry], makes: [] }]
  }, seeded)
  return filled.filter((b) => b.meals.length > 0 || b.makes.length > 0)
}

const flowDates = (
  today: DateISO,
  count: number,
  taken: ReadonlySet<string>,
  addDays: (date: DateISO, days: number) => DateISO
): ReadonlyArray<DateISO> =>
  Array.from({ length: count + taken.size }, (_, i) => addDays(today, i))
    .filter((d) => !taken.has(String(d)))
    .slice(0, count)

export const projectQueue = (
  plan: FlowPlan,
  today: DateISO,
  shape: DayShape,
  addDays: (date: DateISO, days: number) => DateISO
): Projection => {
  const upcomingFixed = plan.fixedDays.filter((d) => d.date >= today)
  const taken = new Set(upcomingFixed.map((d) => String(d.date)))
  const buckets = bucketQueue(plan.queue, shape.slots.length)
  const dates = flowDates(today, buckets.length, taken, addDays)

  const flowDays = buckets.map((bucket, i) => ({
    date: dates[i] ?? addDays(today, i),
    fixed: undefined,
    meals: bucket.meals,
    makes: bucket.makes
  }))

  const fixedDays = upcomingFixed.map((d) => ({
    date: d.date,
    fixed: d.reason,
    meals: d.entries.filter(isQueuedMeal),
    makes: d.entries.filter(isQueuedMake)
  }))

  const ordered = [...flowDays, ...fixedDays].toSorted((a, b) => (a.date < b.date ? -1 : 1))

  const placements = ordered.flatMap((day) =>
    day.meals.flatMap((meal) =>
      meal.prep
        .filter((p) => p.state._tag !== "Done")
        .map((prep) => {
          const wanted = addDays(day.date, -prep.leadDays)
          const late = wanted < today
          return { prep, forMeal: meal.id, on: late ? today : wanted, late }
        })
    )
  )

  const byDate = placements.reduce(
    (acc: ReadonlyMap<string, ReadonlyArray<PlacedPrep>>, p) =>
      new Map([
        ...acc,
        [String(p.on), [...(acc.get(String(p.on)) ?? []), { prep: p.prep, forMeal: p.forMeal }]]
      ]),
    new Map<string, ReadonlyArray<PlacedPrep>>()
  )

  return {
    days: ordered.map((d) => ({ ...d, prep: byDate.get(String(d.date)) ?? [] })),
    latePrep: placements.filter((p) => p.late).map((p) => ({ prep: p.prep, forMeal: p.forMeal }))
  }
}
