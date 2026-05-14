// PickingPro · views/dashboard.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function fmtTime(seconds) {
    if (!seconds) return '0s';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function render() {
    const queue = PP.queueMgr.list();
    const history = PP.queueMgr.history();
    const all = queue.concat(history.map(h => ({ ...h, status: 'completed' })));

    const completedToday = history.filter(h => isToday(h.completedAt)).length;
    const completedYesterday = history.filter(h => isYesterday(h.completedAt)).length;
    const trend = completedToday - completedYesterday;
    const trendStr = trend >= 0 ? `▲ +${trend}` : `▼ ${trend}`;
    const trendClass = trend >= 0 ? '' : 'muted';

    const linesTotal = history.reduce((s, h) => s + (h.lines || 0), 0);
    const totalNaive = history.reduce((s, h) => s + (h.naive || 0), 0);
    const totalOptim = history.reduce((s, h) => s + (h.optimized || 0), 0);
    const savings = totalNaive ? Math.round((1 - totalOptim / totalNaive) * 100) : 0;
    const speed = parseFloat(PP.persistence.get('settings', { speed: 1.2 }).speed) || 1.2;
    const timeSaved = Math.max(0, Math.round((totalNaive - totalOptim) / speed));

    const staffAll = PP.staffMgr.list();
    const staffActive = staffAll.filter(s => s.active).length;

    const totalLines = history.reduce((s, h) => s + (h.lines || 0), 0);
    const totalSeconds = history.reduce((s, h) => s + (h.timeSeconds || 0), 0);
    const prod = totalSeconds > 0 ? Math.round(totalLines / (totalSeconds / 3600)) : 0;

    document.getElementById('dash-completed').textContent = completedToday;
    const trendEl = document.getElementById('dash-completed-trend');
    trendEl.textContent = `${trendStr} vs ayer`;
    trendEl.className = `kpi-card-trend ${trendClass}`;
    document.getElementById('dash-lines').textContent = linesTotal;
    document.getElementById('dash-savings').textContent = savings || '—';
    const tsSub = document.getElementById('dash-time-saved-sub');
    if (tsSub) tsSub.textContent = `${fmtTime(timeSaved)} ahorrados`;
    document.getElementById('dash-staff').textContent = staffActive;
    document.getElementById('dash-staff-sub').textContent = `de ${staffAll.length} totales`;
    document.getElementById('dash-prod').textContent = prod || '—';

    render7Days(history);
    renderDonut(queue, history);
    renderRecent(all);
  }

  function isToday(iso) {
    if (!iso) return false;
    const d = new Date(iso);
    const t = new Date();
    return d.toDateString() === t.toDateString();
  }
  function isYesterday(iso) {
    if (!iso) return false;
    const d = new Date(iso);
    const y = new Date(); y.setDate(y.getDate() - 1);
    return d.toDateString() === y.toDateString();
  }

  function render7Days(history) {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const count = history.filter(h => {
        const ts = h.completedAt ? new Date(h.completedAt).getTime() : 0;
        return ts >= d.getTime() && ts < next.getTime();
      }).length;
      days.push({ label: d.toLocaleDateString('es-ES', { weekday: 'short' }).slice(0, 3), value: count });
    }
    PP.charts.renderColumns('#chart-7days', days, { empty: 'Sin pedidos completados todavía' });
    const total = days.reduce((s, d) => s + d.value, 0);
    document.getElementById('chart7-meta').textContent = `${total} pedidos · 7 días`;
  }

  function renderDonut(queue, history) {
    const counts = { pending: 0, optimized: 0, running: 0, completed: history.length, error: 0 };
    for (const o of queue) counts[o.status] = (counts[o.status] || 0) + 1;
    const total = Object.values(counts).reduce((s, n) => s + n, 0);
    const palette = {
      pending:  '#fbbf24',
      optimized:'#60a5fa',
      running:  '#ff6b47',
      completed:'#4ade80',
      error:    '#f87171',
    };
    const labels = {
      pending: 'Pendientes',
      optimized: 'Optimizados',
      running: 'En curso',
      completed: 'Completados',
      error: 'Con error',
    };
    const segments = Object.entries(counts)
      .filter(([, v]) => v > 0)
      .map(([k, v]) => ({ value: v, color: palette[k], label: labels[k] }));
    PP.charts.renderDonut('#donut-segments', total || 1, segments);
    document.getElementById('donut-total').textContent = total;
    const legend = document.getElementById('donut-legend');
    legend.innerHTML = segments.length === 0
      ? '<li class="muted" style="font-size:.7rem;">Sin pedidos</li>'
      : segments.map(sg => `<li>
          <span class="dot" style="background:${sg.color};"></span>
          <span class="nm">${sg.label}</span>
          <span class="vl">${sg.value}</span>
        </li>`).join('');
  }

  function renderRecent(all) {
    const target = document.getElementById('dash-recent-table');
    const recent = all.slice(0, 6);
    if (recent.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">📭</div><p>Aún no hay pedidos. Pulsa "Cargar datos demo" o "Nuevo pedido".</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>ID</th><th>Cliente</th><th>Estado</th><th class="num">Líneas</th>
      <th class="num">Naïve</th><th class="num">Óptimo</th><th class="num">Ahorro</th><th>Fecha</th>
    </tr></thead><tbody>`;
    for (const o of recent) {
      const dt = o.createdAt || o.completedAt || '';
      const dateStr = dt ? new Date(dt).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
      html += `<tr>
        <td class="sku">${escapeHtml(o.id)}</td>
        <td>${escapeHtml(o.client || '—')}</td>
        <td><span class="badge ${o.status}">${o.status}</span></td>
        <td class="num">${o.lines && o.lines.length != null ? o.lines.length : (o.lines || 0)}</td>
        <td class="num">${o.naive || '—'}</td>
        <td class="num">${o.optimized || '—'}</td>
        <td class="num">${o.savings != null ? o.savings + '%' : '—'}</td>
        <td>${dateStr}</td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;
  }

  V.dashboard = { render };
})();
