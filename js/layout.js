// PickingPro · layout.js
// Configuración dinámica del almacén. Genera el grid 2D, las funciones de
// mapeo (aisle/ubic/height → coordenadas) y el formato de SKU.
//
// Topología soportada: norte-solo opcional + bloques de 2 filas espalda con
// espalda separados por pasillos. N bloques horizontales separados por
// cortes verticales transitables.
//
// Por defecto: layout real del cliente (15 pasillos, 4 bloques, 14 palets,
// 3 niveles de profundidad, 7 alturas, fila 1 pegada a la pared norte).
//
// Expone:  window.PP.layout = { createLayout, DEFAULT_CONFIG, validateConfig }

(function () {
  const PP = (window.PP = window.PP || {});

  const DEFAULT_CONFIG = {
    nAisles: 15,
    nBlocks: 4,
    wPerBlock: 14,
    depth: 3,
    nHeights: 7,
    hasNorthSolo: true,
    startPosition: 'bottom-left',
    // Prefijos diferenciados según altura:
    //   PS = Picking Suelo (alturas 1..floorMaxLevel) - transpaleta o carretilla normal
    //   PK = Picking Kárdex/altura (alturas floorMaxLevel+1..nHeights) - trilateral guiada
    skuPrefixFloor: 'PS',
    skuPrefixHeight: 'PK',
    floorMaxLevel: 2,
    skuSeparator: '-',
    aisleDigits: 2,
    ubicDigits: 3,
    heightDigits: 2,
  };

  function validateConfig(cfg) {
    const errors = [];
    if (cfg.nAisles < 1) errors.push('nAisles debe ser ≥ 1');
    if (cfg.nBlocks < 1) errors.push('nBlocks debe ser ≥ 1');
    if (cfg.wPerBlock < 1) errors.push('wPerBlock debe ser ≥ 1');
    if (cfg.depth < 1) errors.push('depth debe ser ≥ 1');
    if (cfg.nHeights < 1) errors.push('nHeights debe ser ≥ 1');
    if (cfg.hasNorthSolo) {
      if (cfg.nAisles >= 2 && (cfg.nAisles - 1) % 2 !== 0) {
        errors.push('Con norte-solo: nAisles debe ser impar (1, 3, 5, …)');
      }
    } else {
      if (cfg.nAisles % 2 !== 0) {
        errors.push('Sin norte-solo: nAisles debe ser par (2, 4, 6, …)');
      }
    }
    return errors;
  }

  function createLayout(userConfig = {}) {
    const cfg = { ...DEFAULT_CONFIG, ...userConfig };
    const errors = validateConfig(cfg);
    if (errors.length > 0) {
      throw new Error('Layout inválido: ' + errors.join('; '));
    }

    const PER_AISLE = cfg.nBlocks * cfg.wPerBlock * cfg.depth;
    const COLS = cfg.nBlocks * cfg.wPerBlock + (cfg.nBlocks - 1);

    let ROWS;
    if (cfg.hasNorthSolo) {
      const nDoubleBlocks = (cfg.nAisles - 1) / 2;
      ROWS = 2 + nDoubleBlocks * 3;
    } else {
      const nDoubleBlocks = cfg.nAisles / 2;
      ROWS = 1 + nDoubleBlocks * 3;
    }

    function rackY(p) {
      if (cfg.hasNorthSolo) {
        if (p === 1) return 0;
        if (p % 2 === 0) return 3 * (p / 2) - 1;
        return 3 * ((p - 1) / 2);
      } else {
        const blockIdx = Math.floor((p - 1) / 2);
        const inside = (p - 1) % 2;
        return 1 + blockIdx * 3 + inside;
      }
    }

    function aisleAccessY(p) {
      if (cfg.hasNorthSolo) {
        if (p === 1) return 1;
        return p % 2 === 0 ? rackY(p) - 1 : rackY(p) + 1;
      } else {
        return p % 2 === 1 ? rackY(p) - 1 : rackY(p) + 1;
      }
    }

    function posToX(pos) {
      const blockIdx = Math.floor((pos - 1) / cfg.wPerBlock);
      const within = (pos - 1) % cfg.wPerBlock;
      return blockIdx * (cfg.wPerBlock + 1) + within;
    }

    function buildGrid() {
      const g = Array.from({ length: ROWS }, () => new Array(COLS).fill(1));
      const startY = cfg.hasNorthSolo ? 1 : 0;
      for (let y = startY; y < ROWS; y += 3) {
        for (let x = 0; x < COLS; x++) g[y][x] = 0;
      }
      for (let b = 1; b < cfg.nBlocks; b++) {
        const x = b * cfg.wPerBlock + (b - 1);
        for (let y = 0; y < ROWS; y++) g[y][x] = 0;
      }
      return g;
    }

    const grid = buildGrid();

    function getStart() {
      const lastRow = ROWS - 1;
      const lastCol = COLS - 1;
      switch (cfg.startPosition) {
        case 'top-left':     return { x: 0, y: cfg.hasNorthSolo ? 1 : 0 };
        case 'top-right':    return { x: lastCol, y: cfg.hasNorthSolo ? 1 : 0 };
        case 'bottom-right': return { x: lastCol, y: lastRow };
        case 'bottom-left':
        default:             return { x: 0, y: lastRow };
      }
    }
    const START = getStart();

    function makeSlot(aisle, ubic, height) {
      const block = Math.floor((ubic - 1) / (cfg.wPerBlock * cfg.depth));
      const within = (ubic - 1) % (cfg.wPerBlock * cfg.depth);
      const dep = Math.floor(within / cfg.wPerBlock);
      const pos = (within % cfg.wPerBlock) + 1;
      const posLinear = block * cfg.wPerBlock + pos;
      const rackX = posToX(posLinear);
      const ry = rackY(aisle);
      const accessX = rackX;
      const accessY = aisleAccessY(aisle);
      return {
        aisle, ubic, height,
        block: block + 1, depth: dep + 1, pos,
        rackX, rackY: ry, accessX, accessY,
      };
    }

    function isFloorLevel(height) {
      return height <= cfg.floorMaxLevel;
    }
    function prefixFor(height) {
      return isFloorLevel(height) ? cfg.skuPrefixFloor : cfg.skuPrefixHeight;
    }

    function formatSku(slotOrParts) {
      const { aisle, ubic, height } = slotOrParts;
      const a = String(aisle).padStart(cfg.aisleDigits, '0');
      const u = String(ubic).padStart(cfg.ubicDigits, '0');
      const h = String(height).padStart(cfg.heightDigits, '0');
      const sep = cfg.skuSeparator;
      const prefix = prefixFor(height);
      return prefix ? `${prefix}${sep}${a}${sep}${u}${sep}${h}` : `${a}${sep}${u}${sep}${h}`;
    }

    function parseSku(raw) {
      if (!raw) return null;
      const cleaned = String(raw).trim().toUpperCase();
      let core = cleaned;
      // Aceptar PS o PK (o cualquier prefijo configurado) como sinónimos al leer.
      const accepted = [cfg.skuPrefixFloor, cfg.skuPrefixHeight, cfg.skuPrefix].filter(Boolean);
      for (const px of accepted) {
        if (core.startsWith(px.toUpperCase())) {
          core = core.slice(px.length).replace(/^[-_.\s]+/, '');
          break;
        }
      }
      const parts = core.split(/[-_.\s/]+/).filter(Boolean);
      if (parts.length < 3) return null;
      const aisle  = parseInt(parts[0], 10);
      const ubic   = parseInt(parts[1], 10);
      const height = parseInt(parts[2], 10);
      if (!Number.isFinite(aisle) || !Number.isFinite(ubic) || !Number.isFinite(height)) return null;
      if (aisle < 1 || aisle > cfg.nAisles)   return { error: `Pasillo ${aisle} fuera de rango (1..${cfg.nAisles})`, raw };
      if (ubic < 1 || ubic > PER_AISLE)       return { error: `Ubic ${ubic} fuera de rango (1..${PER_AISLE})`, raw };
      if (height < 1 || height > cfg.nHeights) return { error: `Altura ${height} fuera de rango (1..${cfg.nHeights})`, raw };
      return makeSlot(aisle, ubic, height);
    }

    function buildAllSlots() {
      const slots = [];
      for (let a = 1; a <= cfg.nAisles; a++) {
        for (let u = 1; u <= PER_AISLE; u++) {
          for (let h = 1; h <= cfg.nHeights; h++) {
            slots.push(makeSlot(a, u, h));
          }
        }
      }
      return slots;
    }

    function isAisleCell(x, y) {
      // Celda de pasillo guiado: en una fila de pasillo del operario, pero
      // NO en uno de los cortes verticales que separan bloques (esos son
      // "cruces" donde la trilateral no necesita estar guiada por hilo).
      if (grid[y][x] !== 0) return false;
      const startY = cfg.hasNorthSolo ? 1 : 0;
      const isAisleRow = (y >= startY) && ((y - startY) % 3 === 0);
      if (!isAisleRow) return false;
      // Detectar si x es uno de los cortes verticales
      for (let b = 1; b < cfg.nBlocks; b++) {
        if (x === b * cfg.wPerBlock + (b - 1)) return false;
      }
      return true;
    }

    function aisleNumberFromY(y) {
      // Devuelve el pasillo (1..nAisles) cuyo rack es el más cercano a la celda y.
      // Útil para detectar "estoy operando en pasillo N" desde una posición del path.
      let best = 0, bestDist = Infinity;
      for (let p = 1; p <= cfg.nAisles; p++) {
        const ry = rackY(p);
        const d = Math.abs(ry - y);
        if (d < bestDist) { bestDist = d; best = p; }
      }
      return best;
    }

    return {
      config: cfg,
      cols: COLS,
      rows: ROWS,
      perAisle: PER_AISLE,
      totalLocations: cfg.nAisles * PER_AISLE * cfg.nHeights,
      grid,
      start: START,
      rackY,
      aisleAccessY,
      posToX,
      makeSlot,
      formatSku,
      parseSku,
      buildAllSlots,
      isFloorLevel,
      prefixFor,
      isAisleCell,
      aisleNumberFromY,
    };
  }

  PP.layout = { createLayout, DEFAULT_CONFIG, validateConfig };
})();
