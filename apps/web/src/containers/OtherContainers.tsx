import { Grid, Modal, Stack, Title } from "@mantine/core"
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { Recipe } from "@mealops/domain/entities"
import { makeDateTimeMinute, makeLeadTimeDays, makeNoteId, makeVendorId } from "@mealops/domain/primitives"
import {
  Calendar,
  EmptyState,
  HouseholdSettingsForm,
  JournalTimeline,
  NoteComposer,
  PlanningGuidanceForm,
  RecipeCard,
  RecipeDetail,
  OrdersBoard,
  PalettePicker,
  VendorManager,
  type CalendarZoom,
  type PaletteKey
} from "@mealops/ui"
import {
  appearanceAtom,
  guidanceAtom,
  vendorsAtom,
  householdAtom,
  ingredientsAtom,
  journalAtom,
  planAtom,
  recipesAtom,
  valueOr,
  valueOrNull
} from "../atoms/queries.ts"
import { orderEta, orderStatusKey, quantityLabel, today } from "../lib.ts"
import { Query } from "./Query.tsx"
import { appearanceSaveMut, guidanceUpdateMut, householdSaveMut, vendorRemoveMut, vendorSaveMut, journalLogMut, orderArrivedMut, orderPlacedMut } from "../atoms/mutations.ts"

// ---------- Calendar ----------
export function CalendarContainer({ onSelectDay }: { onSelectDay: (date: string) => void }) {
  const planResult = useAtomValue(planAtom)
  const retry = useAtomRefresh(planAtom)
  return (
    <Query result={planResult} onRetry={retry} rows={3}>
      {(plan) =>
        plan === null ? (
          <EmptyState title="No plan for this week" hint="Talk to your planning agent." />
        ) : (
          <CalendarView plan={plan} onSelectDay={onSelectDay} />
        )
      }
    </Query>
  )
}

function CalendarView({ plan, onSelectDay }: { plan: NonNullable<ReturnType<typeof valueOrNull<import("@mealops/domain/entities").WeekPlan | null, unknown>>>; onSelectDay: (date: string) => void }) {
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const vendorName = (id: string) => vendors.find((v) => (v.id as string) === id)?.name ?? id
  const [zoom, setZoom] = useState<CalendarZoom>("week")
  const date = today()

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
        cooked: m.state._tag === "Cooked"
      })),
    markers: [
      ...plan.tasks
        .filter((t) => (t.date as string) === d)
        .map((t) => ({ kind: "prep" as const, label: t.title })),
      ...plan.orders
        .filter((o) => (o.orderBy as string) === d)
        .map((o) => ({ kind: "order" as const, label: `${vendorName(o.vendor as string)} order`, vendor: o.vendor as string })),
      ...plan.orders
        .filter((o) => (orderEta(o) as string | undefined) === d)
        .map((o) => ({ kind: "delivery" as const, label: `${vendorName(o.vendor as string)} arrives`, vendor: o.vendor as string }))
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
      onSelectMarker={(d) => onSelectDay(d)}
    />
  )
}

// ---------- Recipes ----------
export function RecipesContainer() {
  const recipesResult = useAtomValue(recipesAtom)
  const retry = useAtomRefresh(recipesAtom)
  return (
    <Query result={recipesResult} onRetry={retry} rows={4}>
      {(recipes) =>
        recipes.length === 0 ? (
          <EmptyState icon="📖" title="No recipes yet" hint="The agent adds recipes as it plans weeks." />
        ) : (
          <RecipesGrid recipes={recipes} />
        )
      }
    </Query>
  )
}

function RecipesGrid({ recipes }: { recipes: ReadonlyArray<Recipe> }) {
  const [open, setOpen] = useState<Recipe | null>(null)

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
  const planResult = useAtomValue(planAtom)
  const retry = useAtomRefresh(planAtom)
  return (
    <Query result={planResult} onRetry={retry} rows={3}>
      {(plan) => (plan === null ? <EmptyState icon="🛒" title="No active plan" /> : <OrdersView plan={plan} />)}
    </Query>
  )
}

