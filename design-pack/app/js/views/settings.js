// PickingPro · views/settings.js
// Ajustes: layout, formato SKU, parámetros de coste de tiempo, slotting,
// backup/restore, acerca de.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function $(s) { return document.querySelector(s); }

  function init() {
    // Layout
    ['#cfg-prefix-floor', '#cfg-prefix-height', '#cfg-floor-max',
     '#cfg-aisle-digits', '#cfg-ubic-digits', '#cfg-height-digits'].forEach(s => {
      const el = $(s); if (el) el.addEventListener('input', updateSkuExample);
    });
    $('#btn-apply-layout').addEventListener('click', applyLayout);
    $('#btn-save-layout').addEventListener('click', saveLayout);
    $('#btn-reset-layout').addEventListener('click', resetLayout);

    // Cost params
    document.querySelectorAll('[data-cost]').forEach(inp => {
      inp.addEventListener('change', saveCostParams);
    });
    $('#btn-cost-reset').addEventListener('click', resetCostParams);

    // Slotting
    $('#cfg-slot-window').addEventListener('change', saveSlottingParams);

    // Datos
    $('#btn-export-all').addEventListener('click', exportAll);
    $('#btn-import-all').addEventListener('click', importAll);
    $('#btn-wipe').addEventListener('click', wipeData);
    $('#btn-wipe-stock').addEventListener('click', wipeStock);

    // Base de datos
    const bk = $('#btn-db-backup');    if (bk) bk.addEventListener('click', dbBackup);
    const ch = $('#btn-db-change');    if (ch) ch.addEventListener('click', dbChangePath);
    const rf = $('#btn-db-refresh');   if (rf) rf.addEventListener('click', refreshDbInfo);
  }

  async function refreshDbInfo() {
    const info = PP.persistence.getInfo();
    const modeEl = $('#db-info-mode');
    const pathEl = $('#db-info-path');
    const keysEl = $('#db-info-keys');
    const sizeEl = $('#db-info-size');
    if (!modeEl) return;
    modeEl.textContent = info.mode === 'sqlite' ? 'SQLite (data/atlas.db)' : 'localStorage (modo navegador)';
    if (info.mode === 'sqlite' && window.dbAPI) {
      try {
        const r = await window.dbAPI.info();
        if (r?.ok && r.info) {
          pathEl.textContent = r.info.dbPath || '—';
          pathEl.title = r.info.dbPath || '';
          keysEl.textContent = r.info.keys != null ? r.info.keys : '—';
          sizeEl.textContent = formatSize(r.info.sizeBytes);
        }
      } catch (_e) {}
    } else {
      pathEl.textContent = '(no aplica)';
      keysEl.textContent = '—';
      sizeEl.textContent = '—';
    }
  }
  function formatSize(b) {
    if (!b || b < 1024) return (b || 0) + ' B';
    if (b < 1024*1024) return (b/1024).toFixed(1) + ' KB';
    return (b/1024/1024).toFixed(2) + ' MB';
  }

  async function dbBackup() {
    if (!window.dbAPI) { PP.app.toast('warn', 'Solo en versión Electron', ''); return; }
    await PP.persistence.flush();
    const r = await window.dbAPI.backup();
    if (r?.ok) PP.app.toast('ok', 'Copia de seguridad creada', r.path);
    else if (!r?.canceled) PP.app.toast('err', 'Error al crear backup', r?.error || '');
  }

  async function dbChangePath() {
    if (!window.dbAPI) { PP.app.toast('warn', 'Solo en versión Electron', ''); return; }
    if (!confirm('Cambiar la ruta de la base de datos. La aplicación se reiniciará para aplicar el cambio. ¿Continuar?')) return;
    await PP.persistence.flush();
    const r = await window.dbAPI.changePath();
    if (r?.ok) {
      PP.app.toast('ok', 'Ruta cambiada', r.path + ' · reiniciando…');
      setTimeout(() => location.reload(), 800);
    } else if (!r?.canceled) {
      PP.app.toast('err', 'Error al cambiar ruta', r?.error || '');
    }
  }

  function render() {
    const cfg = PP.app.state.layout.config;
    $('#cfg-aisles').value = cfg.nAisles;
    $('#cfg-blocks').value = cfg.nBlocks;
    $('#cfg-wblock').value = cfg.wPerBlock;
    $('#cfg-depth').value  = cfg.depth;
    $('#cfg-heights').value= cfg.nHeights;
    $('#cfg-solo').checked = cfg.hasNorthSolo;
    $('#cfg-start').value  = cfg.startPosition;
    $('#cfg-prefix-floor').value  = cfg.skuPrefixFloor || 'PS';
    $('#cfg-prefix-height').value = cfg.skuPrefixHeight || 'PK';
    $('#cfg-floor-max').value     = cfg.floorMaxLevel;
    $('#cfg-aisle-digits').value  = cfg.aisleDigits;
    $('#cfg-ubic-digits').value   = cfg.ubicDigits;
    $('#cfg-height-digits').value = cfg.heightDigits;

    const cp = PP.persistence.get('costParams', {});
    const def = PP.costModel.DEFAULT_PARAMS;
    document.querySelectorAll('[data-cost]').forEach(inp => {
      const k = inp.dataset.cost;
      inp.value = cp[k] != null ? cp[k] : def[k];
    });

    const settings = PP.persistence.get('settings', {});
    $('#cfg-slot-window').value = settings.slotting?.windowDays || 90;

    updateSkuExample();
    refreshDbInfo();
  }

  function updateSkuExample() {
    try {
      const cfg = readLayoutForm();
      const tmp = PP.layout.createLayout(cfg);
      $('#sku-example-floor').textContent  = tmp.formatSku({ aisle: 1, ubic: 5, height: 1 });
      $('#sku-example-height').textContent = tmp.formatSku({ aisle: 1, ubic: 5, height: 7 });
    } catch (_e) { /* ignore */ }
  }

  function readLayoutForm() {
    return {
      nAisles:       parseInt($('#cfg-aisles').value, 10) || 1,
      nBlocks:       parseInt($('#cfg-blocks').value, 10) || 1,
      wPerBlock:     parseInt($('#cfg-wblock').value, 10) || 1,
      depth:         parseInt($('#cfg-depth').value, 10) || 1,
      nHeights:      parseInt($('#cfg-heights').value, 10) || 1,
      hasNorthSolo:  $('#cfg-solo').checked,
      startPosition: $('#cfg-start').value,
      skuPrefixFloor:  $('#cfg-prefix-floor').value.trim().toUpperCase()  || 'PS',
      skuPrefixHeight: $('#cfg-prefix-height').value.trim().toUpperCase() || 'PK',
      floorMaxLevel: parseInt($('#cfg-floor-max').value, 10) || 2,
      aisleDigits:   parseInt($('#cfg-aisle-digits').value, 10) || 2,
      ubicDigits:    parseInt($('#cfg-ubic-digits').value, 10) || 3,
      heightDigits:  parseInt($('#cfg-height-digits').value, 10) || 2,
      skuSeparator: '-',
    };
  }

  function applyLayout() {
    const cfg = readLayoutForm();
    const errs = PP.layout.validateConfig(cfg);
    if (errs.length > 0) return showNotice('error', 'Layout inválido', errs);
    try {
      PP.app.rebuildLayout(cfg);
      showNotice('ok', 'Layout aplicado', [
        `${cfg.nAisles} pasillos · ${cfg.nBlocks} bloques · ${cfg.wPerBlock} palets/bloque`,
        `Total: ${PP.app.state.layout.totalLocations.toLocaleString('es-ES')} ubicaciones`,
        `Suelo: alturas 1..${cfg.floorMaxLevel} (${cfg.skuPrefixFloor}) · Altura: ${cfg.floorMaxLevel + 1}..${cfg.nHeights} (${cfg.skuPrefixHeight})`,
      ]);
      PP.app.toast('ok', 'Layout actualizado', `${PP.app.state.layout.totalLocations.toLocaleString('es-ES')} ubicaciones`);
    } catch (e) {
      showNotice('error', 'Error al construir layout', [e.message]);
    }
  }

  function saveLayout() {
    PP.persistence.set('layout', readLayoutForm());
    PP.app.toast('ok', 'Layout guardado', 'Se cargará al reiniciar la app.');
  }

  function resetLayout() {
    PP.app.rebuildLayout(PP.layout.DEFAULT_CONFIG);
    render();
    PP.app.toast('ok', 'Layout restaurado', 'Vuelto a default (15 pasillos, 17 640 ubic).');
  }

  function saveCostParams() {
    const cp = {};
    document.querySelectorAll('[data-cost]').forEach(inp => {
      const k = inp.dataset.cost;
      const v = parseFloat(inp.value);
      if (Number.isFinite(v)) cp[k] = v;
    });
    PP.persistence.set('costParams', cp);
    PP.app.toast('ok', 'Tiempos actualizados', 'Se aplicarán en la próxima simulación.');
  }

  function resetCostParams() {
    PP.persistence.set('costParams', {});
    render();
    PP.app.toast('ok', 'Tiempos por defecto', 'Restaurados los valores recomendados.');
  }

  function saveSlottingParams() {
    const settings = PP.persistence.get('settings', {});
    settings.slotting = settings.slotting || {};
    settings.slotting.windowDays = parseInt($('#cfg-slot-window').value, 10) || 90;
    PP.persistence.set('settings', settings);
  }

  async function exportAll() {
    const blob = PP.persistence.exportAll();
    const json = JSON.stringify(blob, null, 2);
    const fname = `atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.saveFile({
        suggestedName: fname,
        filters: [{ name: 'JSON', extensions: ['json'] }],
        content: json,
      });
      if (r.ok) PP.app.toast('ok', 'Backup guardado', r.path);
      else if (!r.canceled) PP.app.toast('err', 'Error', r.error || '');
    } else {
      const dl = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(dl);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  async function importAll() {
    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.openFile({ filters: [{ name: 'JSON', extensions: ['json'] }] });
      if (!r.ok) return;
      try {
        const text = new TextDecoder().decode(r.bytes);
        PP.persistence.importAll(JSON.parse(text));
        PP.app.toast('ok', 'Backup importado', 'Reinicia para garantizar que se aplican todos los cambios.');
        PP.app.refreshAll();
      } catch (e) { PP.app.toast('err', 'Error al importar', e.message); }
    } else {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json';
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        try {
          const text = await f.text();
          PP.persistence.importAll(JSON.parse(text));
          PP.app.refreshAll();
        } catch (e) { PP.app.toast('err', 'Error al importar', e.message); }
      };
      inp.click();
    }
  }

  function wipeData() {
    if (!confirm('Esto eliminará la cola de pedidos, histórico, operarios y movimientos. ¿Continuar?')) return;
    PP.persistence.wipe(['queue', 'history', 'staff', 'movements']);
    PP.app.toast('ok', 'Datos borrados', 'Reiniciada la cola y el histórico.');
    PP.app.refreshAll();
  }

  function wipeStock() {
    if (!confirm('Esto vaciará TODO el stock del almacén y el maestro de referencias. ¿Continuar?')) return;
    PP.persistence.wipe(['refs', 'stock', 'trucks']);
    PP.app.toast('ok', 'Stock borrado', 'Stock y maestro de referencias vaciados.');
    PP.app.refreshAll();
  }

  function showNotice(kind, title, messages) {
    const html = `<div class="notice ${kind}"><b>${title}</b>${
      messages && messages.length ? '<ul>' + messages.map(m => `<li>${m}</li>`).join('') + '</ul>' : ''
    }</div>`;
    $('#settings-notice').innerHTML = html;
  }

  V.settings = { init, render };
})();
