import { MantineProvider } from "@mantine/core"
import { useAtomValue } from "@effect/atom-react"
import { useMemo, type ReactNode } from "react"
import { buildTheme, surfaceResolver, mealopsTheme, type PaletteKey } from "@mealops/ui"
import { appearanceAtom, valueOrNull } from "./atoms/queries.ts"

/** Themes the whole app from the persisted appearance; hearth until it loads. */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const appearance = valueOrNull(useAtomValue(appearanceAtom))
  const palette = appearance?.palette as PaletteKey | undefined
  const theme = useMemo(() => (palette ? buildTheme(palette) : mealopsTheme), [palette])
  const paletteKey = palette ?? "hearth"
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={surfaceResolver(paletteKey)}
      defaultColorScheme={appearance?.colorScheme === "auto" ? "auto" : (appearance?.colorScheme ?? "light")}
    >
      {children}
    </MantineProvider>
  )
}
