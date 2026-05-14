// PickingPro · views/reports.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let range = '30';

  function init() {
    document.getElementById('rep-range').addEventListener('change', e => { range = e.target.value; render(); });
  }

  function filterRange(history) {
    if (range === 'all') return history;
    const days = parseInt(range, 10);
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - days);
    return history.filter(h => h.completedAt && new Date(h.completedAt) >= cutoff);
  }

  function render() {
    const history = filterRange(PP.queueMgr.history());
    renderDistanceChart(history);
    renderStaffChart(history);
    renderHotspots(history);
  }

  function renderDistanceChart(history) {
    if (history.length === 0) {
      PP.charts.renderBars('#rep-distance', [], { empty: 'Sin pedidos completados en el rango seleccionado' });
      return;
    }
    const totalNaive = history.reduce((s, h) => s + (h.naive || 0), 0);
    const totalOpt = history.reduce((s, h) => s + (h.optimized || 0), 0);
    const saved = totalNaive - totalOpt;
    PP.charts.renderBars('#rep-distance', [
      { label: 'Naïve',     value: totalNaive, kind: 'alt', display: totalNaive + ' m' },
      { label: 'Optimizado', value: totalOpt,                display: totalOpt + ' m' },
      { label: 'Ahorrado',   value: saved,      kind: 'ok',  display: saved + ' m' },
    ]);
  }

  function renderStaffChart(history) {
    const staff = PP.staffMgr.list();
    const map = {};
    for (const h of history) {
      const ops = h.operators || 1;
      for (const opId of (h.assigned || [])) {
        if (!map[opId]) map[opId] = { lines: 0, orders: 0 };
        map[opId].lines += Math.round((h.lines || 0) / ops);
        map[opId].orders += 1;
      }
    }
    const items = staff.filter(s => map[s.id]).map(s => ({
      label: s.name.split(' ')[0],
      value: map[s.id].lines,
      display: `${map[s.id].lines} líneas`,
    })).sort((a, b) => b.value - a.value);
    PP.charts.renderBars('#rep-staff', items, { empty: 'Sin datos por operario' });
  }

  function renderHotspots(history) {
    const target = document.getElementById('rep-hotspots');
    const layout = PP.app.state.layout;
    const counts = new Map();
    for (const h of history) {
      // El histórico no guarda líneas individuales; aproximamos con ID/cliente
    }
    const queue = PP.queueMgr.list();
    for (const o of queue) {
      for (const line of (o.lines || [])) {
        if (!line.slot) continue;
        const k = `${line.slot.aisle}-${line.slot.ubic}-${line.slot.height}`;
        counts.set(k, (counts.get(k) || 0) + (line.qty || 1));
      }
    }
    const arr = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20);
    if (arr.length === 0) {
      target.innerHTML = `<div class="empty-state"><p>Aún no hay datos suficientes para identificar hotspots.</p></div>`;
      return;
    }
    let html = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>SKU</th><th class="num">Pasillo</th><th class="num">Bloque</th><th class="num">Solicitudes</th></tr></thead><tbody>';
    for (const [key, count] of arr) {
      const [aisle, ubic, height] = key.split('-').map(Number);
      const slot = layout.makeSlot(aisle, ubic, height);
      html += `<tr><td class="sku">${escapeHtml(layout.formatSku(slot))}</td><td class="num">${String(aisle).padStart(2,'0')}</td><td class="num">B${slot.block}</td><td class="num">${count}</td></tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  V.reports = { init, render };
})();
