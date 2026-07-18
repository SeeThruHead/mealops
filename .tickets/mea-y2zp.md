---
id: mea-y2zp
status: in_progress
deps: []
links: []
created: 2026-07-18T06:52:12Z
type: task
priority: 1
assignee: Shane Keulen
---
# domain: Vendor aggregate + AcquisitionMethod union (kill hardcoded vendors)

DOMAIN-AUDIT.md #1. Vendor literals bake one household's shopping into the type system. New domain: VendorId brand; AcquisitionMethod = Schema.Union(TaggedStruct Delivery{leadTimeDays} | WalkUp{} | SelfSourced{note?}); Vendor entity {id, name, method}. Household.vendorLeadDays REMOVED (lead time lives on Delivery arm only — WalkUp with lead time unrepresentable). Ingredient.preferredVendor -> optionalKey(VendorId). VendorOrder.vendor -> VendorId. VendorRepo (all/get/upsert/remove) in-memory + sqlite (0009_vendors) + contract tests; rpc vendorsAll/vendorSave/vendorRemove; procurement derives orderBy from vendor method (Delivery lead; WalkUp/SelfSourced = same-day); seed creates Voila/Butcher/Fishmonger as rows. Migration note: existing plans store vendor literal strings — write a data migration mapping literals to seeded vendor ids.

## Acceptance Criteria

no Vendor literal union in domain; contract+rpc tests green; e2e green with seeded vendor rows

