import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"
import { PantryBrowser } from "./PantryBrowser.tsx"
import type { PantryItem } from "./PantryTable.tsx"

const items: ReadonlyArray<PantryItem> = [
  {
    id: "s1",
    name: "Chicken breasts",
    quantity: "6 breasts",
    quantityValue: 6,
    location: "fridge",
    category: "protein",
    eatMeDown: true
  },
  {
    id: "s2",
    name: "Soy sauce",
    quantity: "850 ml",
    quantityValue: 850,
    location: "fridge",
    category: "sauce",
    parFraction: 0.85
  },
  {
    id: "s3",
    name: "Broccoli",
    quantity: "2 heads",
    quantityValue: 2,
    location: "fridge",
    category: "produce"
  },
  {
    id: "s4",
    name: "Jasmine rice",
    quantity: "1.2 kg",
    quantityValue: 1200,
    location: "fridge",
    category: "grain",
    parFraction: 0.25
  }
]

const meta = {
  title: "Pantry/PantryBrowser",
  component: PantryBrowser
} satisfies Meta<typeof PantryBrowser>

export default meta
type Story = StoryObj<typeof meta>

export const Browse: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Chicken breasts")).toBeInTheDocument()
    await expect(canvas.getAllByText("protein").length).toBeGreaterThan(0)
  }
}

export const TypeaheadSearch: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "Search the pantry" }), "soy")
    await expect(canvas.getByText("Soy sauce")).toBeInTheDocument()
    await expect(canvas.queryByText("Chicken breasts")).not.toBeInTheDocument()
  }
}

export const CategoryFilter: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "produce" }))
    await expect(canvas.getByText("Broccoli")).toBeInTheDocument()
    await expect(canvas.queryByText("Soy sauce")).not.toBeInTheDocument()
  }
}

export const EatMeDownFilter: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Eat me down" }))
    await expect(canvas.getByText("Chicken breasts")).toBeInTheDocument()
    await expect(canvas.queryByText("Broccoli")).not.toBeInTheDocument()
  }
}

export const SortByPar: Story = {
  args: { items },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("textbox", { name: "Sort by" }))
    await userEvent.click(await within(document.body).findByRole("option", { name: "Sort: lowest par first" }))
    const rows = canvas.getAllByRole("row").slice(1)
    await expect(rows[0]).toHaveTextContent("Jasmine rice")
  }
}
