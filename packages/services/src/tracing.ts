import { Effect } from "effect"

export const withSpans = <T extends Record<string, unknown>>(prefix: string, api: T): T =>
  Object.fromEntries(
    Object.entries(api).map(([key, value]) => [
      key,
      typeof value === "function"
        ? Effect.fn(`${prefix}.${key}`)(value as (...args: Array<never>) => Effect.Effect<unknown, unknown, unknown>)
        : value
    ])
  ) as T
