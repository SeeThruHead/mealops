import { Context, Data, Effect, Layer } from "effect"
import type { IngredientStock, WeekPlan } from "@mealops/domain/entities"
import type { DateISO, MealId, PlanId, RecipeId, TaskId } from "@mealops/domain/primitives"
import { makePortionCount, makeStockItemId } from "@mealops/domain/primitives"
import { isCookItem, isMakeItem, isPrepItem } from "@mealops/domain/entities"
import { consumeForCook, withAmount, type InsufficientStock } from "@mealops/domain/rules"
import {
  IngredientRepo,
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

export class MakeNotFound extends Data.TaggedError("MakeNotFound")<{
  readonly planId: PlanId
  readonly makeId: TaskId
}> {}

export class MakeAlreadyDone extends Data.TaggedError("MakeAlreadyDone")<{
  readonly makeId: TaskId
}> {}

export class RecipeYieldsNothing extends Data.TaggedError("RecipeYieldsNothing")<{
  readonly recipeId: RecipeId
}> {}

export class TaskNotFound extends Data.TaggedError("TaskNotFound")<{
  readonly taskId: TaskId
}> {}

export interface CookedMealReport {
  readonly plan: WeekPlan

  readonly shortfalls: ReadonlyArray<InsufficientStock>
}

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

  readonly makeItem: (
    planId: PlanId,
    makeId: TaskId,
    madeOn: DateISO
  ) => Effect.Effect<
    CookedMealReport,
    PlanNotFound | MakeNotFound | MakeAlreadyDone | RecipeNotFound | RecipeYieldsNothing
  >
}

export class Kitchen extends Context.Service<Kitchen, KitchenApi>()("mealops/Kitchen") {}

export const kitchenLive: Layer.Layer<Kitchen, never, StockRepo | PlanRepo | RecipeRepo | IngredientRepo> =
  Layer.effect(Kitchen)(
    Effect.gen(function* () {
      const stockRepo = yield* StockRepo
      const planRepo = yield* PlanRepo
      const recipeRepo = yield* RecipeRepo
      const ingredientRepo = yield* IngredientRepo

      const api = {
        cookMeal: (planId, mealId, cookedOn) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            const meal = plan.items.filter(isCookItem).find((m) => m.id === mealId)
            if (!meal) return yield* new MealNotFound({ planId, mealId })
            if (meal.state._tag === "Cooked") return yield* new MealAlreadyCooked({ mealId })
            const recipe = yield* recipeRepo.get(meal.recipeId)

            let shortfalls: ReadonlyArray<InsufficientStock> = []
            if (meal.cookKind !== "reheat") {
              const stock = yield* stockRepo.all()
              const profiles = new Map(
                (yield* ingredientRepo.all()).map((i) => [i.id, i.measurement])
              )
              const order = { fridge: 0, pantry: 1, freezer: 2 } as const
              const sorted = [...stock].sort((a, b) => order[a.location] - order[b.location])
              const outcome = consumeForCook(
                sorted,
                recipe.ingredients,
                recipe.servings,
                meal.portions,
                profiles
              )
              shortfalls = outcome.shortfalls
              yield* stockRepo.replaceAll(outcome.stockAfter)
            }

            const updated: WeekPlan = {
              ...plan,
              items: plan.items.map((m) =>
                isCookItem(m) && m.id === mealId ? { ...m, state: { _tag: "Cooked", on: cookedOn } } : m
              )
            }
            const saved = yield* planRepo.upsert(updated)
            return { plan: saved, shortfalls }
          }),

        completeTask: (planId, taskId) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            if (!plan.items.filter(isPrepItem).some((t) => t.id === taskId)) {
              return yield* new TaskNotFound({ taskId })
            }
            const updated: WeekPlan = {
              ...plan,
              items: plan.items.map((t) =>
                isPrepItem(t) && t.id === taskId ? { ...t, state: { _tag: "Done" } } : t
              )
            }
            return yield* planRepo.upsert(updated)
          }),

        makeItem: (planId, makeId, madeOn) =>
          Effect.gen(function* () {
            const plan = yield* planRepo.get(planId)
            const make = plan.items.filter(isMakeItem).find((m) => m.id === makeId)
            if (!make) return yield* new MakeNotFound({ planId, makeId })
            if (make.state._tag === "Done") return yield* new MakeAlreadyDone({ makeId })
            const recipe = yield* recipeRepo.get(make.recipeId)
            const yields = recipe.yields
            if (yields === undefined) {
              return yield* new RecipeYieldsNothing({ recipeId: recipe.id })
            }

            const stock = yield* stockRepo.all()
            const profiles = new Map(
              (yield* ingredientRepo.all()).map((i) => [i.id, i.measurement])
            )
            const order = { fridge: 0, pantry: 1, freezer: 2 } as const
            const sorted = [...stock].sort((a, b) => order[a.location] - order[b.location])
            const outcome = consumeForCook(
              sorted,
              recipe.ingredients,
              makePortionCount(1),
              make.batches,
              profiles
            )
            yield* stockRepo.replaceAll(outcome.stockAfter)

            const meta = yield* ingredientRepo
              .get(yields.ingredientId)
              .pipe(Effect.orElseSucceed(() => null))
            const produced: IngredientStock = {
              _tag: "IngredientStock",
              id: makeStockItemId(`made-${planId}-${makeId}`),
              ingredientId: yields.ingredientId,
              location: meta?.defaultLocation ?? "fridge",
              quantity: withAmount(
                yields.quantity,
                (yields.quantity._tag === "Mass"
                  ? yields.quantity.grams
                  : yields.quantity._tag === "Volume"
                    ? yields.quantity.millilitres
                    : yields.quantity.count) * make.batches
              ),
              note: `made ${madeOn} — ${recipe.name}`
            }
            yield* stockRepo.upsert(produced)

            const updated: WeekPlan = {
              ...plan,
              items: plan.items.map((m) =>
                isMakeItem(m) && m.id === makeId
                  ? { ...m, state: { _tag: "Done", on: madeOn } }
                  : m
              )
            }
            const saved = yield* planRepo.upsert(updated)
            return { plan: saved, shortfalls: outcome.shortfalls }
          })
      } satisfies KitchenApi
    return {
      cookMeal: Effect.fn("Kitchen.cookMeal")(api.cookMeal),
      completeTask: Effect.fn("Kitchen.completeTask")(api.completeTask),
      makeItem: Effect.fn("Kitchen.makeItem")(api.makeItem)
    } satisfies KitchenApi
    })
  )
