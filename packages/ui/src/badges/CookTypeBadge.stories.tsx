import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { CookTypeBadge } from "./CookTypeBadge.tsx"

const meta = {
  title: "Badges/CookTypeBadge",
  component: CookTypeBadge
} satisfies Meta<typeof CookTypeBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Cook: Story = {
  args: { cookType: "cook" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Cook")).toBeInTheDocument()
  }
}

export const Reheat: Story = { args: { cookType: "reheat" } }
export const NoCook: Story = {
  args: { cookType: "no-cook" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No cook")).toBeInTheDocument()
  }
}
export const Prep: Story = { args: { cookType: "prep" } }
