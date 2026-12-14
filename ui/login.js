(() => {
  'use strict';
  // A MESMA TELA DE LOGIN DO SITE.
  //
  // Os textos, o logo e a foto vem do site (/api/auth/site-screen, que le o painel do site), e
  // a senha vai para o site (/api/auth/site) — a mesma conta do navegador. O app nao guarda
  // senha: quem entra ganha a sessao local normal, com nome, foto e selo vindos de la.
  const $ = (id) => document.getElementById(id);
  const SITE = 'https://vampshop.base44.app';
  const DEFAULTS = {
    brand: 'VAMP', suffix: '', logo: '', background: '',
    title: 'Bem-vindo de volta', subtitle: 'Acesse sua conta',
    email_label: 'E-mail', password_label: 'Senha',
    button: 'Entrar', google: 'Continuar com Google', show_google: true,
    forgot: 'Esqueci minha senha', footer: 'Ainda nao tem conta?', register: 'Criar conta',
    benefits: 'Pagamento seguro · Acesso imediato · Suporte no Discord',
  };
  const MSG = {
    bad_login: 'E-mail ou senha incorretos.',
    unverified: 'Confirme seu e-mail no site antes de entrar.',
    site_down: 'Nao conseguimos falar com o site agora. Tente de novo.',
    bad_request: 'Preencha e-mail e senha.',
    email_taken: 'Ja existe uma conta com esse e-mail: use "Entrar".',
    weak_password: 'A senha precisa ter pelo menos 8 caracteres.',
  };

  const f = $('f'), err = $('err'), go = $('go');
  let screen = Object.assign({}, DEFAULTS);
  let mode = 'site';

  function paint() {
    $('brand').firstChild.nodeValue = screen.brand || 'VAMP';
    $('suffix').textContent = screen.suffix || '';
    $('title').textContent = screen.title;
    $('subtitle').textContent = screen.subtitle;
    $('emailLabel').textContent = screen.email_label;
    $('passwordLabel').textContent = screen.password_label;
    $('go').textContent = screen.button;
    $('googleText').textContent = screen.google;
    $('forgot').textContent = screen.forgot;
    $('footText').textContent = screen.footer;
    $('register').textContent = screen.register;
    const list = String(screen.benefits || '').split('·').map((t) => t.trim()).filter(Boolean);
    $('mobileBenefits').textContent = list.join(' · ');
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
    const showGoogle = screen.show_google !== false;
    $('google').hidden = !showGoogle;
    $('or').hidden = !showGoogle;
  }

  function clear() { err.classList.remove('show', 'info'); err.textContent = ''; }
  function show(text, info) { err.textContent = text; err.classList.add('show'); if (info) err.classList.add('info'); }

  function openSite(path) {
    const url = SITE + path;
    try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) {}
    show('No site: ' + url.replace('https://', ''), true);
  }

  // GOOGLE — SEGUNDA OPCAO: o site abre numa JANELA separada e a janela do app NAO sai do
  // lugar. Quando o login termina la, o app busca a sessao pronta (/api/auth/handoff) e entra
  // sozinho. Quem quer so e-mail e senha nem precisa passar pelo site.
  // A sessao que nasceu no navegador de fora (Google) espera em /api/auth/handoff.
  async function takeHandoff() {
    try {
      const r = await fetch('/api/auth/handoff', { cache: 'no-store' });
      const d = await r.json().catch(() => null);
      if (d && d.ok) { location.href = '/'; return true; }
    } catch (e) {}
    return false;
  }
  takeHandoff();          // voltando do site: entra direto, sem tocar em nada

  // GOOGLE DENTRO DO APP: o site abre numa JANELA PEQUENA por cima do editor (mesmo navegador,
  // nunca o navegador de fora), e quando o Google termina la a sessao volta sozinha para ca.
  // Antes o window.open levava 'noopener', que devolve null: a tela achava que a janela nao
  // abriu e parava de esperar — era por isso que nada acontecia no app.
  // O PAR DESTA TENTATIVA: um codigo comprido e aleatorio que a tela do site devolve quando a
  // pessoa entra. O app pergunta por ele ao proprio servidor (/api/auth/site-pair), que fala
  // com o site pela API — o navegador nunca precisa abrir 127.0.0.1, que era onde travava.
  function newPair() {
    try {
      const b = new Uint8Array(16);
      crypto.getRandomValues(b);
      return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { return String(Date.now()) + Math.random().toString(16).slice(2, 18); }
  }
  async function takePair(pairId) {
    try {
      const r = await fetch('/api/auth/site-pair?pair=' + encodeURIComponent(pairId), { cache: 'no-store' });
      const d = await r.json().catch(() => null);
      if (d && d.ok) { location.href = '/'; return true; }
    } catch (e) {}
    return false;
  }

  // FICA PERGUNTANDO PELO PAR ate a sessao chegar (o site entrega quando a pessoa entra la).
  function pollPair(pairId) {
    let tries = 0;
    const timer = setInterval(async () => {
      if (++tries > 150) { clearInterval(timer); return; }        // 5 minutos
      if (await takePair(pairId)) { clearInterval(timer); return; }
      await takeHandoff();                                        // reserva: o caminho antigo
    }, 2000);
  }

  $('google').addEventListener('click', () => {
    const pairId = newPair();
    // google=1: a tela do site ja pede o Google sozinha — a pessoa clica UMA vez, aqui no app,
    // e cai direto na tela do Google (antes precisava clicar de novo la dentro).
    const url = SITE + '/login?app=' + encodeURIComponent(location.origin) + '&pair=' + pairId + '&google=1';
    let win = null;
    try { win = window.open(url, 'vampSiteLogin', 'popup=yes,width=520,height=760'); } catch (e) {}
    if (!win) {
      // Janela bloqueada: sem isto a tela ficava muda e parecia que o botao nao fazia nada.
      show('O navegador bloqueou a janela do Google. Libere as janelas pop-up e toque de novo.');
      return;
    }
    show('Abrindo o Google… o editor entra sozinho quando voce terminar.', true);
    pollPair(pairId);
  });
  $('forgot').addEventListener('click', (e) => { e.preventDefault(); openSite('/forgot-password'); });
  // CRIAR CONTA PELO APP: o par vai junto, entao a conta nasce no site E a sessao volta para
  // o editor sozinha assim que o e-mail for confirmado.
  $('register').addEventListener('click', (e) => {
    e.preventDefault();
    const pairId = newPair();
    openSite('/register?app=' + encodeURIComponent(location.origin) + '&pair=' + pairId);
    pollPair(pairId);
  });

  $('localToggle').addEventListener('click', () => {
    mode = mode === 'site' ? 'local' : 'site';
    clear();
    $('localToggle').textContent = mode === 'site' ? 'Entrar com a conta deste computador' : 'Voltar para a conta do site';
    if (mode === 'local') show('Conta deste computador: so quem usa este PC.', true);
  });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    clear();
    const label = go.textContent;
    go.disabled = true; go.textContent = 'Aguarde…';
    try {
      const r = await fetch(mode === 'site' ? '/api/auth/site' : '/api/auth/login', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ email: f.email.value.trim(), password: f.password.value }),
      });
      if (r.ok) { location.href = '/'; return; }
      const d = await r.json().catch(() => ({}));
      show(MSG[d.error] || 'Nao foi possivel agora. Tente de novo.');
    } catch (e2) {
      show('Nao conseguimos falar com o site. Tente de novo.');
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
