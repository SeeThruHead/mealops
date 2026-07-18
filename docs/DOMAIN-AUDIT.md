# Domain-model audit — 2026-07-18

Lens: Wlaschin's *Domain Modeling Made Functional*. Guiding rule: **make
illegal states unrepresentable**. Choices over booleans, wrapper types over
primitives, user data over hardcoded literals. Each finding has a ticket.

## P1 — the domain is wrong

### 1. Vendors are hardcoded literals  → mea-y2zp, UI mea-45uc
`Vendor = Literals(["voila", "butcher", "fishmonger", "other"])` bakes ONE
household's shopping arrangement into the type system. Anyone else has a
different delivery service, or none. A vendor is USER DATA, not vocabulary.

Model (the "way to get food" union — mirrors the talk's contact-method):
```
AcquisitionMethod =
  | Delivery  { leadTimeDays }        // order ahead, it arrives
  | WalkUp    { }                     // butcher/fishmonger/store — go get it
  | SelfSourced { note? }             // garden, freezer stash, whatever
Vendor = { id: VendorId, name: NonEmptyString, method: AcquisitionMethod }
```
Consequences: `Household.vendorLeadDays: Record<Vendor, LeadTimeDays>` dies
(lead time lives on the vendor's Delivery arm — a WalkUp with a lead time is
now unrepresentable). `Ingredient.preferredVendor` → `optionalKey(VendorId)`.
`VendorOrder.vendor` → `VendorId`. VendorRepo + rpc CRUD; seeds create
"Voilà"/"Butcher"/"Fishmonger" as ROWS, not types. UI: kill `tokens.vendor`,
`vendorLabels`, `vendorIcon` maps keyed by literal — icon from the method
kind, label from data; Settings gets vendor management.

### 2. Leftovers are faked with ghost ingredient ids  → mea-q8y1
KitchenService banks leftovers as StockItem with
`ingredientId: makeIngredientId(\`leftover-${recipe.id}\`)` — a fabricated id
that matches no catalog row — and leftover-ness is "cookedOn is present".
Two illegal states representable: stock pointing at a nonexistent ingredient,
and any ingredient stock accidentally carrying cookedOn. Model it as a union:
```
StockHolding =
  | IngredientStock { id, ingredientId, location, quantity, eatMeDown, note? }
  | Leftover        { id, recipeId, portions: PortionCount, cookedOn, location }
```
Pantry/kitchen/forecast/persistence/UI pattern-match instead of sniffing
`cookedOn !== undefined`.

## P2 — booleans that should be choices

### 3. `PlannedMeal.cooked: Boolean` throws away the cook date  → mea-flh9
`cookMeal(planId, mealId, cookedOn)` HAS the date and then stores `cooked:
true`. The verified-email case verbatim:
`CookState = Planned | Cooked { on: DateISO }`. Same treatment for
`PrepTask.done` (`Open | Done`) — done-ness with no when.

### 4. `VendorOrder.status` + independent optional `eta`  → mea-flh9
`{ status: "proposed"|"placed"|"arrived", eta?: DateISO }` lets a proposed
order carry an ETA and an arrived order lack an arrival date. Union:
`OrderState = Proposed | Placed { eta? } | Arrived { on: DateISO }`
(orderBy stays common).

### 5. `JournalNote.at` is a free string  → mea-7ev7
`"2026-07-15 08:00"` by convention only — any non-empty string decodes.
Brand it (`DateTimeMinute` with format check). Also: `swapMeal(change:
{recipeId?, cookKind?})` accepts the empty change `{}` — require at least one
(union of Recipe/CookKind/Both, or a check).

## Fine as-is (checked, deliberately kept)
- `Quantity` tagged union — the model the rest should look like
- Branded ids/units, `WeekStart` Sunday-check, `Email`, `DateISO` real-date
- `StockItem.eatMeDown: Boolean` — a genuine toggle, no lost data
- `PlanStatus`, `MealSlot`, `CookKind`, `IngredientCategory` literals — real
  closed vocabulary of THIS domain, not per-user data (categories are
  arguably user data one day; not now)
- `PaletteKey` literals mirror a code registry — code-defined by nature
