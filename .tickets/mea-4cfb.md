---
id: mea-4cfb
status: in_progress
deps: [mea-2mi3]
links: []
created: 2026-07-18T05:06:38Z
type: task
priority: 2
assignee: Shane Keulen
---
# settings: palette picker persisted in app config

Expose theme choice in Settings: a palette picker (swatch previews, not a bare dropdown) that switches the whole app live and persists. Persistence: extend PlanningGuidance-style app config — add an AppearanceSettings (paletteKey, colorScheme preference) via domain schema + repo + rpc (or extend household/guidance config surface, choose the cleanest DDD home: it is user preference state, so likely its own small AppearanceRepo + rpc pair). Web: MantineProvider theme derives from the persisted paletteKey through an atom; SchemeToggle continues to work per palette.

## Acceptance Criteria

picker in Settings with swatch previews; choice survives reload (persisted server-side); e2e: change palette -> reload -> still applied

