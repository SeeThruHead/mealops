import { Grid, Modal, Stack, Title } from "@mantine/core"
import { useAtomSet, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { Recipe } from "@mealops/domain/entities"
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
import {
  guidanceAtom,
  householdAtom,
  ingredientsAtom,
  journalAtom,
  planAtom,
  recipesAtom,
  valueOr,
  valueOrNull
} from "../atoms/queries.ts"
import { quantityLabel, today } from "../lib.ts"
import { guidanceUpdateMut, householdSaveMut, journalLogMut, orderArrivedMut, orderPlacedMut } from "../atoms/mutations.ts"

// ---------- Calendar ----------
export function CalendarContainer({ onSelectDay }: { onSelectDay: (date: string) => void }) {
  const plan = valueOrNull(useAtomValue(planAtom))
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const [zoom, setZoom] = useState<CalendarZoom>("week")
  const date = today()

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
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const [open, setOpen] = useState<Recipe | null>(null)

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
  const plan = valueOrNull(useAtomValue(planAtom))
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const placeOrder = useAtomSet(orderPlacedMut)
  const arriveOrder = useAtomSet(orderArrivedMut)
  const date = today()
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
          onMarkPlaced: () => placeOrder({ planId: plan.id, orderId: o.id }),
          onMarkArrived: () => arriveOrder({ planId: plan.id, orderId: o.id })
        }))}
      />
    </Stack>
  )
}

// ---------- Journal ----------
export function JournalContainer() {
  const notes = valueOr(useAtomValue(journalAtom), [])
  const logNote = useAtomSet(journalLogMut)

  return (
    <Stack maw={720}>
      <Title order={2}>Journal</Title>
      <NoteComposer
        onSubmit={(text) =>
          logNote({
            note: {
              id: makeNoteId(crypto.randomUUID()),
              at: new Date().toISOString().slice(0, 16).replace("T", " "),
              author: "user",
              text,
              tags: []
            }
          })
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
  const guidance = valueOrNull(useAtomValue(guidanceAtom))
  const household = valueOrNull(useAtomValue(householdAtom))
  const updateGuidance = useAtomSet(guidanceUpdateMut)
  const saveHousehold = useAtomSet(householdSaveMut)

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
            updateGuidance({
              value: {
                calorieTarget: v.calorieTarget as never,
                proteinTarget: v.proteinTargetG as never,
                guidance: v.guidance
              }
            })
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
            saveHousehold({
              household: { ...household, vendorLeadDays: v.vendorLeadDays as never }
            })
          }
        />
      )}
    </Stack>
  )
}
