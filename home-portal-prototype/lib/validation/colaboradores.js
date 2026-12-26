/* Colaboradores da Rede (v8) · validações próprias do módulo.
   As comuns (obrigatório, CPF, CNPJ, telefone, data, e-mail) já ficam no kit: LS.campos.validar.
   No sistema real o backend repete todas as validações. */
window.ValidacaoColaboradores = (() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const minusculo = v => String(v || '').trim().toLowerCase();
  const semAcento = v => minusculo(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // dd/mm/aaaa → aaaammdd, para comparar datas.
  const ordem = data => LS.dig(data).replace(/^(\d{2})(\d{2})(\d{4})$/, '$3$2$1');
  // O que o documento proíbe no bônus: valor fixo mensal, 13º, férias, horas ou presença. "Entregar em 24 horas" pode.
  const PROIBIDO_NO_BONUS = /\b(13[oº°]|13 salario|decimo terceiro|ferias|presenca|valor fixo|fixo mensal|mensal fixo|por horas?|horas? extras?|horas trabalhadas|salario)/;

  // usado(campo, valor) → string com código COL-0000 ou booleano quando outro colaborador já usa o dado.
  const textoDup = res => (typeof res === 'string' && res ? ' (' + res + ')' : '');
  const extra = usado => (campo, valor, d) => {
    if (campo.id === 'nome_completo' && String(valor).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
    if (campo.id === 'nome_convite' && String(valor).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
    if (campo.id === 'cpf') {
      const dup = usado('cpf', valor);
      if (dup) return 'Este CPF já está cadastrado neste módulo' + textoDup(dup) + '.';
    }
    if (campo.id === 'cnpj') {
      const dup = usado('cnpj', valor);
      if (dup) return 'Este CNPJ já está cadastrado neste módulo' + textoDup(dup) + '.';
    }
    if (campo.id === 'email') {
      const dup = usado('email', valor);
      if (dup) return 'Este e-mail já está cadastrado neste módulo' + textoDup(dup) + '.';
    }
    if (campo.id === 'confirmacao_email' && minusculo(valor) !== minusculo(d.email)) return 'Tem que ser igual ao e-mail.';
    if (campo.id === 'data_termino' && LS.valido.data(d.data_inicio) && ordem(valor) <= ordem(d.data_inicio)) {
      return 'O término tem que ser depois do início.';
    }
    return '';
  };

  const campos = (i, opcoes = {}) => {
    const lista = D.etapas[i].secoes.flatMap(s => s.campos);
    return opcoes.convite ? lista.filter(c => !c.adm) : lista;
  };
  const etapa = (i, d, usado = () => false, opcoes = {}) => LS.campos.validar(campos(i, opcoes), d, extra(usado));
  const completa = (i, d, opcoes = {}) => !Object.keys(etapa(i, d, () => false, opcoes)).length;
  const contrato = d => LS.campos.validar(D.camposContrato, d, extra(() => false));
  const convite = (d, usado = () => false) => LS.campos.validar(D.camposConvite, d, (campo, valor, dados) => {
    if (campo.id === 'nome_convite' && String(valor).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
    if (campo.id === 'email_convite') {
      const dup = usado('email', valor);
      if (dup) return 'Este e-mail já está cadastrado neste módulo' + textoDup(dup) + '.';
    }
    return '';
  });

  // Linhas de P6 e P7. Devolve { 'nome_3': 'Preencha este campo.' }: coluna + número da linha.
  const itens = (tipo, lista) => {
    const erros = {};
    for (const item of lista) {
      const anotar = (coluna, texto) => {
        erros[coluna + '_' + item.k] = texto;
      };
      for (const coluna of D.TABELAS[tipo].colunas) {
        if (!coluna.leitura && LS.vazio(item[coluna.id])) anotar(coluna.id, 'Preencha este campo.');
      }
      if (item.valor && !Number(LS.dig(item.valor))) anotar('valor', 'Informe um valor maior que zero.');
      if (tipo !== 'premios') continue;
      for (const coluna of ['nome', 'resultado']) {
        if (PROIBIDO_NO_BONUS.test(semAcento(item[coluna]))) anotar(coluna, 'Bônus não pode ser fixo, 13º, férias, horas ou presença.');
      }
    }
    return erros;
  };

  return Object.freeze({ campos, etapa, completa, contrato, convite, itens });
})();
