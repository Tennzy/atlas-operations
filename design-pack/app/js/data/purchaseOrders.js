// PickingPro · data/purchaseOrders.js
// Pedidos de compra (PO). Estado:
//   draft → confirmed → in-transit → received → completed   (cancelled en cualquier momento)
//
// Al confirmar (status='confirmed') se genera un camión planificado en PP.trucks.

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('purchaseOrders', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('purchaseOrders', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.PO || 0) + 1; seq.PO = n; PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `PO-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function get(id) { return load().find(p => p.id === id) || null; }

  function create(partial) {
    const arr = load();
    const po = {
      id: nextId(),
      supplierCode: partial.supplierCode || null,
      supplierName: partial.supplierName || '',
      orderDate: partial.orderDate || new Date().toISOString(),
      eta: partial.eta || null,
      status: 'draft',
      lines: Array.isArray(partial.lines) ? partial.lines : [],
      truckId: null,         // se rellena al confirmar
      total: 0,
      createdBy: partial.createdBy || (PP.auth?.currentUser()?.username || ''),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      note: partial.note || '',
    };
    po.total = computeTotal(po);
    arr.unshift(po);
    save(arr);
    return po;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(p => p.id === id);
    if (idx < 0) return null;
    arr[idx] = {
      ...arr[idx], ...patch,
      id: arr[idx].id,
      updatedAt: new Date().toISOString(),
    };
    arr[idx].total = computeTotal(arr[idx]);
    save(arr);
    return arr[idx];
  }

  function remove(id) { save(load().filter(p => p.id !== id)); }

  function computeTotal(po) {
    return (po.lines || []).reduce((s, l) => s + ((l.qty || 0) * (l.unitPrice || 0)), 0);
  }

  function confirm(id) {
    const po = get(id); if (!po) return { ok: false, error: 'PO no encontrada' };
    if (po.status !== 'draft') return { ok: false, error: 'Solo borradores se pueden confirmar' };
    if (!po.lines || po.lines.length === 0) return { ok: false, error: 'PO sin líneas' };
    // Generar camión planificado
    const truck = PP.trucks.create({
      supplier: po.supplierName || po.supplierCode || 'Proveedor',
      plate: '',
      eta: po.eta || new Date().toISOString(),
      lines: po.lines.map(l => ({
        refCode: l.refCode,
        qty: l.qty,
        lot: l.lot || null,
        placedAt: null,
      })),
      note: `Generado desde compra ${po.id}`,
    });
    update(id, { status: 'confirmed', truckId: truck.id });
    return { ok: true, truck };
  }

  function cancel(id) {
    const po = get(id); if (!po) return null;
    if (po.truckId) {
      const truck = PP.trucks.get(po.truckId);
      if (truck && truck.status !== 'placed') PP.trucks.remove(po.truckId);
    }
    return update(id, { status: 'cancelled', truckId: null });
  }

  function summary() {
    const arr = load();
    const counts = { draft: 0, confirmed: 0, 'in-transit': 0, received: 0, completed: 0, cancelled: 0 };
    let openTotal = 0;
    for (const p of arr) {
      counts[p.status] = (counts[p.status] || 0) + 1;
      if (p.status !== 'completed' && p.status !== 'cancelled') openTotal += (p.total || 0);
    }
    return { total: arr.length, counts, openTotal };
  }

  PP.purchaseOrders = { all, get, create, update, remove, confirm, cancel, summary, computeTotal };
})();
