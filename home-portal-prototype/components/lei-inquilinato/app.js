/* Lei do Inquilinato · tela pública: busca por palavra-chave, os 10 artigos principais e o texto integral.
   Regras em lib/api/lei-inquilinato.js. Endereço: ?busca=palavra abre já com o resultado; #art-22 vai direto ao artigo. */
(() => {
  'use strict';
  const LS = window.LS;
  const API = window.ApiLeiInquilinato;
  const esc = LS.esc;
  const el = id => document.getElementById(id);
  const campo = el('lei-busca');
  const limpar = el('lei-limpar');
  const resultado = el('lei-resultado');
  const inteira = el('lei-inteira');
  const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const trecho = (texto, formas) => API.marcar(texto, formas).map(p => (p.marca ? '<mark>' + esc(p.t) + '</mark>' : esc(p.t))).join('');
  function linha([recuo, texto], formas) {
    const inicio = /^(Art\. \d+(?:-A)?[º.]?|Parágrafo único\.|§ \d+º|[IVXL]+ -|[a-z]\)|\d{1,2}[.)])(?= )/.exec(texto)?.[0] || '';
    return '<p class="lei-linha lei-recuo-' + recuo + '">' + (inicio ? '<b>' + esc(inicio) + '</b>' : '') + trecho(texto.slice(inicio.length), formas) + '</p>';
  }
  const selo = a => (a.principal ? '<p class="lei-selo">★ Artigo principal ' + String(a.principal).padStart(2, '0') + ' · ' + esc(a.tema) + '</p>' : '');
  const artigoHTML = a => '<article class="lei-artigo' + (a.principal ? ' lei-principal' : '') + '" id="art-' + a.art + '" tabindex="-1">' + selo(a) + a.linhas.map(l => linha(l, [])).join('') + '</article>';

  // ---------- resultado da busca ----------
  function cartao(a, formas) {
    const comTermo = a.linhas.filter(l => API.marcar(l[1], formas).some(p => p.marca));
    // Achado pelo assunto ou pelo número: mostra o começo do artigo.
    const mostra = (comTermo.length ? comTermo : a.linhas).slice(0, 3);
    const resto = a.linhas.length > mostra.length;
    return '<article class="card lei-achado' + (a.principal ? ' lei-principal' : '') + '">' + selo(a) +
      '<h3>' + esc(API.rotulo(a)) + '</h3><p class="lei-secao">' + esc(a.secao) + '</p>' +
      '<div class="lei-trechos">' + mostra.map(l => linha(l, formas)).join('') + '</div>' +
      '<div class="lei-acoes">' +
      (resto ? '<button type="button" class="btn azul" data-act="lei-abrir" data-v="' + a.art + '" aria-expanded="false">Ler o artigo completo</button>' : '') +
      '<button type="button" class="btn contorno" data-act="lei-ir" data-v="' + a.art + '">Ver na lei</button></div></article>';
  }
  let ultima = { formas: [] };
  function buscar() {
    const texto = campo.value.trim();
    limpar.hidden = !texto;
    inteira.hidden = Boolean(texto);
    resultado.hidden = !texto;
    document.querySelectorAll('[data-act="lei-sugestao"]').forEach(b => {
      b.classList.toggle('on', b.dataset.v === texto);
      b.setAttribute('aria-pressed', String(b.dataset.v === texto));
    });
    const url = new URL(location.href);
    if (texto) url.searchParams.set('busca', texto);
    else url.searchParams.delete('busca');
    if (texto) url.hash = '';
    history.replaceState(null, '', url);
    if (!texto) {
      resultado.innerHTML = '';
      return;
    }
    ultima = API.buscar(texto);
    const n = ultima.artigos.length;
    const titulo = !n ? 'Nenhum artigo encontrado para “' + esc(texto) + '”' : (n === 1 ? '1 artigo encontrado' : n + ' artigos encontrados') + ' para “' + esc(texto) + '”';
    const ajuda = !n ? 'Tente outra palavra, como multa, fiador ou despejo, ou digite o número do artigo.'
      : ultima.parcial ? 'Nenhum artigo tem todas as palavras. Estes são os mais próximos.' : 'Os mais prováveis aparecem primeiro.';
    resultado.innerHTML = '<div class="lei-contagem" role="status"><h2>' + titulo + '</h2><p>' + ajuda + '</p></div>' + ultima.artigos.map(a => cartao(a, ultima.formas)).join('');
  }
  // Tela estreita: o resultado fica abaixo dos assuntos, então a página desce até ele.
  function mostrarResultado() {
    if (!resultado.hidden && window.innerWidth <= 760) resultado.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth', block: 'start' });
  }
  function irAoArtigo(numero) {
    const alvo = el('art-' + numero);
    if (!alvo) return;
    campo.value = '';
    buscar();
    history.replaceState(null, '', '#art-' + numero);
    alvo.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth', block: 'start' });
    alvo.focus({ preventScroll: true });
  }

  // ---------- tela ----------
  el('lei-principais').innerHTML = API.principais().map(a => '<li><button type="button" class="lei-atalho" data-act="lei-ir" data-v="' + a.art + '"><span class="lei-estrela" aria-hidden="true">★ ' +
    String(a.principal).padStart(2, '0') + '</span><span><b>' + esc(API.rotulo(a)) + '</b> ' + esc(a.tema) + '</span></button></li>').join('');
  el('lei-texto').innerHTML = API.itens.map(x => (x.titulo ? '<h' + (x.nivel + 1) + ' class="lei-titulo-' + x.nivel + '">' + esc(x.titulo) + '</h' + (x.nivel + 1) + '>' : artigoHTML(x))).join('');

  LS.acao('lei-ir', b => irAoArtigo(b.dataset.v));
  LS.acao('lei-sugestao', b => {
    campo.value = b.dataset.v;
    buscar();
    mostrarResultado();
  });
  LS.acao('lei-limpar', () => {
    campo.value = '';
    buscar();
    campo.focus();
  });
  LS.acao('lei-abrir', b => {
    const a = API.obter(b.dataset.v);
    b.closest('.lei-achado').querySelector('.lei-trechos').innerHTML = a.linhas.map(l => linha(l, ultima.formas)).join('');
    b.remove();
  });
  campo.addEventListener('input', buscar);
  el('lei-form').addEventListener('submit', ev => {
    ev.preventDefault();
    buscar();
    campo.blur(); // no celular, fecha o teclado e mostra o resultado
    mostrarResultado();
  });

  const pedido = new URLSearchParams(location.search).get('busca');
  const direto = /^#art-(\d+(?:-A)?)$/i.exec(location.hash)?.[1];
  if (pedido) campo.value = pedido;
  buscar();
  if (!pedido && direto) irAoArtigo(direto.toUpperCase());
})();
