import { Database } from "bun:sqlite"
import { Context, Effect, Layer } from "effect"
import type {
  DaySummary,
  Meal,
  Order,
  Plan,
  PlanFull,
  PlanInput,
  PlanTask,
  Profile,
  WeightEntry
} from "@mealops/domain"

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL DEFAULT '',
  weight_lb REAL NOT NULL DEFAULT 0,
  height_in REAL NOT NULL DEFAULT 0,
  age INTEGER NOT NULL DEFAULT 0,
  sex TEXT NOT NULL DEFAULT 'male',
  body_fat_pct REAL,
  activity TEXT NOT NULL DEFAULT 'sedentary',
  calorie_target INTEGER NOT NULL DEFAULT 1800,
  protein_target_g INTEGER NOT NULL DEFAULT 140,
  preferences TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO profile (id) VALUES (1);

CREATE TABLE IF NOT EXISTS plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week_start TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft',
  theme TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS meals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  slot TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  recipe TEXT NOT NULL DEFAULT '',
  cook_type TEXT NOT NULL DEFAULT 'cook',
  tags TEXT NOT NULL DEFAULT '[]',
  kcal INTEGER NOT NULL DEFAULT 0,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  eaten INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  vendor TEXT NOT NULL,
  order_by_date TEXT NOT NULL,
  eta_date TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  quantity TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'prep',
  done INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS weights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  weight_lb REAL NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);
