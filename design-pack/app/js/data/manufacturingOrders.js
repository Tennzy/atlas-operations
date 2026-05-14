// ATLAS Operations · data/manufacturingOrders.js
// Órdenes de fabricación (Manufacturing Orders).
//
// Estados: planned → released → in-progress → done   (cancelled en cualquier momento)
//
// Forma:
//   {
//     id:           'MO-26-000001',
//     productCode:  'A-1234',
//     productDesc:  'Tornillo M8x40 zinc',
//     qtyPlanned:   100,
//     qtyProduced:  0,
//     bomId:        'BOM-26-000001',     // BOM aplicada al crear (snapshot)
//     materials:    [{ refCode, qty }],   // calculado al crear
//     status:       'planned',
//     startDate:    ISO,
//     dueDate:      ISO,
//     completedAt:  ISO | null,
//     notes:        '',
//     createdBy, createdAt, updatedAt
//   }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('manufacturingOrders', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('manufacturingOrders', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.MO || 0) + 1; seq.MO = n; PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `MO-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function get(id) { return load().find(m => m.id === id) || null; }

  function create(partial) {
    const arr = load();
    const productCode = String(partial.productCode || '').trim().toUpperCase();
    if (!productCode) return { error: 'Falta productCode' };
    const qty = Math.max(1, Number(partial.qtyPlanned) || 1);
    const ref = PP.refs.byCode(productCode);
    const explode = PP.bom.explode(productCode, qty);
    const now = new Date().toISOString();
    const mo = {
      id: nextId(),
      productCode,
      productDesc: ref?.description || '',
      qtyPlanned: qty,
      qtyProduced: 0,
      bomId: explode.ok ? explode.bom.id : null,
      materials: explode.ok ? explode.components : [],
      status: 'planned',
      startDate: partial.startDate || now,
      dueDate: partial.dueDate || null,
      completedAt: null,
      notes: partial.notes || '',
      createdBy: PP.auth?.currentUser()?.username || '',
      createdAt: now,
      updatedAt: now,
    };
    arr.unshift(mo);
    save(arr);
    return mo;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(m => m.id === id);
    if (idx < 0) return null;
    arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id, updatedAt: new Date().toISOString() };
    save(arr);
    return arr[idx];
  }

  function remove(id) { save(load().filter(m => m.id !== id)); }

  // Cambio de estado con efectos opcionales sobre stock
  function setStatus(id, status, opts = {}) {
    const mo = get(id); if (!mo) return null;
    const patch = { status };
    if (status === 'done') {
      patch.completedAt = new Date().toISOString();
      patch.qtyProduced = opts.qtyProduced != null ? opts.qtyProduced : mo.qtyPlanned;
      // Si se ha solicitado, descontar materiales del stock
      if (opts.consumeStock) {
        for (const m of mo.materials) {
          const located = PP.stock.byRef(m.refCode);
          let remaining = m.qty;
          for (const entry of located) {
            if (remaining <= 0) break;
            const take = Math.min(entry.qty, remaining);
            PP.stock.removeAt(entry.sku, take);
            PP.movements?.log?.({
              type: 'out',
              refCode: m.refCode,
              sku: entry.sku,
              qty: take,
              orderId: mo.id,
            });
            remaining -= take;
          }
        }
      }
    }
    return update(id, patch);
  }

  function summary() {
    const arr = load();
    const counts = { planned: 0, released: 0, 'in-progress': 0, done: 0, cancelled: 0 };
    for (const m of arr) counts[m.status] = (counts[m.status] || 0) + 1;
    return {
      total: arr.length,
      counts,
      open: arr.filter(m => m.status === 'planned' || m.status === 'released' || m.status === 'in-progress').length,
      qtyOpen: arr.filter(m => m.status !== 'done' && m.status !== 'cancelled')
                  .reduce((s, m) => s + (m.qtyPlanned || 0), 0),
    };
  }

  PP.manufacturingOrders = { all, get, create, update, remove, setStatus, summary };
})();
