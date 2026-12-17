/* Área de trabalho da Home: os atalhos pessoais ainda não têm tela própria. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS) return;

  // Captação de imóveis é atalho de corretores e líderes de venda apenas.
  const MODULOS_COM_CAPTACAO = ['corretores', 'lideres'];
  const captacao = document.querySelector('[data-area-captacao]');
  function atualizarCaptacao() {
    if (!captacao) return;
    const conta = LS.contaCadastro?.atual?.();
    captacao.hidden = !conta || !MODULOS_COM_CAPTACAO.includes(conta.modulo);
  }
  atualizarCaptacao();
  LS.contaCadastro?.observar?.(atualizarCaptacao);

  LS.acao('area-em-breve', el => {
    LS.toast('Em breve: ' + (el.dataset.item || 'atalho') + '.');
  });
})();
