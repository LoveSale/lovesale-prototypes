/* Correspondentes Bancários · validações próprias do módulo (equivale a lib/validation/correspondentes.ts).
   As validações comuns (obrigatório, CPF, CNPJ, CEP, telefone, data, e-mail) ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoCorrespondentes = (() => {
  'use strict';
  const D = () => window.CorrespondentesDados;
  // usado(doc) → true quando o CPF/CNPJ já está em outro cadastro
  const extra = usado => (f, v, d) => {
    switch (f.id) {
      case 'nome_completo': return String(v).trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : '';
      case 'data_nascimento': return LS.valido.idade(v) < 18 ? 'É necessário ter 18 anos ou mais.' : '';
      case 'cpf_cnpj': return usado(LS.dig(v)) ? 'Este CPF/CNPJ já está cadastrado na rede.' : '';
      case 'chave_pix': {
        const t = d.tipo_chave_pix;
        const ok = t === 'CPF' ? LS.valido.cpf(v) : t === 'CNPJ' ? LS.valido.cnpj(v) : t === 'Telefone' ? LS.valido.tel(v) : t === 'E-mail' ? LS.valido.email(v) : /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
        return ok ? '' : 'Chave Pix inválida para o tipo escolhido.';
      }
      default: return '';
    }
  };
  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);
  // máscara da chave Pix conforme o tipo
  const mascaraPix = d => ({ CPF: 'cpf', CNPJ: 'cnpj', Telefone: 'tel' })[d.tipo_chave_pix] || '';
  return Object.freeze({ etapa, completa, aceites, campos, mascaraPix });
})();
