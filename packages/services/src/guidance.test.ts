import { Effect, Layer } from "effect"
import { describe, expect, it } from "vitest"
import { makeKcal, makeProteinGrams } from "@mealops/domain/primitives"
import { Guidance, guidanceLive, guidanceRepoInMemory } from "./guidance.ts"

const run = <A, E>(program: Effect.Effect<A, E, Guidance>): Promise<A> =>
  Effect.runPromise(
    program.pipe(
      Effect.provide(guidanceLive.pipe(Layer.provide(guidanceRepoInMemory())))
    ) as Effect.Effect<A, never>
  )

describe("Guidance", () => {
  it("updates targets and appends guidance lines", async () => {
    const result = await run(
      Effect.gen(function* () {
        const guidance = yield* Guidance
        yield* guidance.update({
          calorieTarget: makeKcal(1800),
          proteinTarget: makeProteinGrams(140),
          guidance: "No shellfish. Salmon only fish."
        })
        yield* guidance.appendGuidance("Burn down the freezer chicken.")
        return yield* guidance.read()
      })
    )
    expect(result.calorieTarget).toBe(1800)
    expect(result.guidance).toBe("No shellfish. Salmon only fish.\nBurn down the freezer chicken.")
  })
})
