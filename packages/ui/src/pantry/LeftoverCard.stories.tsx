import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { LeftoverCard, ThawTaskCard } from "./LeftoverCard.tsx"

const meta = {
  title: "Pantry/Leftovers",
  component: LeftoverCard,
  args: {
    name: "Chuck braise",
    portions: 3,
    ageDays: 1,
    location: "fridge"
  }
} satisfies Meta<typeof LeftoverCard>

export default meta
type Story = StoryObj<typeof meta>

export const Fresh: Story = {
  args: { onTakePortion: fn() },
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Take portion" }))
    await expect(args.onTakePortion).toHaveBeenCalledOnce()
  }
}

export const StaleWarning: Story = {
  args: { ageDays: 4 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("4d old — eat or toss")).toBeInTheDocument()
  }
}

export const FrozenNoWarning: Story = {
  args: { ageDays: 12, location: "freezer" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/eat or toss/)).not.toBeInTheDocument()
  }
}

function ThawHarness() {
  const [done, setDone] = useState(false)
  return (
    <ThawTaskCard
      itemName="salmon fillets"
      forMeal="Salmon night tomorrow"
      done={done}
      onToggle={() => setDone((d) => !d)}
    />
  )
}

export const ThawTask: Story = {
  render: () => <ThawHarness />,
  play: async ({ canvas }) => {
    const box = canvas.getByRole("checkbox", { name: /Move salmon fillets to the fridge/ })
    await userEvent.click(box)
    await expect(box).toBeChecked()
  }
}