function OrdersView({ plan }: { plan: import("@mealops/domain/entities").WeekPlan }) {
  const ingredients = valueOr(useAtomValue(ingredientsAtom), [])
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const vendorOf = (id: string) => vendors.find((v) => (v.id as string) === id)
  const placeOrder = useAtomSet(orderPlacedMut)
  const arriveOrder = useAtomSet(orderArrivedMut)
  const date = today()
  const ingredientName = (id: string) => ingredients.find((i) => (i.id as string) === id)?.name ?? id

  return (
    <Stack>
      <Title order={2}>
        Orders — week of{" "}
        {new Date(`${plan.weekStart as string}T00:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}
      </Title>
      <OrdersBoard
        orders={plan.orders.map((o) => ({
          id: o.id as string,
          vendorName: vendorOf(o.vendor as string)?.name ?? (o.vendor as string),
          methodKind: vendorOf(o.vendor as string)?.method._tag ?? "SelfSourced",
          status: orderStatusKey(o),
          orderByDate: o.orderBy as string,
          etaDate: orderEta(o) as string | undefined,
          dueToday: o.state._tag === "Proposed" && (o.orderBy as string) <= (date as string),
          notes: o.notes,
          items: o.items.map((i, idx) => ({
            id: `${o.id}-${idx}`,
            name: ingredientName(i.ingredientId as string),
            quantity: quantityLabel(i.quantity),
            received: i.received
          })),
          onMarkPlaced: () => placeOrder({ planId: plan.id, orderId: o.id }),
          onMarkArrived: () => arriveOrder({ planId: plan.id, orderId: o.id, date })
        }))}
      />
    </Stack>
  )
}

// ---------- Journal ----------
export function JournalContainer() {
  const notesResult = useAtomValue(journalAtom)
  const retry = useAtomRefresh(journalAtom)
  return (
    <Query result={notesResult} onRetry={retry} rows={3}>
      {(notes) => <JournalView notes={notes} />}
    </Query>
  )
}

function JournalView({ notes }: { notes: ReadonlyArray<import("@mealops/domain/entities").JournalNote> }) {
  const logNote = useAtomSet(journalLogMut)

  return (
    <Stack maw={720}>
      <Title order={2}>Journal</Title>
      <NoteComposer
        onSubmit={(text) =>
          logNote({
            note: {
              id: makeNoteId(crypto.randomUUID()),
              at: makeDateTimeMinute(new Date().toISOString().slice(0, 16).replace("T", " ")),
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
function VendorSection() {
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const save = useAtomSet(vendorSaveMut)
  const remove = useAtomSet(vendorRemoveMut)
  return (
    <VendorManager
      vendors={vendors.map((v) => ({
        id: v.id as string,
        name: v.name,
        kind: v.method._tag,
        leadDays: v.method._tag === "Delivery" ? (v.method.leadTimeDays as number) : undefined
      }))}
      onSave={(vm) =>
        save({
          vendor: {
            id: makeVendorId(vm.id),
            name: vm.name,
            method:
              vm.kind === "Delivery"
                ? { _tag: "Delivery", leadTimeDays: makeLeadTimeDays(vm.leadDays ?? 0) }
                : vm.kind === "WalkUp"
                  ? { _tag: "WalkUp" }
                  : { _tag: "SelfSourced" }
          }
        })
      }
      onRemove={(id) => remove({ id: makeVendorId(id) })}
    />
  )
}

function AppearanceSection() {
  const appearance = valueOrNull(useAtomValue(appearanceAtom))
  const save = useAtomSet(appearanceSaveMut)
  if (!appearance) return null
  return (
    <PalettePicker
      value={appearance.palette as PaletteKey}
      onChange={(palette) => save({ settings: { ...appearance, palette } })}
    />
  )
}

export function SettingsContainer() {
  const guidanceResult = useAtomValue(guidanceAtom)
  const retry = useAtomRefresh(guidanceAtom)
  return (
    <Query result={guidanceResult} onRetry={retry} rows={2}>
      {(guidance) => <SettingsView guidance={guidance} />}
    </Query>
  )
}

function SettingsView({ guidance }: { guidance: import("@mealops/domain/entities").PlanningGuidance }) {
  const household = valueOrNull(useAtomValue(householdAtom))
  const updateGuidance = useAtomSet(guidanceUpdateMut)
  const saveHousehold = useAtomSet(householdSaveMut)

  return (
    <Stack maw={720}>
      <Title order={2}>Settings</Title>
      <div>
        <Title order={4} mb="xs">Appearance</Title>
        <AppearanceSection />
      </div>
      <VendorSection />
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
    </Stack>
  )
}
