// PickingPro · data/stock.js
// Stock por UBICACIÓN. Una ubicación está identificada por su SKU físico
// (PS-AA-UUU-HH o PK-AA-UUU-HH).
//
// Estructura interna:
//   { 'PK-01-005-07': { sku: 'PK-01-005-07', refCode: 'A-1234', qty: 120, lot: 'L25-A', updatedAt: ISO } }
//
// Expone:  PP.stock = {
//   getAt, setAt, addAt, removeAt, all, byRef, totalUnits, occupancy, clear, importBulk
// }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const obj = PP.persistence.get('stock', null);
    return obj && typeof obj === 'object' ? obj : {};
  }
  function save(obj) { PP.persistence.set('stock', obj); }

  function key(skuOrSlot) {
    if (!skuOrSlot) return null;
    if (typeof skuOrSlot === 'string') return skuOrSlot.trim().toUpperCase();
    if (skuOrSlot.sku) return String(skuOrSlot.sku).trim().toUpperCase();
    if (skuOrSlot.aisle != null) {
      const layout = PP.app && PP.app.state && PP.app.state.layout;
      if (layout) return layout.formatSku(skuOrSlot).toUpperCase();
    }
    return null;
  }

  function getAt(skuOrSlot) {
    const k = key(skuOrSlot); if (!k) return null;
    return load()[k] || null;
  }

  function setAt(skuOrSlot, refCode, qty, lot) {
    const k = key(skuOrSlot); if (!k) return null;
    const obj = load();
    obj[k] = {
      sku: k,
      refCode: String(refCode || '').trim().toUpperCase() || null,
      qty: Math.max(0, Math.floor(Number(qty) || 0)),
      lot: lot || null,
      updatedAt: new Date().toISOString(),
    };
    save(obj);
    return obj[k];
  }

  function addAt(skuOrSlot, refCode, qty, lot) {
    const cur = getAt(skuOrSlot);
    const code = String(refCode || '').trim().toUpperCase();
    if (cur && cur.refCode && cur.refCode !== code) {
      // Distinta ref ya estaba: no consolidamos automáticamente, devolvemos error
      return { error: `La ubicación ${cur.sku} ya tiene la referencia ${cur.refCode}` };
    }
    const newQty = (cur ? cur.qty : 0) + Math.max(0, Math.floor(Number(qty) || 0));
    return setAt(skuOrSlot, code, newQty, lot || (cur && cur.lot));
  }

  function removeAt(skuOrSlot, qty) {
    const cur = getAt(skuOrSlot);
    if (!cur) return null;
    if (qty == null) {
      // Vaciar
      const obj = load();
      delete obj[cur.sku];
      save(obj);
      return null;
    }
    const newQty = Math.max(0, cur.qty - Math.max(0, Math.floor(Number(qty) || 0)));
    if (newQty === 0) {
      const obj = load();
      delete obj[cur.sku];
      save(obj);
      return null;
    }
    return setAt(cur.sku, cur.refCode, newQty, cur.lot);
  }

  function all() {
    const obj = load();
    return Object.values(obj);
  }

  function byRef(refCode) {
    const c = String(refCode || '').toUpperCase();
    return all().filter(s => (s.refCode || '').toUpperCase() === c);
  }

  function totalUnits() {
    return all().reduce((s, e) => s + (e.qty || 0), 0);
  }

  function occupancy(layout) {
    if (!layout) layout = PP.app && PP.app.state && PP.app.state.layout;
    if (!layout) return { used: 0, total: 0, percent: 0 };
    const used = all().filter(e => e.qty > 0).length;
    const total = layout.totalLocations;
    return { used, total, percent: total ? (used / total * 100) : 0 };
  }

  function clear() { save({}); }

  function importBulk(rows) {
    const obj = load();
    let added = 0, updated = 0, skipped = 0;
    for (const row of rows) {
      const k = key(row.sku || row);
      if (!k) { skipped++; continue; }
      const refCode = String(row.refCode || '').trim().toUpperCase() || null;
      const qty = Math.max(0, Math.floor(Number(row.qty) || 0));
      if (qty === 0) {
        if (obj[k]) { delete obj[k]; updated++; } else skipped++;
        continue;
      }
      const exists = !!obj[k];
      obj[k] = {
        sku: k,
        refCode,
        qty,
        lot: row.lot || null,
        updatedAt: new Date().toISOString(),
      };
      if (exists) updated++; else added++;
    }
    save(obj);
    return { added, updated, skipped };
  }

  PP.stock = { getAt, setAt, addAt, removeAt, all, byRef, totalUnits, occupancy, clear, importBulk };
})();
