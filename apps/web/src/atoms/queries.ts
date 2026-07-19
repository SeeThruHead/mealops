import { Effect, Schema } from "effect"
import * as Atom from "effect/unstable/reactivity/Atom"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import type { WeekPlan } from "@mealops/domain/entities"
import { today } from "../lib.ts"
import { appRuntime, withClient } from "./runtime.ts"

export const guidanceAtom = appRuntime.atom(withClient((c) => c.guidanceRead())).pipe(Atom.withReactivity(["guidance"]))

export const householdAtom = appRuntime.atom(withClient((c) => c.householdRead())).pipe(Atom.withReactivity(["household"]))

export const recipesAtom = appRuntime.atom(withClient((c) => c.recipesAll())).pipe(Atom.withReactivity(["recipes"]))

export const ingredientsAtom = appRuntime.atom(withClient((c) => c.ingredientsAll())).pipe(Atom.withReactivity(["ingredients"]))

export const vendorsAtom = appRuntime.atom(withClient((c) => c.vendorsAll())).pipe(Atom.withReactivity(["vendors"]))

export const pantryAtom = appRuntime.atom(withClient((c) => c.pantryAll())).pipe(Atom.withReactivity(["pantry"]))

export const pantryForecastAtom = appRuntime
  .atom(withClient((c) => c.pantryForecast({ date: today() })))
  .pipe(Atom.withReactivity(["pantry", "plan"]))

export const appearanceAtom = appRuntime.atom(withClient((c) => c.appearanceRead())).pipe(Atom.withReactivity(["appearance"]))

export const journalAtom = appRuntime.atom(withClient((c) => c.journalTimeline())).pipe(Atom.withReactivity(["journal"]))

export const planAtom = appRuntime.atom(
  withClient((c) =>
    c.planFor({ date: today() }).pipe(Effect.catch(() => Effect.succeed<WeekPlan | null>(null)))
  )
).pipe(Atom.withReactivity(["plan"]))

const Me = Schema.Struct({ name: Schema.String })

export const meAtom = appRuntime.atom(
  Effect.promise(() => fetch("/api/me").then((r) => r.json())).pipe(
    Effect.map(Schema.decodeUnknownSync(Me))
  )
)

export const valueOrNull = <A, E>(r: AsyncResult.AsyncResult<A, E>): A | null =>
  AsyncResult.isSuccess(r) ? r.value : null

export const planOrNull = (r: AsyncResult.AsyncResult<WeekPlan | null, unknown>): WeekPlan | null =>
  AsyncResult.isSuccess(r) ? r.value : null

export const valueOr = <A, E>(r: AsyncResult.AsyncResult<A, E>, fallback: A): A =>
  AsyncResult.isSuccess(r) ? r.value : fallback
