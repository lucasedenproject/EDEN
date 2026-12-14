// Vamp - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
'use strict';
// Ajustes no cabecalho: a engrenagem do topo abre UMA janela com tudo o que muda a cara e o
// jeito do app (tema e tamanho do texto, cores para daltonismo, idioma e ajuda). Cada linha
// e o proprio botao que ja existia no topo - a janela so os mudou de lugar, entao o que eles
// faziam continua igual. A aba COMUNIDADE abre e fecha o cartao dos servidores e do comando,
// como no site.
(function () {
  var dlg = null;

  function $(sel) { return document.querySelector(sel); }

  function open() {
    dlg = $('#settings-dlg');
    if (!dlg) return;
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); }
    else { dlg.setAttribute('open', ''); }
    var title = $('#settings-title');
    if (title) title.focus();
  }

  function close() {
    if (!dlg) return;
    if (dlg.open && dlg.close) dlg.close();
    else dlg.removeAttribute('open');
  }

  function start() {
    dlg = $('#settings-dlg');
    var gear = $('#settings-pill');

    if (gear) gear.addEventListener('click', open);
    if (dlg) {
      // Esc e o botao Fechar fecham; o foco volta para a engrenagem
      dlg.addEventListener('close', function () { if (gear) gear.focus({ preventScroll: true }); });
      var shut = $('#settings-close');
      if (shut) shut.addEventListener('click', close);
      // uma linha que abre outra janela leva esta junto, para nao ficarem duas abertas
      dlg.addEventListener('click', function (e) {
        var row = e.target && e.target.closest ? e.target.closest('#ap-pill, #cv-pill, #help-pill') : null;
        if (row) close();
      });
    }

    // a aba COMUNIDADE: abre e fecha os servidores e o cartao do comando
    var tab = $('#community-tab'), panel = $('#community-panel');
    if (tab && panel) {
      tab.addEventListener('click', function () {
        var opening = panel.hidden;
        panel.hidden = !opening;
        tab.classList.toggle('is-open', opening);
        tab.setAttribute('aria-expanded', opening ? 'true' : 'false');
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
