---
id: mea-3x2b
status: closed
deps: []
links: []
created: 2026-07-18T03:05:52Z
type: epic
priority: 2
assignee: Shane Keulen
---
# Adopt Effect Atom across apps/web (replace useState/useEffect data plumbing)

State management swap: @effect-atom/atom-react everywhere in the web app. Pure components in packages/ui stay untouched (props in, callbacks out); containers become thin Atom consumers. Version must be compatible with effect 4.0.0-beta.x — verify first, pin exact.

