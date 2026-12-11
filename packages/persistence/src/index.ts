import { SqliteClient } from "@effect/sql-sqlite-bun"
import { Context, Effect, Layer, flow } from "effect"
import { SqlClient } from "effect/unstable/sql"
import { Schema } from "effect"
import {
  AppearanceSettings as AppearanceSchema,
  Vendor as VendorSchema,
  Household as HouseholdSchema,
  JournalNote as JournalNoteSchema,
  PlanningGuidance as GuidanceSchema,
  Recipe as RecipeSchema,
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
import { decodeStoredPlan, migrate } from "./migrations.ts"

export { migrate }

const DocRow = Schema.Struct({ doc: Schema.UnknownFromJsonString })
const decodeDocRow = Schema.decodeUnknownSync(DocRow)

const decodeStock = Schema.decodeUnknownSync(StockHoldingSchema)
const decodeRecipe = Schema.decodeUnknownSync(RecipeSchema)
const decodeIngredient = Schema.decodeUnknownSync(IngredientSchema)
const decodeNote = Schema.decodeUnknownSync(JournalNoteSchema)
const decodeHousehold = Schema.decodeUnknownSync(HouseholdSchema)
const decodeGuidance = Schema.decodeUnknownSync(GuidanceSchema)
const decodeAppearance = Schema.decodeUnknownSync(AppearanceSchema)
const decodeVendor = Schema.decodeUnknownSync(VendorSchema)

const docOf = flow(decodeDocRow, (row) => row.doc)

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
          Effect.map((rows) => rows.map((r) => decodeStoredPlan(docOf(r)))),
          Effect.orDie
        ),
      get: (id) =>
        sql`SELECT doc FROM plans WHERE id = ${id}`.pipe(
          Effect.orDie,
          Effect.flatMap((rows) =>
            rows.length > 0
              ? Effect.succeed(decodeStoredPlan(docOf(rows[0])))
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
