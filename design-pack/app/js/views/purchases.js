// PickingPro · views/purchases.js
// Pedidos de compra. Crear borrador → Confirmar (genera camión) → Recibir → Completar.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let filterStatus = 'all';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-po-new').addEventListener('click', () => openEditor(null));
    document.getElementById('po-search').addEventListener('input', render);
    document.querySelectorAll('#po-filter .chip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('#po-filter .chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        filterStatus = c.dataset.status;
        render();
      });
    });
  }

  function render() {
    const all = PP.purchaseOrders.all();
    const counts = { all: all.length, draft: 0, confirmed: 0, 'in-transit': 0, received: 0, completed: 0, cancelled: 0 };
    for (const p of all) counts[p.status] = (counts[p.status] || 0) + 1;
    document.getElementById('po-cnt-all').textContent = counts.all;
    document.getElementById('po-cnt-draft').textContent = counts.draft;
    document.getElementById('po-cnt-confirmed').textContent = counts.confirmed;
    document.getElementById('po-cnt-completed').textContent = counts.completed;

    const summary = PP.purchaseOrders.summary();
    document.getElementById('po-stat-total').textContent = summary.total;
    document.getElementById('po-stat-open').textContent = summary.openTotal.toFixed(2);
    document.getElementById('po-stat-suppliers').textContent = PP.suppliers.count();
    document.getElementById('po-stat-pending').textContent = (counts.draft + counts.confirmed + counts['in-transit']);

    const q = (document.getElementById('po-search')?.value || '').toLowerCase();
    let rows = all;
    if (filterStatus !== 'all') rows = rows.filter(p => p.status === filterStatus);
    if (q) rows = rows.filter(p =>
      p.id.toLowerCase().includes(q) ||
      (p.supplierName || '').toLowerCase().includes(q));

    const target = document.getElementById('po-list');
    if (rows.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🛒</div><p>No hay pedidos de compra con ese filtro.</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>ID</th><th>Proveedor</th><th>Fecha</th><th>ETA</th>
      <th class="num">Líneas</th><th class="num">Importe</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const p of rows) {
      const date = new Date(p.orderDate).toLocaleDateString('es-ES');
      const eta = p.eta ? new Date(p.eta).toLocaleDateString('es-ES') : '—';
      html += `<tr>
        <td class="sku">${escapeHtml(p.id)}</td>
        <td>${escapeHtml(p.supplierName || p.supplierCode || '—')}</td>
        <td class="muted" style="font-size:.72rem;">${date}</td>
        <td class="muted" style="font-size:.72rem;">${eta}</td>
        <td class="num">${p.lines.length}</td>
        <td class="num">${(p.total || 0).toFixed(2)} €</td>
        <td><span class="badge ${badgeClass(p.status)}">${escapeHtml(p.status)}</span></td>
        <td><div class="q-actions">
          ${p.status === 'draft' ? `<button class="btn primary" data-act="confirm" data-id="${escapeHtml(p.id)}">Confirmar</button>` : ''}
          <button class="btn ghost" data-act="edit" data-id="${escapeHtml(p.id)}">${p.status === 'draft' ? '✎' : '👁'}</button>
          ${p.status !== 'cancelled' && p.status !== 'completed'
            ? `<button class="btn ghost" data-act="cancel" data-id="${escapeHtml(p.id)}" title="Anular">✕</button>` : ''}
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;
    target.querySelectorAll('[data-act="confirm"]').forEach(b => b.addEventListener('click', () => {
      const r = PP.purchaseOrders.confirm(b.dataset.id);
      if (r.ok) PP.app.toast('ok', 'PO confirmada', `Camión ${r.truck.id} planificado.`);
      else PP.app.toast('err', 'No se pudo confirmar', r.error);
      PP.app.refreshAll();
    }));
    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.id)));
    target.querySelectorAll('[data-act="cancel"]').forEach(b => b.addEventListener('click', () => {
      if (confirm(`¿Anular ${b.dataset.id}?`)) {
        PP.purchaseOrders.cancel(b.dataset.id);
        PP.app.refreshAll();
      }
    }));
  }

  function badgeClass(status) {
    return ({ draft: 'pending', confirmed: 'optimized', 'in-transit': 'running',
              received: 'optimized', completed: 'completed', cancelled: 'error' }[status] || 'pending');
  }

  function openEditor(id) {
    const existing = id ? PP.purchaseOrders.get(id) : null;
    const readOnly = existing && existing.status !== 'draft';
    const supplierOptions = ['<option value="">— selecciona proveedor —</option>']
      .concat(PP.suppliers.all().map(s => `<option value="${s.code}" ${existing?.supplierCode === s.code ? 'selected' : ''}>${escapeHtml(s.code)} · ${escapeHtml(s.name)}</option>`)).join('');

    const linesText = (existing?.lines || []).map(l => `${l.refCode}, ${l.qty}, ${l.unitPrice || 0}, ${l.lot || ''}`).join('\n');

    PP.app.openModal({
      title: existing ? `${existing.id} · ${readOnly ? 'Solo lectura' : 'Editar'}` : 'Nueva compra',
      body: `
        <div class="row">
          <div class="field"><label>Proveedor</label>
            <select id="m-po-supp" ${readOnly ? 'disabled' : ''}>${supplierOptions}</select>
          </div>
          <div class="field"><label>ETA llegada</label>
            <input type="datetime-local" id="m-po-eta" value="${existing?.eta ? toLocalInput(existing.eta) : ''}" ${readOnly ? 'disabled' : ''}>
          </div>
        </div>
        <div class="field" style="margin-top:.6rem;">
          <label>Líneas (formato: <code>refCode, cantidad, precio, lote</code>)</label>
          <textarea id="m-po-lines" ${readOnly ? 'disabled' : ''}>${escapeHtml(linesText)}</textarea>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>Notas</label><input type="text" id="m-po-note" value="${escapeHtml(existing?.note || '')}" ${readOnly ? 'disabled' : ''}></div>
        ${readOnly ? `<div class="help warn">Solo borradores son editables. Estado actual: <b>${existing.status}</b>.</div>` : ''}
        ${existing?.truckId ? `<div class="help">Camión asociado: <code>${existing.truckId}</code></div>` : ''}
      `,
      okLabel: readOnly ? 'Cerrar' : (existing ? 'Guardar' : 'Crear borrador'),
      noSave: readOnly,
      onSave: () => {
        const supCode = document.getElementById('m-po-supp').value;
        const supplier = supCode ? PP.suppliers.byCode(supCode) : null;
        const eta = document.getElementById('m-po-eta').value;
        const lines = parseLines(document.getElementById('m-po-lines').value);
        const note = document.getElementById('m-po-note').value.trim();
        if (lines.length === 0) { PP.app.toast('warn', 'Sin líneas', ''); return false; }
        const data = {
          supplierCode: supCode || null,
          supplierName: supplier?.name || '',
          eta: eta ? new Date(eta).toISOString() : null,
          lines, note,
        };
        if (existing) PP.purchaseOrders.update(existing.id, data);
        else PP.purchaseOrders.create(data);
        PP.app.toast('ok', existing ? 'PO actualizada' : 'PO creada', '');
        PP.app.refreshAll();
        return true;
      },
    });
  }

  function parseLines(text) {
    const out = [];
    for (const line of String(text || '').split(/\r?\n/)) {
      const t = line.trim(); if (!t) continue;
      const parts = t.split(/[,;\t]/).map(p => p.trim());
      if (!parts[0]) continue;
      out.push({
        refCode: parts[0].toUpperCase(),
        qty: Math.max(0, Math.floor(Number(parts[1]) || 0)),
        unitPrice: parseFloat(parts[2]) || 0,
        lot: parts[3] || null,
      });
    }
    return out.filter(l => l.qty > 0);
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  }

  V.purchases = { init, render };
})();
