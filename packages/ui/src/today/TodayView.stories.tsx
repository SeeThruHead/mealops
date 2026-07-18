import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { TodayView } from "./TodayView.tsx"

const meta = {
  title: "Today/TodayView",
  component: TodayView,
  args: {
    dateLabel: "Wednesday, July 22",
    nudges: ["Buy 2 salmon fillets on your walk — for tomorrow's dinner."],
    meals: [
      {
        id: "m1",
        title: "Proats",
        slot: "breakfast" as const,
        cookType: "no-cook" as const,
        kcalPerPortion: 400,
        proteinGPerPortion: 40
      },
      {
        id: "m2",
        title: "Braise rigatoni",
        slot: "dinner" as const,
        cookType: "reheat" as const,
        description: "Sunday's chuck braise + fresh rigatoni, parm on top.",
        kcalPerPortion: 620,
        proteinGPerPortion: 45
      },
      {
        id: "m3",
        title: "Creami: cheesecake",
        slot: "dessert" as const,
        cookType: "no-cook" as const,
        kcalPerPortion: 240,
        proteinGPerPortion: 28
      }
    ],
    tasks: [
      {
        id: "t1",
        title: "Spin Creami pint for tomorrow",
        kind: "prep" as const,
        done: false
      }
    ],
    thawTasks: [
      { id: "th1", itemName: "chicken thighs", forMeal: "Thursday wok night", done: false }
    ],
    orders: [
      {
        id: "o1",
        vendorName: "Voilà",
        methodKind: "Delivery" as const,
        status: "placed" as const,
        orderByDate: "2026-07-20",
        etaDate: "2026-07-22",
        items: [
          { id: "i1", name: "Jasmine rice", quantity: "2 kg" },
          { id: "i2", name: "Greek yogurt 0%", quantity: "2 tubs" }
        ]
      }
    ],
    onMealCooked: fn(),
    onOpenRecipe: fn(),
    onTaskToggle: fn(),
    onThawToggle: fn(),
    onOrderPlaced: fn(),
    onOrderArrived: fn()
  }
} satisfies Meta<typeof TodayView>

export default meta
type Story = StoryObj<typeof meta>

export const BrainDeadWednesday: Story = {
  play: async ({ args, canvas }) => {
    // nudge, delivery, thaw, meals all present
    await expect(canvas.getByText(/Buy 2 salmon fillets/)).toBeInTheDocument()
    await expect(canvas.getByText(/Move chicken thighs to the fridge/)).toBeInTheDocument()
    // delivery arrives today
    await userEvent.click(canvas.getByRole("button", { name: "Mark arrived" }))
    await expect(args.onOrderArrived).toHaveBeenCalledWith("o1")
    // cook dinner
    const cookButtons = canvas.getAllByRole("button", { name: /Mark cooked/ })
    await userEvent.click(cookButtons[1])
    await expect(args.onMealCooked).toHaveBeenCalledWith("m2")
  }
}

export const NothingToday: Story = {
  args: { meals: [], tasks: [], thawTasks: [], orders: [], nudges: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Nothing on the board today")).toBeInTheDocument()
  }
}
