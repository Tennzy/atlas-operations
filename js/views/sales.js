// PickingPro · views/sales.js
// Pedidos de venta. Crear borrador → Confirmar (genera pedido en cola de picking) → ...

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let filterStatus = 'all';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-so-new').addEventListener('click', () => openEditor(null));
    document.getElementById('so-search').addEventListener('input', render);
    document.querySelectorAll('#so-filter .chip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('#so-filter .chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        filterStatus = c.dataset.status;
        render();
      });
    });
  }

  function render() {
    const all = PP.salesOrders.all();
    const counts = { all: all.length, draft: 0, confirmed: 0, 'in-picking': 0, shipped: 0, completed: 0, cancelled: 0 };
    for (const p of all) counts[p.status] = (counts[p.status] || 0) + 1;
    document.getElementById('so-cnt-all').textContent = counts.all;
    document.getElementById('so-cnt-draft').textContent = counts.draft;
    document.getElementById('so-cnt-confirmed').textContent = counts.confirmed;
    document.getElementById('so-cnt-completed').textContent = counts.completed;

    const summary = PP.salesOrders.summary();
    document.getElementById('so-stat-total').textContent = summary.total;
    document.getElementById('so-stat-open').textContent = summary.openTotal.toFixed(2);
    document.getElementById('so-stat-customers').textContent = PP.customers.count();
    document.getElementById('so-stat-pending').textContent = (counts.draft + counts.confirmed + counts['in-picking']);

    const q = (document.getElementById('so-search')?.value || '').toLowerCase();
    let rows = all;
    if (filterStatus !== 'all') rows = rows.filter(p => p.status === filterStatus);
    if (q) rows = rows.filter(p =>
      p.id.toLowerCase().includes(q) ||
      (p.customerName || '').toLowerCase().includes(q));

    const target = document.getElementById('so-list');
    if (rows.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">📋</div><p>No hay pedidos de venta con ese filtro.</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>ID</th><th>Cliente</th><th>Fecha</th><th>Entrega</th>
      <th class="num">Líneas</th><th class="num">Importe</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const p of rows) {
      const date = new Date(p.orderDate).toLocaleDateString('es-ES');
      const dlv = p.requestedDelivery ? new Date(p.requestedDelivery).toLocaleDateString('es-ES') : '—';
      html += `<tr>
        <td class="sku">${escapeHtml(p.id)}</td>
        <td>${escapeHtml(p.customerName || p.customerCode || '—')}</td>
        <td class="muted" style="font-size:.72rem;">${date}</td>
        <td class="muted" style="font-size:.72rem;">${dlv}</td>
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
    target.querySelectorAll('[data-act="confirm"]').forEach(b => b.addEventListener('click', () => confirmSO(b.dataset.id)));
    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.id)));
    target.querySelectorAll('[data-act="cancel"]').forEach(b => b.addEventListener('click', () => {
      if (confirm(`¿Anular ${b.dataset.id}?`)) {
        PP.salesOrders.cancel(b.dataset.id);
        PP.app.refreshAll();
      }
    }));
  }

  function confirmSO(id) {
    const r = PP.salesOrders.confirm(id);
    if (r.ok) {
      PP.app.toast('ok', 'SO confirmada', `Pedido picking ${r.order.id} en cola${r.errors?.length ? ` · ${r.errors.length} líneas con error` : ''}`);
      PP.app.refreshAll();
      return;
    }
    if (r.error === 'stock-short') {
      // Mostrar modal con detalle de faltantes
      const rows = r.shortages.map(s =>
        `<tr><td class="sku">${escapeHtml(s.refCode || '—')}</td>
             <td class="num">${s.qty}</td>
             <td class="num">${s.available}</td>
             <td class="num" style="color:var(--err);font-weight:600;">-${s.short}</td></tr>`).join('');
      PP.app.openModal({
        title: `Stock insuficiente · ${id}`,
        body: `
          <p style="font-size:var(--fs-sm);color:var(--text-2);line-height:1.55;">
            Hay <b>${r.shortages.length}</b> línea${r.shortages.length === 1 ? '' : 's'} sin stock suficiente.
            Si confirmas igualmente, el pedido entrará en la cola de picking pero no podrá completarse hasta reponer.
          </p>
          <div class="tbl-wrap" style="margin-top:.8rem;">
            <table class="tbl"><thead><tr>
              <th>Referencia</th><th class="num">Necesario</th><th class="num">Disponible</th><th class="num">Falta</th>
            </tr></thead><tbody>${rows}</tbody></table>
          </div>
        `,
        okLabel: 'Confirmar igualmente',
        onSave: () => {
          const f = PP.salesOrders.confirm(id, { force: true });
          if (f.ok) {
            PP.app.toast('warn', 'SO confirmada con stock insuficiente', `${id} esperará a reponer`);
            PP.app.refreshAll();
            return true;
          }
          PP.app.toast('err', 'Error', f.error || '');
          return false;
        }
      });
      return;
    }
    PP.app.toast('err', 'No se pudo confirmar', r.error);
  }

  function badgeClass(status) {
    return ({ draft: 'pending', confirmed: 'optimized', 'in-picking': 'running',
              shipped: 'optimized', completed: 'completed', cancelled: 'error' }[status] || 'pending');
  }

  function openEditor(id) {
    const existing = id ? PP.salesOrders.get(id) : null;
    const readOnly = existing && existing.status !== 'draft';
    const customerOptions = ['<option value="">— selecciona cliente —</option>']
      .concat(PP.customers.all().map(c => `<option value="${c.code}" ${existing?.customerCode === c.code ? 'selected' : ''}>${escapeHtml(c.code)} · ${escapeHtml(c.name)}</option>`)).join('');
    const linesText = (existing?.lines || []).map(l => `${l.refCode || l.sku || ''}, ${l.qty}, ${l.unitPrice || 0}`).join('\n');

    PP.app.openModal({
      title: existing ? `${existing.id} · ${readOnly ? 'Solo lectura' : 'Editar'}` : 'Nueva venta',
      body: `
        <div class="row">
          <div class="field"><label>Cliente</label>
            <select id="m-so-cust" ${readOnly ? 'disabled' : ''}>${customerOptions}</select>
          </div>
          <div class="field"><label>Entrega solicitada</label>
            <input type="datetime-local" id="m-so-dlv" value="${existing?.requestedDelivery ? toLocalInput(existing.requestedDelivery) : ''}" ${readOnly ? 'disabled' : ''}>
          </div>
        </div>
        <div class="field" style="margin-top:.6rem;">
          <label>Líneas (formato: <code>refCode_o_SKU, cantidad, precio</code>)</label>
          <textarea id="m-so-lines" ${readOnly ? 'disabled' : ''}>${escapeHtml(linesText)}</textarea>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>Notas</label><input type="text" id="m-so-note" value="${escapeHtml(existing?.note || '')}" ${readOnly ? 'disabled' : ''}></div>
        ${readOnly ? `<div class="help warn">Solo borradores son editables. Estado actual: <b>${existing.status}</b>.</div>` : ''}
        ${existing?.pickOrderId ? `<div class="help">Pedido de picking generado: <code>${existing.pickOrderId}</code></div>` : ''}
      `,
      okLabel: readOnly ? 'Cerrar' : (existing ? 'Guardar' : 'Crear borrador'),
      noSave: readOnly,
      onSave: () => {
        const cstCode = document.getElementById('m-so-cust').value;
        const customer = cstCode ? PP.customers.byCode(cstCode) : null;
        const dlv = document.getElementById('m-so-dlv').value;
        const lines = parseLines(document.getElementById('m-so-lines').value);
        const note = document.getElementById('m-so-note').value.trim();
        if (lines.length === 0) { PP.app.toast('warn', 'Sin líneas', ''); return false; }
        const data = {
          customerCode: cstCode || null,
          customerName: customer?.name || '',
          requestedDelivery: dlv ? new Date(dlv).toISOString() : null,
          lines, note,
        };
        if (existing) PP.salesOrders.update(existing.id, data);
        else PP.salesOrders.create(data);
        PP.app.toast('ok', existing ? 'SO actualizada' : 'SO creada', '');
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
      const code = parts[0].toUpperCase();
      // Si parece SKU físico, lo guardamos como sku, si no como refCode
      const isSkuPhys = /^(PS|PK)[-_.]\d/i.test(code);
      out.push({
        [isSkuPhys ? 'sku' : 'refCode']: code,
        qty: Math.max(0, Math.floor(Number(parts[1]) || 0)),
        unitPrice: parseFloat(parts[2]) || 0,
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

  V.sales = { init, render };
})();
