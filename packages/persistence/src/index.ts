import { SqliteClient } from "@effect/sql-sqlite-bun"
import { Context, Effect, Layer } from "effect"
import { SqlClient } from "effect/unstable/sql"
import { Schema } from "effect"
import {
  AppearanceSettings as AppearanceSchema,
  Vendor as VendorSchema,
  Household as HouseholdSchema,
  JournalNote as JournalNoteSchema,
  PlanningGuidance as GuidanceSchema,
  Recipe as RecipeSchema,
  WeekPlan as WeekPlanSchema,
  Ingredient as IngredientSchema,
  StockHolding as StockHoldingSchema
} from "@mealops/domain/entities"
import type { StockHolding } from "@mealops/domain/entities"
import {
  GuidanceRepo,
  defaultGuidance,
  type GuidanceRepoApi
} from "@mealops/services/guidance"
import {
  AppearanceRepo,
  defaultAppearance,
  type AppearanceRepoApi
} from "@mealops/services/appearance"
import {
  HouseholdRepo,
  VendorNotFound,
  VendorRepo,
  type VendorRepoApi,
  IngredientNotFound,
  IngredientRepo,
  JournalRepo,
  NoHousehold,
  PlanNotFound,
  PlanRepo,
  RecipeNotFound,
  RecipeRepo,
  StockNotFound,
  StockRepo,
  type HouseholdRepoApi,
  type IngredientRepoApi,
  type JournalRepoApi,
  type PlanRepoApi,
  type RecipeRepoApi,
  type StockRepoApi
} from "@mealops/services/repos"

type LegacyEntry = Record<string, unknown>
type LegacyPlanDoc = {
  meals?: Array<LegacyEntry>
  tasks?: Array<LegacyEntry>
  orders?: Array<LegacyEntry>
}

const IdDocRow = Schema.Struct({ id: Schema.String, doc: Schema.String })
const decodeIdDocRow = Schema.decodeUnknownSync(IdDocRow)
const NameRow = Schema.Struct({ name: Schema.String })
const decodeNameRow = Schema.decodeUnknownSync(NameRow)
const DocRow = Schema.Struct({ doc: Schema.String })
const decodeDocRow = Schema.decodeUnknownSync(DocRow)

const rewritePlanDocs = (fix: (doc: LegacyPlanDoc) => LegacyPlanDoc) => (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const rows = (yield* sql`SELECT id, doc FROM plans`).map((r) => decodeIdDocRow(r))
    yield* Effect.forEach(
      rows,
      (row) => sql`UPDATE plans SET doc = ${JSON.stringify(fix(JSON.parse(row.doc)))} WHERE id = ${row.id}`,
      { discard: true }
    )
  })

const withoutKeys = (entry: LegacyEntry, keys: ReadonlyArray<string>): LegacyEntry =>
  Object.fromEntries(Object.entries(entry).filter(([key]) => !keys.includes(key)))

const legacyMealState = (meal: LegacyEntry): unknown =>
  meal["cooked"] ? { _tag: "Cooked", on: meal["date"] } : { _tag: "Planned" }

const legacyTaskState = (task: LegacyEntry): unknown => (task["done"] ? { _tag: "Done" } : { _tag: "Open" })

const legacyOrderState = (order: LegacyEntry): unknown => {
  if (order["status"] === "arrived") return { _tag: "Arrived", on: order["eta"] ?? order["orderBy"] }
  if (order["status"] === "placed") return { _tag: "Placed", ...(order["eta"] !== undefined ? { eta: order["eta"] } : {}) }
  return { _tag: "Proposed" }
}

const withEventState = (
  legacyState: (entry: LegacyEntry) => unknown,
  legacyKeys: ReadonlyArray<string>
) => (entry: LegacyEntry): LegacyEntry => ({
  ...withoutKeys(entry, legacyKeys),
  state: entry["state"] === undefined ? legacyState(entry) : entry["state"]
})

const MIGRATIONS: ReadonlyArray<
  readonly [name: string, up: string | ((sql: SqlClient.SqlClient) => Effect.Effect<void, unknown>)]
