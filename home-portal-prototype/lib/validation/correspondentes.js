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
      case 'cpf_cnpj':
      case 'cnpj': return usado(LS.dig(v)) ? 'Este CPF/CNPJ já está cadastrado na rede.' : '';
      case 'chave_pix': return ''; // chave Pix livre no modelo padrão: o tipo antigo (tipo_chave_pix) não vale mais
      default: return '';
    }
  };
  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado) => LS.campos.validar(campos(i), d, extra(usado));
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D().aceitesEnvio, d);
  // Chave Pix livre no modelo padrão: sem máscara, mesmo em rascunhos antigos com tipo_chave_pix guardado.
  const mascaraPix = () => '';
  return Object.freeze({ etapa, completa, aceites, campos, mascaraPix });
})();
