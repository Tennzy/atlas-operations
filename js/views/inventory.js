// PickingPro · views/inventory.js
// Vista de Inventario: ubicaciones físicas + stock real (si lo hay).
// Sustituye al antiguo "Catálogo SKU".

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let cache = null;
  let filtered = null;
  let page = 1;
  let pageSize = 100;
  let search = '';
  let aisleFilter = '';
  let blockFilter = '';
  let levelFilter = ''; // '', 'floor', 'height'
  let stockFilter = ''; // '', 'occupied', 'empty'

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('inv-search').addEventListener('input', e => { search = e.target.value.trim().toLowerCase(); page = 1; applyFilters(); });
    document.getElementById('inv-aisle').addEventListener('change', e => { aisleFilter = e.target.value; page = 1; applyFilters(); });
    document.getElementById('inv-block').addEventListener('change', e => { blockFilter = e.target.value; page = 1; applyFilters(); });
    document.getElementById('inv-level').addEventListener('change', e => { levelFilter = e.target.value; page = 1; applyFilters(); });
    document.getElementById('inv-stock').addEventListener('change', e => { stockFilter = e.target.value; page = 1; applyFilters(); });
    document.getElementById('inv-page-size').addEventListener('change', e => { pageSize = parseInt(e.target.value, 10); page = 1; renderTable(); });
    document.getElementById('btn-inv-csv').addEventListener('click', exportCsv);
  }

  function buildCache() {
    cache = PP.app.state.layout.buildAllSlots();
    fillSelectors();
  }
  function invalidate() { cache = null; filtered = null; }

  function fillSelectors() {
    const cfg = PP.app.state.layout.config;
    const aisleSel = document.getElementById('inv-aisle');
    const blockSel = document.getElementById('inv-block');
    aisleSel.innerHTML = '<option value="">Todos los pasillos</option>' +
      Array.from({ length: cfg.nAisles }, (_, i) => `<option value="${i+1}">Pasillo ${String(i+1).padStart(2,'0')}</option>`).join('');
    blockSel.innerHTML = '<option value="">Todos los bloques</option>' +
      Array.from({ length: cfg.nBlocks }, (_, i) => `<option value="${i+1}">Bloque B${i+1}</option>`).join('');
  }

  function applyFilters() {
    if (!cache) buildCache();
    const layout = PP.app.state.layout;
    filtered = cache.filter(slot => {
      if (aisleFilter && slot.aisle !== parseInt(aisleFilter, 10)) return false;
      if (blockFilter && slot.block !== parseInt(blockFilter, 10)) return false;
      if (levelFilter === 'floor'  && !layout.isFloorLevel(slot.height)) return false;
      if (levelFilter === 'height' &&  layout.isFloorLevel(slot.height)) return false;
      if (stockFilter) {
        const sku = layout.formatSku(slot);
        const entry = PP.stock.getAt(sku);
        if (stockFilter === 'occupied' && (!entry || !entry.qty)) return false;
        if (stockFilter === 'empty'    && entry && entry.qty)    return false;
      }
      if (search) {
        const sku = layout.formatSku(slot).toLowerCase();
        const entry = PP.stock.getAt(sku);
        if (!sku.includes(search) && !(entry && entry.refCode && entry.refCode.toLowerCase().includes(search))) return false;
      }
      return true;
    });
    renderTable();
  }

  function render() {
    if (!cache) buildCache();
    const layout = PP.app.state.layout;
    const occ = PP.stock.occupancy(layout);
    const totalUnits = PP.stock.totalUnits();
    const refsCount = PP.refs.count();

    document.getElementById('inv-stat-locs').textContent = layout.totalLocations.toLocaleString('es-ES');
    document.getElementById('inv-stat-occ').textContent = `${occ.percent.toFixed(1)} %`;
    document.getElementById('inv-stat-units').textContent = totalUnits.toLocaleString('es-ES');
    document.getElementById('inv-stat-refs').textContent = refsCount.toLocaleString('es-ES');
    document.getElementById('inv-sub').textContent = `${occ.used.toLocaleString('es-ES')} ubicaciones ocupadas de ${occ.total.toLocaleString('es-ES')} (${occ.percent.toFixed(1)}%)`;
    applyFilters();
  }

  function renderTable() {
    const target = document.getElementById('inv-table');
    const layout = PP.app.state.layout;
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;
    const start = (page - 1) * pageSize;
    const slice = filtered.slice(start, start + pageSize);

    if (slice.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🔍</div><p>Sin resultados con esos filtros.</p></div>`;
      document.getElementById('inv-pager').innerHTML = '';
      return;
    }

    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>SKU físico</th><th>Tipo</th>
      <th class="num">Pasillo</th><th class="num">Bloque</th><th class="num">Pos</th>
      <th class="num">Prof</th><th class="num">Altura</th>
      <th>Referencia</th><th>Descripción</th>
      <th class="num">Stock</th><th>Lote</th>
    </tr></thead><tbody>`;

    for (const slot of slice) {
      const sku = layout.formatSku(slot);
      const entry = PP.stock.getAt(sku);
      const ref = entry && entry.refCode ? PP.refs.byCode(entry.refCode) : null;
      const isFloor = layout.isFloorLevel(slot.height);
      const tag = isFloor ? '<span class="badge optimized">SUELO</span>' : '<span class="badge running">ALTURA</span>';
      html += `<tr>
        <td class="sku">${escapeHtml(sku)}</td>
        <td>${tag}</td>
        <td class="num">${String(slot.aisle).padStart(2, '0')}</td>
        <td class="num">B${slot.block}</td>
        <td class="num">${String(slot.pos).padStart(2, '0')}</td>
        <td class="num">${slot.depth}</td>
        <td class="num">${String(slot.height).padStart(2, '0')}</td>
        <td class="sku">${escapeHtml(entry?.refCode || '')}</td>
        <td>${escapeHtml(ref?.description || '')}</td>
        <td class="num">${entry?.qty != null ? entry.qty : '<span class="muted">—</span>'}</td>
        <td>${escapeHtml(entry?.lot || '')}</td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;

    renderPager(total, totalPages);
  }

  function renderPager(total, totalPages) {
    const pager = document.getElementById('inv-pager');
    const start = (page - 1) * pageSize + 1;
    const end = Math.min(page * pageSize, total);
    pager.innerHTML = `
      <div>Mostrando <b>${start.toLocaleString('es-ES')}–${end.toLocaleString('es-ES')}</b> de ${total.toLocaleString('es-ES')}</div>
      <div class="pager-controls">
        <button class="pager-btn" data-act="first" ${page === 1 ? 'disabled' : ''}>«</button>
        <button class="pager-btn" data-act="prev"  ${page === 1 ? 'disabled' : ''}>‹</button>
        <span style="padding:0 .5rem;">${page} / ${totalPages}</span>
        <button class="pager-btn" data-act="next" ${page === totalPages ? 'disabled' : ''}>›</button>
        <button class="pager-btn" data-act="last" ${page === totalPages ? 'disabled' : ''}>»</button>
      </div>`;
    pager.querySelectorAll('.pager-btn').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'first') page = 1;
      else if (a === 'last') page = totalPages;
      else if (a === 'prev') page = Math.max(1, page - 1);
      else if (a === 'next') page = Math.min(totalPages, page + 1);
      renderTable();
    }));
  }

  async function exportCsv() {
    if (!cache) buildCache();
    const layout = PP.app.state.layout;
    const rows = ['SKU,Tipo,Pasillo,Bloque,Pos,Profundidad,Altura,Referencia,Descripcion,Stock,Lote'];
    for (const s of filtered) {
      const sku = layout.formatSku(s);
      const entry = PP.stock.getAt(sku);
      const ref = entry && entry.refCode ? PP.refs.byCode(entry.refCode) : null;
      const tipo = layout.isFloorLevel(s.height) ? 'SUELO' : 'ALTURA';
      const cells = [sku, tipo, s.aisle, s.block, s.pos, s.depth, s.height,
        entry?.refCode || '', (ref?.description || '').replace(/[",;\n]/g, ' '),
        entry?.qty || 0, entry?.lot || ''];
      rows.push(cells.join(','));
    }
    const csv = rows.join('\n');
    const fname = `inventario-${new Date().toISOString().slice(0,10)}.csv`;
    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.saveFile({ suggestedName: fname, filters: [{ name: 'CSV', extensions: ['csv'] }], content: '﻿' + csv });
      if (r.ok) PP.app.toast('ok', 'Inventario exportado', r.path);
      else if (!r.canceled) PP.app.toast('err', 'Error', r.error || '');
    } else {
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  V.inventory = { init, render, invalidate };
})();
