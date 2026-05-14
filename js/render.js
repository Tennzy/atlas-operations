// PickingPro · render.js
// Renderizador del almacén en canvas. Dibuja el grid, estanterías, etiquetas
// de pasillos/bloques, rutas de operarios (con color por operario), paradas
// numeradas y posición animada de los operarios.
//
// Expone:  window.PP.render = { createRenderer, PALETTE }

(function () {
  const PP = (window.PP = window.PP || {});

  const OPERATOR_COLORS_DARK = [
    '#e63c1e', '#3b82f6', '#22c55e', '#a855f7',
    '#f59e0b', '#06b6d4', '#ec4899', '#84cc16',
  ];
  const OPERATOR_COLORS_LIGHT = [
    '#c2410c', '#1d4ed8', '#15803d', '#7e22ce',
    '#b45309', '#0e7490', '#be185d', '#4d7c0f',
  ];

  const PAD = { top: 24, bottom: 16, left: 60, right: 16 };

  function createRenderer(canvas, layout) {
    const ctx = canvas.getContext('2d');
    let cellX = 11;
    let cellY = 18;
    const dpr = window.devicePixelRatio || 1;

    function resize(width) {
      const targetW = width || (canvas.parentElement && canvas.parentElement.clientWidth) || 900;
      const innerW = Math.max(400, targetW - PAD.left - PAD.right - 16);
      cellX = Math.max(6, Math.floor(innerW / layout.cols));
      cellY = Math.floor(cellX * 1.55);
      const totalW = layout.cols * cellX + PAD.left + PAD.right;
      const totalH = layout.rows * cellY + PAD.top + PAD.bottom;
      canvas.style.width = totalW + 'px';
      canvas.style.height = totalH + 'px';
      canvas.width = totalW * dpr;
      canvas.height = totalH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function gx(x) { return x * cellX + PAD.left; }
    function gy(y) { return y * cellY + PAD.top; }

    function getThemeColors() {
      const styles = getComputedStyle(document.documentElement);
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      return {
        bg:        styles.getPropertyValue('--bg').trim()        || (isLight ? '#f5f1e8' : '#0a0a0a'),
        bg2:       styles.getPropertyValue('--bg2').trim()       || (isLight ? '#ebe5d5' : '#111'),
        rack:      styles.getPropertyValue('--rack').trim()      || (isLight ? '#c8b896' : '#2a2520'),
        rackStroke:styles.getPropertyValue('--rack-stroke').trim()|| (isLight ? '#a89878' : '#3a3530'),
        aisle:     styles.getPropertyValue('--aisle').trim()     || (isLight ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.02)'),
        accent:    styles.getPropertyValue('--accent').trim()    || (isLight ? '#c2410c' : '#e63c1e'),
        text:      styles.getPropertyValue('--text').trim()      || (isLight ? '#1f1a14' : '#f0ece6'),
        textMuted: styles.getPropertyValue('--text-muted').trim()|| (isLight ? '#6b6555' : '#7a7570'),
        start:     styles.getPropertyValue('--start').trim()     || (isLight ? '#c2410c' : '#ff6b47'),
        pending:   styles.getPropertyValue('--pending').trim()   || (isLight ? '#f97316' : '#ffd089'),
        picked:    styles.getPropertyValue('--picked').trim()    || (isLight ? '#15803d' : '#4ade80'),
        isLight,
      };
    }

    function drawBackground(theme) {
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.fillStyle = theme.aisle;
      for (let y = 0; y < layout.rows; y++) {
        for (let x = 0; x < layout.cols; x++) {
          if (layout.grid[y][x] === 0) ctx.fillRect(gx(x), gy(y), cellX, cellY);
        }
      }
    }

    function drawRacks(theme) {
      const cfg = layout.config;
      ctx.fillStyle = theme.rack;
      ctx.strokeStyle = theme.rackStroke;
      ctx.lineWidth = 1;
      for (let aisle = 1; aisle <= cfg.nAisles; aisle++) {
        const ry = layout.rackY(aisle);
        for (let b = 0; b < cfg.nBlocks; b++) {
          const xLeft = b * (cfg.wPerBlock + 1);
          ctx.fillRect(gx(xLeft) + 1, gy(ry) + 1, cfg.wPerBlock * cellX - 2, cellY - 2);
          ctx.strokeRect(gx(xLeft) + 1.5, gy(ry) + 1.5, cfg.wPerBlock * cellX - 3, cellY - 3);
          ctx.strokeStyle = theme.isLight ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.35)';
          for (let p = 1; p < cfg.wPerBlock; p++) {
            const lx = gx(xLeft + p);
            ctx.beginPath();
            ctx.moveTo(lx, gy(ry) + 3);
            ctx.lineTo(lx, gy(ry) + cellY - 3);
            ctx.stroke();
          }
          ctx.strokeStyle = theme.rackStroke;
        }
      }
    }

    function drawLabels(theme) {
      const cfg = layout.config;
      ctx.fillStyle = theme.textMuted;
      ctx.font = `${Math.max(8, Math.floor(cellY * 0.42))}px "Share Tech Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      for (let a = 1; a <= cfg.nAisles; a++) {
        const ry = layout.rackY(a);
        ctx.fillText(String(a).padStart(2, '0'), PAD.left - 6, gy(ry) + cellY / 2);
      }
      ctx.textAlign = 'center';
      for (let b = 0; b < cfg.nBlocks; b++) {
        const xLeft = b * (cfg.wPerBlock + 1);
        const cx = gx(xLeft) + cfg.wPerBlock * cellX / 2;
        ctx.fillText(`B${b + 1}`, cx, PAD.top - 10);
      }
      ctx.textAlign = 'left';
      ctx.font = `${Math.max(8, Math.floor(cellY * 0.38))}px "Share Tech Mono", monospace`;
      const totalText = `${cfg.nAisles} pasillos · ${cfg.nBlocks} bloques · ${cfg.wPerBlock} palets/bloque · ${cfg.depth} prof × ${cfg.nHeights} alturas → ${layout.totalLocations.toLocaleString('es-ES')} ubic`;
      ctx.fillText(totalText, PAD.left, layout.rows * cellY + PAD.top + 10);
    }

    function drawStart(theme) {
      const sx = gx(layout.start.x) + cellX / 2;
      const sy = gy(layout.start.y) + cellY / 2;
      ctx.fillStyle = theme.start;
      ctx.shadowColor = theme.start;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(5, cellX * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = theme.bg;
      ctx.font = `bold ${Math.max(8, Math.floor(cellY * 0.45))}px "Share Tech Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', sx, sy);
    }

    function drawRoutes(operators, theme) {
      const palette = theme.isLight ? OPERATOR_COLORS_LIGHT : OPERATOR_COLORS_DARK;
      operators.forEach((op, i) => {
        if (!op.path || op.path.length < 2) return;
        const color = palette[i % palette.length];
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, cellX * 0.25);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([cellX * 0.55, cellX * 0.4]);
        ctx.beginPath();
        for (let k = 0; k < op.path.length; k++) {
          const p = op.path[k];
          const cx = gx(p.x) + cellX / 2;
          const cy = gy(p.y) + cellY / 2;
          if (k === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      });
    }

    function drawStops(operators, theme) {
      const palette = theme.isLight ? OPERATOR_COLORS_LIGHT : OPERATOR_COLORS_DARK;
      operators.forEach((op, opIdx) => {
        const color = palette[opIdx % palette.length];
        let stopNum = 0;
        op.route.forEach((wp, i) => {
          if (i === 0 || i === op.route.length - 1) return;
          stopNum++;
          const slot = wp.slot;
          if (!slot) return;
          const px = gx(slot.rackX) + cellX / 2;
          const py = gy(slot.rackY) + cellY / 2;
          const isPicked = op.pickedSet && op.pickedSet.has(`${slot.rackX},${slot.rackY}`);
          const fill = isPicked ? theme.picked : color;
          ctx.fillStyle = fill;
          ctx.shadowColor = fill;
          ctx.shadowBlur = isPicked ? 6 : 10;
          drawStar(ctx, px, py, 5, Math.max(5, cellX * 0.55), Math.max(2, cellX * 0.24));
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.font = `bold ${Math.max(7, Math.floor(cellY * 0.4))}px "Share Tech Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(stopNum), px, py + 0.5);
        });
      });
    }

    function drawOperatorPositions(operators, theme) {
      const palette = theme.isLight ? OPERATOR_COLORS_LIGHT : OPERATOR_COLORS_DARK;
      operators.forEach((op, i) => {
        if (!op.path || op.path.length <= 1) return; // operario sin paradas asignadas
        const idx = op.animIdx !== undefined ? op.animIdx : 0;
        const p = op.path[Math.min(idx, op.path.length - 1)];
        const color = palette[i % palette.length];
        const ox = gx(p.x) + cellX / 2;
        const oy = gy(p.y) + cellY / 2;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(5, cellX * 0.45), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ox, oy, Math.max(2, cellX * 0.18), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.font = `bold ${Math.max(7, Math.floor(cellY * 0.35))}px "Share Tech Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`OP${op.id}`, ox, oy - cellX * 0.85);
      });
    }

    function drawStar(c, cx, cy, points, outerR, innerR) {
      c.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const a = (Math.PI / points) * i - Math.PI / 2;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
      c.fill();
    }

    function draw(state) {
      const theme = getThemeColors();
      drawBackground(theme);
      drawRacks(theme);
      drawLabels(theme);
      if (state && state.operators && state.operators.length > 0) {
        drawRoutes(state.operators, theme);
        drawStops(state.operators, theme);
        drawOperatorPositions(state.operators, theme);
      }
      drawStart(theme);
    }

    resize();
    return { draw, resize };
  }

  PP.render = {
    createRenderer,
    PALETTE: { dark: OPERATOR_COLORS_DARK, light: OPERATOR_COLORS_LIGHT },
  };
})();
