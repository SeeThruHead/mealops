import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { HouseholdSettingsForm, PlanningGuidanceForm } from "./SettingsForms.tsx"

const meta = {
  title: "Settings/Forms",
  component: PlanningGuidanceForm,
  args: {
    value: {
      calorieTarget: 1800,
      proteinTargetG: 140,
      guidance:
        "No shellfish. Salmon is the only fish. Loves steak (ribeye weekly, chuck braise), wok/asian food, sushi, white rice only. Coke Zero constant. Proats breakfast, Creami dessert. Burn down the freezer chicken."
    },
    onSave: fn()
  }
} satisfies Meta<typeof PlanningGuidanceForm>

export default meta
type Story = StoryObj<typeof meta>

export const Guidance: Story = {
  play: async ({ args, canvas }) => {
    const save = canvas.getByRole("button", { name: "Save guidance" })
    await expect(save).toBeDisabled()
    const kcal = canvas.getByLabelText("Calorie target (kcal/day)")
    await userEvent.clear(kcal)
    await userEvent.type(kcal, "1900")
    await expect(save).toBeEnabled()
    await userEvent.click(save)
    await expect(args.onSave).toHaveBeenCalled()
  }
}

export const Household: StoryObj = {
  render: (args) => (
    <HouseholdSettingsForm
      value={{
        memberCount: 1,
        vendorLeadDays: { voila: 2, butcher: 0, fishmonger: 0, other: 1 }
      }}
      onSave={(args as any).onSave ?? (() => {})}
    />
  ),
  args: { onSave: fn() },
  play: async ({ args, canvas }) => {
    const save = canvas.getByRole("button", { name: "Save settings" })
    await expect(save).toBeDisabled()
    const lead = canvas.getByLabelText("Voilà (delivery) lead days")
    await userEvent.clear(lead)
    await userEvent.type(lead, "1")
    await userEvent.click(save)
    await expect((args as any).onSave).toHaveBeenCalled()
  }
}
