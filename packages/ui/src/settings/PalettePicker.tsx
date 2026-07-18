import { Box, Group, Stack, Text, UnstyledButton } from "@mantine/core"
import { PALETTES, paletteKeys, paletteTuples, type PaletteKey } from "../palettes.ts"

export interface PalettePickerProps {
  readonly value: PaletteKey
  readonly onChange: (key: PaletteKey) => void
}

/** Swatch-first palette chooser — the look is the label. */
export function PalettePicker({ value, onChange }: PalettePickerProps) {
  return (
    <Group gap="sm">
      {paletteKeys.map((key) => {
        const p = PALETTES[key]
        const t = paletteTuples(p)
        const selected = key === value
        return (
          <UnstyledButton
            key={key}
            onClick={() => onChange(key)}
            aria-label={`Palette: ${p.name}`}
            aria-pressed={selected}
            title={p.description}
            style={{
              borderRadius: 12,
              padding: 8,
              border: selected ? `2px solid ${t.accent[5]}` : "2px solid transparent",
              background: selected ? p.ground : "transparent"
            }}
          >
            <Stack gap={6} align="center">
              <Box
                w={84}
                h={52}
                style={{
                  borderRadius: 8,
                  background: p.ground,
                  border: `1px solid ${p.border}`,
                  overflow: "hidden",
                  display: "flex",
                  alignItems: "flex-end",
                  padding: 6,
                  gap: 4
                }}
              >
                {[t.accent[5], t.good[5], t.warn[5], t.neutral[5]].map((c, i) => (
                  <Box key={i} style={{ flex: 1, height: 16 + (i === 0 ? 10 : 0), borderRadius: 3, background: c }} />
                ))}
              </Box>
              <Text size="xs" fw={selected ? 700 : 600} c={selected ? "terracotta.6" : undefined}>
                {p.name}
              </Text>
            </Stack>
          </UnstyledButton>
        )
      })}
    </Group>
  )
}
