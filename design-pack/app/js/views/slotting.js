// PickingPro · views/slotting.js
// Optimizador de almacén: análisis ABC y recomendaciones de reubicación.
//
// Lógica:
//   1) Calcula la rotación de cada referencia (uds salidas / día) en una
//      ventana configurable (default 90 días, por estaciones).
//   2) Clasifica las refs en A/B/C por % volumen acumulado:
//      A = top 20% de refs que mueven 80% del volumen
//      B = siguiente 30% (15%)
//      C = restantes 50% (5%)
//   3) Define un "score de calidad de ubicación" combinando:
//      · suelo (alt 1-2) > altura
//      · cercanía al embarque (distancia A* desde el START)
//   4) Genera recomendaciones de movimiento: refs A en mala ubicación
//      que podrían intercambiarse con refs C en buena ubicación.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let windowDays = 90;
  let recommendations = [];

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('slot-window').addEventListener('change', e => {
      windowDays = parseInt(e.target.value, 10) || 90;
      render();
    });
    document.getElementById('btn-slot-recompute').addEventListener('click', render);
    document.getElementById('btn-slot-apply').addEventListener('click', applyRecommendations);
    document.getElementById('btn-slot-export').addEventListener('click', exportRecommendations);
  }

  function render() {
    const cfgWin = PP.persistence.get('settings', {});
    if (cfgWin.slotting?.windowDays) {
      windowDays = cfgWin.slotting.windowDays;
      document.getElementById('slot-window').value = String(windowDays);
    }
    const layout = PP.app.state.layout;

    // 1) Rotación por ref
    const rotation = PP.movements.rotation(windowDays);
    const refsWithRot = Object.values(rotation).sort((a, b) => b.totalOut - a.totalOut);

    // Si no hay movimientos, mostramos estado vacío con instrucciones
    if (refsWithRot.length === 0) {
      document.getElementById('slot-stat-refs').textContent = '0';
      document.getElementById('slot-stat-A').textContent = '0';
      document.getElementById('slot-stat-B').textContent = '0';
      document.getElementById('slot-stat-C').textContent = '0';
      document.getElementById('slot-stat-misplaced').textContent = '0';
      document.getElementById('slot-stat-saving').textContent = '0';
      document.getElementById('slot-tables').innerHTML = `<div class="empty-state">
        <div class="glyph">🌀</div>
        <p>Aún no hay histórico de movimientos para calcular rotación.<br>
        Importa un export de Ulises desde <b>Importar → Histórico de movimientos</b>
        o ejecuta pedidos para generar datos.</p>
      </div>`;
      return;
    }

    // 2) Clasificación ABC
    const totalOut = refsWithRot.reduce((s, r) => s + r.totalOut, 0);
    let acc = 0;
    refsWithRot.forEach(r => {
      acc += r.totalOut;
      const pctAcc = acc / totalOut;
      if (pctAcc <= 0.80) r.class = 'A';
      else if (pctAcc <= 0.95) r.class = 'B';
      else r.class = 'C';
      r.pctVolume = (r.totalOut / totalOut) * 100;
    });

    const counts = { A: 0, B: 0, C: 0 };
    for (const r of refsWithRot) counts[r.class]++;

    // 3) Calidad de ubicaciones
    const stockMap = PP.stock.all();
    const locationsWithRot = stockMap.map(entry => {
      const slot = layout.parseSku(entry.sku);
      if (!slot || slot.error) return null;
      const isFloor = layout.isFloorLevel(slot.height);
      const dist = PP.app.state.engine.distance(layout.start, { x: slot.accessX, y: slot.accessY });
      // Score: 0=mejor, 1=peor.
      // 60% peso al "no es suelo", 40% al peso normalizado de distancia.
      const distNorm = Math.min(1, dist / (layout.cols + layout.rows));
      const score = (isFloor ? 0 : 0.6) + 0.4 * distNorm;
      return { entry, slot, isFloor, dist, score };
    }).filter(Boolean);

    // 4) Detectar mismatches: refs clase A en ubicaciones de score alto
    const refClass = {};
    for (const r of refsWithRot) refClass[r.refCode] = r.class;

    const misplaced = [];
    for (const loc of locationsWithRot) {
      const cls = refClass[(loc.entry.refCode || '').toUpperCase()];
      loc.refClass = cls || '—';
      if (cls === 'A' && !loc.isFloor) misplaced.push(loc);
    }
    misplaced.sort((a, b) => b.score - a.score);

    // 5) Buscar candidatos para intercambio: ubicaciones SUELO ocupadas por C
    //    o ubicaciones SUELO vacías
    const goodEmpty = [];
    const allSlots = layout.buildAllSlots();
    const stockKeys = new Set(stockMap.map(s => s.sku));
    for (const s of allSlots) {
      if (!layout.isFloorLevel(s.height)) continue;
      const sku = layout.formatSku(s);
      if (!stockKeys.has(sku)) {
        const dist = PP.app.state.engine.distance(layout.start, { x: s.accessX, y: s.accessY });
        goodEmpty.push({ slot: s, sku, dist });
      }
    }
    goodEmpty.sort((a, b) => a.dist - b.dist);

    const goodOccByC = locationsWithRot
      .filter(l => l.isFloor && l.refClass === 'C')
      .sort((a, b) => a.dist - b.dist);

    // 6) Generar recomendaciones priorizadas
    recommendations = [];
    const usedFloor = new Set();
    for (const m of misplaced) {
      // a) Hueco vacío de suelo más cercano
      let chosen = null;
      for (const e of goodEmpty) {
        if (usedFloor.has(e.sku)) continue;
        chosen = { type: 'move-empty', target: e };
        usedFloor.add(e.sku);
        break;
      }
      if (!chosen) {
        // b) Intercambio con C en suelo
        for (const c of goodOccByC) {
          if (usedFloor.has(c.entry.sku)) continue;
          chosen = { type: 'swap', target: c };
          usedFloor.add(c.entry.sku);
          break;
        }
      }
      if (!chosen) continue;
      // Estimar ahorro: cada pick que pase de altura a suelo ahorra
      // aprox (heightPick - floorPick) + 2*levelLift*(altura-floorMax) + entry/exit aisle
      const cp = PP.persistence.get('costParams', {});
      const params = PP.costModel.paramsWithDefaults(cp, layout);
      const altLevels = m.slot.height - params.floorMaxLevel;
      const perPickSaving = (params.heightPickTime - params.floorPickTime) +
                            2 * altLevels * params.levelLiftTime +
                            (params.aisleEntryTime + params.aisleExitTime) / 2;
      const myRot = rotation[m.entry.refCode];
      const yearlyPicks = (myRot ? myRot.perDay : 0) * 365;
      const yearlySavingS = Math.round(perPickSaving * yearlyPicks);
      recommendations.push({
        from: m.entry.sku,
        refCode: m.entry.refCode,
        toType: chosen.type,
        to: chosen.type === 'move-empty' ? chosen.target.sku : chosen.target.entry.sku,
        toRef: chosen.type === 'swap' ? chosen.target.entry.refCode : null,
        yearlySavingS,
        rotation: myRot ? myRot.perDay : 0,
      });
    }
    recommendations.sort((a, b) => b.yearlySavingS - a.yearlySavingS);

    // 7) Pinta KPIs
    document.getElementById('slot-stat-refs').textContent = refsWithRot.length;
    document.getElementById('slot-stat-A').textContent = counts.A;
    document.getElementById('slot-stat-B').textContent = counts.B;
    document.getElementById('slot-stat-C').textContent = counts.C;
    document.getElementById('slot-stat-misplaced').textContent = misplaced.length;
    const totalSavingS = recommendations.reduce((s, r) => s + r.yearlySavingS, 0);
    document.getElementById('slot-stat-saving').textContent = formatHours(totalSavingS);

    // 8) Pinta tablas
    const target = document.getElementById('slot-tables');
    let html = '';

    // Recomendaciones
    if (recommendations.length === 0) {
      html += `<div class="panel"><div class="panel-head"><div class="panel-title">Recomendaciones</div></div>
        <div class="empty-state"><p>👌 Todas las referencias clase A están en suelo. No hay reubicaciones recomendadas.</p></div></div>`;
    } else {
      html += `<div class="panel"><div class="panel-head"><div class="panel-title">Recomendaciones de reubicación · top 50</div>
        <div class="panel-meta">Ahorro estimado anual</div></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr>
          <th>#</th><th>Ref</th><th>Desde (altura)</th><th>Acción</th><th>Hacia (suelo)</th>
          <th class="num">Rotación uds/día</th><th class="num">Ahorro/año</th>
        </tr></thead><tbody>`;
      recommendations.slice(0, 50).forEach((r, i) => {
        html += `<tr>
          <td>${i + 1}</td>
          <td class="sku">${escapeHtml(r.refCode)}</td>
          <td class="sku">${escapeHtml(r.from)}</td>
          <td><span class="badge ${r.toType === 'move-empty' ? 'optimized' : 'running'}">${r.toType === 'move-empty' ? 'Mover a hueco' : 'Intercambiar'}</span></td>
          <td class="sku">${escapeHtml(r.to)}${r.toRef ? ` <small class="muted">(con ${escapeHtml(r.toRef)})</small>` : ''}</td>
          <td class="num">${r.rotation.toFixed(1)}</td>
          <td class="num">${formatHours(r.yearlySavingS)}</td>
        </tr>`;
      });
      html += `</tbody></table></div></div>`;
    }

    // Top 20 ABC
    html += `<div class="panel"><div class="panel-head"><div class="panel-title">Top 20 referencias por rotación</div>
      <div class="panel-meta">Ventana: ${windowDays} días</div></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>#</th><th>Ref</th><th>Descripción</th><th>Clase</th>
        <th class="num">Uds salidas</th><th class="num">Uds/día</th><th class="num">% volumen</th>
      </tr></thead><tbody>`;
    refsWithRot.slice(0, 20).forEach((r, i) => {
      const ref = PP.refs.byCode(r.refCode);
      html += `<tr>
        <td>${i + 1}</td>
        <td class="sku">${escapeHtml(r.refCode)}</td>
        <td>${escapeHtml(ref?.description || '')}</td>
        <td><span class="badge ${r.class === 'A' ? 'completed' : r.class === 'B' ? 'optimized' : 'pending'}">${r.class}</span></td>
        <td class="num">${r.totalOut}</td>
        <td class="num">${r.perDay.toFixed(2)}</td>
        <td class="num">${r.pctVolume.toFixed(1)}%</td>
      </tr>`;
    });
    html += `</tbody></table></div></div>`;

    target.innerHTML = html;
  }

  function formatHours(seconds) {
    const h = Math.round(seconds / 3600);
    if (h >= 24) {
      const d = Math.round(h / 8); // jornadas de 8h
      return `${h}h (${d} jornadas)`;
    }
    if (h > 0) return `${h}h`;
    return `${Math.round(seconds / 60)}m`;
  }

  function applyRecommendations() {
    if (recommendations.length === 0) return PP.app.toast('warn', 'Sin recomendaciones', '');
    if (!confirm(`Aplicar las ${recommendations.length} recomendaciones de reubicación al stock actual?`)) return;
    let applied = 0, skipped = 0;
    for (const r of recommendations) {
      const fromEntry = PP.stock.getAt(r.from);
      if (!fromEntry) { skipped++; continue; }
      const toEntry = PP.stock.getAt(r.to);
      if (r.toType === 'move-empty') {
        if (toEntry && toEntry.qty > 0) { skipped++; continue; }
        PP.stock.setAt(r.to, fromEntry.refCode, fromEntry.qty, fromEntry.lot);
        PP.stock.removeAt(r.from);
        applied++;
      } else if (r.toType === 'swap') {
        if (!toEntry) { skipped++; continue; }
        // Intercambiar: cada uno toma la ubicación del otro
        PP.stock.setAt(r.from, toEntry.refCode, toEntry.qty, toEntry.lot);
        PP.stock.setAt(r.to,   fromEntry.refCode, fromEntry.qty, fromEntry.lot);
        applied++;
      }
    }
    PP.app.toast('ok', 'Reubicaciones aplicadas', `${applied} aplicadas · ${skipped} ignoradas`);
    recommendations = [];
    PP.app.refreshAll();
  }

  async function exportRecommendations() {
    if (recommendations.length === 0) return PP.app.toast('warn', 'Sin recomendaciones', '');
    const rows = ['Orden,Referencia,Desde,Accion,Hacia,RefHacia,RotacionUdsDia,AhorroAnualSegundos'];
    recommendations.forEach((r, i) => {
      rows.push([i + 1, r.refCode, r.from, r.toType, r.to, r.toRef || '', r.rotation.toFixed(2), r.yearlySavingS].join(','));
    });
    const csv = rows.join('\n');
    const fname = `slotting-recomendaciones-${new Date().toISOString().slice(0, 10)}.csv`;
    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.saveFile({ suggestedName: fname, filters: [{ name: 'CSV', extensions: ['csv'] }], content: '﻿' + csv });
      if (r.ok) PP.app.toast('ok', 'Recomendaciones exportadas', r.path);
      else if (!r.canceled) PP.app.toast('err', 'Error', r.error || '');
    } else {
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  V.slotting = { init, render };
})();
