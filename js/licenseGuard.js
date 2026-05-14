// ATLAS Operations · licenseGuard.js
// Enforcement de la licencia: bloqueo al caducar + límites de plan +
// gate de módulos premium.
//
// Expone:
//   PP.licenseGuard = {
//     check(),            // re-evalúa estado y aplica enforcement
//     showExpiredOverlay(),
//     canUseModule(viewId), // gate por plan
//     canAddUser(),         // límite de usuarios del plan
//     limitsInfo()          // info para mostrar en Ajustes
//   }

(function () {
  const PP = (window.PP = window.PP || {});

  // Módulos que requieren plan Professional o superior
  const PRO_MODULES = new Set(['production', 'bom', 'slotting']);
  // Módulos que requieren Business o superior
  const BIZ_MODULES = new Set([]);  // futuro: 'api', 'audit-advanced'

  function check() {
    if (!PP.license) return;
    const lic = PP.license.current();
    // Si la licencia está caducada, mostrar overlay bloqueante.
    // Excepción: la vista de Licencia sigue accesible para poder renovar.
    if (lic.status === 'expired') {
      showExpiredOverlay(lic);
    } else {
      hideExpiredOverlay();
    }
  }

  function showExpiredOverlay(lic) {
    let host = document.getElementById('license-block');
    if (!host) {
      host = document.createElement('div');
      host.id = 'license-block';
      host.className = 'license-block';
      document.body.appendChild(host);
    }
    const planName = lic.plan ? lic.plan.name : 'Tu licencia';
    host.innerHTML = `
      <div class="license-block-card">
        <div class="license-block-icon">⚠</div>
        <h1>Licencia caducada</h1>
        <p>El periodo de ${escapeHtml(planName)} ha finalizado. Para seguir usando ATLAS Operations contrata uno de los planes disponibles o introduce tu clave de renovación.</p>
        <div class="license-block-actions">
          <button class="btn primary lg" id="license-block-go">Ver planes →</button>
          <button class="btn ghost" id="license-block-key">Tengo una clave</button>
        </div>
        <div class="license-block-foot">
          Tu información y datos se conservan intactos · solo necesitas un plan activo para acceder.
        </div>
      </div>
    `;
    host.style.display = 'flex';
    host.querySelector('#license-block-go').addEventListener('click', () => {
      hideExpiredOverlay();
      PP.app.go('license');
    });
    host.querySelector('#license-block-key').addEventListener('click', () => {
      hideExpiredOverlay();
      PP.app.go('license');
      setTimeout(() => {
        const inp = document.getElementById('lic-key-input');
        if (inp) inp.focus();
      }, 250);
    });
  }

  function hideExpiredOverlay() {
    const host = document.getElementById('license-block');
    if (host) host.style.display = 'none';
  }

  // Plan permite usar un módulo dado
  function canUseModule(viewId) {
    const lic = PP.license && PP.license.current();
    if (!lic || !lic.plan) return true;       // sin licencia → todo permitido (modo dev)
    const modules = lic.plan.modules || [];
    if (modules.includes('*')) return true;
    if (PRO_MODULES.has(viewId)) return modules.includes(viewId);
    if (BIZ_MODULES.has(viewId)) return modules.includes(viewId);
    return modules.includes(viewId) || modules.includes('*') || !PRO_MODULES.has(viewId);
  }

  // ¿Hay sitio para añadir un usuario más?
  function canAddUser() {
    const lic = PP.license && PP.license.current();
    if (!lic || !lic.plan) return { ok: true };
    const max = lic.plan.maxUsers || 999;
    const cur = PP.users.count();
    if (cur >= max) {
      return {
        ok: false,
        error: `Has alcanzado el límite de tu plan ${lic.plan.name} (${max} usuarios). Mejora a un plan superior para añadir más.`,
        max, current: cur,
      };
    }
    return { ok: true, max, current: cur };
  }

  function limitsInfo() {
    const lic = PP.license && PP.license.current();
    if (!lic || !lic.plan) return null;
    const usersCount = PP.users.count();
    const occupied = PP.stock ? PP.stock.all().filter(s => s.qty > 0).length : 0;
    return {
      plan: lic.plan,
      users: { current: usersCount, max: lic.plan.maxUsers },
      locations: { current: occupied, max: lic.plan.maxLocations },
      warehouses: { current: 1, max: lic.plan.maxWarehouses },
    };
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  PP.licenseGuard = { check, showExpiredOverlay, hideExpiredOverlay, canUseModule, canAddUser, limitsInfo };
})();
