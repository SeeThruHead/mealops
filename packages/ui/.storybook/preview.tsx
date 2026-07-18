import "@fontsource-variable/fraunces"
import "@fontsource-variable/inter"
import "@mantine/core/styles.css"
import { MantineProvider } from "@mantine/core"
import type { Preview } from "@storybook/react-vite"
import React from "react"
import { mealopsTheme, surfaceResolver } from "../src/theme.ts"

const preview: Preview = {
  decorators: [
    (Story, context) => (
      <MantineProvider
        theme={mealopsTheme}
        cssVariablesResolver={surfaceResolver("hearth")}
        forceColorScheme={context.globals.colorScheme === "dark" ? "dark" : "light"}
      >
        <Story />
      </MantineProvider>
    )
  ],
  globalTypes: {
    colorScheme: {
      description: "Mantine color scheme",
      toolbar: {
        title: "Scheme",
        icon: "mirror",
        items: [
          { value: "light", icon: "sun", title: "Light" },
          { value: "dark", icon: "moon", title: "Dark" }
        ],
        dynamicTitle: true
      }
    }
  },
  initialGlobals: { colorScheme: "light" }
}

export default preview
