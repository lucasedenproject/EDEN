(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  let me = null;

  function flash(el, text, ok) {
    el.textContent = text; el.className = 'msg ' + (ok ? 'ok' : 'bad');
    clearTimeout(el._t); el._t = setTimeout(() => { el.className = 'msg'; }, 4000);
  }

  function renderUsers(users) {
    const box = $('#users'); box.innerHTML = '';
    for (const u of users) {
      const row = document.createElement('div'); row.className = 'row';
      const canRemove = u.email !== me.email;
      row.innerHTML = `<div><div class="who">${u.email}</div><div class="role">${u.role === 'admin' ? 'Admin' : 'Usuário'}</div></div>
        <div style="display:flex;gap:.4rem">
          <button class="btn" data-pw="${u.email}">Trocar senha</button>
          <button class="btn danger" data-rm="${u.email}" ${canRemove ? '' : 'disabled'}>Remover</button>
        </div>`;
      box.appendChild(row);
    }
  }

  function renderShared(sg) {
    $('#shared-status').textContent = sg.enabled
      ? `Ativado, usando a conta de ${sg.username || 'alguém'}.`
      : 'Desligado: cada pessoa entra com a própria conta do GarlicSaves.';
    const btn = $('#shared-toggle');
    btn.disabled = false;
    btn.textContent = sg.enabled ? 'Desligar' : 'Ligar';
    btn.onclick = () => post('/api/auth/shared-garlic/enabled', {on: !sg.enabled}).then(refresh);
  }

  async function post(path, body) {
    const r = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body || {})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw d;
    return d;
  }

  async function refresh() {
    const r = await fetch('/api/auth/users');
    if (!r.ok) { location.href = '/'; return; }
    const d = await r.json();
    renderUsers(d.users); renderShared(d.sharedGarlic);
  }

  async function init() {
    const r = await fetch('/api/auth/me');
    me = await r.json();
    if (me.role !== 'admin') { location.href = '/'; return; }
    $('#who').textContent = `Logado como ${me.email} (admin).`;
    await refresh();

    $('#users').addEventListener('click', async (e) => {
      const rm = e.target.closest('[data-rm]'), pw = e.target.closest('[data-pw]');
      if (rm) {
        if (!confirm(`Remover a conta ${rm.dataset.rm}?`)) return;
        try { await post('/api/auth/users/remove', {email: rm.dataset.rm}); flash($('#users-msg'), 'Conta removida.', true); await refresh(); }
        catch (err) { flash($('#users-msg'), err.error === 'last_admin' ? 'Essa é a última conta admin; crie outra antes de remover.' : 'Não foi possível remover.', false); }
      } else if (pw) {
        const value = prompt(`Nova senha para ${pw.dataset.pw} (mín. 8 caracteres):`);
        if (!value) return;
        try { await post('/api/auth/users/password', {email: pw.dataset.pw, password: value}); flash($('#users-msg'), 'Senha trocada.', true); }
        catch { flash($('#users-msg'), 'Não foi possível trocar a senha (mín. 8 caracteres).', false); }
      }
    });

    $('#add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await post('/api/auth/users/add', {email: $('#new-email').value, password: $('#new-password').value, role: $('#new-role').value});
        $('#add-form').reset(); flash($('#users-msg'), 'Conta criada.', true); await refresh();
      } catch { flash($('#users-msg'), 'Não foi possível criar (confira o e-mail e a senha).', false); }
    });

    $('#share-mine').addEventListener('click', async () => {
      try { await post('/api/auth/shared-garlic/share-mine'); flash($('#shared-msg'), 'Pronto: sua conta do GarlicSaves agora vale para todos.', true); await refresh(); }
      catch (err) { flash($('#shared-msg'), err.error === 'not_signed_in' ? 'Entre primeiro na sua conta do GarlicSaves na etapa Sign in do Vamp.' : 'Não foi possível.', false); }
    });
  }
  init();
})();
