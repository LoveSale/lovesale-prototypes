/* Captar Imóvel (app/captar-imovel/): só corretor ativo e líder de vendas escolhem o tipo; os outros veem o cartão de acesso. */
(() => {
  'use strict';

  const { captacao } = window.LS;
  const eu = captacao.conta();
  const bloqueio = captacao.bloqueio(eu);
  if (bloqueio) document.querySelector('.captar-conteudo').innerHTML = bloqueio;
  const assinatura = c => JSON.stringify([c?.tipo, c?.id, c?.captar]);
  captacao.observar(() => {
    if (assinatura(captacao.conta()) !== assinatura(eu)) location.reload();
  });
})();
