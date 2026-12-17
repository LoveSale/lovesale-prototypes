/* Advogados · validações próprias do módulo (equivale a lib/validation/advogados.ts).
   As comuns (obrigatório, CPF, telefone, data, e-mail, máximo de opções, "marque todas") ficam no kit. */
window.ValidacaoAdvogados = (() => {
  'use strict';
  const D = () => window.AdvogadosDados;
  const anoAtual = () => new Date().getFullYear();
  const anoDe = v => {
    const m = /^\d{2}\/\d{2}\/(\d{4})$/.exec(String(v || ''));
    return m ? +m[1] : 0;
  };
  // usado(tipo, valor, d) → true quando CPF ou OAB já estão em outro cadastro
  const extra = usado => (f, v, d) => {
    switch (f.id) {
      case 'nome': return String(v).trim().split(/\s+/).length < 2 ? 'Informe nome e sobrenome.' : '';
      case 'data_nascimento': {
        if (!LS.valido.data(v)) return '';
        const idade = LS.valido.idade(v);
        if (idade < 0) return 'A data de nascimento não pode estar no futuro.';
        if (idade > 120) return 'Data de nascimento inválida.';
        return idade < 18 ? 'É necessário ter 18 anos ou mais.' : '';
      }
      case 'cpf': return usado('cpf', LS.dig(v), d) ? 'Este CPF já está cadastrado na rede.' : '';
      case 'oab_numero': return LS.dig(v).length < 3 ? 'Número da OAB incompleto.' : usado('oab', LS.dig(v), d) ? 'Esta OAB já está cadastrada na rede.' : '';
      case 'tempo_oab': return /^\d+$/.test(String(v || '')) ? '' : 'Informe apenas números.';
      case 'graduacao_ano': {
        const txt = String(v || '');
        if (!/^\d{4}$/.test(txt)) return 'Informe o ano com 4 números.';
        const ano = +txt;
        const maximo = anoAtual();
        if (ano < 1950 || ano > maximo) return 'Ano inválido. Informe um ano entre 1950 e ' + maximo + '.';
        const nascimento = anoDe(d.data_nascimento);
        if (nascimento && ano < nascimento + 17) return 'O ano de conclusão precisa ser compatível com a data de nascimento.';
        return '';
      }
      default: return '';
    }
  };
  const campos = i => D().etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado, basicoEnviado = false) => {
    const definicoes = campos(i);
    if (i !== 0) return LS.campos.validar(definicoes, d, extra(usado));

    const autorizaConsulta = D().ACEITE_CONSULTA_CADASTRAL;
    const marcados = Array.isArray(d.aceites) ? d.aceites : [];
    // Cadastros já enviados seguem com as autorizações vigentes no envio.
    const camposBasico = definicoes.map(f => {
      if (f.id !== 'aceites' || !basicoEnviado || marcados.includes(autorizaConsulta)) return f;
      return { ...f, opcoes: f.opcoes.filter(opcao => opcao !== autorizaConsulta) };
    });
    const opcoes = camposBasico.find(f => f.id === 'aceites').opcoes;
    const aceites = opcoes.filter(opcao => marcados.includes(opcao));
    return LS.campos.validar(camposBasico, { ...d, aceites }, extra(usado));
  };
  const completa = (i, d, usado, basicoEnviado) => !Object.keys(etapa(i, d, usado, basicoEnviado)).length;
  return Object.freeze({ etapa, completa, campos });
})();
