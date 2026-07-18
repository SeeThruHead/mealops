import "@fontsource-variable/fraunces"
import "@fontsource-variable/inter"
import "@mantine/core/styles.css"
import { MantineProvider } from "@mantine/core"
import type { Preview } from "@storybook/react-vite"
import React from "react"
import { mealopsTheme } from "../src/theme.ts"

const preview: Preview = {
  decorators: [
    (Story, context) => (
      <MantineProvider
        theme={mealopsTheme}
        forceColorScheme={context.globals.colorScheme === "dark" ? "dark" : "light"}
      >
        <Story />
      </MantineProvider>
    )
  ],
  globalTypes: {
    colorScheme: {
      description: "Mantine color scheme",
      toolbar: { title: "Scheme", items: ["light", "dark"] }
    }
  },
  initialGlobals: { colorScheme: "light" }
}

export default preview
