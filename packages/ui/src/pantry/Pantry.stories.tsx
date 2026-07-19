import { Stack } from "@mantine/core"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, userEvent } from "storybook/test"
import type { StockLocation } from "../theme.ts"
import { PantryTable, StockLocationTabs, type PantryItem } from "./PantryTable.tsx"

const items: ReadonlyArray<PantryItem> = [
  { id: "1", name: "Chicken breasts", quantity: "6 pieces", location: "freezer", eatMeDown: true },
  { id: "2", name: "Burger patties", quantity: "8 patties", location: "freezer", eatMeDown: true, note: "break up for ground beef" },
  { id: "3", name: "Frozen mixed veg", quantity: "2 bags", location: "freezer" },
  { id: "4", name: "Soy sauce", quantity: "150 ml", location: "pantry", parFraction: 0.2 },
  { id: "5", name: "Jasmine rice", quantity: "3.5 kg", location: "pantry", parFraction: 0.9 },
  { id: "6", name: "Gochujang", quantity: "300 g", location: "pantry", parFraction: 0.6 },
  { id: "7", name: "Chuck braise", quantity: "3 portions", location: "fridge", note: "cooked Sunday" },
  { id: "8", name: "Greek yogurt 0%", quantity: "600 g", location: "fridge", parFraction: 0.5 }
]

function PantryHarness({ initial = "freezer" }: { initial?: StockLocation }) {
  const [loc, setLoc] = useState<StockLocation>(initial)
  return (
    <Stack>
      <StockLocationTabs items={items} activeLocation={loc} onLocationChange={setLoc} />
      <PantryTable items={items} location={loc} />
    </Stack>
  )
}

const meta = {
  title: "Pantry/PantryTable",
  component: PantryHarness
} satisfies Meta<typeof PantryHarness>

export default meta
type Story = StoryObj<typeof meta>

export const FreezerBurnDown: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Chicken breasts")).toBeInTheDocument()
    await expect(canvas.getAllByText("eat me down")).toHaveLength(2)
  }
}

export const SwitchToPantry: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: /Pantry/ }))
    await expect(canvas.getByText("Soy sauce")).toBeInTheDocument()
    await expect(canvas.getByLabelText("20% of par level")).toBeInTheDocument()
  }
}

export const EmptyFridge: Story = {
  render: () => (
    <PantryTable items={items.filter((i) => i.location !== "fridge")} location="fridge" />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing in the fridge.")).toBeInTheDocument()
  }
}
