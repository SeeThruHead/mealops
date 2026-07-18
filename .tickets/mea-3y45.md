---
id: mea-3y45
status: in_progress
deps: []
links: []
created: 2026-07-18T03:18:17Z
type: task
priority: 2
assignee: Shane Keulen
parent: mea-tyb9
---
# pantry forecast: depletion projection service + panel

New capability: project stock forward through the remaining uncooked planned meals — what is low NOW, what becomes low DURING the week, what will be low AFTER the week ends (par-level aware). Pure rule in domain (projectDepletion(stock, plan, recipes)), exposed via service+rpc, rendered as the left-rail status panel with severity tiers.

