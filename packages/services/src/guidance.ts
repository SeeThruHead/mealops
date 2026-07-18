import { withSpans } from "./tracing.ts"
import { Context, Effect, Layer } from "effect"
import type { PlanningGuidance } from "@mealops/domain/entities"
import { makeKcal, makeProteinGrams } from "@mealops/domain/primitives"

/**
 * PlanningGuidanceService — the agent's only memory.
 *
 * Calorie/protein targets and free-text food guidance live here and nowhere
 * else. The agent reads this at the start of every planning conversation and
 * writes agreed changes back. There is always a guidance row; a fresh install
 * starts from sensible blanks.
 */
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
  /** Append a line to the free-text guidance (agent convenience). */
  readonly appendGuidance: (line: string) => Effect.Effect<PlanningGuidance>
}

export class Guidance extends Context.Service<Guidance, PlanningGuidanceApi>()(
  "mealops/Guidance"
) {}

export const guidanceLive: Layer.Layer<Guidance, never, GuidanceRepo> = Layer.effect(Guidance)(
  Effect.gen(function* () {
    const repo = yield* GuidanceRepo
    return withSpans("Guidance", {
      read: () => repo.get(),
      update: (g) => repo.save(g),
      appendGuidance: (line) =>
        repo.get().pipe(
          Effect.flatMap((g) =>
            repo.save({ ...g, guidance: g.guidance ? `${g.guidance}\n${line}` : line })
          )
        )
    } satisfies PlanningGuidanceApi)
  })
)
