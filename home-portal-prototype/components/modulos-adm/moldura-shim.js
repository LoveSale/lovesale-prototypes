/* Módulos ADM · o mínimo de LS que dashboard-adm/moldura.js (Roberto) usa para montar o menu lateral
   nas páginas dos módulos, sem carregar o kit inteiro (os módulos têm classes com os mesmos nomes do kit).
   LS.ir não faz nada aqui: a seta da categoria só abre e fecha a lista; os cliques nos itens são tratados em
   components/modulos-adm/moldura-modulos.js. */
(() => {
  'use strict';
  if (window.LS) return;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // raiz do portal pelo endereço deste script (como LS.raiz em lib/kit/ls-base.js): vale na raiz do domínio e em /home-portal-prototype/
  const raiz = new URL('../../', document.currentScript.src).href;
  window.LS = { esc, raiz, asset: nome => raiz + 'public/assets/' + nome, rota: () => '', ir: () => {} };
})();
