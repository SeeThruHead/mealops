import { Context, Effect, Layer } from "effect"
import type { DepletionLine, WeekPlan } from "@mealops/domain/entities"
import type { DateISO } from "@mealops/domain/primitives"
import { cooksOf } from "@mealops/domain/entities"
import { projectDepletion, relevantPlan } from "@mealops/domain/rules"
import { IngredientRepo, PlanRepo, RecipeRepo, StockRepo } from "./repos.ts"

export interface ForecastApi {
  readonly depletion: (today: DateISO) => Effect.Effect<ReadonlyArray<DepletionLine>>
}

export class Forecast extends Context.Service<Forecast, ForecastApi>()("mealops/Forecast") {}

export const forecastLive: Layer.Layer<
  Forecast,
  never,
  StockRepo | PlanRepo | RecipeRepo | IngredientRepo
> = Layer.effect(Forecast)(
  Effect.gen(function* () {
    const stockRepo = yield* StockRepo
    const planRepo = yield* PlanRepo
    const recipeRepo = yield* RecipeRepo
    const ingredientRepo = yield* IngredientRepo

    const api = {
      depletion: (today) =>
        Effect.gen(function* () {
          const stock = (yield* stockRepo.all()).filter(
            (h): h is import("@mealops/domain/entities").IngredientStock => h._tag === "IngredientStock"
          )
          const plans = yield* planRepo.all()
          const recipes = yield* recipeRepo.all()
          const ingredients = yield* ingredientRepo.all()
          const meals = cooksOf(relevantPlan(plans, today)?.items ?? [])
          const nameOf = new Map(ingredients.map((i) => [i.id, i.name]))
          return projectDepletion(stock, meals, recipes, ingredients, today).map((p) => ({
            ...p,
            name: nameOf.get(p.ingredientId) ?? String(p.ingredientId)
          }))
        })
    } satisfies ForecastApi
    return {
      depletion: Effect.fn("Forecast.depletion")(api.depletion)
    } satisfies ForecastApi
  })
)
