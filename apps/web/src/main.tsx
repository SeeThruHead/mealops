import "@mantine/core/styles.css"
import { MantineProvider } from "@mantine/core"
import React from "react"
import ReactDOM from "react-dom/client"
import { RegistryProvider } from "@effect/atom-react"
import { mealopsTheme } from "@mealops/ui"
import { App } from "./App.tsx"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RegistryProvider>
      <MantineProvider theme={mealopsTheme} defaultColorScheme="auto">
        <App />
      </MantineProvider>
    </RegistryProvider>
  </React.StrictMode>
)
