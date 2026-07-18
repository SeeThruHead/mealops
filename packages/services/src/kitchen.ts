import { withSpans } from "./tracing.ts"
import { Context, Data, Effect, Layer } from "effect"
import type { PrepTask, StockItem, WeekPlan } from "@mealops/domain/entities"
import type { DateISO, MealId, PlanId, TaskId } from "@mealops/domain/primitives"
import { makeCount, makeIngredientId, makeStockItemId } from "@mealops/domain/primitives"
import { blockedTasks, consumeForCook, readyTasks, type InsufficientStock } from "@mealops/domain/rules"
import {
  PlanNotFound,
  PlanRepo,
  RecipeNotFound,
  RecipeRepo,
  StockRepo
} from "./repos.ts"

export class MealNotFound extends Data.TaggedError("MealNotFound")<{
  readonly planId: PlanId
  readonly mealId: MealId
}> {}

export class MealAlreadyCooked extends Data.TaggedError("MealAlreadyCooked")<{
  readonly mealId: MealId
}> {}

export class TaskNotFound extends Data.TaggedError("TaskNotFound")<{
  readonly taskId: TaskId
}> {}

export interface CookedMealReport {
  readonly plan: WeekPlan
  /** Ingredients the pantry couldn't fully cover — cook happened anyway, reality wins. */
  readonly shortfalls: ReadonlyArray<InsufficientStock>
  /** Leftover stock line created, when the cook produced more than one portion. */
  readonly leftovers: StockItem | null
}

/**
 * KitchenService — what happens at the stove.
 *
 * The MealCooked rule: cooking consumes ingredients from the pantry the moment
 * the meal is marked cooked. Portions beyond the first become a leftover stock
 * line in the fridge, stamped with the cook date. Eating is nobody's business.
 */
export interface KitchenApi {
  readonly cookMeal: (
    planId: PlanId,
    mealId: MealId,
    cookedOn: DateISO
  ) => Effect.Effect<CookedMealReport, PlanNotFound | MealNotFound | MealAlreadyCooked | RecipeNotFound>

  readonly completeTask: (
    planId: PlanId,
    taskId: TaskId
  ) => Effect.Effect<WeekPlan, PlanNotFound | TaskNotFound>

  /** Tasks for a date, split by the prep-chain rule. */
  readonly tasksFor: (
    planId: PlanId,
    date: DateISO
  ) => Effect.Effect<{ ready: ReadonlyArray<PrepTask>; blocked: ReadonlyArray<PrepTask> }, PlanNotFound>
}

export class Kitchen extends Context.Service<Kitchen, KitchenApi>()("mealops/Kitchen") {}

export const kitchenLive: Layer.Layer<Kitchen, never, StockRepo | PlanRepo | RecipeRepo> =
  Layer.effect(Kitchen)(
    Effect.gen(function* () {
      const stockRepo = yield* StockRepo
      const planRepo = yield* PlanRepo
      const recipeRepo = yield* RecipeRepo

      return withSpans("Kitchen", {
        cookMeal: (planId, mealId, cookedOn) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            const meal = plan.meals.find((m) => m.id === mealId)
            if (!meal) return yield* new MealNotFound({ planId, mealId })
            if (meal.cooked) return yield* new MealAlreadyCooked({ mealId })
            const recipe = yield* recipeRepo.get(meal.recipeId)

            // consume ingredients: fridge first, then pantry, freezer last
            const stock = yield* stockRepo.all()
            const order = { fridge: 0, pantry: 1, freezer: 2 } as const
            const sorted = [...stock].sort((a, b) => order[a.location] - order[b.location])
            const { stockAfter, shortfalls } = consumeForCook(
              sorted,
              recipe.ingredients,
              recipe.servings,
              meal.portions
            )
            yield* stockRepo.replaceAll(stockAfter)

            // leftovers: portions beyond tonight's become fridge stock
            let leftovers: StockItem | null = null
            if (meal.portions > 1) {
              leftovers = yield* stockRepo.upsert({
                id: makeStockItemId(`leftover-${mealId}`),
                ingredientId: makeIngredientId(`leftover-${recipe.id}`),
                location: "fridge",
                quantity: { _tag: "Pieces", count: makeCount(meal.portions - 1) },
                eatMeDown: false,
                cookedOn,
                note: `Leftover: ${recipe.name}`
              })
            }

            const updated: WeekPlan = {
              ...plan,
              meals: plan.meals.map((m) => (m.id === mealId ? { ...m, cooked: true } : m))
            }
            const saved = yield* planRepo.upsert(updated)
            return { plan: saved, shortfalls, leftovers }
          }),

        completeTask: (planId, taskId) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            if (!plan.tasks.some((t) => t.id === taskId)) {
              return yield* new TaskNotFound({ taskId })
            }
            const updated: WeekPlan = {
              ...plan,
              tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, done: true } : t))
            }
            return yield* planRepo.upsert(updated)
          }),

        tasksFor: (planId, date) =>
          planRepo.get(planId).pipe(
            Effect.map((plan) => {
              const todays = plan.tasks.filter((t) => t.date === date)
              // readiness is judged against the WHOLE chain, then filtered to the day
              const ready = new Set(readyTasks(plan.tasks).map((t) => t.id))
              const blocked = new Set(blockedTasks(plan.tasks).map((t) => t.id))
              return {
                ready: todays.filter((t) => ready.has(t.id)),
                blocked: todays.filter((t) => blocked.has(t.id))
              }
            })
          )
      } satisfies KitchenApi)
    })
  )
