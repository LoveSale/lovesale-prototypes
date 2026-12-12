/* Fotógrafos · campo "preços por categoria de imóvel" (tipo precos-fot, registrado no kit em LS.campos.tipos).
   Regra aprovada: duas categorias fixas, sem criar nem remover linhas.
   - Kitnets, salas livings e studios: preço do imóvel inteiro.
   - Imóvel com dormitórios: preço por CADA dormitório.
   Colunas = serviços marcados na etapa 4 (Fotos, Vídeo, Drone) + Combo opcional quando os três estão marcados.
   Exemplos de 1 e 3 dormitórios calculados enquanto a pessoa digita. O contrato usa exatamente estes valores. */
(() => {
  'use strict';
  const esc = LS.esc;
  const SERV = [
    ['fotos', 'Fotos', 'Fotografia'],
    ['video', 'Vídeo', 'Vídeo'],
    ['drone', 'Drone', 'Drone'],
    ['combo', 'Combo', 'Combo']
  ];
  const colunas = d =>
    SERV.filter(([id, , s]) => (id === 'combo' ? ['Fotografia', 'Vídeo', 'Drone'].every(x => (d.servicos || []).includes(x)) : (d.servicos || []).includes(s)));
  const vazia = tipo => ({ tipo, fotos: '', video: '', drone: '', combo: '' });
  const linhas = d => {
    const l = Array.isArray(d.precos_categorias) ? d.precos_categorias : [];
    return [
      { ...vazia('kit'), ...(l.find(x => x.tipo === 'kit') || {}) },
      { ...vazia('dorm'), ...(l.find(x => x.tipo === 'dorm') || {}) }
    ];
  };
  const centavos = v => Number(LS.dig(v)) || 0;
  const moeda = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const nomeCategoria = l => (l.tipo === 'kit' ? 'Kitnet, sala living ou studio' : 'Imóvel com dormitórios (valor por cada dormitório)');
  const erro = d => {
    const cols = colunas(d);
    if (!cols.length) return 'Marque os serviços na etapa 4 · Habilidades.';
    return linhas(d).some(l => cols.some(([id]) => id !== 'combo' && centavos(l[id]) <= 0)) ? 'Preencha os preços dos serviços de cada categoria.' : '';
  };
  const exemplos = d => {
    const l = linhas(d)[1],
      cols = colunas(d);
    return [1, 3]
      .map(
        n =>
          '<div class="fot-preco-exemplo"><b>Imóvel com ' +
          n +
          (n === 1 ? ' dormitório' : ' dormitórios') +
          '</b><div class="fot-preco-exemplo-valores">' +
          cols
            .map(([id, nome]) => '<span>' + esc(nome) + '<strong>' + (centavos(l[id]) > 0 ? esc(moeda(centavos(l[id]) * n)) : '—') + '</strong></span>')
            .join('') +
          '</div></div>'
      )
      .join('');
  };
  // texto usado no resumo, na ficha e no contrato
  const texto = d => {
    const cols = colunas(d);
    return linhas(d).map(
      l =>
        nomeCategoria(l) +
        ': ' +
        cols
          .filter(([id]) => id !== 'combo' || centavos(l[id]) > 0)
          .map(
            ([id, nome]) =>
              (id === 'combo' ? 'Combo (foto + vídeo + drone)' : nome) +
              ': ' +
              (l[id] || 'Não informado') +
              (l.tipo === 'dorm' ? ' por dormitório' : ' por imóvel')
          )
          .join(', ')
    );
  };

  LS.campos.tipos['precos-fot'] = {
    html(f, d, erros) {
      const cols = colunas(d),
        err = erros[f.id];
      if (!cols.length)
        return '<div class="campo campo-cheio"><div class="aviso">Marque os serviços na etapa 4 · Habilidades para informar os preços.</div></div>';
      const cab = ([id, nome]) =>
        id === 'combo'
          ? '<th class="fot-combo-col"><span class="fot-combo-tag" tabindex="0" aria-label="Combo opcional: foto + vídeo + drone">🎁 Combo (opcional)<span class="fot-combo-tooltip" role="tooltip">Foto + vídeo + drone</span></span></th>'
          : '<th>' + esc(nome) + ' *</th>';
      const cat = l =>
        '<div class="fot-cat-linha"><b>' +
        (l.tipo === 'kit' ? 'Kitnets, salas livings e studios' : 'Imóvel com dormitórios') +
        '</b></div><small>' +
        (l.tipo === 'kit' ? 'Valor do imóvel inteiro' : 'Valor por CADA dormitório') +
        '</small>';
      return (
        '<div class="campo' +
        (err ? ' tem-erro' : '') +
        ' campo-cheio"><div class="fot-precos-wrap"><table class="fot-precos"><thead><tr><th>Categoria do imóvel</th>' +
        cols.map(cab).join('') +
        '</tr></thead><tbody>' +
        linhas(d)
          .map(
            (l, i) =>
              '<tr><td>' +
              cat(l) +
              '</td>' +
              cols
                .map(
                  ([id, nome]) =>
                    '<td' +
                    (id === 'combo' ? ' class="fot-combo-col"' : '') +
                    '><input class="inp ' +
                    (l[id] ? 'ok' : 'vazio') +
                    '" inputmode="numeric" data-preco="' +
                    id +
                    '" data-i="' +
                    i +
                    '" value="' +
                    esc(l[id]) +
                    '" placeholder="' +
                    LS.exemplos.moeda +
                    '" aria-label="' +
                    esc(nome + ' · ' + nomeCategoria(l)) +
                    '"><small>' +
                    (l.tipo === 'kit' ? 'Por imóvel' : 'Por cada dormitório') +
                    '</small></td>'
                )
                .join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div><div class="fot-preco-exemplos"><strong>💡 Entenda como será calculado</strong><p>Para imóveis com dormitórios, o preço de cada serviço é multiplicado pelo número de dormitórios. Veja abaixo os exemplos com os valores que você informou.</p><div class="fot-preco-exemplo-grid" data-preco-exemplos>' +
        exemplos(d) +
        '</div></div>' +
        (err ? '<div class="erro">' + esc(err) + '</div>' : '') +
        '</div>'
      );
    },
    valor: (f, v, d) => (colunas(d).length ? texto(d).map(esc).join('<br>') : '<span class="fc-vazio">Não preenchido</span>'),
    validar: (f, d) => erro(d)
  };

  // digitação nos preços: máscara de moeda, salva e atualiza os exemplos sem redesenhar a tela
  let obter = () => null,
    salvar = () => {};
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (!el.dataset || !el.dataset.preco) return;
    const d = obter();
    if (!d) return;
    const ls = linhas(d),
      l = ls[+el.dataset.i];
    if (!l) return;
    l[el.dataset.preco] = el.value ? LS.mascara('moeda', el.value) : '';
    el.value = l[el.dataset.preco];
    el.classList.toggle('ok', !!el.value);
    el.classList.toggle('vazio', !el.value);
    d.precos_categorias = ls;
    const ex = document.querySelector('[data-preco-exemplos]');
    if (ex) ex.innerHTML = exemplos(d);
    const c = el.closest('.campo');
    c?.classList.remove('tem-erro');
    c?.querySelector(':scope > .erro')?.remove();
    salvar();
  });

  window.FotografosPrecos = Object.freeze({
    ligar: (fnObter, fnSalvar) => {
      obter = fnObter;
      salvar = fnSalvar;
    },
    colunas,
    linhas,
    texto,
    erro,
    moeda,
    centavos,
    // dados de teste: preenche só o que está vazio
    preencher: d => {
      const ls = linhas(d);
      ls.forEach((l, i) =>
        colunas(d).forEach(([id], j) => {
          if (!l[id]) l[id] = moeda((100 + i * 50 + j * 100) * 100);
        })
      );
      d.precos_categorias = ls;
    }
  });
})();
