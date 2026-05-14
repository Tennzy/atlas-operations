// PickingPro · data/trucks.js
// Camiones de entrada (recepción).
//
// Estados:
//   · scheduled  - planificado, aún no llegó
//   · received   - llegado, descargado, pendiente de ubicar
//   · placed     - ubicado en el almacén (líneas movidas a stock)
//   · cancelled  - anulado
//
// Forma:
//   {
//     id:        'T-25-000007',
//     supplier:  'Proveedor SA',
//     plate:     '1234 ABC',
//     eta:       ISO,                 // hora estimada llegada
//     receivedAt:ISO | null,
//     placedAt:  ISO | null,
//     status:    'scheduled',
//     lines: [
//       { refCode:'A-1234', qty:240, lot:'L25-A', placedAt:'PK-01-005-04' | null }
//     ],
//     note:      ''
//   }
//
// Expone: PP.trucks = { all, get, create, update, remove, addLine, place, summary }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('trucks', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('trucks', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.T || 0) + 1;
    seq.T = n;
    PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `T-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function get(id) { return load().find(t => t.id === id) || null; }

  function create(partial) {
    const arr = load();
    const t = {
      id: nextId(),
      supplier: partial.supplier || 'Proveedor sin asignar',
      plate: partial.plate || '',
      eta: partial.eta || new Date().toISOString(),
      receivedAt: null,
      placedAt: null,
      status: 'scheduled',
      lines: Array.isArray(partial.lines) ? partial.lines : [],
      note: partial.note || '',
    };
    arr.unshift(t);
    save(arr);
    return t;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(t => t.id === id);
    if (idx < 0) return null;
    arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id };
    save(arr);
    return arr[idx];
  }

  function remove(id) {
    save(load().filter(t => t.id !== id));
  }

  function addLine(id, line) {
    const t = get(id);
    if (!t) return null;
    t.lines.push({
      refCode: String(line.refCode || '').trim().toUpperCase(),
      qty: Math.max(0, Math.floor(Number(line.qty) || 0)),
      lot: line.lot || null,
      placedAt: line.placedAt || null,
    });
    update(id, { lines: t.lines });
    return t;
  }

  function summary() {
    const arr = load();
    const counts = { scheduled: 0, received: 0, placed: 0, cancelled: 0 };
    for (const t of arr) counts[t.status] = (counts[t.status] || 0) + 1;
    return {
      total: arr.length,
      counts,
      pendingPlacement: counts.received,
    };
  }

  // Coloca todas las líneas con `placedAt` en el stock real, y marca el camión
  // como 'placed'. Crea movimientos de entrada (in) por cada línea ubicada.
  function place(id, operatorId) {
    const t = get(id);
    if (!t) return { ok: false, error: 'Camión no encontrado' };
    let placed = 0, skipped = 0;
    for (const line of t.lines) {
      if (!line.placedAt) { skipped++; continue; }
      const r = PP.stock.addAt(line.placedAt, line.refCode, line.qty, line.lot);
      if (r && r.error) { skipped++; continue; }
      PP.movements.log({
        type: 'in',
        refCode: line.refCode,
        sku: line.placedAt,
        qty: line.qty,
        truckId: t.id,
        operator: operatorId || null,
      });
      placed++;
    }
    if (placed > 0 && skipped === 0) {
      update(t.id, { status: 'placed', placedAt: new Date().toISOString() });
    } else if (placed > 0) {
      update(t.id, { status: 'received' });
    }
    return { ok: true, placed, skipped };
  }

  PP.trucks = { all, get, create, update, remove, addLine, place, summary };
})();
