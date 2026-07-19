#!/usr/bin/env bun
/**
 * mealops — command-line client for the MealOps RPC server.
 *
 * Speaks the same wire contract as the web containers and the planning agent
 * (`MealOpsRpcs` from @mealops/services/rpc, ndjson over POST /rpc). Complex
 * payloads (recipes, plans, stock) arrive as JSON via --json or --file and
 * are decoded through the domain schemas before hitting the wire, so invalid
 * shapes fail locally with a schema error, not on the server.
 *
 *   mealops recipe list
 *   mealops plan draft --file week.json
 *   mealops cook p-2026-07-19 m-w2-3 2026-07-20
 */
import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Data, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcClientError, RpcSerialization } from "effect/unstable/rpc"
import { Argument, Command, Flag } from "effect/unstable/cli"
import { MealOpsRpcs } from "@mealops/services/rpc"
import {
  Household,
  Ingredient,
  PrepTask,
  Recipe,
  StockHolding,
  Vendor,
  WeekPlan,
  type Quantity
} from "@mealops/domain/entities"
import {
  DateISO,
  Kcal,
  MealId,
  OrderId,
  PlanId,
  ProteinGrams,
  RecipeId,
  StockItemId,
  TaskId,
  VendorId,
  makeCount,
  makeDateTimeMinute,
  makeGrams,
  makeMillilitres,
  makeNoteId
} from "@mealops/domain/primitives"

type MealOpsClient = RpcClient.FromGroup<typeof MealOpsRpcs, RpcClientError.RpcClientError>

// ---------- root ----------
const root = Command.make("mealops").pipe(
  Command.withSharedFlags({
    url: Flag.string("url").pipe(
      Flag.withDescription("MealOps server base URL"),
      Flag.withDefault(process.env.MEALOPS_URL ?? "http://localhost:8484")
    )
  }),
  Command.withDescription("Talk to a MealOps server over its RPC API")
)

const withRpc = <A, E>(f: (client: MealOpsClient) => Effect.Effect<A, E>) =>
  Effect.gen(function* () {
    const { url } = yield* root
    const base = url.replace(/\/+$/, "")
    const protocol = RpcClient.layerProtocolHttp({ url: `${base}/rpc` }).pipe(
      Layer.provide(FetchHttpClient.layer),
      Layer.provide(RpcSerialization.layerNdjson)
    )
    return yield* Effect.gen(function* () {
      const client = yield* RpcClient.make(MealOpsRpcs)
      return yield* f(client)
    }).pipe(Effect.scoped, Effect.provide(protocol))
  })

const show = (value: unknown) => Console.log(JSON.stringify(value, null, 2))

// Branded args/flags validate at parse time (CliError.InvalidValue with the
// schema's message) instead of throwing make* constructors mid-handler.
const dateArg = (name: string) => Argument.string(name).pipe(Argument.withSchema(DateISO))
const planArg = () => Argument.string("planId").pipe(Argument.withSchema(PlanId))

// ---------- JSON payload plumbing ----------
const jsonFlag = Flag.string("json").pipe(
  Flag.withDescription("Inline JSON payload"),
  Flag.optional
)
const fileFlag = Flag.fileText("file").pipe(
  Flag.withDescription("Path to a JSON payload file"),
  Flag.optional
)

/** Payload problems are user input errors: rendered as one line, no fiber trace. */
class PayloadError extends Data.TaggedError("PayloadError")<{ readonly reason: string }> {}

const decodePayload = <S extends Schema.ConstraintDecoder<unknown>>(
  schema: S,
  json: Option.Option<string>,
  file: Option.Option<string>
): Effect.Effect<S["Type"], PayloadError> =>
  Effect.try({
    try: () => {
      if (Option.isSome(json) && Option.isSome(file)) {
        throw new Error("--json and --file are mutually exclusive — pass exactly one")
      }
      const raw = Option.getOrUndefined(json) ?? Option.getOrUndefined(file)
      if (raw === undefined) throw new Error("provide the payload with --json or --file")
      return Schema.decodeUnknownSync(schema)(JSON.parse(raw)) as S["Type"]
    },
    catch: (e) => new PayloadError({ reason: e instanceof Error ? e.message : String(e) })
  })

/** list-style command with no inputs beyond the shared --url */
const listCommand = <A, E>(
  name: string,
  description: string,
  f: (client: MealOpsClient) => Effect.Effect<A, E>
) =>
  Command.make(name, {}, () => withRpc(f).pipe(Effect.flatMap(show))).pipe(
    Command.withDescription(description)
  )

