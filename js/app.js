// PickingPro Enterprise · app.js
// Orquestador principal: auth, router, modales, toasts, lifecycle.

(function () {
  const PP = (window.PP = window.PP || {});

  const state = {
    layout: null,
    engine: null,
    renderer: null,
    currentView: 'dashboard',
  };

  const SAMPLE_CLIENTS = [
    'Distribuciones Mediterráneo', 'LogiBerica SA', 'Frutícola Tarraco',
    'Almacenes del Ebro', 'Iberlogistic', 'Industrial Catalana',
    'Casa Roca Distribución', 'Suministros del Camp',
  ];

  // ========================================
  // INIT
  // ========================================
  async function init() {
    if (!PP.layout || !PP.engine || !PP.orders || !PP.operators || !PP.render || !PP.exporters || !PP.persistence) {
      console.error('ATLAS: módulos no cargados.');
      forceHideSplash();
      return;
    }
    // Cargar la BD a memoria ANTES de cualquier otra cosa.
    // Bloquea solo unos ms (la DB es local).
    try {
      await PP.persistence.bootstrapAsync();
    } catch (e) {
      console.error('Error cargando persistencia:', e);
    }
    // Si venimos de un logout, saltar el splash y mostrar login al instante
    let skipSplash = false;
    try {
      if (sessionStorage.getItem('atlas-skip-splash')) {
        sessionStorage.removeItem('atlas-skip-splash');
        skipSplash = true;
      }
    } catch (_e) {}
    if (skipSplash) {
      forceHideSplash();
      bootstrap();
    } else {
      runSplash().then(() => bootstrap()).catch(() => {
        forceHideSplash();
        bootstrap();
      });
    }
    setTimeout(forceHideSplash, 6000);
  }

  function forceHideSplash() {
    const sp = document.getElementById('splash');
    if (sp) {
      sp.classList.add('fade');
      sp.style.display = 'none';
      sp.style.pointerEvents = 'none';
    }
  }

  function runSplash() {
    return new Promise(resolve => {
      const fill = document.getElementById('splash-bar-fill');
      const status = document.getElementById('splash-status');
      // Splash never bloquea la interacción (pointer-events: none ya en CSS),
      // pero forzamos por si acaso.
      const sp = document.getElementById('splash');
      if (sp) sp.style.pointerEvents = 'none';

      const steps = [
        { p: 30,  s: 'Cargando motor…' },
        { p: 60,  s: 'Restaurando sesión…' },
        { p: 100, s: 'Listo' },
      ];
      let i = 0;
      const tick = () => {
        if (i >= steps.length) {
          if (sp) {
            sp.classList.add('fade');
            setTimeout(() => { sp.style.display = 'none'; }, 350);
          }
          resolve();
          return;
        }
        if (fill) fill.style.width = steps[i].p + '%';
        if (status) status.textContent = steps[i].s;
        i++;
        setTimeout(tick, 110);
      };
      tick();
    });
  }

  function bootstrap() {
    try {
      // Tema antes de nada
      const savedTheme = PP.persistence.get('theme', 'dark');
      if (savedTheme === 'light') document.documentElement.setAttribute('data-theme', 'light');

      // Layout siempre listo (lo necesita inventory, slotting, etc.)
      const savedCfg = PP.persistence.get('layout', null);
      rebuildLayout(savedCfg || {});

      // Auth
      PP.auth.init();

      if (!PP.auth.isAuthenticated()) {
        showLoginScreen();
      } else {
        afterLogin();
      }
    } catch (err) {
      console.error('Bootstrap error:', err);
      // Recuperación: mostramos login para no dejar al usuario colgado
      try {
        showLoginScreen();
      } catch (_e) {
        // último recurso: forzar la pantalla de login a mano
        forceHideSplash();
        document.getElementById('shell')?.classList.add('hidden');
        document.getElementById('login')?.classList.remove('hidden');
      }
    }
  }

  // Garantiza que la pantalla de login es visible, interactiva y limpia.
  function showLoginScreen() {
    forceHideSplash();
    // Cerrar modales residuales
    const modal = document.getElementById('modal-host');
    if (modal) modal.classList.add('hidden');
    // Ocultar shell, mostrar login
    document.getElementById('shell').classList.add('hidden');
    const login = document.getElementById('login');
    login.classList.remove('hidden');
    // Re-render del formulario para garantizar inputs limpios
    if (PP.views.login && PP.views.login.render) {
      try { PP.views.login.render(); } catch (e) { console.error('login render', e); }
    }
    // Quitar focus residual
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    // Forzar focus al primer input visible
    setTimeout(() => {
      const target = document.getElementById('lg-user') || document.getElementById('fr-user');
      if (target) { try { target.focus(); } catch (_e) {} }
    }, 50);
  }

  // Llamada después de login exitoso o si ya había sesión activa
  function afterLogin() {
    document.getElementById('login').classList.add('hidden');
    document.getElementById('shell').classList.remove('hidden');

    // Rescate: si NO existe ningún Programador ni Administrador en todo el
    // sistema y el usuario actual tampoco lo es, lo promovemos a Programador.
    // Evita un lockout total sin afectar a usuarios "normales" cuando sí hay
    // admin presente.
    const me = PP.auth.currentUser();
    if (me) {
      const hasAdmin = PP.users.all().some(u => u.role === 'programmer' || u.role === 'director');
      if (!hasAdmin && !PP.permissions.can('users')) {
        PP.users.update(me.username, { role: 'programmer' });
        PP.auth.init();
        toast('warn', 'Permisos elevados', 'No quedaba ningún admin · te promuevo a Programador para evitar bloqueo.');
      }
    }

    renderUserPill();
    renderSidebar();

    // Inicializar todas las vistas (idempotente)
    initAllViews();

    if (window.ppAPI && window.ppAPI.isElectron) {
      window.ppAPI.getVersion().then(v => {
        const display = formatVersion(v);
        const el = document.getElementById('about-version'); if (el) el.textContent = display;
        const bv = document.getElementById('brand-version'); if (bv) bv.textContent = display;
        const sv = document.getElementById('splash-version'); if (sv) sv.textContent = display;
      });
    }

    bindTopbar();

    // Vista por defecto = la del rol del usuario
    const user = PP.auth.currentUser();
    const role = PP.permissions.getRole(user.role);
    let initial = location.hash.replace('#', '') || role.defaultView || 'dashboard';
    if (!PP.permissions.canView(initial)) initial = role.defaultView || pickFirstAllowedView();
    showView(initial);
    refreshAll();

    document.addEventListener('keydown', onGlobalKey);

    // Enforcement de licencia (mostrar overlay si está caducada)
    if (PP.licenseGuard) PP.licenseGuard.check();
    // Detectores de notificaciones
    if (PP.notify) PP.notify.scanAll();
  }

  function onGlobalKey(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      const s = document.getElementById('global-search');
      if (s) s.focus();
    }
    if (e.key === 'Escape') closeModal();
  }

  // Widget "Pulso del día" en el pie del sidebar.
  // Muestra a cada rol las 1-2 métricas más relevantes de su flujo de trabajo
  // y un acceso rápido a la vista correspondiente.
  function renderSidebarPulse() {
    const target = document.getElementById('sb-pulse');
    if (!target) return;
    const user = PP.auth && PP.auth.currentUser ? PP.auth.currentUser() : null;
    if (!user) { target.innerHTML = ''; return; }
    const role = user.role;

    const queue = (PP.queueMgr && PP.queueMgr.list()) || [];
    const trucks = (PP.trucks && PP.trucks.all()) || [];
    const so = (PP.salesOrders && PP.salesOrders.all()) || [];
    const po = (PP.purchaseOrders && PP.purchaseOrders.all()) || [];
    const mo = (PP.manufacturingOrders && PP.manufacturingOrders.all()) || [];
    const alerts = (PP.notify && PP.notify.unreadCount()) || 0;

    let info = null;

    if (role === 'sales') {
      const open = so.filter(s => s.status !== 'completed' && s.status !== 'cancelled').length;
      const today = so.filter(s => isToday(s.createdAt)).length;
      info = { icon: ICON_INVOICE, label: 'Mis ventas',
        stats: [{ n: open, t: 'abiertas' }, { n: today, t: 'hoy' }],
        view: 'sales' };
    } else if (role === 'purchases') {
      const open = po.filter(p => p.status !== 'completed' && p.status !== 'cancelled').length;
      const inTransit = trucks.filter(t => t.status === 'scheduled' || t.status === 'received').length;
      info = { icon: ICON_CART, label: 'Mis compras',
        stats: [{ n: open, t: 'abiertas' }, { n: inTransit, t: 'en tránsito' }],
        view: 'purchases' };
    } else if (role === 'reception') {
      const today = trucks.filter(t => t.status !== 'placed' && t.eta && isTodayOrTomorrow(t.eta)).length;
      const pending = trucks.filter(t => t.status === 'scheduled' || t.status === 'received').length;
      info = { icon: ICON_TRUCK, label: 'Recepción',
        stats: [{ n: today, t: 'hoy/mañana' }, { n: pending, t: 'pendientes' }],
        view: 'reception' };
    } else if (role === 'expeditions') {
      const pending = queue.filter(o => o.status === 'pending').length;
      const running = queue.filter(o => o.status === 'optimized' || o.status === 'running').length;
      info = { icon: ICON_BOX, label: 'Expediciones',
        stats: [{ n: pending, t: 'pendientes' }, { n: running, t: 'en curso' }],
        view: 'queue' };
    } else if (role === 'operator') {
      // Operario: pedidos asignados a algún miembro del staff con el mismo nombre o id 1
      const mine = queue.filter(o => (o.assignedStaffIds || []).length > 0).length;
      info = { icon: ICON_BOX, label: 'Mis tareas',
        stats: [{ n: queue.length, t: 'cola' }, { n: mine, t: 'asignadas' }],
        view: 'warehouse' };
    } else {
      // Programador / Administrador: visión global
      const pendingOrders = queue.filter(o => o.status === 'pending' || o.status === 'optimized' || o.status === 'running').length;
      const trucksToday = trucks.filter(t => t.status !== 'placed' && t.status !== 'cancelled').length;
      info = { icon: ICON_HOME, label: 'Operaciones hoy',
        stats: [{ n: pendingOrders, t: 'pedidos' }, { n: trucksToday, t: 'camiones' }],
        view: 'dashboard' };
    }

    const isUrgent = info.stats.some(s => s.n > 0);
    const statsHtml = info.stats.map(s =>
      `<span><b>${s.n}</b> ${escapeHtml(s.t)}</span>`).join('<span class="sep">·</span>');
    const alertBadge = alerts > 0 ? `<span class="sb-pulse-alert" title="${alerts} alertas">${alerts}</span>` : '';

    target.innerHTML = `
      <a href="#${info.view}" class="sb-pulse ${isUrgent ? 'urgent' : ''}" data-view="${info.view}" title="Ir a ${escapeHtml(info.label.toLowerCase())}">
        <div class="sb-pulse-icon">
          ${info.icon}
          ${isUrgent ? '<span class="sb-pulse-dot"></span>' : ''}
        </div>
        <div class="sb-pulse-body">
          <div class="sb-pulse-label">${escapeHtml(info.label)} ${alertBadge}</div>
          <div class="sb-pulse-stats">${statsHtml}</div>
        </div>
      </a>
    `;
    target.querySelector('[data-view]').addEventListener('click', e => {
      e.preventDefault();
      go(info.view);
    });
  }

  function isToday(iso) {
    if (!iso) return false;
    const d = new Date(iso);
    const t = new Date();
    return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
  }
  function isTodayOrTomorrow(iso) {
    if (!iso) return false;
    const t = new Date(); t.setHours(0,0,0,0);
    const limit = new Date(t.getTime() + 2 * 86400000);
    const d = new Date(iso);
    return d >= t && d < limit;
  }

  // Iconos del pulso (inline, mismos del nav)
  const ICON_HOME    = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>`;
  const ICON_BOX     = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11V7a3 3 0 0 1 6 0v4"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg>`;
  const ICON_TRUCK   = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17h2v-6h11V7H3v10zM16 11h3l3 4v2h-6v-6z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`;
  const ICON_INVOICE = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/></svg>`;
  const ICON_CART    = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`;

  // Pill de licencia en el sidebar: solo aparece cuando faltan ≤7 días
  // o si está caducada. En el resto de casos queda oculto.
  function renderLicensePill() {
    const target = document.getElementById('sb-license');
    if (!target) return;
    if (!PP.license || !PP.license.current) { target.innerHTML = ''; return; }
    const lic = PP.license.current();
    if (lic.status === 'none' || lic.status === 'active') {
      target.innerHTML = '';
      return;
    }
    // En warning / expiring / expired mostramos pill.
    const meta = {
      warning:  { dot: 'warn', label: lic.daysLeft + (lic.daysLeft === 1 ? ' día' : ' días'), title: 'Licencia por caducar' },
      expiring: { dot: 'err',  label: 'Hoy',  title: 'Licencia caduca hoy' },
      expired:  { dot: 'err',  label: 'Caducada', title: 'Licencia caducada · contrata un plan' },
    }[lic.status] || { dot: 'warn', label: '?', title: 'Licencia' };
    target.innerHTML = `
      <a href="#license" class="license trial" data-view="license" title="${meta.title}" style="cursor:pointer;">
        <div class="trial-top">
          <span class="trial-dot ${meta.dot === 'err' ? 'err' : ''}"></span>
          <b>${escapeHtml(lic.plan ? lic.plan.name : 'Licencia')}</b>
          <span class="trial-days">${escapeHtml(meta.label)}</span>
        </div>
        ${lic.expiresAt ? (() => {
          const total = (new Date(lic.expiresAt) - new Date(lic.startedAt));
          const elapsed = Date.now() - new Date(lic.startedAt).getTime();
          const pct = Math.max(0, Math.min(100, 100 - (elapsed / total) * 100));
          return `<div class="trial-bar"><span style="width:${pct}%; background:var(--${meta.dot === 'err' ? 'err' : 'warn'});"></span></div>`;
        })() : ''}
        <div class="trial-cta">
          ${lic.status === 'expired' ? 'Contratar plan →' : 'Renovar / actualizar →'}
        </div>
      </a>
    `;
    target.querySelector('[data-view="license"]')?.addEventListener('click', e => {
      e.preventDefault();
      go('license');
    });
  }

  function bindSidebarToggle() {
    const btn = document.getElementById('sidebar-toggle');
    const sb = document.getElementById('sidebar');
    if (!btn || !sb) return;
    // Restaurar estado guardado
    const collapsed = PP.persistence.get('sidebarCollapsed', false);
    sb.classList.toggle('collapsed', !!collapsed);
    if (btn._bound) return;
    btn.addEventListener('click', () => {
      const newState = !sb.classList.contains('collapsed');
      sb.classList.toggle('collapsed', newState);
      PP.persistence.set('sidebarCollapsed', newState);
    });
    btn._bound = true;
  }

  // Formatea la versión semver "26.5.10" como "V26.05.10" (año.mes.día)
  function formatVersion(v) {
    if (!v) return 'V—';
    const parts = String(v).split('.');
    if (parts.length < 3) return 'V' + v;
    const [yy, mm, dd] = parts;
    return `V${String(yy).padStart(2,'0')}.${String(mm).padStart(2,'0')}.${String(dd).padStart(2,'0')}`;
  }

  function pickFirstAllowedView() {
    const visible = PP.permissions.visibleViewsForUser();
    return visible.length > 0 ? visible[0].id : 'dashboard';
  }

  function initAllViews() {
    if (PP._viewsInited) return;
    const order = [
      'dashboard', 'dash-reception', 'dash-expeditions', 'dash-purchases', 'dash-sales',
      'queue', 'reception', 'warehouse', 'inventory', 'articles',
      'production', 'bom',
      'staff', 'slotting', 'imports',
      'reports', 'settings', 'users', 'license', 'customers', 'suppliers', 'purchases', 'sales',
    ];
    for (const k of order) {
      const v = PP.views[k];
      if (v && typeof v.init === 'function') {
        try { v.init(); } catch (e) { console.error(`init view ${k}`, e); }
      }
    }
    PP._viewsInited = true;
  }

  // ========================================
  // SIDEBAR DINÁMICO (filtrado por rol)
  // ========================================
  const DASH_IDS = ['dashboard', 'dash-reception', 'dash-expeditions', 'dash-purchases', 'dash-sales'];
  const DASH_LABELS = {
    'dashboard':        'General',
    'dash-reception':   'Entradas',
    'dash-expeditions': 'Expediciones',
    'dash-purchases':   'Compras',
    'dash-sales':       'Ventas',
  };

  function renderSidebar() {
    const user = PP.auth.currentUser();
    if (!user) return;
    const visible = PP.permissions.visibleViewsForUser();

    const visibleDash = visible.filter(v => DASH_IDS.includes(v.id));
    const otherVisible = visible.filter(v => !DASH_IDS.includes(v.id));

    // Agrupar el resto por group
    const groups = {};
    for (const v of otherVisible) {
      if (!groups[v.group]) groups[v.group] = [];
      groups[v.group].push(v);
    }
    const groupOrder = Object.entries(PP.permissions.GROUPS).sort((a, b) => a[1].order - b[1].order);

    const dashExpanded = PP.persistence.get('navDashExpanded', true);
    const isDashActive = DASH_IDS.includes(state.currentView);
    const open = dashExpanded || isDashActive;

    let html = '';

    // ======= Dashboard como item padre expandible =======
    if (visibleDash.length > 0) {
      // Reordenar dashboards: General primero, luego el resto
      visibleDash.sort((a, b) => {
        if (a.id === 'dashboard') return -1;
        if (b.id === 'dashboard') return 1;
        return 0;
      });
      html += `<div class="nav-parent ${open ? 'open' : ''} ${isDashActive ? 'has-active' : ''}" data-parent="dash">
        <button type="button" class="nav-parent-btn" data-toggle="dash">
          ${ICONS.home}
          <span>Dashboard</span>
          <svg class="nav-chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="nav-children">
          ${visibleDash.map(v => `<a href="#${v.id}" class="nav-child ${v.id === state.currentView ? 'active' : ''}" data-view="${v.id}">
            <span class="nav-child-bullet"></span>
            <span>${DASH_LABELS[v.id] || v.label}</span>
          </a>`).join('')}
        </div>
      </div>`;
    }

    // ======= Resto de grupos =======
    for (const [gid, gmeta] of groupOrder) {
      if (gid === 'home') continue;
      if (!groups[gid] || groups[gid].length === 0) continue;
      if (gmeta.label) html += `<div class="nav-group-title">${gmeta.label}</div>`;
      for (const v of groups[gid]) {
        const icon = ICONS[v.icon] || ICONS.default;
        const badge = BADGES[v.id];
        html += `<a href="#${v.id}" class="nav-item" data-view="${v.id}">
          ${icon}
          <span>${v.label}</span>
          ${badge ? `<span class="nav-badge" id="${badge}">0</span>` : ''}
        </a>`;
      }
    }
    document.getElementById('navlist').innerHTML = html;

    // Añadir data-label a cada nav-item para tooltip al colapsar
    document.querySelectorAll('#navlist .nav-item').forEach(a => {
      const txt = a.querySelector('span:not(.nav-badge)');
      if (txt) a.dataset.label = txt.textContent;
    });
    document.querySelectorAll('#navlist .nav-parent-btn').forEach(b => {
      b.dataset.label = 'Dashboard';
    });

    // Bind toggle del sidebar (idempotente)
    bindSidebarToggle();
    // Widget de pulso del día (adaptado al rol)
    renderSidebarPulse();
    // Pill de licencia (solo en última semana / caducada)
    renderLicensePill();

    // Click en items normales → navega
    document.querySelectorAll('#navlist .nav-item, #navlist .nav-child').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        go(a.dataset.view);
      });
    });
    // Click en el botón padre → toggle expansión (no navega)
    document.querySelectorAll('#navlist [data-toggle]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        const parent = btn.closest('.nav-parent');
        if (!parent) return;
        const willOpen = !parent.classList.contains('open');
        parent.classList.toggle('open', willOpen);
        PP.persistence.set('navDashExpanded', willOpen);
      });
    });
    if (!window._ppHashBound) {
      window.addEventListener('hashchange', () => {
        showView(location.hash.replace('#', '') || 'dashboard');
      });
      window._ppHashBound = true;
    }
  }

  const BADGES = { 'queue': 'badge-queue', 'reception': 'badge-trucks' };

  const ICONS = {
    home:     `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/></svg>`,
    truck:    `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17h2v-6h11V7H3v10zM16 11h3l3 4v2h-6v-6z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`,
    cart:     `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
    invoice:  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>`,
    people:   `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    building: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/><line x1="9" y1="9" x2="9" y2="9"/><line x1="9" y1="12" x2="9" y2="12"/><line x1="9" y1="15" x2="9" y2="15"/></svg>`,
    building2:`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-6 9 6v12H3z"/><path d="M9 21V12h6v9"/></svg>`,
    box:      `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11V7a3 3 0 0 1 6 0v4"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg>`,
    cube:     `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"/></svg>`,
    tag:      `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
    factory:  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 20h20M4 20V8l5 4V8l5 4V8l5 4v8"/><path d="M9 14h.01M14 14h.01M19 14h.01"/></svg>`,
    recipe:   `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="16" x2="15" y2="16"/><line x1="9" y1="10" x2="11" y2="10"/></svg>`,
    sun:      `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>`,
    users:    `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    shield:   `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
    chart:    `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 4 5-5"/></svg>`,
    upload:   `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    gear:     `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09A1.65 1.65 0 0 0 15 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.36.59.49 1.27.5 2 0 .73-.13 1.41-.5 2z"/></svg>`,
    default:  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/></svg>`,
  };

  function renderUserPill() {
    const u = PP.auth.currentUser();
    if (!u) return;
    const role = PP.permissions.getRole(u.role);
    const initials = (u.fullName || u.username).split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('user-avatar').textContent = initials;
    document.getElementById('user-avatar').style.background = `linear-gradient(135deg, ${shade(role.color, -15)}, ${role.color})`;
    document.getElementById('user-name').textContent = u.fullName || u.username;
    document.getElementById('user-role').textContent = role.label;
  }

  function shade(hex, amt) {
    const c = hex.replace('#', '');
    const r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    const f = (v) => Math.max(0, Math.min(255, v + amt));
    return `rgb(${f(r)}, ${f(g)}, ${f(b)})`;
  }

  // ========================================
  // LAYOUT REBUILD
  // ========================================
  function rebuildLayout(userConfig) {
    state.layout = PP.layout.createLayout(userConfig);
    state.engine = PP.engine.createEngine(state.layout.grid);
    const canvas = document.getElementById('warehouse');
    if (canvas) state.renderer = PP.render.createRenderer(canvas, state.layout);

    if (PP.views.inventory) PP.views.inventory.invalidate && PP.views.inventory.invalidate();
  }

  function resizeRenderer() {
    if (state.renderer) state.renderer.resize();
    if (PP.views.warehouse?.drawCurrent) PP.views.warehouse.drawCurrent();
  }

  // ========================================
  // ROUTER
  // ========================================
  function go(view) { location.hash = view; }

  function showView(view) {
    if (!PP.permissions.canView(view)) {
      view = PP.permissions.getRole(PP.auth.currentUser().role).defaultView || pickFirstAllowedView();
    }
    if (!document.getElementById('view-' + view)) {
      view = pickFirstAllowedView();
    }
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('view-' + view);
    if (target) target.classList.add('active');
    document.querySelectorAll('#navlist .nav-item, #navlist .nav-child').forEach(a => a.classList.toggle('active', a.dataset.view === view));
    // Marcar parent dashboard como activo si vamos a un dashboard
    const dashParent = document.querySelector('#navlist [data-parent="dash"]');
    if (dashParent) {
      const isDash = DASH_IDS.includes(view);
      dashParent.classList.toggle('has-active', isDash);
      if (isDash) dashParent.classList.add('open');
    }
    // Gate de plan: si el módulo no está incluido en el plan actual,
    // redirigimos a la vista de Licencia y mostramos un toast.
    if (PP.licenseGuard && !PP.licenseGuard.canUseModule(view) && view !== 'license') {
      toast('warn', 'Módulo no incluido', 'Tu plan actual no incluye este módulo. Mejora tu suscripción para activarlo.');
      go('license');
      return;
    }

    state.currentView = view;

    const meta = PP.permissions.getView(view);
    document.getElementById('breadcrumb').textContent = `Inicio / ${meta?.label || ''}`;

    const v = PP.views[view];
    if (v && typeof v.render === 'function') {
      try { v.render(); } catch (e) { console.error(`render view ${view}`, e); }
    }
  }

  // ========================================
  // TOPBAR
  // ========================================
  function bindTopbar() {
    const tt = document.getElementById('theme-toggle');
    if (tt && !tt._bound) { tt.addEventListener('click', toggleTheme); tt._bound = true; }
    const gs = document.getElementById('global-search');
    if (gs && !gs._bound) {
      gs.addEventListener('input', e => {
        const v = e.target.value.trim();
        if (state.currentView === 'queue') {
          const s = document.getElementById('queue-search'); if (s) { s.value = v; s.dispatchEvent(new Event('input')); }
        } else if (state.currentView === 'inventory') {
          const s = document.getElementById('inv-search'); if (s) { s.value = v; s.dispatchEvent(new Event('input')); }
        }
      });
      gs._bound = true;
    }
    const sd = document.getElementById('btn-seed-demo');
    if (sd && !sd._bound) {
      sd.addEventListener('click', () => {
        generateBulkDemo(8);
        toast('ok', 'Datos demo cargados', '8 pedidos de ejemplo añadidos a la cola.');
      });
      sd._bound = true;
    }
    const lo = document.getElementById('btn-logout');
    if (lo && !lo._bound) {
      lo.addEventListener('click', () => {
        if (!confirm('¿Cerrar sesión?')) return;
        PP.auth.logout();
        // Cerrar modal abierto si lo hay
        const modal = document.getElementById('modal-host');
        if (modal) modal.classList.add('hidden');
        // Quitar foco residual
        if (document.activeElement?.blur) document.activeElement.blur();
        // Marcar para que el próximo init salte el splash y muestre login al instante
        try { sessionStorage.setItem('atlas-skip-splash', '1'); } catch (_e) {}
        // Limpiar hash para no volver a la última vista privada
        location.hash = '';
        location.reload();
      });
      lo._bound = true;
    }
    const acc = document.getElementById('btn-account');
    if (acc && !acc._bound) { acc.addEventListener('click', openAccountModal); acc._bound = true; }
    const bell = document.getElementById('btn-notifs');
    if (bell && !bell._bound) {
      bell.addEventListener('click', toggleNotifs);
      bell._bound = true;
    }
    const markAll = document.getElementById('notif-mark-all');
    if (markAll && !markAll._bound) {
      markAll.addEventListener('click', () => {
        PP.notify.markAllRead();
        renderNotifications();
      });
      markAll._bound = true;
    }
    // Cerrar el dropdown al click fuera
    if (!document._notifCloseBound) {
      document.addEventListener('click', e => {
        const dd = document.getElementById('notif-dropdown');
        const btn = document.getElementById('btn-notifs');
        if (!dd || dd.classList.contains('hidden')) return;
        if (dd.contains(e.target) || (btn && btn.contains(e.target))) return;
        dd.classList.add('hidden');
      });
      document._notifCloseBound = true;
    }
  }

  function toggleNotifs(e) {
    if (e) e.stopPropagation();
    const dd = document.getElementById('notif-dropdown');
    if (!dd) return;
    const willOpen = dd.classList.contains('hidden');
    if (willOpen) {
      // Re-escanear antes de mostrar para captar nuevas
      if (PP.notify) PP.notify.scanAll();
      renderNotifications();
    }
    dd.classList.toggle('hidden');
  }

  function renderNotifications() {
    const list = PP.notify ? PP.notify.list() : [];
    const unread = PP.notify ? PP.notify.unreadCount() : 0;

    // Badge en el botón
    const badge = document.getElementById('notif-badge');
    if (badge) badge.style.display = unread > 0 ? 'block' : 'none';

    // Subtítulo
    const sub = document.getElementById('notif-sub');
    if (sub) sub.textContent = unread > 0 ? `${unread} sin leer` : 'Todo al día';

    const target = document.getElementById('notif-list');
    if (!target) return;
    if (list.length === 0) {
      target.innerHTML = `<div class="notif-empty">
        <div style="font-size:2rem;opacity:.4;margin-bottom:.5rem;">🔔</div>
        Sin notificaciones por ahora
      </div>`;
      return;
    }
    let html = '<div class="notif-list-scroll">';
    for (const n of list.slice(0, 12)) {
      const age = humanAge(new Date(n.createdAt));
      html += `<div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n.id}" data-view="${n.view || ''}">
        <div class="notif-item-dot ${n.severity}"></div>
        <div class="notif-item-body">
          <div class="notif-item-title">${escapeHtml(n.title)}</div>
          ${n.body ? `<div class="notif-item-text">${escapeHtml(n.body)}</div>` : ''}
          <div class="notif-item-time">${age}</div>
        </div>
      </div>`;
    }
    html += '</div>';
    target.innerHTML = html;

    target.querySelectorAll('.notif-item').forEach(el => {
      el.addEventListener('click', () => {
        PP.notify.markRead(el.dataset.id);
        const view = el.dataset.view;
        document.getElementById('notif-dropdown').classList.add('hidden');
        if (view) go(view);
        renderNotifications();
      });
    });
  }

  function humanAge(d) {
    const diff = Date.now() - d.getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'ahora mismo';
    if (m < 60) return `hace ${m} min`;
    const h = Math.floor(m / 60);
    if (h < 24) return `hace ${h} h`;
    const days = Math.floor(h / 24);
    return `hace ${days} día${days === 1 ? '' : 's'}`;
  }

  function openAccountModal() {
    const u = PP.auth.currentUser();
    if (!u) return;
    const role = PP.permissions.getRole(u.role);
    const lastLogin = u.lastLogin ? new Date(u.lastLogin).toLocaleString('es-ES') : '—';
    const created = u.createdAt ? new Date(u.createdAt).toLocaleString('es-ES') : '—';
    const canCreateUsers = PP.permissions.can('users.write') || PP.permissions.can('users');
    const accessLine = canCreateUsers
      ? '<span style="color:var(--ok);">✓ Puedes crear y gestionar usuarios</span>'
      : '<span style="color:var(--text-mut);">— No puedes gestionar usuarios desde este rol</span>';
    openModal({
      title: 'Mi cuenta',
      body: `
        <div class="account-card">
          <div class="account-avatar" style="background:${role.color};">${(u.fullName || u.username).split(/\s+/).map(p => p[0]).slice(0,2).join('').toUpperCase()}</div>
          <div>
            <div class="account-name">${escapeHtml(u.fullName || u.username)}</div>
            <div class="account-role" style="color:${role.color};">${escapeHtml(role.label)}</div>
            <div class="muted" style="font-size:.7rem;">@${escapeHtml(u.username)}</div>
          </div>
        </div>
        <div class="row" style="margin-top:.9rem;">
          <div class="field"><label>Creado</label><input type="text" value="${escapeHtml(created)}" readonly></div>
          <div class="field"><label>Último acceso</label><input type="text" value="${escapeHtml(lastLogin)}" readonly></div>
        </div>
        <div class="help" style="margin-top:.6rem;">${accessLine}</div>
        <hr>
        <div class="panel-title" style="margin-bottom:.4rem;">Cambiar contraseña</div>
        <div class="field"><label>Contraseña actual</label><input type="password" id="m-acc-cur"></div>
        <div class="row" style="margin-top:.5rem;">
          <div class="field"><label>Nueva</label><input type="password" id="m-acc-new"></div>
          <div class="field"><label>Repetir</label><input type="password" id="m-acc-rep"></div>
        </div>
        <div id="m-acc-error" class="login-error" style="margin-top:.4rem;"></div>
      `,
      okLabel: 'Cambiar contraseña',
      onSave: async () => {
        const cur = document.getElementById('m-acc-cur').value;
        const p1 = document.getElementById('m-acc-new').value;
        const p2 = document.getElementById('m-acc-rep').value;
        const err = document.getElementById('m-acc-error');
        err.textContent = '';
        if (!cur || !p1) { err.textContent = 'Completa todos los campos.'; return false; }
        if (p1 !== p2) { err.textContent = 'Las contraseñas no coinciden.'; return false; }
        const r = await PP.auth.changePassword(u.username, cur, p1);
        if (!r.ok) { err.textContent = r.error || 'Error al cambiar.'; return false; }
        toast('ok', 'Contraseña actualizada', '');
        return true;
      }
    });
  }
  function toggleTheme() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) { document.documentElement.removeAttribute('data-theme'); PP.persistence.set('theme', 'dark'); }
    else { document.documentElement.setAttribute('data-theme', 'light'); PP.persistence.set('theme', 'light'); }
    if (PP.views.warehouse?.drawCurrent) PP.views.warehouse.drawCurrent();
    if (PP.views.dashboard) PP.views.dashboard.render();
  }

  // ========================================
  // ORDER CREATION HELPERS (ya existían)
  // ========================================
  function openManualModal() {
    openModal({
      title: 'Nuevo pedido manual',
      body: `
        <div class="field"><label>Cliente</label><input type="text" id="m-ord-client" placeholder="Nombre del cliente"></div>
        <div class="field" style="margin-top:.6rem;"><label>SKUs (uno por línea, formato PS/PK-AA-UUU-HH)</label>
          <textarea id="m-ord-text" placeholder="PS-01-005-01&#10;PK-04-023-04, 3"></textarea>
        </div>
      `,
      okLabel: 'Crear pedido',
      onSave: () => {
        const client = document.getElementById('m-ord-client').value.trim();
        const text = document.getElementById('m-ord-text').value.trim();
        if (!text) { toast('warn', 'Vacío', ''); return false; }
        const result = PP.orders.parseManualText(text, state.layout);
        if (result.lines.length === 0) { toast('warn', 'Sin líneas válidas', ''); return false; }
        const order = PP.queueMgr.create({ client: client || 'Cliente sin asignar', source: 'manual', lines: result.lines, errors: result.errors });
        toast('ok', 'Pedido creado', `${order.id} · ${result.lines.length} líneas.`);
        refreshAll();
        return true;
      },
    });
  }

  function openImportModal() { go('imports'); }

  function generateBulkDemo(n) {
    for (let i = 0; i < n; i++) {
      const lines = PP.orders.generateRandomOrder(state.layout, 8 + Math.floor(Math.random() * 22));
      const client = SAMPLE_CLIENTS[Math.floor(Math.random() * SAMPLE_CLIENTS.length)];
      PP.queueMgr.create({ client, source: 'demo', lines, errors: [] });
    }
    refreshAll();
  }

  function openOrderInWarehouse(id) {
    go('warehouse');
    setTimeout(() => { if (PP.views.warehouse) PP.views.warehouse.loadOrderById(id); }, 60);
  }

  // ========================================
  // MODAL
  // ========================================
  let modalSaveCb = null;
  function openModal({ title, body, onSave, okLabel, noSave }) {
    const host = document.getElementById('modal-host');
    const m = document.getElementById('modal');
    m.innerHTML = `
      <div class="modal-head">
        <h2>${title}</h2>
        <button class="modal-close" aria-label="Cerrar">✕</button>
      </div>
      <div class="modal-body">${body}</div>
      <div class="modal-foot">
        <button class="btn ghost" data-act="cancel">${noSave ? 'Cerrar' : 'Cancelar'}</button>
        ${noSave ? '' : `<button class="btn primary" data-act="save">${okLabel || 'Guardar'}</button>`}
      </div>
    `;
    modalSaveCb = onSave || null;
    host.classList.remove('hidden');
    m.querySelector('.modal-close').addEventListener('click', closeModal);
    m.querySelector('[data-act="cancel"]').addEventListener('click', closeModal);
    const saveBtn = m.querySelector('[data-act="save"]');
    if (saveBtn) saveBtn.addEventListener('click', async () => {
      if (modalSaveCb) {
        const ok = await modalSaveCb();
        if (ok !== false) closeModal();
      } else closeModal();
    });
    host.querySelector('.modal-back').onclick = closeModal;
  }
  function closeModal() {
    document.getElementById('modal-host').classList.add('hidden');
    modalSaveCb = null;
  }

  // ========================================
  // TOAST
  // ========================================
  function toast(kind, title, body) {
    const host = document.getElementById('toast-host');
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<b>${escapeHtml(title)}</b><div class="body">${escapeHtml(body || '')}</div>`;
    host.appendChild(el);
    setTimeout(() => el.style.opacity = '0', 3500);
    setTimeout(() => el.remove(), 3900);
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  // ========================================
  // GLOBAL REFRESH
  // ========================================
  function refreshAll(opts = {}) {
    if (PP.views.dashboard && document.getElementById('view-dashboard')) PP.views.dashboard.render();
    if (!opts.skipQueueRender && PP.views.queue) PP.views.queue.render();
    if (!opts.skipWarehouseRender && PP.views.warehouse) PP.views.warehouse.render();
    if (!opts.skipStaffRender && PP.views.staff) PP.views.staff.render();
    if (state.currentView === 'reception' && PP.views.reception) PP.views.reception.render();
    if (state.currentView === 'inventory' && PP.views.inventory) PP.views.inventory.render();
    if (state.currentView === 'articles' && PP.views.articles) PP.views.articles.render();
    if (state.currentView === 'production' && PP.views.production) PP.views.production.render();
    if (state.currentView === 'bom' && PP.views.bom) PP.views.bom.render();
    if (state.currentView === 'license' && PP.views.license) PP.views.license.render();
    // Widget pulso del día (re-render con datos actuales)
    renderSidebarPulse();
    // Pill de licencia en sidebar (re-render por si el estado ha cambiado)
    renderLicensePill();
    // Re-escanear notificaciones y actualizar badge
    if (PP.notify) {
      PP.notify.scanAll();
      const badge = document.getElementById('notif-badge');
      if (badge) badge.style.display = PP.notify.unreadCount() > 0 ? 'block' : 'none';
    }
    if (state.currentView === 'slotting' && PP.views.slotting) PP.views.slotting.render();
    if (state.currentView === 'imports' && PP.views.imports) PP.views.imports.render();
    if (state.currentView === 'customers' && PP.views.customers) PP.views.customers.render();
    if (state.currentView === 'suppliers' && PP.views.suppliers) PP.views.suppliers.render();
    if (state.currentView === 'purchases' && PP.views.purchases) PP.views.purchases.render();
    if (state.currentView === 'sales' && PP.views.sales) PP.views.sales.render();
    if (state.currentView === 'users' && PP.views.users) PP.views.users.render();
    if (state.currentView === 'dash-reception'   && PP.views['dash-reception'])   PP.views['dash-reception'].render();
    if (state.currentView === 'dash-expeditions' && PP.views['dash-expeditions']) PP.views['dash-expeditions'].render();
    if (state.currentView === 'dash-purchases'   && PP.views['dash-purchases'])   PP.views['dash-purchases'].render();
    if (state.currentView === 'dash-sales'       && PP.views['dash-sales'])       PP.views['dash-sales'].render();
    if (PP.views.reports) PP.views.reports.render();

    const truckBadge = document.getElementById('badge-trucks');
    if (truckBadge && PP.trucks) {
      const s = PP.trucks.summary();
      truckBadge.textContent = (s.counts.scheduled || 0) + (s.counts.received || 0);
    }
  }

  PP.app = {
    init, state,
    afterLogin,
    go, showView,
    rebuildLayout, resizeRenderer,
    openModal, closeModal, toast,
    openManualModal, openImportModal, openOrderInWarehouse,
    generateBulkDemo,
    refreshAll,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
