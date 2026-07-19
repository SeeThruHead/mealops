import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import * as AsyncResult from "effect/unstable/reactivity/AsyncResult"
import type { DateISO } from "@mealops/domain/primitives"
import { ErrorState, LoadingState, TodayView, type KitchenTask } from "@mealops/ui"
import { ingredientsAtom, planAtom, recipesAtom, valueOr, vendorsAtom } from "../atoms/queries.ts"
import { deliveriesToday, orderEta, ordersDueToday, orderStatusKey, quantityLabel, today } from "../lib.ts"
import { completeTaskMut, cookMealMut, orderArrivedMut, orderPlacedMut } from "../atoms/mutations.ts"

export function TodayContainer({
  onOpenRecipe,
  date: dateProp
}: {
  onOpenRecipe: (recipeId: string) => void

  date?: DateISO
}) {
  const planResult = useAtomValue(planAtom)
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const vendorOf = (id: string) => vendors.find((v) => (v.id) === id)
  const refreshPlan = useAtomRefresh(planAtom)
  const cook = useAtomSet(cookMealMut)
  const completeTask = useAtomSet(completeTaskMut)
  const placeOrder = useAtomSet(orderPlacedMut)
  const arriveOrder = useAtomSet(orderArrivedMut)
  const date = dateProp ?? today()

  if (AsyncResult.isFailure(planResult)) {
    return <ErrorState detail="Could not reach the MealOps server." onRetry={refreshPlan} />
  }
  if (!AsyncResult.isSuccess(planResult)) return <LoadingState rows={4} />
  const plan = planResult.value

  const recipeById = new Map(recipes.map((r) => [r.id, r]))
  const meals = (plan?.meals ?? [])
    .filter((m) => m.date === date)
    .map((m) => {
      const recipe = recipeById.get(m.recipeId)
      return {
        id: m.id,
        title: recipe?.name ?? m.recipeId,
        slot: m.slot,
        cookType: m.cookKind,
        description: recipe?.summary,
        kcalPerPortion: recipe?.macrosPerServing?.kcal,
        proteinGPerPortion: recipe?.macrosPerServing?.protein,
        portions: m.portions,
        cooked: m.state._tag === "Cooked"
      }
    })

  const done = new Set((plan?.tasks ?? []).filter((t) => t.state._tag === "Done").map((t) => t.id))
  const titleOf = new Map((plan?.tasks ?? []).map((t) => [t.id, t.title]))
  const tasks: ReadonlyArray<KitchenTask> = (plan?.tasks ?? [])
    .filter((t) => t.date === date)
    .map((t) => ({
      id: t.id,
      title: t.title,
      kind: "prep",
      details: t.details,
      done: t.state._tag === "Done",
      blockedBy:
        t.dependsOn !== undefined && !done.has(t.dependsOn) ? titleOf.get(t.dependsOn) : undefined
    }))

  const orderCards = plan
    ? [...ordersDueToday(plan, date), ...deliveriesToday(plan, date)].map((o) => ({
        id: o.id,
        vendorName: vendorOf(o.vendor)?.name ?? (o.vendor),
        methodKind: vendorOf(o.vendor)?.method._tag ?? ("SelfSourced" as const),
        status: orderStatusKey(o),
        orderByDate: o.orderBy,
        etaDate: orderEta(o),
        dueToday: o.state._tag === "Proposed",
        items: o.items.map((i, idx) => ({
          id: `${o.id}-${idx}`,
          name: ingredients.find((n) => n.id === i.ingredientId)?.name ?? (i.ingredientId),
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
        const meal = plan?.meals.find((m) => m.id === mealId)
        if (plan && meal) cook({ planId: plan.id, mealId: meal.id, date })
      }}
      onOpenRecipe={(mealId) => {
        const meal = plan?.meals.find((m) => (m.id) === mealId)
        if (meal) onOpenRecipe(meal.recipeId)
      }}
      onTaskToggle={(taskId) => {
        const task = plan?.tasks.find((t) => t.id === taskId)
        if (plan && task) completeTask({ planId: plan.id, taskId: task.id })
      }}
      onThawToggle={() => {}}
      onOrderPlaced={(orderId) => {
        const order = plan?.orders.find((o) => o.id === orderId)
        if (plan && order) placeOrder({ planId: plan.id, orderId: order.id })
      }}
      onOrderArrived={(orderId) => {
        const order = plan?.orders.find((o) => o.id === orderId)
        if (plan && order) arriveOrder({ planId: plan.id, orderId: order.id, date })
      }}
    />
  )
}
