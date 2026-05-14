// PickingPro · views/reception.js
// Recepción de mercancía: cola de camiones, asignación de ubicaciones, ubicar.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-truck-new').addEventListener('click', openTruckEditor);
    document.getElementById('btn-truck-import').addEventListener('click', () => {
      PP.app.go('imports');
      setTimeout(() => {
        const chip = document.querySelector('#imp-types .chip[data-type="trucks"]');
        if (chip) chip.click();
      }, 80);
    });
    document.getElementById('btn-truck-suggest').addEventListener('click', suggestPlacementsForAllOpen);
  }

  function render() {
    const list = PP.trucks.all();
    const target = document.getElementById('reception-list');
    const summary = PP.trucks.summary();

    document.getElementById('rec-stat-scheduled').textContent = summary.counts.scheduled || 0;
    document.getElementById('rec-stat-received').textContent = summary.counts.received || 0;
    document.getElementById('rec-stat-placed').textContent = summary.counts.placed || 0;
    document.getElementById('rec-stat-pending').textContent = summary.pendingPlacement || 0;

    if (list.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">🚛</div>
        <p>Aún no hay camiones planificados.<br>
        Pulsa "Nuevo camión" para añadir uno o "Importar Excel" para cargar varios.</p></div>`;
      return;
    }

    let html = '';
    for (const t of list) {
      const lines = t.lines || [];
      const placed = lines.filter(l => l.placedAt).length;
      const totalUds = lines.reduce((s, l) => s + (l.qty || 0), 0);
      const eta = t.eta ? new Date(t.eta).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

      html += `<div class="panel" style="margin-bottom:.7rem;">
        <div class="panel-head">
          <div>
            <div class="panel-title">${escapeHtml(t.id)} <span class="badge ${statusClass(t.status)}" style="margin-left:.4rem;">${escapeHtml(t.status)}</span></div>
            <div class="muted" style="font-size:.7rem;margin-top:.2rem;">
              ${escapeHtml(t.supplier)}${t.plate ? ' · ' + escapeHtml(t.plate) : ''} · ETA ${escapeHtml(eta)}
            </div>
          </div>
          <div style="display:flex;gap:.4rem;align-items:center;">
            <span class="muted" style="font-size:.7rem;">${lines.length} líneas · ${totalUds} uds · ${placed}/${lines.length} ubicadas</span>
            <button class="btn ghost" data-act="suggest" data-id="${escapeHtml(t.id)}" title="Sugerir ubicaciones">✨</button>
            <button class="btn primary" data-act="place" data-id="${escapeHtml(t.id)}" ${placed === 0 ? 'disabled' : ''}>Ubicar (${placed})</button>
            <button class="btn ghost" data-act="del" data-id="${escapeHtml(t.id)}" title="Eliminar">✕</button>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl"><thead><tr>
            <th>#</th><th>Código</th><th>Descripción</th>
            <th class="num">Cantidad</th><th>Lote</th><th>Ubicación destino</th><th></th>
          </tr></thead><tbody>`;

      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        const ref = ln.refCode ? PP.refs.byCode(ln.refCode) : null;
        const desc = ref ? ref.description : '—';
        html += `<tr>
          <td>${i + 1}</td>
          <td class="sku">${escapeHtml(ln.refCode || '')}</td>
          <td>${escapeHtml(desc)}</td>
          <td class="num">${ln.qty}</td>
          <td>${escapeHtml(ln.lot || '')}</td>
          <td><input type="text" class="input compact loc-input" data-truck="${escapeHtml(t.id)}" data-line="${i}" value="${escapeHtml(ln.placedAt || '')}" placeholder="PK/PS-AA-UUU-HH"></td>
          <td><button class="btn ghost" data-act="suggest-line" data-truck="${escapeHtml(t.id)}" data-line="${i}" title="Sugerir hueco">✨</button></td>
        </tr>`;
      }

      html += `</tbody></table></div></div>`;
    }
    target.innerHTML = html;
    bindRowActions();
  }

  function statusClass(status) {
    if (status === 'scheduled') return 'pending';
    if (status === 'received')  return 'optimized';
    if (status === 'placed')    return 'completed';
    if (status === 'cancelled') return 'error';
    return 'pending';
  }

  function bindRowActions() {
    const target = document.getElementById('reception-list');
    target.querySelectorAll('input.loc-input').forEach(inp => {
      inp.addEventListener('change', () => {
        const tid = inp.dataset.truck;
        const idx = parseInt(inp.dataset.line, 10);
        const truck = PP.trucks.get(tid); if (!truck) return;
        truck.lines[idx].placedAt = inp.value.trim().toUpperCase() || null;
        PP.trucks.update(tid, { lines: truck.lines });
        render();
      });
    });
    target.querySelectorAll('[data-act="place"]').forEach(b => b.addEventListener('click', () => {
      const r = PP.trucks.place(b.dataset.id);
      if (r.ok) {
        PP.app.toast('ok', 'Camión ubicado', `${r.placed} líneas movidas a stock${r.skipped ? ` · ${r.skipped} omitidas` : ''}.`);
      }
      PP.app.refreshAll();
    }));
    target.querySelectorAll('[data-act="del"]').forEach(b => b.addEventListener('click', () => {
      if (confirm(`¿Eliminar camión ${b.dataset.id}?`)) {
        PP.trucks.remove(b.dataset.id);
        render();
        PP.app.refreshAll();
      }
    }));
    target.querySelectorAll('[data-act="suggest"]').forEach(b => b.addEventListener('click', () => suggestForTruck(b.dataset.id)));
    target.querySelectorAll('[data-act="suggest-line"]').forEach(b => b.addEventListener('click', () => {
      suggestForLine(b.dataset.truck, parseInt(b.dataset.line, 10));
    }));
  }

  function openTruckEditor() {
    PP.app.openModal({
      title: 'Nuevo camión de entrada',
      body: `
        <div class="row">
          <div class="field"><label>Proveedor</label><input type="text" id="m-tk-supp" placeholder="Proveedor"></div>
          <div class="field"><label>Matrícula</label><input type="text" id="m-tk-plate" placeholder="1234 ABC"></div>
        </div>
        <div class="field" style="margin-top:.6rem;"><label>ETA</label><input type="datetime-local" id="m-tk-eta"></div>
        <div class="field" style="margin-top:.6rem;">
          <label>Líneas (una por línea: código, cantidad[, lote])</label>
          <textarea id="m-tk-lines" placeholder="A-1234, 240, L25-A&#10;A-9876, 60&#10;B-0001, 120, L25-B"></textarea>
        </div>
        <div class="help">Si la referencia no existe en el maestro, se creará un placeholder al ubicar.</div>
      `,
      okLabel: 'Crear',
      onSave: () => {
        const supplier = document.getElementById('m-tk-supp').value.trim();
        const plate = document.getElementById('m-tk-plate').value.trim();
        const eta = document.getElementById('m-tk-eta').value;
        const text = document.getElementById('m-tk-lines').value;
        const lines = parseLines(text);
        if (lines.length === 0) { PP.app.toast('warn', 'Sin líneas', ''); return false; }
        const t = PP.trucks.create({
          supplier: supplier || 'Proveedor sin asignar',
          plate, eta: eta ? new Date(eta).toISOString() : new Date().toISOString(),
          lines,
        });
        PP.app.toast('ok', 'Camión creado', `${t.id} · ${lines.length} líneas`);
        render(); PP.app.refreshAll();
        return true;
      },
    });
  }

  function parseLines(text) {
    const out = [];
    for (const line of String(text || '').split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      const parts = t.split(/[,;\t]|\s{2,}/).map(p => p.trim()).filter(Boolean);
      if (parts.length === 0) continue;
      const refCode = parts[0].toUpperCase();
      const qty = Math.max(0, Math.floor(Number(parts[1]) || 0));
      const lot = parts[2] || null;
      if (qty === 0) continue;
      out.push({ refCode, qty, lot, placedAt: null });
    }
    return out;
  }

  // ============ SUGERENCIA DE UBICACIONES ============
  // Estrategia simple:
  //   - Si la referencia ya tiene stock en otra ubicación, intenta consolidar allí.
  //   - Si no, busca el primer hueco vacío. Para refs A (alta rotación si hay
  //     histórico) prioriza alturas suelo (1-2). Para refs sin histórico, usa
  //     alturas de altura para no malgastar suelo.
  function suggestForLine(truckId, lineIdx) {
    const truck = PP.trucks.get(truckId); if (!truck) return;
    const line = truck.lines[lineIdx]; if (!line) return;
    const target = chooseLocationFor(line.refCode);
    if (!target) {
      PP.app.toast('warn', 'Sin huecos libres', 'No quedan ubicaciones vacías compatibles.');
      return;
    }
    line.placedAt = target;
    PP.trucks.update(truckId, { lines: truck.lines });
    render();
    PP.app.toast('ok', 'Ubicación sugerida', `${line.refCode} → ${target}`);
  }

  function suggestForTruck(truckId) {
    const truck = PP.trucks.get(truckId); if (!truck) return;
    let count = 0;
    for (const line of truck.lines) {
      if (line.placedAt) continue;
      const target = chooseLocationFor(line.refCode);
      if (target) { line.placedAt = target; count++; }
    }
    PP.trucks.update(truckId, { lines: truck.lines });
    render();
    PP.app.toast('ok', 'Sugerencias aplicadas', `${count}/${truck.lines.length} líneas ubicadas.`);
  }

  function suggestPlacementsForAllOpen() {
    const open = PP.trucks.all().filter(t => t.status === 'scheduled' || t.status === 'received');
    let total = 0;
    for (const t of open) {
      for (const line of t.lines) {
        if (line.placedAt) continue;
        const target = chooseLocationFor(line.refCode);
        if (target) { line.placedAt = target; total++; }
      }
      PP.trucks.update(t.id, { lines: t.lines });
    }
    PP.app.toast('ok', 'Sugerencias aplicadas', `${total} líneas ubicadas en ${open.length} camiones.`);
    render();
  }

  function chooseLocationFor(refCode) {
    const layout = PP.app.state.layout;
    const code = String(refCode || '').toUpperCase();

    // 1) Consolidar con ubicación existente de la misma ref
    const existing = PP.stock.byRef(code).find(s => s.qty > 0);
    if (existing) return existing.sku;

    // 2) Determinar si la ref es de alta rotación (clase A)
    const rotation = PP.movements.rotation(90);
    const myRot = rotation[code];
    const allRot = Object.values(rotation).sort((a, b) => b.totalOut - a.totalOut);
    const aThreshold = allRot.length ? allRot[Math.max(0, Math.floor(allRot.length * 0.2))] : null;
    const isHighRotation = myRot && aThreshold && myRot.totalOut >= aThreshold.totalOut;

    // 3) Buscar primer hueco vacío respetando preferencia
    const allSlots = layout.buildAllSlots();
    const stockKeys = new Set(PP.stock.all().map(s => s.sku));
    // ordenar: prioriza suelo si highRotation, altura si no, dentro de cada uno por aisle/ubic ascendente
    const sortFn = isHighRotation
      ? (a, b) => (a.height - b.height) || (a.aisle - b.aisle) || (a.ubic - b.ubic)
      : (a, b) => (b.height - a.height) || (a.aisle - b.aisle) || (a.ubic - b.ubic);
    allSlots.sort(sortFn);
    for (const s of allSlots) {
      const sku = layout.formatSku(s);
      if (!stockKeys.has(sku)) return sku;
    }
    return null;
  }

  V.reception = { init, render };
})();
