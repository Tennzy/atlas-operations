// PickingPro · views/dashExpeditions.js
// Dashboard del módulo Expediciones (picking de salida).
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function init() {
    document.querySelectorAll('#view-dash-expeditions [data-go]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); PP.app.go(el.dataset.go); });
    });
  }

  function render() {
    const queue = PP.queueMgr.list();
    const history = PP.queueMgr.history();
    const counts = { pending: 0, optimized: 0, running: 0 };
    for (const o of queue) counts[o.status] = (counts[o.status] || 0) + 1;
    document.getElementById('de-stat-pending').textContent = counts.pending;
    document.getElementById('de-stat-running').textContent = counts.running + counts.optimized;
    document.getElementById('de-stat-completed-today').textContent = history.filter(h => isToday(h.completedAt)).length;
    const totalLines = history.reduce((s, h) => s + (h.lines || 0), 0);
    const totalSeconds = history.reduce((s, h) => s + (h.timeSeconds || 0), 0);
    const prod = totalSeconds > 0 ? Math.round(totalLines / (totalSeconds / 3600)) : 0;
    document.getElementById('de-stat-prod').textContent = prod || '—';

    // 7 días throughput
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0,0,0,0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const dayHist = history.filter(h => h.completedAt && new Date(h.completedAt).getTime() >= d.getTime() && new Date(h.completedAt).getTime() < next.getTime());
      days.push({ label: d.toLocaleDateString('es-ES', { weekday: 'short' }).slice(0,3), value: dayHist.length });
    }
    PP.charts.renderColumns('#de-chart', days, { empty: 'Sin completados' });

    // Productividad por operario
    const staff = PP.staffMgr.list();
    const map = {};
    for (const h of history) {
      const ops = h.operators || 1;
      for (const opId of (h.assigned || [])) {
        if (!map[opId]) map[opId] = 0;
        map[opId] += Math.round((h.lines || 0) / ops);
      }
    }
    const items = staff.filter(s => map[s.id]).map(s => ({
      label: s.name.split(' ')[0],
      value: map[s.id],
      display: `${map[s.id]} líneas`,
    })).sort((a, b) => b.value - a.value);
    PP.charts.renderBars('#de-operators', items, { empty: 'Sin datos por operario' });

    // Próximos pedidos a procesar
    const upcoming = queue.slice(0, 8);
    const tu = document.getElementById('de-upcoming');
    if (upcoming.length === 0) {
      tu.innerHTML = `<div class="empty-state"><p>No hay pedidos en cola.</p></div>`;
    } else {
      let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>ID</th><th>Cliente</th><th>Líneas</th><th>Estado</th><th>Creado</th></tr></thead><tbody>`;
      for (const o of upcoming) {
        const date = new Date(o.createdAt).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        html += `<tr><td class="sku">${o.id}</td><td>${escape(o.client || '—')}</td>
                 <td class="num">${o.lines.length}</td><td><span class="badge ${o.status}">${o.status}</span></td>
                 <td class="muted">${date}</td></tr>`;
      }
      html += '</tbody></table></div>';
      tu.innerHTML = html;
    }
  }

  function isToday(iso) { if (!iso) return false; return new Date(iso).toDateString() === new Date().toDateString(); }
  function escape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  V['dash-expeditions'] = { init, render };
})();
