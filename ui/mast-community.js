// Vamp - o cabecalho igual ao do site (mast).
'use strict';
// O CABECALHO DO APP E O DO SITE, COM A MESMA FONTE E OS MESMOS BOTOES.
//
// O site monta esse topo com o que esta no painel: o emblema do comando, as redes cadastradas
// (a LivePix entre elas), a foto de cada servidor do Discord com quem esta online agora e o
// cartao do comando. O app do computador nao tem login do site, entao le tudo de uma vez na
// funcao desktopHeader - a mesma leitura que a home faz - e guarda o retrato. Site fora do ar:
// o ultimo retrato continua no topo, em vez de um cabecalho vazio.
//
// Aqui tambem mora o botao da aba COMUNIDADE: ele nunca teve nada ligado a ele, entao clicar
// nao abria painel nenhum (14 Dec 2026: "quando clica em comunidade nao aparece nada").
(function (window, document) {
  var API = 'https://vampshop.base44.app/functions/desktopHeader';
  var KEY = 'vamp:header:v1';
  var TTL = 5 * 60 * 1000;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function byId(id) { return document.getElementById(id); }
  // Uma imagem do site so entra no cabecalho se carregar de verdade: link quebrado mantem o PNG
  // que ja vem junto do app (o emblema do comando e a marca V nunca ficam em branco).
  function setImg(el, src, fallback) {
    if (!el || !src) return;
    var probe = new window.Image();
    probe.onload = function () { el.src = src; };
    probe.onerror = function () { if (fallback) el.src = fallback; };
    probe.src = src;
  }
  function recall() { try { return JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function remember(data) { try { window.localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), data: data })); } catch (e) { /* modo privado */ } }

  // ---- o painel da comunidade ----
  function panel(force) {
    var box = byId('community-panel'), tab = byId('community-tab');
    if (!box || !tab) return;
    var open = typeof force === 'boolean' ? force : box.hidden;
    box.hidden = !open;
    tab.classList.toggle('is-open', open);
    tab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // ---- as redes: o PNG de cada marca, sem pastilha, como no botao do site ----
  function socials(list) {
    var box = byId('mast-socials');
    if (!box) return;
    if (!list || !list.length) { box.hidden = true; return; }
    box.innerHTML = list.map(function (s) {
      var label = esc(s.name || 'Rede');
      var src = /livepix/i.test(label) ? 'art/livepix.png' : s.icon;   // a LivePix vem junto do app: o PNG nunca falta
      var face = src
        ? '<img src="' + esc(src) + '" alt="" width="17" height="17" loading="lazy" decoding="async">'
        : '<span class="mast-net-txt">' + label + '</span>';
      return '<a class="mast-net" href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + label + '" aria-label="' + label + '">' + face + '</a>';
    }).join('');
    box.hidden = false;
  }

  // ---- a foto do servidor (GIF quando o Discord tem um) e a bolinha de quem esta online ----
  function server(s) {
    var key = s.key;
    var links = document.querySelectorAll('[data-srv="' + key + '"]');
    Array.prototype.forEach.call(links, function (a) {
      if (s.url) a.setAttribute('href', s.url);
      if (s.name) a.setAttribute('title', s.name + (s.online ? ' - ' + s.online + ' online' : ''));
      var img = a.querySelector('.srv-img');
      var svg = a.querySelector('svg.icon');
      if (img && s.icon) { img.src = s.icon; img.hidden = false; if (svg) svg.hidden = true; }
      var dot = a.querySelector('.srv-dot');
      if (dot) dot.hidden = !(Number(s.online) > 0);
    });

    var row = document.querySelector('[data-srv-row="' + key + '"]');
    if (!row) return;
    if (s.url) row.setAttribute('href', s.url);
    var name = row.querySelector('.srv-name');
    if (name && s.label) name.textContent = s.label;
    var num = row.querySelector('.srv-num');
    if (num && (Number(s.members) || Number(s.online))) {
      num.textContent = Number(s.online) + ' online - ' + Number(s.members) + ' membros';
    }
    var ico = row.querySelector('.srv-ico-img');
    var gsvg = row.querySelector('.srv-ico svg.icon');
    if (ico && s.icon) { ico.src = s.icon; ico.hidden = false; if (gsvg) gsvg.hidden = true; }
  }

  // ---- o comando oficial: emblema, nome, lema e os dois botoes ----
  function crew(c) {
    if (!c) return;
    var mark = byId('mast-mark-img');
    if (mark && c.logo) setImg(mark, c.logo, 'art/icon.png');
    var logo = byId('crew-logo');
    if (logo && c.logo) { setImg(logo, c.logo, 'art/crew.jpg'); logo.alt = 'Emblema do comando ' + (c.name || 'oficial'); }
    var name = byId('crew-name'); if (name && c.name) name.textContent = c.name;
    var motto = byId('crew-motto'); if (motto && c.motto) motto.textContent = c.motto;
    var join = byId('crew-join'); if (join && c.discord) join.setAttribute('href', c.discord);
    var hier = byId('crew-hier'); if (hier && c.url) hier.setAttribute('href', c.url);
  }

  function apply(data) {
    if (!data) return;
    socials(data.socials);
    (data.servers || []).forEach(server);
    crew(data.crew);
  }

  function load() {
    var cached = recall();
    if (cached && cached.data) apply(cached.data);
    if (cached && Date.now() - cached.at < TTL) return;
    window.fetch(API, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.ok) { remember(d); apply(d); } })
      .catch(function () { /* sem site: fica o ultimo retrato */ });
  }

  // ---- os botoes do topo: a aba e as fotos dos servidores abrem o painel (como no site) ----
  function wire() {
    var tab = byId('community-tab');
    if (tab) tab.addEventListener('click', function (e) { e.preventDefault(); panel(); });
    Array.prototype.forEach.call(document.querySelectorAll('.mast-srv'), function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); panel(true); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') panel(false); });
  }

  // ---- CONTA DO SITE: o mesmo e-mail e a mesma senha do site ---------------
  // O login e o da plataforma do site (a mesma conta que a pessoa ja usa la); com o token,
  // a funcao appSession devolve o nome, o @ e a foto de perfil que ela tem no site.
  // Uma chamada so, na funcao do site: ela entra na conta e ja devolve a ficha (nome, foto, cla, selo).
  var LOGIN = 'https://vampshop.base44.app/functions/appAuth';
  var AKEY = 'vamp:account:v1';

  function account() { try { return JSON.parse(window.localStorage.getItem(AKEY) || 'null'); } catch (e) { return null; } }
  function setAccount(v) {
    try { v ? window.localStorage.setItem(AKEY, JSON.stringify(v)) : window.localStorage.removeItem(AKEY); } catch (e) { /* modo privado */ }
  }

  function paintAccount() {
    var a = account(), btn = byId('vamp-account'), img = byId('vamp-account-img'), ini = byId('vamp-account-ini');
    if (!btn) return;
    btn.classList.toggle('is-in', !!a);
    btn.title = a ? (a.name || a.email || 'Conta do site') : 'Entrar com a conta do site';
    btn.setAttribute('aria-label', btn.title);
    // o selo: quem comprou o save pelo card da home tem o app
    var seal = byId('vamp-seal');
    if (seal) seal.hidden = !(a && a.owns);
    if (a && a.photo) {
      img.onerror = function () { img.hidden = true; ini.hidden = false; };   // foto quebrada: cai na inicial
      img.src = a.photo; img.hidden = false; ini.hidden = true;
    }
    else {
      img.hidden = true; ini.hidden = false;
      ini.textContent = a && (a.name || a.email) ? String(a.name || a.email).trim().charAt(0).toUpperCase() : '?';
    }
  }

  function showLogin() {
    var d = byId('vamp-login'); if (!d) return;
    var a = account(), form = byId('vamp-login-form'), who = byId('vamp-login-who');
    form.hidden = !!a; who.hidden = !a;
    if (a) {
      byId('vamp-login-name').textContent = a.name || a.username || 'Conta do site';
      byId('vamp-login-mail').textContent = a.email || '';
      var ph = byId('vamp-login-photo');
      if (a.photo) { ph.src = a.photo; ph.hidden = false; } else { ph.hidden = true; }
      // ADMIN NO SITE E NO APP: a mesma conta manda nos dois lugares, e a ficha diz isso aqui.
      var ad = byId('vamp-login-admin');
      if (ad) ad.hidden = a.role !== 'admin';
      var sl = byId('vamp-login-seal');
      if (sl) {
        sl.hidden = false;
        sl.textContent = a.owns ? 'Selo ativo: voce tem o app (compra do save).' : 'A compra do save nao apareceu nesta conta.';
        sl.className = 'vamp-login-seal' + (a.owns ? ' is-on' : ' is-off');
      }
    } else {
      var ad = byId('vamp-login-admin'); if (ad) ad.hidden = true;
      var msg = byId('vamp-login-msg'); if (msg) { msg.textContent = ''; msg.className = 'vamp-login-msg'; }
      var f = byId('vamp-login-email'); if (f) f.focus();
    }
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.hidden = false;
  }
  function hideLogin() {
    var d = byId('vamp-login'); if (!d) return;
    if (typeof d.close === 'function') { if (d.open) d.close(); } else d.hidden = true;
  }

  function signIn(email, pass) {
    var msg = byId('vamp-login-msg'), go = byId('vamp-login-go');
    if (go) { go.disabled = true; go.textContent = 'Entrando...'; }
    if (msg) { msg.textContent = ''; msg.className = 'vamp-login-msg'; }
    window.fetch(LOGIN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: pass }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j || {} }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) throw new Error(res.j.error === 'unverified' ? 'Confirme seu e-mail no site antes de entrar.' : 'E-mail ou senha incorretos.');
        var u = res.j.user || {};
        setAccount({
          email: u.email || email, name: u.name || '', photo: u.photo || '',
          username: u.username || '', clan: u.clan || '',
          owns: !!res.j.owns, role: res.j.role || 'user'
        });
        paintAccount(); hideLogin();
      })
      .catch(function (e) {
        if (msg) { msg.textContent = (e && e.message) || 'Nao deu para entrar agora.'; msg.className = 'vamp-login-msg is-bad'; }
      })
      .then(function () { if (go) { go.disabled = false; go.textContent = 'Entrar'; } });
  }

  function wireAccount() {
    var btn = byId('vamp-account');
    if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); showLogin(); });
    // a mesma conta tambem mora dentro da engrenagem (Ajustes > Conta do site)
    var gearRow = byId('vamp-login-row');
    if (gearRow) gearRow.addEventListener('click', function (e) {
      e.preventDefault();
      var d = byId('settings-dlg');
      if (d && d.open && d.close) d.close();
      showLogin();
    });
    var form = byId('vamp-login-form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (byId('vamp-login-email') || {}).value || '', pass = (byId('vamp-login-pass') || {}).value || '';
      if (!email || !pass) return;
      signIn(email.trim(), pass);
    });
    ['vamp-login-cancel', 'vamp-login-ok'].forEach(function (id) {
      var b = byId(id); if (b) b.addEventListener('click', function (e) { e.preventDefault(); hideLogin(); });
    });
    var out = byId('vamp-login-out');
    if (out) out.addEventListener('click', function (e) {
      e.preventDefault(); setAccount(null); paintAccount(); hideLogin();
    });
  }

  // A CONTA VEM DO PROPRIO APP: quem entrou pela tela de login (ou voltou do Google pelo site)
  // tem a sessao no servidor local — nome, @, foto e selo vem de la, sem depender do
  // localStorage que so o dialogo antigo preenchia.
  function syncAccount() {
    window.fetch('/api/auth/me', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        if (!s || !s.email) return;
        var a = account() || {};
        var next = {
          email: s.email,
          name: s.name || a.name || '',
          photo: s.photo || a.photo || '',
          username: s.username || a.username || '',
          clan: s.clan || a.clan || '',
          owns: s.owns != null ? !!s.owns : !!a.owns,
          role: s.role || a.role || 'user'
        };
        if (a.email === next.email && a.name === next.name && a.photo === next.photo && a.owns === next.owns && a.role === next.role) return;
        setAccount(next);
        paintAccount();
      })
      .catch(function () { /* sem servidor: fica o que ja estava */ });
  }

  function start() { wire(); wireAccount(); paintAccount(); syncAccount(); load(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.vampHeader = { load: load, panel: panel };
})(window, document);
