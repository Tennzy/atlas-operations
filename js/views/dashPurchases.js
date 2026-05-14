// PickingPro · views/dashPurchases.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function init() {
    document.querySelectorAll('#view-dash-purchases [data-go]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); PP.app.go(el.dataset.go); });
    });
  }

  function render() {
    const all = PP.purchaseOrders.all();
    const summary = PP.purchaseOrders.summary();
    document.getElementById('dp-stat-open').textContent = (summary.counts.draft || 0) + (summary.counts.confirmed || 0);
    document.getElementById('dp-stat-amount').textContent = (summary.openTotal || 0).toFixed(2);
    document.getElementById('dp-stat-suppliers').textContent = PP.suppliers.count();
    document.getElementById('dp-stat-completed').textContent = summary.counts.completed || 0;

    // POs por mes (últimos 6 meses)
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i); d.setDate(1); d.setHours(0,0,0,0);
      const next = new Date(d); next.setMonth(next.getMonth() + 1);
      const list = all.filter(p => {
        const t = new Date(p.orderDate).getTime();
        return t >= d.getTime() && t < next.getTime();
      });
      const total = list.reduce((s, p) => s + (p.total || 0), 0);
      months.push({
        label: d.toLocaleDateString('es-ES', { month: 'short' }),
        value: total,
        display: total.toFixed(0) + ' €',
      });
    }
    PP.charts.renderColumns('#dp-chart', months, { empty: 'Sin pedidos' });

    // Top proveedores por importe
    const map = new Map();
    for (const p of all) {
      const k = p.supplierName || p.supplierCode || 'Sin proveedor';
      map.set(k, (map.get(k) || 0) + (p.total || 0));
    }
    const top = Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0, 8)
      .map(([k, v]) => ({ label: k, value: v, display: v.toFixed(0) + ' €' }));
    PP.charts.renderBars('#dp-suppliers', top, { empty: 'Sin pedidos' });

    // Lista pendientes
    const pending = all.filter(p => p.status === 'draft' || p.status === 'confirmed').slice(0, 8);
    const tp = document.getElementById('dp-pending');
    if (pending.length === 0) {
      tp.innerHTML = `<div class="empty-state"><p>No hay pedidos de compra abiertos.</p></div>`;
    } else {
      let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>ID</th><th>Proveedor</th><th>ETA</th><th class="num">Importe</th><th>Estado</th></tr></thead><tbody>`;
      for (const p of pending) {
        const eta = p.eta ? new Date(p.eta).toLocaleDateString('es-ES') : '—';
        html += `<tr><td class="sku">${p.id}</td><td>${escape(p.supplierName || '—')}</td>
                 <td class="muted">${eta}</td><td class="num">${(p.total||0).toFixed(2)} €</td>
                 <td><span class="badge ${p.status === 'draft' ? 'pending' : 'optimized'}">${p.status}</span></td></tr>`;
      }
      html += '</tbody></table></div>';
      tp.innerHTML = html;
    }
  }

  function escape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  V['dash-purchases'] = { init, render };
})();
