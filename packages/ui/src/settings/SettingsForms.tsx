import { Button, Card, Group, NumberInput, SimpleGrid, Stack, Text, Textarea, Title } from "@mantine/core"
import { useState } from "react"
import { tokens, type VendorKey } from "../theme.ts"

export interface PlanningGuidance {
  readonly calorieTarget: number
  readonly proteinTargetG: number
  /** Free text the planning agent reads verbatim: likes, dislikes, flavor direction, constraints. */
  readonly guidance: string
}

export interface PlanningGuidanceFormProps {
  readonly value: PlanningGuidance
  readonly onSave: (value: PlanningGuidance) => void
}

export function PlanningGuidanceForm({ value, onSave }: PlanningGuidanceFormProps) {
  const [draft, setDraft] = useState(value)
  const dirty = JSON.stringify(draft) !== JSON.stringify(value)
  return (
    <Card>
      <Stack>
        <div>
          <Title order={4}>Planning guidance</Title>
          <Text size="sm" c="dimmed">
            The agent reads everything here before planning a week. This is its only memory.
          </Text>
        </div>
        <Group grow>
          <NumberInput
            label="Calorie target (kcal/day)"
            value={draft.calorieTarget}
            min={0}
            onChange={(v) => setDraft({ ...draft, calorieTarget: Number(v) || 0 })}
          />
          <NumberInput
            label="Protein target (g/day)"
            value={draft.proteinTargetG}
            min={0}
            onChange={(v) => setDraft({ ...draft, proteinTargetG: Number(v) || 0 })}
          />
        </Group>
        <Textarea
          label="Food likes, dislikes, constraints, flavor direction"
          autosize
          minRows={5}
          value={draft.guidance}
          onChange={(e) => setDraft({ ...draft, guidance: e.currentTarget.value })}
        />
        <Group justify="flex-end">
          <Button disabled={!dirty} onClick={() => onSave(draft)}>
            Save guidance
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}

export interface HouseholdSettings {
  readonly memberCount: number
  /** Days between placing a Voila order and delivery. */
  readonly vendorLeadDays: Readonly<Record<VendorKey, number>>
}

export interface HouseholdSettingsFormProps {
  readonly value: HouseholdSettings
  readonly onSave: (value: HouseholdSettings) => void
}

const vendorLabels: Record<VendorKey, string> = {
  voila: "Voilà (delivery)",
  butcher: "Butcher (walkable)",
  fishmonger: "Fishmonger (corner)",
  other: "Other"
}

export function HouseholdSettingsForm({ value, onSave }: HouseholdSettingsFormProps) {
  const [draft, setDraft] = useState(value)
  const dirty = JSON.stringify(draft) !== JSON.stringify(value)
  return (
    <Card>
      <Stack>
        <div>
          <Title order={4}>Household & vendors</Title>
          <Text size="sm" c="dimmed">
            Lead times drive when the app tells you to order.
          </Text>
        </div>
        <NumberInput
          label="People eating"
          min={1}
          value={draft.memberCount}
          onChange={(v) => setDraft({ ...draft, memberCount: Number(v) || 1 })}
          w={160}
        />
        <SimpleGrid cols={2} spacing="md">
          {(Object.keys(vendorLabels) as ReadonlyArray<VendorKey>).map((vendor) => (
            <NumberInput
              key={vendor}
              label={`${vendorLabels[vendor]} lead days`}
              min={0}
              value={draft.vendorLeadDays[vendor]}
              onChange={(v) =>
                setDraft({
                  ...draft,
                  vendorLeadDays: { ...draft.vendorLeadDays, [vendor]: Number(v) || 0 }
                })
              }
            />
          ))}
        </SimpleGrid>
        <Group justify="flex-end">
          <Button disabled={!dirty} onClick={() => onSave(draft)}>
            Save settings
          </Button>
        </Group>
      </Stack>
    </Card>
  )
}
