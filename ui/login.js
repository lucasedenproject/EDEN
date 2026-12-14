(() => {
  'use strict';
  const f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
  const sw = document.getElementById('switch'), swText = document.getElementById('switch-text');
  const rec = document.getElementById('recover');
  const MSG = {
    bad_login: 'E-mail ou senha incorretos.',
    bad_request: 'Preencha e-mail e senha.',
    bad_email: 'Esse e-mail não parece válido.',
    weak_password: 'A senha precisa ter pelo menos 8 caracteres.',
    email_taken: 'Já existe uma conta com esse e-mail: use "Entrar".',
  };
  const LABEL = {login: 'Entrar', signup: 'Criar conta'};
  let mode = 'login';

  function clear() { err.classList.remove('show'); }
  function show(text) { err.textContent = text; err.classList.add('show'); }

  sw.addEventListener('click', () => {
    mode = mode === 'login' ? 'signup' : 'login';
    clear();
    go.textContent = LABEL[mode];
    swText.textContent = mode === 'login' ? 'Primeira vez aqui?' : 'Já tem conta?';
    sw.textContent = mode === 'login' ? 'Criar uma conta' : 'Entrar';
    f.password.setAttribute('autocomplete', mode === 'login' ? 'current-password' : 'new-password');
  });

  rec.addEventListener('click', async () => {
    if (!confirm('Isto volta a senha da conta admin deste computador para a senha padrão e entra nela. Continuar?')) return;
    clear(); rec.disabled = true;
    try {
      const r = await fetch('/api/auth/recover', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}' });
      if (r.ok) { location.href = '/'; return; }
      show('Não foi possível recuperar o acesso agora.');
    } catch {
      show('Não foi possível falar com o Vamp. Tente de novo.');
    } finally {
      rec.disabled = false;
    }
  });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    clear(); go.disabled = true; go.textContent = 'Aguarde…';
    try {
      const r = await fetch('/api/auth/' + (mode === 'login' ? 'login' : 'signup'), {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: f.email.value.trim(), password: f.password.value}),
      });
      if (r.ok) { location.href = '/'; return; }
      const d = await r.json().catch(() => ({}));
      show(MSG[d.error] || 'Não foi possível agora. Tente de novo.');
    } catch {
      show('Não foi possível falar com o Vamp. Tente de novo.');
    } finally {
      go.disabled = false; go.textContent = LABEL[mode];
    }
  });
})();
