# PickingPro Enterprise · v1.0.0

Aplicación de escritorio (Windows) para optimización de rutas de picking en
almacenes con operarios humanos. Sucesora "enterprise" de la preview en
[rglabs.es/pickingpro.html](https://rglabs.es/pickingpro.html).

## Funcionalidades

- **Dashboard** ejecutivo con KPIs (pedidos completados, ahorro vs naïve,
  productividad, throughput 7 días, distribución por estado)
- **Cola de pedidos** persistente con estados (pendiente · optimizado · en
  curso · completado), filtros, búsqueda y acciones por fila
- **Vista de almacén** con render canvas del plano completo (17 640 ubic en
  layout default), simulación animada multi-operario, heatmap (v1.1)
- **Maestro de operarios** con avatar, color, velocidad y rendimiento
  histórico
- **Catálogo SKU** paginado (todas las ubicaciones del almacén) con
  filtros por pasillo/bloque y export a CSV
- **Reportes**: distancia naïve vs optimizada, líneas por operario,
  hotspots top 20
- **Ajustes**: configuración del layout (pasillos, bloques, palets,
  profundidad, alturas), formato SKU, velocidad operario, tiempo por pick,
  backup/restore JSON, borrado seguro

## Algoritmos

- **A*** sobre grid 2D con celdas transitables / estanterías como obstáculos
- **Nearest Neighbor** como heurística greedy de partida
- **2-opt** con doble punto de partida (NN + naïve), garantiza nunca empeorar
- Reparto multi-operario:
  - `balanced` — minimiza distancia máxima entre operarios
  - `zones` — zone picking por rangos contiguos de pasillos
  - `single` — un solo operario

## Desarrollo

```bash
npm install
npm start            # arranca Electron
```

## Empaquetado

```bash
npm run package      # genera dist/PickingPro Enterprise-win32-x64/
npm run zip          # comprime el portable a dist/PickingPro-Enterprise-<v>-windows-x64.zip
```

El `.exe` resultante es **portable** (no requiere instalación) y guarda los
datos del usuario en `localStorage` dentro del perfil de Electron.

## Estructura

```
PickingPro/
├── main.js, preload.js, package.json    Electron shell
├── index.html                           SPA shell
├── css/style.css                        Design system
├── vendor/                              PapaParse, SheetJS, jsPDF (offline)
├── js/
│   ├── engine.js                        A* + NN + 2-opt
│   ├── layout.js                        Grid + SKU + buildAllSlots
│   ├── orders.js                        CSV / Excel / texto manual
│   ├── operators.js                     Reparto multi-operario
│   ├── render.js                        Canvas renderer
│   ├── export.js                        CSV / PDF
│   ├── persistence.js                   localStorage versionado
│   ├── staff.js                         Maestro operarios
│   ├── queue.js                         Cola pedidos + histórico
│   ├── charts.js                        Gráficas CSS (sin Chart.js)
│   ├── views/{dashboard,queue,warehouse,staff,catalog,reports,settings}.js
│   └── app.js                           Router + lifecycle
├── tools/zip-portable.js                Build helper
└── samples/pedido-ejemplo.csv           Ejemplo de import
```

## Stack

- **Frontend**: vanilla HTML / CSS / ES2020 — sin frameworks
- **Desktop wrapper**: Electron 32
- **Persistencia**: localStorage (versionado bajo namespace `ppent.v1.*`)
- **Gráficas**: CSS puro (cero dependencias en runtime)
- **Import**: PapaParse 5, SheetJS 0.18 (XLSX)
- **Export**: jsPDF 2.5

© 2026 RG Labs · Tarragona
