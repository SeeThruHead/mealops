import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"
import { R2Atelier, R2Broadsheet, R2Console, R2Gallery, R2Ledger } from "./Round2.tsx"

const meta = {
  title: "Dashboard Concepts/Round 2",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta
type Story = StoryObj

export const V1_Ledger: Story = {
  render: () => <R2Ledger />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Wednesday, July 22")).toBeInTheDocument()
    await expect(canvas.getByText("PANTRY")).toBeInTheDocument()
    await expect(canvas.getByText("July 2026")).toBeInTheDocument()
    // the temporal column drives the action column
    await userEvent.click(canvas.getByRole("button", { name: "View July 23" }))
    await expect(canvas.getByText("Thursday, July 23")).toBeInTheDocument()
    await expect(canvas.getByText("Braise rigatoni")).toBeInTheDocument()
  }
}

export const V2_Atelier: Story = {
  render: () => <R2Atelier />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("THE WEEK AT TARGET")).toBeInTheDocument()
    await expect(canvas.getByText("STANDING GUIDANCE")).toBeInTheDocument()
  }
}

export const V3_Broadsheet: Story = {
  render: () => <R2Broadsheet />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("The Kitchen Ledger")).toBeInTheDocument()
    await expect(canvas.getByText("THE PREP CHAIN")).toBeInTheDocument()
  }
}

export const V4_Console: Story = {
  render: () => <R2Console />,
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Voilà").length).toBeGreaterThan(0)
    // temporal focus lens swaps the right column body
    await userEvent.click(canvas.getByText("Recipes"))
    await expect(canvas.getByText("THIS WEEK'S RECIPES")).toBeInTheDocument()
    await expect(canvas.getByText("Beef & broccoli")).toBeInTheDocument()
  }
}

export const V5_Gallery: Story = {
  render: () => <R2Gallery />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("JOURNAL")).toBeInTheDocument()
    await userEvent.click(canvas.getByText("Orders"))
    await expect(canvas.getByText("ORDER TIMELINE")).toBeInTheDocument()
  }
}
