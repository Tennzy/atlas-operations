// PickingPro · data/operatorPicks.js
// Histórico de picks individuales por operario para calcular eficiencia.
//
// Forma de un pick:
//   {
//     id:          'PK-25-000123',
//     ts:          ISO,                      // cuándo se hizo el pick
//     operatorId:  3,                        // id del staff (PP.staffMgr)
//     orderId:     'P-25-000045' | null,
//     sku:         'PK-04-023-04',           // ubicación física
//     refCode:     'A-1234' | null,
//     height:      4,                        // altura del slot (1..nHeights)
//     qty:         3,
//     standardTimeS: 22,                     // tiempo estándar (cost model)
//     realTimeS:     null | 26,              // tiempo real medido (si null, eficiencia desconocida)
//     source:      'simulation' | 'manual' | 'import',
//   }
//
// Expone: PP.operatorPicks = {
//   all, log, logBulk, byOperator, statsForOperator, statsAll, importBulk, clear
// }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('operatorPicks', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('operatorPicks', arr); }

  function nextId() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.PK || 0) + 1; seq.PK = n; PP.persistence.set('seq', seq);
    const yy = String(new Date().getFullYear()).slice(2);
    return `PK-${yy}-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function clear() { save([]); }

  function log(entry) {
    const arr = load();
    const p = {
      id: entry.id || nextId(),
      ts: entry.ts || new Date().toISOString(),
      operatorId: entry.operatorId != null ? entry.operatorId : null,
      orderId: entry.orderId || null,
      sku: String(entry.sku || '').toUpperCase(),
      refCode: entry.refCode ? String(entry.refCode).toUpperCase() : null,
      height: entry.height != null ? Number(entry.height) : null,
      qty: Math.max(0, Math.floor(Number(entry.qty) || 0)),
      standardTimeS: Number.isFinite(entry.standardTimeS) ? entry.standardTimeS : null,
      realTimeS: Number.isFinite(entry.realTimeS) ? entry.realTimeS : null,
      source: entry.source || 'simulation',
    };
    arr.push(p);
    save(arr);
    return p;
  }

  function logBulk(entries) {
    const arr = load();
    let n = 0;
    for (const e of entries) {
      arr.push({
        id: e.id || nextId(),
        ts: e.ts || new Date().toISOString(),
        operatorId: e.operatorId != null ? e.operatorId : null,
        orderId: e.orderId || null,
        sku: String(e.sku || '').toUpperCase(),
        refCode: e.refCode ? String(e.refCode).toUpperCase() : null,
        height: e.height != null ? Number(e.height) : null,
        qty: Math.max(0, Math.floor(Number(e.qty) || 0)),
        standardTimeS: Number.isFinite(e.standardTimeS) ? e.standardTimeS : null,
        realTimeS: Number.isFinite(e.realTimeS) ? e.realTimeS : null,
        source: e.source || 'simulation',
      });
      n++;
    }
    save(arr);
    return { added: n, total: arr.length };
  }

  function byOperator(operatorId, daysBack) {
    const arr = load().filter(p => p.operatorId === operatorId);
    if (!daysBack) return arr;
    const cutoff = Date.now() - daysBack * 86400000;
    return arr.filter(p => new Date(p.ts).getTime() >= cutoff);
  }

  function statsForOperator(operatorId, daysBack = 90) {
    const picks = byOperator(operatorId, daysBack);
    if (picks.length === 0) {
      return {
        operatorId,
        totalPicks: 0,
        floorPicks: 0,
        heightPicks: 0,
        totalUnits: 0,
        windowDays: daysBack,
        firstPick: null,
        lastPick: null,
        standardSeconds: 0,
        realSeconds: 0,
        efficiency: null,        // null = sin datos
        picksPerHour: null,
        unitsPerHour: null,
        avgRealSecondsPerPick: null,
        avgStandardSecondsPerPick: null,
        picksWithReal: 0,
      };
    }
    const layout = PP.app && PP.app.state && PP.app.state.layout;
    const floorMax = layout?.config?.floorMaxLevel ?? 2;
    let floor = 0, height = 0, units = 0, std = 0, real = 0, withReal = 0;
    let first = Infinity, last = -Infinity;
    for (const p of picks) {
      if (p.height != null && p.height <= floorMax) floor++;
      else if (p.height != null) height++;
      units += p.qty || 0;
      if (Number.isFinite(p.standardTimeS)) std += p.standardTimeS;
      if (Number.isFinite(p.realTimeS)) { real += p.realTimeS; withReal++; }
      const t = new Date(p.ts).getTime();
      if (t < first) first = t;
      if (t > last) last = t;
    }
    const efficiency = (real > 0 && std > 0) ? (std / real) : null;
    // picks/h: usamos tiempo real total si hay, si no estándar
    const totalSecs = real > 0 ? real : std;
    const picksPerHour = totalSecs > 0 ? (picks.length / (totalSecs / 3600)) : null;
    const unitsPerHour = totalSecs > 0 ? (units / (totalSecs / 3600)) : null;
    return {
      operatorId,
      totalPicks: picks.length,
      floorPicks: floor,
      heightPicks: height,
      totalUnits: units,
      windowDays: daysBack,
      firstPick: first === Infinity ? null : new Date(first).toISOString(),
      lastPick: last === -Infinity ? null : new Date(last).toISOString(),
      standardSeconds: Math.round(std),
      realSeconds: Math.round(real),
      efficiency,
      picksPerHour: picksPerHour != null ? Math.round(picksPerHour * 10) / 10 : null,
      unitsPerHour: unitsPerHour != null ? Math.round(unitsPerHour * 10) / 10 : null,
      avgRealSecondsPerPick: withReal > 0 ? Math.round(real / withReal) : null,
      avgStandardSecondsPerPick: picks.length > 0 ? Math.round(std / picks.length) : null,
      picksWithReal: withReal,
    };
  }

  function statsAll(daysBack = 90) {
    const map = {};
    const ops = PP.staffMgr.list();
    for (const op of ops) map[op.id] = statsForOperator(op.id, daysBack);
    return map;
  }

  function importBulk(rows) {
    return logBulk(rows.map(r => ({ ...r, source: 'import' })));
  }

  PP.operatorPicks = { all, log, logBulk, byOperator, statsForOperator, statsAll, importBulk, clear };
})();
