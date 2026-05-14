// ATLAS Operations · demo-seed.js
// Solo en modo NAVEGADOR (no Electron): si no hay datos en localStorage,
// rellena con datos demo realistas para que la app se vea "viva" cuando
// alguien la abre por primera vez en un browser.

(function () {
  const PP = (window.PP = window.PP || {});

  function alreadySeeded() {
    try { return localStorage.getItem('ppent.v1.users') !== null; } catch (_e) { return false; }
  }

  function set(k, v) { localStorage.setItem('ppent.v1.' + k, JSON.stringify(v)); }

  async function hashPass(username, password) {
    const data = `${username.toLowerCase()}::pp-ent-1::${password}`;
    const buf = new TextEncoder().encode(data);
    const out = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(out)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function seed() {
    if (alreadySeeded()) return;
    if (window.dbAPI && window.dbAPI.isElectron) return;  // solo navegador
    console.log('[demo-seed] Sembrando datos demo en navegador…');

    const now = new Date();
    const isoNow = now.toISOString();
    const minus = (days) => new Date(now.getTime() - days * 86400000).toISOString();

    // ====== USERS ======
    const adminPwd = await hashPass('admin', 'admin');
    const opPwd = await hashPass('op1', 'op1');
    set('users', [
      { username: 'admin', fullName: 'Administrador Demo', passwordHash: adminPwd, role: 'programmer', active: true, createdAt: minus(30), lastLogin: isoNow },
      { username: 'maria', fullName: 'María López',        passwordHash: adminPwd, role: 'expeditions', active: true, createdAt: minus(20), lastLogin: minus(1) },
      { username: 'carlos', fullName: 'Carlos Ruiz',       passwordHash: adminPwd, role: 'reception',   active: true, createdAt: minus(15), lastLogin: minus(0.5) },
      { username: 'lucia', fullName: 'Lucía Pérez',        passwordHash: adminPwd, role: 'sales',       active: true, createdAt: minus(10), lastLogin: minus(2) },
      { username: 'op1',   fullName: 'Operario Demo',      passwordHash: opPwd,    role: 'operator',    active: true, createdAt: minus(5),  lastLogin: minus(0.2) },
    ]);

    // ====== STAFF (operarios físicos) ======
    set('staff', [
      { id: 1, name: 'Marta López',  role: 'Senior · turno mañana',   speed: 1.4, active: true,  color: '#ff6b47' },
      { id: 2, name: 'Carlos Ruiz',  role: 'Operario · turno mañana', speed: 1.2, active: true,  color: '#3b82f6' },
      { id: 3, name: 'Lucía Pérez',  role: 'Operario · turno tarde',  speed: 1.3, active: true,  color: '#22c55e' },
      { id: 4, name: 'David Soler',  role: 'Junior · turno tarde',    speed: 1.0, active: false, color: '#a855f7' },
    ]);

    // ====== REFS (artículos) ======
    const FAMILIES = ['Tornillería', 'Eléctrico', 'Hidráulico', 'Pinturas', 'Lubricantes', 'Empaquetado'];
    const refs = [];
    for (let i = 1; i <= 30; i++) {
      const family = FAMILIES[i % FAMILIES.length];
      refs.push({
        code: `A-${String(1000 + i).padStart(4, '0')}`,
        description: `${family} · modelo ${100 + i}`,
        family,
        uom: 'UN',
        unitsPerBox: [10, 25, 50, 100][i % 4],
        boxesPerPallet: [12, 24, 48][i % 3],
        weightKg: +(0.05 + Math.random() * 5).toFixed(2),
        barcode: `841234${String(5000000 + i).padStart(7, '0')}`,
        active: i % 13 !== 0,
        createdAt: minus(20),
        updatedAt: minus(5),
      });
    }
    set('refs', refs);

    // ====== CUSTOMERS / SUPPLIERS ======
    set('customers', [
      { code: 'C-000001', name: 'Distribuciones Mediterráneo SL', cif: 'B12345678', city: 'Tarragona', contact: 'Joan Ribas', email: 'joan@distmed.es', phone: '977 123 456', paymentTerms: '30 días', active: true, createdAt: minus(25) },
      { code: 'C-000002', name: 'LogiBerica SA',                  cif: 'A87654321', city: 'Barcelona', contact: 'Anna Vila',  email: 'a.vila@logiberica.es', phone: '932 555 444', paymentTerms: '60 días', active: true, createdAt: minus(20) },
      { code: 'C-000003', name: 'Frutícola Tarraco',              cif: 'B11223344', city: 'Reus',      contact: 'Pere Soler', email: 'pere@frutarraco.com',  phone: '977 888 999', paymentTerms: 'Contado',  active: true, createdAt: minus(15) },
      { code: 'C-000004', name: 'Iberlogistic',                   cif: 'A99887766', city: 'Valencia',  contact: 'Marta Gil',  email: 'mgil@iberlogistic.es', phone: '963 222 111', paymentTerms: '30 días',  active: true, createdAt: minus(10) },
    ]);
    set('suppliers', [
      { code: 'PRV-00001', name: 'Tornillería Industrial SA',     cif: 'A11111111', city: 'Bilbao',    contact: 'Iker Etxe',  email: 'iker@tornind.com', phone: '944 111 222', leadTimeDays: 7,  active: true, createdAt: minus(40) },
      { code: 'PRV-00002', name: 'Pinturas del Norte SL',         cif: 'B22222222', city: 'Santander', contact: 'Lorena Paz', email: 'lorena@pinorte.es', phone: '942 333 444', leadTimeDays: 14, active: true, createdAt: minus(35) },
      { code: 'PRV-00003', name: 'Hidráulica Mediterránea',       cif: 'B33333333', city: 'Castellón', contact: 'Sergi Mas',  email: 'smas@hidromed.es', phone: '964 555 666', leadTimeDays: 5,  active: true, createdAt: minus(30) },
    ]);

    // ====== STOCK (en algunas ubicaciones) ======
    const stock = {};
    for (let i = 0; i < 24; i++) {
      const aisle = (i % 15) + 1;
      const ubic = ((i * 7) % 168) + 1;
      const height = (i % 7) + 1;
      const prefix = height <= 2 ? 'PS' : 'PK';
      const sku = `${prefix}-${String(aisle).padStart(2, '0')}-${String(ubic).padStart(3, '0')}-${String(height).padStart(2, '0')}`;
      const ref = refs[i % refs.length];
      stock[sku] = {
        sku,
        refCode: ref.code,
        qty: Math.floor(20 + Math.random() * 480),
        lot: `L25-${String.fromCharCode(65 + (i % 6))}`,
        updatedAt: minus(2),
      };
    }
    set('stock', stock);

    // ====== MOVEMENTS (histórico de salidas para que el dashboard tenga datos) ======
    const movs = [];
    let movId = 1;
    for (let d = 0; d < 14; d++) {
      const n = 5 + Math.floor(Math.random() * 12);
      for (let k = 0; k < n; k++) {
        const ref = refs[Math.floor(Math.random() * refs.length)];
        const skuKey = Object.keys(stock)[Math.floor(Math.random() * Object.keys(stock).length)];
        movs.push({
          id: `M-25-${String(movId++).padStart(6, '0')}`,
          ts: minus(d + Math.random()),
          type: 'out',
          refCode: ref.code,
          sku: skuKey,
          qty: 1 + Math.floor(Math.random() * 12),
          orderId: `P-25-${String(d * 10 + k).padStart(4, '0')}`,
          operator: 1 + (k % 3),
        });
      }
    }
    set('movements', movs);

    // ====== HISTORY (pedidos completados para charts) ======
    const history = [];
    for (let d = 0; d < 14; d++) {
      const n = 1 + Math.floor(Math.random() * 5);
      for (let k = 0; k < n; k++) {
        const naive = 200 + Math.floor(Math.random() * 800);
        const optimized = Math.floor(naive * (0.55 + Math.random() * 0.25));
        history.push({
          id: `P-25-${String(d * 10 + k).padStart(4, '0')}`,
          client: ['Distribuciones Mediterráneo', 'LogiBerica SA', 'Frutícola Tarraco', 'Iberlogistic'][k % 4],
          completedAt: minus(d + Math.random()),
          lines: 8 + Math.floor(Math.random() * 22),
          naive, optimized,
          savings: Math.round((1 - optimized / naive) * 100),
          timeSeconds: 600 + Math.floor(Math.random() * 1800),
          operators: 1 + (k % 3),
          assigned: [1, 2, 3].slice(0, 1 + (k % 3)),
        });
      }
    }
    set('history', history);

    // ====== QUEUE (pedidos abiertos) ======
    set('queue', [
      { id: 'P-25-1001', client: 'Distribuciones Mediterráneo', source: 'manual', status: 'pending',   createdAt: minus(0.3), updatedAt: minus(0.3), lines: Array.from({ length: 12 }, (_, i) => ({ sku: 'PK-04-023-04', slot: { aisle: 4, ubic: 23, height: 4, rackX: 0, rackY: 0, accessX: 0, accessY: 0, block: 1, depth: 1, pos: 1 }, qty: 1, ref: '', desc: '' })), errors: [], naive: null, optimized: null, savings: null, operators: 1, strategy: 'balanced', assigned: [], completedAt: null, timeSeconds: null },
      { id: 'P-25-1002', client: 'LogiBerica SA',                source: 'demo',   status: 'optimized', createdAt: minus(0.5), updatedAt: minus(0.4), lines: Array.from({ length: 8  }, () => ({ sku: 'PS-02-005-01', slot: { aisle: 2, ubic: 5, height: 1, rackX: 0, rackY: 0, accessX: 0, accessY: 0, block: 1, depth: 1, pos: 1 }, qty: 1, ref: '', desc: '' })), errors: [], naive: 480, optimized: 290, savings: 40, operators: 2, strategy: 'balanced', assigned: [], completedAt: null, timeSeconds: 720 },
      { id: 'P-25-1003', client: 'Frutícola Tarraco',            source: 'manual', status: 'pending',   createdAt: minus(0.1), updatedAt: minus(0.1), lines: Array.from({ length: 22 }, () => ({ sku: 'PK-08-045-05', slot: { aisle: 8, ubic: 45, height: 5, rackX: 0, rackY: 0, accessX: 0, accessY: 0, block: 1, depth: 1, pos: 1 }, qty: 1, ref: '', desc: '' })), errors: [], naive: null, optimized: null, savings: null, operators: 1, strategy: 'balanced', assigned: [], completedAt: null, timeSeconds: null },
    ]);

    // ====== TRUCKS ======
    set('trucks', [
      { id: 'T-25-000001', supplier: 'Tornillería Industrial SA',  plate: '1234 ABC', eta: minus(-1), receivedAt: null, placedAt: null, status: 'scheduled', lines: Array.from({ length: 5 }, (_, i) => ({ refCode: refs[i].code, qty: 200, lot: 'L25-A', placedAt: null })), note: '' },
      { id: 'T-25-000002', supplier: 'Pinturas del Norte SL',      plate: '5678 DEF', eta: minus(0.5),  receivedAt: minus(0.5), placedAt: null, status: 'received',  lines: Array.from({ length: 3 }, (_, i) => ({ refCode: refs[i + 5].code, qty: 120, lot: 'L25-B', placedAt: null })), note: '' },
    ]);

    // ====== PURCHASE ORDERS ======
    set('purchaseOrders', [
      { id: 'PO-25-000001', supplierCode: 'PRV-00001', supplierName: 'Tornillería Industrial SA',  orderDate: minus(3), eta: minus(-1), status: 'confirmed', lines: refs.slice(0, 5).map(r => ({ refCode: r.code, qty: 200, unitPrice: 1.20, lot: 'L25-A' })), truckId: 'T-25-000001', total: 1200, createdBy: 'admin', createdAt: minus(3), updatedAt: minus(2), note: '' },
      { id: 'PO-25-000002', supplierCode: 'PRV-00002', supplierName: 'Pinturas del Norte SL',      orderDate: minus(7), eta: minus(0.5), status: 'received',  lines: refs.slice(5, 8).map(r => ({ refCode: r.code, qty: 120, unitPrice: 8.50, lot: 'L25-B' })), truckId: 'T-25-000002', total: 3060, createdBy: 'admin', createdAt: minus(7), updatedAt: minus(0.5), note: '' },
      { id: 'PO-25-000003', supplierCode: 'PRV-00003', supplierName: 'Hidráulica Mediterránea',    orderDate: minus(1), eta: minus(-3), status: 'draft',     lines: refs.slice(10, 13).map(r => ({ refCode: r.code, qty: 50, unitPrice: 22.00 })), truckId: null, total: 3300, createdBy: 'admin', createdAt: minus(1), updatedAt: minus(1), note: 'Pendiente de aprobación' },
    ]);

    // ====== SALES ORDERS ======
    set('salesOrders', [
      { id: 'SO-25-000001', customerCode: 'C-000001', customerName: 'Distribuciones Mediterráneo SL', orderDate: minus(2), requestedDelivery: minus(-2), status: 'confirmed',  lines: refs.slice(0, 6).map(r => ({ refCode: r.code, qty: 30, unitPrice: 12 })), pickOrderId: 'P-25-1001', total: 2160, createdBy: 'lucia', createdAt: minus(2), updatedAt: minus(1), note: '' },
      { id: 'SO-25-000002', customerCode: 'C-000002', customerName: 'LogiBerica SA',                  orderDate: minus(5), requestedDelivery: minus(-5), status: 'in-picking', lines: refs.slice(6, 10).map(r => ({ refCode: r.code, qty: 50, unitPrice: 18 })), pickOrderId: 'P-25-1002', total: 3600, createdBy: 'lucia', createdAt: minus(5), updatedAt: minus(0.5), note: '' },
      { id: 'SO-25-000003', customerCode: 'C-000003', customerName: 'Frutícola Tarraco',              orderDate: minus(0.5), requestedDelivery: minus(-1), status: 'draft',    lines: refs.slice(10, 14).map(r => ({ refCode: r.code, qty: 20, unitPrice: 25 })), pickOrderId: null,         total: 2000, createdBy: 'lucia', createdAt: minus(0.5), updatedAt: minus(0.5), note: '' },
    ]);

    // ====== BOM (recetas) ======
    set('bom', [
      { id: 'BOM-25-000001', productCode: 'A-1015', yieldQty: 1, components: [
        { refCode: 'A-1001', qty: 4, scrap: 0.05 },
        { refCode: 'A-1002', qty: 2 },
        { refCode: 'A-1005', qty: 1, scrap: 0.02 },
      ], active: true, notes: 'Producto principal · receta validada', createdBy: 'admin', createdAt: minus(15), updatedAt: minus(15) },
      { id: 'BOM-25-000002', productCode: 'A-1020', yieldQty: 10, components: [
        { refCode: 'A-1003', qty: 50 },
        { refCode: 'A-1006', qty: 20, scrap: 0.10 },
      ], active: true, notes: '', createdBy: 'admin', createdAt: minus(10), updatedAt: minus(10) },
    ]);

    // ====== MANUFACTURING ORDERS ======
    set('manufacturingOrders', [
      { id: 'MO-25-000001', productCode: 'A-1015', productDesc: 'Tornillería · modelo 115', qtyPlanned: 100, qtyProduced: 0, bomId: 'BOM-25-000001', materials: [
        { refCode: 'A-1001', qty: 420 },
        { refCode: 'A-1002', qty: 200 },
        { refCode: 'A-1005', qty: 102 },
      ], status: 'planned', startDate: minus(0), dueDate: minus(-5), completedAt: null, notes: 'Lote para semana 19', createdBy: 'admin', createdAt: minus(0), updatedAt: minus(0) },
      { id: 'MO-25-000002', productCode: 'A-1020', productDesc: 'Eléctrico · modelo 120',   qtyPlanned: 50,  qtyProduced: 50, bomId: 'BOM-25-000002', materials: [
        { refCode: 'A-1003', qty: 250 },
        { refCode: 'A-1006', qty: 110 },
      ], status: 'done', startDate: minus(8), dueDate: minus(2), completedAt: minus(2), notes: '', createdBy: 'admin', createdAt: minus(8), updatedAt: minus(2) },
    ]);

    // ====== OPERATOR PICKS (eficiencia) ======
    const picks = [];
    let pickId = 1;
    for (let d = 0; d < 14; d++) {
      const n = 10 + Math.floor(Math.random() * 30);
      for (let k = 0; k < n; k++) {
        const opId = 1 + (k % 3);
        const isFloor = Math.random() > 0.6;
        const height = isFloor ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 5);
        const stdT = isFloor ? 6 : 12 + (height - 2) * 4 * 2;
        const realT = stdT * (0.7 + Math.random() * 0.7);  // 70% a 140% del estándar
        picks.push({
          id: `PK-25-${String(pickId++).padStart(6, '0')}`,
          ts: minus(d + Math.random()),
          operatorId: opId,
          orderId: `P-25-${String(d * 5 + k).padStart(4, '0')}`,
          sku: 'PK-01-001-01',
          refCode: refs[k % refs.length].code,
          height,
          qty: 1 + Math.floor(Math.random() * 3),
          standardTimeS: Math.round(stdT),
          realTimeS: Math.round(realT),
          source: 'simulation',
        });
      }
    }
    set('operatorPicks', picks);

    // ====== COST PARAMS (defaults) ======
    set('costParams', {
      floorMaxLevel: 2,
      metersPerCell: 1.0,
      floorSpeed: 1.4,
      aisleSpeed: 0.6,
      crossSpeed: 1.2,
      aisleEntryTime: 15,
      aisleExitTime: 10,
      levelLiftTime: 4,
      floorPickTime: 6,
      heightPickTime: 12,
      setupTimePerOrder: 30,
    });

    // SETTINGS + SEQ
    set('settings', { slotting: { windowDays: 90 }, speed: 1.2, pickTime: 8 });
    set('sequence', { P: 1003, M: 200, T: 2, BOM: 2, MO: 2, PO: 3, SO: 3, C: 4, PROV: 3, PK: pickId });

    console.log('[demo-seed] Demo poblada · usuario admin / contraseña admin');
  }

  // Auto-run on load (solo si no hay sesión Electron y no hay datos)
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.dbAPI || !window.dbAPI.isElectron) {
      seed().catch(err => console.error('[demo-seed] error:', err));
    }
  });

  PP.demoSeed = { seed };
})();
