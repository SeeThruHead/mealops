import "@mantine/core/styles.css"
import { MantineProvider } from "@mantine/core"
import React from "react"
import ReactDOM from "react-dom/client"
import { mealopsTheme } from "@mealops/ui"
import { App } from "./App.tsx"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <MantineProvider theme={mealopsTheme} defaultColorScheme="auto">
      <App />
    </MantineProvider>
  </React.StrictMode>
)
