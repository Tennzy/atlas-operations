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

---

# ATLAS Operations · Style Guide (current)

This documents the **current** design tokens and components.
Use this as the starting point for the redesign.

---

## Color tokens (dark theme · default)

| Token | Hex | Used for |
|---|---|---|
| `--bg`        | `#0b0d10` | App background |
| `--bg2`       | `#11141a` | Sidebar, topbar background |
| `--bg3`       | `#161a21` | Card hover, input background |
| `--bg4`       | `#1c2129` | Stronger hover |
| `--panel`     | `#11141a` | Panel/card surface |
| `--border`    | `rgba(255,255,255,0.06)` | Subtle borders |
| `--border-2`  | `rgba(255,255,255,0.10)` | Stronger borders |
| `--text`      | `#e8e6e1` | Primary text |
| `--text-mid`  | `#b8b4ad` | Secondary text |
| `--text-mut`  | `#7a7570` | Tertiary / labels |
| `--text-dim`  | `#4f4b46` | Disabled / placeholders |
| `--accent`    | `#ff6b47` | Brand accent (orange) |
| `--accent-2`  | `#e63c1e` | Hover/pressed accent |
| `--accent-soft` | `rgba(255,107,71,0.12)` | Subtle accent backgrounds |
| `--ok`        | `#4ade80` | Success |
| `--warn`      | `#fbbf24` | Warning |
| `--err`       | `#f87171` | Error |
| `--info`      | `#60a5fa` | Info |

## Color tokens (light theme · `[data-theme="light"]`)

| Token | Hex |
|---|---|
| `--bg`     | `#f4f1ea` |
| `--bg2`    | `#ebe7dc` |
| `--panel`  | `#ffffff` |
| `--text`   | `#1f1a14` |
| `--accent` | `#c2410c` |

## Typography

```css
--font-sans: 'Inter','Segoe UI', system fallback;
--font-mono: 'JetBrains Mono','Fira Code','Consolas';
```

### Hierarchy (current — flat, needs improvement)

| Element | Size | Weight |
|---|---|---|
| H1 (view header) | 1.7rem | 600 |
| Panel title | 0.92rem | 600 |
| Section label | 0.72rem | 500 (mono uppercase) |
| Body | 0.85rem | 400 |
| Input | 0.82rem | 400 |
| Small / mono | 0.65–0.75rem | 500 mono |

### Numbers (KPI values)

- `2.1rem` weight 700, letter-spacing `-.03em`

---

## Spacing & sizing

| Token | Value |
|---|---|
| `--radius-sm` | 6px |
| `--radius`    | 10px |
| `--radius-lg` | 16px |
| `--sidebar-w` | 232px (collapsed: 56px) |
| `--topbar-h`  | 54px |
| `--shadow-card` | `0 1px 0 rgba(255,255,255,0.05) inset, 0 1px 2px rgba(0,0,0,0.2)` |
| Main padding | 2rem 2.4rem 3rem |
| Panel padding | 1.4rem 1.6rem |
| Card padding | 1.3rem 1.5rem |

---

## Component inventory (current)

### Buttons (`.btn`)

```css
.btn          /* default · grey background, light text */
.btn.primary  /* orange · for primary CTAs */
.btn.ghost    /* transparent · for secondary actions */
.btn.danger   /* red · for destructive actions */
.btn.full     /* 100% width */
```

Heights: 34px (default), 30px (`.compact`), 26px (in `.q-actions`)

### Cards / panels

```css
.panel        /* generic content card, padding 1.4 1.6 */
.kpi-card     /* dashboard KPI · padding 1.3 1.5 */
.kpi-card.accent  /* highlighted KPI (orange tint gradient) */
```

### Tables (`.tbl`)

- Sticky header
- Padding 0.55rem 0.7rem (a bit cramped)
- Striped on hover
- Columns: `.num` right-aligned mono, `.sku` mono accent

### Forms

```css
.field           /* container with label + input */
.field label     /* uppercase mono small */
input/select     /* 34px tall, dark background, thin border */
.row             /* horizontal flex of fields */
.row-3           /* 3-column grid */
.checkbox        /* custom-styled checkbox */
```

### Badges

```css
.badge.pending     /* warning yellow */
.badge.optimized   /* info blue */
.badge.running     /* accent orange */
.badge.completed   /* success green */
.badge.error       /* error red */
```

### Chips (filter tabs)

```css
.chip-group       /* container */
.chip             /* pill, with optional count badge */
.chip.active      /* tinted accent background */
```

### Sidebar

```css
.sidebar              /* full mode 232px */
.sidebar.collapsed    /* icon only 56px */
.nav-group-title      /* uppercase mono group header */
.nav-item             /* nav link with icon + text */
.nav-item.active      /* tinted background, accent text, left bar */
.nav-parent           /* collapsible group (only used by Dashboard) */
.nav-children         /* expanded sub-items */
```

### Modals

```css
.modal-host           /* full-screen overlay */
.modal                /* centered card, 560px max */
.modal-head           /* title + close X */
.modal-body           /* form content */
.modal-foot           /* cancel + save buttons */
```

### Empty states

```css
.empty-state          /* centered text, large emoji glyph */
.empty-state .glyph   /* 2.4rem emoji */
```

Currently very basic — just emoji + message.

---

## What works well (keep)

- **Dark theme** has a nice warm base that feels different from the
  typical blue-grey SaaS dark.
- **Mono font for SKUs and codes** — gives a technical, ERP feel.
- **Accent stripe on cards** for emphasis is OK but used too freely.
- **Sidebar collapsible** with tooltips when collapsed — keep this
  pattern, refine the visual.
- **Light mode** uses warm cream tones — distinctive.

## What needs to go / change

- **Uppercase mono everywhere** for labels — too retro, makes it feel
  technical/austere instead of premium. Most labels should be regular
  sans-serif.
- **Hard borders** on cards/panels — replace with subtle shadow + soft
  background tint.
- **Saturated orange backgrounds** on active states — too loud, use
  more subtle indicators (left bar, dot, weight change).
- **All-similar-looking cards** — introduce visual variety: hero card,
  data card, action card.
- **Cramped row heights** in tables — at minimum 44px, ideally 52px.
- **Bland empty states** — add personality.

---

## Theme switching

Toggle button in topbar (`#theme-toggle`) flips
`document.documentElement.dataset.theme` between `'light'` and unset.
The CSS uses `:root` for dark and `[data-theme="light"]` for light.
**All colors must be expressed as CSS custom properties** so the
theme switch is automatic.

