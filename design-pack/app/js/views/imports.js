// PickingPro · views/imports.js
// Importador universal Excel/CSV con mapeo de columnas configurable.
//
// Soporta 5 tipos de importación:
//   · refs       → Maestro de referencias (artículos)
//   · stock      → Stock por ubicación
//   · movements  → Histórico de movimientos
//   · orders     → Pedidos pendientes
//   · trucks     → Camiones de entrada
//
// Auto-detección de origen Spyro vs Ulises por nombres de columnas.
// Plantillas Excel descargables vacías para cada tipo.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  // ============== CATÁLOGO DE TIPOS DE IMPORTACIÓN ==============
  // Cada tipo declara los campos lógicos y los nombres de columna típicos
  // que se buscan automáticamente en el Excel (Spyro y Ulises).
  const TYPES = {
    refs: {
      label: 'Maestro de referencias',
      icon: '📦',
      description: 'Importa el catálogo de artículos desde Spyro u otro ERP.',
      template: ['Codigo', 'Descripcion', 'Familia', 'UM', 'UnidadesPorCaja', 'CajasPorPalet', 'PesoKg', 'Barcode'],
      fields: [
        { key: 'code',          label: 'Código',           required: true,
          aliases: ['codigo','codigo articulo','codigo_articulo','cod articulo','cod','sku','referencia','ref'] },
        { key: 'description',   label: 'Descripción',      required: true,
          aliases: ['descripcion','desc','desc articulo','descripcion articulo','nombre','denominacion'] },
        { key: 'family',        label: 'Familia',          aliases: ['familia','grupo','categoria','familia articulo','seccion'] },
        { key: 'uom',           label: 'Unidad medida',    aliases: ['um','unidad','udm','udmedida','unidad_medida','unidad medida'] },
        { key: 'unitsPerBox',   label: 'Uds/caja',         numeric: true,
          aliases: ['uds caja','unidades caja','uds_caja','udsxcaja','uds_x_caja','uxc','un_caja'] },
        { key: 'boxesPerPallet',label: 'Cajas/palet',      numeric: true,
          aliases: ['cajas palet','cajas_palet','cxp','cajas_x_palet'] },
        { key: 'weightKg',      label: 'Peso (kg)',        numeric: true,
          aliases: ['peso','peso kg','pesokg','peso_kg','peso bruto','weight','weight kg'] },
        { key: 'barcode',       label: 'EAN / Barcode',    aliases: ['ean','ean13','barcode','codigo barras','cod barras'] },
      ],
      apply: (rows) => {
        const r = PP.refs.upsertBulk(rows);
        return { ok: true, summary: `${r.added} altas, ${r.updated} actualizaciones` };
      }
    },
    stock: {
      label: 'Stock por ubicación',
      icon: '📍',
      description: 'Importa el stock real desde Ulises (snapshot del SGA).',
      template: ['Ubicacion', 'CodigoArticulo', 'Cantidad', 'Lote'],
      fields: [
        { key: 'sku',     label: 'Ubicación (SKU)',  required: true,
          aliases: ['ubicacion','ubicación','sku','localizacion','localización','hueco','posicion','pk','ps'] },
        { key: 'refCode', label: 'Código artículo',  required: true,
          aliases: ['articulo','artículo','codigo articulo','codigo_articulo','codigo','referencia','ref','sku ref','codref'] },
        { key: 'qty',     label: 'Cantidad',         required: true, numeric: true,
          aliases: ['cantidad','existencia','existencias','qty','stock','uds','unidades'] },
        { key: 'lot',     label: 'Lote',             aliases: ['lote','lot','partida','batch'] },
      ],
      apply: (rows) => {
        const r = PP.stock.importBulk(rows);
        return { ok: true, summary: `${r.added} ubicaciones nuevas, ${r.updated} actualizadas, ${r.skipped} ignoradas` };
      }
    },
    movements: {
      label: 'Histórico de movimientos',
      icon: '🔄',
      description: 'Histórico de salidas y entradas (Ulises) para análisis ABC y rotación.',
      template: ['Fecha', 'Tipo', 'CodigoArticulo', 'Ubicacion', 'Cantidad', 'Pedido'],
      fields: [
        { key: 'ts',      label: 'Fecha/hora',  required: true, date: true,
          aliases: ['fecha','fecha hora','fecha_hora','timestamp','ts'] },
        { key: 'type',    label: 'Tipo (in/out)', required: true,
          aliases: ['tipo','movimiento','mov','accion','operacion','tipo movimiento','signo'] },
        { key: 'refCode', label: 'Código artículo', required: true,
          aliases: ['articulo','artículo','codigo','codigo articulo','codigo_articulo','referencia','ref'] },
        { key: 'sku',     label: 'Ubicación',
          aliases: ['ubicacion','ubicación','sku','localizacion','hueco','posicion'] },
        { key: 'qty',     label: 'Cantidad', required: true, numeric: true,
          aliases: ['cantidad','qty','uds','unidades','cantidad mov'] },
        { key: 'orderId', label: 'Pedido',
          aliases: ['pedido','pedido id','ped','albaran','documento','doc'] },
      ],
      apply: (rows) => {
        // Normaliza el tipo: 'in'/'out'/'entrada'/'salida'/'+'/'-'
        const norm = rows.map(r => {
          const t = String(r.type || '').toLowerCase();
          let type = 'out';
          if (/in|entr|\+|recep/.test(t)) type = 'in';
          else if (/out|sal|-/.test(t)) type = 'out';
          return { ...r, type };
        });
        const r = PP.movements.importBulk(norm);
        return { ok: true, summary: `${r.added} movimientos importados (total: ${r.total})` };
      }
    },
    orders: {
      label: 'Pedidos pendientes',
      icon: '📋',
      description: 'Pedidos a servir (Ulises) — usa estructura SKU/cantidad/referencia/cliente.',
      template: ['Pedido', 'Cliente', 'CodigoArticulo', 'Ubicacion', 'Cantidad', 'Referencia'],
      fields: [
        { key: 'orderId', label: 'Pedido',         aliases: ['pedido','order','order id','albaran','doc','documento','numero pedido'] },
        { key: 'client',  label: 'Cliente',         aliases: ['cliente','client','razon social','nombre cliente'] },
        { key: 'refCode', label: 'Código artículo', aliases: ['articulo','artículo','codigo','codigo articulo','codigo_articulo','referencia','ref'] },
        { key: 'sku',     label: 'Ubicación (SKU)', aliases: ['ubicacion','ubicación','sku','localizacion','hueco','posicion'] },
        { key: 'qty',     label: 'Cantidad', numeric: true, aliases: ['cantidad','qty','uds','unidades'] },
        { key: 'ref',     label: 'Ref pedido', aliases: ['ref','referencia pedido','ref linea','linea','line ref'] },
      ],
      apply: (rows) => {
        // Agrupar por orderId
        const groups = new Map();
        const layout = PP.app.state.layout;
        for (const r of rows) {
          const oid = r.orderId || `IMP-${Date.now().toString(36)}`;
          let g = groups.get(oid);
          if (!g) { g = { id: oid, client: r.client || 'Cliente importado', lines: [], errors: [] }; groups.set(oid, g); }
          // Resolver SKU físico: si viene ubicación la usamos, si no buscamos por refCode
          let skuRaw = r.sku;
          if (!skuRaw && r.refCode) {
            const located = PP.stock.byRef(r.refCode);
            if (located.length > 0) skuRaw = located[0].sku;
          }
          if (!skuRaw) {
            g.errors.push({ row: 0, sku: r.refCode || '', error: 'Sin ubicación física conocida' });
            continue;
          }
          const parsed = layout.parseSku(skuRaw);
          if (!parsed || parsed.error) {
            g.errors.push({ row: 0, sku: skuRaw, error: parsed ? parsed.error : 'Formato SKU inválido' });
            continue;
          }
          g.lines.push({
            sku: layout.formatSku(parsed),
            slot: parsed,
            qty: r.qty || 1,
            ref: r.ref || '',
            desc: r.refCode || '',
          });
        }
        let created = 0;
        for (const g of groups.values()) {
          if (g.lines.length === 0) continue;
          PP.queueMgr.create({ client: g.client, source: 'import-excel', lines: g.lines, errors: g.errors });
          created++;
        }
        return { ok: true, summary: `${created} pedido(s) creados con ${rows.length} líneas` };
      }
    },
    picks: {
      label: 'Picks de operarios (Ulises)',
      icon: '✋',
      description: 'Registros reales de picks por operario con tiempo medido — alimenta la eficiencia.',
      template: ['Fecha', 'Operario', 'SKU', 'Articulo', 'Altura', 'Cantidad', 'TiempoSegundos'],
      fields: [
        { key: 'ts',          label: 'Fecha/hora', required: true, date: true,
          aliases: ['fecha','fecha hora','fecha_hora','timestamp','ts'] },
        { key: 'operatorName',label: 'Operario',   required: true,
          aliases: ['operario','operator','usuario','user','nombre operario','staff'] },
        { key: 'sku',         label: 'Ubicación SKU',
          aliases: ['ubicacion','ubicación','sku','localizacion','hueco','posicion'] },
        { key: 'refCode',     label: 'Código artículo',
          aliases: ['articulo','artículo','codigo','codigo articulo','referencia','ref'] },
        { key: 'height',      label: 'Altura', numeric: true,
          aliases: ['altura','height','nivel','level'] },
        { key: 'qty',         label: 'Cantidad', numeric: true,
          aliases: ['cantidad','qty','uds','unidades'] },
        { key: 'realTimeS',   label: 'Tiempo real (s)', numeric: true,
          aliases: ['tiempo','tiempo segundos','seconds','duracion','duración','time','tiempo real'] },
      ],
      apply: (rows) => {
        const layout = PP.app.state.layout;
        const params = PP.costModel.paramsWithDefaults(PP.persistence.get('costParams', {}), layout);
        // Resolver operatorName → operatorId del staff (match flexible)
        const staff = PP.staffMgr.list();
        function findOp(name) {
          if (!name) return null;
          const n = String(name).trim().toLowerCase();
          // Match exacto por nombre
          let s = staff.find(x => x.name.toLowerCase() === n);
          if (s) return s.id;
          // Match por iniciales o palabras
          s = staff.find(x => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase()));
          return s ? s.id : null;
        }
        const enriched = [];
        let unmatched = 0;
        for (const r of rows) {
          const opId = findOp(r.operatorName);
          if (opId == null) { unmatched++; continue; }
          let height = r.height;
          if (height == null && r.sku) {
            const slot = layout.parseSku(r.sku);
            if (slot && !slot.error) height = slot.height;
          }
          // Calcular standardTimeS si tenemos altura
          let standardTimeS = null;
          if (height != null) {
            const isFloor = height <= params.floorMaxLevel;
            const lift = isFloor ? 0 : (height - params.floorMaxLevel);
            standardTimeS = (isFloor ? params.floorPickTime : params.heightPickTime + 2 * lift * params.levelLiftTime) * (r.qty || 1);
          }
          enriched.push({
            operatorId: opId,
            ts: r.ts,
            sku: r.sku,
            refCode: r.refCode,
            height,
            qty: r.qty || 1,
            standardTimeS,
            realTimeS: r.realTimeS,
            source: 'import',
          });
        }
        const result = PP.operatorPicks.logBulk(enriched);
        return { ok: true, summary: `${result.added} picks importados${unmatched ? ` · ${unmatched} sin operario reconocido (revisa nombres)` : ''}` };
      }
    },
    trucks: {
      label: 'Camiones de entrada',
      icon: '🚛',
      description: 'Recepción planificada — un camión por número, con sus líneas.',
      template: ['Camion', 'Proveedor', 'Matricula', 'ETA', 'CodigoArticulo', 'Cantidad', 'Lote'],
      fields: [
        { key: 'truckId',  label: 'ID camión',       required: true, aliases: ['camion','camión','truck','id camion','numero camion','documento'] },
        { key: 'supplier', label: 'Proveedor',       aliases: ['proveedor','supplier','nombre proveedor'] },
        { key: 'plate',    label: 'Matrícula',       aliases: ['matricula','matrícula','plate','placa'] },
        { key: 'eta',      label: 'ETA',             date: true, aliases: ['eta','fecha','fecha llegada','fecha estimada','fecha esperada'] },
        { key: 'refCode',  label: 'Código artículo', required: true, aliases: ['articulo','artículo','codigo','codigo articulo','codigo_articulo','referencia','ref'] },
        { key: 'qty',      label: 'Cantidad',        required: true, numeric: true, aliases: ['cantidad','qty','uds','unidades'] },
        { key: 'lot',      label: 'Lote',            aliases: ['lote','lot','partida','batch'] },
      ],
      apply: (rows) => {
        const groups = new Map();
        for (const r of rows) {
          const tid = r.truckId; if (!tid) continue;
          let g = groups.get(tid);
          if (!g) { g = { external: tid, supplier: r.supplier, plate: r.plate, eta: r.eta, lines: [] }; groups.set(tid, g); }
          g.lines.push({ refCode: r.refCode, qty: r.qty || 0, lot: r.lot || null });
          if (!g.supplier && r.supplier) g.supplier = r.supplier;
          if (!g.plate && r.plate) g.plate = r.plate;
          if (!g.eta && r.eta) g.eta = r.eta;
        }
        let created = 0;
        for (const g of groups.values()) {
          PP.trucks.create({
            supplier: g.supplier || g.external,
            plate: g.plate || '',
            eta: g.eta ? new Date(g.eta).toISOString() : new Date().toISOString(),
            lines: g.lines,
            note: `Importado · ID externo: ${g.external}`,
          });
          created++;
        }
        return { ok: true, summary: `${created} camión(es) planificados con ${rows.length} líneas` };
      }
    },
  };

  // ============== STATE ==============
  const state = {
    type: 'refs',
    file: null,
    rawRows: [],     // [[h1,h2,…], [r1c1,r1c2,…], …]
    headers: [],
    sample: [],      // primeras 8 filas de datos
    mapping: {},     // fieldKey → columnIndex (-1 = ignorar)
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }
  function normalizeHeader(s) {
    return String(s || '').trim().toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[\.\-_/\\]/g, ' ')
      .replace(/\s+/g, ' ');
  }

  function init() {
    document.querySelectorAll('#imp-types .chip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('#imp-types .chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        state.type = c.dataset.type;
        renderType();
      });
    });

    const drop = document.getElementById('imp-drop');
    const input = document.getElementById('imp-file');
    drop.addEventListener('click', () => input.click());
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', async e => {
      e.preventDefault(); drop.classList.remove('drag');
      const f = e.dataTransfer.files[0]; if (f) await handleFile(f);
    });
    input.addEventListener('change', async e => {
      const f = e.target.files[0]; if (f) await handleFile(f);
      e.target.value = '';
    });

    document.getElementById('imp-tpl').addEventListener('click', downloadTemplate);
    document.getElementById('imp-apply').addEventListener('click', apply);
    document.getElementById('imp-clear').addEventListener('click', clearFile);
  }

  function render() {
    renderType();
    renderPreview();
    renderStats();
  }

  function renderType() {
    const t = TYPES[state.type];
    document.getElementById('imp-info-icon').textContent = t.icon;
    document.getElementById('imp-info-title').textContent = t.label;
    document.getElementById('imp-info-desc').textContent = t.description;
    if (state.rawRows.length > 0) {
      autoMap();
      renderPreview();
    }
  }

  function renderStats() {
    const stats = {
      refs:      PP.refs.count(),
      stock:     PP.stock.all().length,
      movements: PP.movements.all().length,
      trucks:    PP.trucks.all().length,
    };
    document.getElementById('imp-stat-refs').textContent = stats.refs;
    document.getElementById('imp-stat-stock').textContent = stats.stock;
    document.getElementById('imp-stat-movs').textContent = stats.movements;
    document.getElementById('imp-stat-trucks').textContent = stats.trucks;
  }

  async function handleFile(file) {
    state.file = file;
    document.getElementById('imp-filename').textContent = file.name;
    try {
      const rows = await readAnyFile(file);
      if (rows.length === 0) {
        PP.app.toast('warn', 'Fichero vacío', 'No se han detectado filas.');
        return;
      }
      state.headers = rows[0].map(c => String(c || ''));
      state.rawRows = rows;
      state.sample = rows.slice(1, 9);
      autoMap();
      renderPreview();
      PP.app.toast('ok', 'Fichero leído', `${rows.length - 1} filas detectadas en "${file.name}".`);
    } catch (e) {
      PP.app.toast('err', 'Error al leer fichero', e.message);
    }
  }

  async function readAnyFile(file) {
    const name = file.name.toLowerCase();
    if (name.match(/\.xlsx?$/) && window.XLSX) {
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: 'array', cellDates: true });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      return window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false });
    } else {
      const text = await file.text();
      const result = window.Papa.parse(text, { skipEmptyLines: true, delimiter: '' });
      return result.data;
    }
  }

  function autoMap() {
    const t = TYPES[state.type];
    const normalizedHeaders = state.headers.map(normalizeHeader);
    const mapping = {};
    for (const f of t.fields) {
      let idx = normalizedHeaders.indexOf(normalizeHeader(f.label));
      if (idx < 0) {
        for (const alias of (f.aliases || [])) {
          idx = normalizedHeaders.indexOf(normalizeHeader(alias));
          if (idx >= 0) break;
        }
      }
      if (idx < 0 && f.key === 'sku') {
        // Heurística para detectar columnas tipo "PK-01-005-07" o "PS-..."
        for (let c = 0; c < state.headers.length; c++) {
          const sample = state.sample.slice(0, 5).map(r => String(r[c] || ''));
          if (sample.some(v => /^(PK|PS)[-_.]\d/i.test(v))) { idx = c; break; }
        }
      }
      mapping[f.key] = idx;
    }
    state.mapping = mapping;
  }

  function renderPreview() {
    const t = TYPES[state.type];
    const target = document.getElementById('imp-preview');
    if (state.rawRows.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">📄</div><p>Carga un fichero CSV o Excel para empezar.</p></div>`;
      document.getElementById('imp-apply').disabled = true;
      return;
    }
    document.getElementById('imp-apply').disabled = false;

    let html = '<div class="map-grid"><div class="panel-title" style="grid-column:1/-1;">Mapeo de columnas</div>';
    for (const f of t.fields) {
      const sel = state.mapping[f.key];
      const optHtml = ['<option value="-1">— Ignorar —</option>'].concat(
        state.headers.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>Col ${i + 1}: ${escapeHtml(h)}</option>`)
      ).join('');
      html += `<div class="map-row">
        <label>${escapeHtml(f.label)}${f.required ? ' <span style="color:var(--err);">*</span>' : ''}</label>
        <select data-field="${f.key}" class="input compact">${optHtml}</select>
      </div>`;
    }
    html += '</div>';

    html += '<div class="panel-title" style="margin-top:.9rem;">Vista previa</div>';
    html += '<div class="tbl-wrap"><table class="tbl"><thead><tr>';
    for (let i = 0; i < state.headers.length; i++) {
      html += `<th>Col ${i + 1}<br><small>${escapeHtml(state.headers[i])}</small></th>`;
    }
    html += '</tr></thead><tbody>';
    for (const row of state.sample) {
      html += '<tr>';
      for (let i = 0; i < state.headers.length; i++) {
        html += `<td>${escapeHtml(row[i] != null ? String(row[i]) : '')}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody></table></div>';

    target.innerHTML = html;

    target.querySelectorAll('select[data-field]').forEach(sel => {
      sel.addEventListener('change', e => {
        state.mapping[e.target.dataset.field] = parseInt(e.target.value, 10);
      });
    });
  }

  function clearFile() {
    state.file = null;
    state.rawRows = [];
    state.headers = [];
    state.sample = [];
    state.mapping = {};
    document.getElementById('imp-filename').textContent = '—';
    renderPreview();
  }

  function buildRowsFromMapping() {
    const t = TYPES[state.type];
    const out = [];
    const errors = [];
    const data = state.rawRows.slice(1); // skip header
    for (let r = 0; r < data.length; r++) {
      const row = data[r];
      const obj = {};
      let missingRequired = false;
      for (const f of t.fields) {
        const idx = state.mapping[f.key];
        if (idx == null || idx < 0) {
          if (f.required) missingRequired = true;
          continue;
        }
        let v = row[idx];
        if (v == null || v === '') {
          if (f.required) missingRequired = true;
          continue;
        }
        if (f.numeric) {
          const n = parseFloat(String(v).replace(',', '.'));
          v = Number.isFinite(n) ? n : null;
          if (v == null && f.required) missingRequired = true;
        }
        if (f.date) {
          if (v instanceof Date) v = v.toISOString();
          else {
            const d = new Date(v);
            v = isNaN(d.getTime()) ? null : d.toISOString();
          }
        }
        obj[f.key] = v;
      }
      if (missingRequired) {
        errors.push({ row: r + 2, error: 'Falta campo requerido' });
        continue;
      }
      out.push(obj);
    }
    return { rows: out, errors };
  }

  function apply() {
    if (state.rawRows.length === 0) return;
    const t = TYPES[state.type];
    const { rows, errors } = buildRowsFromMapping();
    if (rows.length === 0) {
      PP.app.toast('err', 'Sin filas válidas', `${errors.length} errores. Revisa el mapeo y los campos requeridos.`);
      return;
    }
    try {
      const result = t.apply(rows);
      const target = document.getElementById('imp-result');
      target.innerHTML = `<div class="notice ok"><b>Importación completada</b><ul>
        <li>${rows.length} filas procesadas${errors.length ? ` · ${errors.length} con error` : ''}.</li>
        <li>${result.summary}</li>
      </ul></div>`;
      PP.app.toast('ok', t.label, result.summary);
      renderStats();
      PP.app.refreshAll();
    } catch (e) {
      PP.app.toast('err', 'Error al importar', e.message);
    }
  }

  async function downloadTemplate() {
    const t = TYPES[state.type];
    const headers = t.template;
    const rows = [headers, headers.map(() => '')];
    let content;
    let fname = `plantilla-${state.type}.csv`;
    let filters = [{ name: 'CSV', extensions: ['csv'] }];

    if (window.XLSX) {
      const ws = window.XLSX.utils.aoa_to_sheet(rows);
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, t.label.slice(0, 30));
      const wbout = window.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      content = new Uint8Array(wbout);
      fname = `plantilla-${state.type}.xlsx`;
      filters = [{ name: 'Excel', extensions: ['xlsx'] }];
    } else {
      content = headers.join(',') + '\n';
    }

    if (window.ppAPI && window.ppAPI.isElectron) {
      const r = await window.ppAPI.saveFile({ suggestedName: fname, filters, content });
      if (r.ok) PP.app.toast('ok', 'Plantilla guardada', r.path);
      else if (!r.canceled) PP.app.toast('err', 'Error', r.error || '');
    } else {
      const blob = new Blob([content], { type: typeof content === 'string' ? 'text/csv' : 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }

  V.imports = { init, render };
})();
