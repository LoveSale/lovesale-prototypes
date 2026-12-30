/* Minha Casa, Minha Vida · para qual Área de trabalho a pessoa volta.
   O cartão da área abre a página com ?de=<cadastro>; em Compradores, ?de=compradores:<código>. Só valem cadastros do portal. */
(() => {
  'use strict';

  const LS = window.LS;

  function areaDe(origem) {
    const [codigo, id] = String(origem || '').split(':');
    if (codigo === 'compradores') {
      return /^CMP-\d{1,8}$/.test(id || '') ? 'app/dashboard/compradores/index.html#/c/' + id + '/area' : '';
    }
    const modulo = LS.modulos?.obter(codigo);
    return modulo && /^app\/dashboard\//.test(modulo.caminho) ? modulo.caminho + '#/area' : '';
  }

  // Página aberta direto, sem ?de=: vale a conta deste navegador; sem conta, a Área de trabalho do portal.
  const voltarPara = busca =>
    LS.raiz + (areaDe(new URLSearchParams(busca).get('de')) || LS.contaCadastro?.atual?.()?.area || 'app/area-trabalho/index.html');

  window.ApiMinhaCasa = Object.freeze({ areaDe, voltarPara });
})();
