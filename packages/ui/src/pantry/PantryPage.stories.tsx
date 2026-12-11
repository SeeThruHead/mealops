import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor, within } from "storybook/test"
import { PantryPage } from "./PantryPage.tsx"
import type { IngredientConfigVM } from "./IngredientConfigDrawer.tsx"
import type { PantryItem } from "./PantryTable.tsx"

const items: ReadonlyArray<PantryItem> = [
  { id: "s1", name: "Chicken breasts", quantity: "1.8 kg", quantityValue: 1800, location: "freezer", category: "protein" },
  { id: "s2", ingredientId: "i-soy", name: "Soy sauce", quantity: "350 ml", quantityValue: 350, location: "pantry", category: "sauce", parFraction: 0.7 },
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
    forecast
  },
  play: async ({ canvas }) => {

    await expect(canvas.getByText("Broccoli")).toBeInTheDocument()
    await expect(canvas.getAllByText("produce").length).toBeGreaterThan(0)
    await expect(canvas.getAllByText("dairy").length).toBeGreaterThan(0)

    await expect(canvas.getByText(/need 200 g/)).toBeInTheDocument()
  }
}

export const LocationsAndFilters: Story = {
  args: { items, forecast: [] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText(/Freezer · 1/))
    await expect(canvas.getByText("Chicken breasts")).toBeInTheDocument()
    await userEvent.click(canvas.getByText(/Fridge · 3/))
    await userEvent.type(canvas.getByRole("textbox", { name: "Search the pantry" }), "egg")
    await expect(canvas.getByText("Eggs")).toBeInTheDocument()
    await expect(canvas.queryByText("Broccoli")).not.toBeInTheDocument()
  }
}

const configs: ReadonlyMap<string, IngredientConfigVM> = new Map([
  ["i-soy", { id: "i-soy", name: "Soy sauce", tareGrams: 500 }]
])

export const ConfigureIngredient: Story = {
  args: { items, forecast: [], configs, onSaveConfig: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByText(/Pantry · 2/))
    await userEvent.click(canvas.getByRole("button", { name: "Configure: Soy sauce" }))
    const body = within(document.body)
    const density = await body.findByLabelText("Density (g per ml)")
    await userEvent.type(density, "1.2")
    await expect(body.getByLabelText("Container tare (g)")).toHaveValue("500")
    await userEvent.click(body.getByRole("button", { name: "Save configuration: Soy sauce" }))
    await expect(args.onSaveConfig).toHaveBeenCalledWith(
      expect.objectContaining({ id: "i-soy", density: 1.2, tareGrams: 500 })
    )
    await waitFor(() =>
      expect(body.queryByRole("button", { name: "Save configuration: Soy sauce" })).not.toBeInTheDocument()
    )
  }
}

export const SortByPar: Story = {
  args: { items, forecast: [] },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("textbox", { name: "Sort by" }))
    await userEvent.click(await within(document.body).findByRole("option", { name: "Lowest par" }))
    const rows = canvas.getAllByRole("row")
    const texts = rows.map((r) => r.textContent ?? "")

    await expect(texts.some((t) => t.includes("Eggs"))).toBe(true)
  }
}
