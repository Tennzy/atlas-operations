// ATLAS Operations · audit.js
// Helper de auditoría: registra acciones críticas con usuario y timestamp.
//
// En modo Electron escribe en la tabla SQLite `audit_log` vía dbAPI.
// En modo navegador guarda en localStorage (limitado a 500 entradas).
//
// Acciones registradas (ejemplos):
//   user.login, user.logout, user.create, user.update, user.delete
//   user.password.change, license.activate, license.demo.start
//   order.complete, so.confirm, po.confirm, truck.place
//   article.create, article.update, article.delete
//   settings.update, db.backup
//
// Expone: PP.audit = { log, list, listRecent, clear, stats }

(function () {
  const PP = (window.PP = window.PP || {});
  const LOCAL_KEY = 'auditLog';

  function localList() {
    const arr = PP.persistence.get(LOCAL_KEY, null);
    return Array.isArray(arr) ? arr : [];
  }
  function localSave(arr) {
    PP.persistence.set(LOCAL_KEY, arr.slice(-500));   // limitar a últimas 500
  }

  function currentUser() {
    return PP.auth && PP.auth.currentUser ? PP.auth.currentUser() : null;
  }

  function log(action, details) {
    const u = currentUser();
    const entry = {
      ts: Date.now(),
      username: u ? u.username : null,
      action,
      details: details || null,
    };
    // Si hay dbAPI nativa, registrar en SQLite también
    if (window.dbAPI && window.dbAPI.isElectron && window.dbAPI.audit) {
      try {
        window.dbAPI.audit({ username: entry.username, action, details });
      } catch (_e) {}
    }
    // Siempre guardamos en cache local para acceso rápido en renderer
    const arr = localList();
    arr.push(entry);
    localSave(arr);
    return entry;
  }

  function list() { return localList(); }

  function listRecent(limit = 50) {
    return localList().slice(-limit).reverse();
  }

  function clear() { localSave([]); }

  function stats() {
    const arr = localList();
    const by = {};
    for (const e of arr) by[e.action] = (by[e.action] || 0) + 1;
    const today = new Date(); today.setHours(0,0,0,0);
    const todayCount = arr.filter(e => e.ts >= today.getTime()).length;
    return { total: arr.length, byAction: by, today: todayCount };
  }

  PP.audit = { log, list, listRecent, clear, stats };
})();
