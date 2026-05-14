// PickingPro · staff.js
// Maestro de operarios persistido en localStorage.
//
// Expone:  window.PP.staffMgr = { list, add, update, remove, seedDefault, getActive }

(function () {
  const PP = (window.PP = window.PP || {});

  const PALETTE = [
    '#ff6b47', '#3b82f6', '#22c55e', '#a855f7',
    '#f59e0b', '#06b6d4', '#ec4899', '#84cc16',
  ];

  function load() { return PP.persistence.get('staff', null); }
  function save(arr) { PP.persistence.set('staff', arr); }

  function seedDefault() {
    const seed = [
      { id: 1, name: 'Marta López',  role: 'Senior · turno mañana', speed: 1.4, active: true,  color: PALETTE[0] },
      { id: 2, name: 'Carlos Ruiz',  role: 'Operario · turno mañana', speed: 1.2, active: true,  color: PALETTE[1] },
      { id: 3, name: 'Lucía Pérez',  role: 'Operario · turno tarde',  speed: 1.3, active: true,  color: PALETTE[2] },
      { id: 4, name: 'David Soler',  role: 'Junior · turno tarde',    speed: 1.0, active: false, color: PALETTE[3] },
    ];
    save(seed);
    return seed;
  }

  function list() {
    let arr = load();
    if (!arr || !Array.isArray(arr)) arr = seedDefault();
    return arr;
  }

  function nextId(arr) {
    return arr.reduce((m, s) => Math.max(m, s.id || 0), 0) + 1;
  }

  function add(partial) {
    const arr = list();
    const id = nextId(arr);
    const color = PALETTE[(arr.length) % PALETTE.length];
    const s = {
      id,
      name: partial.name || `Operario ${id}`,
      role: partial.role || 'Operario',
      speed: typeof partial.speed === 'number' ? partial.speed : 1.2,
      active: partial.active !== false,
      color: partial.color || color,
    };
    arr.push(s);
    save(arr);
    return s;
  }

  function update(id, patch) {
    const arr = list();
    const idx = arr.findIndex(s => s.id === id);
    if (idx < 0) return null;
    arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id };
    save(arr);
    return arr[idx];
  }

  function remove(id) {
    const arr = list().filter(s => s.id !== id);
    save(arr);
  }

  function getActive() {
    return list().filter(s => s.active);
  }

  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  PP.staffMgr = { list, add, update, remove, seedDefault, getActive, initials, PALETTE };
})();
