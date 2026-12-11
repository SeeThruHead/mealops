import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { VendorManager, type VendorVM } from "./VendorManager.tsx"

const initial: ReadonlyArray<VendorVM> = [
  { id: "v-voila", name: "Voilà", kind: "Delivery", leadDays: 2 },
  { id: "v-butcher", name: "Butcher", kind: "WalkUp" }
]

function Harness({ onSave = fn(), onRemove = fn() }) {
  const [vendors, setVendors] = useState<ReadonlyArray<VendorVM>>(initial)

  return (
    <VendorManager
      vendors={vendors}
      onSave={(v) => {
        setVendors((prev) => (prev.some((p) => p.id === v.id) ? prev.map((p) => (p.id === v.id ? v : p)) : [...prev, v]))
        onSave(v)
      }}
      onRemove={(id) => {
        setVendors((prev) => prev.filter((p) => p.id !== id))
        onRemove(id)
      }}
    />
  )
}

const meta = {
  title: "Settings/VendorManager",
  component: Harness
} satisfies Meta<typeof Harness>

export default meta

type Story = StoryObj<typeof meta>

export const ManageVendors: Story = {
  args: { onSave: fn(), onRemove: fn() },
  play: async ({ args, canvas }) => {
    await expect(canvas.getByText("Voilà")).toBeInTheDocument()
    await expect(canvas.getByRole("textbox", { name: "Lead days for Voilà" })).toHaveValue("2 d")
    await expect(canvas.queryByRole("textbox", { name: "Lead days for Butcher" })).not.toBeInTheDocument()

    await userEvent.type(canvas.getByRole("textbox", { name: "Add vendor" }), "Costco")
    await userEvent.click(canvas.getByRole("button", { name: "Add" }))
    await expect(args.onSave).toHaveBeenCalledWith({ id: "v-costco", name: "Costco", kind: "Delivery", leadDays: 2 })
    await expect(canvas.getByText("Costco")).toBeInTheDocument()

    await userEvent.click(canvas.getByRole("button", { name: "Remove Butcher" }))
    await expect(args.onRemove).toHaveBeenCalledWith("v-butcher")
    await expect(canvas.queryByText("Butcher")).not.toBeInTheDocument()
  }
}
