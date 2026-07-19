import { withSpans } from "./tracing.ts"
import { Context, Data, Effect, Layer } from "effect"
import type { IngredientStock, Leftover, PrepTask, WeekPlan } from "@mealops/domain/entities"
import type { DateISO, MealId, PlanId, TaskId } from "@mealops/domain/primitives"
import { makePortionCount, makeStockItemId } from "@mealops/domain/primitives"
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
  readonly leftovers: Leftover | null
  readonly takenFromBank: number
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
            if (meal.state._tag === "Cooked") return yield* new MealAlreadyCooked({ mealId })
            const recipe = yield* recipeRepo.get(meal.recipeId)

            // consume ingredients: fridge first, then pantry, freezer last.
            // Leftovers are untouchable here — cooking eats raw stock only.
            const holdings = yield* stockRepo.all()
            const leftoverHoldings = holdings.filter((h): h is Leftover => h._tag === "Leftover")
            const stock = holdings.filter((h): h is IngredientStock => h._tag === "IngredientStock")
            const order = { fridge: 0, pantry: 1, freezer: 2 } as const
            const sorted = [...stock].sort((a, b) => order[a.location] - order[b.location])
            const { stockAfter, shortfalls } = consumeForCook(
              sorted,
              recipe.ingredients,
              recipe.servings,
              meal.portions
            )

            let takenFromBank = 0
            let remainingLeftovers: ReadonlyArray<Leftover> = leftoverHoldings
            if (meal.cookKind === "reheat") {
              const bankRecipe = recipe.reheatOf ?? meal.recipeId
              let toTake: number = meal.portions
              remainingLeftovers = [...leftoverHoldings]
                .sort((a, b) => (a.cookedOn < b.cookedOn ? -1 : 1))
                .flatMap((bank) => {
                  if (bank.recipeId !== bankRecipe || toTake <= 0) return [bank]
                  const take = Math.min(bank.portions, toTake)
                  toTake -= take
                  takenFromBank += take
                  const left = bank.portions - take
                  return left > 0 ? [{ ...bank, portions: makePortionCount(left) }] : []
                })
            }
            yield* stockRepo.replaceAll([...stockAfter, ...remainingLeftovers])

            let leftovers: Leftover | null = null
            if (meal.cookKind !== "reheat" && meal.portions > 1) {
              leftovers = (yield* stockRepo.upsert({
                _tag: "Leftover",
                id: makeStockItemId(`leftover-${mealId}`),
                recipeId: recipe.id,
                portions: makePortionCount(meal.portions - 1),
                cookedOn,
                location: "fridge"
              })) as Leftover
            }

            const updated: WeekPlan = {
              ...plan,
              meals: plan.meals.map((m) =>
                m.id === mealId ? { ...m, state: { _tag: "Cooked", on: cookedOn } } : m
              )
            }
            const saved = yield* planRepo.upsert(updated)
            return { plan: saved, shortfalls, leftovers, takenFromBank }
          }),

        completeTask: (planId, taskId) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            if (!plan.tasks.some((t) => t.id === taskId)) {
              return yield* new TaskNotFound({ taskId })
            }
            const updated: WeekPlan = {
              ...plan,
              tasks: plan.tasks.map((t) => (t.id === taskId ? { ...t, state: { _tag: "Done" } } : t))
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
