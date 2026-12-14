(() => {
  'use strict';
  // ENTRAR NO APP COM A CONTA DO SITE.
  //
  // Sem Google: o app entra com o @ do site e a SENHA DO APP, criada na conta do site
  // (Minha conta -> Seguranca). A conta e a mesma: perfil, cla, compras e permissoes vem de la.
  const $ = (id) => document.getElementById(id);
  const SITE = 'https://vampshop.base44.app';
  const DEFAULTS = {
    brand: 'VAMP', suffix: '', logo: '', background: '',
    title: 'Bem-vindo de volta', button: 'Entrar',
    footer: 'Ainda nao tem conta?', register: 'Criar conta',
    benefits: 'Pagamento seguro \u00b7 Acesso imediato \u00b7 Suporte no Discord',
  };
  const SUBTITLE = 'Entre com o seu usu\u00e1rio do site e a senha do app.';
  const HINT = 'A senha do app \u00e9 criada no site, em Minha conta \u2192 Seguran\u00e7a. O mesmo @ e a mesma senha abrem o site e o editor.';
  const MSG = {
    bad_login: 'Usu\u00e1rio ou senha incorretos.',
    no_password: 'Voc\u00ea ainda n\u00e3o criou a senha do app. Crie no site, em Minha conta \u2192 Seguran\u00e7a.',
    locked: 'Muitas tentativas erradas. Espere 10 minutos e tente de novo.',
    bad_request: 'Preencha o usu\u00e1rio e a senha.',
    site_down: 'N\u00e3o conseguimos falar com o site agora. Tente de novo.',
  };

  const f = $('f'), err = $('err'), go = $('go');
  let screen = Object.assign({}, DEFAULTS);

  function paint() {
    $('brand').firstChild.nodeValue = screen.brand || 'VAMP';
    $('suffix').textContent = screen.suffix || '';
    $('title').textContent = screen.title;
    $('subtitle').textContent = SUBTITLE;
    $('go').textContent = screen.button;
    $('forgot').textContent = 'Criar senha do app';
    $('hint').textContent = HINT;
    $('footText').textContent = screen.footer;
    $('register').textContent = screen.register;
    const list = String(screen.benefits || '').split('\u00b7').map((t) => t.trim()).filter(Boolean);
    $('mobileBenefits').textContent = list.join(' \u00b7 ');
    const ul = $('benefits');
    ul.textContent = '';
    list.forEach((b) => {
      const li = document.createElement('li');
      li.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex:none;opacity:.55"><polyline points="20 6 9 17 4 12"/></svg>';
      li.appendChild(document.createTextNode(b));
      ul.appendChild(li);
    });
    const logo = $('logo');
    if (screen.logo) { logo.src = screen.logo; logo.hidden = false; }
    const bg = $('bg');
    if (screen.background) { bg.src = screen.background; bg.hidden = false; $('veil').hidden = false; }
  }

  function clear() { err.classList.remove('show', 'info'); err.textContent = ''; }
  function show(text, info) { err.textContent = text; err.classList.add('show'); if (info) err.classList.add('info'); }

  function openSite(path) {
    const url = SITE + path;
    try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) {}
    show('No site: ' + url.replace('https://', ''), true);
  }

  $('forgot').addEventListener('click', (e) => { e.preventDefault(); openSite('/minha-conta/seguranca'); });
  $('register').addEventListener('click', (e) => { e.preventDefault(); openSite('/register'); });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    clear();
    const label = go.textContent;
    go.disabled = true; go.textContent = 'Aguarde\u2026';
    try {
      const r = await fetch('/api/auth/app', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: f.username.value.trim(), password: f.password.value }),
      });
      if (r.ok) { location.href = '/'; return; }
      const d = await r.json().catch(() => ({}));
      show(MSG[d.error] || 'N\u00e3o foi poss\u00edvel agora. Tente de novo.');
    } catch (e2) {
      show(MSG.site_down);
    } finally {
      go.disabled = false; go.textContent = label;
    }
  });

  paint();
  fetch('/api/auth/site-screen', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && typeof d === 'object') { screen = Object.assign({}, DEFAULTS, d); paint(); } })
    .catch(() => {});
})();
