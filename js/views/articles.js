// ATLAS Operations · views/articles.js
// CRUD del maestro de artículos (referencias). Permite crear, editar, buscar
// y eliminar artículos sin necesidad de importar Excel.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let search = '';
  let familyFilter = '';
  let activeFilter = '';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-art-new').addEventListener('click', () => openEditor(null));
    document.getElementById('art-search').addEventListener('input', e => { search = e.target.value.trim().toLowerCase(); render(); });
    document.getElementById('art-family').addEventListener('change', e => { familyFilter = e.target.value; render(); });
    document.getElementById('art-active').addEventListener('change', e => { activeFilter = e.target.value; render(); });
    document.getElementById('btn-art-imp').addEventListener('click', () => PP.app.go('imports'));
    document.getElementById('btn-art-csv').addEventListener('click', exportCsv);
  }

  function render() {
    const all = PP.refs.all();

    // KPIs
    document.getElementById('art-stat-total').textContent = all.length.toLocaleString('es-ES');
    document.getElementById('art-stat-active').textContent = all.filter(r => r.active !== false).length.toLocaleString('es-ES');
    const families = new Set(all.map(r => r.family).filter(Boolean));
    document.getElementById('art-stat-families').textContent = families.size;
    const withStock = new Set(PP.stock.all().map(s => s.refCode).filter(Boolean));
    const refsWithStock = all.filter(r => withStock.has(r.code.toUpperCase())).length;
    document.getElementById('art-stat-stocked').textContent = refsWithStock.toLocaleString('es-ES');

    // Selector de familias
    const famSel = document.getElementById('art-family');
    if (famSel.options.length <= 1) {
      famSel.innerHTML = '<option value="">Todas las familias</option>' +
        Array.from(families).sort().map(f => `<option value="${escapeHtml(f)}">${escapeHtml(f)}</option>`).join('');
    }

    // Filtros
    let rows = all;
    if (familyFilter) rows = rows.filter(r => r.family === familyFilter);
    if (activeFilter === 'active') rows = rows.filter(r => r.active !== false);
    if (activeFilter === 'inactive') rows = rows.filter(r => r.active === false);
    if (search) rows = PP.refs.search(search);

    const target = document.getElementById('articles-list');
    if (rows.length === 0) {
      const subject = (search || familyFilter || activeFilter)
        ? 'No hay artículos con esos filtros.'
        : 'Aún no hay artículos. Crea uno nuevo o impórtalos desde Excel.';
      target.innerHTML = `<div class="empty-state"><div class="glyph">🏷️</div><p>${subject}</p></div>`;
      return;
    }

    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Código</th><th>Descripción</th><th>Familia</th>
      <th>UM</th><th class="num">Uds/caja</th><th class="num">Cajas/palet</th>
      <th class="num">Peso (kg)</th><th>EAN</th><th>Stock</th><th>Estado</th><th></th>
    </tr></thead><tbody>`;
    for (const r of rows.slice(0, 500)) {
      const inStock = withStock.has((r.code || '').toUpperCase());
      html += `<tr>
        <td class="sku">${escapeHtml(r.code)}</td>
        <td>${escapeHtml(r.description || '')}</td>
        <td>${escapeHtml(r.family || '')}</td>
        <td>${escapeHtml(r.uom || '')}</td>
        <td class="num">${r.unitsPerBox != null ? r.unitsPerBox : ''}</td>
        <td class="num">${r.boxesPerPallet != null ? r.boxesPerPallet : ''}</td>
        <td class="num">${r.weightKg != null ? r.weightKg : ''}</td>
        <td class="sku" style="font-size:.7rem;">${escapeHtml(r.barcode || '')}</td>
        <td>${inStock ? '<span class="badge completed">Sí</span>' : '<span class="badge pending">—</span>'}</td>
        <td>${r.active !== false ? '<span class="badge completed">Activo</span>' : '<span class="badge error">Inactivo</span>'}</td>
        <td><div class="q-actions">
          <button class="btn ghost" data-act="edit" data-c="${escapeHtml(r.code)}">✎</button>
          <button class="btn ghost" data-act="del"  data-c="${escapeHtml(r.code)}">✕</button>
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    if (rows.length > 500) html += `<div class="help">Mostrando los primeros 500 de ${rows.length}. Filtra para ver el resto.</div>`;
    target.innerHTML = html;

    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.c)));
    target.querySelectorAll('[data-act="del"]').forEach(b => b.addEventListener('click', () => {
      const code = b.dataset.c;
      const ref = PP.refs.byCode(code);
      const stock = PP.stock.byRef(code);
      if (stock.length > 0) {
        if (!confirm(`El artículo ${code} tiene stock en ${stock.length} ubicación(es). ¿Eliminar de todas formas?`)) return;
      } else {
        if (!confirm(`¿Eliminar artículo ${code}${ref?.description ? ' · ' + ref.description : ''}?`)) return;
      }
      PP.refs.remove(code);
      render();
    }));
  }

  function openEditor(code) {
    const existing = code ? PP.refs.byCode(code) : null;
    PP.app.openModal({
      title: existing ? `Artículo · ${existing.code}` : 'Nuevo artículo',
      body: `
        <div class="row">
          <div class="field"><label>Código *</label>
            <input type="text" id="m-art-code" value="${escapeHtml(existing?.code || '')}" ${existing ? 'disabled' : ''} placeholder="A-1234">
          </div>
          <div class="field"><label>EAN / Barcode</label>
            <input type="text" id="m-art-bar" value="${escapeHtml(existing?.barcode || '')}" placeholder="8412345000123">
          </div>
        </div>
        <div class="field" style="margin-top:.6rem;">
          <label>Descripción *</label>
          <input type="text" id="m-art-desc" value="${escapeHtml(existing?.description || '')}" placeholder="Tornillo M8x40 zinc">
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Familia</label>
            <input type="text" id="m-art-fam" value="${escapeHtml(existing?.family || '')}" placeholder="Tornillería" list="art-families-list">
            <datalist id="art-families-list">
              ${Array.from(new Set(PP.refs.all().map(r => r.family).filter(Boolean))).sort().map(f => `<option value="${escapeHtml(f)}">`).join('')}
            </datalist>
          </div>
          <div class="field"><label>Unidad medida (UM)</label>
            <input type="text" id="m-art-uom" value="${escapeHtml(existing?.uom || 'UN')}" maxlength="6">
          </div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Uds/caja</label>
            <input type="number" id="m-art-upb" min="0" step="1" value="${existing?.unitsPerBox != null ? existing.unitsPerBox : ''}">
          </div>
          <div class="field"><label>Cajas/palet</label>
            <input type="number" id="m-art-bpp" min="0" step="1" value="${existing?.boxesPerPallet != null ? existing.boxesPerPallet : ''}">
          </div>
          <div class="field"><label>Peso (kg)</label>
            <input type="number" id="m-art-weight" min="0" step="0.001" value="${existing?.weightKg != null ? existing.weightKg : ''}">
          </div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Estado</label>
            <select id="m-art-active">
              <option value="1" ${existing?.active !== false ? 'selected' : ''}>Activo</option>
              <option value="0" ${existing?.active === false ? 'selected' : ''}>Inactivo</option>
            </select>
          </div>
        </div>
        ${existing ? '' : '<div class="help">El código no se puede modificar después de crear el artículo. Asegúrate de usar el mismo formato que tu ERP (Spyro u otros).</div>'}
      `,
      okLabel: existing ? 'Guardar cambios' : 'Crear artículo',
      onSave: () => {
        const code = (document.getElementById('m-art-code').value || existing?.code || '').trim();
        if (!code) { PP.app.toast('warn', 'Código requerido', ''); return false; }
        const description = document.getElementById('m-art-desc').value.trim();
        if (!description) { PP.app.toast('warn', 'Descripción requerida', ''); return false; }
        const data = {
          code,
          description,
          family: document.getElementById('m-art-fam').value.trim(),
          uom: document.getElementById('m-art-uom').value.trim().toUpperCase() || 'UN',
          unitsPerBox: parseFloat(document.getElementById('m-art-upb').value) || null,
          boxesPerPallet: parseFloat(document.getElementById('m-art-bpp').value) || null,
          weightKg: parseFloat(document.getElementById('m-art-weight').value) || null,
          barcode: document.getElementById('m-art-bar').value.trim(),
          active: document.getElementById('m-art-active').value === '1',
        };
        if (!existing && PP.refs.byCode(code)) {
          PP.app.toast('warn', 'Código duplicado', `Ya existe el artículo ${code}.`);
          return false;
        }
        PP.refs.upsert(data);
        PP.app.toast('ok', existing ? 'Artículo actualizado' : 'Artículo creado', code);
        render();
        return true;
      }
    });
  }

  async function exportCsv() {
    const rows = ['Codigo,Descripcion,Familia,UM,UnidadesPorCaja,CajasPorPalet,PesoKg,Barcode,Activo'];
    for (const r of PP.refs.all()) {
      rows.push([
        r.code, (r.description || '').replace(/[",;\n]/g, ' '),
        (r.family || '').replace(/[",;\n]/g, ' '),
        r.uom || '', r.unitsPerBox || '', r.boxesPerPallet || '',
        r.weightKg || '', r.barcode || '',
        r.active === false ? '0' : '1',
      ].join(','));
    }
    const csv = rows.join('\n');
    const fname = `articulos-${new Date().toISOString().slice(0,10)}.csv`;
    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.saveFile({ suggestedName: fname, filters: [{ name: 'CSV', extensions: ['csv'] }], content: '﻿' + csv });
      if (r.ok) PP.app.toast('ok', 'Artículos exportados', r.path);
      else if (!r.canceled) PP.app.toast('err', 'Error', r.error || '');
    } else {
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  V.articles = { init, render };
})();
