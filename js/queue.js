// PickingPro · queue.js
// Cola de pedidos persistida.
//
// Estados: 'pending' | 'optimized' | 'running' | 'completed' | 'error'
//
// Expone:  window.PP.queueMgr = { list, get, create, update, remove, setStatus, history, summary }

(function () {
  const PP = (window.PP = window.PP || {});

  function load() {
    const arr = PP.persistence.get('queue', null);
    if (!arr || !Array.isArray(arr)) return [];
    return arr;
  }
  function save(arr) { PP.persistence.set('queue', arr); }

  function loadHistory() {
    const arr = PP.persistence.get('history', null);
    if (!arr || !Array.isArray(arr)) return [];
    return arr;
  }
  function saveHistory(arr) { PP.persistence.set('history', arr); }

  function list() { return load(); }
  function get(id) { return load().find(o => o.id === id) || null; }

  function create({ client, source, lines, errors }) {
    const id = PP.persistence.nextSequence('P');
    const order = {
      id,
      client: client || 'Cliente sin asignar',
      source: source || 'manual',
      status: 'pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lines: lines || [],
      errors: errors || [],
      naive: null,
      optimized: null,
      savings: null,
      operators: 1,
      strategy: 'balanced',
      assigned: [],
      completedAt: null,
      timeSeconds: null,
    };
    const arr = load();
    arr.unshift(order);
    save(arr);
    return order;
  }

  function update(id, patch) {
    const arr = load();
    const idx = arr.findIndex(o => o.id === id);
    if (idx < 0) return null;
    arr[idx] = { ...arr[idx], ...patch, id: arr[idx].id, updatedAt: new Date().toISOString() };
    save(arr);
    return arr[idx];
  }

  function setStatus(id, status, extra = {}) {
    const patch = { status, ...extra };
    if (status === 'completed' && !extra.completedAt) patch.completedAt = new Date().toISOString();
    const updated = update(id, patch);
    if (updated && status === 'completed') {
      const hist = loadHistory();
      hist.push({
        id: updated.id,
        client: updated.client,
        completedAt: updated.completedAt,
        lines: updated.lines.length,
        naive: updated.naive,
        optimized: updated.optimized,
        savings: updated.savings,
        timeSeconds: updated.timeSeconds,
        operators: updated.operators,
        assigned: updated.assigned,
      });
      saveHistory(hist);
    }
    return updated;
  }

  function remove(id) {
    save(load().filter(o => o.id !== id));
  }

  function history() { return loadHistory(); }

  function summary() {
    const q = load();
    const h = loadHistory();
    const counts = { pending: 0, optimized: 0, running: 0, completed: 0, error: 0 };
    for (const o of q) counts[o.status] = (counts[o.status] || 0) + 1;
    counts.completed = (counts.completed || 0) + h.length;
    return {
      open: q.length,
      historyTotal: h.length,
      counts,
    };
  }

  PP.queueMgr = { list, get, create, update, remove, setStatus, history, summary };
})();
