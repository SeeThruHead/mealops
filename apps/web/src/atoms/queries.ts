import { Effect } from "effect"
import * as Atom from "effect/unstable/reactivity/Atom"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import type { WeekPlan } from "@mealops/domain/entities"
import { today } from "../lib.ts"
import { appRuntime, withClient } from "./runtime.ts"

/**
 * One query atom per read model. Components subscribe with `useAtomValue`
 * (AsyncResult) and refresh with `useAtomRefresh`. Mutations invalidate these
 * via reactivity keys (mutations ticket).
 */

export const guidanceAtom = appRuntime.atom(withClient((c) => c.guidanceRead())).pipe(Atom.withReactivity(["guidance"]))

export const householdAtom = appRuntime.atom(withClient((c) => c.householdRead())).pipe(Atom.withReactivity(["household"]))

export const recipesAtom = appRuntime.atom(withClient((c) => c.recipesAll()))

export const ingredientsAtom = appRuntime.atom(withClient((c) => c.ingredientsAll()))

export const vendorsAtom = appRuntime.atom(withClient((c) => c.vendorsAll())).pipe(Atom.withReactivity(["vendors"]))

export const pantryAtom = appRuntime.atom(withClient((c) => c.pantryAll())).pipe(Atom.withReactivity(["pantry"]))

export const pantryForecastAtom = appRuntime
  .atom(withClient((c) => c.pantryForecast({ date: today() })))
  .pipe(Atom.withReactivity(["pantry", "plan"]))

export const appearanceAtom = appRuntime.atom(withClient((c) => c.appearanceRead())).pipe(Atom.withReactivity(["appearance"]))

export const journalAtom = appRuntime.atom(withClient((c) => c.journalTimeline())).pipe(Atom.withReactivity(["journal"]))

/** Plan for today's week, else the nearest upcoming plan (the agent plans ahead). */
export const planAtom = appRuntime.atom(
  withClient((c) =>
    c.planFor({ date: today() }).pipe(
      Effect.catch(() =>
        c.planAll().pipe(
          Effect.map((all) => {
            const sorted = [...all].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1))
            const d = today() as string
            return (
              sorted.find((p) => (p.weekStart as string) >= d) ?? sorted.at(-1) ?? null
            )
          })
        )
      )
    )
  )
).pipe(Atom.withReactivity(["plan"]))

export const meAtom = appRuntime.atom(
  Effect.promise(() => fetch("/api/me").then((r) => r.json() as Promise<{ name: string }>))
)

// ---------- unwrap helpers (interim; full Result.match UX is its own ticket) ----------

export const valueOrNull = <A, E>(r: AsyncResult.AsyncResult<A, E>): A | null =>
  AsyncResult.isSuccess(r) ? r.value : null

export const planOrNull = (r: AsyncResult.AsyncResult<WeekPlan | null, unknown>): WeekPlan | null =>
  AsyncResult.isSuccess(r) ? r.value : null

export const valueOr = <A, E>(r: AsyncResult.AsyncResult<A, E>, fallback: A): A =>
  AsyncResult.isSuccess(r) ? r.value : fallback
