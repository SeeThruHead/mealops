---
id: mea-nhgr
status: closed
deps: []
links: []
created: 2026-07-18T05:06:25Z
type: task
priority: 1
assignee: Shane Keulen
parent: mea-tyb9
---
# dashboard round 2: five 3-column layout mocks per stakeholder spec

Stakeholder liked Concept C direction but wants a strict 3-column dashboard, each column 1/3 width, full height. LEFT = ops panel: configuration + current state (pantry status/forecast tiers, guidance/targets, household/vendor config). MIDDLE = action area: the day being viewed — tasks, orders due, meals with full recipe detail; everything actionable lives here ('the panel I will actually use to do shit'). RIGHT = temporal panel: monthly calendar, clicking a day changes the middle pane's day view; plus a way to focus the temporal lens on orders / recipes / etc. Header must NOT be day-centric. Some variants should explore optional full-width bands above or below the 3 columns (owner unsure what goes there — propose options: macro week strip, order pipeline, prep-chain timeline, journal ticker...). Build FIVE distinct mock UIs in packages/ui/src/dashboard/concepts as 'Dashboard Concepts/Round 2' stories reusing mockData; distinct takes on density/typography/what the full-width bands hold, all honoring the 3-column contract.

## Acceptance Criteria

5 stories under Dashboard Concepts/Round 2, each a full 3-column mock; tk note asking for the pick; storybook tests pass


## Notes

**2026-07-18T05:11:33Z**

Five mocks live under 'Dashboard Concepts/Round 2'. All honor: left ops (pantry tiers + targets/vendors/guidance), middle action day view (meals w/ detail + tasks + orders), right temporal (clickable July calendar drives middle pane + Calendar/Orders/Recipes focus lenses), non-day-centric header. Band experiments: V2 top macro band, V3 bottom prep-chain, V4 top order pipeline, V5 bottom journal ticker, V1 none. AWAITING PICK (variant + which bands, mixes welcome).

**2026-07-18T05:20:53Z**

Round-2 verdict: V1 base, V4 rejected. Amendments → mea-<new> round 3.
