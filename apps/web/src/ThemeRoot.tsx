import { MantineProvider } from "@mantine/core"
import { useAtomValue } from "@effect/atom-react"
import { useMemo, type ReactNode } from "react"
import { buildTheme, mealopsTheme, type PaletteKey } from "@mealops/ui"
import { appearanceAtom, valueOrNull } from "./atoms/queries.ts"

/** Themes the whole app from the persisted appearance; hearth until it loads. */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const appearance = valueOrNull(useAtomValue(appearanceAtom))
  const theme = useMemo(
    () => (appearance ? buildTheme(appearance.palette as PaletteKey) : mealopsTheme),
    [appearance?.palette]
  )
  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme={appearance?.colorScheme === "auto" ? "auto" : (appearance?.colorScheme ?? "light")}
    >
      {children}
    </MantineProvider>
  )
}
