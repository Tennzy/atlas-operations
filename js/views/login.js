// PickingPro · views/login.js
// Pantalla de login + first-run wizard si no hay usuarios.

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function $(s) { return document.querySelector(s); }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function show() {
    document.getElementById('login').classList.remove('hidden');
    document.getElementById('shell').classList.add('hidden');
    render();
  }
  function hide() {
    document.getElementById('login').classList.add('hidden');
    document.getElementById('shell').classList.remove('hidden');
  }

  function render() {
    const target = document.getElementById('login-body');
    if (!target) { console.error('login-body element not found'); return; }
    // Limpiar cualquier listener residual eliminando children explícitamente
    target.replaceChildren();
    if (PP.auth.hasUsers()) renderLogin(target);
    else renderFirstRun(target);
  }

  function renderLogin(target) {
    target.innerHTML = `
      <div class="login-title">Inicio de sesión</div>
      <div class="login-sub">Introduce tus credenciales para continuar</div>
      <div class="field" style="margin-top:1.2rem;">
        <label>Usuario</label>
        <input type="text" id="lg-user" autocomplete="username" autofocus>
      </div>
      <div class="field" style="margin-top:.8rem;">
        <label>Contraseña</label>
        <input type="password" id="lg-pass" autocomplete="current-password">
      </div>
      <div id="lg-error" class="login-error"></div>
      <button class="btn primary full" id="lg-submit" style="margin-top:1.2rem;">Entrar →</button>
      <div class="login-hint">¿Primer arranque? Configura un administrador (Programador) y crea el resto desde el módulo <b>Usuarios</b>.</div>
    `;
    const submit = async () => {
      const user = $('#lg-user').value.trim();
      const pass = $('#lg-pass').value;
      const err = $('#lg-error');
      err.textContent = '';
      if (!user || !pass) { err.textContent = 'Usuario y contraseña requeridos.'; return; }
      const r = await PP.auth.login(user, pass);
      if (!r.ok) { err.textContent = r.error || 'Error de autenticación'; return; }
      hide();
      PP.app.afterLogin();
    };
    $('#lg-submit').addEventListener('click', submit);
    [$('#lg-user'), $('#lg-pass')].forEach(el => {
      el.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    });
  }

  function renderFirstRun(target) {
    target.innerHTML = `
      <div class="login-title">Bienvenido a ATLAS Operations</div>
      <div class="login-sub">Crea tu cuenta y empieza la <b>prueba gratuita de 7 días</b> con todas las funciones desbloqueadas. Después podrás continuar con uno de nuestros planes.</div>
      <div class="row" style="margin-top:1.2rem;">
        <div class="field"><label>Empresa <small style="color:var(--text-3);font-weight:400;">(opcional)</small></label>
          <input type="text" id="fr-company" placeholder="Mi Empresa SL" autofocus>
        </div>
        <div class="field"><label>Email <small style="color:var(--text-3);font-weight:400;">(opcional)</small></label>
          <input type="email" id="fr-email" placeholder="contacto@empresa.es">
        </div>
      </div>
      <div class="row" style="margin-top:.7rem;">
        <div class="field"><label>Usuario (login)</label>
          <input type="text" id="fr-user" value="admin">
        </div>
        <div class="field"><label>Nombre completo</label>
          <input type="text" id="fr-fullname" value="Administrador">
        </div>
      </div>
      <div class="row" style="margin-top:.7rem;">
        <div class="field"><label>Contraseña</label>
          <input type="password" id="fr-pass" autocomplete="new-password">
        </div>
        <div class="field"><label>Repetir contraseña</label>
          <input type="password" id="fr-pass2" autocomplete="new-password">
        </div>
      </div>
      <div id="fr-error" class="login-error"></div>
      <button class="btn primary full" id="fr-submit" style="margin-top:1.2rem;">Empezar prueba de 7 días →</button>
      <div class="login-hint">La cuenta tendrá rol <b>Programador</b> con acceso total. La prueba gratuita activa todas las funciones durante 7 días. Después podrás contratar uno de los planes desde el módulo Licencia.</div>
    `;
    const submit = async () => {
      const username = $('#fr-user').value.trim();
      const fullName = $('#fr-fullname').value.trim();
      const email = $('#fr-email').value.trim();
      const companyName = $('#fr-company').value.trim();
      const p1 = $('#fr-pass').value;
      const p2 = $('#fr-pass2').value;
      const err = $('#fr-error');
      err.textContent = '';
      if (!username || !p1) { err.textContent = 'Usuario y contraseña requeridos.'; return; }
      if (p1.length < 4)    { err.textContent = 'La contraseña debe tener al menos 4 caracteres.'; return; }
      if (p1 !== p2)        { err.textContent = 'Las contraseñas no coinciden.'; return; }
      const r = await PP.auth.firstRunCreateAdmin({ username, password: p1, fullName, email, companyName });
      if (!r.ok) { err.textContent = r.error || 'Error al crear el usuario'; return; }
      hide();
      PP.app.afterLogin();
    };
    $('#fr-submit').addEventListener('click', submit);
    ['#fr-user', '#fr-fullname', '#fr-pass', '#fr-pass2'].forEach(s => {
      $(s).addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
    });
  }

  V.login = { show, hide, render };
})();
