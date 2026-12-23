/* Captar Imóvel (app/captar-imovel/): só corretor ativo e líder de vendas escolhem o tipo; os outros veem o cartão de acesso. */
(() => {
  'use strict';

  const { captacao } = window.LS;
  const eu = captacao.conta();
  // Veio do "Nova captação" de uma lista (?de=<tipo>): o Voltar leva a ela. Sem isso, a entrada é pela Home.
  const de = new URLSearchParams(location.search).get('de');
  captacao.marcarEntrada(captacao.daLista(de) ? de : 'home');
  const voltar = document.querySelector('.topo-voltar');
  if (voltar && captacao.daLista(de)) {
    voltar.href = window.LS.raiz + 'app/dashboard/' + de + '/index.html#/';
    voltar.lastChild.textContent = 'Minhas captações';
  }
  const bloqueio = captacao.bloqueio(eu);
  if (bloqueio) document.querySelector('.captar-conteudo').innerHTML = bloqueio;
  const assinatura = c => JSON.stringify([c?.tipo, c?.id, c?.captar]);
  captacao.observar(() => {
    if (assinatura(captacao.conta()) !== assinatura(eu)) location.reload();
  });
})();
