import {
  Button,
  Card,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title
} from "@mantine/core"
import { useEffect, useState } from "react"
import type { Profile } from "@mealops/domain"
import { api } from "../api.ts"

export function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    api.profile().then(setProfile)
  }, [])

  if (!profile) return null
  const set = (patch: Partial<Profile>) => {
    setProfile({ ...profile, ...patch })
    setSaved(false)
  }

  return (
    <Stack maw={560}>
      <Title order={2}>Profile & Targets</Title>
      <Text size="sm" c="dimmed">
        The meal-planning agent reads everything on this page before generating a week. Targets set
        here are the source of truth.
      </Text>
      <Card withBorder>
        <Stack>
          <TextInput label="Name" value={profile.name} onChange={(e) => set({ name: e.currentTarget.value })} />
          <Group grow>
            <NumberInput label="Weight (lb)" value={profile.weightLb} onChange={(v) => set({ weightLb: Number(v) })} />
            <NumberInput label="Height (in)" value={profile.heightIn} onChange={(v) => set({ heightIn: Number(v) })} />
            <NumberInput label="Age" value={profile.age} onChange={(v) => set({ age: Number(v) })} />
          </Group>
          <Group grow>
            <NumberInput
              label="Body fat % (approx)"
              value={profile.bodyFatPct ?? undefined}
              onChange={(v) => set({ bodyFatPct: v === "" ? null : Number(v) })}
            />
            <Select
              label="Activity"
              data={["sedentary", "light", "moderate", "high"]}
              value={profile.activity}
              onChange={(v) => set({ activity: (v as Profile["activity"]) ?? "sedentary" })}
            />
          </Group>
          <Group grow>
            <NumberInput
              label="Calorie target (kcal/day)"
              value={profile.calorieTarget}
              onChange={(v) => set({ calorieTarget: Number(v) })}
            />
            <NumberInput
              label="Protein target (g/day)"
              value={profile.proteinTargetG}
              onChange={(v) => set({ proteinTargetG: Number(v) })}
            />
          </Group>
          <Textarea
            label="Preferences & constraints (free text, agent-readable)"
            autosize
            minRows={4}
            value={profile.preferences}
            onChange={(e) => set({ preferences: e.currentTarget.value })}
          />
          <Button
            onClick={() =>
              api.updateProfile(profile).then((p) => {
                setProfile(p)
                setSaved(true)
              })
            }
          >
            Save
          </Button>
          {saved && (
            <Text size="sm" c="green">
              Saved.
            </Text>
          )}
        </Stack>
      </Card>
    </Stack>
  )
}