> = [
  [
    "0001_stock_items",
    `CREATE TABLE IF NOT EXISTS stock_items (
      id TEXT PRIMARY KEY,
      ingredient_id TEXT NOT NULL,
      location TEXT NOT NULL,
      doc TEXT NOT NULL
    )`
  ],
  ["0002_recipes", `CREATE TABLE IF NOT EXISTS recipes (id TEXT PRIMARY KEY, doc TEXT NOT NULL)`],
  [
    "0003_plans",
    `CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, week_start TEXT NOT NULL, doc TEXT NOT NULL)`
  ],
  [
    "0004_ingredients",
    `CREATE TABLE IF NOT EXISTS ingredients (id TEXT PRIMARY KEY, doc TEXT NOT NULL)`
  ],
  [
    "0005_journal",
    `CREATE TABLE IF NOT EXISTS journal_notes (id TEXT PRIMARY KEY, at TEXT NOT NULL, doc TEXT NOT NULL)`
  ],
  [
    "0006_household",
    `CREATE TABLE IF NOT EXISTS household (id INTEGER PRIMARY KEY CHECK (id = 1), doc TEXT NOT NULL)`
  ],
  [
    "0007_guidance",
    `CREATE TABLE IF NOT EXISTS guidance (id INTEGER PRIMARY KEY CHECK (id = 1), doc TEXT NOT NULL)`
  ],
  [
    "0010_stock_holdings",
    `UPDATE stock_items SET doc = json_set(doc, '$._tag', 'IngredientStock')
     WHERE json_extract(doc, '$.cookedOn') IS NULL AND json_extract(doc, '$._tag') IS NULL`
  ],
  [
    "0010b_stock_leftovers",
    `UPDATE stock_items SET doc = json_object(
       '_tag', 'Leftover',
       'id', json_extract(doc, '$.id'),
       'recipeId', CASE WHEN json_extract(doc, '$.ingredientId') LIKE 'leftover-%'
                        THEN substr(json_extract(doc, '$.ingredientId'), 10)
                        ELSE json_extract(doc, '$.ingredientId') END,
       'portions', COALESCE(json_extract(doc, '$.quantity.count'), 1),
       'cookedOn', json_extract(doc, '$.cookedOn'),
       'location', CASE WHEN json_extract(doc, '$.location') = 'freezer' THEN 'freezer' ELSE 'fridge' END
     )
     WHERE json_extract(doc, '$.cookedOn') IS NOT NULL AND json_extract(doc, '$._tag') IS NULL`
  ],
  [
    "0009_vendors",
    `CREATE TABLE IF NOT EXISTS vendors (id TEXT PRIMARY KEY, doc TEXT NOT NULL)`
  ],
  [
    "0008_appearance",
    `CREATE TABLE IF NOT EXISTS appearance (id INTEGER PRIMARY KEY CHECK (id = 1), doc TEXT NOT NULL)`
  ],
  [
    "0011_event_states",
    rewritePlanDocs((doc) => ({
      ...doc,
      ...(doc.meals ? { meals: doc.meals.map(withEventState(legacyMealState, ["cooked"])) } : {}),
      ...(doc.tasks ? { tasks: doc.tasks.map(withEventState(legacyTaskState, ["done"])) } : {}),
      ...(doc.orders ? { orders: doc.orders.map(withEventState(legacyOrderState, ["status", "eta"])) } : {})
    }))
  ],
  [
    "0012_stock_doc_only",
    (sql: SqlClient.SqlClient) =>
      Effect.gen(function* () {
        yield* sql`CREATE TABLE stock_items_new (id TEXT PRIMARY KEY, doc TEXT NOT NULL)`
        yield* sql`INSERT INTO stock_items_new (id, doc) SELECT id, doc FROM stock_items`
        yield* sql`DROP TABLE stock_items`
        yield* sql`ALTER TABLE stock_items_new RENAME TO stock_items`
      })
  ],
  [
    "0013_leftovers_are_meals",
    `DELETE FROM stock_items WHERE json_extract(doc, '$._tag') = 'Leftover'`
  ]
]

