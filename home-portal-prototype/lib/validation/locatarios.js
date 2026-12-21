/* Locatários · validações das seis etapas, usadas na interface e na API de demonstração. */
window.ValidacaoLocatarios = (() => {
  const D = window.LocatariosDados, K = window.LocatariosCampos;
  const campos = i => D.etapas[i].secoes.flatMap(s => s.campos);
  const etapa = (i, d, usado = () => false) => {
    const erros = LS.campos.validar(campos(i), d, (f, v) => {
      if (['select', 'chips', 'multi', 'bool'].includes(f.tipo)) {
        const ops = LS.campos.ops(f, d), valores = Array.isArray(v) ? v : [v];
        if (valores.some(x => !ops.includes(x)))
          return 'Escolha uma opção da lista.';
      }
      if (f.id === 'cpf' && usado(LS.dig(v)))
        return 'RL-04 · CPF já cadastrado.';
      if (f.id === 'nome_completo' && v.trim().split(/\s+/).length < 2)
        return 'Informe nome e sobrenome.';
      if (f.id === 'data_nascimento') {
        const [dia, mes, ano] = v.split('/').map(Number), hoje = new Date(), nascimento = new Date(ano + 18, mes - 1, dia);
        if (nascimento > hoje)
          return 'É necessário ter pelo menos 18 anos.';
      }
      if (f.id === 'valor_total_max' && !K.centavos(v))
        return 'Informe um valor maior que zero.';
      if (f.id === 'fiador_cpf' && LS.dig(v) === LS.dig(d.cpf))
        return 'Informe o CPF do fiador, diferente do locatário.';
      if (f.id === 'motivo_mudanca' && v.split('\n').length > 3)
        return 'Informe o motivo em até três linhas.';
      return '';
    });
    // A renda saiu do básico unificado (18/12/2026) e fica na etapa Imóvel.
    if (D.etapas[i].slug === 'imovel' && !K.renda(d))
      erros.renda_bruta_marido = 'RL-08 · Informe pelo menos uma renda maior que zero.';
    const bairros = [1, 2, 3].map(n => d['bairro_' + n] === 'Outro' ? d['bairro_' + n + '_outro'] : d['bairro_' + n]);
    if (i === 1 && bairros.every(Boolean) && new Set(bairros.map(x => x.trim().toLowerCase())).size !== 3) {
      erros.bairro_3 = 'Informe três bairros diferentes.';
    }
    return erros;
  };
  const completa = (i, d, usado) => !Object.keys(etapa(i, d, usado)).length;
  return { campos, etapa, completa };
})();
