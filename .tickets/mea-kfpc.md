---
id: mea-kfpc
status: closed
deps: []
links: []
created: 2026-07-18T05:32:00Z
type: task
priority: 1
assignee: Shane Keulen
parent: mea-tyb9
---
# round 3 v3: day-strip + mock fixes per verdict

Stakeholder picked Round 3 WithDayStrip (V3). Fix in the mock before building real: (1) KILL the gradient thumbnails in the day strip — no decorative gradients there; (2) day strip cards need far more info: every meal with slot + title, kcal day total, task count, order/delivery markers, cook/reheat badges — a real day-at-a-glance card, not a title; (3) strip is forward-looking: starts at TODAY, no past days shown unless the user deliberately navigates backwards (add a subtle back-chevron that reveals past days); (4) cooking mode must AUTO-EXPAND all recipes for the day — that is its whole point; (5) drop the hardcoded orange/cream mock hexes — restyle the mock with real theme tokens (Mantine CSS vars / tokens from buildTheme) so the chosen palette and dark mode apply; (6) side cards must ACTUALLY be full height — they currently shrink to content; stretch them to the row height as originally specced.

## Acceptance Criteria

Round 3 V3 story updated: no gradients in strip, info-dense day cards, today-forward strip with back-reveal, cooking mode opens recipes expanded, theme-token colors, side cards visibly full height; play tests cover strip content + auto-expand


## Notes

**2026-07-18T05:37:54Z**

All verdict items addressed + live feedback: floating hover-only chevron (left=reveal past, Today pill=return), fixed 230px cards, unplanned next-week fillers, hidden scrollbar. Dark-mode screenshot verified via Playwright — mock now themes correctly.
