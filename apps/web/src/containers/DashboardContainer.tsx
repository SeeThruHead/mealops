import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import type { Recipe, WeekPlan } from "@mealops/domain/entities"
import {
  Dashboard,
  ErrorState,
  LoadingState,
  type DashDayVM,
  type DashMonthVM,
  type DashOrderVM,
  type DashStripDayVM
} from "@mealops/ui"
import {
  guidanceAtom,
  vendorsAtom,
  ingredientsAtom,
  pantryAtom,
  pantryForecastAtom,
  planAtom,
  recipesAtom,
  valueOr,
  valueOrNull
} from "../atoms/queries.ts"
import { orderEta, quantityLabel, today } from "../lib.ts"
import { completeTaskMut, cookMealMut } from "../atoms/mutations.ts"

const longDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })

const shortDay = (iso: string) => {
  const dt = new Date(`${iso}T00:00:00`)
  return `${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.getDate()}`
}

const slotAbbrev: Record<string, string> = { breakfast: "B", lunch: "L", dinner: "D", dessert: "Ds", snack: "S" }
const SLOT_ORDER: Record<string, number> = { breakfast: 0, lunch: 1, dinner: 2, dessert: 3, snack: 4 }

const amountOf = (q: { _tag: string; grams?: number; millilitres?: number; count?: number }): number =>
  (q.grams ?? q.millilitres ?? q.count ?? 0) as number

