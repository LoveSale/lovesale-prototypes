/* Fotógrafos · validações próprias do módulo (equivale a lib/validation/fotografos.ts).
   As comuns (obrigatório, CPF/CNPJ, telefone, data, e-mail, máximo de opções, "marque todas") ficam no kit.
   Preços e portfólio se validam no próprio tipo de campo (precos.js e portfolio.js). */
window.ValidacaoFotografos = (() => {
  'use strict';
  const D = () => window.FotografosDados;
  // usado(cpfOuCnpj) → true quando o documento já está em outro cadastro
  const extra = usado => (f, v, d) => {
    switch (f.id) {
      case 'nome_completo': return String(v).trim().split(/\s+/).length < 2 ? 'Escreva nome e sobrenome.' : '';
      case 'data_nascimento': return LS.valido.idade(v) < 18 ? 'É necessário ter 18 anos ou mais.' : '';
      case 'cpf_cnpj': return usado(LS.dig(v)) ? 'Este CPF/CNPJ já tem cadastro na rede.' : '';
      case 'whatsapp': return LS.dig(v).length !== 11 ? 'Use o DDD e os 9 números do celular.' : '';
      case 'favorecido_cpf_cnpj': { const n = LS.dig(v); return n.length === 11 ? (LS.valido.cpf(n) ? '' : 'CPF inválido.') : n.length === 14 ? (LS.valido.cnpj(n) ? '' : 'CNPJ inválido.') : 'Informe um CPF ou CNPJ válido.'; }
      case 'chave_pix': {
        const k = String(v).trim();
        if (d.tipo_chave_pix === 'E-mail') return LS.valido.email(k) ? '' : 'E-mail inválido.';
        if (d.tipo_chave_pix === 'Telefone') return LS.dig(k).length < 10 ? 'Telefone incompleto.' : '';
        if (d.tipo_chave_pix === 'Aleatória') return k.replace(/[^0-9a-f]/gi, '').length !== 32 ? 'A chave aleatória tem 32 letras e números.' : '';
        return '';
      }
      case 'numero_sisant': return /^PP-\d{5,}$/i.test(String(v).trim()) ? '' : 'Use o formato PP- seguido dos números (ex.: PP-123456).';
      case 'valor_deslocamento': return LS.dig(v) > 0 ? '' : 'Informe um valor maior que zero.';
      case 'aceita_indicacoes': return v === 'Não' ? 'Sem aceitar as indicações, o contrato fica bloqueado.' : '';
      case 'aceita_taxa_10': return v === 'Não' ? 'Sem aceitar a taxa de 10%, o contrato fica bloqueado.' : '';
      default: return '';
    }
  };
  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  // anexos das etapas 1 a 7 que estão faltando (a etapa 8 só confere)
  const anexos = d => D().etapas.slice(0, D().ANEXOS_I).flatMap((e, i) => e.secoes.flatMap(s => s.campos).filter(f => ['upload', 'portfolio'].includes(f.tipo) && LS.campos.visivel(f, d)).map(f => ({ f, i })));
  const anexosPendentes = d => anexos(d).filter(({ f }) => LS.vazio(d[f.id]));
  const etapa = (i, d, usado) => {
    if (i === D().ANEXOS_I) { const p = anexosPendentes(d); return p.length ? { anexos: 'Falta anexar: ' + p.map(({ f, i: k }) => f.l + ' (etapa ' + (k + 1) + ')').join(', ') + '. Volte à etapa de origem para anexar.' } : {}; }
    return LS.campos.validar(campos(i), d, extra(usado));
  };
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  // contrato bloqueado: sem SIM para as indicações e para a taxa de 10%
  const contratoBloqueado = d => d.aceita_indicacoes === 'Não' || (d.aceita_indicacoes === 'Sim' && d.aceita_taxa_10 === 'Não');
  const droneSemSisant = d => (d.servicos || []).includes('Drone') && !(d.drone_sisant === 'Sim' && String(d.numero_sisant || '').trim());
  return Object.freeze({ etapa, completa, campos, anexos, anexosPendentes, contratoBloqueado, droneSemSisant });
})();
