import { ActionIcon, Button, Card, Group, NumberInput, Select, Stack, Text, TextInput, Title } from "@mantine/core"
import { IconHome, IconTrash, IconTruck, IconWalk } from "@tabler/icons-react"
import { useState, type ReactNode } from "react"
import type { AcquisitionKind } from "../orders/VendorOrderCard.tsx"
import { memberOf } from "../theme.ts"

const asAcquisitionKind = memberOf(["Delivery", "WalkUp", "SelfSourced"] as const satisfies ReadonlyArray<AcquisitionKind>)

export interface VendorVM {
  readonly id: string
  readonly name: string
  readonly kind: AcquisitionKind
  readonly leadDays?: number
}

export interface VendorManagerProps {
  readonly vendors: ReadonlyArray<VendorVM>
  readonly onSave: (vendor: VendorVM) => void
  readonly onRemove: (id: string) => void
}

const kindIcon: Record<AcquisitionKind, ReactNode> = {
  Delivery: <IconTruck size={16} stroke={1.7} />,
  WalkUp: <IconWalk size={16} stroke={1.7} />,
  SelfSourced: <IconHome size={16} stroke={1.7} />
}

const kindOptions = [
  { value: "Delivery", label: "Delivery" },
  { value: "WalkUp", label: "Walk-up" },
  { value: "SelfSourced", label: "Self-sourced" }
]

export function VendorManager({ vendors, onSave, onRemove }: VendorManagerProps) {
  const [name, setName] = useState("")
  const [kind, setKind] = useState<AcquisitionKind>("Delivery")
  const [leadDays, setLeadDays] = useState(2)

  const add = () => {
    if (name.trim() === "") return
    onSave({
      id: `v-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: name.trim(),
      kind,
      leadDays: kind === "Delivery" ? leadDays : undefined
    })
    setName("")
  }

  return (
    <Card>
      <Stack>
        <div>
          <Title order={4}>Vendors</Title>
          <Text size="sm" c="dimmed">
            Your ways of getting food. Delivery lead times drive when the app tells you to order.
          </Text>
        </div>
        <Stack gap={6}>
          {vendors.map((v) => (
            <Group key={v.id} justify="space-between" wrap="nowrap">
              <Group gap={8} wrap="nowrap">
                {kindIcon[v.kind]}
                <Text size="sm" fw={600}>
                  {v.name}
                </Text>
              </Group>
              <Group gap="xs" wrap="nowrap">
                <Select
                  size="xs"
                  w={130}
                  value={v.kind}
                  aria-label={`Method for ${v.name}`}
                  data={kindOptions}
                  onChange={(k) => {
                    const kind = asAcquisitionKind(k)

                    if (kind) {
                      onSave({ ...v, kind, leadDays: kind === "Delivery" ? (v.leadDays ?? 2) : undefined })
                    }
                  }}
                />
                {v.kind === "Delivery" && (
                  <NumberInput
                    size="xs"
                    w={90}
                    min={0}
                    value={v.leadDays ?? 2}
                    aria-label={`Lead days for ${v.name}`}
                    onChange={(n) => onSave({ ...v, leadDays: Number(n) || 0 })}
                    suffix=" d"
                  />
                )}
                <ActionIcon
                  variant="subtle"
                  color="red"
                  aria-label={`Remove ${v.name}`}
                  onClick={() => onRemove(v.id)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            </Group>
          ))}
          {vendors.length === 0 && (
            <Text size="sm" c="dimmed">
              No vendors yet — add at least one way to get food.
            </Text>
          )}
        </Stack>
        <Group gap="xs" align="flex-end">
          <TextInput
            label="Add vendor"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            w={180}
          />
          <Select
            label="Method"
            value={kind}
            data={kindOptions}
            onChange={(k) => {
              const kind = asAcquisitionKind(k)

              if (kind) setKind(kind)
            }}
            w={130}
          />
          {kind === "Delivery" && (
            <NumberInput label="Lead days" min={0} value={leadDays} onChange={(n) => setLeadDays(Number(n) || 0)} w={100} />
          )}
          <Button onClick={add} disabled={name.trim() === ""}>
            Add
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
