/* Líderes de Vendas · dois campos próprios, registrados no kit em LS.campos.tipos:
   - matriz-lid: tabela de linhas com duas colunas de marcação.
       Etapa 2 (canais): "Usa hoje" ou "Já usou" (uma das duas por linha, `exclusivas`).
       Etapa 6 (especialidades): "Conheço" e "Preferida"; preferida também marca "Conheço";
       exatamente `preferidas` (3) preferidas por grupo (RN-14 e RN-15).
     Valor guardado: { idDaLinha: { coluna: true } }.
   - notas-lid: nota de 1 a 5 em todas as linhas (RN-16). Valor guardado: { idDaLinha: 1..5 }.
   Os eventos usam atributos próprios (data-lid-*) para não interferir nos outros módulos da página da ADM. */
(() => {
  'use strict';
  const esc = LS.esc;
  let obter = () => null,
    mudou = () => {};
  const valor = (d, f) => (d[f.id] && typeof d[f.id] === 'object' ? d[f.id] : {});
  const marcadas = (d, f, col) => f.linhas.filter(l => valor(d, f)[l.id]?.[col]);
  const erroCampo = (erros, f) => (erros[f.id] ? '<div class="erro">' + esc(erros[f.id]) + '</div>' : '');

  // ---------- matriz de marcação ----------
  const erroMatriz = (f, d) => {
    if (f.preferidas) {
      const n = marcadas(d, f, 'preferida').length;
      if (n !== f.preferidas)
        return n < f.preferidas
          ? 'Escolha exatamente ' + f.preferidas + ' preferidas (faltam ' + (f.preferidas - n) + ').'
          : 'Escolha exatamente ' + f.preferidas + ' preferidas (há ' + (n - f.preferidas) + ' a mais).';
      return '';
    }
    return f.colunas.some(([c]) => marcadas(d, f, c).length) ? '' : 'Marque pelo menos um canal.';
  };
  LS.campos.tipos['matriz-lid'] = {
    html(f, d, erros) {
      const v = valor(d, f),
        err = erros[f.id];
      const contador = f.preferidas
        ? '<span class="cont">' + marcadas(d, f, 'preferida').length + ' de ' + f.preferidas + ' preferidas</span>'
        : '<span class="cont">' + f.linhas.filter(l => f.colunas.some(([c]) => v[l.id]?.[c])).length + ' marcados</span>';
      const caixa = (l, [c, nome]) =>
        '<td class="esc-col"><label class="esc-ck"><input type="checkbox" data-lid-mat="' +
        f.id +
        '" data-r="' +
        l.id +
        '" data-c="' +
        c +
        '"' +
        (v[l.id]?.[c] ? ' checked' : '') +
        ' aria-label="' +
        esc(l.nome + ' · ' + nome) +
        '"></label></td>';
      return (
        '<div class="campo' +
        (err ? ' tem-erro' : '') +
        ' campo-cheio"><div class="rot">' +
        esc(f.l) +
        ' <span class="ast">*</span> ' +
        contador +
        '</div><div class="esc-wrap"><table class="esc-tab"><thead><tr><th>' +
        esc(f.cab || f.l) +
        '</th><th>Detalhe</th>' +
        f.colunas.map(([, nome]) => '<th class="esc-col">' + esc(nome) + '</th>').join('') +
        '</tr></thead><tbody>' +
        f.linhas
          .map(
            l =>
              '<tr class="' +
              (f.colunas.some(([c]) => v[l.id]?.[c]) ? 'on' : '') +
              '"><td><b>' +
              esc(l.nome) +
              '</b></td><td><small>' +
              esc(l.detalhe) +
              '</small></td>' +
              f.colunas.map(col => caixa(l, col)).join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>' +
        erroCampo(erros, f) +
        '</div>'
      );
    },
    // texto do resumo, de Meus dados e da ficha da ADM
    valor(f, v, d) {
      const partes = f.colunas
        .map(([c, nome]) => [nome, marcadas(d, f, c).map(l => l.nome)])
        .filter(([, nomes]) => nomes.length)
        .map(([nome, nomes]) => '<b>' + esc(nome) + ':</b> ' + esc(nomes.join(', ')));
      return partes.length ? partes.join('<br>') : '<span class="fc-vazio">Não preenchido</span>';
    },
    validar: (f, d) => erroMatriz(f, d)
  };

  document.addEventListener('change', ev => {
    const el = ev.target,
      id = el.dataset?.lidMat,
      d = obter();
    if (!id || !d) return;
    const f = LS.campos._definicoes?.[id];
    if (!f) return;
    const v = { ...valor(d, f) },
      linha = { ...(v[el.dataset.r] || {}) },
      c = el.dataset.c;
    linha[c] = el.checked;
    if (f.exclusivas && el.checked) f.colunas.forEach(([outra]) => outra !== c && (linha[outra] = false));
    if (f.preferidas) {
      if (c === 'preferida' && el.checked) {
        if (marcadas(d, f, 'preferida').length >= f.preferidas) {
          el.checked = false;
          LS.toast('Você já escolheu ' + f.preferidas + ' preferidas. Desmarque uma para trocar.');
          return;
        }
        linha.conhece = true; // preferida também é conhecida (RN-15)
      }
      if (c === 'conhece' && !el.checked) linha.preferida = false;
    }
    v[el.dataset.r] = linha;
    d[id] = v;
    mudou(id, true);
  });

  // ---------- notas de 1 a 5 ----------
  const faltam = (f, d) => f.itens.filter(i => !(valor(d, f)[i.id] >= 1 && valor(d, f)[i.id] <= 5)).length;
  LS.campos.tipos['notas-lid'] = {
    html(f, d, erros) {
      const v = valor(d, f),
        err = erros[f.id];
      return (
        '<div class="campo' +
        (err ? ' tem-erro' : '') +
        ' campo-cheio"><div class="rot">' +
        esc(f.l) +
        ' <span class="ast">*</span> <span class="cont">' +
        (f.itens.length - faltam(f, d)) +
        ' de ' +
        f.itens.length +
        ' com nota</span></div><div class="esc-wrap"><table class="esc-tab esc-notas"><thead><tr><th>Competência</th>' +
        '<th class="esc-nota-cab">Nota de 1 a 5</th></tr></thead><tbody>' +
        f.itens
          .map(
            i =>
              '<tr class="' +
              (v[i.id] ? 'on' : '') +
              '"><td><b>' +
              esc(i.nome) +
              '</b>' +
              (i.detalhe ? '<small>' + esc(i.detalhe) + '</small>' : '') +
              '</td><td><div class="esc-notas-bt" role="radiogroup" aria-label="' +
              esc(i.nome) +
              '">' +
              [1, 2, 3, 4, 5]
                .map(
                  n =>
                    '<button type="button" role="radio" aria-checked="' +
                    (v[i.id] === n) +
                    '" class="chip esc-nota' +
                    (v[i.id] === n ? ' on' : '') +
                    '" data-act="lid-nota" data-f="' +
                    f.id +
                    '" data-r="' +
                    i.id +
                    '" data-v="' +
                    n +
                    '">' +
                    n +
                    '</button>'
                )
                .join('') +
              '</div></td></tr>'
          )
          .join('') +
        '</tbody></table></div>' +
        erroCampo(erros, f) +
        '</div>'
      );
    },
    valor(f, v, d) {
      const n = valor(d, f);
      const linhas = f.itens.filter(i => n[i.id]).map(i => esc(i.nome) + ': <b>' + n[i.id] + '</b>');
      return linhas.length ? linhas.join('<br>') : '<span class="fc-vazio">Não preenchido</span>';
    },
    validar: (f, d) => {
      const n = faltam(f, d);
      return n ? 'Dê uma nota a todas as competências (faltam ' + n + ').' : '';
    }
  };
  LS.acao('lid-nota', el => {
    const d = obter(),
      f = LS.campos._definicoes?.[el.dataset.f];
    if (!d || !f) return;
    d[f.id] = { ...valor(d, f), [el.dataset.r]: +el.dataset.v };
    mudou(f.id, true);
  });

  // Média das notas de um grupo (usada na sugestão de nível da ADM).
  const media = (d, id, itens) => {
    const v = d[id] || {},
      ns = itens.map(i => v[i.id]).filter(Boolean);
    return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0;
  };
  // Nomes das preferidas (grid, mensagens e ficha).
  const preferidas = (d, id, linhas) => linhas.filter(l => d[id]?.[l.id]?.preferida).map(l => l.nome);

  window.LideresCampos = Object.freeze({
    ligar: (fnObter, fnMudou) => {
      obter = fnObter;
      mudou = fnMudou;
    },
    media,
    preferidas
  });
})();