/** save-style command taking a schema-checked JSON payload */
const saveCommand = <S extends Schema.ConstraintDecoder<unknown>, A, E>(
  name: string,
  description: string,
  schema: S,
  f: (client: MealOpsClient, value: S["Type"]) => Effect.Effect<A, E>
) =>
  Command.make(name, { json: jsonFlag, file: fileFlag }, ({ json, file }) =>
    decodePayload(schema, json, file).pipe(
      Effect.flatMap((value) => withRpc((c) => f(c, value))),
      Effect.flatMap(show)
    )
  ).pipe(Command.withDescription(description))

// ---------- guidance ----------
const guidanceShow = listCommand("show", "Read targets + free-text guidance", (c) => c.guidanceRead())
const guidanceSet = Command.make(
  "set",
  {
    calories: Flag.integer("calories").pipe(Flag.withSchema(Kcal), Flag.withDescription("Daily kcal target"), Flag.optional),
    protein: Flag.integer("protein").pipe(Flag.withSchema(ProteinGrams), Flag.withDescription("Daily protein grams target"), Flag.optional),
    text: Flag.string("text").pipe(Flag.withDescription("Replace the free-text guidance"), Flag.optional)
  },
  ({ calories, protein, text }) =>
    withRpc((c) =>
      Effect.gen(function* () {
        const current = yield* c.guidanceRead()
        return yield* c.guidanceUpdate({
          value: {
            calorieTarget: Option.getOrElse(calories, () => current.calorieTarget),
            proteinTarget: Option.getOrElse(protein, () => current.proteinTarget),
            guidance: Option.getOrElse(text, () => current.guidance)
          }
        })
      })
    ).pipe(Effect.flatMap(show))
).pipe(Command.withDescription("Update targets/guidance (unset fields keep their value)"))
const guidance = Command.make("guidance").pipe(
  Command.withDescription("The agent's memory: targets and preferences"),
  Command.withSubcommands([guidanceShow, guidanceSet])
)

// ---------- catalog ----------
const recipe = Command.make("recipe").pipe(
  Command.withDescription("Recipe catalog"),
  Command.withSubcommands([
    listCommand("list", "All recipes", (c) => c.recipesAll()),
    saveCommand("save", "Create/update a recipe (Recipe JSON)", Recipe, (c, r) => c.recipeSave({ recipe: r }))
  ])
)

const ingredient = Command.make("ingredient").pipe(
  Command.withDescription("Ingredient catalog"),
  Command.withSubcommands([
    listCommand("list", "All ingredients", (c) => c.ingredientsAll()),
    saveCommand("save", "Create/update an ingredient (Ingredient JSON)", Ingredient, (c, i) =>
      c.ingredientSave({ ingredient: i })
    )
  ])
)

const vendor = Command.make("vendor").pipe(
  Command.withDescription("How this household gets food"),
  Command.withSubcommands([
    listCommand("list", "All vendors", (c) => c.vendorsAll()),
    saveCommand("save", "Create/update a vendor (Vendor JSON)", Vendor, (c, v) => c.vendorSave({ vendor: v })),
    Command.make("remove", { id: Argument.string("id").pipe(Argument.withSchema(VendorId)) }, ({ id }) =>
      withRpc((c) => c.vendorRemove({ id })).pipe(
        Effect.flatMap(() => Console.log(`vendor ${id} removed`))
      )
    ).pipe(Command.withDescription("Remove a vendor"))
  ])
)

