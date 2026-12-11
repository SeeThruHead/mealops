import { Context, Data, Effect, Layer, Schema } from "effect"
import { CookKind as CookKindSchema, CookState, WeekPlan as WeekPlanSchema } from "@mealops/domain/entities"
import type { CookKind, DayItem, PrepItem, WeekPlan } from "@mealops/domain/entities"
import { RecipeId as RecipeIdSchema } from "@mealops/domain/primitives"
import type { DateISO, MealId, PlanId, RecipeId, TaskId, WeekStart } from "@mealops/domain/primitives"
import { isCookItem, isPrepItem, isSettled, movedTo } from "@mealops/domain/entities"
import { addDays, planCovers, relevantPlan } from "@mealops/domain/rules"
import { PlanNotFound, PlanRepo } from "./repos.ts"
import { MealNotFound, TaskNotFound } from "./kitchen.ts"

export class WeekAlreadyPlanned extends Data.TaggedError("WeekAlreadyPlanned")<{
  readonly weekStart: WeekStart
  readonly existingPlanId: PlanId
}> {}

export class NoCurrentPlan extends Data.TaggedError("NoCurrentPlan")<{
  readonly date: DateISO
}> {}

export const MealChangeSchema = Schema.Union([
  Schema.Struct({ recipeId: RecipeIdSchema, cookKind: Schema.optionalKey(CookKindSchema) }),
  Schema.Struct({ recipeId: Schema.optionalKey(RecipeIdSchema), cookKind: CookKindSchema })
])

export type MealChange = typeof MealChangeSchema.Type

export interface PlanningApi {

  readonly draftWeek: (plan: WeekPlan) => Effect.Effect<WeekPlan, WeekAlreadyPlanned>

  readonly activateWeek: (planId: PlanId) => Effect.Effect<WeekPlan, PlanNotFound>

  readonly swapMeal: (
    planId: PlanId,
    mealId: MealId,
    change: MealChange
  ) => Effect.Effect<WeekPlan, PlanNotFound | MealNotFound | MealAlreadyHappened>

  readonly planFor: (date: DateISO) => Effect.Effect<WeekPlan, NoCurrentPlan>

  readonly allPlans: () => Effect.Effect<ReadonlyArray<WeekPlan>>

  readonly addTask: (
    planId: PlanId,
    task: PrepItem
  ) => Effect.Effect<WeekPlan, PlanNotFound | PlanAmendmentRejected>

  readonly addItem: (
    planId: PlanId,
    item: DayItem
  ) => Effect.Effect<WeekPlan, PlanNotFound | PlanAmendmentRejected>

  readonly removeTask: (
    planId: PlanId,
    taskId: TaskId
  ) => Effect.Effect<WeekPlan, PlanNotFound | TaskNotFound | PlanAmendmentRejected>

  readonly removeMeal: (
    planId: PlanId,
    mealId: MealId
  ) => Effect.Effect<WeekPlan, PlanNotFound | MealNotFound | MealAlreadyHappened>

  readonly rescheduleItem: (
    planId: PlanId,
    itemId: string,
    toDate: DateISO
  ) => Effect.Effect<
    WeekPlan,
    PlanNotFound | PlanItemNotFound | ItemAlreadySettled | PlanAmendmentRejected
  >

  readonly slipDay: (
    planId: PlanId,
    fromDate: DateISO,
    byDays: number
  ) => Effect.Effect<SlipOutcome, PlanNotFound | PlanAmendmentRejected>
}

export const SlipOutcomeSchema = Schema.Struct({
  plan: WeekPlanSchema,
  moved: Schema.Array(Schema.String),
  stranded: Schema.Array(Schema.Struct({ itemId: Schema.String, reason: Schema.String }))
})

export type SlipOutcome = typeof SlipOutcomeSchema.Type

export class MealAlreadyHappened extends Data.TaggedError("MealAlreadyHappened")<{
  readonly mealId: MealId
}> {}

export class PlanAmendmentRejected extends Data.TaggedError("PlanAmendmentRejected")<{
  readonly planId: PlanId
  readonly reason: string
}> {}

export class PlanItemNotFound extends Data.TaggedError("PlanItemNotFound")<{
  readonly planId: PlanId
  readonly itemId: string
}> {}

export class ItemAlreadySettled extends Data.TaggedError("ItemAlreadySettled")<{
  readonly itemId: string
}> {}

export class Planning extends Context.Service<Planning, PlanningApi>()("mealops/Planning") {}

const validated = (planId: PlanId, plan: WeekPlan): Effect.Effect<WeekPlan, PlanAmendmentRejected> =>
  Effect.try({
    try: () => Schema.decodeUnknownSync(WeekPlanSchema)(plan),
    catch: (e) =>
      new PlanAmendmentRejected({
        planId,
        reason: e instanceof Error ? e.message : String(e)
      })
  })

