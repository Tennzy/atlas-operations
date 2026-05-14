// PickingPro · views/staff.js
// Operarios + métricas de eficiencia calculadas automáticamente.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  let windowDays = 90;

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-add-staff').addEventListener('click', () => openEditor(null));
    const win = document.getElementById('staff-window');
    if (win) win.addEventListener('change', e => { windowDays = parseInt(e.target.value, 10) || 90; render(); });
    const imp = document.getElementById('btn-staff-imp');
    if (imp) imp.addEventListener('click', () => PP.app.go('imports'));
  }

  function render() {
    const arr = PP.staffMgr.list();
    const target = document.getElementById('staff-list');

    // KPIs globales
    const totalActive = arr.filter(s => s.active).length;
    const allStats = PP.operatorPicks.statsAll(windowDays);
    const totalPicks = Object.values(allStats).reduce((s, x) => s + x.totalPicks, 0);
    const effs = Object.values(allStats).filter(x => x.efficiency != null).map(x => x.efficiency);
    const avgEff = effs.length ? effs.reduce((s, x) => s + x, 0) / effs.length : null;
    const sk = document.getElementById('staff-stat-active'); if (sk) sk.textContent = totalActive;
    const sp = document.getElementById('staff-stat-picks');  if (sp) sp.textContent = totalPicks.toLocaleString('es-ES');
    const se = document.getElementById('staff-stat-eff');    if (se) se.textContent = avgEff != null ? Math.round(avgEff * 100) + '%' : '—';
    const sw = document.getElementById('staff-stat-window'); if (sw) sw.textContent = `${windowDays} días`;

    if (arr.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">👤</div><p>Sin operarios. Pulsa "Añadir operario".</p></div>`;
      return;
    }

    let html = '<div class="staff-grid-rich">';
    for (const s of arr) {
      const stats = allStats[s.id] || PP.operatorPicks.statsForOperator(s.id, windowDays);
      const initials = PP.staffMgr.initials(s.name);
      const effPct = stats.efficiency != null ? Math.round(stats.efficiency * 100) : null;
      const effClass = effPct == null ? 'muted' : (effPct >= 100 ? 'good' : (effPct >= 80 ? 'warn' : 'bad'));
      html += `<div class="staff-card-rich ${s.active ? '' : 'inactive'}">
        <div class="staff-card-head">
          <div class="staff-avatar" style="background:${s.color};">${initials}</div>
          <div class="staff-info">
            <div class="staff-name">${escapeHtml(s.name)}${s.active ? '' : ' <span class="badge error">Inactivo</span>'}</div>
            <div class="staff-role">${escapeHtml(s.role)}</div>
          </div>
          <div class="staff-actions">
            <button class="btn ghost" data-act="detail" data-id="${s.id}" title="Ficha">📊</button>
            <button class="btn ghost" data-act="pick" data-id="${s.id}" title="Registrar pick">＋</button>
            <button class="btn ghost" data-act="edit" data-id="${s.id}" title="Editar">✎</button>
            <button class="btn ghost" data-act="del"  data-id="${s.id}" title="Eliminar">🗑</button>
          </div>
        </div>
        <div class="staff-eff-row">
          <div class="staff-eff ${effClass}">
            <div class="staff-eff-value">${effPct != null ? effPct + '%' : '—'}</div>
            <div class="staff-eff-label">Eficiencia</div>
          </div>
          <div class="staff-mini-grid">
            <div class="staff-mini"><div class="lbl">Picks</div><div class="val">${stats.totalPicks}</div></div>
            <div class="staff-mini"><div class="lbl">Suelo</div><div class="val">${stats.floorPicks}</div></div>
            <div class="staff-mini"><div class="lbl">Altura</div><div class="val">${stats.heightPicks}</div></div>
            <div class="staff-mini"><div class="lbl">Uds</div><div class="val">${stats.totalUnits}</div></div>
            <div class="staff-mini"><div class="lbl">Picks/h</div><div class="val">${stats.picksPerHour ?? '—'}</div></div>
            <div class="staff-mini"><div class="lbl">∅ por pick</div><div class="val">${fmtSecs(stats.avgRealSecondsPerPick ?? stats.avgStandardSecondsPerPick)}</div></div>
          </div>
        </div>
        <div class="staff-foot muted">${stats.picksWithReal} picks con tiempo real medido${stats.picksWithReal < stats.totalPicks ? ` · ${stats.totalPicks - stats.picksWithReal} sin medir` : ''}</div>
      </div>`;
    }
    html += '</div>';
    target.innerHTML = html;

    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(parseInt(b.dataset.id, 10))));
    target.querySelectorAll('[data-act="detail"]').forEach(b => b.addEventListener('click', () => openDetail(parseInt(b.dataset.id, 10))));
    target.querySelectorAll('[data-act="pick"]').forEach(b => b.addEventListener('click', () => openPickEditor(parseInt(b.dataset.id, 10))));
    target.querySelectorAll('[data-act="del"]').forEach(b => b.addEventListener('click', () => {
      const id = parseInt(b.dataset.id, 10);
      const s = PP.staffMgr.list().find(x => x.id === id);
      if (s && confirm(`¿Eliminar a ${s.name}?`)) {
        PP.staffMgr.remove(id);
        render();
      }
    }));
  }

  function fmtSecs(s) {
    if (s == null) return '—';
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), r = s % 60;
    return r === 0 ? `${m}m` : `${m}m ${r}s`;
  }

  function openEditor(id) {
    const existing = id ? PP.staffMgr.list().find(s => s.id === id) : null;
    PP.app.openModal({
      title: existing ? `Editar operario · ${existing.name}` : 'Nuevo operario',
      body: `
        <div class="field"><label>Nombre</label><input type="text" id="m-staff-name" value="${escapeHtml(existing?.name || '')}"></div>
        <div class="field" style="margin-top:.6rem;"><label>Rol / turno</label><input type="text" id="m-staff-role" value="${escapeHtml(existing?.role || 'Operario')}"></div>
        <div class="field" style="margin-top:.6rem;"><label>Color en plano</label><input type="color" id="m-staff-color" value="${existing?.color || '#ff6b47'}"></div>
        <label class="checkbox"><input type="checkbox" id="m-staff-active" ${existing?.active !== false ? 'checked' : ''}><span>Activo en plantilla</span></label>
        <div class="help">La velocidad se calcula automáticamente a partir del histórico de picks. Para verla pulsa "📊 Ficha".</div>
      `,
      onSave: () => {
        const data = {
          name: document.getElementById('m-staff-name').value.trim(),
          role: document.getElementById('m-staff-role').value.trim(),
          color: document.getElementById('m-staff-color').value,
          active: document.getElementById('m-staff-active').checked,
        };
        if (!data.name) { PP.app.toast('warn', 'Nombre requerido', ''); return false; }
        if (existing) PP.staffMgr.update(existing.id, data);
        else PP.staffMgr.add(data);
        render();
        PP.app.refreshAll({ skipStaffRender: true });
        return true;
      }
    });
  }

  function openPickEditor(operatorId) {
    const op = PP.staffMgr.list().find(s => s.id === operatorId);
    if (!op) return;
    const layout = PP.app.state.layout;
    PP.app.openModal({
      title: `Registrar pick · ${op.name}`,
      body: `
        <div class="row">
          <div class="field"><label>SKU físico</label>
            <input type="text" id="m-pk-sku" placeholder="PS-01-005-01 o PK-04-023-04">
          </div>
          <div class="field"><label>Cantidad</label>
            <input type="number" id="m-pk-qty" min="1" value="1">
          </div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Tiempo real empleado (s)</label>
            <input type="number" id="m-pk-real" min="0" step="1" placeholder="ej. 18">
          </div>
          <div class="field"><label>Fecha/hora</label>
            <input type="datetime-local" id="m-pk-ts" value="${nowLocalInput()}">
          </div>
        </div>
        <div class="help">El tiempo estándar se calcula automáticamente según altura y configuración del cost model.</div>
      `,
      okLabel: 'Registrar',
      onSave: () => {
        const skuRaw = document.getElementById('m-pk-sku').value.trim();
        const slot = layout.parseSku(skuRaw);
        if (!slot || slot.error) { PP.app.toast('warn', 'SKU inválido', ''); return false; }
        const qty = Math.max(1, Math.floor(Number(document.getElementById('m-pk-qty').value) || 1));
        const realInput = document.getElementById('m-pk-real').value;
        const realTimeS = realInput === '' ? null : Number(realInput);
        const ts = document.getElementById('m-pk-ts').value;
        const params = PP.costModel.paramsWithDefaults(PP.persistence.get('costParams', {}), layout);
        const isFloor = slot.height <= params.floorMaxLevel;
        const liftLevels = isFloor ? 0 : (slot.height - params.floorMaxLevel);
        const stdS = (isFloor ? params.floorPickTime : params.heightPickTime + 2 * liftLevels * params.levelLiftTime) * qty;
        const entry = PP.stock.getAt(layout.formatSku(slot));
        PP.operatorPicks.log({
          operatorId,
          orderId: null,
          sku: layout.formatSku(slot),
          refCode: entry?.refCode || null,
          height: slot.height,
          qty,
          standardTimeS: stdS,
          realTimeS,
          source: 'manual',
          ts: ts ? new Date(ts).toISOString() : new Date().toISOString(),
        });
        PP.app.toast('ok', 'Pick registrado', `${op.name} · ${qty}u en ${layout.formatSku(slot)}`);
        render();
        return true;
      }
    });
  }

  function nowLocalInput() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  }

  function openDetail(operatorId) {
    const op = PP.staffMgr.list().find(s => s.id === operatorId);
    if (!op) return;
    const stats = PP.operatorPicks.statsForOperator(operatorId, windowDays);
    const picks = PP.operatorPicks.byOperator(operatorId, windowDays).slice().sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, 25);

    let picksHtml = `<div class="empty-state" style="padding:1rem;"><p>Sin picks registrados en los últimos ${windowDays} días.</p></div>`;
    if (picks.length > 0) {
      picksHtml = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
        <th>Fecha</th><th>SKU</th><th>Ref</th><th class="num">Altura</th><th class="num">Uds</th>
        <th class="num">Estándar</th><th class="num">Real</th><th class="num">Eff</th><th>Origen</th>
      </tr></thead><tbody>`;
      for (const p of picks) {
        const eff = (p.realTimeS != null && p.standardTimeS != null && p.realTimeS > 0)
          ? Math.round((p.standardTimeS / p.realTimeS) * 100) + '%' : '—';
        picksHtml += `<tr>
          <td class="muted" style="font-size:.7rem;">${new Date(p.ts).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td>
          <td class="sku">${escapeHtml(p.sku)}</td>
          <td class="sku">${escapeHtml(p.refCode || '')}</td>
          <td class="num">${p.height ?? '—'}</td>
          <td class="num">${p.qty}</td>
          <td class="num">${p.standardTimeS != null ? p.standardTimeS + 's' : '—'}</td>
          <td class="num">${p.realTimeS != null ? p.realTimeS + 's' : '—'}</td>
          <td class="num">${eff}</td>
          <td class="muted" style="font-size:.65rem;">${p.source}</td>
        </tr>`;
      }
      picksHtml += '</tbody></table></div>';
    }

    PP.app.openModal({
      title: `Ficha · ${op.name}`,
      body: `
        <div class="kpi-grid" style="margin-bottom:1rem;">
          <div class="kpi-card"><div class="kpi-card-label">Eficiencia</div><div class="kpi-card-value">${stats.efficiency != null ? Math.round(stats.efficiency * 100) + '%' : '—'}</div></div>
          <div class="kpi-card"><div class="kpi-card-label">Picks/h</div><div class="kpi-card-value">${stats.picksPerHour ?? '—'}</div></div>
          <div class="kpi-card"><div class="kpi-card-label">Uds/h</div><div class="kpi-card-value">${stats.unitsPerHour ?? '—'}</div></div>
          <div class="kpi-card"><div class="kpi-card-label">Total picks</div><div class="kpi-card-value">${stats.totalPicks}</div></div>
        </div>
        <div class="row">
          <div class="field"><label>Suelo</label><input type="text" value="${stats.floorPicks} picks" readonly></div>
          <div class="field"><label>Altura</label><input type="text" value="${stats.heightPicks} picks" readonly></div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Tiempo estándar acumulado</label><input type="text" value="${fmtSecs(stats.standardSeconds)}" readonly></div>
          <div class="field"><label>Tiempo real acumulado</label><input type="text" value="${stats.realSeconds > 0 ? fmtSecs(stats.realSeconds) : '— sin medir'}" readonly></div>
        </div>
        <div class="panel-head" style="margin-top:1rem;"><div class="panel-title">Últimos 25 picks (ventana ${windowDays} días)</div></div>
        ${picksHtml}
      `,
      noSave: true,
      okLabel: 'Cerrar',
    });
  }

  V.staff = { init, render };
})();
