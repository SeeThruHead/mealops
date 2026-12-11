import { Context, Effect, Layer } from "effect"
import type { PlanningGuidance } from "@mealops/domain/entities"
import { makeKcal, makeProteinGrams } from "@mealops/domain/primitives"

export interface GuidanceRepoApi {
  readonly get: () => Effect.Effect<PlanningGuidance>
  readonly save: (guidance: PlanningGuidance) => Effect.Effect<PlanningGuidance>
}

export class GuidanceRepo extends Context.Service<GuidanceRepo, GuidanceRepoApi>()(
  "mealops/GuidanceRepo"
) {}

export const defaultGuidance: PlanningGuidance = {
  calorieTarget: makeKcal(2000),
  proteinTarget: makeProteinGrams(120),
  guidance: ""
}

export const guidanceRepoInMemory = (
  initial: PlanningGuidance = defaultGuidance
): Layer.Layer<GuidanceRepo> =>
  Layer.effect(GuidanceRepo)(
    Effect.sync(() => {
      let current = initial

      return {
        get: () => Effect.sync(() => current),
        save: (g) =>
          Effect.sync(() => {
            current = g

            return g
          })
      } satisfies GuidanceRepoApi
    })
  )

export interface PlanningGuidanceApi {
  readonly read: () => Effect.Effect<PlanningGuidance>
  readonly update: (guidance: PlanningGuidance) => Effect.Effect<PlanningGuidance>

  readonly appendGuidance: (line: string) => Effect.Effect<PlanningGuidance>
}

export class Guidance extends Context.Service<Guidance, PlanningGuidanceApi>()(
  "mealops/Guidance"
) {}

export const guidanceLive: Layer.Layer<Guidance, never, GuidanceRepo> = Layer.effect(Guidance)(
  Effect.gen(function* () {
    const repo = yield* GuidanceRepo

    const api = {
      read: () => repo.get(),
      update: (g) => repo.save(g),
      appendGuidance: (line) =>
        repo.get().pipe(
          Effect.flatMap((g) =>
            repo.save({ ...g, guidance: g.guidance ? `${g.guidance}\n${line}` : line })
          )
        )
    } satisfies PlanningGuidanceApi

    return {
      read: Effect.fn("Guidance.read")(api.read),
      update: Effect.fn("Guidance.update")(api.update),
      appendGuidance: Effect.fn("Guidance.appendGuidance")(api.appendGuidance)
    } satisfies PlanningGuidanceApi
  })
)
