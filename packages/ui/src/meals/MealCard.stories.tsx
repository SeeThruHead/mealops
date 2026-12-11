import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { MealCard } from "./MealCard.tsx"

const meta = {
  title: "Meals/MealCard",
  component: MealCard,
  args: {
    title: "Pad krapow with jasmine rice",
    slot: "dinner",
    cookType: "cook",
    description: "Wok night. Ground pork, holy basil, bird's eye chili, fried egg on top.",
    kcalPerPortion: 580,
    proteinGPerPortion: 42,
    portions: 1
  }
} satisfies Meta<typeof MealCard>

export default meta

type Story = StoryObj<typeof meta>

export const WokNight: Story = {
  args: { onCooked: fn(), onOpenRecipe: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("Pad krapow with jasmine rice")).toBeInTheDocument()
    await expect(canvas.getByText("Dinner")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: /Mark cooked/ }))
    await expect(args.onCooked).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole("button", { name: "Recipe" }))
    await expect(args.onOpenRecipe).toHaveBeenCalledOnce()
  }
}

export const ReheatNight: Story = {
  args: {
    title: "Chuck braise rigatoni",
    cookType: "reheat",
    description: "Braise portion from Sunday, fresh rigatoni, parm.",
    portions: 2,
    onCooked: fn()
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("2 portions")).toBeInTheDocument()
    await expect(canvas.getByText("Reheat")).toBeInTheDocument()
  }
}

export const AlreadyCooked: Story = {
  args: { cooked: true, onCooked: fn() },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Cooked ✓")).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: /Mark cooked/ })).not.toBeInTheDocument()
  }
}

export const Minimal: Story = {
  args: {
    title: "Proats",
    slot: "breakfast",
    cookType: "no-cook",
    description: undefined,
    kcalPerPortion: undefined,
    proteinGPerPortion: undefined,
    portions: undefined
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Proats")).toBeInTheDocument()
    await expect(canvas.getByText("Breakfast")).toBeInTheDocument()
    await expect(canvas.queryByText(/kcal/)).not.toBeInTheDocument()
  }
}
