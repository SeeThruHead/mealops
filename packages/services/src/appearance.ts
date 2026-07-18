import { withSpans } from "./tracing.ts"
import { Context, Effect, Layer } from "effect"
import type { AppearanceSettings } from "@mealops/domain/entities"

/**
 * AppearanceService — how the app looks for this household.
 *
 * Pure user preference (palette + colour scheme), persisted server-side so
 * every device renders the same. There is always a row; fresh installs get
 * the flagship look.
 */
export interface AppearanceRepoApi {
  readonly get: () => Effect.Effect<AppearanceSettings>
  readonly save: (settings: AppearanceSettings) => Effect.Effect<AppearanceSettings>
}

export class AppearanceRepo extends Context.Service<AppearanceRepo, AppearanceRepoApi>()(
  "mealops/AppearanceRepo"
) {}

export const defaultAppearance: AppearanceSettings = {
  palette: "hearth",
  colorScheme: "light"
}

export const appearanceRepoInMemory = (
  initial: AppearanceSettings = defaultAppearance
): Layer.Layer<AppearanceRepo> =>
  Layer.effect(AppearanceRepo)(
    Effect.sync(() => {
      let current = initial
      return {
        get: () => Effect.sync(() => current),
        save: (s) =>
          Effect.sync(() => {
            current = s
            return s
          })
      } satisfies AppearanceRepoApi
    })
  )

export interface AppearanceApi {
  readonly read: () => Effect.Effect<AppearanceSettings>
  readonly update: (settings: AppearanceSettings) => Effect.Effect<AppearanceSettings>
}

export class Appearance extends Context.Service<Appearance, AppearanceApi>()("mealops/Appearance") {}

export const appearanceLive: Layer.Layer<Appearance, never, AppearanceRepo> = Layer.effect(Appearance)(
  Effect.gen(function* () {
    const repo = yield* AppearanceRepo
    return withSpans("Appearance", {
      read: () => repo.get(),
      update: (settings) => repo.save(settings)
    } satisfies AppearanceApi)
  })
)
