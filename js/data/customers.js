// PickingPro · data/customers.js
// Maestro de clientes (módulo Ventas).

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('customers', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('customers', arr); }

  function nextCode() {
    const seq = PP.persistence.get('seq', {});
    const n = (seq.C || 0) + 1; seq.C = n; PP.persistence.set('seq', seq);
    return `C-${String(n).padStart(6, '0')}`;
  }

  function all() { return load(); }
  function count() { return load().length; }
  function byCode(code) {
    const k = String(code || '').toUpperCase();
    return load().find(c => (c.code || '').toUpperCase() === k) || null;
  }

  function upsert(c) {
    if (!c) return null;
    const arr = load();
    const code = c.code || nextCode();
    const idx = arr.findIndex(x => (x.code || '').toUpperCase() === code.toUpperCase());
    const now = new Date().toISOString();
    const fresh = {
      code,
      name: c.name || 'Cliente sin nombre',
      cif: c.cif || '',
      address: c.address || '',
      city: c.city || '',
      contact: c.contact || '',
      email: c.email || '',
      phone: c.phone || '',
      paymentTerms: c.paymentTerms || '30 días',
      active: c.active !== false,
      ...(idx >= 0 ? arr[idx] : { createdAt: now }),
      ...c,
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

  PP.customers = { all, count, byCode, upsert, remove, search, nextCode };
})();
