import { Layer } from "effect"
import { Effect } from "effect"
import { HttpRouter } from "effect/unstable/http"
import { RpcSerialization, RpcServer } from "effect/unstable/rpc"
import { sqliteClient, sqliteRepos } from "@mealops/persistence"
import { telemetryLayer } from "./telemetry.ts"
import {
  MealOpsRpcs,
  rpcHandlers,
  appearanceLive,
  forecastLive,
  pantryLive,
  planningLive,
  kitchenLive,
  procurementLive,
  recipeCatalogLive,
  journalLive,
  householdLive,
  vendorsLive
} from "@mealops/services"
import { guidanceLive } from "@mealops/services/guidance"

const DB_PATH = process.env.MEALOPS_DB ?? "mealops.db"
const PORT = Number(process.env.PORT ?? 8484)
const STATIC_DIR = process.env.MEALOPS_STATIC ?? new URL("../../web/dist", import.meta.url).pathname

const services = Layer.mergeAll(
  appearanceLive,
  forecastLive,
  pantryLive,
  planningLive,
  kitchenLive,
  procurementLive,
  recipeCatalogLive,
  journalLive,
  householdLive,
  vendorsLive,
  guidanceLive
)

const appLayer = rpcHandlers.pipe(
  Layer.provide(services),
  Layer.provide(sqliteRepos),
  Layer.provide(sqliteClient(DB_PATH)),
  Layer.provideMerge(telemetryLayer)
)

const RpcRoute = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const httpEffect = yield* RpcServer.toHttpEffect(MealOpsRpcs)
    yield* router.add("POST", "/rpc", httpEffect)
  })
).pipe(Layer.provide(appLayer), Layer.provide(RpcSerialization.layerNdjson))

const { handler } = HttpRouter.toWebHandler(RpcRoute)

const staticFile = async (pathname: string): Promise<Response | null> => {
  const rel = pathname === "/" ? "/index.html" : pathname
  const file = Bun.file(`${STATIC_DIR}${rel}`)
  if (await file.exists()) return new Response(file)
  return null
}

Bun.serve({
  port: PORT,
  fetch: async (request) => {
    const url = new URL(request.url)
    if (url.pathname === "/rpc" || url.pathname === "/rpc/") {
      // RpcClient posts to "<base>/" — normalize before routing
      const normalized =
        url.pathname === "/rpc"
          ? request
          : new Request(new URL("/rpc", url.origin), request)
      return handler(normalized)
    }
    if (url.pathname === "/api/health") return Response.json({ ok: true })
    if (url.pathname === "/otlp" && request.method === "POST") {
      // browser span passthrough to the collector (CORS/Tailscale friendly)
      const target = process.env.MEALOPS_OTLP
      if (!target) return new Response(null, { status: 404 })
      return fetch(target, {
        method: "POST",
        headers: { "content-type": request.headers.get("content-type") ?? "application/json" },
        body: await request.arrayBuffer()
      }).then((r) => new Response(null, { status: r.status }))
    }
    if (url.pathname === "/api/me") {
      // Tailscale-only deployment: identity arrives via forward-auth headers
      // (TinyAuth / Pocket ID). Fall back to a local identity in dev.
      const name =
        request.headers.get("remote-user") ??
        request.headers.get("x-forwarded-user") ??
        "local"
      return Response.json({ name })
    }
    const file = await staticFile(url.pathname)
    if (file) return file
    const index = await staticFile("/")
    return index ?? new Response("not found", { status: 404 })
  }
})

console.log(`mealops server on :${PORT} (db: ${DB_PATH}, rpc: /rpc, otlp: ${process.env.MEALOPS_OTLP ?? "off"})`)
