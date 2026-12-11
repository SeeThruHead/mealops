import { Grid, Modal, Stack, Title } from "@mantine/core"
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react"
import { useState } from "react"
import type { Recipe, WeekPlan } from "@mealops/domain/entities"
import { AcquisitionMethod, CookState, OrderState, cooksOf, prepsOf } from "@mealops/domain/entities"
import { makeKcal, makeLeadTimeDays, makeProteinGrams, makeVendorId } from "@mealops/domain/primitives"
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

function CalendarView({ plan, onSelectDay }: { plan: WeekPlan; onSelectDay: (date: string) => void }) {
  const recipes = valueOr(useAtomValue(recipesAtom), [])
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const vendorName = (id: string) => vendors.find((v) => (v.id) === id)?.name ?? id
  const [zoom, setZoom] = useState<CalendarZoom>("week")
  const date = today()

  const nameOf = new Map(recipes.map((r) => [r.id, r.name]))
  const planMeals = cooksOf(plan.items)
  const planTasks = prepsOf(plan.items)
  const dates = [...new Set(planMeals.map((m) => m.date))]

  const days = dates.map((d) => ({
    date: d,
    isDraft: plan.status === "draft",
    meals: planMeals
      .filter((m) => (m.date) === d)
      .map((m) => ({
        id: m.id,
        slot: m.slot,
        title: nameOf.get(m.recipeId) ?? (m.recipeId),
        cooked: CookState.isAnyOf(["Cooked"])(m.state)
      })),
    markers: [
      ...planTasks
        .filter((t) => (t.date) === d)
        .map((t) => ({ kind: "prep" as const, label: t.title })),
      ...plan.orders
        .filter((o) => (o.orderBy) === d)
        .map((o) => ({ kind: "order" as const, label: `${vendorName(o.vendor)} order`, vendor: o.vendor })),
      ...plan.orders
        .filter((o) => (orderEta(o)) === d)
        .map((o) => ({ kind: "delivery" as const, label: `${vendorName(o.vendor)} arrives`, vendor: o.vendor }))
    ]
  }))

  return (
    <Calendar
      days={days}
      zoom={zoom}
      onZoomChange={setZoom}
      anchorDate={String(plan.weekStart) > String(date) ? plan.weekStart : date}
      today={date}
      onSelectDay={onSelectDay}
      onSelectMarker={(d) => onSelectDay(d)}
    />
  )
}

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
          <Grid.Col key={r.id} span={{ base: 12, md: 6, lg: 4 }}>
            <RecipeCard
              name={r.name}
              summary={r.summary}
              servings={r.servings}
              totalMinutes={r.totalMinutes}
              macrosPerServing={
                r.macrosPerServing
                  ? { kcal: r.macrosPerServing.kcal, proteinG: r.macrosPerServing.protein }
                  : undefined
              }
              tags={[...r.tags]}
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
      servings={recipe.servings}
      totalMinutes={recipe.totalMinutes}
      macrosPerServing={
        recipe.macrosPerServing
          ? {
              kcal: recipe.macrosPerServing.kcal,
              proteinG: recipe.macrosPerServing.protein
            }
          : undefined
      }
      ingredients={recipe.ingredients.map((i) => ({
        name: i.ingredientId,
        quantity: quantityLabel(i.quantity),
        note: i.note
      }))}
      steps={[...recipe.steps]}
      tags={[...recipe.tags]}
    />
  )
}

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
  const vendorOf = (id: string) => vendors.find((v) => (v.id) === id)
  const placeOrder = useAtomSet(orderPlacedMut)
  const arriveOrder = useAtomSet(orderArrivedMut)
  const date = today()
  const ingredientName = (id: string) => ingredients.find((i) => (i.id) === id)?.name ?? id

  return (
    <Stack>
      <Title order={2}>
        Orders — week of{" "}
        {new Date(`${plan.weekStart}T00:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}
      </Title>
      <OrdersBoard
        orders={plan.orders.map((o) => ({
          id: o.id,
          vendorName: vendorOf(o.vendor)?.name ?? (o.vendor),
          methodKind: vendorOf(o.vendor)?.method._tag ?? "SelfSourced",
          status: orderStatusKey(o),
          orderByDate: o.orderBy,
          etaDate: orderEta(o),
          dueToday: OrderState.isAnyOf(["Proposed"])(o.state) && (o.orderBy) <= (date),
          notes: o.notes,
          items: o.items.map((i, idx) => ({
            id: `${o.id}-${idx}`,
            name: ingredientName(i.ingredientId),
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
        onSubmit={(text) => logNote({ draft: { author: "user", text, tags: [] } })}
      />
      <JournalTimeline
        notes={notes.map((n) => ({
          id: n.id,
          at: n.at,
          author: n.author,
          text: n.text,
          tags: [...n.tags]
        }))}
      />
    </Stack>
  )
}

function VendorSection() {
  const vendors = valueOr(useAtomValue(vendorsAtom), [])
  const save = useAtomSet(vendorSaveMut)
  const remove = useAtomSet(vendorRemoveMut)

  return (
    <VendorManager
      vendors={vendors.map((v) => ({
        id: v.id,
        name: v.name,
        kind: v.method._tag,
        leadDays: AcquisitionMethod.match(v.method, {
          Delivery: (delivery) => delivery.leadTimeDays,
          WalkUp: () => undefined,
          SelfSourced: () => undefined
        })
      }))}
      onSave={(vm) =>
        save({
          vendor: {
            id: makeVendorId(vm.id),
            name: vm.name,
            method:
              vm.kind === "Delivery"
                ? AcquisitionMethod.cases.Delivery.make({ leadTimeDays: makeLeadTimeDays(vm.leadDays ?? 0) })
                : vm.kind === "WalkUp"
                  ? AcquisitionMethod.cases.WalkUp.make({})
                  : AcquisitionMethod.cases.SelfSourced.make({})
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
      value={appearance.palette}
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
            calorieTarget: guidance.calorieTarget,
            proteinTargetG: guidance.proteinTarget,
            guidance: guidance.guidance
          }}
          onSave={(v) =>
            updateGuidance({
              value: {
                calorieTarget: makeKcal(v.calorieTarget),
                proteinTarget: makeProteinGrams(v.proteinTargetG),
                guidance: v.guidance
              }
            })
          }
        />
      )}
    </Stack>
  )
}
