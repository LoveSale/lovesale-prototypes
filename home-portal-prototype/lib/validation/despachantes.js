/* Despachante Imobiliário · validações próprias do módulo (equivale a lib/validation/<modulo>.ts no projeto oficial).
   As comuns (obrigatório, CPF, CEP, telefone, data, e-mail) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoDespachantes = (() => {
  'use strict';

  const D = () => window.DespachantesDados;
  const JA_CADASTRADO = 'Este CPF já está cadastrado na Rede Love Sale.';
  const doisNomes = v => String(v || '').trim().split(/\s+/).length >= 2;

  // usado(cpf) → true quando o CPF já está em outro cadastro da rede.
  const extra = usado => (campo, valor) => {
    if (['nome_completo', 'favorecido_nome', 'ind_nome'].includes(campo.id) && !doisNomes(valor)) return 'Informe nome e sobrenome.';
    if (campo.id === 'data_nascimento' && LS.valido.idade(valor) < 18) return 'É necessário ter 18 anos ou mais.';
    if (campo.id === 'cpf' && usado(LS.dig(valor))) return JA_CADASTRADO;
    return '';
  };
  const nenhum = () => false;

  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado = nenhum) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  // Conta cadastrada depois do envio.
  const conta = d => LS.campos.validar(D().CONTA.campos, d, extra(nenhum));
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);
  const indicacao = d => LS.campos.validar(D().camposIndicacao, d, extra(nenhum));
  // Dados da linha que a ADM corrige no botão Editar.
  const linha = d => {
    const e = {};
    if (!doisNomes(d.nome_completo)) e.nome_completo = 'Informe nome e sobrenome.';
    if (!LS.valido.tel(d.whatsapp)) e.whatsapp = 'Informe um DDD válido e o número completo.';
    if (LS.vazio(d.estado)) e.estado = 'Escolha uma opção.';
    if (LS.vazio(d.cidade)) e.cidade = 'Escolha uma opção.';
    return e;
  };
  // Texto de até 5 linhas (nota da ADM).
  const nota = texto => {
    if (!String(texto || '').trim()) return 'Escreva a nota.';
    return String(texto).trim().split('\n').length > 5 ? 'Use até 5 linhas.' : '';
  };

  return Object.freeze({ JA_CADASTRADO, campos, etapa, completa, conta, aceites, indicacao, linha, nota });
})();
