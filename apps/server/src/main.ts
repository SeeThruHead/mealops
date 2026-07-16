import { Layer } from "effect"
import { HttpRouter } from "effect/unstable/http"
import { layer as dbLayer } from "@mealops/db"
import { ApiRoutes } from "./routes.ts"

const DB_PATH = process.env.MEALOPS_DB ?? "mealops.db"
const PORT = Number(process.env.PORT ?? 8484)
const STATIC_DIR = process.env.MEALOPS_STATIC ?? new URL("../../web/dist", import.meta.url).pathname

const appLayer = ApiRoutes.pipe(Layer.provide(dbLayer(DB_PATH)))

const { handler } = HttpRouter.toWebHandler(appLayer)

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
    if (url.pathname.startsWith("/api/")) return handler(request)
    const file = await staticFile(url.pathname)
    if (file) return file
    // SPA fallback
    const index = await staticFile("/")
    return index ?? new Response("not found", { status: 404 })
  }
})

console.log(`mealops server on :${PORT} (db: ${DB_PATH})`)