// ---------- pantry ----------
const pantry = Command.make("pantry").pipe(
  Command.withDescription("What's physically in the kitchen"),
  Command.withSubcommands([
    listCommand("list", "Every stock holding", (c) => c.pantryAll()),
    Command.make("forecast", { date: dateArg("date") }, ({ date }) =>
      withRpc((c) => c.pantryForecast({ date })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Depletion forecast as of a date (YYYY-MM-DD)")),
    saveCommand("arrived", "Record stock arriving (StockHolding JSON)", StockHolding, (c, item) =>
      c.pantryArrived({ item })
    ),
    Command.make(
      "transform",
      { source: Flag.string("source").pipe(Flag.withSchema(StockItemId), Flag.withDescription("Stock item id to consume")), json: jsonFlag, file: fileFlag },
      ({ source, json, file }) =>
        decodePayload(Schema.Array(StockHolding), json, file).pipe(
          Effect.flatMap((products) =>
            withRpc((c) => c.pantryTransform({ sourceId: source, products }))
          ),
          Effect.flatMap(show)
        )
    ).pipe(Command.withDescription("Turn one stock item into others (butchering, portioning)")),
    Command.make(
      "correct",
      {
        id: Argument.string("id").pipe(Argument.withSchema(StockItemId)),
        grams: Flag.float("grams").pipe(Flag.optional),
        ml: Flag.float("ml").pipe(Flag.optional),
        pieces: Flag.integer("pieces").pipe(Flag.optional)
      },
      ({ id, grams, ml, pieces }) => {
        const given = [
          Option.map(grams, (n): Quantity => ({ _tag: "Mass", grams: makeGrams(n) })),
          Option.map(ml, (n): Quantity => ({ _tag: "Volume", millilitres: makeMillilitres(n) })),
          Option.map(pieces, (n): Quantity => ({ _tag: "Pieces", count: makeCount(n) }))
        ].flatMap((o) => (Option.isSome(o) ? [o.value] : []))
        return Effect.gen(function* () {
          if (given.length !== 1) {
            return yield* new PayloadError({ reason: "pass exactly one of --grams, --ml, --pieces" })
          }
          const result = yield* withRpc((c) => c.pantryCorrect({ id, quantity: given[0]! }))
          yield* show(result)
        })
      }
    ).pipe(Command.withDescription("Audit correction to what reality holds (0 removes the line)"))
  ])
)

// ---------- planning ----------
const plan = Command.make("plan").pipe(
  Command.withDescription("Week plans: meals, prep tasks, orders"),
  Command.withSubcommands([
    listCommand("list", "All plans", (c) => c.planAll()),
    Command.make("show", { date: dateArg("date") }, ({ date }) =>
      withRpc((c) => c.planFor({ date })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("The plan covering a date (YYYY-MM-DD)")),
    saveCommand("draft", "Draft a week (WeekPlan JSON)", WeekPlan, (c, p) => c.planDraft({ plan: p })),
    Command.make("activate", { id: planArg() }, ({ id }) =>
      withRpc((c) => c.planActivate({ planId: id })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Activate a drafted plan")),
    Command.make("add-task", { id: planArg(), json: jsonFlag, file: fileFlag }, ({ id, json, file }) =>
      decodePayload(PrepTask, json, file).pipe(
        Effect.flatMap((task) => withRpc((c) => c.planAddTask({ planId: id, task }))),
        Effect.flatMap(show)
      )
    ).pipe(Command.withDescription("Add a prep task to any plan, active included (PrepTask JSON)")),
    Command.make(
      "remove-task",
      { plan: planArg(), task: Argument.string("taskId").pipe(Argument.withSchema(TaskId)) },
      ({ plan: planId, task }) =>
        withRpc((c) => c.planRemoveTask({ planId, taskId: task })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Remove a prep task")),
    Command.make(
      "swap-meal",
      {
        plan: planArg(),
        meal: Argument.string("mealId").pipe(Argument.withSchema(MealId)),
        recipe: Flag.string("recipe").pipe(Flag.withSchema(RecipeId), Flag.optional),
        kind: Flag.choice("kind", ["cook", "reheat", "no-cook", "prep"]).pipe(Flag.optional)
      },
      ({ plan: planId, meal, recipe: recipeId, kind }) => {
        const change = {
          ...Option.match(recipeId, { onNone: () => ({}), onSome: (r) => ({ recipeId: r }) }),
          ...Option.match(kind, { onNone: () => ({}), onSome: (k) => ({ cookKind: k }) })
        }
        return Effect.gen(function* () {
          if (Object.keys(change).length === 0) {
            return yield* new PayloadError({ reason: "pass --recipe and/or --kind" })
          }
          const result = yield* withRpc((c) =>
            c.planSwapMeal({ planId, mealId: meal, change: change as never })
          )
          yield* show(result)
        })
      }
    ).pipe(Command.withDescription("Swap what a meal is (recipe and/or cook kind)")),
    Command.make(
      "propose-orders",
      { id: planArg(), today: Flag.string("today").pipe(Flag.withSchema(DateISO), Flag.withDescription("YYYY-MM-DD")) },
      ({ id, today }) =>
        withRpc((c) => c.ordersPropose({ planId: id, today })).pipe(
          Effect.flatMap(show)
        )
    ).pipe(Command.withDescription("Derive vendor orders: plan needs net of pantry"))
  ])
)

// ---------- kitchen ----------
const cook = Command.make(
  "cook",
  { plan: planArg(), meal: Argument.string("mealId").pipe(Argument.withSchema(MealId)), date: dateArg("date") },
  ({ plan: planId, meal, date }) =>
    withRpc((c) =>
      c.kitchenCook({ planId, mealId: meal, date })
    ).pipe(Effect.flatMap(show))
).pipe(Command.withDescription("Mark a meal cooked (pantry math happens server-side; reheats consume nothing)"))

const taskDone = Command.make(
  "task-done",
  { plan: planArg(), task: Argument.string("taskId").pipe(Argument.withSchema(TaskId)) },
  ({ plan: planId, task }) =>
    withRpc((c) => c.kitchenCompleteTask({ planId, taskId: task })).pipe(
      Effect.flatMap(show)
    )
).pipe(Command.withDescription("Complete a prep task"))

// ---------- procurement ----------
const order = Command.make("order").pipe(
  Command.withDescription("Vendor order lifecycle"),
  Command.withSubcommands([
    Command.make(
      "placed",
      {
        plan: planArg(),
        order: Argument.string("orderId").pipe(Argument.withSchema(OrderId)),
        eta: Flag.string("eta").pipe(Flag.withSchema(DateISO), Flag.withDescription("Expected arrival YYYY-MM-DD"), Flag.optional)
      },
      ({ plan: planId, order: orderId, eta }) =>
        withRpc((c) =>
          c.orderPlaced({
            planId,
            orderId,
            ...Option.match(eta, { onNone: () => ({}), onSome: (d) => ({ eta: d }) })
          })
        ).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Mark a proposed order as placed")),
    Command.make(
      "arrived",
      { plan: planArg(), order: Argument.string("orderId").pipe(Argument.withSchema(OrderId)), date: dateArg("date") },
      ({ plan: planId, order: orderId, date }) =>
        withRpc((c) =>
          c.orderArrived({ planId, orderId, date })
        ).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Record an order arriving (stocks the pantry)"))
  ])
)

// ---------- journal ----------
const pad = (n: number) => String(n).padStart(2, "0")
const nowMinute = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const journal = Command.make("journal").pipe(
  Command.withDescription("The shared notebook between Shane and the agent"),
  Command.withSubcommands([
    listCommand("list", "Full timeline", (c) => c.journalTimeline()),
    Command.make(
      "log",
      {
        text: Argument.string("text"),
        author: Flag.choice("author", ["user", "agent"]).pipe(Flag.withDefault("agent")),
        tags: Flag.string("tag").pipe(Flag.optional)
      },
      ({ text, author, tags }) =>
        withRpc((c) =>
          c.journalLog({
            note: {
              id: makeNoteId(`n-${crypto.randomUUID().slice(0, 8)}`),
              at: makeDateTimeMinute(nowMinute()),
              author,
              text,
              tags: Option.match(tags, {
                onNone: () => [],
                onSome: (t) =>
                  t
                    .split(",")
                    .map((tag) => tag.trim())
                    .filter((tag) => tag.length > 0)
              })
            }
          })
        ).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Append a note (id/timestamp generated; --tag a,b)"))
  ])
)

// ---------- household / appearance / guidance roots ----------
const household = Command.make("household").pipe(
  Command.withDescription("Who eats here"),
  Command.withSubcommands([
    listCommand("show", "The household", (c) => c.householdRead()),
    saveCommand("save", "Create/update the household (Household JSON)", Household, (c, h) =>
      c.householdSave({ household: h })
    )
  ])
)

const appearance = listCommand("appearance", "Current palette + color scheme", (c) => c.appearanceRead())

// ---------- assemble & run ----------
const cli = root.pipe(
  Command.withSubcommands([
    guidance,
    plan,
    pantry,
    cook,
    taskDone,
    order,
    recipe,
    ingredient,
    vendor,
    journal,
    household,
    appearance
  ])
)

cli.pipe(
  Command.run({ version: "0.1.0" }),
  Effect.catchTag("PayloadError", (e) =>
    Console.error(`payload rejected: ${e.reason}`).pipe(
      Effect.andThen(Effect.sync(() => {
        process.exitCode = 1
      }))
    )
  ),
  Effect.provide(BunServices.layer),
  BunRuntime.runMain
)
