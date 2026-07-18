import { Grid, Modal, Stack, Title } from "@mantine/core"
import { useCallback, useEffect, useState } from "react"
import type {
  Household,
  Ingredient,
  JournalNote,
  PlanningGuidance,
  Recipe,
  WeekPlan
} from "@mealops/domain/entities"
import { makeNoteId } from "@mealops/domain/primitives"
import {
  Calendar,
  EmptyState,
  HouseholdSettingsForm,
  JournalTimeline,
  NoteComposer,
  PlanningGuidanceForm,
  RecipeCard,
  RecipeDetail,
  ShoppingList,
  type CalendarZoom
} from "@mealops/ui"
import { quantityLabel, relevantPlan, today } from "../lib.ts"
import { rpc } from "../rpc.ts"

// ---------- Calendar ----------
export function CalendarContainer({ onSelectDay }: { onSelectDay: (date: string) => void }) {
  const [plan, setPlan] = useState<WeekPlan | null>(null)
  const [recipes, setRecipes] = useState<ReadonlyArray<Recipe>>([])
  const [zoom, setZoom] = useState<CalendarZoom>("week")
  const date = today()

  useEffect(() => {
    relevantPlan(
      (d) => rpc((c) => c.planFor({ date: d })),
      () => rpc((c) => c.planAll()),
      date
    ).then(setPlan)
    rpc((c) => c.recipesAll()).then(setRecipes)
  }, [date])

  if (!plan) return <EmptyState title="No plan for this week" hint="Talk to your planning agent." />

  const nameOf = new Map(recipes.map((r) => [r.id as string, r.name]))
  const dates = [...new Set(plan.meals.map((m) => m.date as string))]
  const days = dates.map((d) => ({
    date: d,
    isDraft: plan.status === "draft",
    meals: plan.meals
      .filter((m) => (m.date as string) === d)
      .map((m) => ({
        id: m.id as string,
        slot: m.slot,
        title: nameOf.get(m.recipeId as string) ?? (m.recipeId as string),
        cooked: m.cooked
      })),
    markers: [
      ...plan.tasks
        .filter((t) => (t.date as string) === d)
        .map((t) => ({ kind: "prep" as const, label: t.title })),
      ...plan.orders
        .filter((o) => (o.orderBy as string) === d)
        .map((o) => ({ kind: "order" as const, label: `${o.vendor} order`, vendor: o.vendor })),
      ...plan.orders
        .filter((o) => (o.eta as string | undefined) === d)
        .map((o) => ({ kind: "delivery" as const, label: `${o.vendor} arrives`, vendor: o.vendor }))
    ]
  }))

  return (
    <Calendar
      days={days}
      zoom={zoom}
      onZoomChange={setZoom}
      anchorDate={(plan.weekStart as string) > (date as string) ? (plan.weekStart as string) : date}
      today={date}
      onSelectDay={onSelectDay}
    />
  )
}

// ---------- Recipes ----------
export function RecipesContainer() {
  const [recipes, setRecipes] = useState<ReadonlyArray<Recipe>>([])
  const [open, setOpen] = useState<Recipe | null>(null)

  useEffect(() => {
    rpc((c) => c.recipesAll()).then(setRecipes)
  }, [])

  if (recipes.length === 0) {
    return <EmptyState icon="📖" title="No recipes yet" hint="The agent adds recipes as it plans weeks." />
  }

  return (
    <Stack>
      <Title order={2}>Recipes</Title>
      <Grid>
        {recipes.map((r) => (
          <Grid.Col key={r.id as string} span={{ base: 12, md: 6, lg: 4 }}>
            <RecipeCard
              name={r.name}
              summary={r.summary}
              servings={r.servings as number}
              totalMinutes={r.totalMinutes as number | undefined}
              macrosPerServing={
                r.macrosPerServing
                  ? { kcal: r.macrosPerServing.kcal as number, proteinG: r.macrosPerServing.protein as number }
                  : undefined
              }
              tags={r.tags as string[]}
              onOpen={() => setOpen(r)}
            />
          </Grid.Col>
        ))}
      </Grid>
      <Modal opened={open !== null} onClose={() => setOpen(null)} size="lg">
        {open && <RecipeViewer recipe={open} />}
      </Modal>
    </Stack>
  )
}

