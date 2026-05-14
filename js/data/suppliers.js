// PickingPro · data/suppliers.js
// Maestro de proveedores (módulo Compras).

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('suppliers', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('suppliers', arr); }

  function nextCode() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.PROV || 0) + 1; seq.PROV = n; PP.persistence.set('seq', seq);
    return `PRV-${String(n).padStart(5, '0')}`;
  }

  function all() { return load(); }
  function count() { return load().length; }
  function byCode(code) {
    const k = String(code || '').toUpperCase();
    return load().find(c => (c.code || '').toUpperCase() === k) || null;
  }

  function upsert(s) {
    if (!s) return null;
    const arr = load();
    const code = s.code || nextCode();
    const idx = arr.findIndex(x => (x.code || '').toUpperCase() === code.toUpperCase());
    const now = new Date().toISOString();
    const fresh = {
      code,
      name: s.name || 'Proveedor sin nombre',
      cif: s.cif || '',
      address: s.address || '',
      city: s.city || '',
      contact: s.contact || '',
      email: s.email || '',
      phone: s.phone || '',
      leadTimeDays: s.leadTimeDays || 7,
      active: s.active !== false,
      ...(idx >= 0 ? arr[idx] : { createdAt: now }),
      ...s,
      code,
      updatedAt: now,
    };
    if (idx >= 0) arr[idx] = fresh; else arr.push(fresh);
    save(arr);
    return fresh;
  }

  function remove(code) {
    save(load().filter(c => (c.code || '').toUpperCase() !== code.toUpperCase()));
  }

  function search(q) {
    if (!q) return load();
    const s = String(q).toLowerCase();
    return load().filter(c =>
      (c.code || '').toLowerCase().includes(s) ||
      (c.name || '').toLowerCase().includes(s) ||
      (c.cif || '').toLowerCase().includes(s) ||
      (c.city || '').toLowerCase().includes(s));
  }

  PP.suppliers = { all, count, byCode, upsert, remove, search, nextCode };
})();
