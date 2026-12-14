(() => {
  'use strict';
  const f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
  const MSG = {bad_login: 'E-mail ou senha incorretos.', bad_request: 'Preencha e-mail e senha.'};
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.classList.remove('show'); go.disabled = true; go.textContent = 'Entrando…';
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: f.email.value.trim(), password: f.password.value}),
      });
      if (r.ok) { location.href = '/'; return; }
      const d = await r.json().catch(() => ({}));
      err.textContent = MSG[d.error] || 'Não foi possível entrar. Tente de novo.';
      err.classList.add('show');
    } catch {
      err.textContent = 'Não foi possível falar com o Vamp. Tente de novo.';
      err.classList.add('show');
    } finally {
      go.disabled = false; go.textContent = 'Entrar';
    }
  });
})();
