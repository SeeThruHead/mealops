import { Context, Effect, Layer } from "effect"
import * as Atom from "effect/unstable/reactivity/Atom"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcSerialization } from "effect/unstable/rpc"
import { MealOpsRpcs } from "@mealops/services/rpc"
import { webTelemetryLayer } from "./telemetry.ts"

/**
 * The app's Atom runtime: one layer providing the ndjson RPC protocol,
 * one service exposing the typed MealOps client. Every query/mutation atom
 * hangs off `appRuntime`.
 */
const protocol = RpcClient.layerProtocolHttp({
  url: `${window.location.origin}/rpc`
}).pipe(Layer.provide(FetchHttpClient.layer), Layer.provide(RpcSerialization.layerNdjson))

const clientEffect = RpcClient.make(MealOpsRpcs)

export type Client = Effect.Success<typeof clientEffect>

export class MealOpsClient extends Context.Service<MealOpsClient, Client>()("web/MealOpsClient") {}

export const clientLayer: Layer.Layer<MealOpsClient> = Layer.effect(MealOpsClient)(
  clientEffect
).pipe(Layer.provide(protocol), Layer.provideMerge(webTelemetryLayer))

export const appRuntime = Atom.runtime(clientLayer)

/** Build an effect against the typed client (for query/mutation atoms). */
export const withClient = <A, E>(
  use: (client: Client) => Effect.Effect<A, E>
): Effect.Effect<A, E, MealOpsClient> =>
  Effect.gen(function* () {
    const client = yield* MealOpsClient
    return yield* use(client)
  })
