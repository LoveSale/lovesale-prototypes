/* Locatários · dois campos específicos registrados no kit: moradores e cálculo RL-09. */
(() => {
  'use strict';
  const C = LS.campos, esc = LS.esc;
  const centavos = v => Number(LS.dig(v)) || 0;
  const renda = d => centavos(d.renda_bruta_marido) + centavos(d.renda_bruta_esposa);
  const pct = d => renda(d) && centavos(d.valor_total_max) ? Math.round(centavos(d.valor_total_max) * 1000 / renda(d)) / 10 : null;
  const percentual = d => pct(d) === null ? '—' : String(pct(d)).replace('.', ',') + '%';
  const cor = d => pct(d) === null ? 'cinza' : pct(d) <= 33 ? 'verde' : pct(d) <= 40 ? 'amarelo' : 'vermelho';
  const linhas = d => Array.isArray(d.moradores) ? d.moradores : [];
  let obter = () => null, salvar = () => { };
  C.tipos.comprometimento = {
    html: (f, d) => '<div class="campo"><div class="rot">' + esc(f.l) + '</div><div class="valor-calculado" data-loc-pct>' +
      LS.ui.selo(percentual(d), cor(d)) + '</div></div>',
    valor: (f, v, d) => esc(percentual(d))
  };
  C.tipos.moradores = {
    html(f, d, erros) {
      const campos = [{ id: 'nome', l: 'Nome', tipo: 'texto' }, { id: 'parentesco', l: 'Parentesco', tipo: 'texto' },
        { id: 'idade', l: 'Idade', tipo: 'texto', mask: 'num', ph: 'Anos' }];
      return '<div class="campo campo-cheio"><div class="rot">' + esc(f.l) + '</div>' + linhas(d).map((m, i) =>
        '<div class="campos linha-repetivel">' + campos.map(c => C.html(c, m).replace('data-f="' + c.id + '"', 'data-loc-mor="' + c.id + '" data-i="' + i +
        '"')).join('') +
        '<button type="button" class="mini" data-act="loc-mor-del" data-i="' + i + '">Remover</button></div>').join('') +
        '<div class="linha"><button type="button" class="btn contorno" data-act="loc-mor-add">+ Adicionar morador</button></div>' +
        (erros[f.id] ? '<div class="erro">' + esc(erros[f.id]) + '</div>' : '') + '</div>';
    },
    valor: (f, v, d) => linhas(d).map(m => esc(m.nome + ' · ' + m.parentesco + ' · ' + m.idade + ' anos')).join('<br>') || 'Não informado',
    validar: (f, d) => linhas(d).length > Number(d.qtd_moradores) ? 'Remova os moradores excedentes.' :
      linhas(d).some(m => !m.nome.trim() || !m.parentesco.trim() || !/^\d{1,3}$/.test(m.idade) || Number(m.idade) > 120) ?
        'Complete os dados de cada morador.' : ''
  };
  LS.acao('loc-mor-add', () => {
    const d = obter();
    if (!d)
      return;
    if (linhas(d).length >= Number(d.qtd_moradores || 0))
      return LS.toast('Informe a quantidade de moradores antes de adicionar.');
    d.moradores = [...linhas(d), { nome: '', parentesco: '', idade: '' }];
    salvar();
    LS.render();
  });
  LS.acao('loc-mor-del', el => {
    const d = obter();
    if (!d)
      return;
    d.moradores = linhas(d).filter((_, i) => i !== +el.dataset.i);
    salvar();
    LS.render();
  });
  document.addEventListener('input', ev => {
    const el = ev.target, k = el.dataset?.locMor, d = obter();
    if (!d)
      return;
    if (k && linhas(d)[+el.dataset.i]) {
      if (k === 'idade')
        el.value = LS.dig(el.value).slice(0, 3);
      linhas(d)[+el.dataset.i][k] = el.value;
      el.classList.toggle('ok', !!el.value);
      el.classList.toggle('vazio', !el.value);
      salvar();
    }
    if (el.dataset?.f === 'valor_total_max') {
      const caixa = document.querySelector('[data-loc-pct]');
      if (caixa)
        caixa.innerHTML = LS.ui.selo(percentual(d), cor(d));
    }
  });
  window.LocatariosCampos = { ligar: (fn, fs) => {
    obter = fn;
    salvar = fs;
  }, renda, pct, percentual, cor, centavos };
})();
