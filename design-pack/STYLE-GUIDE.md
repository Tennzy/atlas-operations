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
