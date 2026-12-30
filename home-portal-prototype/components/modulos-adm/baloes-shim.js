/* Módulos ADM · o mínimo de LS que os balões do kit usam (lib/kit/ls-baloes.js e prototipo/edicao-baloes.js),
   sem carregar o kit inteiro: os módulos têm classes, rotas e pop-ups próprios (mesma ideia de moldura-shim.js).
   Carregar depois de moldura-shim.js e de lib/baloes-textos.js, e antes de ls-baloes.js e edicao-baloes.js.
   - LS.toast usa o aviso do próprio módulo; LS.acao/LS.acoes valem só para as ações do kit (bl-modo e ts-menu).
     "ts-menu" fecha o menu Testes do módulo pela função fecharMenuTestes() que cada módulo define.
   - O balão é o do kit: #ls-dica, com a mesma conta de posição de lib/kit/ls-base.js.
   - Chave por módulo e por tela: o módulo é a área (body[data-testes]) e a tela vem de paginaAtual() (Mensagens, Termos,
     Contratos) ou de btPagina() (Suporte, corretor e ADM). O botão recebe data-balao = <tela>-<ação>, então editar o balão
     de uma tela não muda o de outra tela nem o de outro módulo.
   - "padrao" (lib/baloes-textos.js, nas áreas dos módulos) é o texto inicial de uma ação em qualquer tela; o texto salvo
     pelo gestor para <tela>-<ação> vale mais que ele. */
(() => {
  'use strict';
  const area = document.body.dataset.testes;
  const LS = (window.LS = window.LS || {});
  const config = LS.baloesTextos?.areas?.[area];
  if (!config) return;

  LS.esc = LS.esc || (v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]));
  LS.raiz = LS.raiz || new URL('../../', document.currentScript.src).href;
  // eslint-disable-next-line no-undef
  LS.toast = LS.toast || (txt => (typeof toast === 'function' ? toast(txt) : undefined));

  // ---------- ações do kit ----------
  // Página com o núcleo do kit (ls-base.js, no Suporte): o clique nas ações e o balão já são dele; aqui não se repetem.
  const comNucleo = !!LS.acao;
  const acoes = (LS.acoes = LS.acoes || {});
  LS.acao = LS.acao || ((nome, fn) => { acoes[nome] = fn; });
  // eslint-disable-next-line no-undef
  if (!acoes['ts-menu']) acoes['ts-menu'] = () => (typeof fecharMenuTestes === 'function' ? fecharMenuTestes() : undefined);
  if (!comNucleo) document.addEventListener('click', ev => {
    const el = ev.target.closest?.('[data-act^="bl-"]');
    const fn = el && !el.hasAttribute('disabled') && acoes[el.dataset.act];
    if (!fn) return;
    ev.preventDefault();
    fn(el, ev);
  });

  // ---------- chave própria por tela ----------
  const slug = v => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function tela() {
    try {
      /* eslint-disable no-undef */
      if (typeof paginaAtual === 'function') return slug(paginaAtual()[0]);
      if (typeof btPagina === 'function') return slug(btPagina().chave);
      /* eslint-enable no-undef */
    } catch {
      // Sem a tela, a chave fica só com a ação.
    }
    return '';
  }
  // Botão ou link com cara de botão, mas sem data-act: vale o texto dele. "Mais..." fica fora, para abrir as ações.
  const peloRotulo = el => (!el.dataset.act && el.matches('.btn, .gb:not(.mais)') ? LS.baloes.rotulo(el) : '');
  function prefixar(no) {
    const baloes = LS.baloes;
    const el = baloes?.botao(no);
    if (!el) return;
    if (el.dataset.balaoBase === undefined) el.dataset.balaoBase = baloes.chave(el) || peloRotulo(el);
    const base = el.dataset.balaoBase;
    if (!base) return;
    const t = tela();
    const chave = (t ? t + '-' + base : base).slice(0, 80).replace(/-$/, '');
    el.dataset.balao = chave;
    if (config.textos[chave] === undefined && config.padrao?.[base] !== undefined) config.textos[chave] = config.padrao[base];
  }
  // Na captura da janela: roda antes de ls-baloes.js (mouse e teclado) e de edicao-baloes.js (clique no modo de edição).
  ['pointerdown', 'mouseover', 'focusin', 'click'].forEach(tipo => window.addEventListener(tipo, ev => prefixar(ev.target), true));

  // ---------- balão (mesmo desenho e posição de lib/kit/ls-base.js) ----------
  let dicaEl = null;
  const balaoAberto = () => (comNucleo ? document.getElementById('ls-dica') : dicaEl);
  const esconderDica = () => {
    if (dicaEl) dicaEl.hidden = true;
  };
  const mostrarDica = alvo => {
    if (!dicaEl) {
      dicaEl = document.createElement('div');
      dicaEl.id = 'ls-dica';
      dicaEl.setAttribute('role', 'tooltip');
      document.body.appendChild(dicaEl);
    }
    dicaEl.textContent = alvo.dataset.dica;
    dicaEl.hidden = false;
    dicaEl.classList.remove('abaixo');
    const r = alvo.getBoundingClientRect();
    const d = dicaEl.getBoundingClientRect();
    let x = r.left + r.width / 2 - d.width / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - d.width - 8));
    let y = r.top - d.height - 10;
    if (y < 8) {
      y = r.bottom + 10;
      dicaEl.classList.add('abaixo');
    }
    dicaEl.style.left = x + 'px';
    dicaEl.style.top = y + 'px';
    dicaEl.style.setProperty('--seta', r.left + r.width / 2 - x + 'px');
  };
  if (!comNucleo) {
    ['mouseover', 'focusin'].forEach(tipo =>
      document.addEventListener(tipo, ev => {
        const a = ev.target.closest?.('[data-dica]');
        if (a && a.dataset.dica) mostrarDica(a);
        else esconderDica();
      })
    );
    document.addEventListener('mouseout', ev => {
      const a = ev.target.closest?.('[data-dica]');
      if (a && !a.contains(ev.relatedTarget)) esconderDica();
    });
    document.addEventListener('focusout', esconderDica);
    window.addEventListener('scroll', esconderDica, true);
    window.addEventListener('hashchange', esconderDica);
  }
  // Os módulos redesenham a tela por conta própria: o botão some embaixo do mouse e o balão ficaria solto.
  new MutationObserver(() => {
    const dica = balaoAberto();
    if (dica && !dica.hidden && !document.querySelector('[data-dica]')) dica.hidden = true;
    window.dispatchEvent(new CustomEvent('ls:render'));
  }).observe(document.getElementById('app') || document.body, { childList: true });
})();
