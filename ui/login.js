(() => {
  'use strict';
  // ENTRAR NO APP COM O CODIGO DA CONTA DO SITE.
  //
  // Ninguem cria senha: cada conta com o app liberado ganha um codigo, que aparece no site
  // (Minha conta -> Seguranca) e no painel do save. A conta e a mesma: perfil, cla, compras e
  // permissoes vem de la.
  const $ = (id) => document.getElementById(id);
  const SITE = 'https://vampshop.base44.app';
  const DEFAULTS = {
    brand: 'VAMP', suffix: '', logo: '', background: '',
    title: 'Bem-vindo de volta', button: 'Entrar',
    footer: 'Ainda nao tem conta?', register: 'Criar conta',
    benefits: 'Pagamento seguro \u00b7 Acesso imediato \u00b7 Suporte no Discord',
  };
  const SUBTITLE = 'Entre com o seu c\u00f3digo de acesso.';
  const HINT = 'O c\u00f3digo fica no site, em Minha conta \u2192 Seguran\u00e7a, e \u00e9 o mesmo que a equipe envia junto com o pack.';
  const MSG = {
    bad_login: 'C\u00f3digo inv\u00e1lido. Confira no site, em Minha conta \u2192 Seguran\u00e7a.',
    no_access: 'Este c\u00f3digo existe, mas o acesso ao editor ainda n\u00e3o foi liberado nesta conta.',
    bad_request: 'Digite o seu c\u00f3digo de acesso.',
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
    $('forgot').textContent = 'Ver no site';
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
        body: JSON.stringify({ code: f.code.value.trim() }),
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
