// PickingPro · data/users.js
// Usuarios del sistema. Contraseñas ya hasheadas (auth.js se encarga).
//
// Forma:
//   {
//     username: 'admin',
//     fullName: 'Administrador',
//     passwordHash: 'sha256...',
//     role: 'programmer',
//     active: true,
//     mustChangePassword: false,
//     createdAt: ISO,
//     lastLogin: ISO | null,
//   }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('users', null);
    return Array.isArray(arr) ? arr : [];
  }
  function save(arr) { PP.persistence.set('users', arr); }

  function all() { return load(); }
  function count() { return load().length; }
  function byUsername(u) {
    const k = String(u || '').toLowerCase();
    return load().find(x => (x.username || '').toLowerCase() === k) || null;
  }

  function add(user) {
    if (!user || !user.username) return null;
    const arr = load();
    if (arr.find(u => (u.username || '').toLowerCase() === user.username.toLowerCase())) return null;
    const fresh = {
      active: true,
      role: 'operator',
      mustChangePassword: false,
      createdAt: new Date().toISOString(),
      lastLogin: null,
      ...user,
    };
    arr.push(fresh);
    save(arr);
    return fresh;
  }

  function update(username, patch) {
    const arr = load();
    const idx = arr.findIndex(u => (u.username || '').toLowerCase() === username.toLowerCase());
    if (idx < 0) return null;
    arr[idx] = { ...arr[idx], ...patch, username: arr[idx].username };
    save(arr);
    return arr[idx];
  }

  function remove(username) {
    save(load().filter(u => (u.username || '').toLowerCase() !== username.toLowerCase()));
  }

  function touchLogin(username) {
    update(username, { lastLogin: new Date().toISOString() });
  }

  PP.users = { all, count, byUsername, add, update, remove, touchLogin };
})();
