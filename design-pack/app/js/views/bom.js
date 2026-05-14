// ATLAS Operations · views/bom.js
// CRUD de recetas / BOM (Bill of Materials).

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let search = '';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-bom-new').addEventListener('click', () => openEditor(null));
    document.getElementById('bom-search').addEventListener('input', e => { search = e.target.value.trim().toLowerCase(); render(); });
  }

  function render() {
    const all = PP.bom.all();
    const summary = PP.bom.summary();

    document.getElementById('bom-stat-total').textContent = summary.total;
    document.getElementById('bom-stat-active').textContent = summary.active;
    document.getElementById('bom-stat-products').textContent = summary.products;

    let rows = all;
    if (search) {
      rows = rows.filter(b => {
        const ref = PP.refs.byCode(b.productCode);
        return (b.productCode || '').toLowerCase().includes(search) ||
               (ref?.description || '').toLowerCase().includes(search) ||
               (b.id || '').toLowerCase().includes(search);
      });
    }

    const target = document.getElementById('bom-list');
    if (rows.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">📐</div>
        <p>No hay recetas. Crea una nueva con <b>+ Nueva receta</b> para definir los materiales que componen un artículo.</p></div>`;
      return;
    }

    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>ID</th><th>Producto</th><th>Descripción</th>
      <th class="num">Yield</th><th class="num">Componentes</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const b of rows) {
      const ref = PP.refs.byCode(b.productCode);
      html += `<tr>
        <td class="sku">${escapeHtml(b.id)}</td>
        <td class="sku">${escapeHtml(b.productCode)}</td>
        <td>${escapeHtml(ref?.description || '—')}</td>
        <td class="num">${b.yieldQty}</td>
        <td class="num">${(b.components || []).length}</td>
        <td>${b.active !== false ? '<span class="badge completed">Activa</span>' : '<span class="badge error">Inactiva</span>'}</td>
        <td><div class="q-actions">
          <button class="btn ghost" data-act="edit" data-id="${escapeHtml(b.id)}">✎</button>
          <button class="btn ghost" data-act="del" data-id="${escapeHtml(b.id)}">✕</button>
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;

    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.id)));
    target.querySelectorAll('[data-act="del"]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.id;
      if (confirm(`¿Eliminar receta ${id}?`)) { PP.bom.remove(id); render(); }
    }));
  }

  function openEditor(id) {
    const existing = id ? PP.bom.get(id) : null;
    const components = existing ? existing.components.slice() : [];
    const componentsText = components.map(c => `${c.refCode}, ${c.qty}${c.scrap ? ', ' + c.scrap : ''}`).join('\n');

    PP.app.openModal({
      title: existing ? `Receta · ${existing.id}` : 'Nueva receta (BOM)',
      body: `
        <div class="row">
          <div class="field"><label>Producto terminado *</label>
            <input type="text" id="m-bom-prod" value="${escapeHtml(existing?.productCode || '')}" placeholder="A-1234" list="bom-products-list">
            <datalist id="bom-products-list">
              ${PP.refs.all().slice(0, 200).map(r => `<option value="${escapeHtml(r.code)}">${escapeHtml(r.description || '')}</option>`).join('')}
            </datalist>
          </div>
          <div class="field"><label>Yield (uds producidas/receta)</label>
            <input type="number" id="m-bom-yield" min="1" step="1" value="${existing?.yieldQty || 1}">
          </div>
        </div>
        <div class="field" style="margin-top:.6rem;">
          <label>Componentes · una línea por material: <code>refCode, cantidad[, merma_decimal]</code></label>
          <textarea id="m-bom-components" rows="6" style="min-height:120px;" placeholder="M-001, 4, 0.05&#10;M-002, 2&#10;M-003, 1.5">${escapeHtml(componentsText)}</textarea>
        </div>
        <div class="help">Ejemplo: <code>M-001, 4, 0.05</code> = 4 unidades del material M-001 con un 5% de merma adicional.</div>
        <div class="field" style="margin-top:.6rem;"><label>Notas</label>
          <input type="text" id="m-bom-notes" value="${escapeHtml(existing?.notes || '')}">
        </div>
        <label class="checkbox"><input type="checkbox" id="m-bom-active" ${existing?.active !== false ? 'checked' : ''}><span>Activa (puede usarse en órdenes)</span></label>
      `,
      okLabel: existing ? 'Guardar' : 'Crear receta',
      onSave: () => {
        const productCode = document.getElementById('m-bom-prod').value.trim().toUpperCase();
        if (!productCode) { PP.app.toast('warn', 'Producto requerido', ''); return false; }
        if (!PP.refs.byCode(productCode)) {
          if (!confirm(`El artículo ${productCode} no existe en el maestro. ¿Crear receta de todas formas?`)) return false;
        }
        const yieldQty = Math.max(1, parseInt(document.getElementById('m-bom-yield').value, 10) || 1);
        const components = parseComponents(document.getElementById('m-bom-components').value);
        if (components.length === 0) { PP.app.toast('warn', 'Sin componentes', 'Añade al menos un material.'); return false; }
        const data = {
          productCode,
          yieldQty,
          components,
          notes: document.getElementById('m-bom-notes').value.trim(),
          active: document.getElementById('m-bom-active').checked,
        };
        if (existing) PP.bom.update(existing.id, data);
        else PP.bom.create(data);
        PP.app.toast('ok', existing ? 'Receta actualizada' : 'Receta creada', productCode);
        render();
        return true;
      }
    });
  }

  function parseComponents(text) {
    const out = [];
    for (const line of String(text || '').split(/\r?\n/)) {
      const t = line.trim(); if (!t) continue;
      const parts = t.split(/[,;\t]/).map(p => p.trim());
      if (!parts[0]) continue;
      out.push({
        refCode: parts[0].toUpperCase(),
        qty: Math.max(0, parseFloat(parts[1]) || 0),
        scrap: parseFloat(parts[2]) || 0,
      });
    }
    return out.filter(c => c.qty > 0);
  }

  V.bom = { init, render };
})();
