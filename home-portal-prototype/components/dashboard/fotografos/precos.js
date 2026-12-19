/* Fotógrafos · campo "preços por categoria de imóvel" (tipo precos-fot, registrado no kit em LS.campos.tipos).
   Categorias (pedido do Roberto, 16/12/2026), todas com preço do imóvel inteiro:
   - Kitnets, salas livings e studios;
   - Imóveis com 1, 2 e 3 dormitórios;
   - Imóvel com (X) dormitórios: opcional; o fotógrafo escolhe a quantidade (4 a 10) e, escolhida, os preços ficam obrigatórios.
   Cadastros antigos com a categoria única "por dormitório" (tipo dorm) não são convertidos: a etapa pede os preços novos.
   Colunas = serviços marcados na etapa 4 (Fotos, Vídeo, Drone) + Combo opcional quando os três estão marcados.
   O contrato usa exatamente estes valores. */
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
  // Categorias na ordem da tabela. dx = "Imóvel com (X) dormitórios", com a quantidade em "quartos".
  const CATEGORIAS = [
    ['kit', 'Kitnets, salas livings e studios'],
    ['d1', 'Imóveis com 1 dormitório'],
    ['d2', 'Imóveis com 2 dormitórios'],
    ['d3', 'Imóveis com 3 dormitórios'],
    ['dx', 'Imóvel com (X) dormitórios']
  ];
  const QUARTOS_X = [4, 5, 6, 7, 8, 9, 10];
  const linhas = d => {
    const l = Array.isArray(d.precos_categorias) ? d.precos_categorias : [];
    return CATEGORIAS.map(([tipo]) => ({ ...vazia(tipo), ...(tipo === 'dx' ? { quartos: '' } : {}), ...(l.find(x => x.tipo === tipo) || {}) }));
  };
  // A linha (X) só entra na validação, no resumo e no contrato depois que o fotógrafo escolhe a quantidade.
  const usada = l => l.tipo !== 'dx' || !!l.quartos;
  const centavos = v => Number(LS.dig(v)) || 0;
  const moeda = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const nomeCategoria = l => {
    if (l.tipo === 'kit') return 'Kitnet, sala living ou studio';
    if (l.tipo === 'dx') return 'Imóvel com ' + (l.quartos || 'X') + ' dormitórios';
    return (CATEGORIAS.find(([tipo]) => tipo === l.tipo) || [, 'Imóvel'])[1].replace('Imóveis', 'Imóvel');
  };
  const erro = d => {
    const cols = colunas(d);
    if (!cols.length) return 'Marque os serviços na etapa 4 · Habilidades.';
    return linhas(d).filter(usada).some(l => cols.some(([id]) => id !== 'combo' && centavos(l[id]) <= 0))
      ? 'Preencha os preços dos serviços de cada categoria.'
      : '';
  };
  // texto usado no resumo, na ficha e no contrato
  const texto = d => {
    const cols = colunas(d);
    return linhas(d).filter(usada).map(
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
              ' por imóvel'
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
      // A linha (X) mostra a quantidade escolhida no título (ex.: "Imóvel com 5 dormitórios"), como no resumo e no contrato.
      const titulo = l =>
        l.tipo === 'dx'
          ? l.quartos
            ? nomeCategoria(l)
            : 'Imóvel com (X) dormitórios'
          : (CATEGORIAS.find(([tipo]) => tipo === l.tipo) || [, ''])[1];
      // Linha (X): o fotógrafo escolhe a quantidade de dormitórios; sem escolha, a linha é opcional.
      const quartos = (l, i) =>
        '<label class="fot-quartos">Quantos dormitórios? <select class="inp ' +
        (l.quartos ? 'ok' : 'vazio') +
        '" data-quartos="' +
        i +
        '" aria-label="Quantidade de dormitórios"><option value="">Escolha</option>' +
        QUARTOS_X.map(n => '<option value="' + n + '"' + (String(l.quartos) === String(n) ? ' selected' : '') + '>' + n + ' dormitórios</option>').join('') +
        '</select></label>';
      const cat = (l, i) =>
        '<div class="fot-cat-linha"><b>' +
        esc(titulo(l)) +
        '</b></div>' +
        (l.tipo === 'dx' ? quartos(l, i) + '<small>Opcional · escolha a quantidade para informar os preços</small>' : '<small>Valor do imóvel inteiro</small>');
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
              cat(l, i) +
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
                    '"' +
                    (usada(l) ? '' : ' disabled') +
                    '><small>Por imóvel</small></td>'
                )
                .join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>' +
        (err ? '<div class="erro">' + esc(err) + '</div>' : '') +
        '</div>'
      );
    },
    valor: (f, v, d) => (colunas(d).length ? texto(d).map(esc).join('<br>') : '<span class="fc-vazio">Não preenchido</span>'),
    validar: (f, d) => erro(d)
  };

  // digitação nos preços: máscara de moeda e salva sem redesenhar a tela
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
    const c = el.closest('.campo');
    c?.classList.remove('tem-erro');
    c?.querySelector(':scope > .erro')?.remove();
    salvar();
  });

  document.addEventListener('change', ev => {
    const el = ev.target;
    if (!el.dataset || el.dataset.quartos === undefined) return;
    const d = obter();
    if (!d) return;
    const ls = linhas(d),
      l = ls[+el.dataset.quartos];
    if (!l) return;
    l.quartos = el.value;
    // Sem quantidade, a linha volta a ser opcional e os preços dela são apagados.
    if (!l.quartos) ['fotos', 'video', 'drone', 'combo'].forEach(id => (l[id] = ''));
    d.precos_categorias = ls;
    salvar();
    LS.render();
  });

  window.FotografosPrecos = Object.freeze({
    CATEGORIAS,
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
      ls.filter(usada).forEach((l, i) =>
        colunas(d).forEach(([id], j) => {
          if (!l[id]) l[id] = moeda((100 + i * 50 + j * 100) * 100);
        })
      );
      d.precos_categorias = ls;
    }
  });
})();
