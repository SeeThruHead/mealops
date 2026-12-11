import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { PalettePicker } from "./PalettePicker.tsx"
import type { PaletteKey } from "../palettes.ts"

function Harness({ onChange = fn() }: { onChange?: (k: PaletteKey) => void }) {
  const [value, setValue] = useState<PaletteKey>("hearth")

  return (
    <PalettePicker
      value={value}
      onChange={(k) => {
        setValue(k)
        onChange(k)
      }}
    />
  )
}

const meta = {
  title: "Settings/PalettePicker",
  component: Harness
} satisfies Meta<typeof Harness>

export default meta

type Story = StoryObj<typeof meta>

export const PickOne: Story = {
  args: { onChange: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByRole("button", { name: "Palette: Hearth" })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(canvas.getByRole("button", { name: "Palette: Oxblood" }))
    await expect(args.onChange).toHaveBeenCalledWith("oxblood")
    await expect(canvas.getByRole("button", { name: "Palette: Oxblood" })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("button", { name: "Palette: Hearth" })).toHaveAttribute("aria-pressed", "false")
  }
}
