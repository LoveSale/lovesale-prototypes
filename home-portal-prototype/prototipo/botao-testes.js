/* Love Sale · Botão flutuante, menu e testes da tela atual. */
(() => {
  'use strict';

  const LS = window.LS;
  const dados = LS.testes;
  const esc = LS.esc;
  const caixa = document.createElement('div');
  caixa.id = 'prototipo-testes';
  document.body.append(caixa);
  let menuAberto = false;
  let painelAberto = false;

  const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const icone = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v3h8V3M8 12l2 2 4-4M8 17h8"/></svg>';

  function testesDaTela() {
    return dados.naPagina(dados.telaAtual().pagina);
  }

  function linha(teste) {
    const id = esc(teste.id);
    const data = dataHora.format(teste.concluido || teste.criado);
    return `<div class="ts-item${teste.concluido ? ' feito' : ''}">
      <label class="ts-ck">
        <input type="checkbox" data-ts-concluir="${id}" aria-label="Teste concluído"${teste.concluido ? ' checked' : ''}>
        <span aria-hidden="true">✓</span>
      </label>
      <div class="ts-txt">
        <p class="ts-relato">${esc(teste.texto)}</p>
        <small>${teste.concluido ? 'Concluído em' : 'Criado em'} ${data}</small>
        ${teste.resposta ? `<div class="ts-resp"><b>Resposta do desenvolvedor</b>${esc(teste.resposta)}</div>` : ''}
      </div>
      <div class="ts-acoes-item">
        ${teste.concluido ? '' : `<button type="button" class="btn contorno" data-act="ts-editar" data-id="${id}">Editar teste</button>`}
        <button type="button" class="btn contorno" data-act="ts-arquivar" data-id="${id}">Arquivar teste</button>
      </div>
    </div>`;
  }

  function desenhar() {
    const tela = dados.telaAtual();
    const itens = testesDaTela();
    const abertos = itens.filter(teste => !teste.concluido).sort((a, b) => a.criado - b.criado);
    const concluidos = itens.filter(teste => teste.concluido).sort((a, b) => b.concluido - a.concluido);
    const limite = abertos.length >= dados.limite;
    const paginaGeral = new URL('testes/index.html', LS.raiz);
    const modulo = dados.grupo(tela);
    paginaGeral.searchParams.set('m', modulo);
    paginaGeral.searchParams.set('de', tela.pagina);

    caixa.innerHTML = `
      <button type="button" class="pt-fab testes-fab" data-act="ts-menu" aria-expanded="${menuAberto}" title="Testes">
        ${icone}<small>Testes</small>
      </button>
      ${menuAberto ? `<div class="testes-menu" aria-label="Opções de testes">
        <button type="button" data-act="ts-painel">☑ Testes desta página <span>${abertos.length} aberto(s)</span></button>
        <button type="button" data-act="ts-criar">＋ Criar teste <span>${limite ? 'Limite de 20 atingido' : 'Nesta página'}</span></button>
        ${LS.edicaoBaloes ? `<button type="button" data-act="bl-modo">💬 ${LS.edicaoBaloes.ativo() ? 'Parar de editar balões' : 'Editar balões'}
          <span>Textos que explicam os botões</span></button>` : ''}
        <a href="${esc(paginaGeral.href)}">☰ Ver página de testes <span>${esc(dados.telas[modulo].nome)}</span></a>
      </div>` : ''}
      ${painelAberto ? `<aside class="testes-painel" role="dialog" aria-label="Testes desta página">
        <div class="ts-top">
          <div class="ts-logo"><img src="${LS.asset('logo-h.png')}" alt="Love Sale"></div>
          <div class="ts-tit"><b>TESTES DESTA PÁGINA</b></div>
          <span class="ts-pin">📍 ${esc(tela.titulo === tela.nome ? tela.nome : tela.nome + ' · ' + tela.titulo)}</span>
          <button type="button" class="ts-x" data-act="ts-painel" aria-label="Fechar testes desta página">✕</button>
        </div>
        <div class="ts-corpo">
          <div class="ts-cont">
            <span>Abertos: <b>${abertos.length}</b></span>
            <span>Concluídos: <b>${concluidos.length}</b></span>
            <span>Limite: <b>${dados.limite}</b> abertos por página</span>
            <small data-ts-sincronia>${esc(LS.sincroniaTestes.mensagem())}</small>
          </div>
          ${abertos.map(linha).join('') || '<p class="ts-vazio">Nenhum teste aberto nesta página.</p>'}
          <button type="button" class="ts-novo" data-act="ts-criar"${limite ? ' aria-disabled="true"' : ''}>+ Novo teste</button>
          ${concluidos.length ? '<b class="ts-feitos-t">Concluídos</b>' + concluidos.map(linha).join('') : ''}
        </div>
      </aside>` : ''}`;
  }

  function criarTeste() {
    menuAberto = false;
    desenhar();
    if (testesDaTela().filter(teste => !teste.concluido).length >= dados.limite) {
      LS.toast('Limite de 20 testes abertos nesta página.');
      return;
    }
    caixa.querySelector('.testes-fab').focus();
    LS.edicaoTestes.abrir({
      tela: dados.telaAtual(),
      depois() {
        painelAberto = true;
        desenhar();
        caixa.querySelector('.ts-x').focus();
      }
    });
  }

  LS.acao('ts-menu', () => {
    menuAberto = !menuAberto;
    desenhar();
    caixa.querySelector(menuAberto ? '.testes-menu button' : '.testes-fab').focus();
  });
  LS.acao('ts-painel', () => {
    painelAberto = !painelAberto;
    menuAberto = false;
    desenhar();
    caixa.querySelector(painelAberto ? '.ts-x' : '.testes-fab').focus();
  });
  LS.acao('ts-criar', criarTeste);
  LS.acao('ts-editar', el => {
    const item = testesDaTela().find(teste => teste.id === el.dataset.id);
    if (item && !item.concluido) LS.edicaoTestes.abrir({ item });
  });
  LS.acao('ts-arquivar', el => LS.edicaoTestes.arquivar(el.dataset.id));
  caixa.addEventListener('change', ev => {
    const id = ev.target.dataset.tsConcluir;
    if (!id) return;
    if (!dados.definirConclusao(id, ev.target.checked)) {
      ev.target.checked = !ev.target.checked;
      LS.toast('Limite de 20 testes abertos nesta página.');
      return;
    }
    caixa.querySelector(`[data-ts-concluir="${CSS.escape(id)}"]`)?.focus();
  });
  document.addEventListener('click', ev => {
    if (menuAberto && !ev.target.closest('.testes-menu, .testes-fab')) {
      menuAberto = false;
      desenhar();
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !caixa.contains(ev.target)) return;
    if (menuAberto) LS.acoes['ts-menu']();
    else if (painelAberto) LS.acoes['ts-painel']();
  });
  dados.aoAlterar(() => {
    if (painelAberto || menuAberto) desenhar();
  });
  window.addEventListener('ls:testes-sincronia', () => {
    const status = caixa.querySelector('[data-ts-sincronia]');
    if (!status) return;
    status.textContent = LS.sincroniaTestes.mensagem();
  });
  window.addEventListener('hashchange', () => {
    menuAberto = false;
    painelAberto = false;
    desenhar();
  });
  window.addEventListener('pageshow', ev => {
    if (ev.persisted) desenhar();
  });
  desenhar();

  // Aviso de retorno do módulo de visitas: sinal gravado no sessionStorage pelo
  // VOLTAR do comprador/proprietário (em produção voltaria ao anúncio).
  function avisoVisitas() {
    if (sessionStorage.getItem('ls-visitas-aviso-voltar') !== '1') return;
    sessionStorage.removeItem('ls-visitas-aviso-voltar');
    LS.toast('Em produção, o botão VOLTAR levaria de volta à página do anúncio do imóvel.');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avisoVisitas);
  else avisoVisitas();

  // Botão "Quem sou eu" acima do Testes (contas demo de todas as roles) e "Calculadora" acima dele:
  // carregados aqui para valer em toda página com Testes. async = false mantém a ordem
  // (contas-demo.js antes de quem-sou-eu.js) sem esperar promessa.
  function carregarQuemSouEu() {
    const arquivos = [...(LS.contasDemo ? [] : ['prototipo/contas-demo.js']), 'prototipo/quem-sou-eu.js', 'prototipo/calculadora.js'];
    for (const caminho of arquivos) {
      const s = document.createElement('script');
      s.src = new URL(caminho, LS.raiz).href;
      s.async = false;
      document.head.appendChild(s);
    }
  }
  carregarQuemSouEu();
})();
