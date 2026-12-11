import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import type { CookItem, Recipe, WeekPlan } from "@mealops/domain/entities"
import { AcquisitionMethod, CookState, MakeState, OrderState, TaskState, cooksOf, makesOf, prepsOf } from "@mealops/domain/entities"
import { amountOf } from "@mealops/domain/rules"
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
import { completeTaskMut, cookMealMut, makeItemMut, removeMealMut } from "../atoms/mutations.ts"

const longDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })

const shortDay = (iso: string) => {
  const dt = new Date(`${iso}T00:00:00`)

  return `${dt.toLocaleDateString("en-US", { weekday: "short" })} ${dt.getDate()}`
}

const slotAbbrev: Record<string, string> = { breakfast: "B", lunch: "L", dinner: "D", dessert: "Ds", snack: "S" }
const SLOT_ORDER: Record<string, number> = { breakfast: 0, lunch: 1, dinner: 2, dessert: 3, snack: 4 }

const addDaysISO = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)

  return d.toISOString().slice(0, 10)
}

export function DashboardContainer() {
  const planResult = useAtomValue(planAtom)
  const refreshPlan = useAtomRefresh(planAtom)
  const recipesResult = useAtomValue(recipesAtom)
  const refreshRecipes = useAtomRefresh(recipesAtom)
  const ingredientsResult = useAtomValue(ingredientsAtom)
  const refreshIngredients = useAtomRefresh(ingredientsAtom)

  const retryAll = () => {
    refreshPlan()
    refreshRecipes()
    refreshIngredients()
  }

  const stock = valueOr(useAtomValue(pantryAtom), [])
  const forecast = valueOr(useAtomValue(pantryForecastAtom), [])
  const guidance = valueOrNull(useAtomValue(guidanceAtom))
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const cook = useAtomSet(cookMealMut)
  const removeMeal = useAtomSet(removeMealMut)
  const makeItem = useAtomSet(makeItemMut)
  const completeTask = useAtomSet(completeTaskMut)

  if (
    AsyncResult.isFailure(planResult) ||
    AsyncResult.isFailure(recipesResult) ||
    AsyncResult.isFailure(ingredientsResult)
  ) {
    return <ErrorState detail="Could not reach the MealOps server." onRetry={retryAll} />
  }

  if (
    !AsyncResult.isSuccess(planResult) ||
    !AsyncResult.isSuccess(recipesResult) ||
    !AsyncResult.isSuccess(ingredientsResult)
  ) {
    return <LoadingState rows={6} />
  }

  const plan: WeekPlan | null = planResult.value
  const planMeals = plan === null ? [] : cooksOf(plan.items)
  const planMakes = plan === null ? [] : makesOf(plan.items)
  const planTasks = plan === null ? [] : prepsOf(plan.items)
  const recipes = recipesResult.value
  const ingredients = ingredientsResult.value
  const date = today()

  const recipeById = new Map(recipes.map((r) => [r.id, r]))
  const ingredientName = (id: string) => ingredients.find((i) => (i.id) === id)?.name ?? id

  const mealVM = (m: CookItem) => {
    const recipe: Recipe | undefined = recipeById.get(m.recipeId)

    return {
      id: m.id,
      slot: m.slot,
      kind: m.cookKind,
      title: recipe?.name ?? (m.recipeId),
      kcal: recipe?.macrosPerServing?.kcal,
      proteinG: recipe?.macrosPerServing?.protein,
      minutes: recipe?.totalMinutes,
      summary: recipe?.summary,
      cooked: CookState.isAnyOf(["Cooked"])(m.state),
      recipe: recipe
        ? {
            ingredients: recipe.ingredients.map((i) => ({
              quantity: quantityLabel(i.quantity),
              name: ingredientName(i.ingredientId),
              note: i.note
            })),
            steps: [...recipe.steps]
          }
        : undefined
    }
  }

  const planDates = [...new Set(planMeals.map((m) => m.date))].sort()

  const days: ReadonlyArray<DashDayVM> = planDates.map((d) => ({
    date: d,
    heading: longDay(d),
    theme: plan?.theme,
    meals: planMeals
      .filter((m) => (m.date) === d)
      .sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))
      .map(mealVM),
    makes: planMakes
      .filter((m) => (m.date) === d)
      .map((m) => {
        const recipe = recipeById.get(m.recipeId)

        return {
          id: m.id,
          title: recipe?.name ?? (m.recipeId),
          batches: m.batches,
          done: MakeState.isAnyOf(["Done"])(m.state),
          recipe: recipe
            ? {
                ingredients: recipe.ingredients.map((i) => ({
                  quantity: quantityLabel(i.quantity),
                  name: ingredientName(i.ingredientId),
                  note: i.note
                })),
                steps: [...recipe.steps]
              }
            : undefined
        }
      }),
    tasks: planTasks
      .filter((t) => (t.date) === d)
      .map((t) => ({
        id: t.id,
        title: t.title,
        details: t.details,
        done: TaskState.isAnyOf(["Done"])(t.state)
      }))
  }))

  const [y, mo] = [Number(date.slice(0, 4)), Number(date.slice(5, 7))]

  const monthFlags: Record<string, { planned?: boolean; marker?: boolean; cooked?: boolean }> = Object.fromEntries(
    planDates.map((d) => {
      const meals = planMeals.filter((m) => (m.date) === d)

      return [
        d,
        {
          planned: true,
          cooked: meals.length > 0 && meals.every((m) => CookState.isAnyOf(["Cooked"])(m.state)),
          marker:
            planTasks.some((t) => (t.date) === d) ||
            (plan?.orders ?? []).some((o) => (o.orderBy) === d || (orderEta(o)) === d)
        }
      ]
    })
  )

  const month: DashMonthVM = {
    label: new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    firstWeekday: new Date(y, mo - 1, 1).getDay(),
    daysInMonth: new Date(y, mo, 0).getDate(),
    dateOf: (day) => `${date.slice(0, 5)}${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    flags: monthFlags
  }

  const target = (guidance?.calorieTarget) ?? 0

  const plannedStrip: Array<DashStripDayVM> = planDates.map((d) => {
    const meals = planMeals
      .filter((m) => (m.date) === d)
      .sort((a, b) => (SLOT_ORDER[a.slot] ?? 9) - (SLOT_ORDER[b.slot] ?? 9))

    const kcal = meals.reduce((sum, m) => sum + ((recipeById.get(m.recipeId)?.macrosPerServing?.kcal) ?? 0), 0)
    const order = (plan?.orders ?? []).find((o) => (o.orderBy) === d || (orderEta(o)) === d)
    const firstTask = planTasks.find((t) => (t.date) === d)

    return {
      date: d,
      label: shortDay(d),
      meals: meals.map((m) => ({
        slot: slotAbbrev[m.slot] ?? m.slot,
        title: recipeById.get(m.recipeId)?.name ?? (m.recipeId),
        kind: m.cookKind
      })),
      kcal: kcal > 0 ? kcal : undefined,
      taskCount: planTasks.filter((t) => (t.date) === d).length,
      marker: order
        ? (orderEta(order)) === d
          ? `${order.vendor} arrives`
          : `${order.vendor} order due`
        : firstTask?.title,
      allCooked: meals.length > 0 && meals.every((m) => CookState.isAnyOf(["Cooked"])(m.state))
    }
  })

  const lastDate = planDates.at(-1) ?? date
  const unplannedDays = Math.min(7, Math.max(0, 12 - plannedStrip.length))

  const strip: Array<DashStripDayVM> = [
    ...plannedStrip,
    ...Array.from({ length: unplannedDays }, (_, index) => {
      const d = addDaysISO(lastDate, index + 1)

      return { date: d, label: shortDay(d), meals: [], taskCount: 0, allCooked: false, unplanned: true }
    })
  ]

  const orders: ReadonlyArray<DashOrderVM> = (plan?.orders ?? [])
    .filter((o) => !OrderState.isAnyOf(["Arrived"])(o.state))
    .sort((a, b) => ((a.orderBy) < (b.orderBy) ? -1 : 1))
    .map((o) => ({
      id: o.id,
      when: (o.orderBy) <= date ? "Today" : shortDay(o.orderBy),
      vendor: o.vendor,
      status:
        OrderState.isAnyOf(["Proposed"])(o.state)
          ? "order by"
          : OrderState.isAnyOf(["Placed"])(o.state) && o.state.eta !== undefined
            ? `arrives ${shortDay(o.state.eta)}`
            : "placed",
      detail: `${o.items.length} ${o.items.length === 1 ? "item" : "items"}`,
      items: o.items.map((i) => ({
        name: ingredientName(i.ingredientId),
        quantity: quantityLabel(i.quantity)
      })),
      urgent: OrderState.isAnyOf(["Proposed"])(o.state) && (o.orderBy) <= date
    }))

  const weekRecipeIds = [...new Set(planMeals.map((m) => m.recipeId))]

  const recipesIndex = weekRecipeIds
    .map((id) => recipeById.get(id))
    .filter((r): r is Recipe => r !== undefined)
    .map((r) => {
      const firstUncooked = planMeals.find(
        (m) => (m.recipeId) === (r.id) && CookState.isAnyOf(["Planned"])(m.state)
      )

      return {
        name: r.name,
        meta: [
          r.totalMinutes ? `${r.totalMinutes} min` : null,
          r.macrosPerServing ? `${r.macrosPerServing.kcal} kcal` : null
        ].filter(Boolean).join(" · "),
        when: firstUncooked ? shortDay(firstUncooked.date) : undefined
      }
    })

  const ingredientById = new Map(ingredients.map((i) => [i.id, i]))

  const onHand = stock
    .filter((s) => ingredientById.get(s.ingredientId)?.category === "protein")
    .map((s) => ({
      name: ingredientName(s.ingredientId),
      detail: quantityLabel(s.quantity)
    }))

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
          ingredientId: f.ingredientId,
          name: f.name,
          tier: f.tier,
          available: quantityLabel(f.available),
          projected: quantityLabel(f.projected),
          needed: amountOf(f.available) === 0 ? quantityLabel(f.needed) : undefined
        })),
        onHand,
        targets: guidance
          ? { kcal: guidance.calorieTarget, proteinG: guidance.proteinTarget }
          : undefined,
        weekBars,
        vendors: vendors.map((v) => ({
          name: v.name,
          lead: AcquisitionMethod.match(v.method, {
            Delivery: (delivery) => `${delivery.leadTimeDays} day${delivery.leadTimeDays > 1 ? "s" : ""}`,
            WalkUp: () => "walk-up",
            SelfSourced: () => "self-sourced"
          })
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
              const meal = planMeals.find((m) => (m.id) === mealId)

              if (meal) cook({ planId: plan.id, mealId: meal.id, date: meal.date })
            }
          : undefined
      }
      onMakeItem={
        plan
          ? (makeId) => {
              const make = planMakes.find((m) => (m.id) === makeId)

              if (make) makeItem({ planId: plan.id, makeId: make.id, date: make.date })
            }
          : undefined
      }
      onRemoveMeal={
        plan
          ? (mealId) => {
              const meal = planMeals.find((m) => (m.id) === mealId)

              if (meal) removeMeal({ planId: plan.id, mealId: meal.id })
            }
          : undefined
      }
      onToggleTask={
        plan
          ? (taskId) => {
              const task = planTasks.find((t) => (t.id) === taskId)

              if (task) completeTask({ planId: plan.id, taskId: task.id })
            }
          : undefined
      }
    />
  )
}
