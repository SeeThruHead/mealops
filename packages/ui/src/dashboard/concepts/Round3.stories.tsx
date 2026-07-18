import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, waitFor } from "storybook/test"
import { R3Refined, R3WithDayStrip } from "./Round3.tsx"

const meta = {
  title: "Dashboard Concepts/Round 3",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta
type Story = StoryObj

export const Refined: Story = {
  render: () => <R3Refined />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Saturday, July 18")).toBeInTheDocument()
    // middle pane holds no temporal content — orders live in the right pane
    await expect(canvas.queryByText(/Delivery expected/)).not.toBeInTheDocument()
    await expect(canvas.getByText("ORDERS NEXT")).toBeInTheDocument()
    // calendar drives the middle pane, and recipes expand inline
    await userEvent.click(canvas.getByRole("button", { name: "View July 22" }))
    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pad krapow (freezer chicken)" }))
    await waitFor(() => expect(canvas.getByText(/wok on max until smoking/i)).toBeVisible())
    await userEvent.click(canvas.getByRole("button", { name: "View July 23" }))
    await expect(canvas.getByText("Thursday, July 23")).toBeInTheDocument()
  }
}

export const CookingMode: Story = {
  render: () => <R3Refined />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Cooking mode" }))
    // side panes are gone; the action pane owns the screen
    await expect(canvas.queryByText("PANTRY")).not.toBeInTheDocument()
    await expect(canvas.queryByText("July 2026")).not.toBeInTheDocument()
    await expect(canvas.getByText("Saturday, July 18")).toBeInTheDocument()
    // recipes open themselves — cooking mode is for cooking
    await waitFor(() => expect(canvas.getByText(/Two patties \+ frozen veg/i)).toBeVisible())
    await userEvent.click(canvas.getByRole("button", { name: "Exit cooking mode" }))
    await expect(canvas.getByText("PANTRY")).toBeInTheDocument()
  }
}

export const WithDayStrip: Story = {
  render: () => <R3WithDayStrip />,
  play: async ({ canvas }) => {
    // today-forward: past days hidden until deliberately revealed
    await expect(canvas.queryByRole("button", { name: "Strip: Fri 17" })).not.toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Strip: Sat 18" })).toBeInTheDocument()
    // info-dense day cards: meals + kcal + tasks
    const thu = canvas.getByRole("button", { name: "Strip: Thu 23" })
    await expect(thu).toHaveTextContent("Braise rigatoni")
    await expect(thu).toHaveTextContent("1820 kcal")
    await userEvent.click(thu)
    await expect(canvas.getByText("Thursday, July 23")).toBeInTheDocument()
    // the chevron reveals the past (it fades in near the left edge)
    await userEvent.hover(canvas.getByRole("button", { name: /Strip: Sat 18/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Show past days" }))
    await expect(canvas.getByRole("button", { name: "Strip: Fri 17" })).toBeInTheDocument()
    // and the Today pill snaps back, leaving the story in its default state
    await userEvent.hover(canvas.getByRole("button", { name: "Strip: Fri 17" }))
    await userEvent.click(canvas.getByRole("button", { name: "Hide past days" }))
    await expect(canvas.queryByRole("button", { name: "Strip: Fri 17" })).not.toBeInTheDocument()
  }
}
