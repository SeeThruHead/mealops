import { withSpans } from "./tracing.ts"
import { Context, Effect, Layer } from "effect"
import type { DepletionLine, WeekPlan } from "@mealops/domain/entities"
import type { DateISO } from "@mealops/domain/primitives"
import { projectDepletion, relevantPlan } from "@mealops/domain/rules"
import { IngredientRepo, PlanRepo, RecipeRepo, StockRepo } from "./repos.ts"

/**
 * ForecastService — looks ahead so the user never opens an empty pantry.
 * Projects current stock through the remaining planned meals and reports
 * what is low now, what runs out during the week, and what ends the week
 * below par.
 */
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

    return withSpans("Forecast", {
      depletion: (today) =>
        Effect.gen(function* () {
          const stock = (yield* stockRepo.all()).filter(
            (h): h is import("@mealops/domain/entities").IngredientStock => h._tag === "IngredientStock"
          )
          const plans = yield* planRepo.all()
          const recipes = yield* recipeRepo.all()
          const ingredients = yield* ingredientRepo.all()
          const meals = relevantPlan(plans, today)?.meals ?? []
          const nameOf = new Map(ingredients.map((i) => [i.id, i.name]))
          return projectDepletion(stock, meals, recipes, ingredients, today).map((p) => ({
            ...p,
            name: nameOf.get(p.ingredientId) ?? (p.ingredientId as string)
          }))
        })
    } satisfies ForecastApi)
  })
)
