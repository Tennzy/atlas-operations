// PickingPro · views/queue.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let currentFilter = 'all';
  let currentSearch = '';

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.querySelectorAll('#filter-status .chip').forEach(btn => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.status;
        document.querySelectorAll('#filter-status .chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        render();
      });
    });
    const search = document.getElementById('queue-search');
    search.addEventListener('input', () => { currentSearch = search.value.trim().toLowerCase(); render(); });

    document.getElementById('btn-import-order').addEventListener('click', () => PP.app.openImportModal());
    document.getElementById('btn-manual-order').addEventListener('click', () => PP.app.openManualModal());
    document.getElementById('btn-random-bulk').addEventListener('click', () => PP.app.generateBulkDemo(5));
  }

  function render() {
    const all = PP.queueMgr.list();
    const counts = { all: all.length, pending: 0, optimized: 0, running: 0, completed: 0 };
    for (const o of all) counts[o.status] = (counts[o.status] || 0) + 1;
    const histCount = PP.queueMgr.history().length;
    counts.completed += histCount;

    document.getElementById('cnt-all').textContent = counts.all + histCount;
    document.getElementById('cnt-pending').textContent = counts.pending;
    document.getElementById('cnt-optimized').textContent = counts.optimized + counts.running;
    document.getElementById('cnt-completed').textContent = counts.completed;
    const sb = document.getElementById('badge-queue');
    if (sb) sb.textContent = counts.pending + counts.optimized + counts.running;

    const list = document.getElementById('queue-list');
    let rows = all.slice();
    if (currentFilter === 'completed') {
      const hist = PP.queueMgr.history().map(h => ({ ...h, status: 'completed', lines: { length: h.lines } }));
      rows = hist;
    } else if (currentFilter === 'optimized') {
      rows = rows.filter(o => o.status === 'optimized' || o.status === 'running');
    } else if (currentFilter !== 'all') {
      rows = rows.filter(o => o.status === currentFilter);
    } else {
      const hist = PP.queueMgr.history().map(h => ({ ...h, status: 'completed', lines: { length: h.lines } }));
      rows = rows.concat(hist);
    }
    if (currentSearch) {
      rows = rows.filter(o =>
        o.id.toLowerCase().includes(currentSearch) ||
        (o.client || '').toLowerCase().includes(currentSearch));
    }

    if (rows.length === 0) {
      list.innerHTML = `<div class="empty-state"><div class="glyph">📦</div><p>No hay pedidos en este filtro.</p></div>`;
      return;
    }

    let html = `<div class="queue-row head">
      <div>ID</div><div>Cliente / Origen</div><div>Estado</div><div>Líneas</div>
      <div>Distancia</div><div>Ahorro</div><div>Creado</div><div>Acciones</div>
    </div>`;

    for (const o of rows) {
      const linesN = o.lines && o.lines.length != null ? o.lines.length : (o.lines || 0);
      const dt = o.createdAt || o.completedAt || '';
      const dateStr = dt ? new Date(dt).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
      const isHist = !o.createdAt && o.completedAt;
      html += `<div class="queue-row" data-id="${escapeHtml(o.id)}">
        <div class="q-id">${escapeHtml(o.id)}</div>
        <div class="q-cli">${escapeHtml(o.client || '—')}<small>${escapeHtml(o.source || (isHist ? 'completado' : 'manual'))}</small></div>
        <div><span class="badge ${o.status}">${o.status}</span></div>
        <div class="q-id">${linesN}</div>
        <div class="q-id">${o.optimized != null ? o.optimized + 'm' : '—'}</div>
        <div class="q-id">${o.savings != null ? o.savings + '%' : '—'}</div>
        <div class="q-id" style="color:var(--text-mut);">${dateStr}</div>
        <div class="q-actions">${isHist ? '' : `
          <button class="btn primary" data-act="open" data-id="${escapeHtml(o.id)}">Abrir</button>
          <button class="btn ghost" data-act="del" data-id="${escapeHtml(o.id)}" title="Eliminar">✕</button>
        `}</div>
      </div>`;
    }

    list.innerHTML = html;

    list.querySelectorAll('[data-act="open"]').forEach(b => {
      b.addEventListener('click', () => PP.app.openOrderInWarehouse(b.dataset.id));
    });
    list.querySelectorAll('[data-act="del"]').forEach(b => {
      b.addEventListener('click', () => {
        if (confirm(`¿Eliminar pedido ${b.dataset.id}?`)) {
          PP.queueMgr.remove(b.dataset.id);
          PP.app.refreshAll();
        }
      });
    });
  }

  V.queue = { init, render };
})();
