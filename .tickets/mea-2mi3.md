---
id: mea-2mi3
status: in_progress
deps: []
links: []
created: 2026-07-18T05:06:38Z
type: task
priority: 2
assignee: Shane Keulen
---
# theme: 15 classy colour palettes

Design 15 sophisticated, posh palettes for the app (current terracotta/sage/amber/stone warm-cream is #1). Each palette: ground, card, border, ink tones, primary accent + 3 supporting Mantine color tuples, plus semantic token mappings (vendor/stock/orderStatus/category/macro) and light+dark variants where sensible. Think: olive & cream, ink & brass, aubergine, forest & linen, slate & saffron, espresso, fig, matcha, oxblood, coastal fog... all muted/desaturated, no neon, no low-class utilitarian defaults. Implement as a palettes registry in packages/ui/src/theme (buildTheme(paletteKey) returning MantineTheme + tokens), keep current look as default. Storybook story showing swatch sheet + a sample screen per palette.

## Acceptance Criteria

15 named palettes in a typed registry; buildTheme(key) works; swatch-sheet story with play test