export function RecipeViewer({ recipe }: { recipe: Recipe }) {
  return (
    <RecipeDetail
      name={recipe.name}
      summary={recipe.summary}
      servings={recipe.servings as number}
      totalMinutes={recipe.totalMinutes as number | undefined}
      macrosPerServing={
        recipe.macrosPerServing
          ? {
              kcal: recipe.macrosPerServing.kcal as number,
              proteinG: recipe.macrosPerServing.protein as number
            }
          : undefined
      }
      ingredients={recipe.ingredients.map((i) => ({
        name: i.ingredientId as string,
        quantity: quantityLabel(i.quantity),
        note: i.note
      }))}
      steps={recipe.steps as string[]}
      tags={recipe.tags as string[]}
    />
  )
}

// ---------- Orders ----------
export function OrdersContainer() {
  const [plan, setPlan] = useState<WeekPlan | null>(null)
  const [ingredients, setIngredients] = useState<ReadonlyArray<Ingredient>>([])
  const date = today()
  const load = useCallback(() => {
    relevantPlan(
      (d) => rpc((c) => c.planFor({ date: d })),
      () => rpc((c) => c.planAll()),
      date
    ).then(setPlan)
    rpc((c) => c.ingredientsAll()).then(setIngredients)
  }, [date])
  useEffect(load, [load])
  const ingredientName = (id: string) => ingredients.find((i) => (i.id as string) === id)?.name ?? id

  if (!plan) return <EmptyState icon="🛒" title="No active plan" />

  return (
    <Stack>
      <Title order={2}>Orders — week of {plan.weekStart as string}</Title>
      <ShoppingList
        orders={plan.orders.map((o) => ({
          id: o.id as string,
          vendor: o.vendor,
          status: o.status,
          orderByDate: o.orderBy as string,
          etaDate: o.eta as string | undefined,
          dueToday: o.status === "proposed" && (o.orderBy as string) <= (date as string),
          notes: o.notes,
          items: o.items.map((i, idx) => ({
            id: `${o.id}-${idx}`,
            name: ingredientName(i.ingredientId as string),
            quantity: quantityLabel(i.quantity),
            received: i.received
          })),
          onMarkPlaced: () => rpc((c) => c.orderPlaced({ planId: plan.id, orderId: o.id })).then(load),
          onMarkArrived: () => rpc((c) => c.orderArrived({ planId: plan.id, orderId: o.id })).then(load)
        }))}
      />
    </Stack>
  )
}

// ---------- Journal ----------
export function JournalContainer() {
  const [notes, setNotes] = useState<ReadonlyArray<JournalNote>>([])
  const load = useCallback(() => {
    rpc((c) => c.journalTimeline()).then(setNotes)
  }, [])
  useEffect(load, [load])

  return (
    <Stack maw={720}>
      <Title order={2}>Journal</Title>
      <NoteComposer
        onSubmit={(text) =>
          rpc((c) =>
            c.journalLog({
              note: {
                id: makeNoteId(crypto.randomUUID()),
                at: new Date().toISOString().slice(0, 16).replace("T", " "),
                author: "user",
                text,
                tags: []
              }
            })
          ).then(load)
        }
      />
      <JournalTimeline
        notes={notes.map((n) => ({
          id: n.id as string,
          at: n.at,
          author: n.author,
          text: n.text,
          tags: n.tags as string[]
        }))}
      />
    </Stack>
  )
}

// ---------- Settings ----------
export function SettingsContainer() {
  const [guidance, setGuidance] = useState<PlanningGuidance | null>(null)
  const [household, setHousehold] = useState<Household | null>(null)

  useEffect(() => {
    rpc((c) => c.guidanceRead()).then(setGuidance)
    rpc((c) => c.householdRead()).then(setHousehold).catch(() => setHousehold(null))
  }, [])

  return (
    <Stack maw={720}>
      <Title order={2}>Settings</Title>
      {guidance && (
        <PlanningGuidanceForm
          value={{
            calorieTarget: guidance.calorieTarget as number,
            proteinTargetG: guidance.proteinTarget as number,
            guidance: guidance.guidance
          }}
          onSave={(v) =>
            rpc((c) =>
              c.guidanceUpdate({
                value: {
                  calorieTarget: v.calorieTarget as never,
                  proteinTarget: v.proteinTargetG as never,
                  guidance: v.guidance
                }
              })
            ).then(setGuidance)
          }
        />
      )}
      {household && (
        <HouseholdSettingsForm
          value={{
            memberCount: household.members.length,
            vendorLeadDays: household.vendorLeadDays as never
          }}
          onSave={(v) =>
            rpc((c) =>
              c.householdSave({
                household: { ...household, vendorLeadDays: v.vendorLeadDays as never }
              })
            ).then(setHousehold)
          }
        />
      )}
    </Stack>
  )
}
