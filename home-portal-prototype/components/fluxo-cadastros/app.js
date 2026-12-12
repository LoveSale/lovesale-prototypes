/* Quadro do fluxo dos cadastros · desenha as raias, as dependências e as setas, e abre o painel de cada item.
   Usa o kit: LS.acao (cliques), LS.modal (painel) LS.icones e LS.esc. Conteúdo em dados.js.
   Board: arraste para mover, use a roda do mouse, os botões ou as teclas + − 0 para o zoom.
   Filtro por role no endereço: fluxo-cadastros.html?role=corretores */
(() => {
  'use strict';
  const { ROLES, DEPENDENCIAS } = window.FluxoCadastros;
  const esc = LS.esc;
  const quadro = document.getElementById('fx-quadro');
  const SELO = { trava: 'TRAVA', paralelo: 'EM PARALELO', fim: 'LIBERADO' };
  const DESCIDA = 28; // altura da curva que leva da base do passo ao corredor
  const ESPACO_TRONCO = 13; // distância entre setas vizinhas no mesmo corredor
  const ZOOM_MIN = 0.2;
  const ZOOM_MAX = 2;
  const MARGEM = 24; // respiro em volta do quadro ao ajustar à tela
  const board = document.getElementById('fx-board');
  const vista = { x: 0, y: 0, z: 1 };
  let ajustado = true; // enquanto ninguém mexe, o quadro acompanha o tamanho da janela
  const maxColunas = Math.max(...ROLES.map(r => r.passos.length));
  const roleDe = id => ROLES.find(r => r.id === id);
  const depDe = id => DEPENDENCIAS.find(d => d.id === id);
  const pedida = new URLSearchParams(location.search).get('role');
  let filtro = roleDe(pedida) ? pedida : '';

  // Todas as ligações passo → dependência.
  const LIGACOES = ROLES.flatMap(r => r.passos.flatMap((p, i) => Object.entries(p.deps || {})
    .map(([dep, tipo]) => ({ role: r.id, i, passo: r.id + '-' + i, dep, tipo }))));
  const rolesDaDep = id => ROLES.filter(r => LIGACOES.some(l => l.dep === id && l.role === r.id));

  // ---------- montagem ----------
  const passoHTML = (r, p, i) => '<button type="button" class="fx-passo ' + (p.tipo || '') + '" data-act="fx-passo" data-id="' + r.id + '-' + i + '">' +
    (p.tipo ? '<span class="fx-selo">' + SELO[p.tipo] + '</span>' : '') +
    '<b>' + (i + 1) + '. ' + esc(p.t) + '</b>' +
    '<small class="fx-quem">' + (p.tipo === 'trava' ? 'Quem libera: ' : '') + esc(p.quem) + '</small>' +
    '<small>' + esc(p.curto) + '</small></button>';

  const raiaHTML = r => '<section class="fx-raia" data-role="' + r.id + '" aria-label="' + esc(r.nome) + '">' +
    '<button type="button" class="fx-role" data-act="fx-filtro" data-v="' + r.id + '" aria-label="Ver só ' + esc(r.nome) + '">' +
    (LS.icones[r.icone]) + '<b>' + esc(r.nome) + '</b><small>' + r.prefixo + '</small></button>' +
    '<div class="fx-passos">' + r.passos.map((p, i) => passoHTML(r, p, i)).join('') + '</div></section>';

  const depHTML = d => '<button type="button" class="fx-dep" data-act="fx-dep" data-id="' + d.id + '">' +
    '<b>' + esc(d.t) + '</b>' +
    '<small><strong>Precisa liberar:</strong> ' + esc(d.libera) + '</small>' +
    '<small><strong>Por quê:</strong> ' + esc(d.porque) + '</small>' +
    '<small class="fx-usa">' + rolesDaDep(d.id).map(r => r.prefixo).join(' · ') + '</small></button>';

  const ponta = tipo => '<marker id="fx-p-' + tipo + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="4.5" markerHeight="4.5" ' +
    'orient="auto"><path class="fx-ponta ' + tipo + '" d="M0 0 10 5 0 10z"/></marker>';

  function montar() {
    const linha = tipo => '<svg width="38" height="8" aria-hidden="true"><path class="fx-seta ' + tipo + '" d="M0 4H38"/></svg>';
    document.getElementById('fx-legenda').innerHTML =
      '<span><i class="selo s-vermelho">TRAVA</i> o cadastro para até alguém agir</span>' +
      '<span>' + linha('trava') + ' trava que depende de algo fora do escopo</span>' +
      '<span>' + linha('apoio') + ' usa ou avisa, mas não trava</span>' +
      '<span>Arraste para mover · roda do mouse para o zoom · clique para detalhes</span>';
    const botao = (v, txt) => '<button type="button" data-act="fx-filtro" data-v="' + v + '">' + esc(txt) + '</button>';
    document.getElementById('fx-filtros').innerHTML = botao('', 'Todas as roles') + ROLES.map(r => botao(r.id, r.nome)).join('');
    const zoom = (v, txt, rotulo) => '<button type="button" data-act="fx-zoom" data-v="' + v + '" aria-label="' + rotulo + '">' + txt + '</button>';
    document.getElementById('fx-zoom').innerHTML = zoom('menos', '−', 'Diminuir o zoom') + '<output id="fx-pct"></output>' +
      zoom('mais', '+', 'Aumentar o zoom') + zoom('tudo', 'Ver tudo', 'Ver o quadro inteiro');
    quadro.innerHTML = '<svg class="fx-setas" id="fx-setas" aria-hidden="true"></svg>' + ROLES.map(raiaHTML).join('') +
      '<section class="fx-zona" aria-label="Dependências fora do escopo">' +
      '<div class="fx-zona-tit"><h2>DEPENDÊNCIAS FORA DO ESCOPO</h2><small>De outras equipes ou sistemas. Aqui são simuladas.</small></div>' +
      '<div class="fx-deps">' + DEPENDENCIAS.map(depHTML).join('') + '</div></section>';
  }

  // ---------- setas ----------
  // Cada seta sai da base do passo, desce pelo corredor vazio entre as colunas e faz a curva até o topo da dependência.
  // Setas do mesmo tipo e corredor para a mesma dependência dividem o mesmo tronco.
  function desenhar() {
    const origem = quadro.getBoundingClientRect();
    const caixa = el => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - origem.left) / vista.z, y: (r.top - origem.top) / vista.z, w: r.width / vista.z, h: r.height / vista.z };
    };
    const visiveis = LIGACOES.filter(l => !filtro || l.role === filtro);
    const vao = parseFloat(getComputedStyle(quadro).getPropertyValue('--fx-vao'));
    const raias = [...quadro.querySelectorAll('.fx-raia:not([hidden])')].map(caixa);
    const fimRaias = Math.max(...raias.map(r => r.y + r.h));
    const ordem = id => DEPENDENCIAS.findIndex(d => d.id === id);
    const tronco = l => [l.i, ordem(l.dep), l.tipo].join();
    const unicos = lista => [...new Set(lista.map(tronco))].sort();
    const centrado = (lista, l) => lista.indexOf(tronco(l)) - (lista.length - 1) / 2;

    const caminhos = visiveis.map(l => {
      const passo = caixa(quadro.querySelector('.fx-passo[data-id="' + l.passo + '"]'));
      const dep = caixa(quadro.querySelector('.fx-dep[data-id="' + l.dep + '"]'));
      const descem = unicos(visiveis.filter(x => x.i === l.i));
      const chegam = unicos(visiveis.filter(x => x.dep === l.dep));
      const saidas = Object.keys(roleDe(l.role).passos[l.i].deps);
      const corredor = passo.x + passo.w + vao / 2 + centrado(descem, l) * ESPACO_TRONCO;
      const x0 = passo.x + passo.w - 16 - 14 * (saidas.length - 1 - saidas.indexOf(l.dep));
      const y0 = passo.y + passo.h;
      const abertura = Math.min(42, (dep.w - 40) / chegam.length);
      const x1 = dep.x + dep.w / 2 + centrado(chegam, l) * abertura;
      const y1 = dep.y - 1;
      const meio = (fimRaias + y1) / 2;
      const d = [
        'M', x0, y0,
        'C', x0, y0 + DESCIDA * 0.8, corredor, y0 + 2, corredor, y0 + DESCIDA,
        'V', fimRaias,
        'C', corredor, meio + 30, x1, meio - 20, x1, y1
      ].join(' ');
      return '<path class="fx-halo" d="' + d + '"/><path class="fx-seta ' + l.tipo + '" data-passo="' + l.passo + '" data-dep="' + l.dep + '" d="' + d +
        '" marker-end="url(#fx-p-' + l.tipo + ')"/>';
    });
    document.getElementById('fx-setas').innerHTML = '<defs>' + ponta('trava') + ponta('apoio') + '</defs>' + caminhos.join('');
    // Alinha os tracejados pelo fim, para o tronco dividido continuar tracejado.
    quadro.querySelectorAll('.fx-seta.apoio').forEach(s => {
      s.style.strokeDashoffset = -s.getTotalLength();
    });
  }

  // ---------- filtro ----------
  function filtrar(v) {
    filtro = v;
    quadro.classList.toggle('fx-uma', !!v);
    quadro.style.setProperty('--fx-colunas', v ? roleDe(v).passos.length : maxColunas);
    quadro.querySelectorAll('.fx-raia').forEach(el => {
      el.hidden = !!v && el.dataset.role !== v;
    });
    quadro.querySelectorAll('.fx-dep').forEach(el => {
      el.classList.toggle('fx-fora', !!v && !rolesDaDep(el.dataset.id).some(r => r.id === v));
    });
    document.querySelectorAll('#fx-filtros button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    history.replaceState(null, '', location.pathname + (v ? '?role=' + v : ''));
    destacar(null);
    ajustar();
    desenhar();
  }

  // ---------- board: mover e zoom ----------
  const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
  function aplicarVista() {
    quadro.style.transform = 'translate(' + vista.x + 'px,' + vista.y + 'px) scale(' + vista.z + ')';
    // De longe as setas engrossam, para continuarem visíveis.
    quadro.style.setProperty('--fx-traco', limitar(0.8 / vista.z, 1, 1.8));
    document.getElementById('fx-pct').textContent = Math.round(vista.z * 100) + '%';
  }
  function ajustar() {
    const { clientWidth: w, clientHeight: h } = board;
    const { offsetWidth: qw, offsetHeight: qh } = quadro;
    vista.z = limitar(Math.min((w - 2 * MARGEM) / qw, (h - 2 * MARGEM) / qh), ZOOM_MIN, 1.2);
    vista.x = (w - qw * vista.z) / 2;
    vista.y = Math.max(MARGEM, (h - qh * vista.z) / 2);
    ajustado = true;
    aplicarVista();
  }
  // Mantém parado o ponto sob o cursor (ou o centro, pelos botões).
  function aproximar(fator, px = board.clientWidth / 2, py = board.clientHeight / 2) {
    const z = limitar(vista.z * fator, ZOOM_MIN, ZOOM_MAX);
    vista.x = px - (px - vista.x) * (z / vista.z);
    vista.y = py - (py - vista.y) * (z / vista.z);
    vista.z = z;
    ajustado = false;
    aplicarVista();
  }
  function mover(dx, dy) {
    vista.x += dx;
    vista.y += dy;
    ajustado = false;
    aplicarVista();
  }
  // Traz para a tela o item focado pelo teclado.
  function revelar(el) {
    board.scrollTo(0, 0);
    const b = board.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const desvio = (ini, fim, min, max) => ini < min + MARGEM ? min + MARGEM - ini : Math.min(0, max - MARGEM - fim);
    const dx = desvio(r.left, r.right, b.left, b.right);
    const dy = desvio(r.top, r.bottom, b.top, b.bottom);
    if (dx || dy) mover(dx, dy);
  }
  function ligarBoard() {
    let arrasto = null;
    let arrastou = false;
    board.addEventListener('wheel', ev => {
      ev.preventDefault();
      const b = board.getBoundingClientRect();
      const passo = limitar(ev.deltaY * (ev.deltaMode === 1 ? 33 : 1), -120, 120);
      aproximar(Math.exp(-passo * (ev.ctrlKey ? 0.008 : 0.0015)), ev.clientX - b.left, ev.clientY - b.top);
    }, { passive: false });
    board.addEventListener('pointerdown', ev => {
      if (ev.button !== 0 || !ev.isPrimary) return;
      arrasto = { x: ev.clientX, y: ev.clientY };
      arrastou = false;
    });
    board.addEventListener('pointermove', ev => {
      if (!arrasto || !ev.isPrimary) return;
      const dx = ev.clientX - arrasto.x;
      const dy = ev.clientY - arrasto.y;
      if (!arrastou && Math.hypot(dx, dy) < 5) return;
      if (!arrastou) {
        arrastou = true;
        board.setPointerCapture(ev.pointerId);
        board.classList.add('arrastando');
      }
      arrasto = { x: ev.clientX, y: ev.clientY };
      mover(dx, dy);
    });
    const soltar = () => {
      arrasto = null;
      board.classList.remove('arrastando');
    };
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
    // Soltar depois de arrastar não abre o painel da caixa.
    board.addEventListener('click', ev => {
      if (!arrastou || !ev.detail) return;
      arrastou = false;
      ev.stopPropagation();
      ev.preventDefault();
    }, true);
    document.addEventListener('keydown', ev => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || !document.getElementById('modal').hidden) return;
      if (ev.key === '+' || ev.key === '=') aproximar(1.2);
      else if (ev.key === '-') aproximar(1 / 1.2);
      else if (ev.key === '0') ajustar();
    });
    new ResizeObserver(() => {
      if (ajustado) ajustar();
    }).observe(board);
  }
  LS.acao('fx-zoom', el => {
    if (el.dataset.v === 'tudo') ajustar();
    else aproximar(el.dataset.v === 'mais' ? 1.2 : 1 / 1.2);
  });

  // ---------- destaque ao passar o mouse ou focar ----------
  function destacar(el) {
    quadro.querySelectorAll('.acesa').forEach(x => x.classList.remove('acesa'));
    const chave = el?.classList.contains('fx-passo') ? 'passo' : 'dep';
    const setas = el ? [...quadro.querySelectorAll('.fx-seta[data-' + chave + '="' + el.dataset.id + '"]')] : [];
    quadro.classList.toggle('fx-foco', setas.length > 0);
    if (!setas.length) return;
    el.classList.add('acesa');
    setas.forEach(s => {
      s.classList.add('acesa');
      quadro.querySelector('.fx-passo[data-id="' + s.dataset.passo + '"]').classList.add('acesa');
      quadro.querySelector('.fx-dep[data-id="' + s.dataset.dep + '"]').classList.add('acesa');
    });
  }

  // ---------- painel ----------
  const bloco = (cor, titulo, html) => '<div class="fx-bloco ' + cor + '"><h4>' + titulo + '</h4>' + html + '</div>';
  const texto = t => '<p>' + esc(t) + '</p>';
  const linksHTML = links => '<div class="fx-links">' + links.map((l, i) =>
    '<a class="btn ' + (i ? 'contorno' : 'azul') + '" href="' + esc(l.url) + '">' + esc(l.txt) + '</a>').join('') + '</div>';
  const atalhos = itens => '<ul>' + itens.map(x =>
    '<li><button type="button" class="link" data-act="' + x.act + '" data-id="' + x.id + '">' + esc(x.txt) + '</button>' +
    (x.trava ? ' <span class="selo s-vermelho">TRAVA</span>' : '') + '</li>').join('') + '</ul>';
  const partes = (x, tituloOnde, tituloFazer, cor) => bloco(cor, tituloOnde, texto(x.onde)) +
    bloco('verde', tituloFazer, texto(x.fazer)) + linksHTML(x.links) + bloco('amarelo', 'Quem assume na Fase 2', texto(x.fase2));
  const LIBERAR = 'O que fazer para liberar hoje no protótipo';

  LS.acao('fx-filtro', el => filtrar(filtro === el.dataset.v ? '' : el.dataset.v));
  LS.acao('fx-passo', el => {
    const [id, n] = el.dataset.id.split('-');
    const r = roleDe(id);
    const p = r.passos[+n];
    const trava = p.tipo === 'trava';
    const deps = Object.entries(p.deps || {}).map(([dep, tipo]) => ({ act: 'fx-dep', id: dep, txt: depDe(dep).t, trava: tipo === 'trava' }));
    const selos = (trava ? '<span class="selo s-vermelho">TRAVA</span> ' : '') +
      '<span class="selo s-azul">' + (trava ? 'Quem libera: ' : '') + esc(p.quem) + '</span>';
    LS.modal({
      titulo: r.nome + ' · ' + (+n + 1) + '. ' + p.t,
      largo: true,
      corpo: '<div>' + selos + '</div>' +
        partes(p, trava ? 'Onde trava' : 'O que acontece aqui', trava ? LIBERAR : 'O que fazer hoje no protótipo', trava ? 'verm' : '') +
        (deps.length ? bloco('', 'Dependências fora do escopo', atalhos(deps)) : '') +
        '<div class="fx-fonte">Regra no código: ' + esc(p.fonte) + '</div>'
    });
  });
  LS.acao('fx-dep', el => {
    const d = depDe(el.dataset.id);
    const ligadas = LIGACOES.filter(l => l.dep === d.id).map(l => ({
      act: 'fx-passo',
      id: l.passo,
      trava: l.tipo === 'trava',
      txt: roleDe(l.role).nome + ' · ' + (l.i + 1) + '. ' + roleDe(l.role).passos[l.i].t
    }));
    LS.modal({
      titulo: 'Dependência · ' + d.t,
      largo: true,
      corpo: partes(d, 'Onde trava e por quê', LIBERAR, ligadas.some(l => l.trava) ? 'verm' : '') +
        bloco('', 'Passos ligados a esta dependência', atalhos(ligadas))
    });
  });

  montar();
  ligarBoard();
  filtrar(filtro);
  const alvo = ev => ev.target.closest?.('.fx-passo, .fx-dep');
  quadro.addEventListener('mouseover', ev => destacar(alvo(ev)));
  quadro.addEventListener('mouseleave', () => destacar(null));
  quadro.addEventListener('focusin', ev => {
    if (!ev.target.matches(':focus-visible')) return;
    revelar(ev.target);
    destacar(alvo(ev));
  });
  quadro.addEventListener('focusout', () => destacar(null));
  // Redesenha quando a largura muda ou a fonte termina de carregar (as caixas mudam de tamanho).
  new ResizeObserver(() => {
    if (ajustado) ajustar();
    desenhar();
  }).observe(quadro);
  document.fonts.ready.then(desenhar);
})();
