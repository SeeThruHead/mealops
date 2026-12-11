import { Button, Divider, Drawer, Group, NumberInput, Select, Stack, Text } from "@mantine/core"
import { useState } from "react"

export type NutritionBasisUnit = "g" | "ml" | "pieces"

export interface IngredientConfigVM {
  readonly id: string
  readonly name: string
  readonly density?: number
  readonly pieceMassGrams?: number
  readonly tareGrams?: number
  readonly nutrition?: {
    readonly basisAmount: number
    readonly basisUnit: NutritionBasisUnit
    readonly kcal: number
    readonly proteinG: number
    readonly carbsG?: number
    readonly fatG?: number
  }
}

export interface IngredientConfigDrawerProps {
  readonly ingredient: IngredientConfigVM | null
  readonly onClose: () => void
  readonly onSave: (value: IngredientConfigVM) => void
}

const Kicker = ({ children }: { children: string }) => (
  <Text size="xs" fw={700} tt="uppercase" c="dimmed" style={{ letterSpacing: "0.12em" }}>
    {children}
  </Text>
)

const numberOr = (v: string | number, fallback: number | undefined): number | undefined => {
  if (v === "") return undefined
  const n = typeof v === "number" ? v : Number(v)

  return Number.isFinite(n) ? n : fallback
}

function ConfigForm({ ingredient, onClose, onSave }: {
  ingredient: IngredientConfigVM
  onClose: () => void
  onSave: (value: IngredientConfigVM) => void
}) {
  const [density, setDensity] = useState(ingredient.density)
  const [pieceMass, setPieceMass] = useState(ingredient.pieceMassGrams)
  const [tare, setTare] = useState(ingredient.tareGrams)
  const [basisAmount, setBasisAmount] = useState(ingredient.nutrition?.basisAmount)

  const [basisUnit, setBasisUnit] = useState<NutritionBasisUnit>(
    ingredient.nutrition?.basisUnit ?? "g"
  )

  const [kcal, setKcal] = useState(ingredient.nutrition?.kcal)
  const [proteinG, setProteinG] = useState(ingredient.nutrition?.proteinG)
  const [carbsG, setCarbsG] = useState(ingredient.nutrition?.carbsG)
  const [fatG, setFatG] = useState(ingredient.nutrition?.fatG)

  const nutritionComplete =
    basisAmount !== undefined && basisAmount > 0 && kcal !== undefined && proteinG !== undefined

  return (
    <Stack gap="md">
      <div>
        <Kicker>MEASUREMENT</Kicker>
        <Text size="xs" c="dimmed" mb={8}>
          Measured facts unlock unit conversions. Leave blank what you haven't weighed.
        </Text>
        <Stack gap="xs">
          <NumberInput
            label="Density (g per ml)"
            description="Weigh a tablespoon and divide by 15"
            value={density ?? ""}
            onChange={(v) => setDensity(numberOr(v, undefined))}
            min={0}
            step={0.01}
            decimalScale={3}
          />
          <NumberInput
            label="Piece mass (g)"
            description="What one piece weighs"
            value={pieceMass ?? ""}
            onChange={(v) => setPieceMass(numberOr(v, undefined))}
            min={0}
          />
          <NumberInput
            label="Container tare (g)"
            description="The empty container — enables weigh-the-bottle"
            value={tare ?? ""}
            onChange={(v) => setTare(numberOr(v, undefined))}
            min={0}
          />
        </Stack>
      </div>
      <Divider />
      <div>
        <Kicker>NUTRITION</Kicker>
        <Text size="xs" c="dimmed" mb={8}>
          Straight off the label, for the serving size it states.
        </Text>
        <Stack gap="xs">
          <Group grow>
            <NumberInput
              label="Serving size"
              value={basisAmount ?? ""}
              onChange={(v) => setBasisAmount(numberOr(v, undefined))}
              min={0}
            />
            <Select
              label="Unit"
              data={[
                { value: "g", label: "g" },
                { value: "ml", label: "ml" },
                { value: "pieces", label: "pieces" }
              ]}
              value={basisUnit}
              onChange={(v) => {
                if (v === "g" || v === "ml" || v === "pieces") setBasisUnit(v)
              }}
              allowDeselect={false}
            />
          </Group>
          <Group grow>
            <NumberInput
              label="kcal"
              value={kcal ?? ""}
              onChange={(v) => setKcal(numberOr(v, undefined))}
              min={0}
            />
            <NumberInput
              label="Protein (g)"
              value={proteinG ?? ""}
              onChange={(v) => setProteinG(numberOr(v, undefined))}
              min={0}
            />
          </Group>
          <Group grow>
            <NumberInput
              label="Carbs (g)"
              value={carbsG ?? ""}
              onChange={(v) => setCarbsG(numberOr(v, undefined))}
              min={0}
            />
            <NumberInput
              label="Fat (g)"
              value={fatG ?? ""}
              onChange={(v) => setFatG(numberOr(v, undefined))}
              min={0}
            />
          </Group>
        </Stack>
      </div>
      <Group justify="flex-end" gap="xs">
        <Button variant="subtle" color="gray" onClick={onClose}>
          Cancel
        </Button>
        <Button
          color="terracotta"
          aria-label={`Save configuration: ${ingredient.name}`}
          onClick={() =>
            onSave({
              id: ingredient.id,
              name: ingredient.name,
              density,
              pieceMassGrams: pieceMass,
              tareGrams: tare,
              nutrition: nutritionComplete
                ? { basisAmount, basisUnit, kcal, proteinG, carbsG, fatG }
                : undefined
            })
          }
        >
          Save
        </Button>
      </Group>
    </Stack>
  )
}

export function IngredientConfigDrawer({ ingredient, onClose, onSave }: IngredientConfigDrawerProps) {
  return (
    <Drawer
      opened={ingredient !== null}
      onClose={onClose}
      position="right"
      title={ingredient?.name ?? ""}
      padding="lg"
    >
      {ingredient !== null && (
        <ConfigForm key={ingredient.id} ingredient={ingredient} onClose={onClose} onSave={onSave} />
      )}
    </Drawer>
  )
}
