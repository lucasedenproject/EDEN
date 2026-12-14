(() => {
  'use strict';
  // ACESSO AO APP — a tela que aparece quando a conta entrou no editor, mas ainda nao comprou o
  // acesso ao Vamp Editor. Quem compra no site ganha o selo no perfil e o app libera os saves.
  const SITE = 'https://vampshop.base44.app';
  let dlg = null;
  const el = () => dlg || (dlg = document.getElementById('vamp-paywall'));

  window.vampPaywall = function () {
    const d = el(); if (!d) return;
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.hidden = false;
  };

  document.addEventListener('DOMContentLoaded', function () {
    const d = el(); if (!d) return;
    const close = document.getElementById('vamp-paywall-close');
    if (close) close.addEventListener('click', function () { if (d.close) d.close(); else d.hidden = true; });
    const buy = document.getElementById('vamp-paywall-buy');
    if (buy) buy.addEventListener('click', function () { window.open(SITE, '_blank', 'noopener,noreferrer'); });
  });
})();
