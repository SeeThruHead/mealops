import { withSpans } from "./tracing.ts"
import { Context, Data, Effect, Layer, Schema } from "effect"
import { CookKind as CookKindSchema } from "@mealops/domain/entities"
import type { CookKind, WeekPlan } from "@mealops/domain/entities"
import { RecipeId as RecipeIdSchema } from "@mealops/domain/primitives"
import type { DateISO, MealId, PlanId, RecipeId, WeekStart } from "@mealops/domain/primitives"
import { weekDates } from "@mealops/domain/rules"
import { PlanNotFound, PlanRepo } from "./repos.ts"
import { MealNotFound } from "./kitchen.ts"

export class WeekAlreadyPlanned extends Data.TaggedError("WeekAlreadyPlanned")<{
  readonly weekStart: WeekStart
  readonly existingPlanId: PlanId
}> {}

export class NoCurrentPlan extends Data.TaggedError("NoCurrentPlan")<{
  readonly date: DateISO
}> {}

/** What a swap changes — at least one of recipe/cook kind; `{}` does not typecheck. */
export type MealChange =
  | { readonly recipeId: RecipeId; readonly cookKind?: CookKind }
  | { readonly recipeId?: RecipeId; readonly cookKind: CookKind }

export const MealChangeSchema = Schema.Union([
  Schema.Struct({ recipeId: RecipeIdSchema, cookKind: Schema.optionalKey(CookKindSchema) }),
  Schema.Struct({ recipeId: Schema.optionalKey(RecipeIdSchema), cookKind: CookKindSchema })
])

/**
 * PlanningService — how weeks come into being and change shape.
 *
 * The agent drafts a week (already validated by Schema at the edge); the week
 * is activated once agreed in conversation; mid-week reality gets absorbed by
 * swapping meals. Only one plan may exist per week-start.
 */
export interface PlanningApi {
  /** Ingest an agent-drafted week. Replaces an existing draft; refuses to clobber an active week. */
  readonly draftWeek: (plan: WeekPlan) => Effect.Effect<WeekPlan, WeekAlreadyPlanned>

  readonly activateWeek: (planId: PlanId) => Effect.Effect<WeekPlan, PlanNotFound>

  /** Swap what a meal is: new recipe and/or cook kind. Cooked meals are history and cannot be swapped. */
  readonly swapMeal: (
    planId: PlanId,
    mealId: MealId,
    change: MealChange
  ) => Effect.Effect<WeekPlan, PlanNotFound | MealNotFound | MealAlreadyHappened>

  /** The plan whose week contains `date`, active preferred over draft. */
  readonly planFor: (date: DateISO) => Effect.Effect<WeekPlan, NoCurrentPlan>

  readonly allPlans: () => Effect.Effect<ReadonlyArray<WeekPlan>>
}

export class MealAlreadyHappened extends Data.TaggedError("MealAlreadyHappened")<{
  readonly mealId: MealId
}> {}

export class Planning extends Context.Service<Planning, PlanningApi>()("mealops/Planning") {}

export const planningLive: Layer.Layer<Planning, never, PlanRepo> = Layer.effect(Planning)(
  Effect.gen(function* () {
    const repo = yield* PlanRepo

    return withSpans("Planning", {
      draftWeek: (plan) =>
        Effect.gen(function* () {
          const existing = (yield* repo.all()).find((p) => p.weekStart === plan.weekStart)
          if (existing && existing.status !== "draft") {
            return yield* new WeekAlreadyPlanned({
              weekStart: plan.weekStart,
              existingPlanId: existing.id
            })
          }
          // a fresh draft replaces an old draft wholesale (same id or not)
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
          const meal = plan.meals.find((m) => m.id === mealId)
          if (!meal) return yield* new MealNotFound({ planId, mealId })
          if (meal.state._tag === "Cooked") return yield* new MealAlreadyHappened({ mealId })
          return yield* repo.upsert({
            ...plan,
            meals: plan.meals.map((m) =>
              m.id === mealId
                ? {
                    ...m,
                    recipeId: change.recipeId ?? m.recipeId,
                    cookKind: change.cookKind ?? m.cookKind
                  }
                : m
            )
          })
        }),

      planFor: (date) =>
        Effect.gen(function* () {
          const plans = (yield* repo.all()).filter((p) => weekDates(p.weekStart).includes(date))
          const best =
            plans.find((p) => p.status === "active") ??
            plans.find((p) => p.status === "draft") ??
            plans[0]
          if (!best) return yield* new NoCurrentPlan({ date })
          return best
        }),

      allPlans: () => repo.all()
    } satisfies PlanningApi)
  })
)