const addDaysISO = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function DashboardContainer() {
  const planResult = useAtomValue(planAtom)
  const refreshPlan = useAtomRefresh(planAtom)
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const stock = valueOr(useAtomValue(pantryAtom), [])
  const forecast = valueOr(useAtomValue(pantryForecastAtom), [])
  const guidance = valueOrNull(useAtomValue(guidanceAtom))
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const cook = useAtomSet(cookMealMut)
  const completeTask = useAtomSet(completeTaskMut)

  if (AsyncResult.isFailure(planResult)) {
    return <ErrorState detail="Could not reach the MealOps server." onRetry={refreshPlan} />
  }
  if (!AsyncResult.isSuccess(planResult)) return <LoadingState rows={6} />
  const plan: WeekPlan | null = planResult.value
  const date = today() as string

  const recipeById = new Map(recipes.map((r) => [r.id as string, r]))
  const ingredientName = (id: string) => ingredients.find((i) => (i.id as string) === id)?.name ?? id

  const mealVM = (m: WeekPlan["meals"][number]) => {
    const recipe: Recipe | undefined = recipeById.get(m.recipeId as string)
    return {
      id: m.id as string,
      slot: m.slot,
      kind: m.cookKind,
      title: recipe?.name ?? (m.recipeId as string),
      kcal: recipe?.macrosPerServing?.kcal as number | undefined,
      proteinG: recipe?.macrosPerServing?.protein as number | undefined,
      minutes: recipe?.totalMinutes as number | undefined,
      summary: recipe?.summary,
      cooked: m.state._tag === "Cooked",
      recipe: recipe
        ? {
            ingredients: recipe.ingredients.map((i) => ({
              quantity: quantityLabel(i.quantity),
              name: ingredientName(i.ingredientId as string),
              note: i.note
            })),
            steps: recipe.steps as string[]
          }
        : undefined
    }
  }

  const planDates = [...new Set((plan?.meals ?? []).map((m) => m.date as string))].sort()
  const taskTitle = new Map((plan?.tasks ?? []).map((t) => [t.id, t.title]))
  const doneTasks = new Set((plan?.tasks ?? []).filter((t) => t.state._tag === "Done").map((t) => t.id))

  const days: ReadonlyArray<DashDayVM> = planDates.map((d) => ({
    date: d,
    heading: longDay(d),
    theme: plan?.theme,
    meals: (plan?.meals ?? [])
      .filter((m) => (m.date as string) === d)
      .sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))
      .map(mealVM),
    tasks: (plan?.tasks ?? [])
      .filter((t) => (t.date as string) === d)
      .map((t) => ({
        id: t.id as string,
        title: t.title,
        details: t.details,
        done: t.state._tag === "Done",
        blockedBy:
          t.dependsOn !== undefined && !doneTasks.has(t.dependsOn) ? taskTitle.get(t.dependsOn) : undefined
      }))
  }))

  const [y, mo] = [Number(date.slice(0, 4)), Number(date.slice(5, 7))]
  const monthFlags: Record<string, { planned?: boolean; marker?: boolean; cooked?: boolean }> = {}
  for (const d of planDates) {
    const meals = (plan?.meals ?? []).filter((m) => (m.date as string) === d)
    monthFlags[d] = {
      planned: true,
      cooked: meals.length > 0 && meals.every((m) => m.state._tag === "Cooked"),
      marker:
        (plan?.tasks ?? []).some((t) => (t.date as string) === d) ||
        (plan?.orders ?? []).some((o) => (o.orderBy as string) === d || (orderEta(o) as string | undefined) === d)
    }
  }
  const month: DashMonthVM = {
    label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    firstWeekday: new Date(y, mo - 1, 1).getDay(),
    daysInMonth: new Date(y, mo, 0).getDate(),
    dateOf: (day) => `${date.slice(0, 5)}${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    flags: monthFlags
  }

  const target = (guidance?.calorieTarget as number | undefined) ?? 0
  const strip: Array<DashStripDayVM> = planDates.map((d) => {
    const meals = (plan?.meals ?? [])
      .filter((m) => (m.date as string) === d)
      .sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))
    const kcal = meals.reduce((sum, m) => sum + ((recipeById.get(m.recipeId as string)?.macrosPerServing?.kcal as number | undefined) ?? 0), 0)
    const order = (plan?.orders ?? []).find((o) => (o.orderBy as string) === d || (orderEta(o) as string | undefined) === d)
    const firstTask = (plan?.tasks ?? []).find((t) => (t.date as string) === d)
    return {
      date: d,
      label: shortDay(d),
      meals: meals.map((m) => ({
        slot: slotAbbrev[m.slot] ?? m.slot,
        title: recipeById.get(m.recipeId as string)?.name ?? (m.recipeId as string),
        kind: m.cookKind
      })),
      kcal: kcal > 0 ? kcal : undefined,
      taskCount: (plan?.tasks ?? []).filter((t) => (t.date as string) === d).length,
      marker: order
        ? (orderEta(order) as string | undefined) === d
          ? `${order.vendor} arrives`
          : `${order.vendor} order due`
        : firstTask?.title,
      allCooked: meals.length > 0 && meals.every((m) => m.state._tag === "Cooked")
    }
  })
  const lastDate = planDates.at(-1) ?? date
  for (let i = 1; strip.length < 12 && i <= 7; i++) {
    const d = addDaysISO(lastDate, i)
    strip.push({ date: d, label: shortDay(d), meals: [], taskCount: 0, allCooked: false, unplanned: true })
  }

  const orders: ReadonlyArray<DashOrderVM> = (plan?.orders ?? [])
    .filter((o) => o.state._tag !== "Arrived")
    .sort((a, b) => ((a.orderBy as string) < (b.orderBy as string) ? -1 : 1))
    .map((o) => ({
      id: o.id as string,
      when: (o.orderBy as string) <= date ? "Today" : shortDay(o.orderBy as string),
      vendor: o.vendor,
      status:
        o.state._tag === "Proposed"
          ? "order by"
          : o.state._tag === "Placed" && o.state.eta !== undefined
            ? `arrives ${shortDay(o.state.eta as string)}`
            : "placed",
      detail: `${o.items.length} ${o.items.length === 1 ? "item" : "items"}`,
      items: o.items.map((i) => ({
        name: ingredientName(i.ingredientId as string),
        quantity: quantityLabel(i.quantity)
      })),
      urgent: o.state._tag === "Proposed" && (o.orderBy as string) <= date
    }))

  const weekRecipeIds = [...new Set((plan?.meals ?? []).map((m) => m.recipeId as string))]
  const recipesIndex = weekRecipeIds
    .map((id) => recipeById.get(id))
    .filter((r): r is Recipe => r !== undefined)
    .map((r) => {
      const firstUncooked = (plan?.meals ?? []).find(
        (m) => (m.recipeId as string) === (r.id as string) && m.state._tag === "Planned"
      )
      return {
        name: r.name,
        meta: [
          r.totalMinutes ? `${r.totalMinutes} min` : null,
          r.macrosPerServing ? `${r.macrosPerServing.kcal} kcal` : null
        ].filter(Boolean).join(" · "),
        when: firstUncooked ? shortDay(firstUncooked.date as string) : undefined
      }
    })

  const eatMeDown = stock
    .filter((s) => s._tag === "IngredientStock" && s.eatMeDown)
    .map((s) => {
      const raw = s as Extract<typeof s, { _tag: "IngredientStock" }>
      return {
        name: ingredientName(raw.ingredientId as string),
        detail: quantityLabel(raw.quantity)
      }
    })

  const weekBars =
    target > 0
      ? strip
          .filter((s) => !s.unplanned && s.kcal !== undefined)
          .map((s) => ({ day: s.label.slice(0, 2), kcal: s.kcal ?? 0 }))
      : []

  return (
    <Dashboard
      today={date}
      weekLabel={plan?.theme ? plan.theme.toUpperCase() : "NO ACTIVE PLAN"}
      ops={{
        forecast: forecast.map((f) => ({
          ingredientId: f.ingredientId as string,
          name: f.name,
          tier: f.tier,
          available: quantityLabel(f.available),
          projected: quantityLabel(f.projected),
          needed: amountOf(f.available) === 0 ? quantityLabel(f.needed) : undefined
        })),
        eatMeDown,
        targets: guidance
          ? { kcal: guidance.calorieTarget as number, proteinG: guidance.proteinTarget as number }
          : undefined,
        weekBars,
        vendors: vendors.map((v) => ({
          name: v.name,
          lead:
            v.method._tag === "Delivery"
              ? `${v.method.leadTimeDays} day${(v.method.leadTimeDays as number) > 1 ? "s" : ""}`
              : v.method._tag === "WalkUp"
                ? "walk-up"
                : "self-sourced"
        })),
        guidance: guidance?.guidance || undefined
      }}
      days={days}
      month={month}
      strip={strip}
      orders={orders}
      recipesIndex={recipesIndex}
      onCookMeal={
        plan
          ? (mealId) => {
              const meal = plan.meals.find((m) => (m.id as string) === mealId)
              if (meal) cook({ planId: plan.id, mealId: meal.id, date: meal.date })
            }
          : undefined
      }
      onToggleTask={
        plan
          ? (taskId) => {
              const task = plan.tasks.find((t) => (t.id as string) === taskId)
              if (task) completeTask({ planId: plan.id, taskId: task.id })
            }
          : undefined
      }
    />
  )
}
