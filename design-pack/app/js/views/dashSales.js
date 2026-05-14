// PickingPro · views/dashSales.js
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function init() {
    document.querySelectorAll('#view-dash-sales [data-go]').forEach(el => {
      el.addEventListener('click', e => { e.preventDefault(); PP.app.go(el.dataset.go); });
    });
  }

  function render() {
    const all = PP.salesOrders.all();
    const summary = PP.salesOrders.summary();
    document.getElementById('ds-stat-open').textContent = (summary.counts.draft || 0) + (summary.counts.confirmed || 0);
    document.getElementById('ds-stat-amount').textContent = (summary.openTotal || 0).toFixed(2);
    document.getElementById('ds-stat-customers').textContent = PP.customers.count();
    document.getElementById('ds-stat-completed').textContent = summary.counts.completed || 0;

    // Ventas por mes (últimos 6)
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
    PP.charts.renderColumns('#ds-chart', months, { empty: 'Sin pedidos' });

    // Top clientes por importe
    const map = new Map();
    for (const p of all) {
      const k = p.customerName || p.customerCode || 'Sin cliente';
      map.set(k, (map.get(k) || 0) + (p.total || 0));
    }
    const top = Array.from(map.entries()).sort((a,b)=>b[1]-a[1]).slice(0, 8)
      .map(([k, v]) => ({ label: k, value: v, display: v.toFixed(0) + ' €' }));
    PP.charts.renderBars('#ds-customers', top, { empty: 'Sin pedidos' });

    // Pedidos pendientes
    const pending = all.filter(p => p.status === 'draft' || p.status === 'confirmed' || p.status === 'in-picking').slice(0, 8);
    const tp = document.getElementById('ds-pending');
    if (pending.length === 0) {
      tp.innerHTML = `<div class="empty-state"><p>No hay pedidos de venta abiertos.</p></div>`;
    } else {
      let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>ID</th><th>Cliente</th><th>Entrega</th><th class="num">Importe</th><th>Estado</th></tr></thead><tbody>`;
      for (const p of pending) {
        const dlv = p.requestedDelivery ? new Date(p.requestedDelivery).toLocaleDateString('es-ES') : '—';
        html += `<tr><td class="sku">${p.id}</td><td>${escape(p.customerName || '—')}</td>
                 <td class="muted">${dlv}</td><td class="num">${(p.total||0).toFixed(2)} €</td>
                 <td><span class="badge ${p.status === 'draft' ? 'pending' : (p.status === 'in-picking' ? 'running' : 'optimized')}">${p.status}</span></td></tr>`;
      }
      html += '</tbody></table></div>';
      tp.innerHTML = html;
    }
  }

  function escape(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  V['dash-sales'] = { init, render };
})();
