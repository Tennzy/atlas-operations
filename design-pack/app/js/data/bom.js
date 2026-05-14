// ATLAS Operations · data/bom.js
// Lista de Materiales (Bill of Materials) — receta de fabricación.
// Para cada artículo terminado, los componentes con cantidades.
//
// Forma:
//   {
//     id:           'BOM-26-000001',
//     productCode:  'A-1234',         // artículo terminado (debe existir en PP.refs)
//     yieldQty:     1,                 // unidades producidas por receta (típico 1)
//     components: [
//       { refCode: 'M-001', qty: 4,   scrap: 0.05 },  // 4 uds + 5% merma
//       { refCode: 'M-002', qty: 2 },
//     ],
//     active:    true,
//     notes:     '',
//     createdBy, createdAt, updatedAt
//   }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('bom', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('bom', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.BOM || 0) + 1; seq.BOM = n; PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `BOM-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function get(id) { return load().find(b => b.id === id) || null; }
  function byProduct(productCode) {
    const code = String(productCode || '').toUpperCase();
    return load().find(b => (b.productCode || '').toUpperCase() === code && b.active !== false) || null;
  }

  function create(partial) {
    const arr = load();
    const now = new Date().toISOString();
    const bom = {
      id: nextId(),
      productCode: String(partial.productCode || '').trim().toUpperCase(),
      yieldQty: Math.max(1, Number(partial.yieldQty) || 1),
      components: Array.isArray(partial.components) ? partial.components.map(c => ({
        refCode: String(c.refCode || '').trim().toUpperCase(),
        qty: Math.max(0, Number(c.qty) || 0),
        scrap: Number(c.scrap) || 0,
      })).filter(c => c.refCode && c.qty > 0) : [],
      active: partial.active !== false,
      notes: partial.notes || '',
      createdBy: PP.auth?.currentUser()?.username || '',
      createdAt: now,
      updatedAt: now,
    };
    arr.unshift(bom);
    save(arr);
    return bom;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(b => b.id === id);
    if (idx < 0) return null;
    if (patch.components) {
      patch.components = patch.components.map(c => ({
        refCode: String(c.refCode || '').trim().toUpperCase(),
        qty: Math.max(0, Number(c.qty) || 0),
        scrap: Number(c.scrap) || 0,
      })).filter(c => c.refCode && c.qty > 0);
    }
    if (patch.productCode) patch.productCode = String(patch.productCode).trim().toUpperCase();
    arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id, updatedAt: new Date().toISOString() };
    save(arr);
    return arr[idx];
  }

  function remove(id) { save(load().filter(b => b.id !== id)); }

  // Calcula los materiales necesarios para producir `qty` unidades del artículo
  // dado, usando la BOM activa.
  function explode(productCode, qty) {
    const bom = byProduct(productCode);
    if (!bom) return { ok: false, error: `Sin BOM activa para ${productCode}`, components: [] };
    const factor = qty / Math.max(1, bom.yieldQty);
    const components = bom.components.map(c => ({
      refCode: c.refCode,
      qty: +(c.qty * factor * (1 + (c.scrap || 0))).toFixed(3),
    }));
    return { ok: true, bom, components };
  }

  function summary() {
    const arr = load();
    return {
      total: arr.length,
      active: arr.filter(b => b.active !== false).length,
      products: new Set(arr.map(b => b.productCode)).size,
    };
  }

  PP.bom = { all, get, byProduct, create, update, remove, explode, summary };
})();
