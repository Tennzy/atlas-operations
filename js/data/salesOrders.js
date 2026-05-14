// PickingPro · data/salesOrders.js
// Pedidos de venta (SO). Estado:
//   draft → confirmed → in-picking → shipped → completed   (cancelled en cualquier momento)
//
// Al confirmar genera un pedido de picking en la cola (PP.queueMgr).

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('salesOrders', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('salesOrders', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.SO || 0) + 1; seq.SO = n; PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `SO-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function get(id) { return load().find(p => p.id === id) || null; }

  function create(partial) {
    const arr = load();
    const so = {
      id: nextId(),
      customerCode: partial.customerCode || null,
      customerName: partial.customerName || '',
      orderDate: partial.orderDate || new Date().toISOString(),
      requestedDelivery: partial.requestedDelivery || null,
      status: 'draft',
      lines: Array.isArray(partial.lines) ? partial.lines : [],
      pickOrderId: null,
      total: 0,
      createdBy: partial.createdBy || (PP.auth?.currentUser()?.username || ''),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      note: partial.note || '',
    };
    so.total = computeTotal(so);
    arr.unshift(so);
    save(arr);
    return so;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(s => s.id === id);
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

  function remove(id) { save(load().filter(s => s.id !== id)); }

  function computeTotal(so) {
    return (so.lines || []).reduce((s, l) => s + ((l.qty || 0) * (l.unitPrice || 0)), 0);
  }

  // Comprueba disponibilidad de stock por cada línea
  function checkStockAvailability(so) {
    if (!PP.stock || !PP.refs) return { ok: true, lines: [] };
    const lines = [];
    let anyShort = false;
    for (const ln of so.lines || []) {
      let required = ln.qty || 0;
      let refCode = ln.refCode || null;
      // Si la línea da SKU físico, miramos stock de esa ubicación
      if (ln.sku && !refCode) {
        const entry = PP.stock.getAt(ln.sku);
        refCode = entry?.refCode || null;
      }
      let available = 0;
      if (refCode) {
        for (const e of PP.stock.byRef(refCode)) available += e.qty || 0;
      } else if (ln.sku) {
        const entry = PP.stock.getAt(ln.sku);
        available = entry?.qty || 0;
      }
      const short = required - available;
      if (short > 0) anyShort = true;
      lines.push({ refCode, qty: required, available, short: short > 0 ? short : 0 });
    }
    return { ok: !anyShort, lines };
  }

  // Confirmar SO: genera un pedido de picking en la cola.
  function confirm(id, opts = {}) {
    const so = get(id); if (!so) return { ok: false, error: 'SO no encontrada' };
    if (so.status !== 'draft') return { ok: false, error: 'Solo borradores se pueden confirmar' };
    if (!so.lines || so.lines.length === 0) return { ok: false, error: 'SO sin líneas' };

    // Check de stock antes de confirmar (puede omitirse con opts.force = true)
    if (!opts.force) {
      const check = checkStockAvailability(so);
      if (!check.ok) {
        const shorts = check.lines.filter(l => l.short > 0);
        return {
          ok: false,
          error: 'stock-short',
          shortages: shorts,
          message: `Stock insuficiente en ${shorts.length} línea(s). Confirma con "force" para continuar igualmente.`,
        };
      }
    }
    const layout = PP.app.state.layout;

    // Resolver SKU físico para cada línea: usar línea.sku si existe, si no buscar por ref en stock
    const orderLines = [];
    const errors = [];
    for (const ln of so.lines) {
      let sku = ln.sku;
      if (!sku && ln.refCode) {
        const located = PP.stock.byRef(ln.refCode);
        if (located.length > 0) sku = located[0].sku;
      }
      if (!sku) {
        errors.push({ row: 0, sku: ln.refCode || '', error: 'Sin ubicación física conocida' });
        continue;
      }
      const parsed = layout.parseSku(sku);
      if (!parsed || parsed.error) {
        errors.push({ row: 0, sku, error: parsed?.error || 'SKU inválido' });
        continue;
      }
      orderLines.push({
        sku: layout.formatSku(parsed),
        slot: parsed,
        qty: ln.qty || 1,
        ref: ln.ref || ln.refCode || '',
        desc: ln.description || '',
      });
    }
    if (orderLines.length === 0) {
      return { ok: false, error: 'Ninguna línea tiene ubicación física' };
    }
    const order = PP.queueMgr.create({
      client: so.customerName || so.customerCode || 'Cliente',
      source: `Venta ${so.id}`,
      lines: orderLines,
      errors,
    });
    update(id, { status: 'confirmed', pickOrderId: order.id });
    return { ok: true, order, errors };
  }

  function cancel(id) {
    const so = get(id); if (!so) return null;
    if (so.pickOrderId) {
      const order = PP.queueMgr.get(so.pickOrderId);
      if (order && order.status !== 'completed') PP.queueMgr.remove(so.pickOrderId);
    }
    return update(id, { status: 'cancelled', pickOrderId: null });
  }

  function summary() {
    const arr = load();
    const counts = { draft: 0, confirmed: 0, 'in-picking': 0, shipped: 0, completed: 0, cancelled: 0 };
    let openTotal = 0;
    for (const p of arr) {
      counts[p.status] = (counts[p.status] || 0) + 1;
      if (p.status !== 'completed' && p.status !== 'cancelled') openTotal += (p.total || 0);
    }
    return { total: arr.length, counts, openTotal };
  }

  PP.salesOrders = { all, get, create, update, remove, confirm, cancel, summary, computeTotal, checkStockAvailability };
})();
