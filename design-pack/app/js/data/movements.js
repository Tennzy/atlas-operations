// PickingPro · data/movements.js
// Histórico de movimientos (entradas y salidas).
//
// Forma:
//   {
//     id:       'M-25-000123',
//     ts:       ISO,
//     type:     'in' | 'out',
//     refCode:  'A-1234',
//     sku:      'PK-01-005-07',          // ubicación
//     qty:      12,
//     orderId:  'P-25-000045' | null,
//     truckId:  'T-25-000007' | null,
//     operator: 1 | null,
//   }
//
// Expone:  PP.movements = { all, log, range, byRef, importBulk, clear, rotation }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('movements', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('movements', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.M || 0) + 1;
    seq.M = n;
    PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `M-${yy}-${String(n).padStart(6, '0')}`;
  }

  function log(entry) {
    const arr = load();
    const m = {
      id: entry.id || nextId(),
      ts: entry.ts || new Date().toISOString(),
      type: entry.type || 'out',
      refCode: String(entry.refCode || '').trim().toUpperCase() || null,
      sku: String(entry.sku || '').trim().toUpperCase() || null,
      qty: Math.max(0, Math.floor(Number(entry.qty) || 0)),
      orderId: entry.orderId || null,
      truckId: entry.truckId || null,
      operator: entry.operator != null ? entry.operator : null,
    };
    arr.push(m);
    save(arr);
    return m;
  }

  function importBulk(rows) {
    const arr = load();
    let added = 0;
    for (const r of rows) {
      arr.push({
        id: r.id || nextId(),
        ts: r.ts || new Date().toISOString(),
        type: r.type === 'in' ? 'in' : 'out',
        refCode: String(r.refCode || '').trim().toUpperCase() || null,
        sku: String(r.sku || '').trim().toUpperCase() || null,
        qty: Math.max(0, Math.floor(Number(r.qty) || 0)),
        orderId: r.orderId || null,
        truckId: r.truckId || null,
        operator: r.operator != null ? r.operator : null,
      });
      added++;
    }
    save(arr);
    return { added, total: arr.length };
  }

  function all() { return load(); }

  function range(daysBack) {
    if (!daysBack) return load();
    const cutoff = Date.now() - daysBack * 86400000;
    return load().filter(m => new Date(m.ts).getTime() >= cutoff);
  }

  function byRef(refCode, daysBack) {
    const c = String(refCode || '').toUpperCase();
    return range(daysBack).filter(m => (m.refCode || '').toUpperCase() === c);
  }

  function clear() { save([]); }

  // Calcula la rotación (unidades salidas/día) de cada referencia en una
  // ventana de N días. Devuelve mapa { refCode → { totalOut, perDay, lastOut } }
  function rotation(daysBack = 90) {
    const ms = range(daysBack).filter(m => m.type === 'out');
    const map = new Map();
    for (const m of ms) {
      if (!m.refCode) continue;
      let entry = map.get(m.refCode);
      if (!entry) { entry = { refCode: m.refCode, totalOut: 0, lastOut: null }; map.set(m.refCode, entry); }
      entry.totalOut += m.qty;
      const ts = new Date(m.ts).getTime();
      if (!entry.lastOut || ts > entry.lastOut) entry.lastOut = ts;
    }
    const result = {};
    for (const [k, v] of map.entries()) {
      result[k] = {
        refCode: k,
        totalOut: v.totalOut,
        perDay: v.totalOut / daysBack,
        lastOut: v.lastOut ? new Date(v.lastOut).toISOString() : null,
      };
    }
    return result;
  }

  PP.movements = { all, log, range, byRef, importBulk, clear, rotation };
})();
