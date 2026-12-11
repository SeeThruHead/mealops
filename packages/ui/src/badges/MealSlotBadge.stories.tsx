import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Group } from "@mantine/core"
import { MealSlotBadge, type MealSlot } from "./MealSlotBadge.tsx"

const meta = {
  title: "Badges/MealSlotBadge",
  component: MealSlotBadge
} satisfies Meta<typeof MealSlotBadge>

export default meta

type Story = StoryObj<typeof meta>

export const Dinner: Story = {
  args: { slot: "dinner" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Dinner")).toBeInTheDocument()
  }
}

const ALL: ReadonlyArray<MealSlot> = ["breakfast", "lunch", "dinner", "dessert", "snack"]

export const AllSlots: Story = {
  args: { slot: "dinner" },
  render: () => (
    <Group>
      {ALL.map((slot) => (
        <MealSlotBadge key={slot} slot={slot} />
      ))}
    </Group>
  ),
  play: async ({ canvas }) => {
    await Promise.all(
      ["Breakfast", "Lunch", "Dinner", "Dessert", "Snack"].map((label) =>
        expect(canvas.getByText(label)).toBeInTheDocument()
      )
    )
  }
}
