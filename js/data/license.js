// ATLAS Operations · data/license.js
// Sistema de licencias con planes Demo + 4 pagos + Enterprise custom.
//
// Almacenamiento: localStorage/SQLite vía PP.persistence con key 'license'.
//
// Estructura persistida:
//   {
//     plan:        'demo' | 'starter' | 'professional' | 'business' | 'enterprise',
//     startedAt:   ISO,
//     expiresAt:   ISO,       // null = sin caducidad (enterprise on-premise)
//     activatedAt: ISO | null,
//     key:         '...' | null,   // clave de activación si es de pago
//     email:       '...' | null,   // email de registro
//     companyName: '...' | null,
//   }

(function () {
  const PP = (window.PP = window.PP || {});

  // ============== DEFINICIÓN DE PLANES ==============
  const PLANS = {
    demo: {
      id: 'demo',
      name: 'Demo',
      tag: 'Gratis · 7 días',
      price: 0,
      currency: '€',
      period: '7 días',
      yearlyPrice: null,
      featured: false,
      color: '#94a3b8',
      ctaLabel: 'Iniciar prueba',
      maxUsers: 999,
      maxWarehouses: 1,
      maxLocations: 5000,
      features: [
        { included: true, text: 'Todas las funciones desbloqueadas' },
        { included: true, text: 'Sin límite de usuarios durante la prueba' },
        { included: true, text: 'Hasta 5 000 ubicaciones' },
        { included: true, text: 'Datos demo precargados' },
        { included: false, text: 'Soporte técnico' },
        { included: false, text: 'Renovable (1 vez por licencia)' },
      ],
      modules: ['warehouse', 'picking', 'reception', 'inventory', 'articles', 'production', 'slotting', 'sales', 'purchases', 'imports', 'reports', 'staff', 'users'],
    },
    starter: {
      id: 'starter',
      name: 'Starter',
      tag: 'Para empezar',
      price: 49,
      currency: '€',
      period: 'mes',
      yearlyPrice: 490,       // 2 meses gratis
      featured: false,
      color: '#06b6d4',
      ctaLabel: 'Activar Starter',
      maxUsers: 1,
      maxWarehouses: 1,
      maxLocations: 5000,
      features: [
        { included: true, text: '1 usuario · 1 almacén' },
        { included: true, text: 'Hasta 5 000 ubicaciones' },
        { included: true, text: 'Recepción, Almacén, Inventario, Pedidos picking' },
        { included: true, text: 'Importación Excel (Spyro/Ulises)' },
        { included: true, text: 'Soporte email · respuesta 48h' },
        { included: false, text: 'Producción, Slotting, Multi-rol' },
        { included: false, text: 'API REST · integraciones' },
      ],
      modules: ['warehouse', 'picking', 'reception', 'inventory', 'articles', 'imports', 'reports'],
    },
    professional: {
      id: 'professional',
      name: 'Professional',
      tag: 'El más elegido',
      price: 149,
      currency: '€',
      period: 'mes',
      yearlyPrice: 1490,
      featured: true,         // resaltado
      color: '#ff6b47',
      ctaLabel: 'Activar Professional',
      maxUsers: 5,
      maxWarehouses: 1,
      maxLocations: 20000,
      features: [
        { included: true, text: '5 usuarios · 1 almacén' },
        { included: true, text: 'Hasta 20 000 ubicaciones' },
        { included: true, text: 'TODOS los módulos: WMS + ERP completo' },
        { included: true, text: 'Producción · Recetas · Slotting' },
        { included: true, text: 'Auditoría básica' },
        { included: true, text: 'Soporte email · respuesta 24h' },
        { included: false, text: 'API REST · multi-almacén · SLA' },
      ],
      modules: ['*'],
    },
    business: {
      id: 'business',
      name: 'Business',
      tag: 'Para escalar',
      price: 299,
      currency: '€',
      period: 'mes',
      yearlyPrice: 2990,
      featured: false,
      color: '#8b5cf6',
      ctaLabel: 'Activar Business',
      maxUsers: 15,
      maxWarehouses: 3,
      maxLocations: 100000,
      features: [
        { included: true, text: '15 usuarios · hasta 3 almacenes' },
        { included: true, text: 'Hasta 100 000 ubicaciones' },
        { included: true, text: 'Todo Professional incluido' },
        { included: true, text: 'API REST · integraciones Spyro/Ulises' },
        { included: true, text: 'Backups automáticos cloud' },
        { included: true, text: 'Soporte telefónico · SLA 99.9%' },
        { included: false, text: 'On-premise dedicado · custom dev' },
      ],
      modules: ['*'],
    },
    enterprise: {
      id: 'enterprise',
      name: 'Enterprise',
      tag: 'Hecho a medida',
      price: null,            // contactar
      currency: '€',
      period: 'personalizado',
      yearlyPrice: null,
      featured: false,
      color: '#e63c1e',
      ctaLabel: 'Contactar ventas',
      maxUsers: 9999,
      maxWarehouses: 99,
      maxLocations: 9999999,
      features: [
        { included: true, text: 'Usuarios y almacenes ilimitados' },
        { included: true, text: 'Despliegue on-premise dedicado' },
        { included: true, text: 'Integraciones custom (SAP, Sage, etc.)' },
        { included: true, text: 'Account manager dedicado' },
        { included: true, text: 'Formación in-situ' },
        { included: true, text: 'SLA 99.99% · soporte 24/7' },
        { included: true, text: 'Roadmap de funciones a medida' },
      ],
      modules: ['*'],
    },
  };

  // ============== STORAGE ==============
  function load() {
    return PP.persistence.get('license', null);
  }
  function save(lic) {
    PP.persistence.set('license', lic);
  }

  // ============== CÁLCULO DE ESTADO ==============
  function current() {
    const stored = load();
    if (!stored || !stored.plan) {
      return { status: 'none', plan: null, daysLeft: 0, expiresAt: null };
    }
    const plan = PLANS[stored.plan] || PLANS.demo;
    const now = Date.now();
    const exp = stored.expiresAt ? new Date(stored.expiresAt).getTime() : null;
    let daysLeft = null;
    let status = 'active';
    if (exp != null) {
      const msLeft = exp - now;
      daysLeft = Math.ceil(msLeft / 86400000);
      if (daysLeft < 0) { status = 'expired'; daysLeft = 0; }
      else if (daysLeft === 0) { status = 'expiring'; }
      else if (daysLeft <= 7) { status = 'warning'; }
    } else {
      // sin caducidad (enterprise on-premise)
      status = 'active';
      daysLeft = null;
    }
    return {
      status,                    // 'none' | 'active' | 'warning' | 'expiring' | 'expired'
      plan,                      // objeto del plan
      planId: stored.plan,
      startedAt: stored.startedAt,
      expiresAt: stored.expiresAt,
      activatedAt: stored.activatedAt,
      daysLeft,
      key: stored.key || null,
      email: stored.email || null,
      companyName: stored.companyName || null,
      raw: stored,
    };
  }

  // ============== ACCIONES ==============
  function startDemo(opts = {}) {
    const now = new Date();
    const exp = new Date(now.getTime() + 7 * 86400000);
    const lic = {
      plan: 'demo',
      startedAt: now.toISOString(),
      expiresAt: exp.toISOString(),
      activatedAt: now.toISOString(),
      key: null,
      email: opts.email || null,
      companyName: opts.companyName || null,
    };
    save(lic);
    return current();
  }

  // ============== ACTIVACIÓN DE CLAVE ==============
  // Formato simple offline: ATLAS-<PLAN>-<DAYS>-<RANDOM>-<CHECKSUM>
  //   PLAN:     STR | PRO | BIZ | ENT
  //   DAYS:     365 o 30 etc.
  //   RANDOM:   6 chars
  //   CHECKSUM: 4 chars derivados del resto
  //
  // No es seguridad criptográfica fuerte, pero evita typos y reuso
  // accidental. Para protección real → server-side validation futura.
  const PLAN_CODE = { starter: 'STR', professional: 'PRO', business: 'BIZ', enterprise: 'ENT' };
  const CODE_PLAN = Object.fromEntries(Object.entries(PLAN_CODE).map(([k, v]) => [v, k]));

  function checksum(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    const c = Math.abs(h).toString(36).toUpperCase().padStart(4, '0').slice(0, 4);
    return c;
  }

  function parseKey(key) {
    if (!key) return null;
    const clean = String(key).trim().toUpperCase().replace(/\s+/g, '');
    const parts = clean.split('-');
    if (parts.length !== 5 || parts[0] !== 'ATLAS') return null;
    const [_, planCode, daysStr, random, sum] = parts;
    if (!CODE_PLAN[planCode]) return null;
    const days = parseInt(daysStr, 10);
    if (!Number.isFinite(days) || days < 1 || days > 3650) return null;
    const expected = checksum(`ATLAS-${planCode}-${daysStr}-${random}`);
    if (expected !== sum) return null;
    return { plan: CODE_PLAN[planCode], days, random };
  }

  function generateKey(planId, days = 365, randomStr) {
    const code = PLAN_CODE[planId];
    if (!code) throw new Error('Plan inválido: ' + planId);
    const rnd = randomStr || Math.random().toString(36).toUpperCase().slice(2, 8).padEnd(6, '0');
    const stem = `ATLAS-${code}-${days}-${rnd}`;
    return `${stem}-${checksum(stem)}`;
  }

  function activateKey(key, opts = {}) {
    const parsed = parseKey(key);
    if (!parsed) return { ok: false, error: 'Clave inválida o con errata. Comprueba que has copiado el código completo.' };
    const now = new Date();
    const exp = parsed.plan === 'enterprise' ? null : new Date(now.getTime() + parsed.days * 86400000);
    const lic = {
      plan: parsed.plan,
      startedAt: now.toISOString(),
      expiresAt: exp ? exp.toISOString() : null,
      activatedAt: now.toISOString(),
      key: key.trim().toUpperCase(),
      email: opts.email || null,
      companyName: opts.companyName || null,
    };
    save(lic);
    if (PP.audit) PP.audit.log('license.activate', { plan: parsed.plan, days: parsed.days });
    return { ok: true, license: current() };
  }

  function clear() {
    PP.persistence.remove('license');
  }

  function listPlans(includeDemo = false) {
    const ids = includeDemo
      ? ['demo', 'starter', 'professional', 'business', 'enterprise']
      : ['starter', 'professional', 'business', 'enterprise'];
    return ids.map(id => PLANS[id]);
  }

  // ============== EXPORT ==============
  PP.license = {
    PLANS,
    current,
    startDemo,
    activateKey,
    generateKey,        // útil para generar claves de prueba desde consola
    parseKey,
    clear,
    listPlans,
  };
})();
