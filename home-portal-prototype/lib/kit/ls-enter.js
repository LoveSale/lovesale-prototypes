/* Love Sale · Design Kit · Tecla Enter nos formulários: leva ao próximo campo e, depois do último, ao botão principal.
   Vale para qualquer página que carregue este arquivo (não depende do resto do kit; carregue-o por último).
   Opções em botões (chips) e caixas: Enter só avança; as setas andam entre as opções e a barra de espaço marca.
   Lista: Enter abre, as setas andam e Enter escolhe. Texto longo: Enter continua quebrando linha.
   Ficam de fora: senha, buscas, filtros, as ferramentas do protótipo e telas que já tratam o Enter (preventDefault). */
(() => {
  'use strict';

  const CAMPO = 'input:not([type=hidden]):not([type=file]):not([type=button]):not([type=submit]):not([readonly]), select, textarea, button:is(.chip, .fnum-op), .dd-btn, ' +
    '[contenteditable="true"]';
  const FORA = '.g-busca, .var-lista, [class^="testes-"], [class*=" testes-"], [class^="bl-"], [data-enter="nao"]';
  const CAIXA = '.mcaixa, .lsm-carta, form, .form, main, #app';
  // Do mais específico ao mais geral: vale o primeiro que existir na caixa.
  const PRINCIPAL = ['[type=submit]', '.rodape .btn.verm', '.mpe [data-lado="direita"]:not(.contorno)', '.mpe .btn:not(.contorno)', '.lsm-carta-btn', '.btn.verm', '.btn.azul', '.btn.verde'];

  const visivel = el => !el.disabled && !el.closest('[hidden], fieldset:disabled') && (el.checkVisibility?.() ?? true);
  // Botões de resposta e radios do mesmo campo contam como um campo só.
  const grupo = el => (el.matches('button:is(.chip, .fnum-op)') ? 'chip:' + el.dataset.f : el.type === 'radio' ? 'radio:' + el.name : '');
  const chave = el => grupo(el) || [el.id, el.dataset.f, el.dataset.v, el.name].filter(Boolean).join('|');
  const marcado = el => el.checked || el.classList.contains('on');

  function campos(caixa) {
    const lista = [];
    const grupos = new Map();
    caixa.querySelectorAll(CAMPO).forEach(el => {
      if (!visivel(el) || el.closest(FORA)) return;
      const g = grupo(el);
      if (!g) lista.push(el);
      else if (!grupos.has(g)) grupos.set(g, lista.push(el) - 1);
      else if (marcado(el) && !marcado(lista[grupos.get(g)])) lista[grupos.get(g)] = el; // entra no que já está escolhido
    });
    return lista;
  }
  const posicao = (lista, el) => lista.findIndex(x => x === el || (chave(el) && chave(x) === chave(el)));
  // A tela pode ser redesenhada quando o campo perde o foco: a caixa é procurada de novo.
  const caixaDe = (el, seletor) => (el.isConnected ? el.closest(CAIXA) : document.querySelector(seletor));

  window.addEventListener('keydown', ev => {
    const el = ev.target;
    if (ev.key !== 'Enter' || ev.defaultPrevented || ev.isComposing || ev.shiftKey || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (!el.matches?.(CAMPO) || el.matches('textarea, [contenteditable], [type=password], [type=search]') || el.closest(FORA)) return;
    if (el.matches('.dd-btn') && (el.classList.contains('vazio') || el.getAttribute('aria-expanded') === 'true')) return; // abre a lista
    const caixa = el.closest(CAIXA);
    if (!caixa) return;
    const onde = posicao(campos(caixa), el);
    const seletor = ['.mcaixa', '.lsm-carta', 'form', '.form', 'main', '#app'].find(s => caixa.matches(s));
    const ultimo = onde === campos(caixa).length - 1;
    if (ultimo && caixa.matches('form')) return; // formulário nativo: o Enter do último campo envia
    ev.preventDefault();
    el.blur();
    const atual = caixaDe(el, seletor) || caixa;
    const lista = campos(atual);
    const agora = posicao(lista, el);
    const proximo = lista[(agora < 0 ? onde - 1 : agora) + 1];
    const principal = () => PRINCIPAL.map(s => [...atual.querySelectorAll(s)].find(visivel)).find(Boolean);
    const alvo = proximo || principal() || el; // sem botão, o foco fica onde estava
    alvo.focus();
    if (proximo?.matches('input') && !/^(checkbox|radio)$/.test(proximo.type)) proximo.select();
  });

  // Setas: andam entre as opções do mesmo campo (botões de resposta e lista aberta).
  document.addEventListener('keydown', ev => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    const opcoes = ev.target.matches?.('button:is(.chip, .fnum-op), [data-act="dd-op"]') && ev.target.closest('.chips, .fnum-ops, .dd-lista')?.querySelectorAll('button');
    if (!passo || !opcoes || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ev.preventDefault();
    const todas = [...opcoes];
    todas[(todas.indexOf(ev.target) + passo + todas.length) % todas.length].focus();
  });

  // Escolher uma opção redesenha a tela e o foco se perdia: volta para a mesma opção, e o Enter segue dali.
  let opcao = null;
  let peloTeclado = false;
  document.addEventListener('keydown', () => { peloTeclado = true; }, true);
  document.addEventListener('pointerdown', () => { peloTeclado = false; }, true);
  document.addEventListener('focusin', ev => {
    opcao = ev.target.matches?.('button:is(.chip, .fnum-op), .dd-btn, input[type=checkbox][data-f], [data-act="dd-op"]') ? { ...ev.target.dataset } : null;
  });
  window.addEventListener('hashchange', () => { opcao = null; });
  window.addEventListener('ls:render', () => {
    const modal = document.getElementById('modal');
    if (!opcao || document.activeElement !== document.body || (modal && !modal.hidden)) return;
    const { f, v, act } = opcao;
    const iguais = [...document.querySelectorAll('#app [data-f]')].filter(el => el.dataset.f === f && visivel(el));
    const el = act === 'dd-op' || act === 'dd' ? iguais.find(x => x.matches('.dd-btn')) : iguais.find(x => x.dataset.v === v);
    // lista aberta pelo teclado: o foco entra na opção escolhida ou na primeira
    const opcoes = peloTeclado && el?.getAttribute('aria-expanded') === 'true' ? el.closest('.dd') : null;
    (opcoes?.querySelector('[aria-selected="true"]') || opcoes?.querySelector('[data-act="dd-op"]') || el)?.focus({ preventScroll: true });
  });
})();
