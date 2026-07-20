#!/usr/bin/env bun

import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Data, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcClientError, RpcSerialization } from "effect/unstable/rpc"
import { Argument, Command, Flag } from "effect/unstable/cli"
import { MealOpsRpcs } from "@mealops/services/rpc"
import type { MealChange } from "@mealops/services/planning"
import { netOfTare } from "@mealops/domain/rules"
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
  IngredientId,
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
  makeDateISO,
  makeGrams,
  makeGramsPerMillilitre,
  makeMillilitres
} from "@mealops/domain/primitives"

type MealOpsClient = RpcClient.FromGroup<typeof MealOpsRpcs, RpcClientError.RpcClientError>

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

const dateArg = (name: string) => Argument.string(name).pipe(Argument.withSchema(DateISO))
const planArg = () => Argument.string("planId").pipe(Argument.withSchema(PlanId))

const jsonFlag = Flag.string("json").pipe(
  Flag.withDescription("Inline JSON payload"),
  Flag.optional
)
const fileFlag = Flag.fileText("file").pipe(
  Flag.withDescription("Path to a JSON payload file"),
  Flag.optional
)

export class PayloadError extends Data.TaggedError("PayloadError")<{ readonly reason: string }> {}

export const decodePayload = <S extends Schema.ConstraintDecoder<unknown>>(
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
      return Schema.decodeUnknownSync(schema)(JSON.parse(raw))
    },
    catch: (e) => new PayloadError({ reason: e instanceof Error ? e.message : String(e) })
  })

const listCommand = <A, E>(
  name: string,
  description: string,
  f: (client: MealOpsClient) => Effect.Effect<A, E>
) =>
  Command.make(name, {}, () => withRpc(f).pipe(Effect.flatMap(show))).pipe(
    Command.withDescription(description)
  )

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

const recipe = Command.make("recipe").pipe(
  Command.withDescription("Recipe catalog"),
  Command.withSubcommands([
    listCommand("list", "All recipes", (c) => c.recipesAll()),
    saveCommand("save", "Create/update a recipe (Recipe JSON)", Recipe, (c, r) => c.recipeSave({ recipe: r }))
  ])
)

const calibrate = Command.make(
  "calibrate",
  {
    id: Argument.string("ingredientId").pipe(Argument.withSchema(IngredientId)),
    tbspWeighs: Flag.float("tbsp-weighs").pipe(
      Flag.withDescription("Measured grams of one tablespoon — sets density"),
      Flag.optional
    ),
    density: Flag.float("density").pipe(
      Flag.withDescription("Grams per millilitre, if measured directly"),
      Flag.optional
    ),
    pieceMass: Flag.float("piece-mass").pipe(
      Flag.withDescription("Measured grams of one piece"),
      Flag.optional
    ),
    tare: Flag.float("tare").pipe(
      Flag.withDescription("Empty-container grams for weigh-the-bottle"),
      Flag.optional
    )
  },
  ({ id, tbspWeighs, density, pieceMass, tare }) =>
    Effect.gen(function* () {
      const fromTbsp = Option.map(tbspWeighs, (g) => makeGramsPerMillilitre(g / 15))
      const densityGiven = Option.orElse(
        Option.map(density, makeGramsPerMillilitre),
        () => fromTbsp
      )
      if (Option.isNone(densityGiven) && Option.isNone(pieceMass) && Option.isNone(tare)) {
        return yield* new PayloadError({
          reason: "pass at least one of --tbsp-weighs, --density, --piece-mass, --tare"
        })
      }
      const result = yield* withRpc((c) =>
        Effect.gen(function* () {
          const all = yield* c.ingredientsAll()
          const existing = all.find((i) => i.id === id)
          if (existing === undefined) {
            return yield* new PayloadError({ reason: `no ingredient ${id}` })
          }
          const measurement = {
            ...existing.measurement,
            ...Option.match(densityGiven, { onNone: () => ({}), onSome: (d) => ({ density: d }) }),
            ...Option.match(pieceMass, {
              onNone: () => ({}),
              onSome: (g) => ({ pieceMassGrams: makeGrams(g) })
            }),
            ...Option.match(tare, {
              onNone: () => ({}),
              onSome: (g) => ({ tareGrams: makeGrams(g) })
            })
          }
          return yield* c.ingredientSave({ ingredient: { ...existing, measurement } })
        })
      )
      yield* show(result)
    })
).pipe(
  Command.withDescription(
    "Record a measured calibration: density (weigh a tablespoon), piece mass, or container tare"
  )
)

