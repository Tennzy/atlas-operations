# ATLAS Operations · Design Brief

> ERP + WMS + BI integrated platform for SMBs in industrial logistics.
> Single-binary desktop app (Electron + SQLite) — fully offline.
> Spanish/Spain market. Target users: warehouse managers, dispatchers,
> finance, sales, purchasing.

I want you to **redesign the user interface** to feel like a modern,
2026-era SaaS application — closer in polish to Linear, Notion, Stripe
Dashboard, Vercel, Holded, or Odoo Enterprise — without losing any of
the existing functionality or breaking the multi-role permission system.

---

## What this app is

A combined **ERP + WMS** with these modules already implemented:

- **Sales**: customers, sales orders → trigger picking
- **Purchases**: suppliers, purchase orders → trigger inbound trucks
- **Reception**: trucks, location assignment, stock-in
- **Picking**: order queue, A* + 2-opt route optimization on a real
  warehouse grid (15 aisles × 17 640 locations)
- **Inventory**: stock by location, articles master
- **Production**: manufacturing orders + bill-of-materials (BOM)
- **Slotting**: ABC analysis + reslotting recommendations
- **Reports**: charts, top SKUs, operator efficiency
- **Imports**: Excel mapper for Spyro/Ulises (Spanish ERP/WMS)
- **Users**: 7 roles with scoped permissions

There are **5 dashboards** (one per discipline + a global one) that
filter by role and show different KPIs.

---

## Current design (what's in `app/`)

