import { Effect } from "effect"

/**
 * Wraps every method of a service implementation in
 * `Effect.fn("Prefix.method")`, so each call gets a named span with its
 * arguments attached — the effect-smol standard for traced service methods.
 */
export const withSpans = <T extends Record<string, unknown>>(prefix: string, api: T): T =>
  Object.fromEntries(
    Object.entries(api).map(([key, value]) => [
      key,
      typeof value === "function"
        ? Effect.fn(`${prefix}.${key}`)(value as (...args: Array<never>) => Effect.Effect<unknown, unknown, unknown>)
        : value
    ])
  ) as T