---

## Current style.css (TO BE REDESIGNED)

```css
/* ============================================================
   PickingPro Enterprise · Design System
   Colour: dark corporate + warm orange accent
   Typography: Inter system fallback + JetBrains Mono fallback
   ============================================================ */

*,*::before,*::after { margin:0; padding:0; box-sizing:border-box; }

:root {
  --bg:        #0b0d10;
  --bg2:       #11141a;
  --bg3:       #161a21;
  --bg4:       #1c2129;
  --panel:     #11141a;
  --panel-2:   #161a21;
  --border:    rgba(255,255,255,0.06);
  --border-2:  rgba(255,255,255,0.10);
  --border-3:  rgba(255,255,255,0.16);

  --text:      #e8e6e1;
  --text-mid:  #b8b4ad;
  --text-mut:  #7a7570;
  --text-dim:  #4f4b46;

  --accent:    #ff6b47;
  --accent-2:  #e63c1e;
  --accent-soft: rgba(255,107,71,0.12);
  --accent-line: rgba(255,107,71,0.30);

  --ok:        #4ade80;
  --warn:      #fbbf24;
  --err:       #f87171;
  --info:      #60a5fa;

  --rack:      #2a2520;
  --rack-stroke: #3a3530;
  --aisle:     rgba(255,255,255,0.025);
  --start:     #ff6b47;
  --pending:   #ffd089;
  --picked:    #4ade80;

  --shadow-1:  0 1px 0 rgba(255,255,255,0.04) inset, 0 1px 3px rgba(0,0,0,0.25);
  --shadow-2:  0 12px 32px rgba(0,0,0,0.5);
  --shadow-card: 0 1px 0 rgba(255,255,255,0.05) inset, 0 1px 2px rgba(0,0,0,0.2);

  --radius-sm: 6px;
  --radius:    10px;
  --radius-lg: 16px;

  --sidebar-w:           232px;
  --sidebar-w-collapsed:  56px;
  --topbar-h:             54px;

  --font-sans: 'Inter','Segoe UI',-apple-system,BlinkMacSystemFont,Helvetica,Arial,sans-serif;
  --font-mono: 'JetBrains Mono','Fira Code','Consolas',monospace;

  color-scheme: dark;
}

[data-theme="light"] {
  --bg:        #f4f1ea;
  --bg2:       #ebe7dc;
  --bg3:       #ddd7c8;
  --bg4:       #c8c2b3;
  --panel:     #ffffff;
  --panel-2:   #f7f3ea;
  --border:    rgba(20,15,10,0.10);
  --border-2:  rgba(20,15,10,0.18);
  --border-3:  rgba(20,15,10,0.30);

  --text:      #1f1a14;
  --text-mid:  #44403a;
  --text-mut:  #6b6555;
  --text-dim:  #9c9690;

  --accent:    #c2410c;
  --accent-2:  #9a3412;
  --accent-soft: rgba(194,65,12,0.10);
  --accent-line: rgba(194,65,12,0.30);

  --rack:      #c8b896;
  --rack-stroke: #a89878;
  --aisle:     rgba(0,0,0,0.025);
  --start:     #c2410c;
  --pending:   #f97316;
  --picked:    #15803d;

  color-scheme: light;
}

html, body { background: var(--bg); color: var(--text); height: 100%; }
body {
  font-family: var(--font-sans);
  font-weight: 400;
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  overflow: hidden;
}

a { color: inherit; text-decoration: none; }
button { font: inherit; color: inherit; cursor: pointer; }
.hidden { display: none !important; }
.muted  { color: var(--text-mut); }

/* ==================== SPLASH ==================== */
.splash {
  position: fixed; inset: 0; z-index: 9999;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(circle at 30% 30%, #1a1f28 0%, #0b0d10 60%);
  flex-direction: column;
  transition: opacity .35s;
  /* Nunca bloquea pointer events: el login puede recibir clicks debajo
     incluso durante la animación de entrada. */
  pointer-events: none;
}
.splash * { pointer-events: none; }
.splash.fade { opacity: 0; }
.splash-card {
  background: var(--bg2); border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 2.4rem 3rem; min-width: 380px;
  text-align: center; box-shadow: var(--shadow-2);
  position: relative;
}
.splash-card::before {
  content:''; position:absolute; left:-1px; top:-1px; right:-1px;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}
.splash-logo svg { display: block; margin: 0 auto 1.2rem; filter: drop-shadow(0 4px 12px rgba(255,107,71,0.4)); }
.splash-title {
  font-family: var(--font-sans); font-weight: 800;
  font-size: 1.6rem; letter-spacing: -0.02em;
  color: var(--text);
}
.splash-title span { color: var(--accent); font-weight: 500; }
.splash-tag {
  margin-top: .35rem;
  font-family: var(--font-mono); font-size: .68rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
}
.splash-bar {
  margin-top: 1.6rem; height: 3px;
  background: var(--bg3); border-radius: 3px; overflow: hidden;
}
.splash-bar-fill {
  height: 100%; width: 0%;
  background: linear-gradient(90deg, var(--accent-2), var(--accent));
  transition: width .25s;
}
.splash-status {
  margin-top: .6rem; font-family: var(--font-mono);
  font-size: .65rem; color: var(--text-mut);
  letter-spacing: .08em; text-transform: uppercase;
}
.splash-foot {
  position: absolute; bottom: 1.2rem;
  font-family: var(--font-mono); font-size: .6rem;
  color: var(--text-dim); letter-spacing: .14em; text-transform: uppercase;
}

/* ==================== SHELL ==================== */
.shell { height: 100vh; display: flex; flex-direction: column; }

/* ==================== TOPBAR ==================== */
.topbar {
  height: var(--topbar-h);
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 1.2rem;
  background: var(--bg2); border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.topbar-left { display: flex; align-items: center; gap: 1.5rem; min-width: 0; }
.topbar-right { display: flex; align-items: center; gap: .6rem; }
.brand { display: flex; align-items: center; gap: .55rem; }
.brand svg { flex-shrink: 0; filter: drop-shadow(0 0 8px rgba(255,107,71,0.3)); }
.brand-name {
  font-weight: 700; font-size: 1rem; letter-spacing: -.01em;
  color: var(--text);
}
.brand-name em { font-style: normal; color: var(--accent); font-weight: 500; }
.brand-version {
  font-family: var(--font-mono); font-size: .58rem;
  color: var(--text-mut); padding: .15rem .35rem;
  border: 1px solid var(--border-2); border-radius: 3px;
  letter-spacing: .08em;
}
.breadcrumb {
  font-size: .8rem; color: var(--text-mut);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.iconbtn {
  display: inline-flex; align-items: center; gap: .4rem;
  height: 32px; padding: 0 .7rem;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: var(--radius-sm); color: var(--text-mid);
  font-size: .78rem; font-weight: 500;
  transition: all .15s;
}
.iconbtn:hover { background: var(--bg4); color: var(--text); border-color: var(--border-3); }
.iconbtn svg { flex-shrink: 0; }

#theme-toggle .icon-sun { display: none; }
[data-theme="light"] #theme-toggle .icon-sun { display: block; }
[data-theme="light"] #theme-toggle .icon-moon { display: none; }

.search-wrap {
  position: relative; display: flex; align-items: center;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: var(--radius-sm);
  width: 320px; height: 32px; padding-left: .65rem;
  transition: border-color .15s, background .15s;
}
.search-wrap:focus-within { border-color: var(--accent-line); background: var(--bg4); }
.search-wrap svg { color: var(--text-mut); flex-shrink: 0; }
#global-search {
  flex: 1; height: 100%;
  background: transparent; border: 0; outline: 0;
  color: var(--text); padding: 0 .55rem;
  font-size: .78rem;
}
#global-search::placeholder { color: var(--text-mut); }

.user-pill {
  display: flex; align-items: center; gap: .55rem;
  padding: .25rem .55rem .25rem .35rem;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: 24px;
}
.user-avatar {
  width: 26px; height: 26px; border-radius: 50%;
  background: linear-gradient(135deg, var(--accent-2), var(--accent));
  color: #fff; font-weight: 700; font-size: .65rem;
  display: flex; align-items: center; justify-content: center;
  letter-spacing: .04em;
}
.user-meta { display: flex; flex-direction: column; line-height: 1.1; }
.user-name { font-size: .72rem; font-weight: 600; color: var(--text); }
.user-role { font-size: .58rem; color: var(--text-mut); }

/* ==================== LAYOUT ==================== */
.layout { flex: 1; display: flex; min-height: 0; }

/* ==================== SIDEBAR ==================== */
.sidebar {
  width: var(--sidebar-w); flex-shrink: 0;
  background: var(--bg2); border-right: 1px solid var(--border);
  display: flex; flex-direction: column;
  padding: .9rem .6rem;
  transition: width .2s ease;
  position: relative;
}
.sidebar.collapsed { width: var(--sidebar-w-collapsed); padding: .9rem .35rem; }
.sidebar.collapsed .nav-item span:not(.nav-badge),
.sidebar.collapsed .nav-parent-btn span:not(.nav-chevron),
.sidebar.collapsed .nav-group-title,
.sidebar.collapsed .sb-stat,
.sidebar.collapsed .license,
.sidebar.collapsed .nav-children,
.sidebar.collapsed .nav-chevron { display: none; }
.sidebar.collapsed .nav-item,
.sidebar.collapsed .nav-parent-btn { justify-content: center; padding: .55rem 0; }
.sidebar.collapsed .nav-item.active::before { display: none; }
.sidebar.collapsed .nav-item.active { background: var(--accent); color: #fff; border-radius: var(--radius-sm); }
.sidebar.collapsed .nav-item.active svg { color: #fff; }

/* Tooltip cuando el sidebar está colapsado */
.sidebar.collapsed .nav-item,
.sidebar.collapsed .nav-parent-btn { position: relative; }
.sidebar.collapsed .nav-item:hover::after,
.sidebar.collapsed .nav-parent-btn:hover::after {
  content: attr(data-label); position: absolute;
  left: calc(100% + 8px); top: 50%; transform: translateY(-50%);
  background: var(--bg4); border: 1px solid var(--border-2);
  padding: 4px 10px; border-radius: 4px; white-space: nowrap;
  font-size: .72rem; color: var(--text); z-index: 100;
  box-shadow: var(--shadow-1);
}

.sidebar-toggle {
  position: absolute; top: 12px; right: -10px; z-index: 10;
  width: 20px; height: 20px; border-radius: 50%;
  background: var(--bg3); border: 1px solid var(--border-2);
  color: var(--text-mut);
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all .15s;
}
.sidebar-toggle:hover { background: var(--accent); color: #fff; border-color: var(--accent); }
.sidebar-toggle svg { transition: transform .2s ease; }
.sidebar.collapsed .sidebar-toggle svg { transform: rotate(180deg); }
.navlist {
  display: flex; flex-direction: column; gap: 2px;
  flex: 1; min-height: 0;
  overflow-y: auto; overflow-x: hidden;
  padding-right: 2px;
}
.navlist::-webkit-scrollbar { width: 6px; }
.navlist::-webkit-scrollbar-thumb { background: var(--border-2); border-radius: 3px; border: 0; }
.navlist::-webkit-scrollbar-thumb:hover { background: var(--border-3); }
.nav-item {
  display: flex; align-items: center; gap: .65rem;
  padding: .55rem .7rem;
  border-radius: var(--radius-sm);
  font-size: .82rem; font-weight: 500;
  color: var(--text-mid);
  position: relative;
  transition: background .15s, color .15s;
}
.nav-item:hover { background: var(--bg3); color: var(--text); }
.nav-item.active { background: var(--accent-soft); color: var(--accent); }
.nav-item.active::before {
  content: ''; position: absolute; left: -8px; top: 8px; bottom: 8px; width: 3px;
  background: var(--accent); border-radius: 2px;
}
.nav-item svg { flex-shrink: 0; }
.nav-badge {
  margin-left: auto;
  background: var(--bg4); color: var(--text-mid);
  font-family: var(--font-mono); font-size: .58rem;
  padding: 1px 6px; border-radius: 10px;
  min-width: 20px; text-align: center;
}
.nav-item.active .nav-badge { background: var(--accent); color: #fff; }

.sidebar-foot {
  border-top: 1px solid var(--border);
  margin-top: .6rem; padding-top: .8rem;
  display: flex; flex-direction: column; gap: .4rem;
}
.sb-stat { display: flex; align-items: baseline; justify-content: space-between; padding: 0 .7rem; }
.sb-stat-label {
  font-family: var(--font-mono); font-size: .55rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
}
.sb-stat-value { font-family: var(--font-mono); font-size: .72rem; font-weight: 600; color: var(--text); }
.license {
  margin-top: .4rem; padding: .55rem .7rem;
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: .65rem; color: var(--text-mid);
  display: flex; align-items: center; gap: .4rem;
}
.license b { color: var(--text); font-weight: 600; }
.dot-ok { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 6px var(--ok); flex-shrink: 0; }

/* ==================== MAIN ==================== */
.main {
  flex: 1; overflow-y: auto;
  padding: 2rem 2.4rem 3rem;
  background: var(--bg);
}
.view { display: none; animation: fadeIn .2s ease; }
.view.active { display: block; }
@keyframes fadeIn { from { opacity: 0; transform: translateY(2px); } to { opacity: 1; transform: none; } }

.view-header {
  display: flex; align-items: flex-end; justify-content: space-between;
  flex-wrap: wrap; gap: 1rem;
  margin-bottom: 1.6rem;
}
.view-header h1 {
  font-size: 1.7rem; font-weight: 600; letter-spacing: -.025em; color: var(--text);
}
.view-sub { margin-top: .25rem; font-size: .85rem; color: var(--text-mut); }
.view-actions { display: flex; gap: .55rem; flex-wrap: wrap; }

/* ==================== BUTTONS ==================== */
.btn {
  display: inline-flex; align-items: center; justify-content: center;
  gap: .45rem;
  height: 34px; padding: 0 .9rem;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: var(--radius-sm);
  color: var(--text); font-size: .78rem; font-weight: 500;
  transition: all .15s; white-space: nowrap;
}
.btn:hover { background: var(--bg4); border-color: var(--border-3); }
.btn:disabled { opacity: .45; cursor: not-allowed; }
.btn:disabled:hover { background: var(--bg3); border-color: var(--border-2); }
.btn.primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
.btn.primary:hover {
  background: var(--accent-2); border-color: var(--accent-2);
  box-shadow: 0 6px 16px -4px rgba(255,107,71,0.5);
  transform: translateY(-1px);
}
.btn.ghost { background: transparent; border-color: var(--border-2); color: var(--text-mid); }
.btn.ghost:hover { color: var(--text); border-color: var(--border-3); }
.btn.full { width: 100%; }
.btn.danger { color: var(--err); border-color: rgba(248,113,113,0.3); }
.btn.danger:hover { background: rgba(248,113,113,0.1); border-color: var(--err); color: var(--err); }
.btn-row { display: flex; gap: .5rem; }

/* ==================== INPUTS ==================== */
.field { display: flex; flex-direction: column; gap: .3rem; flex: 1; min-width: 0; }
.field label {
  font-family: var(--font-mono); font-size: .58rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
  font-weight: 500;
}
.input,
.field input[type="text"], .field input[type="number"],
.field select, .field textarea {
  height: 34px; width: 100%;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: var(--radius-sm); color: var(--text);
  padding: 0 .65rem; font-size: .82rem; font-family: inherit;
  outline: 0; transition: border-color .15s, background .15s;
}
.field textarea {
  height: auto; min-height: 80px; padding: .55rem .7rem; resize: vertical;
  font-family: var(--font-mono); font-size: .72rem;
}
.input.compact { height: 30px; font-size: .76rem; }
.field input:focus, .field select:focus, .field textarea:focus, .input:focus {
  border-color: var(--accent-line); background: var(--bg4);
}
.field input[type="range"] {
  height: 6px; padding: 0; background: var(--bg3);
  -webkit-appearance: none; appearance: none;
  border: 0; outline: none; border-radius: 3px;
}
.field input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none;
  width: 14px; height: 14px; border-radius: 50%;
  background: var(--accent); border: 2px solid var(--bg2);
  cursor: pointer;
}
.field input[type="range"]::-moz-range-thumb {
  width: 14px; height: 14px; border-radius: 50%;
  background: var(--accent); cursor: pointer; border: 0;
}
.row { display: flex; gap: .55rem; }
.row .field { flex: 1; }
.row-3 { display: grid; grid-template-columns: repeat(3,1fr); gap: .55rem; }
.checkbox { display: flex; align-items: center; gap: .55rem; font-size: .78rem; color: var(--text-mid); margin-top: .6rem; cursor: pointer; }
.checkbox input { accent-color: var(--accent); }
.help { margin-top: .5rem; font-size: .72rem; color: var(--text-mut); line-height: 1.5; }
.help.warn { color: var(--warn); }
.help code, code {
  background: var(--bg3); padding: .12rem .35rem;
  border-radius: 3px;
  font-family: var(--font-mono); font-size: .72rem; color: var(--accent);
  border: 1px solid var(--border);
}
hr { border: 0; border-top: 1px solid var(--border); margin: 1rem 0; }

/* ==================== PANEL ==================== */
.panel {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.4rem 1.6rem;
  margin-bottom: 1.4rem;
  box-shadow: var(--shadow-card);
}
.panel-head {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 1rem;
}
.panel-title { font-size: .92rem; font-weight: 600; color: var(--text); letter-spacing: -.005em; }
.panel-meta { font-family: var(--font-mono); font-size: .68rem; color: var(--text-mut); letter-spacing: .08em; }
.panel-link { font-size: .76rem; color: var(--accent); font-weight: 500; }
.panel-link:hover { text-decoration: underline; }

/* ==================== KPI CARDS ==================== */
.kpi-grid {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 1rem; margin-bottom: 1.6rem;
}
.kpi-card {
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 1.3rem 1.5rem;
  position: relative; overflow: hidden;
  box-shadow: var(--shadow-card);
  transition: transform .15s ease, border-color .15s;
}
.kpi-card:hover { border-color: var(--border-2); }
.kpi-card.accent {
  background: linear-gradient(135deg, var(--accent-soft) 0%, transparent 90%);
  border-color: var(--accent-line);
}
.kpi-card-label {
  font-family: var(--font-sans); font-size: .72rem;
  font-weight: 500; color: var(--text-mut);
  margin-bottom: .55rem;
  text-transform: none; letter-spacing: 0;
}
.kpi-card-value {
  font-size: 2.1rem; font-weight: 700; line-height: 1;
  color: var(--text); letter-spacing: -.03em;
}
.kpi-card.accent .kpi-card-value { color: var(--accent); }
.kpi-card-value .unit { font-size: .85rem; color: var(--text-mut); font-weight: 500; margin-left: .25rem; }
.kpi-card-trend { margin-top: .55rem; font-size: .7rem; color: var(--ok); }
.kpi-card-trend.muted { color: var(--text-mut); }

/* ==================== DASH GRID ==================== */
.dash-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 1rem; margin-bottom: 1rem; }
@media (max-width: 1100px) { .dash-grid { grid-template-columns: 1fr; } }

.chart-wrap { padding: .5rem 0; }
.bar-chart { display: grid; gap: .5rem; grid-template-columns: 1fr; }
.bar-chart .bar-row {
  display: grid; grid-template-columns: 80px 1fr 60px;
  gap: .6rem; align-items: center; font-size: .72rem;
}
.bar-chart .bar-label { color: var(--text-mut); font-family: var(--font-mono); font-size: .65rem; }
.bar-chart .bar-track { height: 18px; background: var(--bg3); border-radius: 3px; overflow: hidden; position: relative; }
.bar-chart .bar-fill { height: 100%; background: linear-gradient(90deg, var(--accent-2), var(--accent)); border-radius: 3px; transition: width .4s; }
.bar-chart .bar-fill.alt { background: linear-gradient(90deg, #1d4ed8, #60a5fa); }
.bar-chart .bar-fill.ok  { background: linear-gradient(90deg, #15803d, #4ade80); }
.bar-chart .bar-value { font-family: var(--font-mono); color: var(--text); text-align: right; font-weight: 600; }

.bar-chart.cols {
  grid-template-columns: repeat(auto-fit, minmax(40px, 1fr));
  align-items: end;
  height: 180px; gap: .35rem; padding: 0 .25rem;
}
.bar-chart.cols .col { display: flex; flex-direction: column; align-items: center; gap: .35rem; height: 100%; justify-content: flex-end; }
.bar-chart.cols .col-bar {
  width: 100%;
  background: linear-gradient(180deg, var(--accent), var(--accent-2));
  border-radius: 2px 2px 0 0;
  transition: height .4s; min-height: 2px; position: relative;
}
.bar-chart.cols .col-bar:hover::after {
  content: attr(data-val);
  position: absolute; bottom: 100%; left: 50%; transform: translate(-50%,-4px);
  background: var(--bg4); border: 1px solid var(--border-2);
  padding: 2px 6px; border-radius: 3px; white-space: nowrap;
  font-family: var(--font-mono); font-size: .65rem; color: var(--text);
}
.bar-chart.cols .col-label { font-family: var(--font-mono); font-size: .58rem; color: var(--text-mut); letter-spacing: .04em; }

/* ==================== DONUT ==================== */
.donut-row { display: flex; align-items: center; gap: 1rem; }
.donut { position: relative; width: 140px; height: 140px; flex-shrink: 0; }
.donut svg { width: 100%; height: 100%; transform: rotate(-90deg); }
.donut-center {
  position: absolute; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; text-align: center;
}
.donut-center > div:first-child { font-size: 1.6rem; font-weight: 700; line-height: 1; }
.donut-center > div:last-child  { font-family: var(--font-mono); font-size: .55rem; letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut); margin-top: .2rem; }
.donut-legend { list-style: none; flex: 1; display: flex; flex-direction: column; gap: .35rem; }
.donut-legend li { display: flex; align-items: center; gap: .5rem; font-size: .76rem; color: var(--text-mid); }
.donut-legend .dot { width: 10px; height: 10px; border-radius: 2px; flex-shrink: 0; }
.donut-legend .nm { flex: 1; }
.donut-legend .vl { font-family: var(--font-mono); color: var(--text); font-weight: 600; }

/* ==================== TABLES ==================== */
.tbl { width: 100%; border-collapse: collapse; font-size: .78rem; }
.tbl thead th {
  text-align: left; padding: .55rem .7rem;
  font-family: var(--font-mono); font-size: .58rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
  font-weight: 500;
  border-bottom: 1px solid var(--border-2);
  background: var(--bg2);
  position: sticky; top: 0;
}
.tbl tbody td { padding: .55rem .7rem; border-bottom: 1px solid var(--border); color: var(--text-mid); }
.tbl tbody tr:hover { background: var(--bg3); }
.tbl tbody tr:hover td { color: var(--text); }
.tbl .num { font-family: var(--font-mono); text-align: right; }
.tbl .sku { font-family: var(--font-mono); color: var(--text); font-weight: 500; }
.tbl-wrap { overflow-x: auto; max-height: 480px; }

/* ==================== CHIPS / BADGES ==================== */
.chip-group { display: flex; gap: .35rem; flex-wrap: wrap; }
.chip {
  display: inline-flex; align-items: center; gap: .4rem;
  height: 30px; padding: 0 .8rem;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: 16px; color: var(--text-mid);
  font-size: .72rem; font-weight: 500;
  transition: all .15s;
}
.chip:hover { color: var(--text); }
.chip.active { background: var(--accent-soft); border-color: var(--accent-line); color: var(--accent); }
.chip span { font-family: var(--font-mono); font-size: .62rem; opacity: .65; }

.badge {
  display: inline-flex; align-items: center; gap: .3rem;
  padding: .15rem .5rem; border-radius: 10px;
  font-family: var(--font-mono); font-size: .58rem;
  letter-spacing: .08em; text-transform: uppercase; font-weight: 600;
}
.badge.pending  { background: rgba(251,191,36,0.12);  color: var(--warn); border: 1px solid rgba(251,191,36,0.3); }
.badge.optimized{ background: rgba(96,165,250,0.12);  color: var(--info); border: 1px solid rgba(96,165,250,0.3); }
.badge.running  { background: rgba(255,107,71,0.12);  color: var(--accent); border: 1px solid var(--accent-line); }
.badge.completed{ background: rgba(74,222,128,0.12);  color: var(--ok);   border: 1px solid rgba(74,222,128,0.3); }
.badge.error    { background: rgba(248,113,113,0.12); color: var(--err);  border: 1px solid rgba(248,113,113,0.3); }

.filter-row { display: flex; gap: .5rem; align-items: center; margin-bottom: .9rem; flex-wrap: wrap; }
.filter-row .input { max-width: 280px; }

/* ==================== QUEUE ==================== */
.queue-panel { padding: 0; overflow: hidden; }
.queue-row {
  display: grid;
  grid-template-columns: 110px 1fr 90px 100px 100px 100px 130px 90px;
  gap: .8rem; align-items: center;
  padding: .7rem 1.1rem;
  border-bottom: 1px solid var(--border);
  transition: background .15s;
}
.queue-row:hover { background: var(--bg3); }
.queue-row.head {
  background: var(--bg2);
  font-family: var(--font-mono); font-size: .56rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
}
.queue-row.head:hover { background: var(--bg2); }
.q-id { font-family: var(--font-mono); font-weight: 600; color: var(--text); font-size: .76rem; }
.q-cli { color: var(--text); font-size: .82rem; font-weight: 500; }
.q-cli small { display: block; color: var(--text-mut); font-weight: 400; margin-top: 1px; }
.q-actions { display: flex; gap: .3rem; justify-content: flex-end; }
.q-actions .btn { height: 26px; padding: 0 .55rem; font-size: .68rem; }

.empty-state { text-align: center; padding: 3rem 1rem; color: var(--text-mut); }
.empty-state .glyph { font-size: 2.4rem; margin-bottom: .6rem; opacity: .5; }
.empty-state p { font-size: .85rem; }

/* ==================== WAREHOUSE GRID ==================== */
.wh-grid { display: grid; grid-template-columns: 1fr 320px; gap: 1rem; margin-bottom: 1rem; }
@media (max-width: 1100px) { .wh-grid { grid-template-columns: 1fr; } }

.canvas-panel { padding: .7rem .8rem; }
.canvas-header {
  display: flex; align-items: center; justify-content: space-between;
  font-family: var(--font-mono); font-size: .68rem;
  letter-spacing: .08em; color: var(--text-mut); text-transform: uppercase;
  padding-bottom: .5rem; border-bottom: 1px solid var(--border);
  margin-bottom: .6rem;
}
.canvas-header .accent { color: var(--accent); }
.canvas-scroll { overflow: auto; max-height: 64vh; background: var(--bg); border-radius: var(--radius-sm); }
canvas#warehouse { display: block; margin: 0 auto; }
.canvas-legend {
  display: flex; gap: 1rem; flex-wrap: wrap;
  margin-top: .6rem; padding-top: .55rem;
  border-top: 1px solid var(--border);
  font-family: var(--font-mono); font-size: .58rem;
  color: var(--text-mut); letter-spacing: .08em;
}
.legend-item { display: flex; align-items: center; gap: .35rem; }
.legend-swatch { width: 12px; height: 12px; border: 1px solid currentColor; flex-shrink: 0; border-radius: 2px; }

.run-summary { margin-top: .8rem; }
.run-summary .opline {
  padding: .35rem .5rem; border-left: 3px solid var(--accent);
  margin-bottom: .35rem; font-size: .72rem; background: var(--bg3); border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

.picking-table { width: 100%; border-collapse: collapse; font-size: .76rem; font-family: var(--font-mono); }
.picking-table th, .picking-table td { text-align: left; padding: .45rem .55rem; border-bottom: 1px solid var(--border); }
.picking-table th {
  font-size: .58rem; letter-spacing: .14em; text-transform: uppercase;
  color: var(--text-mut); font-weight: 500; background: var(--bg2);
}
.op-tag { font-weight: 700; }
.stop-num {
  display: inline-block; width: 22px; height: 22px;
  background: var(--accent); color: #fff;
  border-radius: 50%; text-align: center; line-height: 22px;
  font-weight: 700; font-size: .7rem;
}

/* ==================== STAFF CARDS ==================== */
.staff-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: .9rem; }
.staff-card {
  display: flex; gap: .9rem;
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: var(--radius); padding: .9rem;
  align-items: center;
  transition: border-color .15s, transform .15s;
}
.staff-card:hover { border-color: var(--border-3); transform: translateY(-1px); }
.staff-avatar {
  width: 48px; height: 48px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 700; font-size: 1rem; flex-shrink: 0;
}
.staff-info { flex: 1; min-width: 0; }
.staff-name { font-weight: 600; font-size: .9rem; color: var(--text); }
.staff-role { font-size: .68rem; color: var(--text-mut); margin-bottom: .35rem; }
.staff-stats { display: flex; gap: .8rem; font-size: .68rem; }
.staff-stat b { color: var(--text); }
.staff-actions { display: flex; gap: .3rem; }
.staff-actions .btn { height: 26px; padding: 0 .5rem; font-size: .65rem; }

/* ==================== PAGER ==================== */
.pager {
  display: flex; align-items: center; justify-content: space-between;
  padding-top: .8rem; gap: .5rem;
  font-family: var(--font-mono); font-size: .7rem; color: var(--text-mut);
}
.pager-controls { display: flex; gap: .25rem; }
.pager-btn {
  width: 28px; height: 28px;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: 3px; color: var(--text-mid);
  display: inline-flex; align-items: center; justify-content: center;
}
.pager-btn:hover:not(:disabled) { background: var(--bg4); color: var(--text); }
.pager-btn:disabled { opacity: .3; cursor: not-allowed; }
.pager-btn.active { background: var(--accent); border-color: var(--accent); color: #fff; }

/* ==================== TOAST ==================== */
.toast-host {
  position: fixed; bottom: 1.2rem; right: 1.2rem;
  z-index: 100;
  display: flex; flex-direction: column-reverse; gap: .5rem;
  pointer-events: none;
}
.toast {
  background: var(--panel); border: 1px solid var(--border-2);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius-sm);
  padding: .65rem .9rem;
  min-width: 240px; max-width: 360px;
  box-shadow: var(--shadow-2);
  font-size: .8rem;
  pointer-events: auto;
  animation: slideIn .25s;
}
.toast.ok   { border-left-color: var(--ok); }
.toast.warn { border-left-color: var(--warn); }
.toast.err  { border-left-color: var(--err); }
.toast b { display: block; font-weight: 600; margin-bottom: .15rem; }
.toast .body { color: var(--text-mid); font-size: .72rem; line-height: 1.45; }
@keyframes slideIn { from { opacity: 0; transform: translateX(100%); } to { opacity: 1; transform: none; } }

/* ==================== MODAL ==================== */
.modal-host { position: fixed; inset: 0; z-index: 200; display: flex; align-items: center; justify-content: center; }
.modal-back { position: absolute; inset: 0; background: rgba(0,0,0,.55); backdrop-filter: blur(2px); }
.modal {
  position: relative;
  background: var(--panel); border: 1px solid var(--border-2);
  border-radius: var(--radius);
  width: 92%; max-width: 560px; max-height: 86vh;
  overflow: auto; box-shadow: var(--shadow-2);
}
.modal-head {
  display: flex; align-items: center; justify-content: space-between;
  padding: .9rem 1.1rem; border-bottom: 1px solid var(--border);
}
.modal-head h2 { font-size: .95rem; font-weight: 600; }
.modal-close {
  width: 28px; height: 28px; border-radius: 4px;
  background: transparent; color: var(--text-mut);
  display: flex; align-items: center; justify-content: center; border: 0;
}
.modal-close:hover { background: var(--bg3); color: var(--text); }
.modal-body { padding: 1rem 1.1rem; }
.modal-foot { padding: .8rem 1.1rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: .5rem; }

/* ==================== NOTICES ==================== */
.notice {
  padding: .7rem .9rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-2);
  background: var(--bg3);
  margin-top: .8rem;
  font-size: .76rem;
}
.notice.ok    { border-left: 3px solid var(--ok); }
.notice.warn  { border-left: 3px solid var(--warn); }
.notice.error { border-left: 3px solid var(--err); }
.notice b { display: block; margin-bottom: .25rem; color: var(--text); }
.notice ul { padding-left: 1.1rem; color: var(--text-mid); }

/* ==================== ABOUT ==================== */
.about > div { font-size: .8rem; line-height: 1.7; }
.about .muted { font-size: .72rem; }

/* ==================== FILE DROP (modal) ==================== */
.file-drop {
  display: flex; flex-direction: column;
  align-items: center; justify-content: center;
  gap: .35rem;
  border: 2px dashed var(--border-2);
  border-radius: var(--radius);
  padding: 1.6rem; cursor: pointer;
  transition: border-color .15s, background .15s;
  font-size: .82rem; color: var(--text-mid);
  text-align: center;
}
.file-drop:hover { border-color: var(--accent-line); background: var(--bg3); }
.file-drop.drag  { border-color: var(--accent); background: var(--accent-soft); }
.file-drop .glyph { font-size: 1.8rem; opacity: .6; }
.file-drop small { font-size: .65rem; color: var(--text-mut); }

/* ==================== SCROLLBAR ==================== */
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-track { background: var(--bg); }
*::-webkit-scrollbar-thumb { background: var(--bg4); border-radius: 5px; border: 2px solid var(--bg); }
*::-webkit-scrollbar-thumb:hover { background: var(--border-3); }

/* ==================== LOGIN SCREEN ==================== */
.login-screen {
  position: fixed; inset: 0; z-index: 9000;
  display: flex; align-items: center; justify-content: center;
  flex-direction: column;
  background: radial-gradient(ellipse at top, #1a1f28 0%, #0b0d10 70%);
  padding: 2rem;
}
.login-screen.hidden { display: none; }
.login-card {
  background: var(--panel); border: 1px solid var(--border-2);
  border-radius: var(--radius-lg);
  padding: 2.4rem 2.8rem; width: 100%; max-width: 420px;
  box-shadow: var(--shadow-2);
  position: relative;
}
.login-card::before {
  content: ''; position: absolute; left: 0; top: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, transparent, var(--accent), transparent);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}
.login-brand { display: flex; align-items: center; gap: .9rem; margin-bottom: 1.6rem; }
.login-brand svg { filter: drop-shadow(0 4px 12px rgba(255,107,71,0.3)); flex-shrink: 0; }
.login-brand-name { font-size: 1.2rem; font-weight: 700; letter-spacing: -.01em; color: var(--text); }
.login-brand-name em { font-style: normal; color: var(--accent); font-weight: 500; }
.login-brand-tag { font-family: var(--font-mono); font-size: .58rem; letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut); margin-top: .15rem; }
.login-title { font-size: 1.05rem; font-weight: 600; color: var(--text); }
.login-sub { font-size: .82rem; color: var(--text-mut); margin-top: .25rem; }
.login-error { color: var(--err); font-size: .76rem; margin-top: .8rem; min-height: 18px; }
.login-hint { margin-top: 1.2rem; padding-top: 1rem; border-top: 1px solid var(--border); font-size: .68rem; color: var(--text-mut); line-height: 1.5; }
.login-foot { margin-top: 1.5rem; font-family: var(--font-mono); font-size: .58rem; color: var(--text-dim); letter-spacing: .14em; text-transform: uppercase; }

/* ==================== USER PILL · LOGOUT ==================== */
.user-pill-btn {
  border: 1px solid var(--border-2);
  cursor: pointer;
  transition: border-color .15s, background .15s;
}
.user-pill-btn:hover { border-color: var(--accent-line); background: var(--bg4); }
.user-logout {
  background: transparent; border: 0; color: var(--text-mut);
  width: 30px; height: 30px; border-radius: 4px;
  display: flex; align-items: center; justify-content: center;
  margin-left: .15rem;
}
.user-logout:hover { background: rgba(248,113,113,.1); color: var(--err); }

/* ==================== ACCOUNT MODAL ==================== */
.account-card {
  display: flex; align-items: center; gap: .9rem;
  padding: .9rem; background: var(--bg3); border-radius: var(--radius-sm); border: 1px solid var(--border);
}
.account-avatar {
  width: 56px; height: 56px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 700; font-size: 1.2rem; flex-shrink: 0;
}
.account-name { font-weight: 600; font-size: .98rem; color: var(--text); }
.account-role { font-family: var(--font-mono); font-size: .65rem; letter-spacing: .12em; text-transform: uppercase; margin-top: .15rem; }

/* ==================== STAFF CARDS RICH ==================== */
.staff-grid-rich { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: .9rem; }
.staff-card-rich {
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: var(--radius); padding: .9rem;
  display: flex; flex-direction: column; gap: .7rem;
  transition: border-color .15s, transform .15s;
}
.staff-card-rich:hover { border-color: var(--border-3); transform: translateY(-1px); }
.staff-card-rich.inactive { opacity: .55; }
.staff-card-head { display: flex; align-items: center; gap: .9rem; }
.staff-card-head .staff-avatar {
  width: 42px; height: 42px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #fff; font-weight: 700; font-size: .85rem; flex-shrink: 0;
}
.staff-card-rich .staff-info { flex: 1; min-width: 0; }
.staff-card-rich .staff-name { font-weight: 600; font-size: .92rem; color: var(--text); }
.staff-card-rich .staff-role { font-size: .68rem; color: var(--text-mut); }
.staff-card-rich .staff-actions .btn { height: 28px; padding: 0 .5rem; font-size: .68rem; }

.staff-eff-row { display: flex; gap: .8rem; align-items: stretch; }
.staff-eff {
  flex-shrink: 0; min-width: 96px;
  padding: .6rem .8rem;
  background: var(--bg2); border: 1px solid var(--border-2); border-radius: var(--radius-sm);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .15rem;
}
.staff-eff-value { font-size: 1.5rem; font-weight: 700; line-height: 1; }
.staff-eff-label {
  font-family: var(--font-mono); font-size: .55rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
}
.staff-eff.good .staff-eff-value { color: var(--ok); }
.staff-eff.warn .staff-eff-value { color: var(--warn); }
.staff-eff.bad .staff-eff-value  { color: var(--err); }
.staff-eff.muted .staff-eff-value { color: var(--text-mut); font-size: 1.1rem; }

.staff-mini-grid { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: .35rem; }
.staff-mini {
  padding: .35rem .5rem;
  background: var(--bg2); border: 1px solid var(--border); border-radius: var(--radius-sm);
}
.staff-mini .lbl {
  font-family: var(--font-mono); font-size: .52rem;
  letter-spacing: .12em; text-transform: uppercase; color: var(--text-mut);
}
.staff-mini .val { font-family: var(--font-mono); font-weight: 600; color: var(--text); font-size: .82rem; }
.staff-foot { font-size: .65rem; padding-top: .35rem; border-top: 1px solid var(--border); }

/* ==================== DB INFO BOX (settings) ==================== */
.db-info-box {
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: .55rem .75rem;
  display: flex; flex-direction: column; gap: .3rem;
  font-size: .76rem;
}
.db-info-row { display: flex; justify-content: space-between; gap: .8rem; }
.db-info-row > span { color: var(--text-mut); font-family: var(--font-mono); font-size: .62rem; letter-spacing: .12em; text-transform: uppercase; }
.db-info-row > b { color: var(--text); font-weight: 600; text-align: right; }
.db-info-row > b.mono { font-family: var(--font-mono); font-size: .68rem; }
.db-info-row > b.ellipsis {
  max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  direction: rtl;  /* mostrar el final de la ruta */
}

/* ==================== STAFF PICK LIST (warehouse) ==================== */
.staff-pick-list {
  display: flex; flex-wrap: wrap; gap: .35rem;
  background: var(--bg3); border: 1px solid var(--border-2);
  border-radius: var(--radius-sm); padding: .5rem;
  max-height: 110px; overflow-y: auto;
}
.staff-pick {
  display: inline-flex; align-items: center; gap: .35rem;
  padding: .25rem .55rem;
  background: var(--bg2); border: 1px solid var(--border);
  border-radius: 12px;
  font-size: .72rem;
  cursor: pointer;
  transition: border-color .15s;
}
.staff-pick:hover { border-color: var(--border-3); }
.staff-pick input { accent-color: var(--accent); }
.staff-pick-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.staff-pick-name { color: var(--text); font-weight: 500; }

/* ==================== NAV GROUP TITLE ==================== */
.nav-group-title {
  font-family: var(--font-mono); font-size: .52rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-dim);
  padding: .9rem .7rem .25rem;
  font-weight: 600;
}

/* ==================== NAV PARENT (dropdown) ==================== */
.nav-parent { display: flex; flex-direction: column; }
.nav-parent-btn {
  width: 100%;
  background: transparent; border: 0;
  text-align: left;
  display: flex; align-items: center; gap: .65rem;
  padding: .55rem .7rem;
  border-radius: var(--radius-sm);
  font-size: .82rem; font-weight: 500;
  color: var(--text-mid);
  cursor: pointer;
  transition: background .15s, color .15s;
}
.nav-parent-btn:hover { background: var(--bg3); color: var(--text); }
.nav-parent.has-active .nav-parent-btn { color: var(--accent); }
.nav-chevron {
  margin-left: auto;
  transition: transform .2s ease;
  color: var(--text-mut);
  flex-shrink: 0;
}
.nav-parent.open .nav-chevron { transform: rotate(180deg); color: var(--text-mid); }

.nav-children {
  max-height: 0; overflow: hidden;
  transition: max-height .25s ease;
  display: flex; flex-direction: column; gap: 1px;
  margin: 2px 0 0 .35rem;
  border-left: 1px solid var(--border);
  padding-left: 0;
}
.nav-parent.open .nav-children { max-height: 360px; }

.nav-child {
  display: flex; align-items: center; gap: .55rem;
  padding: .42rem .6rem .42rem .9rem;
  font-size: .76rem; font-weight: 500;
  color: var(--text-mid);
  border-radius: var(--radius-sm);
  position: relative;
  transition: background .15s, color .15s;
}
.nav-child:hover { background: var(--bg3); color: var(--text); }
.nav-child.active {
  background: var(--accent-soft); color: var(--accent);
}
.nav-child.active::before {
  content: ''; position: absolute; left: -1px; top: 6px; bottom: 6px; width: 2px;
  background: var(--accent); border-radius: 2px;
}
.nav-child-bullet {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--text-dim); flex-shrink: 0;
  transition: background .15s;
}
.nav-child:hover .nav-child-bullet { background: var(--text-mut); }
.nav-child.active .nav-child-bullet { background: var(--accent); }

/* ==================== SETTINGS GRID ==================== */
.settings-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
@media (max-width: 1100px) { .settings-grid { grid-template-columns: 1fr; } }

/* ==================== COST MODEL SETTINGS ==================== */
.cost-section {
  margin-top: 1rem;
  padding: .8rem;
  background: var(--bg3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}
.cost-section-title {
  font-family: var(--font-mono); font-size: .62rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--accent);
  margin-bottom: .55rem;
  font-weight: 600;
}
.cost-grid {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: .4rem; margin: .7rem 0;
}
.cost-cell {
  background: var(--bg3); border: 1px solid var(--border);
  border-radius: var(--radius-sm); padding: .45rem .55rem;
}
.cost-l {
  font-family: var(--font-mono); font-size: .52rem;
  letter-spacing: .12em; text-transform: uppercase; color: var(--text-mut);
  margin-bottom: .15rem;
}
.cost-v { font-size: .9rem; font-weight: 600; color: var(--text); font-family: var(--font-mono); }

/* ==================== IMPORTS VIEW ==================== */
.imp-info {
  display: flex; align-items: center; gap: .9rem;
  margin-top: .8rem; padding: .8rem;
  background: var(--bg3); border-left: 3px solid var(--accent); border-radius: var(--radius-sm);
}
.imp-info-icon { font-size: 1.8rem; flex-shrink: 0; }

.map-grid {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: .5rem; margin-bottom: .8rem;
}
.map-row {
  display: flex; flex-direction: column; gap: .25rem;
  padding: .4rem .5rem; background: var(--bg3); border: 1px solid var(--border); border-radius: var(--radius-sm);
}
.map-row label {
  font-family: var(--font-mono); font-size: .56rem;
  letter-spacing: .14em; text-transform: uppercase; color: var(--text-mut);
}
.map-row select { height: 28px; font-size: .72rem; }
```
