/* Love Sale · Versões dos registros de cadastro (navegador e servidor).
   Cada registro viaja em um envelope { id, v, origem, apagado, dados }:
   - v: carimbo de tempo de 13 dígitos + sufixo aleatório (a versão mais nova vence);
   - origem: identidade fixa da criação (base-<id> nos dados antigos, novo-… nos criados no navegador);
   - apagado: marcação de exclusão (o registro não some do servidor).
   A mesma origem com versões diferentes é o mesmo registro; origens diferentes com o mesmo id são
   dois registros que nasceram com o mesmo código sequencial e precisam ser renumerados no servidor. */
(() => {
  'use strict';

  const versaoValida = valor => typeof valor === 'string' && /^\d{13}(-[a-z0-9]{1,32})?$/.test(valor);
  const origemValida = valor => typeof valor === 'string' && /^(base|novo)-[a-z0-9-]{1,80}$/.test(valor);

  // Compara envelopes pela versão. A origem é conferida antes: origens diferentes nunca se sobrescrevem.
  function maisRecente(entrada, atual) {
    if (!atual) return true;
    if (entrada.origem !== atual.origem) return false;
    return entrada.v > atual.v;
  }

  function mesclar(atual, entrada) {
    if (!atual || entrada.v > atual.v) return entrada;
    return atual;
  }

  const api = { versaoValida, origemValida, maisRecente, mesclar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.LS.versoesCadastros = api;
})();
