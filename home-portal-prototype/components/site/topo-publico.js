/* Cabeçalho público padrão: o mesmo LS.ui.topo das telas internas, sem o coração do tutorial.
   A página declara [data-topo-publico] e, para o link de retorno, data-voltar e data-rotulo-voltar. */
(() => {
  'use strict';
  const LS = window.LS;
  const alvo = document.querySelector('[data-topo-publico]');
  if (!alvo || !LS?.ui?.topo) return;
  const dados = alvo.dataset;
  alvo.outerHTML = LS.ui.topo({
    titulo: dados.titulo || '',
    trilha: dados.trilha || '',
    voltar: dados.voltar || LS.raiz + 'index.html',
    rotuloVoltar: dados.rotuloVoltar,
    tutorial: false
  });
})();
