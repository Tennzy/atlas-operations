// PickingPro · views/dashReception.js
// Dashboard del módulo Entradas (Recepción).
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function init() {
    document.querySelectorAll('#view-dash-reception [data-go]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); PP.app.go(el.dataset.go); });
    });
  }

  function render() {
    const trucks = PP.trucks.all();
    const summary = PP.trucks.summary();
    document.getElementById('dr-stat-pending').textContent = summary.counts.scheduled || 0;
    document.getElementById('dr-stat-received').textContent = summary.counts.received || 0;
    document.getElementById('dr-stat-placed').textContent = summary.counts.placed || 0;

    // Próximas llegadas
    const upcoming = trucks
      .filter(t => t.status !== 'placed' && t.status !== 'cancelled')
      .sort((a, b) => new Date(a.eta) - new Date(b.eta))
      .slice(0, 8);
    const tu = document.getElementById('dr-upcoming');
    if (upcoming.length === 0) {
      tu.innerHTML = `<div class="empty-state"><p>No hay camiones planificados.</p></div>`;
    } else {
      let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>ID</th><th>Proveedor</th><th>ETA</th><th class="num">Líneas</th><th>Estado</th></tr></thead><tbody>`;
      for (const t of upcoming) {
        const eta = new Date(t.eta).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        html += `<tr><td class="sku">${t.id}</td><td>${escape(t.supplier || '—')}</td><td class="muted">${eta}</td>
                 <td class="num">${(t.lines || []).length}</td><td><span class="badge ${badgeClass(t.status)}">${t.status}</span></td></tr>`;
      }
      html += '</tbody></table></div>';
      tu.innerHTML = html;
    }

    // Movimientos de entrada de los últimos 30 días por día
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const ms = PP.movements.all().filter(m => m.type === 'in' &&
        new Date(m.ts).getTime() >= d.getTime() && new Date(m.ts).getTime() < next.getTime());
      days.push({ label: d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }).slice(0, 5),
                  value: ms.reduce((s, m) => s + m.qty, 0) });
    }
    PP.charts.renderColumns('#dr-chart', days, { empty: 'Sin entradas registradas' });

    // Top proveedores por volumen recibido
    const map = new Map();
    for (const m of PP.movements.all()) {
      if (m.type !== 'in' || !m.truckId) continue;
      const t = PP.trucks.all().find(tr => tr.id === m.truckId);
      const key = t ? (t.supplier || 'Sin proveedor') : 'Sin proveedor';
      map.set(key, (map.get(key) || 0) + m.qty);
    }
    const top = Array.from(map.entries()).sort((a,b) => b[1]-a[1]).slice(0, 8)
      .map(([k, v]) => ({ label: k, value: v, display: v + ' uds' }));
    PP.charts.renderBars('#dr-suppliers', top, { empty: 'Sin movimientos de entrada' });
  }

  function escape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function badgeClass(s) {
    return ({ scheduled: 'pending', received: 'optimized', placed: 'completed', cancelled: 'error' }[s] || 'pending');
  }

  V['dash-reception'] = { init, render };
})();
