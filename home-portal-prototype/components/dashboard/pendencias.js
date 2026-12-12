/* Consulta às pendências dos módulos no Dashboard ADM. */
(() => {
  'use strict';

  function obterApi(codigo) {
    const modulo = LS.modulos.obter(codigo);
    if (!modulo) throw new Error('Cadastro fora do catálogo: ' + codigo);
    const api = window['Api' + codigo[0].toUpperCase() + codigo.slice(1)];
    if (!api) throw new Error('API do cadastro indisponível: ' + codigo);
    return api;
  }

  LS.pendenciasCadastro = modulo => {
    const api = obterApi(modulo);
    return api.lista().filter(r => api.aguardaAdm(r));
  };
})();
