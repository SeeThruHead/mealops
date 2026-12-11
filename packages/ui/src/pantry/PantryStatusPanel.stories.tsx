import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { PantryStatusPanel, type DepletionItem } from "./PantryStatusPanel.tsx"

const items: ReadonlyArray<DepletionItem> = [
  { ingredientId: "i-eggs", name: "Eggs", tier: "low-now", available: "2 pcs", projected: "0 pcs" },
  { ingredientId: "i-soy", name: "Soy sauce", tier: "low-now", available: "80 ml", projected: "20 ml" },
  {
    ingredientId: "i-chicken-thigh",
    name: "Chicken thighs",
    tier: "low-during-week",
    available: "500 g",
    projected: "0 g"
  },
  {
    ingredientId: "i-jasmine-rice",
    name: "Jasmine rice",
    tier: "low-after-week",
    available: "1.2 kg",
    projected: "600 g"
  }
]

const meta = {
  title: "Pantry/PantryStatusPanel",
  component: PantryStatusPanel
} satisfies Meta<typeof PantryStatusPanel>

export default meta

type Story = StoryObj<typeof meta>

export const ThreeTiers: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Low now")).toBeInTheDocument()
    await expect(canvas.getByText("Runs out this week")).toBeInTheDocument()
    await expect(canvas.getByText("Low after the week")).toBeInTheDocument()
    await expect(canvas.getByText("Eggs")).toBeInTheDocument()
    await expect(canvas.getByText("500 g → 0 g")).toBeInTheDocument()
  }
}

export const AllClear: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/Pantry covers the week/)).toBeInTheDocument()
  }
}
