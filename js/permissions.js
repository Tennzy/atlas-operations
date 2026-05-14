// PickingPro · permissions.js
// Matriz de roles y permisos. 7 roles fijos.
//
// Cada rol declara su lista de "scopes" (con comodines):
//   '*'                = todo
//   'view.*'           = todas las vistas con ese prefijo
//   'inventory.read'   = solo lectura de inventario
//   'purchases.write'  = puede crear/editar compras
//
// Las vistas piden un scope al filtrarse en el sidebar (PP.permissions.canView)
// y al renderizar se aplican modos read-only si solo hay scope .read.

(function () {
  const PP = (window.PP = window.PP || {});

  const ROLES = {
    programmer: {
      label: 'Programador',
      color: '#a855f7',
      scopes: ['*'],
      defaultView: 'dashboard',
    },
    director: {
      label: 'Administrador',
      color: '#0ea5e9',
      scopes: [
        'dashboard.global',
        'dashboard.reception', 'dashboard.expeditions', 'dashboard.purchases', 'dashboard.sales',
        'queue.read', 'reception.read',
        'warehouse.read', 'inventory.read', 'articles.write',
        'production.write',     // Administrador gestiona producción
        'staff.write',          // Dirección puede gestionar plantilla
        'users.write',          // Dirección puede crear / editar usuarios
        'license.write',        // Dirección puede gestionar licencia
        'slotting.read',
        'reports.read', 'imports.read',
        'purchases.read', 'sales.read',
        'customers.read', 'suppliers.read',
        'account.self',
      ],
      defaultView: 'dashboard',
    },
    sales: {
      label: 'Ventas',
      color: '#22c55e',
      scopes: [
        'dashboard.sales',
        'sales.write', 'customers.write',
        'queue.read', 'inventory.read', 'articles.read',
        'reports.read', 'imports.read',
        'account.self',
      ],
      defaultView: 'dash-sales',
    },
    purchases: {
      label: 'Compras',
      color: '#f59e0b',
      scopes: [
        'dashboard.purchases',
        'purchases.write', 'suppliers.write',
        'articles.write',         // Compras gestiona el maestro de artículos
        'production.read',        // Compras consulta producción para planificar
        'reception.read', 'inventory.read',
        'reports.read', 'imports.read',
        'account.self',
      ],
      defaultView: 'dash-purchases',
    },
    reception: {
      label: 'Entradas (Recepción)',
      color: '#06b6d4',
      scopes: [
        'dashboard.reception',
        'reception.write',
        'purchases.read',
        'warehouse.read', 'inventory.read', 'articles.read',
        'reports.read', 'imports.read',
        'account.self',
      ],
      defaultView: 'dash-reception',
    },
    expeditions: {
      label: 'Expediciones',
      color: '#ff6b47',
      scopes: [
        'dashboard.expeditions',
        'queue.write',
        'warehouse.write',
        'slotting.write',
        'inventory.read', 'articles.read',
        'sales.read',
        'reports.read', 'imports.read',
        'account.self',
      ],
      defaultView: 'dash-expeditions',
    },
    operator: {
      label: 'Operario básico',
      color: '#94a3b8',
      scopes: [
        'queue.execute',     // ejecutar picking de pedidos asignados
        'warehouse.execute', // animar simulación
        'inventory.read', 'articles.read',
        'account.self',
      ],
      defaultView: 'warehouse',
    },
  };

  // Mapea cada vista (view id en index.html) al scope mínimo necesario.
  // Si una vista admite varios niveles, declaramos write y la lógica
  // de cada vista decide si entra en read-only.
  const VIEWS = {
    'dashboard':       { scope: 'dashboard.global',     label: 'Dashboard global',   group: 'home' },
    'dash-reception':  { scope: 'dashboard.reception',  label: 'Dashboard Entradas', group: 'home' },
    'dash-expeditions':{ scope: 'dashboard.expeditions',label: 'Dashboard Expediciones', group: 'home' },
    'dash-purchases':  { scope: 'dashboard.purchases',  label: 'Dashboard Compras',  group: 'home' },
    'dash-sales':      { scope: 'dashboard.sales',      label: 'Dashboard Ventas',   group: 'home' },

    'reception':  { scope: 'reception',  label: 'Recepción · camiones', group: 'in', icon: 'truck' },
    'purchases':  { scope: 'purchases',  label: 'Compras', group: 'in', icon: 'cart' },
    'suppliers':  { scope: 'suppliers',  label: 'Proveedores', group: 'in', icon: 'building' },

    'queue':      { scope: 'queue',      label: 'Pedidos picking', group: 'out', icon: 'box' },
    'sales':      { scope: 'sales',      label: 'Ventas', group: 'out', icon: 'invoice' },
    'customers':  { scope: 'customers',  label: 'Clientes', group: 'out', icon: 'people' },
    'warehouse':  { scope: 'warehouse',  label: 'Almacén', group: 'out', icon: 'building2' },
    'slotting':   { scope: 'slotting',   label: 'Slotting', group: 'out', icon: 'sun' },

    'inventory':  { scope: 'inventory',  label: 'Inventario', group: 'stock', icon: 'cube' },
    'articles':   { scope: 'articles',   label: 'Artículos',  group: 'stock', icon: 'tag' },

    'production': { scope: 'production', label: 'Órdenes',    group: 'prod', icon: 'factory' },
    'bom':        { scope: 'production', label: 'Recetas',    group: 'prod', icon: 'recipe' },

    'staff':      { scope: 'staff',      label: 'Operarios', group: 'org', icon: 'users' },
    'users':      { scope: 'users',      label: 'Usuarios',  group: 'org', icon: 'shield' },

    'reports':    { scope: 'reports',    label: 'Reportes',  group: 'analysis', icon: 'chart' },

    'imports':    { scope: 'imports',    label: 'Importar Excel', group: 'system', icon: 'upload' },
    'license':    { scope: 'license',    label: 'Licencia',  group: 'system', icon: 'shield' },
    'settings':   { scope: 'settings',   label: 'Ajustes',   group: 'system', icon: 'gear' },
  };

  const GROUPS = {
    home:     { label: '',                  order: 0 },
    in:       { label: 'Entradas',          order: 1 },
    out:      { label: 'Expediciones',      order: 2 },
    stock:    { label: 'Inventario',        order: 3 },
    prod:     { label: 'Producción',        order: 4 },
    org:      { label: 'Organización',      order: 5 },
    analysis: { label: 'Análisis',          order: 6 },
    system:   { label: 'Sistema',           order: 7 },
  };

  // ============== API ==============
  function rolesList() {
    return Object.entries(ROLES).map(([id, r]) => ({ id, ...r }));
  }
  function getRole(roleId) { return ROLES[roleId] || null; }
  function getView(viewId) { return VIEWS[viewId] || null; }

  function expandScopes(role) {
    if (!role) return [];
    return role.scopes || [];
  }

  function matchesScope(roleScopes, requested) {
    if (!requested) return true;
    if (!roleScopes || roleScopes.length === 0) return false;
    if (roleScopes.includes('*')) return true;
    if (roleScopes.includes(requested)) return true;
    // Match wildcards: 'dashboard.*' cubre 'dashboard.reception'
    for (const s of roleScopes) {
      if (s.endsWith('.*')) {
        const prefix = s.slice(0, -2);
        if (requested === prefix || requested.startsWith(prefix + '.')) return true;
      }
    }
    // Si el scope solicitado tiene sufijo `.read`, cualquier scope sobre la
    // misma base lo cubre.
    if (requested.endsWith('.read')) {
      const base = requested.slice(0, -5);
      for (const s of roleScopes) {
        if (s === base || s.startsWith(base + '.')) return true;
      }
    }
    // Si el scope solicitado es un prefijo simple (sin sufijo), cualquier
    // scope que empiece con ese prefijo + '.' lo cubre. Ej: tener 'users.write'
    // implica tener acceso al módulo 'users' completo.
    if (!requested.includes('.')) {
      for (const s of roleScopes) {
        if (s === requested || s.startsWith(requested + '.')) return true;
      }
    }
    return false;
  }

  function can(scope) {
    const user = PP.auth && PP.auth.currentUser();
    if (!user) return false;
    const role = ROLES[user.role];
    if (!role) return false;
    return matchesScope(role.scopes, scope);
  }

  function canView(viewId) {
    const v = VIEWS[viewId];
    if (!v) return false;
    return can(v.scope);
  }

  function canWrite(viewId) {
    const v = VIEWS[viewId];
    if (!v) return false;
    return can(v.scope + '.write') || can(v.scope);
  }

  function visibleViewsForUser() {
    const user = PP.auth && PP.auth.currentUser();
    if (!user) return [];
    return Object.entries(VIEWS)
      .filter(([id]) => canView(id))
      .map(([id, v]) => ({ id, ...v }));
  }

  PP.permissions = {
    ROLES, VIEWS, GROUPS,
    rolesList, getRole, getView, expandScopes,
    can, canView, canWrite,
    visibleViewsForUser,
  };
})();
