import { Effect, Layer, ManagedRuntime } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcSerialization } from "effect/unstable/rpc"
import { MealOpsRpcs } from "@mealops/services/rpc"

/**
 * The web app's typed connection to the server. Containers call `rpc(...)`
 * with an effect built from the typed client; results come back as promises.
 */
const protocol = RpcClient.layerProtocolHttp({
  url: `${window.location.origin}/rpc`
}).pipe(Layer.provide(FetchHttpClient.layer), Layer.provide(RpcSerialization.layerNdjson))

const runtime = ManagedRuntime.make(protocol)

const clientEffect = RpcClient.make(MealOpsRpcs)

export type MealOpsClient = Effect.Success<typeof clientEffect>

export const rpc = <A>(use: (client: MealOpsClient) => Effect.Effect<A, unknown>): Promise<A> =>
  runtime.runPromise(
    Effect.scoped(clientEffect.pipe(Effect.flatMap(use))) as Effect.Effect<A, never, never>
  )

export interface Me {
  readonly name: string
}

export const whoAmI = (): Promise<Me> => fetch("/api/me").then((r) => r.json())
