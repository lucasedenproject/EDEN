// Vamp - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
'use strict';
// A aba Comunidade do topo: abre e fecha o painel do card (o mesmo gesto do site). O painel
// comeca fechado, entao o topo fica so com a marca e as pastilhas do PS5 e do GarlicSaves.
(function () {
  function start() {
    var tab = document.getElementById('community-tab');
    var panel = document.getElementById('community-panel');
    if (!tab || !panel) return;

    function set(open) {
      panel.hidden = !open;
      tab.classList.toggle('is-open', open);
      tab.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    tab.addEventListener('click', function () { set(panel.hidden); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
