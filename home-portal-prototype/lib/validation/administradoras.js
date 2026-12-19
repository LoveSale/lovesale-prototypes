/* Administradoras de Imóveis · validações próprias do módulo (equivale a lib/validation/administradoras.ts no projeto oficial).
   As validações comuns (obrigatório, CPF, CNPJ, CEP, telefone, e-mail) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoAdministradoras = (() => {
  'use strict';

  const D = () => window.AdministradorasDados;

  // usado(campo, valor) → mensagem quando o dado já existe em outro cadastro (CNPJ duplicado: "Administradora já na rede").
  const extra = (usado = () => '') => (campo, valor) => {
    if (campo.id === 'nome_completo' && String(valor).trim().split(/\s+/).length < 2) {
      return 'Informe nome e sobrenome.';
    }
    if (campo.id === 'ind_nome_fantasia' && String(valor).trim().length < 3) {
      return 'Informe o nome fantasia.';
    }
    if (campo.id === 'site' && !/^(https?:\/\/)?[^\s.]+\.[^\s]+$/i.test(String(valor).trim())) {
      return 'Informe um site válido.';
    }
    if (['qtd_imoveis', 'qtd_residenciais', 'qtd_comerciais'].includes(campo.id) && !/^\d+$/.test(String(valor))) {
      return 'Use só números.';
    }
    if (campo.id === 'valor_vistoria' && !LS.dig(valor)) {
      return 'Informe o valor.';
    }
    if (campo.tipo === 'area' && campo.linhas && String(valor).split('\n').length > campo.linhas) {
      return 'Use no máximo ' + campo.linhas + ' linhas.';
    }
    return usado(campo, valor) || '';
  };

  const camposDe = secoes => secoes.flatMap(s => s.campos);

  // Cadastro inicial (C02 a C04).
  const campos = i => camposDe(D().etapas[i].secoes);
  const etapa = (i, d, usado) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);

  // Perfil (C05 a C10).
  const camposPerfil = i => camposDe(D().perfil[i].secoes);
  const bloco = (i, d) => LS.campos.validar(camposPerfil(i), d, extra());
  const blocoCompleto = (i, d) => !Object.keys(bloco(i, d)).length;
  // Mesma validação para um bloco qualquer (ex.: Dados complementares dos perfis legados).
  const blocoDe = (p, d) => LS.campos.validar(camposDe(p.secoes), d, extra());
  const blocoDeCompleto = (p, d) => !Object.keys(blocoDe(p, d)).length;
  // Blocos do perfil do cadastro: o legado (sem envio completo) começa pelos Dados complementares.
  const blocosPerfil = r => (r && !r.completo ? [D().complemento, ...D().perfil] : D().perfil);

  // Estado de cada bloco do perfil: completo, em andamento ou não iniciado.
  function estadoBloco(i, d) {
    if (blocoCompleto(i, d)) return 'completo';
    const preenchidos = camposPerfil(i).filter(f => LS.campos.visivel(f, d) && !LS.vazio(d[f.id]));
    return preenchidos.length ? 'andamento' : 'nao_iniciado';
  }

  // Percentual do perfil: campos obrigatórios visíveis preenchidos nos 6 blocos.
  function percentualPerfil(d, lista = D().perfil) {
    const obrigatorios = lista
      .flatMap(p => camposDe(p.secoes))
      .filter(f => LS.campos.visivel(f, d) && LS.campos.obrig(f));
    const ok = obrigatorios.filter(f => !LS.vazio(d[f.id])).length;
    const todos = lista.every(p => blocoDeCompleto(p, d));
    if (todos) return 100;
    return Math.min(99, Math.round(ok / Math.max(1, obrigatorios.length) * 100));
  }

  // C01, C11, C12 e Reportar Problema.
  const indicacao = d => LS.campos.validar(camposDe(D().indicacao), d, extra());
  const verificacao = d => LS.campos.validar(camposDe(D().verificacao), d);
  const renovacao = d => LS.campos.validar(D().renovacao, d);
  const reporte = d => LS.campos.validar(D().reporte, d);

  return Object.freeze({
    campos,
    etapa,
    completa,
    aceites,
    camposPerfil,
    bloco,
    blocoCompleto,
    blocoDe,
    blocoDeCompleto,
    blocosPerfil,
    estadoBloco,
    percentualPerfil,
    indicacao,
    verificacao,
    renovacao,
    reporte
  });
})();
