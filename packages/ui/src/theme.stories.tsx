import { Badge, Group, Stack, Text, Title } from "@mantine/core"
import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { tokens } from "./theme.ts"

function TokenRow({ name, entries }: { name: string; entries: Record<string, string> }) {
  return (
    <Stack gap={4}>
      <Title order={5}>{name}</Title>
      <Group gap="xs">
        {Object.entries(entries).map(([key, color]) => (
          <Badge key={key} color={color}>
            {key}
          </Badge>
        ))}
      </Group>
    </Stack>
  )
}

function Tokens() {
  return (
    <Stack p="md">
      <Title order={3}>MealOps tokens</Title>
      <TokenRow name="Macros" entries={tokens.macro} />
      <TokenRow name="Cook types" entries={tokens.cookType} />
      <TokenRow name="Stock locations" entries={tokens.stockLocation} />
      <TokenRow name="Vendors" entries={tokens.vendor} />
      <TokenRow name="Order status" entries={tokens.orderStatus} />
      <Text size="sm" c="dimmed">
        Leftovers flagged after {tokens.leftoverWarnAfterDays} days.
      </Text>
    </Stack>
  )
}

const meta = {
  title: "Foundation/Tokens",
  component: Tokens
} satisfies Meta<typeof Tokens>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("protein")).toBeInTheDocument()
    await expect(canvas.getByText("fishmonger")).toBeInTheDocument()
    await expect(canvas.getByText("freezer")).toBeInTheDocument()
  }
}
