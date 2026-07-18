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
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    // middle pane holds no temporal content — orders live in the right pane
    await expect(canvas.queryByText(/Delivery expected/)).not.toBeInTheDocument()
    await expect(canvas.getByText("ORDERS NEXT")).toBeInTheDocument()
    // recipes expand inline
    await userEvent.click(canvas.getByRole("button", { name: "Toggle recipe: Pad krapow (freezer chicken)" }))
    await waitFor(() => expect(canvas.getByText(/wok on max until smoking/i)).toBeVisible())
    // calendar drives the middle pane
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
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Exit cooking mode" }))
    await expect(canvas.getByText("PANTRY")).toBeInTheDocument()
  }
}

export const WithDayStrip: Story = {
  render: () => <R3WithDayStrip />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Strip: Thu 23" })).toBeInTheDocument()
    await userEvent.click(canvas.getByRole("button", { name: "Strip: Thu 23" }))
    await expect(canvas.getByText("Thursday, July 23")).toBeInTheDocument()
  }
}
