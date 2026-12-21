/* Compradores · validações próprias do módulo (as comuns ficam em LS.campos.validar).
   Usado pela tela do comprador e pelas regras (lib/api/compradores.js), que conferem de novo antes de gravar. */
(() => {
  'use strict';

  const LS = window.LS;
  const C = LS.campos;
  const D = () => window.CompradoresDados;

  const centavos = v => Number(LS.dig(v) || 0);
  const lista = v =>
    String(v || '')
      .split(/[,;]/)
      .map(x => x.trim())
      .filter(Boolean);
  // dd/mm/aaaa → Date (meia-noite) ou null
  const data = v => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v || ''));
    if (!m) return null;
    const dt = new Date(+m[3], +m[2] - 1, +m[1]);
    return dt.getDate() === +m[1] && dt.getMonth() === +m[2] - 1 ? dt : null;
  };
  const hojeZero = () => {
    const h = new Date();
    return new Date(h.getFullYear(), h.getMonth(), h.getDate());
  };

  // Regras do campo, além das do kit. outroComCpf(cpf) → true quando o CPF já está em outro comprador.
  function extra(f, v, d, { outroComCpf } = {}) {
    if (f.id === 'lembrar_data') {
      const dt = data(v);
      if (!dt) return 'Data inválida.';
      if (dt < hojeZero()) return 'Escolha hoje ou uma data futura.';
    }
    if ((f.id === 'cidades_interesse' || f.id === 'bairros') && lista(v).length > 3) return 'Informe no máximo 3, separados por vírgula.';
    if (f.id === 'valor_ate' && centavos(d.valor_de) && centavos(v) < centavos(d.valor_de)) return 'O valor "até" precisa ser maior que o valor "de".';
    if (f.id === 'cpf' && outroComCpf && outroComCpf(v)) return 'Este CPF já está em outro cadastro de comprador. Fale com o seu corretor.';
    return '';
  }

  const validar = (slug, d, opcoes = {}) => C.validar(D().camposDe(slug), d || {}, (f, v, dd) => extra(f, v, dd, opcoes));
  const completo = (slug, d, opcoes) => !Object.keys(validar(slug, d, opcoes)).length;

  window.ValidacaoCompradores = Object.freeze({ validar, completo, lista, data, centavos });
})();
