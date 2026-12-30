/* Love Sale · Botão flutuante "Calculadora", acima do Quem sou eu (29/12/2026).
   Calculadora simples (+ − × ÷) para conferir valores na hora, sem sair da tela.
   Carregado pelo botao-testes.js em todas as páginas; nos módulos com botão Testes
   próprio, pelo edicao-baloes.js. Painel no mesmo padrão do quem-sou-eu.js. Só protótipo. */
(() => {
  'use strict';

  // Armando pediu para tirar do site por enquanto (30/12/2026). Para reativar, troque para true.
  const ATIVA = false;
  if (!ATIVA) return;

  const LS = window.LS;
  if (!LS || document.getElementById('prototipo-calculadora')) return;
  const esc = LS.esc;
  const caixa = document.createElement('div');
  caixa.id = 'prototipo-calculadora';
  document.body.append(caixa);
  document.body.classList.add('com-calculadora');

  let aberto = false;
  let display = '0';
  let acumulado = null;
  let operador = null;
  let limpaProximo = false;

  const icone = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/>' +
    '<line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="12" x2="8" y2="12.01"/><line x1="12" y1="12" x2="12" y2="12.01"/>' +
    '<line x1="16" y1="12" x2="16" y2="12.01"/><line x1="8" y1="16" x2="8" y2="16.01"/><line x1="12" y1="16" x2="12" y2="16.01"/>' +
    '<line x1="16" y1="16" x2="16" y2="16.01"/></svg>';

  function formatar(n) {
    if (!isFinite(n)) return 'Erro';
    const s = String(Math.round(n * 1e10) / 1e10);
    return s.length > 15 ? n.toExponential(6) : s;
  }

  function calcular(a, b, op) {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '×') return a * b;
    return b === 0 ? NaN : a / b;
  }

  function digitar(d) {
    display = (display === '0' || limpaProximo) ? d : display + d;
    limpaProximo = false;
    desenhar();
  }
  function ponto() {
    if (limpaProximo) { display = '0'; limpaProximo = false; }
    if (!display.includes('.')) display += '.';
    desenhar();
  }
  function operar(op) {
    const atual = parseFloat(display);
    acumulado = (operador && !limpaProximo) ? calcular(acumulado, atual, operador) : atual;
    display = formatar(acumulado);
    operador = op;
    limpaProximo = true;
    desenhar();
  }
  function igual() {
    if (operador == null) return;
    display = formatar(calcular(acumulado, parseFloat(display), operador));
    acumulado = null;
    operador = null;
    limpaProximo = true;
    desenhar();
  }
  function apagar() {
    if (limpaProximo) return;
    display = display.length > 1 ? display.slice(0, -1) : '0';
    desenhar();
  }
  function sinal() {
    if (display !== '0') display = display.startsWith('-') ? display.slice(1) : '-' + display;
    desenhar();
  }
  // ponytail: % simples (valor ÷ 100), sem % contextual sobre o acumulado da conta (ex.: 200+10%).
  function porcento() {
    display = formatar(parseFloat(display) / 100);
    limpaProximo = true;
    desenhar();
  }
  function limpar() {
    display = '0';
    acumulado = null;
    operador = null;
    limpaProximo = false;
    desenhar();
  }

  function desenhar() {
    caixa.innerHTML =
      '<button type="button" class="calc-fab" data-act="calc-menu" aria-expanded="' + aberto + '" title="Calculadora">' + icone + '<small>Calculadora</small></button>' +
      (aberto
        ? '<div class="calc-painel" role="dialog" aria-label="Calculadora">' +
          '<div class="calc-visor">' + esc(display) + '</div>' +
          '<div class="calc-teclas">' +
          '<button type="button" class="calc-verde" data-calc="limpar">C</button>' +
          '<button type="button" class="calc-verde" data-calc="apagar">⌫</button>' +
          '<button type="button" data-calc="sinal">±</button>' +
          '<button type="button" data-calc="porcento">%</button>' +
          '<button type="button" class="calc-op" data-calc="op" data-v="÷">÷</button>' +
          '<button type="button" data-calc="num" data-v="7">7</button>' +
          '<button type="button" data-calc="num" data-v="8">8</button>' +
          '<button type="button" data-calc="num" data-v="9">9</button>' +
          '<button type="button" class="calc-op calc-largo" data-calc="op" data-v="×">×</button>' +
          '<button type="button" data-calc="num" data-v="4">4</button>' +
          '<button type="button" data-calc="num" data-v="5">5</button>' +
          '<button type="button" data-calc="num" data-v="6">6</button>' +
          '<button type="button" class="calc-op calc-largo" data-calc="op" data-v="-">−</button>' +
          '<button type="button" data-calc="num" data-v="1">1</button>' +
          '<button type="button" data-calc="num" data-v="2">2</button>' +
          '<button type="button" data-calc="num" data-v="3">3</button>' +
          '<button type="button" class="calc-op calc-largo" data-calc="op" data-v="+">+</button>' +
          '<button type="button" class="calc-largo" data-calc="num" data-v="0">0</button>' +
          '<button type="button" data-calc="ponto">.</button>' +
          '<button type="button" class="calc-verde calc-largo" data-calc="igual">=</button>' +
          '</div></div>'
        : '');
  }

  caixa.addEventListener('click', ev => {
    const bt = ev.target.closest('button');
    if (!bt) return;
    ev.stopPropagation();
    if (bt.dataset.act === 'calc-menu') {
      aberto = !aberto;
      desenhar();
      caixa.querySelector(aberto ? '[data-calc]' : '.calc-fab').focus();
      return;
    }
    const acao = bt.dataset.calc;
    if (acao === 'num') digitar(bt.dataset.v);
    else if (acao === 'op') operar(bt.dataset.v);
    else if (acao === 'igual') igual();
    else if (acao === 'apagar') apagar();
    else if (acao === 'sinal') sinal();
    else if (acao === 'porcento') porcento();
    else if (acao === 'ponto') ponto();
    else if (acao === 'limpar') limpar();
  });
  document.addEventListener('click', ev => {
    if (aberto && !caixa.contains(ev.target)) {
      aberto = false;
      desenhar();
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !aberto) return;
    aberto = false;
    desenhar();
    caixa.querySelector('.calc-fab').focus();
  });

  desenhar();
})();
