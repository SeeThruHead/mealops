#!/usr/bin/env bun

import { BunRuntime, BunServices } from "@effect/platform-bun"
import { Console, Data, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient } from "effect/unstable/http"
import { RpcClient, RpcClientError, RpcSerialization } from "effect/unstable/rpc"
import { Argument, Command, Flag } from "effect/unstable/cli"
import { MealOpsRpcs } from "@mealops/services/rpc"
import type { MealChange } from "@mealops/services/planning"
import { addDays, netOfTare, tareOf, volumeOf } from "@mealops/domain/rules"
import {
  DayShape,
  FlowPlan,
  projectQueue,
  queueFromDatedItems
} from "@mealops/domain/sequence"
import { cooksOf, makesOf, prepsOf } from "@mealops/domain/entities"
import {
  AcquisitionMethod,
  CookState,
  Household,
  Ingredient,
  MakeItem,
  MakeState,
  PrepItem,
  Quantity,
  Recipe,
  StockHolding,
  TaskState,
  Vendor,
  WeekPlan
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
  makeKcal,
  makeMillilitres,
  makePortionCount,
  makeTaskId,
  makeProteinGrams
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

const show = <A>(value: A) => Console.log(JSON.stringify(value, null, 2))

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

const quantityFlags = {
  grams: Flag.float("grams").pipe(Flag.optional),
  ml: Flag.float("ml").pipe(Flag.optional),
  pieces: Flag.integer("pieces").pipe(Flag.optional),
  tsp: Flag.float("tsp").pipe(Flag.optional),
  tbsp: Flag.float("tbsp").pipe(Flag.optional),
  cup: Flag.float("cup").pipe(Flag.optional)
}

type QuantityFlagValues = {
  grams: Option.Option<number>
  ml: Option.Option<number>
  pieces: Option.Option<number>
  tsp: Option.Option<number>
  tbsp: Option.Option<number>
  cup: Option.Option<number>
}

const quantityFromFlags = (v: QuantityFlagValues): Effect.Effect<Quantity, PayloadError> => {
  const given: Array<Quantity> = [
    Option.map(v.grams, (n): Quantity => Quantity.cases.Mass.make({ grams: makeGrams(n) })),
    Option.map(v.ml, (n): Quantity => Quantity.cases.Volume.make({ millilitres: makeMillilitres(n) })),
    Option.map(v.pieces, (n): Quantity => Quantity.cases.Pieces.make({ count: makeCount(n) })),
    Option.map(v.tsp, (n) => volumeOf(n, "tsp")),
    Option.map(v.tbsp, (n) => volumeOf(n, "tbsp")),
    Option.map(v.cup, (n) => volumeOf(n, "cup"))
  ].flatMap((o) => (Option.isSome(o) ? [o.value] : []))

  const [quantity, ...extra] = given

  return quantity === undefined || extra.length > 0
    ? Effect.fail(
        new PayloadError({ reason: "pass exactly one of --grams, --ml, --pieces, --tsp, --tbsp, --cup" })
      )
    : Effect.succeed(quantity)
}

const updateRecipe = (
  id: RecipeId,
  f: (r: Recipe) => Effect.Effect<Recipe, PayloadError>
) =>
  withRpc((c) =>
    Effect.gen(function* () {
      const existing = (yield* c.recipesAll()).find((r) => r.id === id)

      if (existing === undefined) return yield* new PayloadError({ reason: `no recipe ${id}` })
      const next = yield* f(existing)

      return yield* c.recipeSave({ recipe: next })
    })
  ).pipe(Effect.flatMap(show))

const recipeArg = () => Argument.string("recipeId").pipe(Argument.withSchema(RecipeId))
const ingredientIdArg = () => Argument.string("ingredientId").pipe(Argument.withSchema(IngredientId))

const stepIndexOf = (r: Recipe, n: number): Effect.Effect<number, PayloadError> =>
  n < 1 || n > r.steps.length
    ? Effect.fail(new PayloadError({ reason: `step ${n} is out of range 1..${r.steps.length}` }))
    : Effect.succeed(n - 1)

const recipe = Command.make("recipe").pipe(
  Command.withDescription("Recipe catalog"),
  Command.withSubcommands([
    listCommand("list", "All recipes", (c) => c.recipesAll()),
    Command.make("show", { id: recipeArg() }, ({ id }) =>
      withRpc((c) => c.recipesAll()).pipe(
        Effect.flatMap((all) => {
          const r = all.find((x) => x.id === id)

          return r === undefined
            ? Effect.fail(new PayloadError({ reason: `no recipe ${id}` }))
            : show(r)
        })
      )
    ).pipe(Command.withDescription("One recipe in full")),
    saveCommand("save", "Create/update a recipe (Recipe JSON)", Recipe, (c, r) => c.recipeSave({ recipe: r })),
    Command.make(
      "set",
      {
        id: recipeArg(),
        name: Flag.string("name").pipe(Flag.optional),
        summary: Flag.string("summary").pipe(Flag.optional),
        servings: Flag.integer("servings").pipe(Flag.optional),
        minutes: Flag.integer("minutes").pipe(Flag.optional),
        kcal: Flag.integer("kcal").pipe(Flag.optional),
        protein: Flag.float("protein").pipe(Flag.optional)
      },
      ({ id, name, summary, servings, minutes, kcal, protein }) =>
        updateRecipe(id, (r) => {
          const macros =
            Option.isSome(kcal) || Option.isSome(protein)
              ? {
                  macrosPerServing: {
                    kcal: makeKcal(Option.getOrElse(kcal, () => r.macrosPerServing?.kcal ?? 0)),
                    protein: makeProteinGrams(
                      Option.getOrElse(protein, () => r.macrosPerServing?.protein ?? 0)
                    )
                  }
                }
              : {}

          return Effect.succeed({
            ...r,
            ...Option.match(name, { onNone: () => ({}), onSome: (v) => ({ name: v }) }),
            ...Option.match(summary, { onNone: () => ({}), onSome: (v) => ({ summary: v }) }),
            ...Option.match(servings, {
              onNone: () => ({}),
              onSome: (v) => ({ servings: makePortionCount(v) })
            }),
            ...Option.match(minutes, { onNone: () => ({}), onSome: (v) => ({ totalMinutes: v }) }),
            ...macros
          })
        })
    ).pipe(Command.withDescription("Update scalar fields: name, summary, servings, minutes, macros")),
    Command.make(
      "set-ingredient",
      {
        id: recipeArg(),
        ingredient: ingredientIdArg(),
        ...quantityFlags,
        note: Flag.string("note").pipe(Flag.optional)
      },
      ({ id, ingredient, note, ...qf }) =>
        updateRecipe(id, (r) =>
          quantityFromFlags(qf).pipe(
            Effect.map((quantity) => {
              const line = {
                ingredientId: ingredient,
                quantity,
                ...Option.match(note, { onNone: () => ({}), onSome: (n) => ({ note: n }) })
              }

              const exists = r.ingredients.some((i) => i.ingredientId === ingredient)

              return {
                ...r,
                ingredients: exists
                  ? r.ingredients.map((i) => (i.ingredientId === ingredient ? line : i))
                  : [...r.ingredients, line]
              }
            })
          )
        )
    ).pipe(
      Command.withDescription("Add or update one ingredient line (kitchen units welcome: --tbsp 2)")
    ),
    Command.make(
      "remove-ingredient",
      { id: recipeArg(), ingredient: ingredientIdArg() },
      ({ id, ingredient }) =>
        updateRecipe(id, (r) =>
          r.ingredients.some((i) => i.ingredientId === ingredient)
            ? Effect.succeed({
                ...r,
                ingredients: r.ingredients.filter((i) => i.ingredientId !== ingredient)
              })
            : Effect.fail(new PayloadError({ reason: `${ingredient} is not in ${id}` }))
        )
    ).pipe(Command.withDescription("Remove one ingredient line")),
    Command.make("remove", { id: recipeArg() }, ({ id }) =>
      withRpc((c) => c.recipeRemove({ id })).pipe(
        Effect.andThen(Console.log(`removed ${id}`))
      )
    ).pipe(Command.withDescription("Delete a recipe (refused while any plan references it)")),
    Command.make(
      "set-step",
      { id: recipeArg(), n: Argument.integer("n"), text: Argument.string("text") },
      ({ id, n, text }) =>
        updateRecipe(id, (r) =>
          stepIndexOf(r, n).pipe(
            Effect.map((i) => ({ ...r, steps: r.steps.map((s, j) => (j === i ? text : s)) }))
          )
        )
    ).pipe(Command.withDescription("Replace step n (1-indexed)")),
    Command.make(
      "add-step",
      {
        id: recipeArg(),
        text: Argument.string("text"),
        at: Flag.integer("at").pipe(Flag.withDescription("1-indexed position; appends if omitted"), Flag.optional)
      },
      ({ id, text, at }) =>
        updateRecipe(id, (r) =>
          Effect.succeed(
            Option.match(at, {
              onNone: () => ({ ...r, steps: [...r.steps, text] }),
              onSome: (n) => {
                const i = Math.max(0, Math.min(r.steps.length, n - 1))

                return { ...r, steps: [...r.steps.slice(0, i), text, ...r.steps.slice(i)] }
              }
            })
          )
        )
    ).pipe(Command.withDescription("Insert a step (appends by default)")),
    Command.make(
      "remove-step",
      { id: recipeArg(), n: Argument.integer("n") },
      ({ id, n }) =>
        updateRecipe(id, (r) =>
          stepIndexOf(r, n).pipe(
            Effect.map((i) => ({ ...r, steps: r.steps.filter((_, j) => j !== i) }))
          )
        )
    ).pipe(Command.withDescription("Remove step n (1-indexed)"))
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

const updateIngredient = (
  id: IngredientId,
  f: (i: Ingredient) => Effect.Effect<Ingredient, PayloadError>
) =>
  withRpc((c) =>
    Effect.gen(function* () {
      const existing = (yield* c.ingredientsAll()).find((i) => i.id === id)

      if (existing === undefined) return yield* new PayloadError({ reason: `no ingredient ${id}` })
      const next = yield* f(existing)

      return yield* c.ingredientSave({ ingredient: next })
    })
  ).pipe(Effect.flatMap(show))

const ingredient = Command.make("ingredient").pipe(
  Command.withDescription("Ingredient catalog"),
  Command.withSubcommands([
    listCommand("list", "All ingredients", (c) => c.ingredientsAll()),
    Command.make("show", { id: ingredientIdArg() }, ({ id }) =>
      withRpc((c) => c.ingredientsAll()).pipe(
        Effect.flatMap((all) => {
          const i = all.find((x) => x.id === id)

          return i === undefined
            ? Effect.fail(new PayloadError({ reason: `no ingredient ${id}` }))
            : show(i)
        })
      )
    ).pipe(Command.withDescription("One ingredient in full")),
    saveCommand("save", "Create/update an ingredient (Ingredient JSON)", Ingredient, (c, i) =>
      c.ingredientSave({ ingredient: i })
    ),
    Command.make(
      "set",
      {
        id: ingredientIdArg(),
        name: Flag.string("name").pipe(Flag.optional),
        location: Flag.choice("location", ["fridge", "freezer", "pantry"]).pipe(Flag.optional),
        vendor: Flag.string("vendor").pipe(Flag.withSchema(VendorId), Flag.optional)
      },
      ({ id, name, location, vendor }) =>
        updateIngredient(id, (i) =>
          Effect.succeed({
            ...i,
            ...Option.match(name, { onNone: () => ({}), onSome: (v) => ({ name: v }) }),
            ...Option.match(location, { onNone: () => ({}), onSome: (v) => ({ defaultLocation: v }) }),
            ...Option.match(vendor, { onNone: () => ({}), onSome: (v) => ({ preferredVendor: v }) })
          })
        )
    ).pipe(Command.withDescription("Update name, default location, or preferred vendor")),
    Command.make(
      "set-nutrition",
      {
        id: ingredientIdArg(),
        ...quantityFlags,
        kcal: Flag.integer("kcal"),
        protein: Flag.float("protein"),
        carbs: Flag.float("carbs").pipe(Flag.optional),
        fat: Flag.float("fat").pipe(Flag.optional)
      },
      ({ id, kcal, protein, carbs, fat, ...qf }) =>
        updateIngredient(id, (i) =>
          quantityFromFlags(qf).pipe(
            Effect.map((basis) => ({
              ...i,
              nutrition: {
                basis,
                kcal: makeKcal(kcal),
                proteinG: makeProteinGrams(protein),
                ...Option.match(carbs, { onNone: () => ({}), onSome: (v) => ({ carbsG: makeGrams(v) }) }),
                ...Option.match(fat, { onNone: () => ({}), onSome: (v) => ({ fatG: makeGrams(v) }) })
              }
            }))
          )
        )
    ).pipe(
      Command.withDescription("Record label facts: basis quantity (--cup 1 / --grams 100) + macros")
    ),
    calibrate
  ])
)

const vendorSetFold = Command.make(
  "set-fold",
  {
    id: Argument.string("vendorId").pipe(Argument.withSchema(VendorId)),
    below: Flag.integer("below").pipe(
      Flag.withDescription("Delivery orders with fewer items than this fold into the default store trip")
    )
  },
  ({ id, below }) =>
    withRpc((c) =>
      Effect.gen(function* () {
        const vendor = (yield* c.vendorsAll()).find((v) => v.id === id)

        if (vendor === undefined) return yield* new PayloadError({ reason: `no vendor ${id}` })

        if (!AcquisitionMethod.isAnyOf(["Delivery"])(vendor.method)) {
          return yield* new PayloadError({ reason: `${id} is not a delivery vendor` })
        }

        return yield* c.vendorSave({
          vendor: { ...vendor, method: { ...vendor.method, foldBelow: makeCount(below) } }
        })
      })
    ).pipe(Effect.flatMap(show))
).pipe(Command.withDescription("Delivery economics: orders under N items aren't worth the fee"))

const householdSetStore = Command.make(
  "set-store",
  { id: Argument.string("vendorId").pipe(Argument.withSchema(VendorId)) },
  ({ id }) =>
    withRpc((c) =>
      Effect.gen(function* () {
        const household = yield* c.householdRead()

        return yield* c.householdSave({ household: { ...household, defaultStore: id } })
      })
    ).pipe(Effect.flatMap(show))
).pipe(Command.withDescription("The walk-up store that absorbs folded micro-orders and par restocks"))

const vendor = Command.make("vendor").pipe(
  Command.withDescription("How this household gets food"),
  Command.withSubcommands([
    listCommand("list", "All vendors", (c) => c.vendorsAll()),
    saveCommand("save", "Create/update a vendor (Vendor JSON)", Vendor, (c, v) => c.vendorSave({ vendor: v })),
    Command.make("remove", { id: Argument.string("id").pipe(Argument.withSchema(VendorId)) }, ({ id }) =>
      withRpc((c) => c.vendorRemove({ id })).pipe(
        Effect.flatMap(() => Console.log(`vendor ${id} removed`))
      )
    ).pipe(Command.withDescription("Remove a vendor")),
    vendorSetFold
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

            const profile = Option.fromUndefinedOr(
              (yield* c.ingredientsAll()).find((i) => i.id === stock.ingredientId)?.measurement
            )

            const tare = Option.flatMap(profile, tareOf)
            const net = netOfTare(gross, profile)

            const failure = Option.match(tare, {
              onNone: () =>
                `no tare recorded for ${stock.ingredientId} — run: ingredient calibrate ${stock.ingredientId} --tare <grams>`,
              onSome: (t) => `gross ${gross} g is lighter than the ${t} g tare`
            })

            const quantity = yield* Option.match(net, {
              onNone: () => Effect.fail(new PayloadError({ reason: failure })),
              onSome: Effect.succeed
            })

            return yield* c.pantryCorrect({ id, quantity })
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
          Option.map(grams, (n): Quantity => Quantity.cases.Mass.make({ grams: makeGrams(n) })),
          Option.map(ml, (n): Quantity => Quantity.cases.Volume.make({ millilitres: makeMillilitres(n) })),
          Option.map(pieces, (n): Quantity => Quantity.cases.Pieces.make({ count: makeCount(n) }))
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
        const meals = cooksOf(plan.items).filter((m) => m.date === date && CookState.isAnyOf(["Planned"])(m.state))
        const tasks = prepsOf(plan.items).filter((t) => t.date === date && TaskState.isAnyOf(["Open"])(t.state))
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

const daySlip = Command.make(
  "slip",
  {
    date: dateArg("date"),
    by: Flag.integer("by").pipe(
      Flag.withDescription("How many days to push everything forward; pull back with --by=-1"),
      Flag.withDefault(1)
    ),
    note: Flag.string("note").pipe(
      Flag.withDescription("Why the day slipped — journaled alongside the change"),
      Flag.optional
    )
  },
  ({ date, by, note }) =>
    withRpc((c) =>
      Effect.gen(function* () {
        const plan = yield* c.planFor({ date })
        const outcome = yield* c.planSlipDay({ planId: plan.id, fromDate: date, byDays: by })
        const stranded = outcome.stranded
        yield* c.journalLog({
          draft: {
            author: "user",
            text: [
              `Slipped ${date} onward by ${by} day${by === 1 ? "" : "s"}: ${outcome.moved.length} item${outcome.moved.length === 1 ? "" : "s"} moved.`,
              ...(stranded.length > 0
                ? [
                    `${stranded.length} could not move (${stranded.map((s) => `${s.itemId}: ${s.reason}`).join("; ")}).`
                  ]
                : []),
              ...(Option.isSome(note) ? [note.value] : [])
            ].join(" "),
            tags: ["off-plan", "slip"]
          }
        })

        return outcome
      })
    ).pipe(Effect.flatMap(show))
).pipe(
  Command.withDescription(
    "Nothing happened today: push this day and everything after it forward, keeping the plan intact"
  )
)

const day = Command.make("day").pipe(
  Command.withDescription("Intent workflows over a single day"),
  Command.withSubcommands([daySlip, dayClear])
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
      decodePayload(PrepItem, json, file).pipe(
        Effect.flatMap((task) => withRpc((c) => c.planAddTask({ planId: id, task }))),
        Effect.flatMap(show)
      )
    ).pipe(Command.withDescription("Add a prep task to any plan, active included (PrepItem JSON)")),
    Command.make(
      "remove-task",
      { plan: planArg(), task: Argument.string("taskId").pipe(Argument.withSchema(TaskId)) },
      ({ plan: planId, task }) =>
        withRpc((c) => c.planRemoveTask({ planId, taskId: task })).pipe(Effect.flatMap(show))
    ).pipe(Command.withDescription("Remove a prep task")),
    Command.make(
      "flow",
      {
        date: dateArg("date"),
        slots: Flag.string("slots").pipe(
          Flag.withDescription("Meals per day, in order"),
          Flag.withDefault("lunch,dinner,dessert")
        )
      },
      ({ date, slots }) =>
        withRpc((c) =>
          Effect.gen(function* () {
            const plan = yield* c.planFor({ date })
            const shape = Schema.decodeUnknownSync(DayShape)({ slots: slots.split(",") })

            const flow = Schema.decodeUnknownSync(FlowPlan)({
              id: plan.id,
              status: plan.status,
              theme: plan.theme,
              queue: queueFromDatedItems(plan.items),
              fixedDays: [],
              orders: []
            })

            const projection = projectQueue(flow, date, shape, addDays)

            return {
              days: projection.days.map((d) => ({
                date: d.date,
                fixed: d.fixed,
                meals: d.meals.map((m) => `${m.slot}: ${m.recipeId} (${m.cookKind})`),
                makes: d.makes.map((m) => m.recipeId),
                tasks: d.tasks.map((t) => t.title)
              })),
              latePrep: projection.latePrep.map((p) => p.prep.title)
            }
          })
        ).pipe(Effect.flatMap(show))
    ).pipe(
      Command.withDescription(
        "Project the plan as a queue bucketed into days (dates are derived, nothing is written)"
      )
    ),
    Command.make(
      "move",
      {
        plan: planArg(),
        item: Argument.string("itemId"),
        to: Flag.string("to").pipe(Flag.withSchema(DateISO), Flag.withDescription("New date"))
      },
      ({ plan: planId, item, to }) =>
        withRpc((c) => c.planReschedule({ planId, itemId: item, toDate: to })).pipe(
          Effect.flatMap(show)
        )
    ).pipe(
      Command.withDescription("Move any unfinished item (meal, prep, make) to another day — id kept")
    ),
    Command.make(
      "add-make",
      {
        id: planArg(),
        recipe: Flag.string("recipe").pipe(Flag.withSchema(RecipeId)),
        date: Flag.string("date").pipe(Flag.withSchema(DateISO)),
        batches: Flag.integer("batches").pipe(Flag.withDefault(1)),
        makeId: Flag.string("make-id").pipe(
          Flag.withDescription("Item id; derived from the recipe if omitted"),
          Flag.optional
        )
      },
      ({ id, recipe, date, batches, makeId }) =>
        withRpc((c) =>
          c.planAddItem({
            planId: id,
            item: MakeItem.make({
              id: makeTaskId(
                Option.getOrElse(makeId, () => `mk-${recipe.replace(/^r-/, "")}-${date}`)
              ),
              date,
              recipeId: recipe,
              batches: makePortionCount(batches),
              state: MakeState.cases.Open.make({})
            })
          })
        ).pipe(Effect.flatMap(show))
    ).pipe(
      Command.withDescription(
        "Schedule making a produce recipe (sauce, pickle, butchering) — completing it yields pantry stock"
      )
    ),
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

const makeCmd = Command.make(
  "make",
  {
    plan: planArg(),
    make: Argument.string("makeId").pipe(Argument.withSchema(TaskId)),
    date: dateArg("date")
  },
  ({ plan: planId, make, date }) =>
    withRpc((c) => c.kitchenMake({ planId, makeId: make, date })).pipe(Effect.flatMap(show))
).pipe(
  Command.withDescription(
    "Complete a make item: consumes the recipe's ingredients, yields the pantry item"
  )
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
    ),
    householdSetStore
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
    makeCmd,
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
