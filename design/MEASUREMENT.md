# Measurement & calibration (stakeholder spec, 2026-07-19)

Shane's words, distilled:

- Pantry quantities are whatever form reality takes: 4 chicken legs (pieces),
  2 kg of chicken breast (mass), soy sauce by the bottle (mass via weighing).
  Switching form is a calibration act (weigh the legs → now it's mass), never
  a schema fight.
- Recipes arrive in mixed units: "1 kg chicken breast" or "4 thighs" or
  "2 tbsp soy". Kitchen volume units (tsp, tbsp, cup…) are closed domain
  vocabulary that canonicalize to millilitres; never freeform strings.
- Conversions are EARNED, not assumed: a measured density (weigh a tablespoon
  of soy sauce) unlocks Mass↔Volume for that ingredient; a measured per-piece
  mass unlocks Pieces↔Mass. No profile → behave like today (mismatch reported,
  never coerced).
- Weigh-the-bottle: per-container tare weight. Gross 2500 g − tare 500 g =
  2000 g net; density then answers "how many tablespoons left".
- Calibrations are told conversationally ("a tbsp weighed 18 g") or set in a
  pantry configuration menu; stored per ingredient, seamless everywhere else.
- Nutrition facts are per ingredient/brand: { basis quantity, kcal, protein,
  carbs?, fat? } (the Fairlife label: per 250 ml, 14 g protein, 4.5 g fat,
  6 g carbs). External food DBs are a fill-in source for the agent, not a
  domain dependency.

## Model

```ts
// primitives
GramsPerMillilitre  // branded positive number

// entities — Ingredient gains:
measurement: optionalKey({
  density: optionalKey(GramsPerMillilitre),
  pieceMassGrams: optionalKey(Grams),
  tareGrams: optionalKey(Grams)
})
nutrition: optionalKey({
  basis: Quantity,
  kcal: Kcal,
  proteinG: ProteinGrams,
  carbsG: optionalKey(Grams),
  fatG: optionalKey(Grams)
})
```

- `rules.ts`: `convertQuantity(q, target, profile)` → Quantity | null (null =
  conversion not earned). Consumption/forecast/orders try conversion before
  reporting a mismatch.
- Kitchen units: `tsp = 5 ml`, `tbsp = 15 ml`, `cup = 250 ml` (metric kitchen)
  as entry constructors + display formatting; storage stays canonical g/ml.
- CLI intents: `ingredient calibrate <id> --density "1 tbsp = 18 g"` /
  `--piece-mass 250g` / `--tare 500g`; `pantry weigh <stockId> --gross 2500g`.
- UI: pantry configuration drawer per ingredient (calibrations + nutrition),
  storybook-first.

## Tickets

- domain core: profile + nutrition + conversions (this commit)
- CLI calibrate/weigh intents (this commit)
- services: consumption/forecast/orders use conversions
- UI: pantry config drawer + kitchen-unit display (storybook-first)
- agent: nutrition fill-in flow from brand names
