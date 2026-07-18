import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Badge, Box, Button, Card, Grid, Group, MantineProvider, Progress, Stack, Text } from "@mantine/core"
import { PALETTES, paletteKeys, paletteTuples, type PaletteKey } from "./palettes.ts"
import { buildTheme } from "./theme.ts"

function Swatch({ paletteKey }: { paletteKey: PaletteKey }) {
  const p = PALETTES[paletteKey]
  const t = paletteTuples(p)
  const roles: ReadonlyArray<[string, string]> = [
    ["accent", t.accent[5]],
    ["good", t.good[5]],
    ["warn", t.warn[5]],
    ["neutral", t.neutral[5]]
  ]
  return (
    <Card padding="md" radius="lg" style={{ background: p.card, border: `1px solid ${p.border}` }}>
      <Box p="sm" mb="sm" style={{ background: p.ground, borderRadius: 10, border: `1px solid ${p.border}` }}>
        <Text fw={700} style={{ color: p.ink, fontFamily: "'Fraunces Variable', Georgia, serif", fontSize: 20 }}>
          {p.name}
        </Text>
        <Text size="xs" style={{ color: p.inkSoft }}>{p.description}</Text>
      </Box>
      <Group gap={6}>
        {roles.map(([role, color]) => (
          <Box key={role} style={{ textAlign: "center" }}>
            <Box w={44} h={30} style={{ background: color, borderRadius: 6 }} />
            <Text size="xs" style={{ color: p.inkSoft }}>{role}</Text>
          </Box>
        ))}
      </Group>
    </Card>
  )
}

/** A miniature of the real UI, themed by the palette under test. */
function SampleScreen({ paletteKey }: { paletteKey: PaletteKey }) {
  const p = PALETTES[paletteKey]
  return (
    <MantineProvider theme={buildTheme(paletteKey)} forceColorScheme="light">
      <Box p="lg" style={{ background: p.ground }}>
        <Text fw={600} mb="xs" style={{ color: p.ink, fontFamily: "'Fraunces Variable', Georgia, serif", fontSize: 24 }}>
          {p.name}
        </Text>
        <Grid gutter="md">
          <Grid.Col span={7}>
            <Card>
              <Stack gap="xs">
                <Group gap="xs">
                  <Badge color="terracotta">Dinner</Badge>
                  <Badge color="sage">reheat</Badge>
                  <Badge color="amber">order today</Badge>
                </Group>
                <Text fw={600}>Pad krapow with jasmine rice</Text>
                <Progress value={64} color="terracotta" />
                <Group gap="xs">
                  <Button size="xs">Mark cooked</Button>
                  <Button size="xs" variant="light">Recipe</Button>
                </Group>
              </Stack>
            </Card>
          </Grid.Col>
          <Grid.Col span={5}>
            <Card>
              <Stack gap={6}>
                <Text size="xs" fw={700} tt="uppercase" c="stone.5" style={{ letterSpacing: "0.1em" }}>
                  Pantry
                </Text>
                <Group justify="space-between"><Text size="sm">Soy sauce</Text><Badge color="amber" size="sm">low</Badge></Group>
                <Group justify="space-between"><Text size="sm">Jasmine rice</Text><Badge color="sage" size="sm">stocked</Badge></Group>
                <Group justify="space-between"><Text size="sm">Chicken breasts</Text><Badge color="terracotta" size="sm">eat me down</Badge></Group>
              </Stack>
            </Card>
          </Grid.Col>
        </Grid>
      </Box>
    </MantineProvider>
  )
}

const meta = {
  title: "Theme/Palettes",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta
type Story = StoryObj

export const SwatchSheet: Story = {
  render: () => (
    <Box p="lg">
      <Grid gutter="md">
        {paletteKeys.map((k) => (
          <Grid.Col key={k} span={4}>
            <Swatch paletteKey={k} />
          </Grid.Col>
        ))}
      </Grid>
    </Box>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Hearth")).toBeInTheDocument()
    await expect(canvas.getByText("Oxblood")).toBeInTheDocument()
    await expect(canvas.getByText("Midnight Plum")).toBeInTheDocument()
    // all 15, four role chips each
    await expect(canvas.getAllByText("accent")).toHaveLength(15)
  }
}

export const EveryPaletteSampled: Story = {
  render: () => (
    <Stack gap={0}>
      {paletteKeys.map((k) => (
        <SampleScreen key={k} paletteKey={k} />
      ))}
    </Stack>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Pad krapow with jasmine rice")).toHaveLength(15)
    await expect(canvas.getAllByRole("button", { name: /Mark cooked/ })).toHaveLength(15)
  }
}