| Aspect | Current state |
|---|---|
| Stack | Vanilla HTML + CSS + ES2020 (NO React/Vue) — must stay vanilla because it ships in Electron |
| Theme | Dark first, light mode supported |
| Color | Orange accent (#ff6b47 / #c1290e) on dark base (#0b0d10) |
| Typography | Inter + JetBrains Mono |
| Layout | Topbar + collapsible sidebar + main content |
| Density | Medium-high · still feels cluttered |

---

## Pain points · what to improve

The current design is **functional but visually dense**. Specifically:

### 1. Visual noise on dashboards

Multiple panels stacked with similar-looking cards. No clear hierarchy
of "what's the headline number" vs "secondary info". KPI cards all
look alike, no story being told.

### 2. Sidebar feels heavy

Even though it's collapsible, when expanded it's a wall of text. Group
titles use the same UPPERCASE MONO style as everywhere else. The active
state (orange tint background) is visually loud.

### 3. Forms and modals look "Windows 95"

Modals are functional but utilitarian. Inputs have hard borders, labels
in monospace uppercase, fields cramped together. Compare to Stripe
Dashboard or Linear forms.

### 4. Tables are dense and monotone

Lots of data in tables, all rows look identical. No room to breathe.
Type sizes are small. No clear "primary column".

### 5. Empty states are bland

Just an emoji + a sentence. Compare to Linear's empty states or
GitHub's — they invite action.

### 6. Color palette is over-used

Orange appears in too many places (icons, borders, badges, backgrounds,
accents). It loses meaning. Should be reserved for primary CTAs and
active states only.

### 7. Typography hierarchy is flat

H1, panel titles, section labels — all feel similar in weight. There's
no clear visual hierarchy that guides the eye.

### 8. Cards use `border + slight shadow`

Modern apps tend toward `subtle shadow only`, or `subtle background tint
+ no border`. Borders feel dated.

---

## Design goals

1. **Less but bigger** — fewer KPIs per view, but each one breathes
2. **Confident hierarchy** — H1 huge, sections clearly labeled, content distinct
3. **Modern card system** — subtle shadows, no harsh borders, optional accent stripe
4. **Restrained color** — orange ONLY for primary CTAs, active states, critical badges
5. **Refined typography** — H1 bold + tight letter-spacing, body relaxed, mono only for data
6. **Spacious tables** — bigger row height, primary column emphasized
7. **Delightful empty states** — illustration + headline + CTA
8. **Polished forms** — pill inputs or floating labels, generous padding, error states
9. **Subtle motion** — hover lifts, fade-ins, no flashy stuff
10. **Keep dark + light** — both must look excellent

---

## Constraints

| Constraint | Why |
|---|---|
| **Vanilla HTML/CSS/JS only** | Ships in Electron without bundler |
| **No external CSS frameworks** | (no Tailwind, no Bootstrap) — direct CSS in `style.css` |
| **No image dependencies** | Icons inline SVG, illustrations inline SVG too |
| **Must stay accessible** | Keyboard nav, sufficient contrast, focus rings |
| **Performance** | Big tables (17 640 rows) must remain fast — no heavy CSS effects |
| **Both themes** | Light + dark must coexist (`[data-theme="light"]` selector) |
| **Existing JS structure** | All `PP.views.*.render()` calls and DOM IDs must keep working |

---

## What I'd love you to deliver

In order of priority:

### Tier 1 — High impact

1. **A new `style.css`** that addresses the points above
2. **Refined token system** (`:root` and `[data-theme="light"]`) with
   the new palette and typography
3. **Refactored components**: cards, panels, KPI cards, tables, forms,
   modals, empty states, sidebar items
4. **Concrete examples** of the dashboard, the orders queue, and the
   warehouse view — these are the most visited

### Tier 2 — Medium impact

5. **Custom SVG illustrations** for empty states (1 per main view, or
   a generic family)
6. **A tighter sidebar design**: collapsed mode, expanded mode, group
   headers, active state, badges
7. **Topbar refinement**: search affordance, user pill, logout placement
8. **Better SVG icons** (current ones are stroke-only, may need
   2-tone or filled variants)

### Tier 3 — Nice to have

9. A **micro-interaction library**: hover lift on cards, subtle press
   on buttons, focus rings, etc.
10. **Variation per role**: maybe each role has a subtle accent tint
    in the sidebar (e.g. blue for Director, green for Sales)

---

## What I will NOT change

- The information architecture (modules, roles, scopes)
- The data model (entities and their fields)
- The Electron stack
- SQLite + IPC persistence

So your changes should be **purely presentational** — CSS + minor HTML
restructure inside views. The `js/views/*.js` business logic should
keep working. You can replace innerHTML templates within views if
needed for cleaner markup, just keep the same DOM IDs/classes that
the JS expects (or update the JS accordingly with minimal changes).

---

## How to evaluate the redesign

After your changes, the app should feel:

- ✅ **More premium** (looks like a paid B2B SaaS, not a side project)
- ✅ **Less crowded** (more white space, clearer focus per view)
- ✅ **More confident** (typography hierarchy guides the eye)
- ✅ **Less monotone** (color used with intention)
- ✅ **Equally functional** (no feature regression)
- ✅ **Both themes solid** (dark and light both look excellent)

---

## Inspiration / references

- **Linear**: extreme typographic clarity, restrained color, thoughtful keyboard UX
- **Stripe Dashboard**: data-dense done right, beautiful tables, clean color
- **Notion**: hierarchy, spacing, calm UI
- **Vercel**: dark UI gold standard, subtle borders, perfect monospace for data
- **Holded** (Spanish ERP): clean cards, good empty states
- **Odoo Enterprise**: master-detail views, smart filters, quick actions
- **SAP Fiori**: tile-based home for role dashboards

Don't copy any one of them — synthesize.

---

## Files in this pack

```
design-pack/
├── DESIGN-BRIEF.md         ← this file
├── README.md               ← how to run + screenshot
├── STYLE-GUIDE.md          ← current CSS tokens + components
├── app/                    ← runnable preview (open index.html in browser)
│   ├── index.html
│   ├── favicon.svg         ← current logo
│   ├── css/style.css       ← what to redesign
│   ├── js/                 ← view modules (don't break these)
│   ├── vendor/             ← PapaParse, SheetJS, jsPDF
│   └── js/demo-seed.js     ← auto-fills realistic demo data on first load
├── screenshots/            ← (empty — fill with captures of current state)
└── inspiration/            ← (optional — drop reference screenshots here)
```

To see the current state running: open `app/index.html` in any
browser. Login with **admin / admin** (auto-seeded). Navigate through
the modules and screenshot what you'd like me to redesign.

---

Thanks!
