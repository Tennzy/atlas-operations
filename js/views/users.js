// PickingPro · views/users.js
// Admin de usuarios (solo rol Programador).

(function () {
  const PP = (window.PP = window.PP || {});
  const V = (PP.views = PP.views || {});

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  function init() {
    document.getElementById('btn-user-new').addEventListener('click', () => {
      // Comprobar límite del plan antes de abrir el editor
      if (PP.licenseGuard) {
        const limit = PP.licenseGuard.canAddUser();
        if (!limit.ok) {
          PP.app.toast('warn', 'Límite del plan alcanzado', limit.error);
          PP.app.go('license');
          return;
        }
      }
      openEditor(null);
    });
    const promote = document.getElementById('btn-user-promote');
    if (promote) promote.addEventListener('click', promoteSelfToAdmin);
  }

  // "Emergencia": si el usuario actual NO tiene rol Programador/Administrador
  // pero es el ÚNICO usuario en el sistema, le ofrecemos auto-promocionarse
  // para que pueda gestionar a partir de ahí (evita quedarse bloqueado).
  function promoteSelfToAdmin() {
    const me = PP.auth.currentUser();
    if (!me) return;
    if (PP.users.count() > 1) {
      PP.app.toast('warn', 'Hay más usuarios', 'No puedes auto-promocionarte cuando hay otros usuarios. Pide al Programador que te asigne el rol.');
      return;
    }
    if (!confirm('Eres el único usuario. ¿Promocionarte a Programador (acceso total)?')) return;
    PP.users.update(me.username, { role: 'programmer' });
    PP.app.toast('ok', 'Rol actualizado', 'Recarga la app para aplicar los cambios.');
    setTimeout(() => location.reload(), 600);
  }

  function render() {
    const users = PP.users.all();
    const target = document.getElementById('users-list');
    document.getElementById('users-stat-total').textContent = users.length;
    document.getElementById('users-stat-active').textContent = users.filter(u => u.active !== false).length;
    document.getElementById('users-stat-roles').textContent = new Set(users.map(u => u.role)).size;

    if (users.length === 0) {
      target.innerHTML = `<div class="empty-state"><div class="glyph">👥</div><p>Aún no hay usuarios.</p></div>`;
      return;
    }
    let html = `<div class="tbl-wrap"><table class="tbl"><thead><tr>
      <th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th>
      <th>Último login</th><th>Creado</th><th></th>
    </tr></thead><tbody>`;
    for (const u of users) {
      const role = PP.permissions.getRole(u.role);
      const last = u.lastLogin ? new Date(u.lastLogin).toLocaleString('es-ES') : '—';
      const created = u.createdAt ? new Date(u.createdAt).toLocaleDateString('es-ES') : '—';
      html += `<tr>
        <td class="sku">${escapeHtml(u.username)}</td>
        <td>${escapeHtml(u.fullName || '')}</td>
        <td><span class="badge" style="background:${role?.color || '#666'}22;color:${role?.color || '#999'};border:1px solid ${role?.color || '#666'}66;">${escapeHtml(role?.label || u.role)}</span></td>
        <td>${u.active !== false ? '<span class="badge completed">Activo</span>' : '<span class="badge error">Inactivo</span>'}</td>
        <td class="muted" style="font-size:.7rem;">${last}</td>
        <td class="muted" style="font-size:.7rem;">${created}</td>
        <td><div class="q-actions">
          <button class="btn ghost" data-act="edit" data-u="${escapeHtml(u.username)}" title="Editar">✎</button>
          <button class="btn ghost" data-act="pwd"  data-u="${escapeHtml(u.username)}" title="Cambiar contraseña">🔑</button>
          <button class="btn ghost" data-act="del"  data-u="${escapeHtml(u.username)}" title="Eliminar">✕</button>
        </div></td>
      </tr>`;
    }
    html += '</tbody></table></div>';
    target.innerHTML = html;

    target.querySelectorAll('[data-act="edit"]').forEach(b => b.addEventListener('click', () => openEditor(b.dataset.u)));
    target.querySelectorAll('[data-act="pwd"]').forEach(b  => b.addEventListener('click', () => openPwd(b.dataset.u)));
    target.querySelectorAll('[data-act="del"]').forEach(b  => b.addEventListener('click', () => {
      const u = b.dataset.u;
      const me = PP.auth.currentUser();
      if (me && me.username === u) return PP.app.toast('warn', 'No puedes borrarte', 'Pide a otro programador que lo haga.');
      if (confirm(`¿Eliminar usuario ${u}?`)) {
        PP.users.remove(u);
        render();
      }
    }));
  }

  function openEditor(username) {
    const existing = username ? PP.users.byUsername(username) : null;
    const rolesOptions = PP.permissions.rolesList()
      .map(r => `<option value="${r.id}" ${existing?.role === r.id ? 'selected' : ''}>${r.label}</option>`).join('');

    PP.app.openModal({
      title: existing ? `Editar usuario · ${existing.username}` : 'Nuevo usuario',
      body: `
        <div class="row">
          <div class="field"><label>Usuario (login)</label>
            <input type="text" id="m-u-user" value="${escapeHtml(existing?.username || '')}" ${existing ? 'disabled' : ''}>
          </div>
          <div class="field"><label>Nombre completo</label>
            <input type="text" id="m-u-name" value="${escapeHtml(existing?.fullName || '')}">
          </div>
        </div>
        <div class="row" style="margin-top:.6rem;">
          <div class="field"><label>Rol</label>
            <select id="m-u-role">${rolesOptions}</select>
          </div>
          <div class="field"><label>Estado</label>
            <select id="m-u-active">
              <option value="1" ${existing?.active !== false ? 'selected' : ''}>Activo</option>
              <option value="0" ${existing?.active === false ? 'selected' : ''}>Inactivo</option>
            </select>
          </div>
        </div>
        ${existing ? '' : `
          <div class="row" style="margin-top:.6rem;">
            <div class="field"><label>Contraseña inicial</label>
              <input type="password" id="m-u-pass" placeholder="mín. 4 caracteres">
            </div>
          </div>
        `}
      `,
      okLabel: existing ? 'Guardar cambios' : 'Crear usuario',
      onSave: async () => {
        const fullName = document.getElementById('m-u-name').value.trim();
        const role = document.getElementById('m-u-role').value;
        const active = document.getElementById('m-u-active').value === '1';
        if (existing) {
          PP.users.update(existing.username, { fullName, role, active });
          PP.app.toast('ok', 'Usuario actualizado', existing.username);
        } else {
          const username = document.getElementById('m-u-user').value.trim().toLowerCase();
          const pass = document.getElementById('m-u-pass').value;
          if (!username || !pass) { PP.app.toast('warn', 'Faltan datos', 'Usuario y contraseña requeridos.'); return false; }
          if (pass.length < 4) { PP.app.toast('warn', 'Contraseña corta', 'Mínimo 4 caracteres.'); return false; }
          if (PP.users.byUsername(username)) { PP.app.toast('warn', 'Usuario ya existe', ''); return false; }
          const hash = await PP.auth.hashPassword(username, pass);
          PP.users.add({ username, fullName, role, active, passwordHash: hash, mustChangePassword: true });
          PP.app.toast('ok', 'Usuario creado', username);
        }
        render();
        return true;
      },
    });
  }

  function openPwd(username) {
    PP.app.openModal({
      title: `Cambiar contraseña · ${username}`,
      body: `
        <div class="field"><label>Nueva contraseña</label><input type="password" id="m-p-new"></div>
        <div class="field" style="margin-top:.6rem;"><label>Repetir</label><input type="password" id="m-p-rep"></div>
        <div class="help">Como administrador no necesitas la contraseña actual.</div>
      `,
      okLabel: 'Actualizar',
      onSave: async () => {
        const p1 = document.getElementById('m-p-new').value;
        const p2 = document.getElementById('m-p-rep').value;
        if (!p1 || p1.length < 4) { PP.app.toast('warn', 'Contraseña corta', ''); return false; }
        if (p1 !== p2) { PP.app.toast('warn', 'No coinciden', ''); return false; }
        const hash = await PP.auth.hashPassword(username, p1);
        PP.users.update(username, { passwordHash: hash, mustChangePassword: true });
        PP.app.toast('ok', 'Contraseña actualizada', username);
        return true;
      },
    });
  }

  V.users = { init, render };
})();
