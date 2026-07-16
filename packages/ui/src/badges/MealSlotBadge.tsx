import { Badge } from "@mantine/core"

export type MealSlot = "breakfast" | "lunch" | "dinner" | "dessert" | "snack"

const config: Record<MealSlot, { color: string; label: string }> = {
  breakfast: { color: "yellow", label: "Breakfast" },
  lunch: { color: "green", label: "Lunch" },
  dinner: { color: "blue", label: "Dinner" },
  dessert: { color: "grape", label: "Dessert" },
  snack: { color: "gray", label: "Snack" }
}

export interface MealSlotBadgeProps {
  readonly slot: MealSlot
}

export function MealSlotBadge({ slot }: MealSlotBadgeProps) {
  const { color, label } = config[slot]
  return <Badge color={color}>{label}</Badge>
}
