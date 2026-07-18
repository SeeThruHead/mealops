# MealOps Design Direction

Grounded in a screenshot survey (see `design/research/*.png`, captured 2026-07-17) of:
Crouton, Fond, Mealime, Paprika, Pestle, NYT Cooking, Mob, Samsung Food, Eat This Much.

## What the five-star tier actually does

**Crouton** — the cleanest product UI surveyed. Soft white cards on near-white ground, one
accent color doing all interactive work, food photography as the recipe card's identity,
**ingredient quantities rendered in accent color inline with plain-text ingredient names**
("1 lb boneless chicken pieces" with "1 lb" in blue). Rounded-large radii, pill buttons.

**Fond** — closest to MealOps's soul. Landing surface is a TODAY hero: "Tuesday evening ·
2 recipes ready · 1 prep tonight" over a photographed dish, with a "This week" stack below
and an AI sous-chef ("August") interjecting contextual guidance in a floating note card.
Warm cream/eggshell ground (#FAF3EC-ish), one warm red accent, friendly rounded sans.
Validates: dashboard-hero-today, agent-as-character, prep-count summarization.

**NYT Cooking** — the sophistication benchmark. Serif display faces for recipe titles over
photography, generous whitespace, thin hairline dividers, tiny uppercase kicker labels
("RECIPE OF THE DAY"), editorial right rail. This is where "posh" lives: typography does
the class work, not chrome.

**Mob** — bold grotesk headlines, cream + electric-lime accents, chip-based filter rows
("Dinner, sorted / High-protein dinners"), dense photo grid. Evidence for pantry/recipes
filter chips and confident type.

**Mealime / Samsung Food / Eat This Much** — competent but generic; useful mainly as the
floor we must clear.

## The MealOps direction

**Personality**: NYT Cooking's typography discipline × Fond's warm dashboard soul ×
Crouton's card cleanliness. Sophisticated home kitchen, not SaaS console.

### Foundations
- **Light-first.** Warm off-white ground (cream `#FAF6F0` family), pure-white cards with
  hairline warm-gray borders + very soft shadows. Dark mode kept but secondary; toggle in header.
- **Typography**: serif display for page titles, day headers, and recipe names
  (e.g. *Fraunces* or *Source Serif 4*); clean humanist sans for everything else
  (*Inter* stays acceptable; *General Sans/Instrument Sans* nicer). Tiny uppercase
  letter-spaced kicker labels for section headers ("TONIGHT", "PANTRY STATUS", "ORDER BY 5PM").
- **Color**: one warm accent — burnt sienna/terracotta family (`#C4532D`-ish) for primary
  actions and quantity highlights; sage green for "in stock/done"; amber for "low/due";
  muted red only for "out/overdue". Kill the rainbow badge palette — semantic colors only,
  desaturated.
- **Icons**: @tabler/icons-react line icons everywhere emojis currently sit. Emojis survive
  only inside journal text.
- **Quantities**: Crouton's trick — amounts in accent color inline ("**450 g** chuck roast").

### Surfaces
- **Dashboard (landing)**: Fond's hero-today pattern at desktop scale — the Mission-Control
  3-column layout (concepts ticket) with a serif "Friday, July 17" masthead, TONIGHT hero
  card (photo/gradient placeholder), pantry status rail with severity tiers, upcoming stack.
- **Recipe detail**: NYT pattern — full-bleed hero area (gradient placeholder until images
  exist), serif title, kicker metadata row (time · servings · kcal/serving), two-column
  ingredients/steps on wide screens, accent-colored quantities.
- **Recipe cards**: photo-top cards (placeholder gradients seeded per-recipe), serif name,
  small metadata row — a recipe site grid, not admin cards.
- **Filters**: Mob-style chip rows on Pantry (category, location, eat-me-down) and Recipes
  (tags), with typeahead search inputs.
- **Orders**: hero card for the next actionable order, stacked/carousel upcoming, arrived →
  collapsed history.

### Anti-goals
No dashboards-as-charts decoration, no glassmorphism, no emoji iconography, no six badge
colors per card, no dark-utilitarian default.