export const planningLive: Layer.Layer<Planning, never, PlanRepo> = Layer.effect(Planning)(
  Effect.gen(function* () {
    const repo = yield* PlanRepo

    const api = {
      draftWeek: (plan) =>
        Effect.gen(function* () {
          const existing = (yield* repo.all()).find((p) => p.weekStart === plan.weekStart)

          if (existing && existing.status !== "draft") {
            return yield* new WeekAlreadyPlanned({
              weekStart: plan.weekStart,
              existingPlanId: existing.id
            })
          }

          return yield* repo.upsert({ ...plan, id: existing?.id ?? plan.id, status: "draft" })
        }),

      activateWeek: (planId) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)

          return yield* repo.upsert({ ...plan, status: "active" })
        }),

      swapMeal: (planId, mealId, change) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const meal = plan.items.filter(isCookItem).find((m) => m.id === mealId)

          if (!meal) return yield* new MealNotFound({ planId, mealId })

          if (CookState.isAnyOf(["Cooked"])(meal.state)) return yield* new MealAlreadyHappened({ mealId })

          return yield* repo.upsert({
            ...plan,
            items: plan.items.map((i) =>
              isCookItem(i) && i.id === mealId
                ? {
                    ...i,
                    recipeId: change.recipeId ?? i.recipeId,
                    cookKind: change.cookKind ?? i.cookKind
                  }
                : i
            )
          })
        }),

      planFor: (date) =>
        Effect.gen(function* () {
          const best = relevantPlan(yield* repo.all(), date)

          if (!best) return yield* new NoCurrentPlan({ date })

          return best
        }),

      allPlans: () => repo.all(),

      addTask: (planId, task) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const updated = yield* validated(planId, { ...plan, items: [...plan.items, task] })

          return yield* repo.upsert(updated)
        }),

      addItem: (planId, item) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const updated = yield* validated(planId, { ...plan, items: [...plan.items, item] })

          return yield* repo.upsert(updated)
        }),

      removeTask: (planId, taskId) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)

          if (!plan.items.some((i) => !isCookItem(i) && i.id === taskId)) {
            return yield* new TaskNotFound({ taskId })
          }

          const updated = yield* validated(planId, {
            ...plan,
            items: plan.items.filter((i) => isCookItem(i) || i.id !== taskId)
          })

          return yield* repo.upsert(updated)
        }),

      removeMeal: (planId, mealId) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const meal = plan.items.filter(isCookItem).find((m) => m.id === mealId)

          if (!meal) return yield* new MealNotFound({ planId, mealId })

          if (CookState.isAnyOf(["Cooked"])(meal.state)) return yield* new MealAlreadyHappened({ mealId })

          return yield* repo.upsert({
            ...plan,
            items: plan.items.filter((i) => !(isCookItem(i) && i.id === mealId))
          })
        }),

      rescheduleItem: (planId, itemId, toDate) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const item = plan.items.find((i) => i.id === itemId)

          if (!item) return yield* new PlanItemNotFound({ planId, itemId })

          if (isSettled(item)) return yield* new ItemAlreadySettled({ itemId })

          const updated = yield* validated(planId, {
            ...plan,
            items: plan.items.map((i) => (i.id === itemId ? movedTo(i, toDate) : i))
          })

          return yield* repo.upsert(updated)
        }),

      slipDay: (planId, fromDate, byDays) =>
        Effect.gen(function* () {
          const plan = yield* repo.get(planId)
          const others = (yield* repo.all()).filter((p) => p.id !== planId)

          const candidates = plan.items.filter((i) => i.date >= fromDate && !isSettled(i))
          const moved: Array<string> = []
          const stranded: Array<{ itemId: string; reason: string }> = []

          const items = plan.items.map((i) => {
            if (!candidates.includes(i)) return i
            const target = addDays(i.date, byDays)
            const owner = others.find((p) => planCovers(p, target))

            if (owner) {
              stranded.push({
                itemId: i.id,
                reason: `${target} belongs to plan ${owner.id}`
              })

              return i
            }

            moved.push(i.id)

            return movedTo(i, target)
          })

          const updated = yield* validated(planId, { ...plan, items })

          return { plan: yield* repo.upsert(updated), moved, stranded }
        })
    } satisfies PlanningApi

    return {
      draftWeek: Effect.fn("Planning.draftWeek")(api.draftWeek),
      activateWeek: Effect.fn("Planning.activateWeek")(api.activateWeek),
      swapMeal: Effect.fn("Planning.swapMeal")(api.swapMeal),
      planFor: Effect.fn("Planning.planFor")(api.planFor),
      allPlans: Effect.fn("Planning.allPlans")(api.allPlans),
      addTask: Effect.fn("Planning.addTask")(api.addTask),
      addItem: Effect.fn("Planning.addItem")(api.addItem),
      removeTask: Effect.fn("Planning.removeTask")(api.removeTask),
      removeMeal: Effect.fn("Planning.removeMeal")(api.removeMeal),
      rescheduleItem: Effect.fn("Planning.rescheduleItem")(api.rescheduleItem),
      slipDay: Effect.fn("Planning.slipDay")(api.slipDay)
    } satisfies PlanningApi
  })
)
