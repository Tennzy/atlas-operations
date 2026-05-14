// PickingPro · data/refs.js
// Maestro de REFERENCIAS (artículos), no confundir con ubicaciones físicas.
//
// Forma:
//   {
//     code:       'A-1234',           // código de artículo (Spyro)
//     description:'Tornillo M8x40 zinc',
//     family:     'Tornillería',
//     uom:        'UN',               // unidad de medida
//     unitsPerBox:50,
//     boxesPerPallet: 24,
//     weightKg:   0.012,
//     barcode:    '8412345000123',    // EAN
//     active:     true,
//     createdAt:  ISO,
//     updatedAt:  ISO,
//   }
//
// Expone:  PP.refs = { all, byCode, upsert, upsertBulk, remove, count, search }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('refs', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('refs', arr); }

  function all() { return load(); }
  function byCode(code) {
    const c = String(code || '').trim().toUpperCase();
    return load().find(r => (r.code || '').toUpperCase() === c) || null;
  }
  function count() { return load().length; }

  function upsert(ref) {
    if (!ref || !ref.code) return null;
    const arr = load();
    const code = String(ref.code).trim();
    const upper = code.toUpperCase();
    const idx = arr.findIndex(r => (r.code || '').toUpperCase() === upper);
    const now = new Date().toISOString();
    if (idx >= 0) {
      arr[idx] = {
        ...arr[idx],
        ...ref,
        code,
        updatedAt: now,
      };
    } else {
      arr.push({
        active: true,
        ...ref,
        code,
        createdAt: now,
        updatedAt: now,
      });
    }
    save(arr);
    return arr.find(r => (r.code || '').toUpperCase() === upper);
  }

  function upsertBulk(rows) {
    const arr = load();
    const map = new Map(arr.map(r => [(r.code || '').toUpperCase(), r]));
    const now = new Date().toISOString();
    let added = 0, updated = 0;
    for (const ref of rows) {
      if (!ref || !ref.code) continue;
      const code = String(ref.code).trim();
      const k = code.toUpperCase();
      if (map.has(k)) {
        const existing = map.get(k);
        Object.assign(existing, ref, { code, updatedAt: now });
        updated++;
      } else {
        const fresh = { active: true, ...ref, code, createdAt: now, updatedAt: now };
        map.set(k, fresh);
        arr.push(fresh);
        added++;
      }
    }
    save(arr);
    return { added, updated, total: arr.length };
  }

  function remove(code) {
    const upper = String(code || '').toUpperCase();
    save(load().filter(r => (r.code || '').toUpperCase() !== upper));
  }

  function search(query) {
    if (!query) return load();
    const q = String(query).toLowerCase();
    return load().filter(r =>
      (r.code || '').toLowerCase().includes(q) ||
      (r.description || '').toLowerCase().includes(q) ||
      (r.family || '').toLowerCase().includes(q) ||
      (r.barcode || '').toLowerCase().includes(q));
  }

  PP.refs = { all, byCode, upsert, upsertBulk, remove, count, search };
})();
