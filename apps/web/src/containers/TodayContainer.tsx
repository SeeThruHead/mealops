import { useCallback, useEffect, useState } from "react"
import type { Ingredient, Recipe, WeekPlan } from "@mealops/domain/entities"
import { ErrorState, TodayView, type KitchenTask } from "@mealops/ui"
import type { DateISO } from "@mealops/domain/primitives"
import { deliveriesToday, ordersDueToday, quantityLabel, today } from "../lib.ts"
import { rpc } from "../rpc.ts"

export function TodayContainer({
  onOpenRecipe,
  date: dateProp
}: {
  onOpenRecipe: (recipeId: string) => void
  /** Render the board for a specific date (Day view); defaults to today. */
  date?: DateISO
}) {
  const [plan, setPlan] = useState<WeekPlan | null>(null)
  const [recipes, setRecipes] = useState<ReadonlyArray<Recipe>>([])
  const [ingredients, setIngredients] = useState<ReadonlyArray<Ingredient>>([])
  const [failed, setFailed] = useState(false)
  const date = dateProp ?? today()

  const load = useCallback(() => {
    Promise.all([
      rpc((c) => c.planFor({ date })).catch(() => null),
      rpc((c) => c.recipesAll()),
      rpc((c) => c.ingredientsAll())
    ])
      .then(([p, r, ings]) => {
        setPlan(p)
        setRecipes(r)
        setIngredients(ings)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }, [date])

  useEffect(load, [load])

  if (failed) return <ErrorState detail="Could not reach the MealOps server." onRetry={load} />

  const recipeById = new Map(recipes.map((r) => [r.id as string, r]))
  const meals = (plan?.meals ?? [])
    .filter((m) => m.date === date)
    .map((m) => {
      const recipe = recipeById.get(m.recipeId as string)
      return {
        id: m.id as string,
        title: recipe?.name ?? m.recipeId,
        slot: m.slot,
        cookType: m.cookKind,
        description: recipe?.summary,
        kcalPerPortion: recipe?.macrosPerServing?.kcal,
        proteinGPerPortion: recipe?.macrosPerServing?.protein,
        portions: m.portions as number,
        cooked: m.cooked
      }
    })

  const done = new Set((plan?.tasks ?? []).filter((t) => t.done).map((t) => t.id))
  const titleOf = new Map((plan?.tasks ?? []).map((t) => [t.id, t.title]))
  const tasks: ReadonlyArray<KitchenTask> = (plan?.tasks ?? [])
    .filter((t) => t.date === date)
    .map((t) => ({
      id: t.id as string,
      title: t.title,
      kind: "prep",
      details: t.details,
      done: t.done,
      blockedBy:
        t.dependsOn !== undefined && !done.has(t.dependsOn) ? titleOf.get(t.dependsOn) : undefined
    }))

  const orderCards = plan
    ? [...ordersDueToday(plan, date), ...deliveriesToday(plan, date)].map((o) => ({
        id: o.id as string,
        vendor: o.vendor,
        status: o.status,
        orderByDate: o.orderBy as string,
        etaDate: o.eta as string | undefined,
        dueToday: o.status === "proposed",
        items: o.items.map((i, idx) => ({
          id: `${o.id}-${idx}`,
          name: ingredients.find((n) => n.id === i.ingredientId)?.name ?? (i.ingredientId as string),
          quantity: quantityLabel(i.quantity),
          received: i.received
        }))
      }))
    : []

  return (
    <TodayView
      dateLabel={new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric"
      })}
      meals={meals}
      tasks={tasks}
      thawTasks={[]}
      orders={orderCards}
      nudges={[]}
      onMealCooked={(mealId) => {
        if (!plan) return
        rpc((c) => c.kitchenCook({ planId: plan.id, mealId: mealId as never, date })).then(load)
      }}
      onOpenRecipe={(mealId) => {
        const meal = plan?.meals.find((m) => (m.id as string) === mealId)
        if (meal) onOpenRecipe(meal.recipeId as string)
      }}
      onTaskToggle={(taskId) => {
        if (!plan) return
        rpc((c) => c.kitchenCompleteTask({ planId: plan.id, taskId: taskId as never })).then(load)
      }}
      onThawToggle={() => {}}
      onOrderPlaced={(orderId) => {
        if (!plan) return
        rpc((c) => c.orderPlaced({ planId: plan.id, orderId: orderId as never })).then(load)
      }}
      onOrderArrived={(orderId) => {
        if (!plan) return
        rpc((c) => c.orderArrived({ planId: plan.id, orderId: orderId as never })).then(load)
      }}
    />
  )
}
