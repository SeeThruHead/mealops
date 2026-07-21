---
id: mea-ypht
status: closed
deps: []
links: [mea-wfbj]
created: 2026-07-21T04:03:31Z
type: feature
priority: 0
assignee: Shane Keulen
tags: [domain, planning]
---
# Reschedule, don't delete: items move between days

Days slip constantly: Shane cooks one of two meals, or none, because of tiredness/work/health. Today the domain has NO way to change an item's date. swapMeal changes recipeId/cookKind only; 'day clear' DELETES planned meals and fakes deferral for Prep items by remove+re-add one day later (apps/cli/src/main.ts:632), ignoring Make items entirely. Shane: 'you really absolutely need to build this into the domain, the ability to shuffle things around without deleting and rewriting everything.'

## Design

Everything already is a dated item on one timeline (Cook|Prep|Make each carry date + state). The missing piece is a verb, not a concept.

1. rescheduleItem(planId, itemId, toDate) — in-place date change on ANY DayItem arm, id preserved. Rejects terminal states (Cooked / Done). No remove+re-add, no ghost ids.
2. slipDay(planId, fromDate, by=1) — cascade: every unfinished item on or after fromDate moves +by days, preserving relative order. Shane's insight: the plan is unchanged, just offset, and the pantry math still holds because leftovers follow their cook.
3. Horizon: WeekPlan currently pins Cook items to weekStart+0..6 (entities.ts:312) and relevantPlan() resolves dates via a strict 7-day window (rules.ts:277). A one-day cascade pushes the last day out of the week instantly. Decision: a plan owns a CONTIGUOUS RUN starting at weekStart, allowed to run long (widen Cook window to 0..13, keep Prep/Make -7..13). relevantPlan resolves by dates actually covered. When a slipped item would land on a date another plan already owns, hand the item to that plan instead of extending; if no such plan exists, the current plan just runs long.
4. Past days: items left Open/Planned on a past date are by definition not happening — surface them for a forward slip rather than silently rotting.
5. Rewrite 'day clear' on top of these: clearing becomes slip-forward + optional explicit drop, so 'I did not cook today' never destroys the plan.

## Acceptance Criteria

- rescheduleItem moves Cook/Prep/Make in place, id unchanged, rejects Cooked/Done
- slipDay cascades unfinished items forward preserving order; cooked/done items stay put
- a plan can run past 7 days; planFor still resolves every covered date to exactly one plan
- day clear no longer deletes planned meals by default
- contract tests on both in-memory and sqlite backends
- CLI verbs for both; no python glue

