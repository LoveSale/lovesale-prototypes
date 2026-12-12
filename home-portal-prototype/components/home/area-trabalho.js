/* Área de trabalho da Home: os atalhos pessoais ainda não têm tela própria. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS) return;

  LS.acao('area-em-breve', el => {
    LS.toast('Em breve: ' + (el.dataset.item || 'atalho') + '.');
  });
})();
