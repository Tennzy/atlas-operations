// PickingPro · views/warehouse.js
// Vista del almacén: canvas, controles de simulación, exportación.
(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  const state = {
    activeOrderId: null,
    dispatchResult: null,
    animTimer: null,
    paused: false,
    speed: 12,
  };

  function $(s) { return document.querySelector(s); }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function fmtTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (m === 0) return `${s}s`;
    return `${m}m ${s}s`;
  }

  function init() {
    $('#wh-active-order').addEventListener('change', e => setActiveOrder(e.target.value));
    $('#wh-speed').addEventListener('input', e => {
      state.speed = parseInt(e.target.value, 10);
      if (state.animTimer) restartAnim();
    });
    $('#btn-wh-run').addEventListener('click', runOptimization);
    $('#btn-wh-pause').addEventListener('click', () => {
      state.paused = !state.paused;
      $('#btn-wh-pause').textContent = state.paused ? '▶ Continuar' : '⏸ Pausa';
    });
    $('#btn-wh-stop').addEventListener('click', resetAnim);
    $('#btn-wh-pdf').addEventListener('click', exportPdf);
    $('#btn-wh-csv').addEventListener('click', exportCsv);
    $('#btn-wh-fit').addEventListener('click', () => PP.app.resizeRenderer());
    $('#btn-wh-heat').addEventListener('click', () => PP.app.toast('warn', 'Heatmap', 'Vista heatmap llegará en v1.1'));

    window.addEventListener('resize', () => {
      if (PP.app.state.renderer) {
        PP.app.state.renderer.resize();
        drawCurrent();
      }
    });
  }

  function refreshSelector() {
    const sel = $('#wh-active-order');
    const orders = PP.queueMgr.list();
    const cur = state.activeOrderId;
    sel.innerHTML = '<option value="">— selecciona pedido —</option>' + orders.map(o =>
      `<option value="${escapeHtml(o.id)}">${escapeHtml(o.id)} · ${escapeHtml(o.client || '—')} · ${o.lines.length} líneas</option>`
    ).join('');
    if (cur && orders.find(o => o.id === cur)) sel.value = cur;
  }

  function setActiveOrder(id) {
    state.activeOrderId = id || null;
    state.dispatchResult = null;
    stopAnim();
    drawCurrent();
    renderPickingTable();
    $('#run-mode').textContent = id ? 'En espera · ' + id : 'En espera';
    $('#run-progress').textContent = '—';
    $('#wh-summary').innerHTML = '';
  }

  function getActiveOrder() {
    if (!state.activeOrderId) return null;
    return PP.queueMgr.get(state.activeOrderId);
  }

  function render() {
    refreshSelector();
    refreshStaffPicker();
    const order = getActiveOrder();
    if (!order && PP.queueMgr.list().length > 0) {
      setActiveOrder(PP.queueMgr.list()[0].id);
      $('#wh-active-order').value = state.activeOrderId;
    }
    drawCurrent();
    renderPickingTable();
    $('#wh-sub').textContent = `${PP.app.state.layout.config.nAisles} pasillos · ${PP.app.state.layout.totalLocations.toLocaleString('es-ES')} ubicaciones`;
  }

  function refreshStaffPicker() {
    const target = document.getElementById('wh-staff-list');
    if (!target) return;
    const active = PP.staffMgr.getActive();
    if (active.length === 0) {
      target.innerHTML = '<small class="muted" style="font-size:.62rem;">No hay operarios activos. Añade alguno en Operarios.</small>';
      return;
    }
    target.innerHTML = active.map(op => `
      <label class="staff-pick">
        <input type="checkbox" value="${op.id}">
        <span class="staff-pick-dot" style="background:${op.color};"></span>
        <span class="staff-pick-name">${escapeHtml(op.name)}</span>
      </label>`).join('');
  }

  function drawCurrent() {
    if (!PP.app.state.renderer) return;
    PP.app.state.renderer.draw({
      operators: state.dispatchResult ? state.dispatchResult.operators : [],
    });
  }

  function runOptimization() {
    const order = getActiveOrder();
    if (!order) return PP.app.toast('warn', 'Sin pedido', 'Selecciona un pedido primero.');
    const valid = PP.orders.validLines(order.lines);
    if (valid.length === 0) return PP.app.toast('warn', 'Pedido vacío', 'Este pedido no tiene líneas válidas.');

    // Operarios reales seleccionados (id del staff). Si no se seleccionan, se usa nOps fallback.
    const assignedReal = Array.from(document.querySelectorAll('#wh-staff-list input[type="checkbox"]:checked'))
      .map(cb => parseInt(cb.value, 10))
      .filter(n => Number.isFinite(n));
    const nOps = assignedReal.length > 0 ? assignedReal.length : (parseInt($('#wh-nops').value, 10) || 1);
    const strategy = $('#wh-strategy').value;
    const t0 = performance.now();
    const result = PP.operators.dispatch(valid, { strategy, nOperators: nOps }, PP.app.state.engine, PP.app.state.layout);
    const t1 = performance.now();
    // Guardar la asignación real en el pedido (para los logs de picks)
    PP.queueMgr.update(order.id, { assignedStaffIds: assignedReal });

    // Tiempos realistas con costModel (suelo vs altura, entrada/salida pasillo, elevación)
    const cp = PP.persistence.get('costParams', {});
    const estimates = PP.costModel.estimateRouteTime(result.operators, PP.app.state.layout, cp);
    result.operators.forEach((op, i) => {
      const est = estimates[i];
      op.timeSeconds = est.total;
      op.timeBreakdown = est.breakdown;
      op.timeCounters = est.counters;
      op.animIdx = 0;
      op.pickedSet = new Set();
    });
    result.total.timeSeconds = Math.max(...result.operators.map(o => o.timeSeconds), 0);
    result.total.breakdown = {
      setup:    estimates.reduce((s, e) => s + e.breakdown.setup, 0),
      movement: estimates.reduce((s, e) => s + e.breakdown.movement, 0),
      pick:     estimates.reduce((s, e) => s + e.breakdown.pick, 0),
      lift:     estimates.reduce((s, e) => s + e.breakdown.lift, 0),
    };
    result.total.counters = {
      aisleEntries: estimates.reduce((s, e) => s + e.counters.aisleEntries, 0),
      aisleExits:   estimates.reduce((s, e) => s + e.counters.aisleExits, 0),
      floorStops:   estimates.reduce((s, e) => s + e.counters.floorStops, 0),
      heightStops:  estimates.reduce((s, e) => s + e.counters.heightStops, 0),
    };
    state.dispatchResult = result;

    const cmp = PP.operators.compareNaive(valid, PP.app.state.engine, PP.app.state.layout);
    PP.queueMgr.update(order.id, {
      status: 'optimized',
      naive: cmp.naive,
      optimized: cmp.optimized,
      savings: cmp.savings,
      operators: nOps,
      strategy,
      timeSeconds: result.total.timeSeconds,
    });

    renderRunSummary(t1 - t0);
    renderPickingTable();
    drawCurrent();
    startAnim();
    PP.app.refreshAll({ skipWarehouseRender: true });
  }

  function startAnim() {
    stopAnim();
    if (!state.dispatchResult) return;
    const order = getActiveOrder();
    if (order) PP.queueMgr.update(order.id, { status: 'running' });
    PP.app.refreshAll({ skipWarehouseRender: true });

    $('#btn-wh-pause').disabled = false;
    $('#btn-wh-stop').disabled = false;
    state.paused = false;
    $('#btn-wh-pause').textContent = '⏸ Pausa';
    $('#run-mode').textContent = 'Simulación en curso…';

    const intervalMs = Math.max(20, 200 - state.speed * 9);
    state.animTimer = setInterval(() => {
      if (state.paused) return;
      let allDone = true;
      state.dispatchResult.operators.forEach(op => {
        if (op.animIdx < op.path.length - 1) {
          op.animIdx++;
          const p = op.path[op.animIdx];
          op.stops.forEach(stop => {
            const k = `${stop.slot.rackX},${stop.slot.rackY}`;
            if (!op.pickedSet.has(k) && p.x === stop.accessX && p.y === stop.accessY) {
              op.pickedSet.add(k);
            }
          });
          allDone = false;
        }
      });
      const totalIdx = state.dispatchResult.operators.reduce((s, o) => s + o.animIdx, 0);
      const totalPath = state.dispatchResult.operators.reduce((s, o) => s + Math.max(0, o.path.length - 1), 0);
      $('#run-progress').textContent = `${totalIdx} / ${totalPath}`;
      drawCurrent();
      if (allDone) {
        stopAnim();
        $('#run-mode').textContent = '✓ Completado';
        $('#btn-wh-pause').disabled = true;
        const order = getActiveOrder();
        if (order) {
          const assigned = state.dispatchResult.operators.map(op => op.id);
          // Registra movimientos de salida y descuenta stock
          logOutMovements(order, state.dispatchResult);
          PP.queueMgr.setStatus(order.id, 'completed', { assigned });
          PP.queueMgr.remove(order.id);
          PP.app.toast('ok', 'Pedido completado', `${order.id} archivado · stock actualizado.`);
        }
        PP.app.refreshAll();
      }
    }, intervalMs);
  }
  function stopAnim() {
    if (state.animTimer) { clearInterval(state.animTimer); state.animTimer = null; }
  }
  function restartAnim() {
    if (!state.dispatchResult) return;
    stopAnim();
    startAnim();
  }
  function resetAnim() {
    stopAnim();
    if (state.dispatchResult) {
      state.dispatchResult.operators.forEach(op => { op.animIdx = 0; op.pickedSet = new Set(); });
    }
    drawCurrent();
    $('#btn-wh-pause').disabled = true;
    $('#btn-wh-stop').disabled = true;
    $('#run-mode').textContent = 'Reset';
    $('#run-progress').textContent = '—';
  }

  function renderRunSummary(elapsedMs) {
    const r = state.dispatchResult;
    if (!r) { $('#wh-summary').innerHTML = ''; return; }
    const palette = PP.render.PALETTE.dark;
    let html = `<div class="help">Optimizado en <b>${elapsedMs.toFixed(0)} ms</b> · estrategia <code>${r.strategy}</code> · ${r.nOperators} operario(s)</div>`;
    if (r.total && r.total.breakdown) {
      const b = r.total.breakdown, c = r.total.counters || {};
      html += `<div class="cost-grid">
        <div class="cost-cell"><div class="cost-l">Movimiento</div><div class="cost-v">${fmtTime(b.movement)}</div></div>
        <div class="cost-cell"><div class="cost-l">Picks</div><div class="cost-v">${fmtTime(b.pick)}</div></div>
        <div class="cost-cell"><div class="cost-l">Elevaciones</div><div class="cost-v">${fmtTime(b.lift)}</div></div>
        <div class="cost-cell"><div class="cost-l">Setup</div><div class="cost-v">${fmtTime(b.setup)}</div></div>
        <div class="cost-cell"><div class="cost-l">Entradas pasillo</div><div class="cost-v">${c.aisleEntries || 0}</div></div>
        <div class="cost-cell"><div class="cost-l">Salidas pasillo</div><div class="cost-v">${c.aisleExits || 0}</div></div>
        <div class="cost-cell"><div class="cost-l">Stops suelo</div><div class="cost-v">${c.floorStops || 0}</div></div>
        <div class="cost-cell"><div class="cost-l">Stops altura</div><div class="cost-v">${c.heightStops || 0}</div></div>
      </div>`;
    }
    r.operators.forEach((op, i) => {
      const color = palette[i % palette.length];
      const stops = Math.max(0, op.route.length - 2);
      html += `<div class="opline" style="border-left-color:${color};">
        <b>OP${op.id}</b> · ${stops} paradas · ${op.distance} m · ${fmtTime(op.timeSeconds)}
      </div>`;
    });
    $('#wh-summary').innerHTML = html;
  }

  function logOutMovements(order, dispatchResult) {
    const layout = PP.app.state.layout;
    const cp = PP.persistence.get('costParams', {});
    const params = PP.costModel.paramsWithDefaults(cp, layout);
    // Operarios reales asignados al pedido (si los hay), por orden.
    const assignedReal = order.assignedStaffIds || [];
    for (let opIdx = 0; opIdx < dispatchResult.operators.length; opIdx++) {
      const op = dispatchResult.operators[opIdx];
      // Mapea operario virtual → operario real del staff (si está vinculado).
      const realOpId = assignedReal[opIdx] != null ? assignedReal[opIdx] : null;
      for (const stop of op.stops) {
        const slot = stop.slot;
        const sku = layout.formatSku(slot);
        const entry = PP.stock.getAt(sku);
        // Tiempo estándar para esta parada (suelo o altura)
        const isFloor = slot.height <= params.floorMaxLevel;
        const liftLevels = isFloor ? 0 : (slot.height - params.floorMaxLevel);
        const standardTimeS = isFloor
          ? params.floorPickTime
          : params.heightPickTime + 2 * liftLevels * params.levelLiftTime;
        for (const item of stop.items) {
          const qty = item.qty || 1;
          // Movimiento de stock
          PP.movements.log({
            type: 'out',
            refCode: entry?.refCode || item.desc || '',
            sku,
            qty,
            orderId: order.id,
            operator: realOpId,
          });
          // Pick para análisis de eficiencia (solo si hay operario real asignado)
          if (realOpId != null) {
            PP.operatorPicks.log({
              operatorId: realOpId,
              orderId: order.id,
              sku,
              refCode: entry?.refCode || item.desc || null,
              height: slot.height,
              qty,
              standardTimeS: standardTimeS * qty,
              realTimeS: null,         // se rellena con import/registro real posterior
              source: 'simulation',
            });
          }
          if (entry) PP.stock.removeAt(sku, qty);
        }
      }
    }
  }

  function renderPickingTable() {
    const target = $('#wh-picking-area');
    if (!state.dispatchResult) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">▶</div><p>Selecciona un pedido y pulsa <b>Optimizar y simular</b> para ver la lista de paradas.</p></div>`;
      return;
    }
    const palette = PP.render.PALETTE.dark;
    const layout = PP.app.state.layout;
    let html = '<div class="tbl-wrap"><table class="picking-table"><thead><tr>';
    html += '<th>OP</th><th>#</th><th>SKU</th><th>P</th><th>B</th><th>Pos</th><th>Pf</th><th>H</th><th>Cant</th><th>Ref</th>';
    html += '</tr></thead><tbody>';
    state.dispatchResult.operators.forEach((op, opIdx) => {
      const color = palette[opIdx % palette.length];
      let stopNum = 0;
      op.route.forEach((wp, i) => {
        if (i === 0 || i === op.route.length - 1) return;
        stopNum++;
        const slot = wp.slot;
        const items = wp.items.length > 0 ? wp.items : [{ sku: layout.formatSku(slot), qty: 1, ref: '' }];
        items.forEach((item, k) => {
          html += '<tr>';
          if (k === 0) {
            html += `<td rowspan="${items.length}"><span class="op-tag" style="color:${color};">OP${op.id}</span></td>`;
            html += `<td rowspan="${items.length}"><span class="stop-num">${stopNum}</span></td>`;
          }
          html += `<td>${escapeHtml(item.sku || layout.formatSku(slot))}</td>`;
          if (k === 0) {
            html += `<td rowspan="${items.length}">${slot.aisle.toString().padStart(2, '0')}</td>`;
            html += `<td rowspan="${items.length}">${slot.block}</td>`;
            html += `<td rowspan="${items.length}">${slot.pos.toString().padStart(2, '0')}</td>`;
            html += `<td rowspan="${items.length}">${slot.depth}</td>`;
            html += `<td rowspan="${items.length}">${slot.height.toString().padStart(2, '0')}</td>`;
          }
          html += `<td>${item.qty || 1}</td><td>${escapeHtml(item.ref || '')}</td>`;
          html += '</tr>';
        });
      });
    });
    html += '</tbody></table></div>';
    target.innerHTML = html;
  }

  async function exportCsv() {
    if (!state.dispatchResult) return PP.app.toast('warn', 'Nada que exportar', 'Optimiza un pedido primero.');
    const order = getActiveOrder();
    const orderId = (order && order.id) || `P-${Date.now().toString(36).toUpperCase()}`;
    const csv = PP.exporters.buildCsv(state.dispatchResult, PP.app.state.layout);
    if (window.ppAPI && window.ppAPI.isElectron) {
      const result = await window.ppAPI.saveFile({
        suggestedName: `picking-${orderId}.csv`,
        filters: [{ name: 'CSV', extensions: ['csv'] }],
        content: '﻿' + csv,
      });
      if (result.ok) PP.app.toast('ok', 'CSV guardado', result.path);
      else if (!result.canceled) PP.app.toast('err', 'Error al guardar', result.error || '');
    } else {
      PP.exporters.downloadCsv(state.dispatchResult, PP.app.state.layout, `picking-${orderId}.csv`);
    }
  }

  async function exportPdf() {
    if (!state.dispatchResult) return PP.app.toast('warn', 'Nada que exportar', 'Optimiza un pedido primero.');
    const order = getActiveOrder();
    const orderId = (order && order.id) || undefined;
    try {
      PP.exporters.downloadPdf(state.dispatchResult, PP.app.state.layout, { orderId });
      PP.app.toast('ok', 'PDF generado', 'Descarga iniciada.');
    } catch (e) {
      PP.app.toast('err', 'Error al generar PDF', e.message);
    }
  }

  function loadOrderById(id) {
    state.activeOrderId = id;
    $('#wh-active-order').value = id;
    setActiveOrder(id);
  }

  V.warehouse = { init, render, loadOrderById, drawCurrent };
})();
