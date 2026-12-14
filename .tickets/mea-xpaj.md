---
id: mea-xpaj
status: open
deps: []
links: []
created: 2026-07-25T21:53:15Z
type: feature
priority: 1
assignee: Shane Keulen
tags: [planning, cli]
---
# Mid-week meal edits: add-meal + portions on an active plan

Reworking a live week today needed a meal ADDED (air-fry all 5 legs as its own cook) and a portion count CHANGED (a x1 reheat slot had to stand in for a 5-leg cook). Neither is possible on an active plan: plan draft is refused (WeekAlreadyPlanned), and swap-meal only takes --recipe/--kind. The workaround was hijacking an existing slot, which lies about portions and therefore about the leftover bank.

## Design

planAddItem already exists on the server (add-make uses it) - it just isn't exposed for the Cook arm. Add 'plan add-meal <planId> --date --slot --recipe --kind --portions [--meal-id]' alongside add-make. Separately, MealChange should carry an optional portions field so swap-meal can resize a cook without a redraft. Real weeks are fluid: an off-plan butchering class, a surprise bird, a decision to skip a roast - the mid-week mutation surface has to be as expressive as the draft.

## Acceptance Criteria

1. plan add-meal adds a Cook item to an ACTIVE plan and it shows on the dashboard day. 2. swap-meal --portions resizes an uncooked meal. 3. Contract tests cover both backends.

