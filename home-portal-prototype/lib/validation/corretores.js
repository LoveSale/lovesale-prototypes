/* Corretores · validação dos 9 cadastros da v5 (Básico + 8.1 a 8.8).
   O kit confere o básico de cada campo (obrigatório, CPF, CNPJ, CEP, telefone, data e o campo próprio de bairros).
   Aqui ficam as regras do módulo: CPF/CRECI únicos, maior de 18 anos, CRECI completo, conta bancária e carteira inteira ≥ 0.
   8.3 (documentos): salvar não exige todos os anexos (não trava o 8.4), mas o cadastro só fica "Completo" com todos (`completa`).
   `usado(campo, valor)` responde se já existe outro corretor com esse CPF, CRECI ou e-mail. */
window.ValidacaoCorretores = (() => {
  'use strict';
  const D = window.CorretoresDados;
  const campos = i => D.etapas[i].secoes.flatMap(s => s.campos);
  const CARTEIRA = ['carteira_resid_venda', 'carteira_resid_locacao', 'carteira_comerciais', 'carteira_galpoes', 'carteira_terrenos'];
  const etapa = (i, d, usado = () => false) =>
    LS.campos.validar(campos(i), d, (f, v, all) => {
      const t = String(v).trim();
      if (f.id === 'nome_completo' && t.split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
      if (f.id === 'cpf' && usado('cpf', LS.dig(v))) return 'Este CPF já tem cadastro de corretor.';
      if (f.id === 'data_nascimento' && LS.valido.idade(v) < 18) return 'O corretor precisa ter pelo menos 18 anos.';
      if (f.id === 'data_nascimento' && LS.valido.idade(v) > 100) return 'Confira o ano de nascimento.';
      if (['creci_pf_numero', 'creci_pj_numero'].includes(f.id) && LS.dig(v).length < 4) return 'Informe o número completo do CRECI.';
      if (f.id === 'creci_pf_numero' && usado('creci', LS.dig(v) + '/' + (all.creci_pf_uf || ''))) return 'Este CRECI já tem cadastro de corretor.';
      if (f.id === 'agencia' && LS.dig(v).length < 3) return 'Informe a agência com 3 ou 4 números.';
      if (f.id === 'conta' && LS.dig(v).length < 4) return 'Informe a conta com o dígito.';
      if (f.id === 'tempo_profissao' && !(+v >= 0 && +v <= 720)) return 'Informe um número de 0 a 720.';
      if (CARTEIRA.includes(f.id) && !(/^\d+$/.test(t) && +t <= 99999)) return 'Informe um número inteiro de 0 a 99999.';
      if (['outros_cursos', 'carteira_observacoes'].includes(f.id) && t.length > 600) return 'Limite de 600 caracteres.';
      return '';
    });
  // Documentos obrigatórios do 8.3 (CRECI jurídico só se informou o número no Básico).
  const docsObrigatorios = d => D.DOCS.filter(k => {
    const f = campos(D.etapas.findIndex(e => e.slug === 'documentos')).find(x => x.id === k);
    return f && (typeof f.docObrig === 'function' ? f.docObrig(d) : !!f.docObrig);
  });
  const docsFaltando = d => docsObrigatorios(d).filter(k => !d[k]);
  // Etapa "Completa": sem erros e, no 8.3, com todos os anexos obrigatórios.
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length && (D.etapas[i].slug !== 'documentos' || !docsFaltando(d).length);
  // Estado do card do Hub: Completo (verde) · Incompleto (amarelo: 8.3 salvo com anexos faltando) · Pendente (cinza).
  const estadoCard = (i, d, salvos = []) =>
    completa(i, d) ? 'completo' : D.etapas[i].slug === 'documentos' && salvos.includes('documentos') ? 'incompleto' : 'pendente';
  const aceites = d => LS.campos.validar(D.aceites, d);
  return Object.freeze({ campos, etapa, completa, aceites, estadoCard, docsObrigatorios, docsFaltando });
})();
