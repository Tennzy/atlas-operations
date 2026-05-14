// PickingPro · views/customers.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-cust-new').addEventListener('click', () => openEditor(null));
    document.getElementById('cust-search').addEventListener('input', render);
  }

  function render() {
    const q = document.getElementById('cust-search')?.value || '';
    const list = q ? PP.customers.search(q) : PP.customers.all();
    document.getElementById('cust-stat-total').textContent = PP.customers.count();
    document.getElementById('cust-stat-active').textContent = PP.customers.all().filter(c => c.active !== false).length;
    const target = document.getElementById('customers-list');
    if (list.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🧑‍💼</div><p>No hay clientes con ese filtro.</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Código</th><th>Nombre</th><th>CIF</th><th>Ciudad</th>
      <th>Contacto</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const c of list) {
      html += `<tr>
        <td class="sku">${escapeHtml(c.code)}</td>
        <td><b>${escapeHtml(c.name)}</b></td>
        <td>${escapeHtml(c.cif || '')}</td>
        <td>${escapeHtml(c.city || '')}</td>
        <td>${escapeHtml(c.contact || c.email || '')}</td>
        <td>${c.active !== false ? '<span class="badge completed">Activo</span>' : '<span class="badge error">Inactivo</span>'}</td>
        <td><div class="q-actions">
          <button class="btn ghost" data-act="edit" data-c="${escapeHtml(c.code)}">✎</button>
          <button class="btn ghost" data-act="del"  data-c="${escapeHtml(c.code)}">✕</button>
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;
    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.c)));
    target.querySelectorAll('[data-act="del"]').forEach(b => b.addEventListener('click', () => {
      const c = b.dataset.c;
      if (confirm(`¿Eliminar cliente ${c}?`)) { PP.customers.remove(c); render(); }
    }));
  }

  function openEditor(code) {
    const existing = code ? PP.customers.byCode(code) : null;
    PP.app.openModal({
      title: existing ? `Cliente · ${existing.code}` : 'Nuevo cliente',
      body: `
        <div class="row">
          <div class="field"><label>Nombre</label><input type="text" id="m-c-name" value="${escapeHtml(existing?.name || '')}"></div>
          <div class="field"><label>CIF</label><input type="text" id="m-c-cif" value="${escapeHtml(existing?.cif || '')}"></div>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>Dirección</label><input type="text" id="m-c-addr" value="${escapeHtml(existing?.address || '')}"></div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Ciudad</label><input type="text" id="m-c-city" value="${escapeHtml(existing?.city || '')}"></div>
          <div class="field"><label>Teléfono</label><input type="text" id="m-c-phone" value="${escapeHtml(existing?.phone || '')}"></div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Contacto</label><input type="text" id="m-c-contact" value="${escapeHtml(existing?.contact || '')}"></div>
          <div class="field"><label>Email</label><input type="text" id="m-c-email" value="${escapeHtml(existing?.email || '')}"></div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Forma pago</label><input type="text" id="m-c-pay" value="${escapeHtml(existing?.paymentTerms || '30 días')}"></div>
          <div class="field"><label>Estado</label>
            <select id="m-c-active">
              <option value="1" ${existing?.active !== false ? 'selected' : ''}>Activo</option>
              <option value="0" ${existing?.active === false ? 'selected' : ''}>Inactivo</option>
            </select>
          </div>
        </div>
      `,
      okLabel: existing ? 'Guardar' : 'Crear',
      onSave: () => {
        const data = {
          code: existing?.code,
          name: document.getElementById('m-c-name').value.trim(),
          cif: document.getElementById('m-c-cif').value.trim(),
          address: document.getElementById('m-c-addr').value.trim(),
          city: document.getElementById('m-c-city').value.trim(),
          phone: document.getElementById('m-c-phone').value.trim(),
          contact: document.getElementById('m-c-contact').value.trim(),
          email: document.getElementById('m-c-email').value.trim(),
          paymentTerms: document.getElementById('m-c-pay').value.trim(),
          active: document.getElementById('m-c-active').value === '1',
        };
        if (!data.name) { PP.app.toast('warn', 'Nombre requerido', ''); return false; }
        const r = PP.customers.upsert(data);
        PP.app.toast('ok', existing ? 'Cliente actualizado' : 'Cliente creado', r.code);
        render();
        return true;
      },
    });
  }

  V.customers = { init, render };
})();
