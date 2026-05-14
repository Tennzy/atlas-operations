// ATLAS Operations · persistence.js
// Capa de persistencia con cache síncrono + escritura asíncrona a SQLite.
//
// Flujo:
//   · Al arrancar (`bootstrapAsync`) cargamos toda la BD a memoria.
//   · `get(key)` y `set(key, value)` siguen siendo SÍNCRONOS para no romper
//     el código existente (la mayoría de vistas asume API síncrona).
//   · Cada `set` actualiza el cache y se encola una escritura asíncrona a
//     SQLite (vía dbAPI · IPC). El orden se preserva con una promesa cola.
//   · Si no hay dbAPI (modo navegador / desarrollo sin Electron), caemos
//     a `localStorage` como antes.
//
// Migración:
//   · La primera vez que se conecta a SQLite, si la BD está vacía PERO
//     existen claves `ppent.v1.*` en localStorage, las copia a SQLite. Así
//     no se pierde nada al hacer upgrade del .exe.

(function () {
  const PP = (window.PP = window.PP || {});
  const NS = 'ppent.v1.';
  const KEYS = {
    layout:      NS + 'layout',
    theme:       NS + 'theme',
    queue:       NS + 'queue',
    history:     NS + 'history',
    staff:       NS + 'staff',
    settings:    NS + 'settings',
    seq:         NS + 'sequence',
    refs:        NS + 'refs',
    stock:       NS + 'stock',
    movements:   NS + 'movements',
    trucks:      NS + 'trucks',
    costParams:  NS + 'costParams',
    importMaps:  NS + 'importMaps',
    users:           NS + 'users',
    customers:       NS + 'customers',
    suppliers:       NS + 'suppliers',
    purchaseOrders:  NS + 'purchaseOrders',
    salesOrders:     NS + 'salesOrders',
    operatorPicks:   NS + 'operatorPicks',
    bom:                   NS + 'bom',
    manufacturingOrders:   NS + 'manufacturingOrders',
    license:               NS + 'license',
  };

  // ============== ESTADO ==============
  const cache = {};                          // mirror en memoria de SQLite
  let usingDb = false;                       // true si tenemos dbAPI
  let writeQueue = Promise.resolve();        // serializa escrituras
  let dbReady = false;                       // se vuelve true tras bootstrapAsync
  let dbInfo = null;

  function isElectron() { return !!(window.dbAPI && window.dbAPI.isElectron); }

  // ============== BOOTSTRAP ==============
  // Llamado por app.js antes de bootstrap(). Carga el cache desde SQLite.
  async function bootstrapAsync() {
    if (!isElectron()) {
      // Modo navegador: no hay DB, usaremos localStorage directamente.
      usingDb = false;
      dbReady = true;
      return { mode: 'localStorage' };
    }
    usingDb = true;
    try {
      const r = await window.dbAPI.getAll();
      if (r && r.ok && r.data) {
        for (const [k, v] of Object.entries(r.data)) {
          try { cache[k] = JSON.parse(v); } catch (_e) { cache[k] = v; }
        }
      }
      // Migración desde localStorage si la BD está vacía
      const cacheKeys = Object.keys(cache);
      if (cacheKeys.length === 0) {
        await migrateFromLocalStorage();
      }
      // Info
      const info = await window.dbAPI.info();
      if (info?.ok) dbInfo = info.info;
      dbReady = true;
      return { mode: 'sqlite', dbInfo };
    } catch (err) {
      console.error('persistence.bootstrapAsync error', err);
      usingDb = false;
      dbReady = true;
      return { mode: 'localStorage', error: err.message };
    }
  }

  async function migrateFromLocalStorage() {
    const entries = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(NS)) continue;
      const value = localStorage.getItem(key);
      if (value !== null) {
        entries.push([key, value]);
        try { cache[key] = JSON.parse(value); } catch (_e) { cache[key] = value; }
      }
    }
    if (entries.length === 0) return { migrated: 0 };
    try {
      await window.dbAPI.setMany(entries);
      console.log(`[ATLAS] Migradas ${entries.length} claves de localStorage a SQLite`);
      return { migrated: entries.length };
    } catch (err) {
      console.error('Error migrando localStorage:', err);
      return { migrated: 0, error: err.message };
    }
  }

  // ============== API PÚBLICA (SÍNCRONA) ==============
  function get(key, fallback = null) {
    const k = KEYS[key] || (NS + key);
    if (usingDb) {
      return cache[k] !== undefined ? cache[k] : fallback;
    }
    // Fallback localStorage
    try {
      const raw = localStorage.getItem(k);
      return raw === null ? fallback : safeParse(raw, fallback);
    } catch (_e) { return fallback; }
  }

  function set(key, value) {
    const k = KEYS[key] || (NS + key);
    cache[k] = value;
    if (usingDb) {
      const json = JSON.stringify(value);
      writeQueue = writeQueue
        .then(() => window.dbAPI.set(k, json))
        .catch(err => console.error(`[persistence] set ${k} falló:`, err));
      return true;
    }
    try {
      localStorage.setItem(k, JSON.stringify(value));
      return true;
    } catch (_e) { return false; }
  }

  function remove(key) {
    const k = KEYS[key] || (NS + key);
    delete cache[k];
    if (usingDb) {
      writeQueue = writeQueue
        .then(() => window.dbAPI.remove(k))
        .catch(err => console.error(`[persistence] remove ${k} falló:`, err));
      return;
    }
    try { localStorage.removeItem(k); } catch (_e) {}
  }

  // ============== EXPORT / IMPORT ==============
  function exportAll() {
    const out = {
      _meta: {
        app: 'ATLAS Operations',
        version: 1,
        date: new Date().toISOString(),
        source: usingDb ? 'sqlite' : 'localStorage',
      },
    };
    for (const [shortKey, fullKey] of Object.entries(KEYS)) {
      out[shortKey] = get(shortKey, null);
    }
    return out;
  }

  function importAll(blob) {
    if (!blob || typeof blob !== 'object') return false;
    for (const [shortKey] of Object.entries(KEYS)) {
      if (shortKey in blob && blob[shortKey] !== null && blob[shortKey] !== undefined) {
        set(shortKey, blob[shortKey]);
      }
    }
    return true;
  }

  function wipe(keysToWipe = ['queue', 'history', 'staff']) {
    for (const k of keysToWipe) remove(k);
  }

  function nextSequence(prefix = 'P') {
    const cur = get('seq', { [prefix]: 0 });
    const next = (cur[prefix] || 0) + 1;
    cur[prefix] = next;
    set('seq', cur);
    const yy = String(new Date().getFullYear()).slice(2);
    return `${prefix}-${yy}-${String(next).padStart(4, '0')}`;
  }

  // ============== UTIL ==============
  function safeParse(raw, fallback) {
    try { return JSON.parse(raw); } catch (_e) { return fallback; }
  }

  // Garantiza que todas las escrituras pendientes se hayan persistido.
  // Útil antes de operaciones críticas (export, cierre).
  async function flush() {
    if (!usingDb) return;
    await writeQueue;
  }

  function getInfo() { return { mode: usingDb ? 'sqlite' : 'localStorage', dbInfo, dbReady }; }

  PP.persistence = {
    get, set, remove, exportAll, importAll, wipe, nextSequence, KEYS,
    bootstrapAsync, flush, getInfo,
  };
})();
