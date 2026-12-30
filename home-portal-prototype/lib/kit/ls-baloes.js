/* Love Sale · Design Kit · Balões que explicam os botões ao passar o mouse ou chegar pelo teclado.
   O desenho do balão é o do kit (data-dica, em ls-base.js): aqui só se descobre qual texto cada botão mostra.
   Os textos ficam em lib/baloes-textos.js. Página sem área nesse arquivo não ganha balão. */
(() => {
  'use strict';

  const LS = window.LS;
  const area = document.body.dataset.testes;
  const config = LS.baloesTextos.areas[area];
  if (!config) return;

  const PELO_VALOR = new Set(['ir', 'etapa', ...(config.porValor || [])]);
  const PELO_TEXTO = new Set(['mbotao', ...(config.porTexto || [])]);
  // Itens da lista aberta, fechar e as ferramentas do protótipo e do tutorial.
  const SEM_BALAO = new Set(['dd-op', 'mfechar', 'passo-bloq', ...(config.semBalao || [])]);
  const FERRAMENTA = /^(pt|ts|bl|tut)-/;
  const semMouse = () => Boolean(window.matchMedia?.('(hover: none)').matches);
  let salvos = {};
  const CLICAVEL = 'button, a, [role="button"], [data-act], label.btn';

  // "imovel/LJ-0101/inicial" → "imovel-inicial": o código do imóvel não entra, para o texto valer em todos.
  const slug = v => String(v ?? '').replace(/\b[A-Z]{2,4}-\d{4}\b/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const juntar = (...partes) => partes.filter(Boolean).join('-').slice(0, 80).replace(/-$/, '');

  // Opção de resposta: "op-<campo>-<valor>". Campos repetidos (p1_civil, p2_civil…) usam o mesmo texto.
  // valorLivre: campos em que a opção é um dado da pessoa (ex.: o nome do proprietário), com um texto só para todas.
  const VALOR_LIVRE = new Set(config.valorLivre || []);
  function chaveOpcao({ f, v, act }) {
    const campo = juntar('op', slug(f.replace(/^([a-z])\d+_/, '$1-')));
    return act === 'dd' || VALOR_LIVRE.has(f) ? campo : juntar(campo, act === 'chip' ? slug(v) : 'todas');
  }

  // Texto do botão sem os ícones, para quem não tem data-act.
  function rotulo(el) {
    const copia = el.cloneNode(true);
    copia.querySelectorAll('[aria-hidden]').forEach(icone => icone.remove());
    return slug(copia.textContent);
  }

  function chave(el) {
    if (el.dataset.balao) return el.dataset.balao;
    // Botão de arquivo: é um <label>, sem data-act, e o navegador abre os arquivos sozinho.
    if (el.matches('label.btn') && !el.dataset.act) return juntar('arquivo', rotulo(el));
    const carta = el.matches('.lsm-carta-btn') && el.closest('.lsm-carta');
    if (carta) {
      // data-cod: chave do documento dos imóveis (1, 14...), que não muda com o número da ADM.
      const cod = Number(carta.dataset.cod || carta.querySelector('.lsm-cod b')?.textContent);
      const posicao = [...carta.querySelectorAll('.lsm-carta-btn')].indexOf(el);
      return cod ? juntar('cod-' + cod, posicao ? String(posicao + 1) : '') : '';
    }
    if (el.matches('.topo-voltar')) return 'voltar-topo';
    // Botão bloqueado da grade continua explicando a ação original.
    const act = el.dataset.act === 'g-bloq' ? el.dataset.acao : el.dataset.act;
    if (!act || SEM_BALAO.has(act) || FERRAMENTA.test(act)) return '';
    if (el.dataset.f && ['chip', 'chip-todas', 'dd'].includes(act)) return chaveOpcao(el.dataset);
    if (PELO_TEXTO.has(act)) return juntar(act, rotulo(el));
    const aba = el.getAttribute('role') === 'tab' ? 'aba' : act;
    return PELO_VALOR.has(act) ? juntar(aba, slug(el.dataset.v ?? el.dataset.i)) : act;
  }

  // Textos padrão (17/12/2026) para as chaves que repetem em todos os cadastros: botões das etapas do progresso
  // (etapa-N) e opções de escolha (op-<campo>-<valor>). O texto próprio da área, quando existe, vale mais.
  const padrao = ch => {
    if (/^etapa-\d+$/.test(ch)) return 'Abre esta etapa do cadastro. O que você já preencheu fica salvo.';
    if (/^op-/.test(ch)) return 'Escolhe esta opção. Você pode trocar a resposta antes de enviar.';
    return '';
  };
  const texto = ch => (config.travado ? undefined : salvos[ch]?.texto) ?? config.textos[ch] ?? padrao(ch);

  // Botão sob o elemento. Pelo teclado, o clique chega no campo de arquivo e o botão é o <label> dele.
  const botao = no => (no?.type === 'file' && no.labels?.[0]?.closest('label.btn')) || no?.closest?.(CLICAVEL) || null;
  // Só o botão que tem balão; null quando não há.
  function alvo(no) {
    const el = botao(no);
    return el && chave(el) ? el : null;
  }

  // Na captura, antes do ouvinte do kit: o data-dica entra só enquanto o botão está em uso.
  let atual = null;
  function limpar() {
    if (!atual) return;
    delete atual.dataset.dica;
    atual.removeAttribute('aria-description');
    atual = null;
  }
  function preparar(no) {
    const el = alvo(no);
    if (el === atual) return;
    limpar();
    if (!el || el.dataset.dica) return;
    const dica = texto(chave(el)) || LS.baloes.vazio;
    if (!dica) return;
    atual = el;
    el.dataset.dica = dica;
    el.setAttribute('aria-description', dica);
    el.removeAttribute('title'); // senão o navegador mostra uma segunda dica por cima
  }
  document.addEventListener('mouseover', ev => {
    if (!semMouse()) preparar(ev.target);
  }, true);
  document.addEventListener('focusin', ev => {
    if (ev.target.matches(':focus-visible')) preparar(ev.target);
  }, true);
  document.addEventListener('mouseout', ev => {
    if (atual && !atual.contains(ev.relatedTarget)) limpar();
  });
  document.addEventListener('focusout', limpar);
  // Tela redesenhada embaixo do mouse: o botão some sem avisar e o balão ficaria solto.
  window.addEventListener('ls:render', () => {
    if (!atual || atual.isConnected) return;
    limpar();
    const dica = document.getElementById('ls-dica');
    if (dica) dica.hidden = true;
  });
  document.body.classList.add('com-baloes');

  LS.baloes = {
    area, travado: config.travado, chave, texto, alvo, botao, rotulo,
    vazio: '', // texto mostrado em botão sem balão (só no modo de edição)
    versao: ch => salvos[ch]?.versao || '',
    receber(itens) {
      salvos = itens || {};
      limpar();
    }
  };
})();
