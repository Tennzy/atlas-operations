# ATLAS Operations · Design Pack

This folder contains everything you need to **redesign the UI** of
ATLAS Operations using Claude (or any other design AI / human designer).

---

## What you have

| File / folder | What it is |
|---|---|
| **`DESIGN-BRIEF.md`** | **READ THIS FIRST**. Goals, constraints, what to redesign |
| `STYLE-GUIDE.md` | Current CSS tokens and components (your starting point) |
| `app/` | Runnable preview of the current app (open `index.html` in browser) |
| `screenshots/` | Empty — drop your captures here |
| `inspiration/` | Empty — drop reference screenshots here if you want |

---

## How to see the app running (right now)

1. **Double-click** `app/index.html` (or open it in any modern browser)
2. The first time, it auto-creates a demo admin: **user `admin` / password `admin`**
3. Login → you'll land on the role's default dashboard
4. The app is **fully populated** with realistic demo data:
   - 30 articles in 6 families
   - 24 stocked locations
   - 200+ pick movements (last 14 days)
   - 14 days of completed orders for charts
   - 4 customers, 3 suppliers
   - 3 sales orders + 3 purchase orders
   - 2 manufacturing orders + 2 BOMs
   - 4 staff members + 400+ pick records for efficiency calc

5. Navigate through the modules and **screenshot the screens you want
   redesigned**. Save them in `screenshots/`.

> ⚠️ Note: in browser mode (no Electron) the file save/open dialogs
> won't work, and the SQLite info section in Settings will show
> "modo navegador". This is fine for design review.

---

## Recommended screenshots to take

For Tier-1 redesign (highest value):

- [ ] Login screen
- [ ] Splash screen (briefly, when the app loads)
- [ ] Dashboard global (admin sees this on login)
- [ ] Pedidos (queue)
- [ ] Almacén (with the canvas)
- [ ] Inventario
- [ ] Recepción
- [ ] Compras
- [ ] Ventas
- [ ] Operarios (rich cards with efficiency)
- [ ] Slotting (top 20 ranking + recommendations)
- [ ] Producción (orders + BOM)
- [ ] Importar Excel (the column mapper)
- [ ] Ajustes (specifically the cost model section)
- [ ] One modal example (e.g. open "Mi cuenta" from the user pill)
- [ ] Sidebar in **expanded** mode + same in **collapsed** mode

---

## Recommended workflow with Claude

### Option A: Single-shot redesign

1. Open Claude.ai, attach the **whole `design-pack/` folder** (or zip it)
2. Paste this prompt:

   > I'm uploading my design pack. Read DESIGN-BRIEF.md first — it
   > contains all goals, constraints, and what to improve. Then look
   > at STYLE-GUIDE.md and the app HTML/CSS in `app/`. Browse the
   > screenshots/ folder for the current state.
   >
   > Please redesign `app/css/style.css` to address all the points in
   > the brief. Output the complete new CSS as one file. If any HTML
   > restructure inside views is needed, describe it precisely with
   > file paths and the IDs/classes that must be preserved.

### Option B: Iterative

1. Upload the pack
2. Ask: "Redesign the dashboard first" → Claude proposes
3. Apply, screenshot the result
4. Ask: "Now redesign the sidebar" → repeat

---

## How to apply Claude's output back to the live app

Once you have the new `style.css` (and any view changes):

1. Replace `C:\Users\PC\Documents\PickingPro\css\style.css` with the new one
2. If there are view-level changes (HTML or JS), apply them carefully
3. From `C:\Users\PC\Documents\PickingPro\` run:
   ```
   npm run build
   npm run zip
   ```
4. The new `.exe` and zip end up in `dist/`.

---

## Tech notes for Claude

- **No frameworks**. Vanilla HTML + CSS + ES2020 only.
- **No CSS preprocessors**. Direct CSS in `style.css`.
- **Custom properties** for colors / sizing — both themes use the same
  selectors, just different `:root` / `[data-theme="light"]` values.
- **Don't break DOM IDs** — `js/views/*.js` queries elements by ID.
  If you need to rename, update both the HTML and the corresponding
  JS file.
- **No external assets** — icons inline SVG, illustrations inline SVG.
- **Performance matters** — the inventory view paginates 17 640 rows
  client-side. Avoid expensive CSS like `backdrop-filter` on long lists.
- **Keep accessibility** — focus states, contrast ratios.

Good luck — and thanks for making this look great.
