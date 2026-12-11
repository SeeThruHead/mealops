import { Effect, Option } from "effect"
import { describe, expect, it } from "vitest"
import { Ingredient } from "@mealops/domain/entities"
import { decodePayload } from "./main.ts"

const good = JSON.stringify({ id: "i-x", name: "Quinoa", defaultLocation: "pantry" })

const run = <A, E>(e: Effect.Effect<A, E>) => Effect.runPromise(Effect.flip(e))

describe("decodePayload", () => {
  it("decodes valid inline JSON through the domain schema", async () => {
    const value = await Effect.runPromise(
      decodePayload(Ingredient, Option.some(good), Option.none())
    )

    expect(value.name).toBe("Quinoa")
  })

  it("rejects --json and --file together", async () => {
    const e = await run(decodePayload(Ingredient, Option.some(good), Option.some(good)))
    expect(e.reason).toContain("mutually exclusive")
  })

  it("rejects a missing payload and schema-invalid input", async () => {
    const none = await run(decodePayload(Ingredient, Option.none(), Option.none()))
    expect(none.reason).toContain("provide the payload")
    const bad = await run(decodePayload(Ingredient, Option.some('{"id":""}'), Option.none()))
    expect(bad._tag).toBe("PayloadError")
    expect(bad.reason.length).toBeGreaterThan(0)
  })
})
