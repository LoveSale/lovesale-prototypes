/* Líderes de Vendas · validação das 10 etapas e do termo de aceite.
   O kit confere o básico (obrigatório, CPF, CNPJ, CEP, telefone, data e os campos próprios).
   Aqui ficam as regras do módulo: duplicidade (RN-02), e-mail repetido igual (RN-04), idade, CRECI e limites de texto.
   `usado(campo, valor)` responde se já existe outro líder com esse CPF, CRECI ou e-mail. */
window.ValidacaoLideres = (() => {
  'use strict';
  const D = window.LideresDados;
  const campos = i => D.etapas[i].secoes.flatMap(s => s.campos);
  // CRECI na etapa Dados (cadastro básico unificado, 18/12/2026).
  const camposCreci = campos(D.etapas.findIndex(e => e.slug === 'dados')).filter(f => ['creci_fisico', 'creci_juridico'].includes(f.id));
  const textoLongo = ['outros_canais', 'mais_experiencia', 'obs_espec_vendas', 'obs_espec_locacao', 'obs_supervisao', 'capacidade_supervisao_outra', 'obs_comp_tecnicas', 'obs_comp_emocionais', 'equipe_liderada'];
  const etapa = (i, d, usado = () => false, defs = campos(i)) =>
    LS.campos.validar(defs, d, (f, v, all) => {
      const t = String(v).trim();
      if (f.id === 'nome_completo' && t.split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
      if (f.id === 'cpf' && usado('cpf', LS.dig(v))) return 'Este CPF já tem cadastro de líder.';
      if (f.id === 'data_nascimento' && LS.valido.idade(v) < 18) return 'O líder precisa ter pelo menos 18 anos.';
      if (f.id === 'data_nascimento' && LS.valido.idade(v) > 100) return 'Confira o ano de nascimento.';
      if (['creci_fisico', 'creci_juridico'].includes(f.id) && LS.dig(v).length < 4) return 'Informe o número completo do CRECI.';
      if (f.id === 'creci_fisico' && usado('creci', LS.dig(v) + '/' + (all.creci_fisico_uf || ''))) return 'Este CRECI já tem cadastro de líder.';
      if (f.id === 'agencia' && LS.dig(v).length < 3) return 'Informe a agência com 3 ou 4 números.';
      if (f.id === 'conta' && LS.dig(v).length < 4) return 'Informe a conta com o dígito.';
      if (textoLongo.includes(f.id) && t.length > 800) return 'Limite de 800 caracteres.';
      return '';
    });
  const completa = (i, d, usado, defs) => !Object.keys(etapa(i, d, usado, defs)).length;
  // Etapa só de campos opcionais ou condicionais (ex.: Bancários): vazia ela passa na validação, mas só conta como feita depois de salva.
  const soOpcional = i => campos(i).every(f => f.req === false || !!f.se);
  // Conta cadastrada depois do envio: aqui os campos são obrigatórios (o Pix não).
  const conta = d => etapa(D.etapas.findIndex(e => e.slug === 'bancarios'), d, undefined, D.CONTA.campos);
  const aceite = d => LS.campos.validar(D.aceites, d);
  return Object.freeze({ campos, camposCreci, etapa, completa, soOpcional, conta, aceite });
})();
