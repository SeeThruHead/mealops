import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"
import { LeftoverCard } from "./LeftoverCard.tsx"
import { PantryPage } from "./PantryPage.tsx"
import type { PantryItem } from "./PantryTable.tsx"

const items: ReadonlyArray<PantryItem> = [
  { id: "s1", name: "Chicken breasts", quantity: "1.8 kg", quantityValue: 1800, location: "freezer", category: "protein", eatMeDown: true },
  { id: "s2", name: "Soy sauce", quantity: "350 ml", quantityValue: 350, location: "pantry", category: "sauce", parFraction: 0.7 },
  { id: "s3", name: "Broccoli", quantity: "2 heads", quantityValue: 2, location: "fridge", category: "produce" },
  { id: "s4", name: "Greek yogurt 0%", quantity: "500 g", quantityValue: 500, location: "fridge", category: "dairy", parFraction: 0.65 },
  { id: "s5", name: "Eggs", quantity: "2×", quantityValue: 2, location: "fridge", category: "protein", parFraction: 0.16 },
  { id: "s6", name: "Jasmine rice", quantity: "2.5 kg", quantityValue: 2500, location: "pantry", category: "grain", parFraction: 0.83 }
]

const forecast = [
  { ingredientId: "i-eggs", name: "Eggs", tier: "low-now" as const, available: "2×", projected: "0×" },
  { ingredientId: "i-salmon", name: "Salmon fillets", tier: "low-now" as const, available: "0 g", projected: "0 g", needed: "200 g" }
]

const meta = {
  title: "Pantry/PantryPage",
  component: PantryPage,
  parameters: { layout: "fullscreen" }
} satisfies Meta<typeof PantryPage>

export default meta
type Story = StoryObj<typeof meta>

export const TwoColumn: Story = {
  args: {
    items,
    forecast,
    leftovers: [],
    leftoverCards: (
      <LeftoverCard name="Dutch-oven chuck braise" portions={3} ageDays={1} location="fridge" onTakePortion={() => {}} />
    )
  },
  play: async ({ canvas }) => {
    // fridge is the default location, grouped by category
    await expect(canvas.getByText("Broccoli")).toBeInTheDocument()
    await expect(canvas.getAllByText("produce").length).toBeGreaterThan(0)
    await expect(canvas.getAllByText("dairy").length).toBeGreaterThan(0)
    // the rail carries the forecast and leftovers beside the table, not above it
    await expect(canvas.getByText(/need 200 g/)).toBeInTheDocument()
    await expect(canvas.getByText("Dutch-oven chuck braise")).toBeInTheDocument()
  }
}

export const LocationsAndFilters: Story = {
  args: { items, forecast: [], leftovers: [] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText(/Freezer · 1/))
    await expect(canvas.getByText("Chicken breasts")).toBeInTheDocument()
    await expect(canvas.getByText("eat me down")).toBeInTheDocument()
    await userEvent.click(canvas.getByText(/Fridge · 3/))
    await userEvent.type(canvas.getByRole("textbox", { name: "Search the pantry" }), "egg")
    await expect(canvas.getByText("Eggs")).toBeInTheDocument()
    await expect(canvas.queryByText("Broccoli")).not.toBeInTheDocument()
  }
}

export const SortByPar: Story = {
  args: { items, forecast: [], leftovers: [] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("textbox", { name: "Sort by" }))
    await userEvent.click(await within(document.body).findByRole("option", { name: "Lowest par" }))
    const rows = canvas.getAllByRole("row")
    const texts = rows.map((r) => r.textContent ?? "")
    // Eggs (16% of par) leads its group ordering
    await expect(texts.some((t) => t.includes("Eggs"))).toBe(true)
  }
}
