/* Starter · validações próprias do módulo (equivale a lib/validation/<modulo>.ts no projeto oficial).
   As validações comuns (obrigatório, CPF, CEP, telefone, data, e-mail) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoExemplo = (() => {
  'use strict';

  const D = () => window.ExemploDados;

  // usado(cpf) → true quando o CPF já está em outro cadastro deste módulo.
  const extra = usado => (campo, valor) => {
    if (campo.id === 'nome_completo' && String(valor).trim().split(/\s+/).length < 2) {
      return 'Informe nome e sobrenome.';
    }
    if (campo.id === 'data_nascimento' && LS.valido.idade(valor) < 18) {
      return 'É necessário ter 18 anos ou mais.';
    }
    if (campo.id === 'cpf' && usado(LS.dig(valor))) {
      return 'Este CPF já está cadastrado neste módulo.';
    }
    return '';
  };

  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado = () => false) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);

  return Object.freeze({ campos, etapa, completa, aceites });
})();