`

const rowToProfile = (r: any): Profile => ({
  name: r.name,
  weightLb: r.weight_lb,
  heightIn: r.height_in,
  age: r.age,
  sex: r.sex,
  bodyFatPct: r.body_fat_pct,
  activity: r.activity,
  calorieTarget: r.calorie_target,
  proteinTargetG: r.protein_target_g,
  preferences: r.preferences,
  updatedAt: r.updated_at
})

const rowToMeal = (r: any): Meal => ({
  id: r.id,
  planId: r.plan_id,
  date: r.date,
  slot: r.slot,
  title: r.title,
  description: r.description,
  recipe: r.recipe,
  cookType: r.cook_type,
  tags: JSON.parse(r.tags),
  kcal: r.kcal,
  proteinG: r.protein_g,
  carbsG: r.carbs_g,
  fatG: r.fat_g,
  eaten: r.eaten === 1
})

const rowToPlan = (r: any): Plan => ({
  id: r.id,
  weekStart: r.week_start,
  status: r.status,
  theme: r.theme,
  notes: r.notes
})

const rowToTask = (r: any): PlanTask => ({
  id: r.id,
  planId: r.plan_id,
  date: r.date,
  title: r.title,
  details: r.details,
  kind: r.kind,
  done: r.done === 1
})

const rowToWeight = (r: any): WeightEntry => ({
  id: r.id,
  date: r.date,
  weightLb: r.weight_lb,
  note: r.note
})

export interface DbApi {
  readonly getProfile: () => Profile
  readonly updateProfile: (patch: Partial<Profile>) => Profile
  readonly listPlans: () => ReadonlyArray<Plan>
  readonly getPlan: (id: number) => PlanFull | null
  readonly getPlanByWeek: (weekStart: string) => PlanFull | null
  readonly currentPlan: (today: string) => PlanFull | null
  readonly createPlan: (input: PlanInput) => PlanFull
  readonly setPlanStatus: (id: number, status: string) => void
  readonly setMealEaten: (id: number, eaten: boolean) => void
  readonly updateOrder: (
    id: number,
    patch: { etaDate?: string | null; status?: string; orderByDate?: string }
  ) => void
  readonly setTaskDone: (id: number, done: boolean) => void
  readonly daySummary: (date: string) => DaySummary
  readonly addWeight: (date: string, weightLb: number, note: string) => WeightEntry
  readonly listWeights: () => ReadonlyArray<WeightEntry>
}

export class Db extends Context.Service<Db, DbApi>()("mealops/Db") {}

export const makeDb = (path: string): DbApi => {
  const db = new Database(path)
  db.exec("PRAGMA journal_mode = WAL")
  db.exec("PRAGMA foreign_keys = ON")
  db.exec(SCHEMA)

  const ordersFor = (planId: number): Array<Order> =>
    (db.query("SELECT * FROM orders WHERE plan_id = ? ORDER BY order_by_date").all(planId) as any[]).map(
      (o) => ({
        id: o.id,
        planId: o.plan_id,
        vendor: o.vendor,
        orderByDate: o.order_by_date,
        etaDate: o.eta_date,
        status: o.status,
        notes: o.notes,
        items: (db.query("SELECT * FROM order_items WHERE order_id = ?").all(o.id) as any[]).map((i) => ({
          id: i.id,
          orderId: i.order_id,
          name: i.name,
          quantity: i.quantity,
          note: i.note
        }))
      })
    )

  const fullPlan = (planRow: any): PlanFull => ({
    ...rowToPlan(planRow),
    meals: (
      db.query("SELECT * FROM meals WHERE plan_id = ? ORDER BY date, CASE slot WHEN 'breakfast' THEN 0 WHEN 'lunch' THEN 1 WHEN 'dinner' THEN 2 WHEN 'dessert' THEN 3 ELSE 4 END").all(planRow.id) as any[]
    ).map(rowToMeal),
    orders: ordersFor(planRow.id),
    tasks: (db.query("SELECT * FROM tasks WHERE plan_id = ? ORDER BY date").all(planRow.id) as any[]).map(
      rowToTask
    )
  })

  return {
    getProfile: () => rowToProfile(db.query("SELECT * FROM profile WHERE id = 1").get()),

    updateProfile: (patch) => {
      const cols: Record<string, string> = {
        name: "name",
        weightLb: "weight_lb",
        heightIn: "height_in",
        age: "age",
        sex: "sex",
        bodyFatPct: "body_fat_pct",
        activity: "activity",
        calorieTarget: "calorie_target",
        proteinTargetG: "protein_target_g",
        preferences: "preferences"
      }
      const sets: string[] = []
      const vals: any[] = []
      for (const [k, col] of Object.entries(cols)) {
        if ((patch as any)[k] !== undefined) {
          sets.push(`${col} = ?`)
          vals.push((patch as any)[k])
        }
      }
      if (sets.length > 0) {
        sets.push("updated_at = datetime('now')")
        db.query(`UPDATE profile SET ${sets.join(", ")} WHERE id = 1`).run(...vals)
      }
      return rowToProfile(db.query("SELECT * FROM profile WHERE id = 1").get())
    },

    listPlans: () =>
      (db.query("SELECT * FROM plans ORDER BY week_start DESC").all() as any[]).map(rowToPlan),

    getPlan: (id) => {
      const row = db.query("SELECT * FROM plans WHERE id = ?").get(id)
      return row ? fullPlan(row) : null
    },

    getPlanByWeek: (weekStart) => {
      const row = db.query("SELECT * FROM plans WHERE week_start = ?").get(weekStart)
      return row ? fullPlan(row) : null
    },

    currentPlan: (today) => {
      const row = db
        .query(
          "SELECT * FROM plans WHERE week_start <= ? AND date(week_start, '+7 days') > ? ORDER BY week_start DESC LIMIT 1"
        )
        .get(today, today)
      return row ? fullPlan(row) : null
    },

    createPlan: (input) => {
      const tx = db.transaction(() => {
        db.query("DELETE FROM plans WHERE week_start = ?").run(input.weekStart)
        const planId = Number(
          db
            .query("INSERT INTO plans (week_start, status, theme, notes) VALUES (?, 'active', ?, ?) RETURNING id")
            .get(input.weekStart, input.theme, input.notes ?? "")!
            // @ts-ignore
            .id
        )
        for (const m of input.meals) {
          db.query(
            `INSERT INTO meals (plan_id, date, slot, title, description, recipe, cook_type, tags, kcal, protein_g, carbs_g, fat_g)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            planId,
            m.date,
            m.slot,
            m.title,
            m.description ?? "",
            m.recipe ?? "",
            m.cookType,
            JSON.stringify(m.tags ?? []),
            m.kcal,
            m.proteinG,
            m.carbsG,
            m.fatG
          )
        }
        for (const o of input.orders) {
          const orderId = Number(
            db
              .query(
                "INSERT INTO orders (plan_id, vendor, order_by_date, notes) VALUES (?, ?, ?, ?) RETURNING id"
              )
              .get(planId, o.vendor, o.orderByDate, o.notes ?? "")!
              // @ts-ignore
              .id
          )
          for (const i of o.items) {
            db.query("INSERT INTO order_items (order_id, name, quantity, note) VALUES (?, ?, ?, ?)").run(
              orderId,
              i.name,
              i.quantity,
              i.note ?? ""
            )
          }
        }
        for (const t of input.tasks) {
          db.query("INSERT INTO tasks (plan_id, date, title, details, kind) VALUES (?, ?, ?, ?, ?)").run(
            planId,
            t.date,
            t.title,
            t.details ?? "",
            t.kind
          )
        }
        return planId
      })
      const planId = tx()
      return fullPlan(db.query("SELECT * FROM plans WHERE id = ?").get(planId))
    },

    setPlanStatus: (id, status) => {
      db.query("UPDATE plans SET status = ? WHERE id = ?").run(status, id)
    },

    setMealEaten: (id, eaten) => {
      db.query("UPDATE meals SET eaten = ? WHERE id = ?").run(eaten ? 1 : 0, id)
    },

    updateOrder: (id, patch) => {
      if (patch.etaDate !== undefined) db.query("UPDATE orders SET eta_date = ? WHERE id = ?").run(patch.etaDate, id)
      if (patch.status !== undefined) db.query("UPDATE orders SET status = ? WHERE id = ?").run(patch.status, id)
      if (patch.orderByDate !== undefined) {
        db.query("UPDATE orders SET order_by_date = ? WHERE id = ?").run(patch.orderByDate, id)
      }
    },

    setTaskDone: (id, done) => {
      db.query("UPDATE tasks SET done = ? WHERE id = ?").run(done ? 1 : 0, id)
    },

    daySummary: (date) => {
      const profile = rowToProfile(db.query("SELECT * FROM profile WHERE id = 1").get())
      const meals = (db.query("SELECT * FROM meals WHERE date = ? ORDER BY CASE slot WHEN 'breakfast' THEN 0 WHEN 'lunch' THEN 1 WHEN 'dinner' THEN 2 WHEN 'dessert' THEN 3 ELSE 4 END").all(date) as any[]).map(rowToMeal)
      const tasks = (db.query("SELECT * FROM tasks WHERE date = ?").all(date) as any[]).map(rowToTask)
      const dueRows = db
        .query("SELECT DISTINCT plan_id FROM orders WHERE order_by_date = ? AND status = 'pending'")
        .all(date) as any[]
      const ordersDue = dueRows.flatMap((r) => ordersFor(r.plan_id)).filter(
        (o) => o.orderByDate === date && o.status === "pending"
      )
      const totals = meals.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.kcal,
          proteinG: acc.proteinG + m.proteinG,
          carbsG: acc.carbsG + m.carbsG,
          fatG: acc.fatG + m.fatG
        }),
        { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 }
      )
      return {
        date,
        meals,
        tasks,
        ordersDue,
        totals,
        targets: { kcal: profile.calorieTarget, proteinG: profile.proteinTargetG }
      }
    },

    addWeight: (date, weightLb, note) => {
      const row = db
        .query("INSERT INTO weights (date, weight_lb, note) VALUES (?, ?, ?) RETURNING *")
        .get(date, weightLb, note)
      return rowToWeight(row)
    },

    listWeights: () =>
      (db.query("SELECT * FROM weights ORDER BY date DESC").all() as any[]).map(rowToWeight)
  }
}

export const layer = (path: string): Layer.Layer<Db> =>
  Layer.effect(Db)(Effect.sync(() => makeDb(path)))
