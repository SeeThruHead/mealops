import { Alert, Divider, Stack, Text, Title } from "@mantine/core"
import { EmptyState } from "../frame/AppFrame.tsx"
import { MealCard, type MealCardProps } from "../meals/MealCard.tsx"
import { ThawTaskCard, type ThawTaskCardProps } from "../pantry/LeftoverCard.tsx"
import { KitchenSchedule, type KitchenTask } from "../tasks/TaskChecklist.tsx"
import { VendorOrderCard, type VendorOrderCardProps } from "../orders/VendorOrderCard.tsx"

export interface TodayMeal extends Omit<MealCardProps, "onCooked" | "onOpenRecipe"> {
  readonly id: string
}

export interface TodayThawTask extends Omit<ThawTaskCardProps, "onToggle"> {
  readonly id: string
}

export interface TodayOrder extends Omit<VendorOrderCardProps, "onMarkPlaced" | "onMarkArrived" | "onToggleItem"> {
  readonly id: string
}

export interface TodayViewProps {
  /** e.g. "Wednesday, July 22" */
  readonly dateLabel: string
  readonly meals: ReadonlyArray<TodayMeal>
  readonly tasks: ReadonlyArray<KitchenTask>
  readonly thawTasks: ReadonlyArray<TodayThawTask>
  /** Orders due to be placed today + deliveries expected today. */
  readonly orders: ReadonlyArray<TodayOrder>
  /** Free-form nudges, e.g. "Buy 2 salmon fillets on your walk — fishmonger closes at 7." */
  readonly nudges: ReadonlyArray<string>
  readonly onMealCooked: (mealId: string) => void
  readonly onOpenRecipe: (mealId: string) => void
  readonly onTaskToggle: (taskId: string) => void
  readonly onThawToggle: (taskId: string) => void
  readonly onOrderPlaced: (orderId: string) => void
  readonly onOrderArrived: (orderId: string) => void
}

export function TodayView({
  dateLabel,
  meals,
  tasks,
  thawTasks,
  orders,
  nudges,
  onMealCooked,
  onOpenRecipe,
  onTaskToggle,
  onThawToggle,
  onOrderPlaced,
  onOrderArrived
}: TodayViewProps) {
  const empty =
    meals.length === 0 && tasks.length === 0 && thawTasks.length === 0 && orders.length === 0

  return (
    <Stack gap="lg">
      <Title order={2}>{dateLabel}</Title>

      {nudges.map((nudge, i) => (
        <Alert key={i} color="teal" variant="light" title={nudge} />
      ))}

      {empty ? (
        <EmptyState
          title="Nothing on the board today"
          hint="No cooking, no orders, no prep. If that seems wrong, talk to your planning agent."
        />
      ) : (
        <>
          {orders.length > 0 && (
            <Stack gap="sm">
              <Divider label="🛒 Orders & deliveries" labelPosition="left" />
              {orders.map(({ id, ...order }) => (
                <VendorOrderCard
                  key={id}
                  {...order}
                  onMarkPlaced={() => onOrderPlaced(id)}
                  onMarkArrived={() => onOrderArrived(id)}
                />
              ))}
            </Stack>
          )}

          {(tasks.length > 0 || thawTasks.length > 0) && (
            <Stack gap="sm">
              <Divider label="🔪 Prep & tasks" labelPosition="left" />
              {thawTasks.map(({ id, ...t }) => (
                <ThawTaskCard key={id} {...t} onToggle={() => onThawToggle(id)} />
              ))}
              {tasks.length > 0 && (
                <KitchenSchedule dayLabel="Today's tasks" tasks={tasks} onToggle={onTaskToggle} />
              )}
            </Stack>
          )}

          {meals.length > 0 && (
            <Stack gap="sm">
              <Divider label="🍳 Eat" labelPosition="left" />
              {meals.map(({ id, ...meal }) => (
                <MealCard
                  key={id}
                  {...meal}
                  onCooked={() => onMealCooked(id)}
                  onOpenRecipe={() => onOpenRecipe(id)}
                />
              ))}
            </Stack>
          )}
        </>
      )}

      <Text size="xs" c="dimmed" ta="center">
        Follow the list top to bottom. No thinking required.
      </Text>
    </Stack>
  )
}
