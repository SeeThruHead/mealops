import { Context, Data, Effect, Layer, Schema } from "effect"
import { CookKind as CookKindSchema, WeekPlan as WeekPlanSchema } from "@mealops/domain/entities"
import type { CookKind, DayItem, PrepItem, WeekPlan } from "@mealops/domain/entities"
import { RecipeId as RecipeIdSchema } from "@mealops/domain/primitives"
import type { DateISO, MealId, PlanId, RecipeId, TaskId, WeekStart } from "@mealops/domain/primitives"
import { isCookItem, isPrepItem } from "@mealops/domain/entities"
import { relevantPlan } from "@mealops/domain/rules"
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
}

export class MealAlreadyHappened extends Data.TaggedError("MealAlreadyHappened")<{
  readonly mealId: MealId
}> {}

export class PlanAmendmentRejected extends Data.TaggedError("PlanAmendmentRejected")<{
  readonly planId: PlanId
  readonly reason: string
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
          if (meal.state._tag === "Cooked") return yield* new MealAlreadyHappened({ mealId })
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
          if (meal.state._tag === "Cooked") return yield* new MealAlreadyHappened({ mealId })
          return yield* repo.upsert({
            ...plan,
            items: plan.items.filter((i) => !(isCookItem(i) && i.id === mealId))
          })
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
      removeMeal: Effect.fn("Planning.removeMeal")(api.removeMeal)
    } satisfies PlanningApi
  })
)
