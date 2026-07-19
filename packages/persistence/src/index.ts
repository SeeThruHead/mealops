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

/**
 * SQLite persistence.
 *
 * Storage model matches the repositories, which are aggregate-oriented:
 * every aggregate (WeekPlan, Recipe, StockHolding, Household, Guidance,
 * JournalNote) is a Schema-validated JSON document keyed by id.
 * Every document is decoded through its Schema on the way OUT, so a corrupt
 * row can never leak an invalid aggregate into the domain.
 */

/** Rewrites every plan doc through `fix` — for doc-shape migrations SQL can't express. */
const rewritePlanDocs = (fix: (doc: any) => void) => (sql: SqlClient.SqlClient) =>
  Effect.gen(function* () {
    const rows = (yield* sql`SELECT id, doc FROM plans`) as ReadonlyArray<{ id: string; doc: string }>
    for (const row of rows) {
      const doc = JSON.parse(row.doc)
      fix(doc)
      yield* sql`UPDATE plans SET doc = ${JSON.stringify(doc)} WHERE id = ${row.id}`
    }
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
    rewritePlanDocs((doc) => {
      for (const meal of doc.meals ?? []) {
        if (meal.state === undefined) {
          meal.state = meal.cooked ? { _tag: "Cooked", on: meal.date } : { _tag: "Planned" }
        }
        delete meal.cooked
      }
      for (const task of doc.tasks ?? []) {
        if (task.state === undefined) task.state = task.done ? { _tag: "Done" } : { _tag: "Open" }
        delete task.done
      }
      for (const order of doc.orders ?? []) {
        if (order.state === undefined) {
          // arrival dates were never stored; the ETA (else order-by) is the best truth we have
          order.state =
            order.status === "arrived"
              ? { _tag: "Arrived", on: order.eta ?? order.orderBy }
              : order.status === "placed"
                ? { _tag: "Placed", ...(order.eta !== undefined ? { eta: order.eta } : {}) }
                : { _tag: "Proposed" }
        }
        delete order.status
        delete order.eta
      }
    })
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

/** Tiny forward-only migration runner with a ledger table. */
export const migrate = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient
  yield* sql`CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime('now')))`
  const applied = new Set(
    ((yield* sql`SELECT name FROM _migrations`) as ReadonlyArray<{ name: string }>).map((r) => r.name)
  )
  for (const [name, up] of MIGRATIONS) {
    if (applied.has(name)) continue
    yield* sql.withTransaction(
      Effect.gen(function* () {
        yield* typeof up === "string" ? sql.unsafe(up) : up(sql)
        yield* sql`INSERT INTO _migrations (name) VALUES (${name})`
      })
    )
  }
})

const decodeStock = Schema.decodeUnknownSync(StockHoldingSchema)
const decodeRecipe = Schema.decodeUnknownSync(RecipeSchema)
const decodePlan = Schema.decodeUnknownSync(WeekPlanSchema)
const decodeIngredient = Schema.decodeUnknownSync(IngredientSchema)
const decodeNote = Schema.decodeUnknownSync(JournalNoteSchema)
const decodeHousehold = Schema.decodeUnknownSync(HouseholdSchema)
const decodeGuidance = Schema.decodeUnknownSync(GuidanceSchema)
const decodeAppearance = Schema.decodeUnknownSync(AppearanceSchema)
const decodeVendor = Schema.decodeUnknownSync(VendorSchema)

const docOf = (row: unknown): unknown => JSON.parse((row as { doc: string }).doc)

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
            for (const item of items) {
              yield* sql`INSERT INTO stock_items (id, doc) VALUES (${item.id}, ${JSON.stringify(item)})
                ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`
            }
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
            ON CONFLICT(id) DO UPDATE SET doc = excluded.doc`.pipe(Effect.orDie, Effect.as(recipe))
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

/** SQLite client for a file path (":memory:" for tests). */
export const sqliteClient = (path: string) => SqliteClient.layer({ filename: path })
