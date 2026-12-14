// Vamp - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
'use strict';
// Ajustes no cabecalho: a engrenagem do topo abre UMA janela com tudo o que muda a cara e o
// jeito do app (tema e tamanho do texto, cores para daltonismo, idioma e ajuda). Cada linha
// e o proprio botao que ja existia no topo - a janela so os mudou de lugar, entao o que eles
// faziam continua igual.
(function () {
  var dlg = null;

  function open() {
    dlg = document.getElementById('settings-dlg');
    if (!dlg) return;
    // o painel do topo fecha: senao ficaria aberto atras da janela
    var panel = document.getElementById('community-panel');
    if (panel && !panel.hidden) panel.hidden = true;
    var tab = document.getElementById('community-tab');
    if (tab) { tab.classList.remove('is-open'); tab.setAttribute('aria-expanded', 'false'); }
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); }
    else { dlg.setAttribute('open', ''); }
    var title = document.getElementById('settings-title');
    if (title) title.focus();
  }

  function close() {
    if (!dlg) return;
    if (dlg.open && dlg.close) dlg.close();
    else dlg.removeAttribute('open');
  }

  function start() {
    dlg = document.getElementById('settings-dlg');
    var gear = document.getElementById('settings-pill');

    if (gear) gear.addEventListener('click', open);
    if (dlg) {
      // Esc e o botao Fechar fecham; o foco volta para a engrenagem
      dlg.addEventListener('close', function () { if (gear) gear.focus({ preventScroll: true }); });
      var shut = document.getElementById('settings-close');
      if (shut) shut.addEventListener('click', close);
      // uma linha que abre outra janela leva esta junto, para nao ficarem duas abertas
      dlg.addEventListener('click', function (e) {
        var row = e.target && e.target.closest ? e.target.closest('#ap-pill, #cv-pill, #help-pill') : null;
        if (row) close();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
