---
id: mea-wfbj
status: closed
deps: []
links: [mea-ypht]
created: 2026-07-21T04:46:44Z
type: epic
priority: 0
assignee: Shane Keulen
tags: [domain, planning]
---
# Plan as an ordered sequence: dates derived, not stored

Shane: 'rather than giving everything a day, it feels more like a linked list — deleting a node and collapsing the two sides does pretty much exactly what we want.' Storing an absolute date on every unfinished item is a denormalization: it forces N mutations every time a day is missed, which is constantly. If a two-week plan loses a day it should just become a two-week-and-one-day plan, automatically.

## Design

MODEL: a plan is an anchor plus an ORDERED SEQUENCE of day-bundles. A day node holds its slots (lunch/dinner/dessert) plus prep/make. Unfinished items carry a POSITION, not a date.

Reality already lives in the state stamps: Cooked{on} and Make Done{on} record the true calendar date. So the invariant becomes — settled items are ANCHORED to the calendar, unfinished items FLOAT. The floating tail always begins at today, so:
- 'I did not cook today' = ZERO mutations; the tail re-projects because today moved
- 'delete this day' = remove the node; the tail collapses by construction
- no cascade writes, no drift, no horizon arithmetic

PROJECTION: project(plan, today) -> dated items, applied at the SERVICE boundary so the wire shape stays dated. This is what keeps the migration contained: of ~46 item-date read sites, 34 are in packages/ui + apps/web and would be untouched.

PINS (the necessary complication): some things genuinely own a calendar date and must not float — placed vendor orders and their order-by dates, and real-world commitments. Day nodes are floating by default and pinnable. A collapse that would push past a pin is reported, never silently absorbed.

PERISHABILITY: a sequence has no opinion about food going off. Repeated slipping quietly walks the chicken past its use-by. The projection must surface this — forecast reasons over projected dates and flags items whose projected cook date exceeds their window.

DOCTRINE COLLISION: AGENT.md says tasks carry no dependency links and ordering is expressed by task dates. If dates float, prep-before-meal cannot be expressed by dates alone. Preferred resolution: prep rides inside its day bundle and floats with it — keeps the no-links doctrine intact.

## Acceptance Criteria

- WeekPlan stores anchor + ordered day nodes; unfinished items carry no stored date
- project(plan, today) derives dates; RPC wire shape unchanged so ui/web need no edits
- missing a day requires zero writes
- collapsing a day shifts and joins the neighbours automatically
- placed orders and pinned days do not float; conflicts are reported
- forecast flags perishables whose projected date exceeds their window
- persistence migration from dated items, with dual-backend contract tests
- supersedes the date-based 'plan move' verb from mea-ypht