const ingredient = Command.make("ingredient").pipe(
  Command.withDescription("Ingredient catalog"),
  Command.withSubcommands([
    listCommand("list", "All ingredients", (c) => c.ingredientsAll()),
    saveCommand("save", "Create/update an ingredient (Ingredient JSON)", Ingredient, (c, i) =>
      c.ingredientSave({ ingredient: i })
    ),
    calibrate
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
      "weigh",
      {
        id: Argument.string("stockId").pipe(Argument.withSchema(StockItemId)),
        gross: Flag.float("gross").pipe(
          Flag.withDescription("Whole-container weight in grams, contents included")
        )
      },
      ({ id, gross }) =>
        withRpc((c) =>
          Effect.gen(function* () {
            const stock = (yield* c.pantryAll()).find((s) => s.id === id)
            if (stock === undefined) {
              return yield* new PayloadError({ reason: `no stock item ${id}` })
            }
            const profile = (yield* c.ingredientsAll()).find(
              (i) => i.id === stock.ingredientId
            )?.measurement
            const net = netOfTare(gross, profile)
            if (net === null) {
              return yield* new PayloadError({
                reason:
                  profile?.tareGrams === undefined
                    ? `no tare recorded for ${stock.ingredientId} — run: ingredient calibrate ${stock.ingredientId} --tare <grams>`
                    : `gross ${gross} g is lighter than the ${profile.tareGrams} g tare`
              })
            }
            return yield* c.pantryCorrect({ id, quantity: net })
          })
        ).pipe(Effect.flatMap(show))
    ).pipe(
      Command.withDescription("Weigh the whole container; tare + density turn it into what's left")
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
          const [quantity, ...extra] = given
          if (quantity === undefined || extra.length > 0) {
            return yield* new PayloadError({ reason: "pass exactly one of --grams, --ml, --pieces" })
          }
          const result = yield* withRpc((c) => c.pantryCorrect({ id, quantity }))
          yield* show(result)
        })
      }
    ).pipe(Command.withDescription("Audit correction to what reality holds (0 removes the line)"))
  ])
)

const nextDay = (date: DateISO): DateISO => {
  const dt = new Date(`${date}T00:00:00Z`)
  dt.setUTCDate(dt.getUTCDate() + 1)
  return makeDateISO(dt.toISOString().slice(0, 10))
}


const dayClear = Command.make(
  "clear",
  {
    date: dateArg("date"),
    note: Flag.string("note").pipe(
      Flag.withDescription("Why the day is off-plan — journaled alongside the change"),
      Flag.optional
    )
  },
  ({ date, note }) =>
    withRpc((c) =>
      Effect.gen(function* () {
        const plan = yield* c.planFor({ date })
        const meals = plan.meals.filter((m) => m.date === date && m.state._tag === "Planned")
        const tasks = plan.tasks.filter((t) => t.date === date && t.state._tag === "Open")
        yield* Effect.forEach(
          meals,
          (m) => c.planRemoveMeal({ planId: plan.id, mealId: m.id }),
          { discard: true }
        )
        yield* Effect.forEach(
          tasks,
          (t) =>
            c.planRemoveTask({ planId: plan.id, taskId: t.id }).pipe(
              Effect.andThen(c.planAddTask({ planId: plan.id, task: { ...t, date: nextDay(date) } }))
            ),
          { discard: true }
        )
        yield* c.journalLog({
          draft: {
            author: "user",
            text: [
              `Cleared ${date}: removed ${meals.length} planned meal${meals.length === 1 ? "" : "s"}, deferred ${tasks.length} open task${tasks.length === 1 ? "" : "s"} to ${nextDay(date)}.`,
              ...(Option.isSome(note) ? [note.value] : [])
            ].join(" "),
            tags: ["off-plan"]
          }
        })
        return yield* c.planFor({ date })
      })
    ).pipe(Effect.flatMap(show))
).pipe(
  Command.withDescription(
    "Off-plan day: remove the day's uncooked meals, defer its open tasks to tomorrow, journal why"
  )
)

const day = Command.make("day").pipe(
  Command.withDescription("Intent workflows over a single day"),
  Command.withSubcommands([dayClear])
)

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
      "remove-meal",
      { plan: planArg(), meal: Argument.string("mealId").pipe(Argument.withSchema(MealId)) },
      ({ plan: planId, meal }) =>
        withRpc((c) => c.planRemoveMeal({ planId, mealId: meal })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Remove an uncooked meal from a plan")),
    Command.make(
      "swap-meal",
      {
        plan: planArg(),
        meal: Argument.string("mealId").pipe(Argument.withSchema(MealId)),
        recipe: Flag.string("recipe").pipe(Flag.withSchema(RecipeId), Flag.optional),
        kind: Flag.choice("kind", ["cook", "reheat", "no-cook", "prep"]).pipe(Flag.optional)
      },
      ({ plan: planId, meal, recipe: recipeId, kind }) =>
        Effect.gen(function* () {
          const change: MealChange | null = Option.isSome(recipeId)
            ? {
                recipeId: recipeId.value,
                ...Option.match(kind, { onNone: () => ({}), onSome: (k) => ({ cookKind: k }) })
              }
            : Option.isSome(kind)
              ? { cookKind: kind.value }
              : null
          if (change === null) {
            return yield* new PayloadError({ reason: "pass --recipe and/or --kind" })
          }
          const result = yield* withRpc((c) => c.planSwapMeal({ planId, mealId: meal, change }))
          yield* show(result)
        })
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
            draft: {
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
    ).pipe(Command.withDescription("Append a note (server mints id + timestamp; --tag a,b)"))
  ])
)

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

const cli = root.pipe(
  Command.withSubcommands([
    guidance,
    day,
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
  Effect.catchTag("RpcFailure", (e) =>
    Console.error(`server refused: ${e.reason}${e.detail !== undefined ? ` ${e.detail}` : ""}`).pipe(
      Effect.andThen(Effect.sync(() => {
        process.exitCode = 1
      }))
    )
  ),
  Effect.provide(BunServices.layer),
  BunRuntime.runMain
)
