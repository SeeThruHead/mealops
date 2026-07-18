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
  /** Render the board for a specific date (Day view); defaults to today. */
  date?: DateISO
}) {
  const planResult = useAtomValue(planAtom)
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const vendorOf = (id: string) => vendors.find((v) => (v.id as string) === id)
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
        cooked: m.state._tag === "Cooked"
      }
    })

  const done = new Set((plan?.tasks ?? []).filter((t) => t.state._tag === "Done").map((t) => t.id))
  const titleOf = new Map((plan?.tasks ?? []).map((t) => [t.id, t.title]))
  const tasks: ReadonlyArray<KitchenTask> = (plan?.tasks ?? [])
    .filter((t) => t.date === date)
    .map((t) => ({
      id: t.id as string,
      title: t.title,
      kind: "prep",
      details: t.details,
      done: t.state._tag === "Done",
      blockedBy:
        t.dependsOn !== undefined && !done.has(t.dependsOn) ? titleOf.get(t.dependsOn) : undefined
    }))

  const orderCards = plan
    ? [...ordersDueToday(plan, date), ...deliveriesToday(plan, date)].map((o) => ({
        id: o.id as string,
        vendorName: vendorOf(o.vendor as string)?.name ?? (o.vendor as string),
        methodKind: vendorOf(o.vendor as string)?.method._tag ?? ("SelfSourced" as const),
        status: orderStatusKey(o),
        orderByDate: o.orderBy as string,
        etaDate: orderEta(o) as string | undefined,
        dueToday: o.state._tag === "Proposed",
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
        if (plan) cook({ planId: plan.id, mealId: mealId as never, date })
      }}
      onOpenRecipe={(mealId) => {
        const meal = plan?.meals.find((m) => (m.id as string) === mealId)
        if (meal) onOpenRecipe(meal.recipeId as string)
      }}
      onTaskToggle={(taskId) => {
        if (plan) completeTask({ planId: plan.id, taskId: taskId as never })
      }}
      onThawToggle={() => {}}
      onOrderPlaced={(orderId) => {
        if (plan) placeOrder({ planId: plan.id, orderId: orderId as never })
      }}
      onOrderArrived={(orderId) => {
        if (plan) arriveOrder({ planId: plan.id, orderId: orderId as never, date })
      }}
    />
  )
}
