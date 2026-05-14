// ATLAS Operations · notify.js
// Sistema de notificaciones in-app con detectores automáticos.
//
// Detectores activos:
//   · license.expiring  → faltan ≤7 días para que caduque
//   · truck.today       → camión con ETA hoy/mañana
//   · mo.overdue        → orden de fabricación con dueDate < hoy y no done
//   · stock.low         → ref con stock < 20 uds (umbral)
//   · queue.pending     → pedidos picking pendientes desde >24h
//
// Expone: PP.notify = { list, unreadCount, markRead, markAllRead, scanAll, push }

(function () {
  const PP = (window.PP = window.PP || {});

  const STORAGE_KEY = 'notifications';

  function load() {
    const arr = PP.persistence.get(STORAGE_KEY, null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) {
    // Limitar a las últimas 50
    const trimmed = arr.slice(0, 50);
    PP.persistence.set(STORAGE_KEY, trimmed);
  }

  function nextId() {
    return 'N-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function push(notif) {
    const arr = load();
    // Evitar duplicados por type+entityId en las últimas 24h
    const key = notif.type + ':' + (notif.entityId || '');
    const cutoff = Date.now() - 86400000;
    const exists = arr.some(n =>
      (n.type + ':' + (n.entityId || '')) === key &&
      new Date(n.createdAt).getTime() > cutoff);
    if (exists) return null;
    const fresh = {
      id: nextId(),
      type:      notif.type,
      severity:  notif.severity || 'info',
      title:     notif.title,
      body:      notif.body || '',
      entityId:  notif.entityId || null,
      view:      notif.view || null,
      hash:      notif.hash || null,
      createdAt: new Date().toISOString(),
      read:      false,
    };
    arr.unshift(fresh);
    save(arr);
    return fresh;
  }

  function list() { return load(); }
  function unreadCount() { return load().filter(n => !n.read).length; }
  function markRead(id) {
    const arr = load();
    const idx = arr.findIndex(n => n.id === id);
    if (idx >= 0) { arr[idx].read = true; save(arr); }
  }
  function markAllRead() {
    const arr = load().map(n => ({ ...n, read: true }));
    save(arr);
  }
  function clear() { save([]); }

  // ============== DETECTORES ==============
  function detectLicense() {
    if (!PP.license) return;
    const lic = PP.license.current();
    if (lic.status === 'warning' || lic.status === 'expiring' || lic.status === 'expired') {
      push({
        type: 'license.expiring',
        entityId: lic.planId,
        severity: lic.status === 'expired' ? 'err' : 'warn',
        title: lic.status === 'expired' ? 'Licencia caducada' :
               lic.status === 'expiring' ? 'Licencia caduca hoy' :
               `Licencia: ${lic.daysLeft} día${lic.daysLeft === 1 ? '' : 's'} restante${lic.daysLeft === 1 ? '' : 's'}`,
        body: lic.status === 'expired'
          ? 'Contrata un plan para seguir usando ATLAS.'
          : 'Renueva o cambia a un plan permanente antes de que caduque.',
        view: 'license',
      });
    }
  }

  function detectTrucks() {
    if (!PP.trucks) return;
    const today = new Date(); today.setHours(0,0,0,0);
    const tomorrow = new Date(today.getTime() + 86400000);
    const dayAfter = new Date(today.getTime() + 2 * 86400000);
    for (const t of PP.trucks.all()) {
      if (t.status !== 'scheduled') continue;
      if (!t.eta) continue;
      const eta = new Date(t.eta);
      if (eta < dayAfter && eta >= today) {
        const isToday = eta < tomorrow;
        push({
          type: 'truck.arriving',
          entityId: t.id,
          severity: isToday ? 'warn' : 'info',
          title: isToday ? `Camión ${t.id} llega hoy` : `Camión ${t.id} llega mañana`,
          body: `${t.supplier || 'Proveedor'} · ${(t.lines || []).length} líneas pendientes de ubicar.`,
          view: 'reception',
        });
      }
    }
  }

  function detectMOOverdue() {
    if (!PP.manufacturingOrders) return;
    const now = Date.now();
    for (const m of PP.manufacturingOrders.all()) {
      if (m.status === 'done' || m.status === 'cancelled') continue;
      if (!m.dueDate) continue;
      if (new Date(m.dueDate).getTime() < now) {
        push({
          type: 'mo.overdue',
          entityId: m.id,
          severity: 'warn',
          title: `Orden ${m.id} vencida`,
          body: `${m.productCode} · ${m.qtyPlanned} uds planificadas · ${m.status}`,
          view: 'production',
        });
      }
    }
  }

  function detectLowStock() {
    if (!PP.stock || !PP.refs) return;
    const threshold = 20;
    const byRef = {};
    for (const entry of PP.stock.all()) {
      if (!entry.refCode) continue;
      byRef[entry.refCode] = (byRef[entry.refCode] || 0) + (entry.qty || 0);
    }
    // Limitar a 5 alertas para no inundar
    let count = 0;
    for (const r of PP.refs.all()) {
      if (r.active === false) continue;
      const total = byRef[r.code.toUpperCase()] || 0;
      if (total > 0 && total < threshold) {
        if (count >= 5) break;
        push({
          type: 'stock.low',
          entityId: r.code,
          severity: 'warn',
          title: `Stock bajo: ${r.code}`,
          body: `Quedan ${total} uds de ${r.description || r.code}.`,
          view: 'inventory',
        });
        count++;
      }
    }
  }

  function detectPendingOrders() {
    if (!PP.queueMgr) return;
    const cutoff = Date.now() - 86400000;
    for (const o of PP.queueMgr.list()) {
      if (o.status !== 'pending') continue;
      if (new Date(o.createdAt).getTime() < cutoff) {
        push({
          type: 'queue.stale',
          entityId: o.id,
          severity: 'info',
          title: `Pedido ${o.id} sin procesar`,
          body: `Cliente: ${o.client || '—'} · creado hace +24h.`,
          view: 'queue',
        });
      }
    }
  }

  function scanAll() {
    try {
      detectLicense();
      detectTrucks();
      detectMOOverdue();
      detectLowStock();
      detectPendingOrders();
    } catch (e) { console.error('notify.scanAll error', e); }
  }

  PP.notify = { list, unreadCount, markRead, markAllRead, clear, push, scanAll };
})();
