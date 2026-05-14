// PickingPro · export.js
// Export de listas de picking en CSV y PDF.
//
// Expone:  window.PP.exporters = { downloadCsv, downloadPdf, buildCsv }

(function () {
  const PP = (window.PP = window.PP || {});

  function csvEscape(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function buildCsv(dispatch, layout) {
    const rows = [];
    rows.push(['Operario', 'Parada', 'SKU', 'Pasillo', 'Bloque', 'Pos', 'Profundidad', 'Altura', 'Cantidad', 'Referencia', 'Descripcion'].join(','));
    dispatch.operators.forEach(op => {
      let stopNum = 0;
      op.route.forEach((wp, i) => {
        if (i === 0 || i === op.route.length - 1) return;
        stopNum++;
        const slot = wp.slot;
        const items = wp.items || [];
        if (items.length === 0) {
          rows.push([
            `OP${op.id}`, stopNum, layout.formatSku(slot),
            slot.aisle, slot.block, slot.pos, slot.depth, slot.height,
            1, '', ''
          ].map(csvEscape).join(','));
        } else {
          items.forEach(item => {
            rows.push([
              `OP${op.id}`, stopNum, item.sku || layout.formatSku(slot),
              slot.aisle, slot.block, slot.pos, slot.depth, slot.height,
              item.qty || 1, item.ref || '', item.desc || ''
            ].map(csvEscape).join(','));
          });
        }
      });
    });
    return rows.join('\n');
  }

  function downloadCsv(dispatch, layout, filename) {
    const csv = buildCsv(dispatch, layout);
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, filename || 'picking-list.csv');
  }

  function downloadPdf(dispatch, layout, opts) {
    opts = opts || {};
    if (!window.jspdf || !window.jspdf.jsPDF) {
      throw new Error('jsPDF no cargado.');
    }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const orderId = opts.orderId || `P-${Date.now().toString(36).toUpperCase()}`;
    const date = new Date().toLocaleString('es-ES');

    dispatch.operators.forEach((op, idx) => {
      if (idx > 0) doc.addPage();

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(20);
      doc.setTextColor(230, 60, 30);
      doc.text('ATLAS', 15, 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text('Operations · Lista de picking optimizada · RG Labs', 15, 23);

      doc.setFontSize(9);
      doc.setTextColor(60);
      doc.text(`Pedido: ${orderId}`, 195, 18, { align: 'right' });
      doc.text(`Fecha: ${date}`, 195, 22, { align: 'right' });
      doc.text(`Operario: OP${op.id} de ${dispatch.operators.length}`, 195, 26, { align: 'right' });

      doc.setDrawColor(230, 60, 30);
      doc.setLineWidth(0.4);
      doc.line(15, 30, 195, 30);

      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text('PARADAS', 15, 36);
      doc.text('DISTANCIA', 50, 36);
      doc.text('TIEMPO EST.', 90, 36);
      doc.text('ARTICULOS', 130, 36);
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(40);
      const stopCount = Math.max(0, op.route.length - 2);
      doc.text(String(stopCount), 15, 42);
      doc.text(`${op.distance} m`, 50, 42);
      doc.text(formatTime(op.timeSeconds), 90, 42);
      doc.text(String(op.items.length), 130, 42);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255);
      doc.setFillColor(40, 40, 40);
      doc.rect(15, 50, 180, 7, 'F');
      doc.text('#', 17, 55);
      doc.text('SKU', 25, 55);
      doc.text('PASILLO', 70, 55);
      doc.text('BLOQUE', 90, 55);
      doc.text('POS', 105, 55);
      doc.text('PROF', 118, 55);
      doc.text('ALT', 130, 55);
      doc.text('CANT', 145, 55);
      doc.text('REFERENCIA', 160, 55);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(40);
      let y = 62;
      let stopNum = 0;
      let alt = false;
      op.route.forEach((wp, i) => {
        if (i === 0 || i === op.route.length - 1) return;
        stopNum++;
        const slot = wp.slot;
        const items = wp.items.length > 0 ? wp.items : [{ sku: layout.formatSku(slot), qty: 1, ref: '', desc: '' }];
        items.forEach((item, k) => {
          if (y > 280) {
            doc.addPage();
            y = 20;
            alt = false;
          }
          if (alt) {
            doc.setFillColor(245, 245, 245);
            doc.rect(15, y - 5, 180, 6, 'F');
          }
          if (k === 0) {
            doc.setFont('helvetica', 'bold');
            doc.text(String(stopNum), 17, y);
            doc.setFont('helvetica', 'normal');
          }
          doc.text(String(item.sku || layout.formatSku(slot)).slice(0, 20), 25, y);
          if (k === 0) {
            doc.text(String(slot.aisle).padStart(2, '0'), 75, y, { align: 'right' });
            doc.text(String(slot.block), 95, y, { align: 'right' });
            doc.text(String(slot.pos).padStart(2, '0'), 110, y, { align: 'right' });
            doc.text(String(slot.depth), 122, y, { align: 'right' });
            doc.text(String(slot.height).padStart(2, '0'), 134, y, { align: 'right' });
          }
          doc.text(String(item.qty || 1), 150, y, { align: 'right' });
          doc.text(String(item.ref || '').slice(0, 16), 160, y);
          y += 6;
          alt = !alt;
        });
      });

      doc.setDrawColor(200);
      doc.setLineWidth(0.2);
      doc.line(15, 285, 195, 285);
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`ATLAS Operations · RG Labs · ${date}`, 15, 290);
      doc.text('Firma operario: ____________________', 195, 290, { align: 'right' });
    });

    doc.save(opts.filename || `picking-${orderId}.pdf`);
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (m === 0) return `${s}s`;
    return `${m}m ${s}s`;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  PP.exporters = { downloadCsv, downloadPdf, buildCsv };
})();
