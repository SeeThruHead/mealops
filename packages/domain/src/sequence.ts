import { Schema } from "effect"
import {
  CookKind,
  CookState,
  DayItem,
  MakeState,
  MealSlot,
  PlanStatus,
  TaskState,
  VendorOrder,
  isCookItem,
  isSettled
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

export const QueuedPrep = Schema.TaggedStruct("Prep", {
  id: TaskId,
  title: Schema.String.check(Schema.isNonEmpty()),
  details: Schema.optionalKey(Schema.String),
  state: TaskState
})

export type QueuedPrep = typeof QueuedPrep.Type

export const QueueEntry = Schema.Union([QueuedMeal, QueuedMake, QueuedPrep]).pipe(Schema.toTaggedUnion("_tag"))

export type QueueEntry = typeof QueueEntry.Type

export const isQueuedMeal = Schema.is(QueuedMeal)
export const isQueuedMake = Schema.is(QueuedMake)
export const isQueuedPrep = Schema.is(QueuedPrep)

export const FixedDay = Schema.Struct({
  date: DateISO,
  reason: Schema.String.check(Schema.isNonEmpty()),
  entries: Schema.Array(QueueEntry)
})

export type FixedDay = typeof FixedDay.Type

const allUnique = (ids: ReadonlyArray<string>): boolean => new Set(ids).size === ids.length

const isUnfinishedEntry = (entry: QueueEntry): boolean =>
  QueueEntry.match(entry, {
    Meal: (meal) => CookState.isAnyOf(["Planned"])(meal.state),
    Make: (make) => MakeState.isAnyOf(["Open"])(make.state),
    Prep: (prep) => TaskState.isAnyOf(["Open"])(prep.state)
  })

export const FlowPlan = Schema.Struct({
  id: PlanId,
  status: PlanStatus,
  theme: Schema.String,
  queue: Schema.Array(QueueEntry),
  fixedDays: Schema.Array(FixedDay),
  orders: Schema.Array(VendorOrder)
}).check(
  Schema.makeFilter(
    (p: { queue: ReadonlyArray<QueueEntry> }) =>
      p.queue.every(isUnfinishedEntry) ||
      "the queue holds only unfinished work — settled entries belong to history"
  ),
  Schema.makeFilter(
    (p: { fixedDays: ReadonlyArray<{ date: string }> }) =>
      allUnique(p.fixedDays.map((d) => d.date)) || "a date can have at most one fixed day"
  )
)

export type FlowPlan = typeof FlowPlan.Type

const SLOT_RANK: Record<string, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
  dessert: 4
}

const rankOf = (item: DayItem): number =>
  isCookItem(item) ? (SLOT_RANK[item.slot] ?? 9) : -1

export const queueFromDatedItems = (items: ReadonlyArray<DayItem>): ReadonlyArray<QueueEntry> =>
  items
    .filter((i) => !isSettled(i))
    .toSorted((a, b) => (a.date === b.date ? rankOf(a) - rankOf(b) : a.date < b.date ? -1 : 1))
    .map((item) =>
      DayItem.match(item, {
        Cook: (cook): QueueEntry =>
          QueueEntry.cases.Meal.make({
            id: cook.id,
            slot: cook.slot,
            recipeId: cook.recipeId,
            cookKind: cook.cookKind,
            portions: cook.portions,
            prep: [],
            state: cook.state
          }),
        Make: (make): QueueEntry =>
          QueueEntry.cases.Make.make({
            id: make.id,
            recipeId: make.recipeId,
            batches: make.batches,
            state: make.state
          }),
        Prep: (prep): QueueEntry =>
          QueueEntry.cases.Prep.make({
            id: prep.id,
            title: prep.title,
            ...(prep.details === undefined ? {} : { details: prep.details }),
            state: prep.state
          })
      })
    )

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
  readonly tasks: ReadonlyArray<QueuedPrep>
  readonly prep: ReadonlyArray<PlacedPrep>
}

export interface Projection {
  readonly days: ReadonlyArray<ProjectedDay>
  readonly latePrep: ReadonlyArray<PlacedPrep>
}

interface Bucket {
  readonly meals: ReadonlyArray<QueuedMeal>
  readonly makes: ReadonlyArray<QueuedMake>
  readonly tasks: ReadonlyArray<QueuedPrep>
}

const bucketQueue = (queue: ReadonlyArray<QueueEntry>, perDay: number): ReadonlyArray<Bucket> => {
  const empty: Bucket = { meals: [], makes: [], tasks: [] }

  const filled = queue.reduce((buckets: ReadonlyArray<Bucket>, entry) => {
    const head = buckets.at(-1) ?? empty
    const rest = buckets.slice(0, -1)

    return isQueuedMake(entry)
      ? [...rest, { ...head, makes: [...head.makes, entry] }]
      : isQueuedPrep(entry)
        ? [...rest, { ...head, tasks: [...head.tasks, entry] }]
        : head.meals.length < perDay
          ? [...rest, { ...head, meals: [...head.meals, entry] }]
          : [...buckets, { meals: [entry], makes: [], tasks: [] }]
  }, [empty])

  return filled.filter((b) => b.meals.length + b.makes.length + b.tasks.length > 0)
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
    makes: bucket.makes,
    tasks: bucket.tasks
  }))

  const fixedDays = upcomingFixed.map((d) => ({
    date: d.date,
    fixed: d.reason,
    meals: d.entries.filter(isQueuedMeal),
    makes: d.entries.filter(isQueuedMake),
    tasks: d.entries.filter(isQueuedPrep)
  }))

  const ordered = [...flowDays, ...fixedDays].toSorted((a, b) => (a.date < b.date ? -1 : 1))

  const placements = ordered.flatMap((day) =>
    day.meals.flatMap((meal) =>
      meal.prep
        .filter((p) => !TaskState.isAnyOf(["Done"])(p.state))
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
