// ATLAS Operations · views/production.js
// Órdenes de fabricación (Manufacturing Orders).

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let filterStatus = 'all';
  let search = '';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-mo-new').addEventListener('click', () => openEditor(null));
    document.getElementById('mo-search').addEventListener('input', e => { search = e.target.value.trim().toLowerCase(); render(); });
    document.querySelectorAll('#mo-filter .chip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('#mo-filter .chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        filterStatus = c.dataset.status;
        render();
      });
    });
  }

  function render() {
    const all = PP.manufacturingOrders.all();
    const summary = PP.manufacturingOrders.summary();

    document.getElementById('mo-stat-open').textContent = summary.open;
    document.getElementById('mo-stat-qty').textContent = summary.qtyOpen.toLocaleString('es-ES');
    document.getElementById('mo-stat-done').textContent = summary.counts.done || 0;
    document.getElementById('mo-stat-recipes').textContent = PP.bom.summary().active;

    document.getElementById('mo-cnt-all').textContent = all.length;
    document.getElementById('mo-cnt-planned').textContent = summary.counts.planned || 0;
    document.getElementById('mo-cnt-progress').textContent = (summary.counts.released || 0) + (summary.counts['in-progress'] || 0);
    document.getElementById('mo-cnt-done').textContent = summary.counts.done || 0;

    let rows = all;
    if (filterStatus !== 'all') {
      if (filterStatus === 'progress') {
        rows = rows.filter(m => m.status === 'released' || m.status === 'in-progress');
      } else {
        rows = rows.filter(m => m.status === filterStatus);
      }
    }
    if (search) rows = rows.filter(m =>
      m.id.toLowerCase().includes(search) ||
      (m.productCode || '').toLowerCase().includes(search) ||
      (m.productDesc || '').toLowerCase().includes(search));

    const target = document.getElementById('mo-list');
    if (rows.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🏭</div>
        <p>No hay órdenes de fabricación con ese filtro. <br>Crea una nueva con <b>+ Nueva orden</b>.</p></div>`;
      return;
    }

    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>ID</th><th>Producto</th><th>Descripción</th>
      <th class="num">Planificado</th><th class="num">Producido</th>
      <th>Estado</th><th>Inicio</th><th>Vencimiento</th><th></th>
    </tr></thead><tbody>`;
    for (const m of rows) {
      const start = m.startDate ? new Date(m.startDate).toLocaleDateString('es-ES') : '—';
      const due = m.dueDate ? new Date(m.dueDate).toLocaleDateString('es-ES') : '—';
      const overdue = m.dueDate && new Date(m.dueDate) < new Date() && m.status !== 'done' && m.status !== 'cancelled';
      html += `<tr>
        <td class="sku">${escapeHtml(m.id)}</td>
        <td class="sku">${escapeHtml(m.productCode)}</td>
        <td>${escapeHtml(m.productDesc || '')}</td>
        <td class="num">${m.qtyPlanned}</td>
        <td class="num">${m.qtyProduced || 0}</td>
        <td><span class="badge ${badgeClass(m.status)}">${escapeHtml(m.status)}</span></td>
        <td class="muted" style="font-size:.72rem;">${start}</td>
        <td class="muted" style="font-size:.72rem;${overdue ? 'color:var(--err);font-weight:600;' : ''}">${due}</td>
        <td><div class="q-actions">
          <button class="btn ghost" data-act="open" data-id="${escapeHtml(m.id)}" title="Ver detalle">👁</button>
          ${m.status === 'planned' ? `<button class="btn primary" data-act="release" data-id="${escapeHtml(m.id)}">Lanzar</button>` : ''}
          ${m.status === 'released' || m.status === 'in-progress' ? `<button class="btn primary" data-act="done" data-id="${escapeHtml(m.id)}">Completar</button>` : ''}
          ${m.status !== 'done' && m.status !== 'cancelled' ? `<button class="btn ghost" data-act="cancel" data-id="${escapeHtml(m.id)}" title="Cancelar">✕</button>` : ''}
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;

    target.querySelectorAll('[data-act="open"]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.id)));
    target.querySelectorAll('[data-act="release"]').forEach(b => b.addEventListener('click', () => {
      PP.manufacturingOrders.setStatus(b.dataset.id, 'released');
      PP.app.toast('ok', 'Orden lanzada', b.dataset.id);
      render();
    }));
    target.querySelectorAll('[data-act="done"]').forEach(b => b.addEventListener('click', () => completeOrder(b.dataset.id)));
    target.querySelectorAll('[data-act="cancel"]').forEach(b => b.addEventListener('click', () => {
      if (confirm(`¿Cancelar orden ${b.dataset.id}?`)) {
        PP.manufacturingOrders.setStatus(b.dataset.id, 'cancelled');
        render();
      }
    }));
  }

  function badgeClass(status) {
    return ({ planned: 'pending', released: 'optimized', 'in-progress': 'running',
              done: 'completed', cancelled: 'error' }[status] || 'pending');
  }

  function completeOrder(id) {
    const mo = PP.manufacturingOrders.get(id); if (!mo) return;
    PP.app.openModal({
      title: `Completar ${mo.id}`,
      body: `
        <div class="row">
          <div class="field"><label>Cantidad producida real</label>
            <input type="number" id="m-mo-qty" min="0" value="${mo.qtyPlanned}">
          </div>
        </div>
        <div class="help">Planificado: <b>${mo.qtyPlanned}</b> · Producto: <b>${escapeHtml(mo.productCode)}</b></div>
        <label class="checkbox" style="margin-top:.7rem;">
          <input type="checkbox" id="m-mo-consume" checked>
          <span>Descontar materiales del stock automáticamente</span>
        </label>
        <div class="help">Si activas la casilla, se descontarán las unidades calculadas en la BOM de las ubicaciones que tengan stock.</div>
      `,
      okLabel: 'Completar',
      onSave: () => {
        const qty = Math.max(0, parseInt(document.getElementById('m-mo-qty').value, 10) || 0);
        const consumeStock = document.getElementById('m-mo-consume').checked;
        PP.manufacturingOrders.setStatus(id, 'done', { qtyProduced: qty, consumeStock });
        PP.app.toast('ok', 'Orden completada', `${id} · ${qty} ${qty === 1 ? 'unidad' : 'unidades'}`);
        render();
        return true;
      }
    });
  }

  function openEditor(id) {
    const existing = id ? PP.manufacturingOrders.get(id) : null;
    PP.app.openModal({
      title: existing ? `Orden ${existing.id}` : 'Nueva orden de fabricación',
      body: `
        <div class="row">
          <div class="field"><label>Producto a fabricar *</label>
            <input type="text" id="m-mo-prod" value="${escapeHtml(existing?.productCode || '')}" placeholder="A-1234" list="mo-products-list">
            <datalist id="mo-products-list">
              ${PP.refs.all().filter(r => PP.bom.byProduct(r.code)).slice(0, 200).map(r =>
                `<option value="${escapeHtml(r.code)}">${escapeHtml(r.description || '')}</option>`).join('')}
            </datalist>
          </div>
          <div class="field"><label>Cantidad a producir *</label>
            <input type="number" id="m-mo-qty" min="1" value="${existing?.qtyPlanned || 1}">
          </div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Fecha inicio</label>
            <input type="datetime-local" id="m-mo-start" value="${toLocalInput(existing?.startDate)}">
          </div>
          <div class="field"><label>Vencimiento</label>
            <input type="datetime-local" id="m-mo-due" value="${toLocalInput(existing?.dueDate)}">
          </div>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>Notas</label>
          <input type="text" id="m-mo-notes" value="${escapeHtml(existing?.notes || '')}">
        </div>
        <div class="help" id="m-mo-bompreview" style="margin-top:.7rem;"></div>
      `,
      okLabel: existing ? 'Guardar' : 'Crear orden',
      onSave: () => {
        const productCode = document.getElementById('m-mo-prod').value.trim().toUpperCase();
        if (!productCode) { PP.app.toast('warn', 'Producto requerido', ''); return false; }
        const qtyPlanned = Math.max(1, parseInt(document.getElementById('m-mo-qty').value, 10) || 1);
        const startDate = document.getElementById('m-mo-start').value;
        const dueDate = document.getElementById('m-mo-due').value;
        const notes = document.getElementById('m-mo-notes').value.trim();
        const data = {
          productCode, qtyPlanned,
          startDate: startDate ? new Date(startDate).toISOString() : null,
          dueDate: dueDate ? new Date(dueDate).toISOString() : null,
          notes,
        };
        if (existing) PP.manufacturingOrders.update(existing.id, data);
        else {
          const r = PP.manufacturingOrders.create(data);
          if (r.error) { PP.app.toast('err', 'Error', r.error); return false; }
        }
        PP.app.toast('ok', existing ? 'Orden actualizada' : 'Orden creada', productCode);
        render();
        return true;
      }
    });
    // Preview de la BOM al teclear el producto
    const update = () => {
      const code = document.getElementById('m-mo-prod')?.value.trim().toUpperCase();
      const qty = parseInt(document.getElementById('m-mo-qty')?.value, 10) || 1;
      const preview = document.getElementById('m-mo-bompreview');
      if (!code || !preview) return;
      const r = PP.bom.explode(code, qty);
      if (!r.ok) {
        preview.innerHTML = `<span style="color:var(--warn);">⚠ Sin BOM activa para ${escapeHtml(code)}. La orden se creará sin lista de materiales.</span>`;
        return;
      }
      preview.innerHTML = `<b>Materiales necesarios:</b> ` +
        r.components.map(c => `${escapeHtml(c.refCode)}: <b>${c.qty}</b>`).join(' · ');
    };
    setTimeout(update, 100);
    document.getElementById('m-mo-prod')?.addEventListener('input', update);
    document.getElementById('m-mo-qty')?.addEventListener('input', update);
  }

  function openDetail(id) {
    const mo = PP.manufacturingOrders.get(id); if (!mo) return;
    const ref = PP.refs.byCode(mo.productCode);
    let materialsHtml = '<div class="empty-state" style="padding:1rem;"><p>Sin materiales (sin BOM aplicada).</p></div>';
    if (mo.materials && mo.materials.length > 0) {
      materialsHtml = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Material</th><th>Descripción</th><th class="num">Cantidad</th><th class="num">Stock disp.</th></tr></thead><tbody>';
      for (const m of mo.materials) {
        const r = PP.refs.byCode(m.refCode);
        const stock = PP.stock.byRef(m.refCode).reduce((s, e) => s + (e.qty || 0), 0);
        const enough = stock >= m.qty;
        materialsHtml += `<tr>
          <td class="sku">${escapeHtml(m.refCode)}</td>
          <td>${escapeHtml(r?.description || '')}</td>
          <td class="num">${m.qty}</td>
          <td class="num" style="color:${enough ? 'var(--ok)' : 'var(--err)'};font-weight:600;">${stock}</td>
        </tr>`;
      }
      materialsHtml += '</tbody></table></div>';
    }
    PP.app.openModal({
      title: `${mo.id} · ${escapeHtml(mo.productCode)}`,
      body: `
        <div class="kpi-grid" style="margin-bottom:1rem;">
          <div class="kpi-card"><div class="kpi-card-label">Estado</div><div class="kpi-card-value"><span class="badge ${badgeClass(mo.status)}">${mo.status}</span></div></div>
          <div class="kpi-card"><div class="kpi-card-label">Planificado</div><div class="kpi-card-value">${mo.qtyPlanned}</div></div>
          <div class="kpi-card"><div class="kpi-card-label">Producido</div><div class="kpi-card-value">${mo.qtyProduced || 0}</div></div>
        </div>
        <div class="row">
          <div class="field"><label>Producto</label><input type="text" value="${escapeHtml(mo.productCode)} · ${escapeHtml(ref?.description || '')}" readonly></div>
        </div>
        <div class="row" style="margin-top:.5rem;">
          <div class="field"><label>BOM aplicada</label><input type="text" value="${escapeHtml(mo.bomId || '— sin BOM —')}" readonly></div>
          <div class="field"><label>Vencimiento</label><input type="text" value="${mo.dueDate ? new Date(mo.dueDate).toLocaleString('es-ES') : '—'}" readonly></div>
        </div>
        <div class="panel-head" style="margin-top:1rem;"><div class="panel-title">Materiales requeridos</div></div>
        ${materialsHtml}
        ${mo.notes ? `<div class="help" style="margin-top:.7rem;"><b>Notas:</b> ${escapeHtml(mo.notes)}</div>` : ''}
      `,
      noSave: true,
      okLabel: 'Cerrar',
    });
  }

  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  }

  V.production = { init, render };
})();
