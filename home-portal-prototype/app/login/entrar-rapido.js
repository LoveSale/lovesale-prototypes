/* Login rápido da prévia (pedido do Roberto, 20/12/2026; todas as roles em 21/12/2026): botões ao lado do Entrar para
   abrir, sem criar conta e sem senha, a conta demo de cada role. As roles vêm de prototipo/contas-demo.js (PAPEIS),
   as mesmas do botão "Quem sou eu"; cada botão abre prototipo/entrar-como.html. Só protótipo. */
(() => {
  'use strict';

  const LS = window.LS;
  const painel = document.getElementById('entrar-rapido');
  if (!LS || !LS.contasDemo || !painel) return;
  const esc = LS.esc;

  painel.innerHTML =
    '<section class="card lr-card" aria-labelledby="lr-titulo"><h2 id="lr-titulo">Login rápido</h2>' +
    '<div class="lr-botoes">' +
    LS.contasDemo.PAPEIS.map(p =>
      '<a class="btn contorno lr-bt" data-lr-entrar="' + esc(p.codigo) + '" href="' + esc(LS.contasDemo.pagina(p.codigo)) + '">' +
      '<span aria-hidden="true">' + p.ico + '</span><b>' + esc(p.nome) + '</b></a>'
    ).join('') +
    '</div></section>';
})();
