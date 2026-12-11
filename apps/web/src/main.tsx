import "@fontsource-variable/fraunces"
import "@fontsource-variable/inter"
import "@mantine/core/styles.css"
import React from "react"
import ReactDOM from "react-dom/client"
import { RegistryProvider } from "@effect/atom-react"
import { ThemeRoot } from "./ThemeRoot.tsx"
import { App } from "./App.tsx"

const rootElement = document.getElementById("root")

if (rootElement === null) throw new Error("root element missing")

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <RegistryProvider>
      <ThemeRoot>
        <App />
      </ThemeRoot>
    </RegistryProvider>
  </React.StrictMode>
)