export const migrate = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`
  const applied = new Set(
    (yield* sql`SELECT name FROM _migrations`).map((r) => decodeNameRow(r).name)
  )
  yield* Effect.forEach(
    MIGRATIONS.filter(([name]) => !applied.has(name)),
    ([name, up]) =>
      sql.withTransaction(
        Effect.gen(function* () {
          yield* typeof up === "string" ? sql.unsafe(up) : up(sql)
          yield* sql`INSERT INTO _migrations (name) VALUES (${name})`
        })
      ),
    { discard: true }
  )
})

const decodeStock = Schema.decodeUnknownSync(StockHoldingSchema)
const decodeRecipe = Schema.decodeUnknownSync(RecipeSchema)
const decodePlanStrict = Schema.decodeUnknownSync(WeekPlanSchema)

const migratePlanDoc = (doc: unknown): unknown => {
  if (typeof doc !== "object" || doc === null || "items" in doc) return doc
  const record: Record<string, unknown> = { ...doc }
  const { meals, tasks, ...rest } = record
  if (!Array.isArray(meals) || !Array.isArray(tasks)) return doc
  const tagged = (tag: string) => (entry: unknown) =>
    typeof entry === "object" && entry !== null ? { _tag: tag, ...entry } : entry
  return {
    ...rest,
    items: [...meals.map(tagged("Cook")), ...tasks.map(tagged("Prep"))]
  }
}

const decodePlan = (doc: unknown) => decodePlanStrict(migratePlanDoc(doc))
const decodeIngredient = Schema.decodeUnknownSync(IngredientSchema)
const decodeNote = Schema.decodeUnknownSync(JournalNoteSchema)
const decodeHousehold = Schema.decodeUnknownSync(HouseholdSchema)
const decodeGuidance = Schema.decodeUnknownSync(GuidanceSchema)
const decodeAppearance = Schema.decodeUnknownSync(AppearanceSchema)
const decodeVendor = Schema.decodeUnknownSync(VendorSchema)

const docOf = (row: unknown): unknown => JSON.parse(decodeDocRow(row).doc)

export const sqliteRepos = Layer.effectContext(
  Effect.gen(function* () {

    const sql = yield* SqlClient.SqlClient
    yield* migrate

    const stockRepo: StockRepoApi = {
      all: () =>
        sql`SELECT doc FROM stock_items`.pipe(
          Effect.map((rows) => rows.map((r) => decodeStock(docOf(r)))),
          Effect.orDie
        ),
      get: (id) =>
        sql`SELECT doc FROM stock_items WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeStock(docOf(rows[0])))
              : Effect.fail(new StockNotFound({ id }))
          )
        ),
      upsert: (item: StockHolding) =>
        sql`INSERT INTO stock_items (id, doc) VALUES (${item.id}, ${JSON.stringify(item)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(
          Effect.orDie,
          Effect.as(item)
        ),
      remove: (id) =>
        sql`SELECT id FROM stock_items WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length === 0
              ? Effect.fail(new StockNotFound({ id }))
              : sql`DELETE FROM stock_items WHERE id = ${id}`.pipe(Effect.orDie, Effect.asVoid)
          )
        ),
      replaceAll: (items) =>
        sql.withTransaction(
          Effect.gen(function* () {
            yield* sql`DELETE FROM stock_items`
            yield* Effect.forEach(
              items,
              (item) => sql`INSERT INTO stock_items (id, doc) VALUES (${item.id}, ${JSON.stringify(item)})
                ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`,
              { discard: true }
            )
          })
        ).pipe(Effect.orDie)
    }

    const recipeRepo: RecipeRepoApi = {
      all: () =>
        sql`SELECT doc FROM recipes`.pipe(
          Effect.map((rows) => rows.map((r) => decodeRecipe(docOf(r)))),
          Effect.orDie
        ),
      get: (id) =>
        sql`SELECT doc FROM recipes WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeRecipe(docOf(rows[0])))
              : Effect.fail(new RecipeNotFound({ id }))
          )
        ),
      upsert: (recipe) =>
        sql`INSERT INTO recipes (id, doc) VALUES (${recipe.id}, ${JSON.stringify(recipe)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(recipe)),
      remove: (id) => sql`DELETE FROM recipes WHERE id = ${id}`.pipe(Effect.orDie, Effect.asVoid)
    }

    const planRepo: PlanRepoApi = {
      all: () =>
        sql`SELECT doc FROM plans`.pipe(
          Effect.map((rows) => rows.map((r) => decodePlan(docOf(r)))),
          Effect.orDie
        ),
      get: (id) =>
        sql`SELECT doc FROM plans WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodePlan(docOf(rows[0])))
              : Effect.fail(new PlanNotFound({ id }))
          )
        ),
      upsert: (plan) =>
        sql`INSERT INTO plans (id, week_start, doc) VALUES (${plan.id}, ${plan.weekStart}, ${JSON.stringify(plan)})
            ON CONFLICT(id) DO UPDATE SET week_start = excluded.week_start, doc = excluded.doc`.pipe(
          Effect.orDie,
          Effect.as(plan)
        )
    }

    const ingredientRepo: IngredientRepoApi = {
      all: () =>
        sql`SELECT doc FROM ingredients`.pipe(
          Effect.map((rows) => rows.map((r) => decodeIngredient(docOf(r)))),
          Effect.orDie
        ),
      get: (id) =>
        sql`SELECT doc FROM ingredients WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeIngredient(docOf(rows[0])))
              : Effect.fail(new IngredientNotFound({ id }))
          )
        ),
      upsert: (ingredient) =>
        sql`INSERT INTO ingredients (id, doc) VALUES (${ingredient.id}, ${JSON.stringify(ingredient)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(ingredient))
    }

    const journalRepo: JournalRepoApi = {
      append: (note) =>
        sql`INSERT INTO journal_notes (id, at, doc) VALUES (${note.id}, ${note.at}, ${JSON.stringify(note)})
            ON CONFLICT(id) DO UPDATE SET at = excluded.at, doc = excluded.doc`.pipe(
          Effect.orDie,
          Effect.as(note)
        ),
      newestFirst: () =>
        sql`SELECT doc FROM journal_notes ORDER BY at DESC, id DESC`.pipe(
          Effect.map((rows) => rows.map((r) => decodeNote(docOf(r)))),
          Effect.orDie
        )
    }

    const householdRepo: HouseholdRepoApi = {
      get: () =>
        sql`SELECT doc FROM household WHERE id = 1`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeHousehold(docOf(rows[0])))
              : Effect.fail(new NoHousehold())
          )
        ),
      save: (household) =>
        sql`INSERT INTO household (id, doc) VALUES (1, ${JSON.stringify(household)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(household))
    }

    const guidanceRepo: GuidanceRepoApi = {
      get: () =>
        sql`SELECT doc FROM guidance WHERE id = 1`.pipe(
          Effect.orDie,
          Effect.map((rows) =>
            rows.length > 0 ? decodeGuidance(docOf(rows[0])) : defaultGuidance
          )
        ),
      save: (guidance) =>
        sql`INSERT INTO guidance (id, doc) VALUES (1, ${JSON.stringify(guidance)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(guidance))
    }

    const vendorRepo: VendorRepoApi = {
      all: () =>
        sql`SELECT doc FROM vendors`.pipe(
          Effect.orDie,
          Effect.map((rows) => rows.map((r) => decodeVendor(docOf(r))))
        ),
      get: (id) =>
        sql`SELECT doc FROM vendors WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeVendor(docOf(rows[0])))
              : Effect.fail(new VendorNotFound({ id }))
          )
        ),
      upsert: (vendor) =>
        sql`INSERT INTO vendors (id, doc) VALUES (${vendor.id}, ${JSON.stringify(vendor)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(vendor)),
      remove: (id) => sql`DELETE FROM vendors WHERE id = ${id}`.pipe(Effect.orDie, Effect.asVoid)
    }

    const appearanceRepo: AppearanceRepoApi = {
      get: () =>
        sql`SELECT doc FROM appearance WHERE id = 1`.pipe(
          Effect.orDie,
          Effect.map((rows) =>
            rows.length > 0 ? decodeAppearance(docOf(rows[0])) : defaultAppearance
          )
        ),
      save: (settings) =>
        sql`INSERT INTO appearance (id, doc) VALUES (1, ${JSON.stringify(settings)})
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(settings))
    }

    return Context.empty().pipe(
      Context.add(StockRepo, stockRepo),
      Context.add(RecipeRepo, recipeRepo),
      Context.add(PlanRepo, planRepo),
      Context.add(IngredientRepo, ingredientRepo),
      Context.add(JournalRepo, journalRepo),
      Context.add(HouseholdRepo, householdRepo),
      Context.add(GuidanceRepo, guidanceRepo),
      Context.add(AppearanceRepo, appearanceRepo),
      Context.add(VendorRepo, vendorRepo)
    )
  })
)

export const sqliteClient = (path: string) => SqliteClient.layer({ filename: path })
