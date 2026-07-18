---
id: mea-cx9u
status: closed
deps: []
links: []
created: 2026-07-18T05:20:53Z
type: task
priority: 1
assignee: Shane Keulen
parent: mea-tyb9
---
# dashboard round 3: V1-refined single mock

Stakeholder verdict on round 2: V1 Ledger is the base; V4 is the worst. Refinements required: (1) side panes (ops left, temporal right) are FULL HEIGHT, FIXED — they never scroll; (2) middle action pane is full height and SCROLLABLE — it is the cooking companion view; (3) NOTHING temporal in the middle pane — no 'orders arriving today' rows; orders/deliveries live in the right temporal pane only; (4) middle pane meals must expand INLINE to the full recipe (ingredients + method, the RecipeDetail treatment) — this is the view used while cooking; (5) also mock a fullscreen mode where the middle pane takes the whole screen (esc/back returns); (6) journal ticker and prep-chain bands are dead — if bands appear at all, propose smarter content (macro strip was received okay in V2); include one bandless and one with-top-band variant of the refined layout so bands can be judged. Build as 'Dashboard Concepts/Round 3' stories.

## Acceptance Criteria

Round 3 stories: refined layout (+fullscreen middle state) with inline-expandable recipes, scrollable middle, fixed sides; play tests; tk note asking for final signoff


## Notes

**2026-07-18T05:27:31Z**

Round 3 built per feedback: 'Dashboard Concepts/Round 3' — Refined (bandless), CookingMode (middle pane fullscreen), WithDayStrip (bottom day-by-day large cards, stakeholder idea). Middle pane has zero temporal content; orders live right; recipes expand inline. AWAITING SIGNOFF: Refined vs WithDayStrip, and whether cooking mode feels right.
