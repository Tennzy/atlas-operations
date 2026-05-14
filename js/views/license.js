// ATLAS Operations · views/license.js
// Vista de licencia: estado actual + planes + activación.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    const tgt = document.getElementById('view-license');
    if (!tgt) return;
    // Render se hace en render() · aquí solo bind global
  }

  function render() {
    const lic = PP.license.current();
    const root = document.getElementById('view-license');
    if (!root) return;

    root.innerHTML = `
      <div class="view-header">
        <div>
          <h1>Licencia</h1>
          <p class="view-sub">Estado de tu suscripción y planes disponibles</p>
        </div>
      </div>

      <!-- ===== Estado actual ===== -->
      ${renderStateCard(lic)}

      <!-- ===== Pricing ===== -->
      <div class="panel" style="margin-top:1.5rem;">
        <div class="panel-head">
          <div>
            <div class="panel-title">Planes disponibles</div>
            <div class="panel-sub">Cancela o cambia de plan cuando quieras</div>
          </div>
          <div style="display:flex;gap:.4rem;align-items:center;font-size:var(--fs-xs);color:var(--text-3);">
            <span class="s-dot ok"></span> Soporte en español · facturación en €
          </div>
        </div>
        <div id="lic-plans-grid"></div>
      </div>

      <!-- ===== Activar clave ===== -->
      <div class="panel" style="margin-top:1rem;">
        <div class="panel-head">
          <div>
            <div class="panel-title">Activar clave de licencia</div>
            <div class="panel-sub">Si ya tienes una clave de Starter, Professional, Business o Enterprise, introdúcela aquí.</div>
          </div>
        </div>
        <div class="row">
          <div class="field" style="flex:3;">
            <label>Clave</label>
            <input type="text" id="lic-key-input" placeholder="ATLAS-PRO-365-XXXXXX-XXXX" style="font-family:var(--font-mono); letter-spacing:.04em; text-transform: uppercase;">
          </div>
          <div class="field" style="flex:0 0 auto; min-width: 180px;">
            <label>&nbsp;</label>
            <button class="btn primary" id="lic-key-submit">Activar</button>
          </div>
        </div>
        <div id="lic-key-status" style="margin-top:.6rem;"></div>
        <div class="help">
          Las claves son <b>offline</b>: validamos formato + checksum en el dispositivo,
          sin conexión a servidor. Si has perdido tu clave, contacta con tu vendedor.
        </div>
      </div>
    `;

    renderPlansGrid();
    bindActivateKey();
  }

  function renderStateCard(lic) {
    if (lic.status === 'none') {
      return `
        <div class="panel" style="background: linear-gradient(135deg, var(--accent-tint) 0%, transparent 60%); border-color: var(--accent-line);">
          <div style="display:flex;align-items:center;gap:.9rem;">
            <div style="width:48px;height:48px;border-radius:50%;background:var(--accent);display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.4rem;">▶</div>
            <div style="flex:1;">
              <div style="font-size:1.05rem;font-weight:600;">No hay licencia activa</div>
              <div class="muted" style="font-size:var(--fs-xs);margin-top:2px;">Inicia la prueba gratuita de 7 días con todas las funciones.</div>
            </div>
            <button class="btn primary" id="lic-start-demo">Iniciar prueba 7 días</button>
          </div>
        </div>
      `;
    }

    const plan = lic.plan;
    const exp = lic.expiresAt ? new Date(lic.expiresAt) : null;
    const start = lic.startedAt ? new Date(lic.startedAt) : null;
    const statusInfo = {
      active:   { txt: 'Activa',           color: 'var(--ok)',     dot: 'ok',     bgTint: 'var(--ok-tint)' },
      warning:  { txt: 'Por caducar',      color: 'var(--warn)',   dot: 'warn',   bgTint: 'var(--warn-tint)' },
      expiring: { txt: 'Caduca hoy',       color: 'var(--err)',    dot: 'err',    bgTint: 'var(--err-tint)' },
      expired:  { txt: 'Caducada',         color: 'var(--err)',    dot: 'err',    bgTint: 'var(--err-tint)' },
    }[lic.status] || { txt: 'Activa', color: 'var(--ok)', dot: 'ok', bgTint: 'var(--ok-tint)' };

    // Barra de progreso
    let pct = 100;
    if (start && exp) {
      const total = exp.getTime() - start.getTime();
      const elapsed = Date.now() - start.getTime();
      pct = Math.max(0, Math.min(100, 100 - (elapsed / total) * 100));
    }
    const daysTxt = lic.daysLeft == null ? 'Sin caducidad' :
                    lic.daysLeft === 0 ? 'Caduca hoy' :
                    lic.daysLeft === 1 ? '1 día restante' :
                    `${lic.daysLeft} días restantes`;

    return `
      <div class="panel" style="background: linear-gradient(135deg, ${statusInfo.bgTint} 0%, transparent 60%); border-color: ${statusInfo.color}33;">
        <div style="display:flex;align-items:center;gap:1rem;">
          <div style="width:52px;height:52px;border-radius:var(--r);background:${plan.color};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:1.1rem;">
            ${plan.name.slice(0,2).toUpperCase()}
          </div>
          <div style="flex:1;">
            <div style="display:flex;align-items:baseline;gap:.6rem;flex-wrap:wrap;">
              <div style="font-size:1.25rem;font-weight:650;letter-spacing:-.02em;">Plan ${escapeHtml(plan.name)}</div>
              <span class="status-pill ${statusInfo.dot}" style="background:${statusInfo.bgTint};color:${statusInfo.color};">
                <span class="dot"></span> ${statusInfo.txt}
              </span>
            </div>
            <div class="muted" style="font-size:var(--fs-xs);margin-top:3px;">
              ${escapeHtml(plan.tag)} · ${escapeHtml(daysTxt)}
              ${exp ? ` · vence ${exp.toLocaleDateString('es-ES')}` : ''}
            </div>
          </div>
          ${lic.status === 'expired' || lic.status === 'warning' || lic.status === 'expiring' ?
            '<a href="#license" class="btn primary" onclick="document.querySelector(\'.plan.featured .plan-cta .btn\')?.click();return false;">Renovar →</a>' : ''}
        </div>
        ${exp ? `
          <div class="trial-bar" style="margin-top:1rem;height:6px;">
            <span style="width:${pct}%; background:${statusInfo.color};"></span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-top:.45rem;font-size:var(--fs-xs);color:var(--text-3);">
            <span>${start ? start.toLocaleDateString('es-ES') : ''}</span>
            <span>${exp.toLocaleDateString('es-ES')}</span>
          </div>
        ` : ''}
        ${lic.email || lic.companyName ? `
          <div style="margin-top:1rem;padding-top:1rem;border-top:1px solid var(--line);display:flex;gap:1.5rem;font-size:var(--fs-xs);color:var(--text-3);flex-wrap:wrap;">
            ${lic.companyName ? `<div><b style="color:var(--text);">${escapeHtml(lic.companyName)}</b></div>` : ''}
            ${lic.email ? `<div>${escapeHtml(lic.email)}</div>` : ''}
            ${lic.key ? `<div style="font-family:var(--font-mono);">Clave: ${escapeHtml(lic.key)}</div>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderPlansGrid() {
    const grid = document.getElementById('lic-plans-grid');
    if (!grid) return;
    const current = PP.license.current();
    const plans = PP.license.listPlans(false);

    grid.classList.add('pricing-grid');
    grid.innerHTML = plans.map(p => {
      const isCurrent = current.planId === p.id;
      const priceHtml = p.price == null
        ? `<div class="plan-price"><span class="amount" style="font-size:2rem;">A medida</span></div>
           <div class="plan-billing">Contacto comercial</div>`
        : `<div class="plan-price"><span class="amount">${p.price}<span style="font-size:.85rem;font-weight:500;color:var(--text-3);"> ${p.currency}</span></span><span class="per">/${p.period}</span></div>
           <div class="plan-billing">${p.yearlyPrice ? `O ${p.yearlyPrice} ${p.currency}/año · 2 meses gratis` : ''}</div>`;
      const featsHtml = p.features.map(f => `
        <li>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="${f.included ? 'var(--ok)' : 'var(--text-4)'}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            ${f.included ? '<polyline points="20 6 9 17 4 12"/>' : '<line x1="6" y1="6" x2="18" y2="18"/><line x1="6" y1="18" x2="18" y2="6"/>'}
          </svg>
          <span style="${f.included ? '' : 'color:var(--text-4);text-decoration:line-through;'}">${escapeHtml(f.text)}</span>
        </li>
      `).join('');
      const ctaLabel = isCurrent ? 'Plan actual' : (p.id === 'enterprise' ? 'Contactar' : p.ctaLabel);
      const ctaClass = isCurrent ? 'btn full' : 'btn primary full';
      const disabled = isCurrent ? 'disabled' : '';
      return `
        <div class="plan ${p.featured ? 'featured' : ''}" style="${isCurrent ? 'border-color:var(--ok);' : ''}">
          ${p.featured ? '<div class="plan-badge">El más elegido</div>' : ''}
          ${isCurrent ? '<div class="plan-badge" style="background:var(--ok);">Plan actual</div>' : ''}
          <div>
            <div class="plan-name">${escapeHtml(p.name)}</div>
            <div class="plan-tag">${escapeHtml(p.tag)}</div>
          </div>
          ${priceHtml}
          <ul class="plan-feats">${featsHtml}</ul>
          <div class="plan-cta">
            <button class="${ctaClass}" data-plan="${p.id}" ${disabled}>${escapeHtml(ctaLabel)}</button>
          </div>
        </div>
      `;
    }).join('');

    // Bind CTAs
    grid.querySelectorAll('[data-plan]').forEach(b => {
      b.addEventListener('click', () => onPlanCTA(b.dataset.plan));
    });
    // Bind start demo if present
    const sd = document.getElementById('lic-start-demo');
    if (sd) sd.addEventListener('click', () => {
      PP.license.startDemo();
      PP.app.toast('ok', 'Demo activada', 'Tienes 7 días con todas las funciones desbloqueadas.');
      render();
      PP.app.refreshAll && PP.app.refreshAll();
    });
  }

  function onPlanCTA(planId) {
    if (planId === 'enterprise') {
      PP.app.openModal({
        title: 'Contactar con ventas · Enterprise',
        body: `
          <p style="font-size:var(--fs-sm);color:var(--text-2);line-height:1.55;">
            El plan Enterprise se adapta a las necesidades específicas de tu organización:
            despliegue on-premise dedicado, integraciones a medida, account manager
            y SLA garantizado.
          </p>
          <div class="row" style="margin-top:1rem;">
            <div class="field"><label>Email</label><input type="email" id="m-ent-email" placeholder="contacto@tuempresa.es"></div>
            <div class="field"><label>Teléfono</label><input type="text" id="m-ent-phone" placeholder="+34 ..."></div>
          </div>
          <div class="field" style="margin-top:.6rem;"><label>Empresa</label><input type="text" id="m-ent-company"></div>
          <div class="field" style="margin-top:.6rem;"><label>Mensaje</label><textarea id="m-ent-msg" placeholder="Cuéntanos qué necesitas (nº almacenes, integraciones, usuarios…)"></textarea></div>
          <div class="help">Te contactaremos en menos de 24h hábiles.</div>
        `,
        okLabel: 'Enviar solicitud',
        onSave: () => {
          PP.app.toast('ok', 'Solicitud enviada', 'Nuestro equipo te contactará en breve.');
          return true;
        }
      });
      return;
    }
    // Plan de pago → mostrar instrucciones de compra + activación
    const plan = PP.license.PLANS[planId];
    PP.app.openModal({
      title: `Activar ${plan.name}`,
      body: `
        <div style="display:flex;align-items:center;gap:.9rem;padding:.9rem;background:var(--surface-2);border-radius:var(--r-sm);border:1px solid var(--line);">
          <div style="width:42px;height:42px;border-radius:var(--r-sm);background:${plan.color};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;">${plan.name.slice(0,2).toUpperCase()}</div>
          <div>
            <div style="font-weight:600;">${plan.name}</div>
            <div class="muted" style="font-size:var(--fs-xs);">${plan.price} ${plan.currency}/${plan.period}${plan.yearlyPrice ? ` · o ${plan.yearlyPrice} €/año` : ''}</div>
          </div>
        </div>
        <p style="font-size:var(--fs-sm);color:var(--text-2);line-height:1.6;margin-top:1rem;">
          <b>Pasos para activar:</b>
        </p>
        <ol style="font-size:var(--fs-sm);color:var(--text-2);line-height:1.7;margin-left:1.2rem;">
          <li>Compra el plan ${plan.name} en <code>atlas-ops.es/comprar</code> (o contacta con tu distribuidor)</li>
          <li>Recibirás una clave por email con formato <code>ATLAS-${plan.id.slice(0,3).toUpperCase()}-365-XXXXXX-XXXX</code></li>
          <li>Vuelve aquí, introduce la clave abajo y pulsa Activar</li>
        </ol>
        <div class="field" style="margin-top:1rem;">
          <label>Pegar clave aquí (opcional · también puedes hacerlo desde la vista principal)</label>
          <input type="text" id="m-plan-key" placeholder="ATLAS-PRO-365-XXXXXX-XXXX" style="font-family:var(--font-mono);">
        </div>
      `,
      okLabel: 'Activar ahora',
      onSave: () => {
        const k = document.getElementById('m-plan-key').value.trim();
        if (!k) {
          PP.app.toast('warn', 'Clave vacía', 'Pega la clave que has recibido para activarla.');
          return false;
        }
        const r = PP.license.activateKey(k);
        if (!r.ok) { PP.app.toast('err', 'Clave inválida', r.error); return false; }
        PP.app.toast('ok', `${plan.name} activado`, `Caduca el ${new Date(r.license.expiresAt).toLocaleDateString('es-ES')}`);
        render();
        PP.app.refreshAll && PP.app.refreshAll();
        return true;
      }
    });
  }

  function bindActivateKey() {
    const btn = document.getElementById('lic-key-submit');
    const inp = document.getElementById('lic-key-input');
    const status = document.getElementById('lic-key-status');
    if (!btn || !inp) return;
    const submit = () => {
      const k = inp.value.trim();
      if (!k) { status.innerHTML = '<div class="notice warn"><b>Vacío</b><div class="body">Introduce una clave.</div></div>'; return; }
      const r = PP.license.activateKey(k);
      if (!r.ok) {
        status.innerHTML = `<div class="notice error"><b>Error al activar</b><div class="body">${escapeHtml(r.error)}</div></div>`;
        return;
      }
      status.innerHTML = `<div class="notice ok"><b>${r.license.plan.name} activado</b><div class="body">Caduca el ${new Date(r.license.expiresAt).toLocaleDateString('es-ES')}.</div></div>`;
      PP.app.toast('ok', `Licencia ${r.license.plan.name} activada`, '');
      setTimeout(() => { render(); PP.app.refreshAll && PP.app.refreshAll(); }, 800);
    };
    btn.addEventListener('click', submit);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  }

  V.license = { init, render };
})();
