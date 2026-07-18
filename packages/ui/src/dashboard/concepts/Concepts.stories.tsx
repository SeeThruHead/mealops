import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"
import { ConceptBentoGrid, ConceptMissionControl, ConceptOpsBoard } from "./Concepts.tsx"

const meta = {
  title: "Dashboard Concepts/Pick One",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta

export const A_MissionControl: StoryObj = {
  render: () => <ConceptMissionControl />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Wednesday, July 22")).toBeVisible()
    await expect(canvas.getByText("PANTRY STATUS")).toBeVisible()
    const thaw = canvas.getByRole("checkbox", { name: /Thaw: move 2 patties/ })
    await userEvent.click(thaw)
    await expect(thaw).toBeChecked()
  }
}

export const B_BentoGrid: StoryObj = {
  render: () => <ConceptBentoGrid />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("WEEK")).toBeVisible()
    await expect(canvas.getByText("MACRO PLAN")).toBeVisible()
  }
}

export const C_OpsBoard: StoryObj = {
  render: () => <ConceptOpsBoard />,
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Sun 19")).toBeVisible()
    await expect(canvas.getByText("Pad krapow (freezer chicken)")).toBeVisible()
  }
}
