import { Badge } from "@mantine/core"

export type MealSlot = "breakfast" | "lunch" | "dinner" | "dessert" | "snack"

const config: Record<MealSlot, { color: string; label: string }> = {
  breakfast: { color: "amber", label: "Breakfast" },
  lunch: { color: "sage", label: "Lunch" },
  dinner: { color: "terracotta", label: "Dinner" },
  dessert: { color: "stone", label: "Dessert" },
  snack: { color: "stone", label: "Snack" }
}

export interface MealSlotBadgeProps {
  readonly slot: MealSlot
}

export function MealSlotBadge({ slot }: MealSlotBadgeProps) {
  const { color, label } = config[slot]

  return <Badge color={color}>{label}</Badge>
}
