import { Button, Card, Group, NumberInput, Stack, Table, Text, Title } from "@mantine/core"
import { useEffect, useState } from "react"
import type { WeightEntry } from "@mealops/domain"
import { api } from "../api.ts"

export function WeightsPage() {
  const [entries, setEntries] = useState<ReadonlyArray<WeightEntry>>([])
  const [value, setValue] = useState<number | "">("")
  const load = () => api.weights().then(setEntries)
  useEffect(() => {
    load()
  }, [])

  const latest = entries[0]
  const first = entries[entries.length - 1]
  const lost = latest && first ? first.weightLb - latest.weightLb : 0

  return (
    <Stack maw={560}>
      <Title order={2}>Weigh-ins</Title>
      {latest && (
        <Text>
          Latest: <b>{latest.weightLb} lb</b> ({latest.date})
          {entries.length > 1 && (
            <>
              {" "}
              · total change: <b>{lost > 0 ? "-" : "+"}{Math.abs(lost).toFixed(1)} lb</b>
            </>
          )}
        </Text>
      )}
      <Card withBorder>
        <Group align="end">
          <NumberInput
            label="This morning's weight (lb)"
            value={value}
            onChange={(v) => setValue(v === "" ? "" : Number(v))}
            decimalScale={1}
          />
          <Button
            disabled={value === ""}
            onClick={() => {
              if (value !== "") api.addWeight(value).then(() => { setValue(""); load() })
            }}
          >
            Log
          </Button>
        </Group>
      </Card>
      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Date</Table.Th>
            <Table.Th>Weight</Table.Th>
            <Table.Th>Note</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {entries.map((e) => (
            <Table.Tr key={e.id}>
              <Table.Td>{e.date}</Table.Td>
              <Table.Td>{e.weightLb} lb</Table.Td>
              <Table.Td>{e.note}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  )
}
