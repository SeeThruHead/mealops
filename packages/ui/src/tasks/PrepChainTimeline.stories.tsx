import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { PrepChainTimeline } from "./PrepChainTimeline.tsx"

const meta = {
  title: "Tasks/PrepChainTimeline",
  component: PrepChainTimeline,
  args: {
    name: "Sunday roast → stock → braise",
    steps: [
      {
        id: "1",
        title: "Butcher whole chicken",
        day: "Sun",
        status: "done" as const,
        details: "Breasts and thighs bagged for the week",
        produces: "carcass + 6 portions chicken"
      },
      {
        id: "2",
        title: "Roast chicken dinner",
        day: "Sun",
        status: "done" as const
      },
      {
        id: "3",
        title: "Pressure-cook stock from carcass",
        day: "Mon",
        status: "ready" as const,
        produces: "1.5 L chicken stock"
      },
      {
        id: "4",
        title: "Dutch-oven chuck braise",
        day: "Tue",
        status: "blocked" as const,
        details: "Uses Monday's stock",
        produces: "4 braise portions"
      }
    ]
  }
} satisfies Meta<typeof PrepChainTimeline>

export default meta
type Story = StoryObj<typeof meta>

export const MidWeek: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sunday roast → stock → braise")).toBeInTheDocument()
    await expect(canvas.getAllByText("done")).toHaveLength(2)
    await expect(canvas.getByText("ready")).toBeInTheDocument()
    await expect(canvas.getByText("waiting")).toBeInTheDocument()
    await expect(canvas.getByText("→ produces 1.5 L chicken stock")).toBeInTheDocument()
  }
}
