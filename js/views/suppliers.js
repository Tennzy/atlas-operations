// PickingPro · views/suppliers.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-supp-new').addEventListener('click', () => openEditor(null));
    document.getElementById('supp-search').addEventListener('input', render);
  }

  function render() {
    const q = document.getElementById('supp-search')?.value || '';
    const list = q ? PP.suppliers.search(q) : PP.suppliers.all();
    document.getElementById('supp-stat-total').textContent = PP.suppliers.count();
    document.getElementById('supp-stat-active').textContent = PP.suppliers.all().filter(c => c.active !== false).length;
    const target = document.getElementById('suppliers-list');
    if (list.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🏭</div><p>No hay proveedores con ese filtro.</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Código</th><th>Nombre</th><th>CIF</th><th>Ciudad</th>
      <th>Contacto</th><th class="num">Plazo</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const c of list) {
      html += `<tr>
        <td class="sku">${escapeHtml(c.code)}</td>
        <td><b>${escapeHtml(c.name)}</b></td>
        <td>${escapeHtml(c.cif || '')}</td>
        <td>${escapeHtml(c.city || '')}</td>
        <td>${escapeHtml(c.contact || c.email || '')}</td>
        <td class="num">${c.leadTimeDays || 0} d</td>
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
      if (confirm(`¿Eliminar proveedor ${c}?`)) { PP.suppliers.remove(c); render(); }
    }));
  }

  function openEditor(code) {
    const existing = code ? PP.suppliers.byCode(code) : null;
    PP.app.openModal({
      title: existing ? `Proveedor · ${existing.code}` : 'Nuevo proveedor',
      body: `
        <div class="row">
          <div class="field"><label>Nombre</label><input type="text" id="m-s-name" value="${escapeHtml(existing?.name || '')}"></div>
          <div class="field"><label>CIF</label><input type="text" id="m-s-cif" value="${escapeHtml(existing?.cif || '')}"></div>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>Dirección</label><input type="text" id="m-s-addr" value="${escapeHtml(existing?.address || '')}"></div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Ciudad</label><input type="text" id="m-s-city" value="${escapeHtml(existing?.city || '')}"></div>
          <div class="field"><label>Teléfono</label><input type="text" id="m-s-phone" value="${escapeHtml(existing?.phone || '')}"></div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Contacto</label><input type="text" id="m-s-contact" value="${escapeHtml(existing?.contact || '')}"></div>
          <div class="field"><label>Email</label><input type="text" id="m-s-email" value="${escapeHtml(existing?.email || '')}"></div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Plazo entrega (días)</label><input type="number" id="m-s-lead" min="0" max="365" value="${existing?.leadTimeDays || 7}"></div>
          <div class="field"><label>Estado</label>
            <select id="m-s-active">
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
          name: document.getElementById('m-s-name').value.trim(),
          cif: document.getElementById('m-s-cif').value.trim(),
          address: document.getElementById('m-s-addr').value.trim(),
          city: document.getElementById('m-s-city').value.trim(),
          phone: document.getElementById('m-s-phone').value.trim(),
          contact: document.getElementById('m-s-contact').value.trim(),
          email: document.getElementById('m-s-email').value.trim(),
          leadTimeDays: parseInt(document.getElementById('m-s-lead').value, 10) || 7,
          active: document.getElementById('m-s-active').value === '1',
        };
        if (!data.name) { PP.app.toast('warn', 'Nombre requerido', ''); return false; }
        const r = PP.suppliers.upsert(data);
        PP.app.toast('ok', existing ? 'Proveedor actualizado' : 'Proveedor creado', r.code);
        render();
        return true;
      },
    });
  }

  V.suppliers = { init, render };
})();
