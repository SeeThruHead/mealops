import "@mantine/core/styles.css"
import { MantineProvider } from "@mantine/core"
import type { Preview } from "@storybook/react-vite"
import React from "react"

const preview: Preview = {
  decorators: [
    (Story, context) => (
      <MantineProvider
        defaultColorScheme={context.globals.colorScheme === "dark" ? "dark" : "light"}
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
