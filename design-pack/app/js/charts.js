// PickingPro · charts.js
// Gráficas en CSS puro (sin Chart.js para mantener bundle pequeño y offline-first).
//
// Expone:  window.PP.charts = { renderBars, renderColumns, renderDonut }

(function () {
  const PP = (window.PP = window.PP || {});

  function renderBars(target, items, opts = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    const max = items.reduce((m, it) => Math.max(m, it.value), 0) || 1;
    el.classList.add('bar-chart');
    el.classList.remove('cols');
    el.innerHTML = items.map(it => {
      const pct = (it.value / max * 100).toFixed(1);
      const cls = it.kind || '';
      const lbl = escapeHtml(it.label || '');
      const val = escapeHtml(it.display != null ? String(it.display) : String(it.value));
      return `<div class="bar-row">
        <div class="bar-label">${lbl}</div>
        <div class="bar-track"><div class="bar-fill ${cls}" style="width:${pct}%;"></div></div>
        <div class="bar-value">${val}</div>
      </div>`;
    }).join('') || `<div class="empty-state"><p>${escapeHtml(opts.empty || 'Sin datos')}</p></div>`;
  }

  function renderColumns(target, items, opts = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    const max = items.reduce((m, it) => Math.max(m, it.value), 0) || 1;
    el.classList.add('bar-chart', 'cols');
    el.innerHTML = items.map(it => {
      const pct = (it.value / max * 100).toFixed(1);
      const lbl = escapeHtml(it.label || '');
      const val = escapeHtml(it.display != null ? String(it.display) : String(it.value));
      return `<div class="col">
        <div class="col-bar" style="height:${pct}%;" data-val="${val}"></div>
        <div class="col-label">${lbl}</div>
      </div>`;
    }).join('') || `<div class="empty-state"><p>${escapeHtml(opts.empty || 'Sin datos')}</p></div>`;
  }

  function renderDonut(svgGroup, total, segments, opts = {}) {
    const el = typeof svgGroup === 'string' ? document.querySelector(svgGroup) : svgGroup;
    if (!el) return;
    if (!total) total = segments.reduce((s, sg) => s + sg.value, 0) || 1;
    let offset = 0;
    const R = 15.92;
    const C = 2 * Math.PI * R;
    el.innerHTML = segments.map(sg => {
      const dash = (sg.value / total) * C;
      const path = `<circle cx="18" cy="18" r="${R}" fill="none" stroke="${sg.color}" stroke-width="4" stroke-dasharray="${dash} ${C - dash}" stroke-dashoffset="${-offset}"></circle>`;
      offset += dash;
      return path;
    }).join('');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  PP.charts = { renderBars, renderColumns, renderDonut };
})();
