// PickingPro · orders.js
// Ingesta de pedidos desde CSV / Excel / texto manual.
//
// Expone:  window.PP.orders = {
//   parseCsvText, parseExcelFile, parseManualText,
//   generateRandomOrder, validLines, groupByLocation
// }

(function () {
  const PP = (window.PP = window.PP || {});

  const SKU_HEADERS  = ['sku', 'codigo', 'código', 'ubicacion', 'ubicación', 'pk', 'localizacion', 'localización'];
  const QTY_HEADERS  = ['qty', 'cantidad', 'unidades', 'cant', 'q'];
  const REF_HEADERS  = ['ref', 'referencia', 'articulo', 'artículo', 'producto', 'item'];
  const DESC_HEADERS = ['desc', 'descripcion', 'descripción', 'nombre'];

  function normalizeHeader(h) {
    return String(h || '').trim().toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function findColumn(headers, candidates) {
    const norm = headers.map(normalizeHeader);
    for (const c of candidates) {
      const idx = norm.indexOf(c);
      if (idx >= 0) return idx;
    }
    return -1;
  }

  function detectSkuColumn(rows) {
    if (rows.length === 0) return -1;
    const nCols = rows[0].length;
    let bestCol = -1, bestScore = 0;
    for (let c = 0; c < nCols; c++) {
      let hits = 0;
      for (let r = 0; r < Math.min(rows.length, 20); r++) {
        const v = String(rows[r][c] || '');
        if (/[A-Z]*[-_.]?\d{1,3}[-_.\s/]\d{1,4}[-_.\s/]\d{1,3}/i.test(v)) hits++;
      }
      if (hits > bestScore) { bestScore = hits; bestCol = c; }
    }
    return bestScore >= 3 ? bestCol : -1;
  }

  function rowsToOrderLines(rows, hasHeader, layout) {
    if (rows.length === 0) return { lines: [], errors: [] };
    let headers = [];
    let dataRows = rows;
    if (hasHeader) {
      headers = rows[0].map(String);
      dataRows = rows.slice(1);
    }

    let colSku  = hasHeader ? findColumn(headers, SKU_HEADERS)  : -1;
    let colQty  = hasHeader ? findColumn(headers, QTY_HEADERS)  : -1;
    let colRef  = hasHeader ? findColumn(headers, REF_HEADERS)  : -1;
    let colDesc = hasHeader ? findColumn(headers, DESC_HEADERS) : -1;

    if (colSku < 0) {
      colSku = detectSkuColumn(dataRows);
      if (colSku < 0) colSku = 0;
    }

    const lines = [];
    const errors = [];
    dataRows.forEach((row, idx) => {
      const rawSku = row[colSku];
      if (rawSku === undefined || rawSku === null || String(rawSku).trim() === '') return;
      const skuStr = String(rawSku).trim();
      const parsed = layout.parseSku(skuStr);
      let qty = 1;
      if (colQty >= 0 && row[colQty] !== undefined) {
        const q = parseInt(row[colQty], 10);
        if (Number.isFinite(q) && q > 0) qty = q;
      }
      const ref  = colRef  >= 0 ? String(row[colRef]  || '').trim() : '';
      const desc = colDesc >= 0 ? String(row[colDesc] || '').trim() : '';

      if (!parsed) {
        errors.push({ row: idx + (hasHeader ? 2 : 1), sku: skuStr, error: 'Formato no reconocido' });
        lines.push({ sku: skuStr, slot: null, qty, ref, desc, error: 'Formato no reconocido' });
      } else if (parsed.error) {
        errors.push({ row: idx + (hasHeader ? 2 : 1), sku: skuStr, error: parsed.error });
        lines.push({ sku: skuStr, slot: null, qty, ref, desc, error: parsed.error });
      } else {
        lines.push({ sku: layout.formatSku(parsed), slot: parsed, qty, ref, desc });
      }
    });

    return { lines, errors };
  }

  function parseCsvText(text, layout) {
    if (!window.Papa) throw new Error('PapaParse no cargado.');
    const firstLine = text.split('\n')[0] || '';
    const looksLikeSku = /\d{1,3}[-_.\s/]\d{1,4}[-_.\s/]\d{1,3}/.test(firstLine);
    const hasHeader = !looksLikeSku;
    const result = window.Papa.parse(text, { skipEmptyLines: true, delimiter: '' });
    return rowsToOrderLines(result.data, hasHeader, layout);
  }

  async function parseExcelFile(file, layout) {
    if (!window.XLSX) throw new Error('SheetJS no cargado.');
    const buf = await file.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: 'array' });
    const sheetName = wb.SheetNames[0];
    const sheet = wb.Sheets[sheetName];
    const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (rows.length === 0) return { lines: [], errors: [] };
    const firstRow = rows[0].map(c => String(c || '').trim()).join(' ');
    const looksLikeSku = /\d{1,3}[-_.\s/]\d{1,4}[-_.\s/]\d{1,3}/.test(firstRow);
    const hasHeader = !looksLikeSku;
    return rowsToOrderLines(rows, hasHeader, layout);
  }

  function parseManualText(text, layout) {
    const lines = text.split(/\r?\n/);
    const out = [];
    const errors = [];
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('#') || trimmed.startsWith('//')) return;
      const parts = trimmed.split(/[,;\t]|\s{2,}/).map(p => p.trim()).filter(Boolean);
      const skuStr = parts[0];
      const parsed = layout.parseSku(skuStr);
      let qty = 1;
      if (parts[1]) {
        const q = parseInt(parts[1], 10);
        if (Number.isFinite(q) && q > 0) qty = q;
      }
      const ref = parts[2] || '';
      if (!parsed) {
        errors.push({ row: idx + 1, sku: skuStr, error: 'Formato no reconocido' });
        out.push({ sku: skuStr, slot: null, qty, ref, desc: '', error: 'Formato no reconocido' });
      } else if (parsed.error) {
        errors.push({ row: idx + 1, sku: skuStr, error: parsed.error });
        out.push({ sku: skuStr, slot: null, qty, ref, desc: '', error: parsed.error });
      } else {
        out.push({ sku: layout.formatSku(parsed), slot: parsed, qty, ref, desc: '' });
      }
    });
    return { lines: out, errors };
  }

  function generateRandomOrder(layout, n = 12) {
    const cfg = layout.config;
    const seen = new Set();
    const out = [];
    let attempts = 0;
    while (out.length < n && attempts < n * 10) {
      attempts++;
      const a = 1 + Math.floor(Math.random() * cfg.nAisles);
      const u = 1 + Math.floor(Math.random() * layout.perAisle);
      const h = 1 + Math.floor(Math.random() * cfg.nHeights);
      const slot = layout.makeSlot(a, u, h);
      const k = `${slot.rackX},${slot.rackY}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        sku: layout.formatSku(slot),
        slot,
        qty: 1,
        ref: '',
        desc: '',
      });
    }
    return out;
  }

  function validLines(lines) {
    return lines.filter(l => l.slot && !l.error);
  }

  function groupByLocation(lines) {
    const map = new Map();
    for (const line of lines) {
      if (!line.slot) continue;
      const k = `${line.slot.rackX},${line.slot.rackY}`;
      if (!map.has(k)) map.set(k, { slot: line.slot, items: [] });
      map.get(k).items.push(line);
    }
    return Array.from(map.values());
  }

  PP.orders = {
    parseCsvText, parseExcelFile, parseManualText,
    generateRandomOrder, validLines, groupByLocation,
  };
})();
