/* Escreventes de Cartório · validações próprias do módulo (equivale a lib/validation/<modulo>.ts no projeto oficial).
   As comuns (obrigatório, CPF, CEP, telefone, data, e-mail) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoEscreventes = (() => {
  'use strict';

  const D = () => window.EscreventesDados;
  const minusculo = v => String(v || '').trim().toLowerCase();
  const NOMES = ['nome_completo', 'tabeliao_responsavel', 'ref1_nome', 'ref2_nome'];

  // usado(cpf) → true quando o CPF já está em outro cadastro deste módulo.
  const extra = usado => (campo, valor, d) => {
    if (NOMES.includes(campo.id) && String(valor).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
    if (campo.id === 'data_nascimento' && LS.valido.idade(valor) < 18) return 'É necessário ter 18 anos ou mais.';
    if (campo.id === 'cpf' && usado(LS.dig(valor))) return 'Este CPF já está cadastrado neste módulo.';
    if (campo.id === 'confirmacao_email' && minusculo(valor) !== minusculo(d.email)) return 'O e-mail precisa ser igual ao da sua conta.';
    if (['ref1_zap', 'ref2_zap'].includes(campo.id) && LS.dig(valor) === LS.dig(d.whatsapp)) return 'Informe o Zap da outra pessoa, não o seu.';
    if (campo.id === 'ref2_zap' && LS.dig(valor) === LS.dig(d.ref1_zap)) return 'As duas referências precisam ser pessoas diferentes.';
    // A conta é sempre do próprio escrevente.
    if (campo.id === 'titular_conta' && valor !== d.nome_completo) return 'A conta tem que estar no seu nome.';
    if (campo.id === 'cpf_titular' && LS.dig(valor) !== LS.dig(d.cpf)) return 'A conta tem que estar no seu CPF.';
    return '';
  };

  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado = () => false) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);
  // Indicação que chega do módulo de indicações: nome, WhatsApp e quem indicou.
  const indicacao = d => {
    const e = {};
    if (String(d.nome_completo || '').trim().split(/\s+/).length < 2) e.nome_completo = 'Informe nome e sobrenome.';
    if (!LS.valido.tel(d.whatsapp)) e.whatsapp = 'Informe um DDD válido e o número completo.';
    if (LS.vazio(d.quem_indicou)) e.quem_indicou = 'Informe quem indicou.';
    return e;
  };

  return Object.freeze({ campos, etapa, completa, aceites, indicacao });
})();
