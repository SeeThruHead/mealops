# Plan as a sequence — modelling options (mea-wfbj)

Working notes for the remodel. Stakeholder framing: "it feels more like a linked
list — deleting a node and collapsing the two sides does pretty much exactly
what we want."

## Why positions beat dates

A stored date on an unfinished item is a guess wearing the costume of a fact.
Consequences of storing it:

- moving the plan forward costs N mutations, each able to fail validation
- gaps, double-booked slots and past-dated `Planned` items are all representable
- the domain has to grow horizon arithmetic to make room for a slip

With positions, "everything falls in line" is arithmetic on read, not writes.
Gaps become unrepresentable rather than merely discouraged.

**The sparse-array worry dissolves if positions are never stored.** A linked list
and an array-with-splice have identical collapse semantics; the array is far
simpler. Sparseness only appears if an index is persisted alongside each node.
So: order is the array order, and nothing carries its own index.

## What reality already gives us

`Cooked { on }` and Make's `Done { on }` stamp the true calendar date. So:

> **Settled items are anchored to the calendar. Unfinished items float.**

The floating tail always begins at today. Re-projection is lossless because
intent never changed — only the anchor moved.

## Option A — anchored day array

Storage: `anchorDate` + ordered array of day-bundles. Date = anchor + index.

- skip a day → splice the node, tail collapses
- push one meal → move it into the next bundle (one write, the right-click gesture)
- day composition is preserved exactly as planned

Cost: the day is the atomic unit, so a half-done day (one of two meals cooked)
still needs a per-item write. Cheap, but not free.

## Option B — meal queue, days rendered

Storage: one ordered queue of items, no days at all. A capacity rule
(2–3 meals/day + slots) renders the queue onto the calendar from today.

- skip → remove from queue; everything pulls forward automatically, zero writes
- half-done day → the uncooked meal stays at the head; tomorrow shuffles down
- reheat-after-cook holds by construction, since relative order is preserved,
  so the constraint costs no dependency links

Cost: loses deliberate day *shape*. A day planned as a balanced trio can be
regrouped across boundaries in ways nobody intended. Macro-fitting per day
becomes a rendering concern rather than a stored fact.

## Option C — hybrid: floating queue through pinned containers

Days are containers with capacity, pinned or floating. The queue flows through
them; pinned days (delivery day, commitment, roast-chicken night) do not move.

- collapse and pull-forward are automatic within a floating run
- anchored reality (placed orders, real-world commitments) is representable
- a collapse that would cross a pin is reported, never silently absorbed

Cost: two concepts instead of one; pin semantics need care.

## Cross-cutting constraints

- **Perishability.** A sequence has no opinion about food going off. Repeated
  slipping walks a bird past its use-by silently. The projection must flag items
  whose projected date exceeds their window.
- **Drift visibility.** If the head auto-advances with today, an uncooked item
  slides forever unnoticed. Surface "this has slid N days".
- **Placed orders never float** — they own real dates.
- **No dependency links** (AGENT.md doctrine). Prep rides *inside* its meal's
  node as composition, not as a link, so it moves with the meal for free.
