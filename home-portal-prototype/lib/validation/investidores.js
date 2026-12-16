/* Investidores de Leilão · validação das 5 etapas (v3). A etapa 5 (bancários) é opcional:
   só é validada quando o investidor escolheu "QUERO PREENCHER AGORA" no Cód. 2 (bancarios_opcao = 'preencher'). */
window.ValidacaoInvestidores = (() => {
  const D = window.InvestidoresDados;
  const campos = i => D.etapas[i].secoes.flatMap(s => s.campos);
  // O botão "Todas" seleciona as cidades da lista. As opções especiais contam como escolhas individuais.
  const cidadesOk = (v, opcoes = D.cidades) => Array.isArray(v) && v.length > 0 && new Set(v).size === v.length &&
    v.every(c => opcoes.includes(c)) && (v.length <= 3 || (v.length === D.cidades.length && D.cidades.every(c => v.includes(c))));
  const etapa = (i, d, usado = () => false) => {
    if (i === D.OPCIONAL && d.bancarios_opcao !== 'preencher') return {};
    const e = LS.campos.validar(campos(i), d, (f, v, all) => {
      if (f.id === 'cpf' && usado(LS.dig(v))) return 'Este CPF já tem cadastro de investidor.';
      if (f.id === 'email_confirmacao' && v.trim().toLowerCase() !== String(all.email || '').trim().toLowerCase()) return 'Os e-mails precisam ser iguais.';
      if (f.id === 'nome_completo' && String(v).trim().split(/\s+/).length < 2) return 'Informe nome e sobrenome.';
      if (f.id === 'data_nascimento' && LS.valido.data(v) && idade(v) < 18) return 'O investidor precisa ter 18 anos ou mais.';
      if (f.id === 'cidades_investimento' && !cidadesOk(v, f.opcoes)) return 'Escolha de 1 a 3 cidades ou todas.';
      if (f.id === 'imovel_outro_corretor' && v.length > 800) return 'Limite de 800 caracteres.';
      return '';
    });
    if (i === 2) {
      const selecao = d.cidades_compra || [];
      if (!Array.isArray(selecao) || selecao.some(cidade => !D.opcoesCompra(d).includes(cidade)) ||
        (D.compraEmQualquerCidade(d) && selecao.length > 1) ||
        (!D.compraEmQualquerCidade(d) && !D.cidadesCompra(d).length)) {
        e.cidades_compra = 'Escolha ou digite uma cidade de compra, ou marque “Qualquer cidade”.';
      }
    }
    // Compra com até 3 parceiros exige ler o Cód. 3 ("Entendi como funciona a parceria").
    if (i === 3 && (d.formas_compra || []).includes(D.PARCEIROS) && !d.parceria_entendida && !e.formas_compra)
      e.formas_compra = 'Leia como funciona a compra com até 3 parceiros (Cód. 3).';
    return e;
  };
  const idade = v => {
    const [dd, mm, aa] = String(v).split('/').map(Number), hoje = new Date();
    return hoje.getFullYear() - aa - (hoje.getMonth() + 1 < mm || (hoje.getMonth() + 1 === mm && hoje.getDate() < dd) ? 1 : 0);
  };
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  const aceites = d => LS.campos.validar(D.aceites, d);
  return { campos, etapa, completa, aceites, cidadesOk };
})();
