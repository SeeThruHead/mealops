import { Effect, ManagedRuntime } from "effect"
import { clientLayer, withClient, type Client } from "./atoms/runtime.ts"

/**
 * @deprecated Transitional promise wrapper over the Atom client layer.
 * Containers migrate to query/mutation atoms (mea-c0e8/mea-z2a2); this file
 * dies with that migration. Layer definition lives in atoms/runtime.ts only.
 */
const runtime = ManagedRuntime.make(clientLayer)

export const rpc = <A>(use: (client: Client) => Effect.Effect<A, unknown>): Promise<A> =>
  runtime.runPromise(withClient(use) as Effect.Effect<A, never, never>)

export interface Me {
  readonly name: string
}

export const whoAmI = (): Promise<Me> => fetch("/api/me").then((r) => r.json())
