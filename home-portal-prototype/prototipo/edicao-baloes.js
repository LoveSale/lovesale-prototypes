/* Love Sale · Modo "Editar balões" (menu Testes): o gestor clica em um botão e escreve o texto do balão dele.
   O texto vai para o Blob (api/baloes.mjs) e aparece para todos. Só existe enquanto a área não está travada
   em lib/baloes-textos.js. Sem a API (arquivo local), o texto fica só neste navegador. */
(() => {
  'use strict';

  const LS = window.LS;
  const baloes = LS.baloes;
  // Contratos, Mensagens, Termos e Suporte têm botão Testes próprio, sem botao-testes.js: o Quem sou eu entra por aqui (23/12/2026).
  if (!LS.testes) carregarQuemSouEu();
  if (!baloes || baloes.travado) return;

  const { LIMITE_TEXTO } = LS.baloesTextos;
  const endpoint = new URL('api/baloes', LS.raiz);
  const CHAVE_CACHE = 'ls-baloes:' + baloes.area;
  const CHAVE_MODO = 'ls-baloes:editando';
  const MINIMO_ENTRE_CONSULTAS = 30000;
  const rascunhos = new Map();
  const caixa = document.createElement('div');
  caixa.id = 'prototipo-baloes';
  caixa.dataset.manterBalao = ''; // clicar no editor não fecha o "Mais..."
  document.body.append(caixa);
  let ativo = false;
  let aberto = null; // { el, chave } do botão em edição
  let usando = false; // "Usar este botão": deixa o próximo clique passar
  let ultimaConsulta = 0;

  // ---------- textos salvos ----------
  function lerCache() {
    try {
      return JSON.parse(localStorage.getItem(CHAVE_CACHE)) || {};
    } catch {
      return {};
    }
  }
  function guardar(itens) {
    try {
      localStorage.setItem(CHAVE_CACHE, JSON.stringify(itens));
    } catch {
      // Sem espaço no navegador, o texto vale até a página fechar.
    }
    baloes.receber(itens);
  }
  let itens = lerCache();
  baloes.receber(itens);
  const guardarItem = (chave, item) => guardar(itens = { ...itens, [chave]: item });

  const semApi = resposta => resposta.status === 204 || resposta.status === 404;
  async function consultar() {
    const consulta = ultimaConsulta = Date.now();
    const antes = itens;
    try {
      const resposta = await fetch(endpoint, { cache: 'no-store' });
      if (semApi(resposta) || !resposta.ok) return;
      const remotos = (await resposta.json()).itens;
      // Um texto salvo durante a consulta é mais novo que a resposta dela.
      if (consulta === ultimaConsulta && itens === antes) guardar(itens = remotos[baloes.area] || {});
    } catch {
      // Sem conexão: continuam os últimos textos recebidos.
    }
  }
  async function enviar(edicao) {
    const resposta = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edicao })
    });
    if (semApi(resposta)) return { estado: 'local', item: { texto: edicao.texto, versao: edicao.base } };
    if (resposta.status === 423) return { estado: 'travado' };
    if (!resposta.ok) throw new Error('Falha ao salvar o balão');
    return resposta.json();
  }

  // ---------- modo de edição ----------
  function desenharFaixa() {
    caixa.innerHTML = ativo
      ? `<div class="baloes-faixa" role="status"><span><b>Editando balões.</b> Clique em um botão para mudar o texto dele.</span>
        <button type="button" data-bl="sair">Sair da edição</button></div>`
      : '';
  }
  function definirModo(ligado) {
    ativo = ligado;
    fechar();
    baloes.vazio = ligado ? 'Sem balão. Clique para escrever.' : '';
    document.body.classList.toggle('editando-baloes', ligado);
    try {
      if (ligado) sessionStorage.setItem(CHAVE_MODO, '1');
      else sessionStorage.removeItem(CHAVE_MODO);
    } catch {
      // Sem armazenamento de sessão, o modo vale só nesta página.
    }
    desenharFaixa();
  }

  function marcar(el) {
    document.querySelectorAll('.balao-alvo').forEach(x => x.classList.remove('balao-alvo'));
    el?.classList.add('balao-alvo');
  }
  // As ações do "Mais..." ficam no espaço à esquerda do editor. O balão próprio de alguns módulos não se ajusta sozinho.
  function ajustarMais() {
    if (LS.ajustarBalao) return LS.ajustarBalao();
    const acoes = document.querySelector('.gb-balao');
    const editor = caixa.querySelector('.baloes-editor');
    if (!acoes || !editor) return;
    const limite = editor.getBoundingClientRect().left - acoes.offsetWidth - 10;
    acoes.style.left = Math.max(10, Math.min(acoes.offsetLeft, limite)) + 'px';
  }
  function fechar() {
    aberto = null;
    marcar(null);
    caixa.querySelector('.baloes-editor')?.remove();
    ajustarMais();
  }

  const nomeDoBotao = el => (el.getAttribute('aria-label') || el.textContent).replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '').trim().slice(0, 80) || 'Botão sem nome';

  function abrir(el) {
    const chave = baloes.chave(el);
    fechar();
    aberto = { el, chave, base: baloes.versao(chave) };
    marcar(el);
    caixa.insertAdjacentHTML('beforeend', `<aside class="baloes-editor" role="dialog" aria-label="Editar balão">
      <div class="mhead"><h3>Editar balão</h3><button type="button" class="x" data-bl="fechar" aria-label="Fechar">✕</button></div>
      <div class="mcorpo">
        <p class="baloes-botao">Botão: <b>${LS.esc(nomeDoBotao(el))}</b></p>
        <label class="campo"><span class="rot">O que este botão faz?</span>
          <textarea class="inp teste-txt" rows="4" maxlength="${LIMITE_TEXTO}" aria-describedby="bl-dica bl-erro"></textarea></label>
        <p class="dica" id="bl-dica">Até ${LIMITE_TEXTO} letras. Em branco, o botão fica sem balão. O texto vale para todos os botões iguais a este.</p>
        <div class="erro" id="bl-erro" role="alert"></div>
      </div>
      <div class="mpe">
        <button type="button" class="btn contorno" data-bl="usar">Usar este botão</button>
        <button type="button" class="btn azul" data-bl="salvar">Salvar balão</button>
      </div></aside>`);
    const entrada = caixa.querySelector('textarea');
    entrada.value = rascunhos.get(chave) ?? baloes.texto(chave);
    entrada.addEventListener('input', () => rascunhos.set(chave, entrada.value));
    ajustarMais();
    entrada.focus();
  }

  async function salvar() {
    const { chave, base } = aberto;
    const edicaoAberta = aberto;
    const botao = caixa.querySelector('[data-bl="salvar"]');
    const entrada = caixa.querySelector('textarea');
    const erro = caixa.querySelector('#bl-erro');
    const texto = entrada.value.trim().replace(/\s+/g, ' ');
    botao.disabled = true;
    botao.textContent = 'Salvando…';
    entrada.readOnly = true;
    erro.textContent = '';
    try {
      const { estado, item } = await enviar({ area: baloes.area, chave, base, texto });
      if (estado === 'travado') {
        definirModo(false);
        LS.toast('Os balões desta página foram bloqueados. O texto não foi salvo.');
        return;
      }
      guardarItem(chave, item);
      if (estado === 'conflito') {
        edicaoAberta.base = item.versao;
        erro.textContent = 'Outra pessoa mudou este balão para: "' + (item.texto || 'sem texto') + '". Salve de novo para trocar pelo seu.';
        return;
      }
      rascunhos.delete(chave);
      if (aberto === edicaoAberta) fechar();
      LS.toast(estado === 'local' ? 'Balão salvo só neste navegador.' : 'Balão salvo.');
    } catch {
      erro.textContent = 'Não foi possível salvar. Seu texto continua aqui: tente de novo.';
    } finally {
      botao.disabled = false;
      botao.textContent = 'Salvar balão';
      entrada.readOnly = false;
    }
  }

  function usar() {
    const { el, chave } = aberto;
    fechar();
    const botao = el.isConnected ? el : [...document.querySelectorAll('button, a, [role="button"], label.btn')].find(x => baloes.chave(x) === chave);
    if (!botao) return LS.toast('Este botão não está mais na tela.');
    executar(botao);
  }
  function executar(botao) {
    usando = true;
    botao.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); // click() é ignorado dentro de outro click()
    usando = false;
  }

  // Na captura, antes das ações da página: no modo de edição o clique abre o editor em vez de executar o botão.
  window.addEventListener('click', ev => {
    if (!ativo || usando || ev.target.closest('#prototipo-baloes, #prototipo-testes')) return;
    const el = baloes.alvo(ev.target);
    if (!el) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    // "Mais..." abre as ações junto com o editor: assim o gestor também edita os botões de dentro dele.
    if (el.matches('.gb.mais, .gb[data-resto]')) executar(el);
    abrir(el);
  }, true);
  caixa.addEventListener('click', ev => {
    ev.stopPropagation(); // módulos com "Mais..." próprio também não o fecham
    const acao = ev.target.closest('[data-bl]')?.dataset.bl;
    if (acao === 'sair') definirModo(false);
    else if (acao === 'fechar') fechar();
    else if (acao === 'salvar') salvar();
    else if (acao === 'usar') usar();
  });
  caixa.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !aberto) return;
    ev.stopPropagation(); // não fecha a mensagem que está por baixo
    const { el } = aberto;
    fechar();
    (el.control || el).focus(); // o foco do <label> é o do campo de arquivo dele
  });
  window.addEventListener('hashchange', fechar);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !aberto && Date.now() - ultimaConsulta >= MINIMO_ENTRE_CONSULTAS) consultar();
  });

  LS.acao('bl-modo', () => {
    LS.acoes['ts-menu'](); // fecha o menu Testes
    definirModo(!ativo);
  });
  // Mensagem escrita fora do editor de balões (Contratos · enviar arquivo): mesma gravação, sem abrir o editor.
  async function gravar(chave, texto) {
    const { estado, item } = await enviar({ area: baloes.area, chave, base: baloes.versao(chave), texto });
    if (item) guardarItem(chave, item);
    return { estado, item };
  }
  LS.edicaoBaloes = { ativo: () => ativo, consultar, gravar };

  let retomar = false;
  try {
    retomar = sessionStorage.getItem(CHAVE_MODO) === '1';
  } catch {
    // Sem armazenamento de sessão, começa desligado.
  }
  if (retomar) definirModo(true);
  LS.edicaoBaloes.pronto = consultar();

  function carregarQuemSouEu() {
    for (const nome of ['prototipo/quem-sou-eu.css', 'prototipo/calculadora.css']) {
      const estilo = document.createElement('link');
      estilo.rel = 'stylesheet';
      estilo.href = new URL(nome, LS.raiz).href;
      document.head.append(estilo);
    }
    document.body.classList.add('testes-proprio');
    for (const caminho of ['lib/modulos.js', 'prototipo/contas-demo.js', 'prototipo/quem-sou-eu.js', 'prototipo/calculadora.js']) {
      const s = document.createElement('script');
      s.src = new URL(caminho, LS.raiz).href;
      s.async = false;
      document.head.append(s);
    }
  }
})();
