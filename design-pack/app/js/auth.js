// PickingPro · auth.js
// Autenticación local: hash SHA-256, sesión persistente en localStorage,
// first-run wizard si no hay usuarios.
//
// Expone: PP.auth = {
//   init, currentUser, isAuthenticated, hasUsers,
//   login, logout, hashPassword, changePassword,
//   firstRunCreateAdmin
// }

(function () {
  const PP = (window.PP = window.PP || {});

  const SESSION_KEY = 'ppent.v1.session';

  let _current = null;

  // ============== HASH ==============
  async function hashPassword(username, password) {
    const salt = String(username || '').toLowerCase();
    const data = `${salt}::pp-ent-1::${password}`;
    const buf = new TextEncoder().encode(data);
    const out = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(out)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ============== SESSION ==============
  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) { return null; }
  }
  function saveSession(s) {
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else   localStorage.removeItem(SESSION_KEY);
    } catch (_e) {}
  }

  function init() {
    const sess = loadSession();
    if (sess && sess.username) {
      const user = PP.users.byUsername(sess.username);
      if (user && user.active !== false) _current = user;
    }
    return _current;
  }

  function currentUser() { return _current; }
  function isAuthenticated() { return !!_current; }
  function hasUsers() { return PP.users.count() > 0; }

  async function login(username, password) {
    const user = PP.users.byUsername(username);
    if (!user) return { ok: false, error: 'Usuario no encontrado' };
    if (user.active === false) return { ok: false, error: 'Usuario desactivado' };
    const hash = await hashPassword(user.username, password);
    if (hash !== user.passwordHash) return { ok: false, error: 'Contraseña incorrecta' };
    _current = user;
    saveSession({ username: user.username, ts: Date.now() });
    PP.users.touchLogin(user.username);
    return { ok: true, user };
  }

  function logout() {
    _current = null;
    saveSession(null);
  }

  async function changePassword(username, oldPassword, newPassword) {
    const user = PP.users.byUsername(username);
    if (!user) return { ok: false, error: 'Usuario no encontrado' };
    const oldHash = await hashPassword(username, oldPassword);
    if (oldHash !== user.passwordHash) return { ok: false, error: 'Contraseña actual incorrecta' };
    if (!newPassword || newPassword.length < 4) return { ok: false, error: 'La nueva contraseña debe tener al menos 4 caracteres' };
    const newHash = await hashPassword(username, newPassword);
    PP.users.update(username, { passwordHash: newHash, mustChangePassword: false });
    return { ok: true };
  }

  async function firstRunCreateAdmin({ username, password, fullName }) {
    if (!username || !password) return { ok: false, error: 'Usuario y contraseña requeridos' };
    if (PP.users.byUsername(username)) return { ok: false, error: 'Ese usuario ya existe' };
    const hash = await hashPassword(username, password);
    const u = PP.users.add({
      username,
      fullName: fullName || username,
      passwordHash: hash,
      role: 'programmer',
      active: true,
      mustChangePassword: false,
    });
    _current = u;
    saveSession({ username: u.username, ts: Date.now() });
    return { ok: true, user: u };
  }

  PP.auth = {
    init, currentUser, isAuthenticated, hasUsers,
    login, logout, hashPassword, changePassword,
    firstRunCreateAdmin,
  };
})();
