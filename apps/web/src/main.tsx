import "@fontsource-variable/fraunces"
import "@fontsource-variable/inter"
import "@mantine/core/styles.css"
import React from "react"
import ReactDOM from "react-dom/client"
import { RegistryProvider } from "@effect/atom-react"
import { ThemeRoot } from "./ThemeRoot.tsx"
import { App } from "./App.tsx"

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <RegistryProvider>
      <ThemeRoot>
        <App />
      </ThemeRoot>
    </RegistryProvider>
  </React.StrictMode>
)
