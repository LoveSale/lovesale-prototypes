/* ===== Módulos ADM · moldura do Dashboard ADM nos módulos administrativos =====
   Mensagens, Termos, Contratos e as telas da ADM do Suporte ganham o menu lateral do Dashboard ADM (o mesmo HTML de
   LS.moldura.adm, de dashboard-adm/moldura.js) e o "Mais..." nos grids. Nada nas regras, campos ou fluxos dos módulos muda:
   - a página do módulo continua desenhando o próprio #app; a moldura só o envolve e acrescenta o menu à esquerda;
   - os cliques no menu abrem dashboard-adm/index.html#/setor/<chave> ou a página de outro módulo (Mensagens, Termos e Contratos em Tecnologia);
   - "Mais...": quando os botões de ação de uma linha (.g-acoes) não cabem, os excedentes vão para um balão preso
     ao botão amarelo "Mais...", com os mesmos botões (mesmas ações), como no grid único do Design Kit.
   Ordem dos scripts na página: os do módulo, components/modulos-adm/moldura-shim.js, dashboard-adm/moldura.js,
   components/modulos-adm/modulos-adm.js e este arquivo.
   <body data-moldura-setor="mensagens-adm">: item do menu marcado. No Suporte, data-moldura-so-adm: só nas rotas #/adm. */
(() => {
  'use strict';

  const LS = window.LS;
  const PM = window.PREVIA_MODULOS_ADM;
  if (!LS?.moldura || !PM) return;
  const corpo = document.body;
  const app = document.getElementById('app');
  if (!app) return;

  PM.instalar(LS.moldura.catalogo);
  const chaveAtual = corpo.dataset.molduraSetor || '';
  const soAdm = corpo.hasAttribute('data-moldura-so-adm');
  const achar = chave => {
    const grupo = LS.moldura.catalogo.find(c => c.setores.some(s => s.chave === chave));
    return { grupo, setor: grupo?.setores.find(s => s.chave === chave) };
  };

  // Suporte: de onde o grid da ADM foi aberto (sessionStorage, vale depois de recarregar):
  // 'setor' = quadro de um setor da ADM ou link direto · 'hub' = visão geral do Suporte · 'grupo' = grupo Suporte do menu (?o=menu)
  const GRIDS_SUP_CHAVES = ['lider', 'ti', 'sugestoes', 'ouvidoria', 'atrasados'];
  const partesHash = h => h.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const chaveOrigem = g => 'previa_suporte_origem_' + g;
  const lerOrigem = g => { try { return sessionStorage.getItem(chaveOrigem(g)) || 'setor'; } catch (e) { return 'setor'; } };
  const gravarOrigem = (g, v) => { try { sessionStorage.setItem(chaveOrigem(g), v); } catch (e) { /* sem armazenamento */ } };
  if (soAdm) {
    // entrada vinda de fora do Suporte (Dashboard ADM, link direto): origem = setor, ou grupo Suporte com ?o=menu;
    // recarregar mantém a origem gravada
    const nav = performance.getEntriesByType?.('navigation')?.[0];
    const p = partesHash(location.hash);
    if (p[0] === 'adm' && GRIDS_SUP_CHAVES.includes(p[1]) && !p[2] && nav?.type !== 'reload' && nav?.type !== 'back_forward') {
      gravarOrigem(p[1], /[?&]o=menu\b/.test(location.hash) ? 'grupo' : 'setor');
    }
  }

  // ---------- menu lateral (HTML do Roberto) ----------
  // Suporte: o item marcado acompanha o grid aberto. Aberto por um quadro de setor da ADM (Tecnologia › Help desk, Vendas
  // imóveis, Diretoria), marca esse setor; aberto pelo grupo Suporte do menu ou pela visão geral, marca o item do grupo Suporte.
  const SETOR_DO_SUPORTE = [[/^#\/adm\/(ti|t8)(\/|$|\?)/, 'suporte-tecnico-help-desk', 'suporte-ti'], [/^#\/adm\/atrasados(\/|$|\?)/, 'suporte-tecnico-help-desk', 'suporte-atrasados'],
    [/^#\/adm\/(lider|t6|t7)(\/|$|\?)/, 'vendas-imoveis', 'suporte-lider'], [/^#\/adm\/(sugestoes|resolver)(\/|$|\?)/, 'diretoria-presidencia', 'suporte-sugestoes'],
    [/^#\/adm\/(ouvidoria|resp)(\/|$|\?)/, 'diretoria-presidencia', 'suporte-denuncias']];
  const GRID_DA_ROTA = { ti: 'ti', t8: 'ti', atrasados: 'atrasados', lider: 'lider', t6: 'lider', t7: 'lider', sugestoes: 'sugestoes', resolver: 'sugestoes', ouvidoria: 'ouvidoria', resp: 'ouvidoria' };
  function chaveDaTela() {
    if (!soAdm) return chaveAtual;
    const achado = SETOR_DO_SUPORTE.find(([re]) => re.test(location.hash));
    if (!achado) return chaveAtual;
    const g = GRID_DA_ROTA[partesHash(location.hash)[1]];
    return g && lerOrigem(g) === 'setor' ? achado[1] : achado[2];
  }
  function montarLateral() {
    const { grupo, setor } = achar(chaveDaTela());
    const molde = document.createElement('template');
    molde.innerHTML = LS.moldura.adm({ conta: { nome: 'Armando' }, caminho: '', conteudo: '', grupo, setor });
    const el = molde.content.querySelector('.db-lateral');
    el.querySelector('.db-marca')?.setAttribute('href', LS.raiz + 'dashboard-adm/index.html#/');
    el.querySelector('.db-site')?.setAttribute('href', LS.raiz + 'index.html');
    el.querySelector('.db-links a:not(.db-site)')?.setAttribute('href', LS.raiz + 'app/kit/index.html');
    return el;
  }
  const lateral = montarLateral();
  let chaveMarcada = chaveDaTela();

  const casca = document.createElement('div');
  casca.className = 'db-app previa-moldura';
  const miolo = document.createElement('div');
  miolo.className = 'previa-moldura-miolo';
  app.before(casca);
  casca.append(lateral, miolo);
  miolo.append(app);

  // Troca só o item marcado e o grupo aberto, no mesmo menu: a rolagem e o foco do teclado ficam onde estavam.
  function marcarLateral() {
    const { grupo, setor } = achar(chaveMarcada);
    lateral.querySelectorAll('.db-cat').forEach(cat => {
      const ativo = cat.dataset.chave === grupo?.chave;
      cat.classList.toggle('on', ativo);
      cat.open = ativo;
    });
    lateral.querySelectorAll('.db-cat .db-setor').forEach(item => {
      const ativo = item.dataset.v === setor?.chave;
      item.classList.toggle('on', ativo);
      if (ativo) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
    });
  }
  // O item marcado fica à vista: rola só o menu, e só quando ele está fora da parte visível.
  function mostrarMarcado() {
    const item = lateral.querySelector('.db-setor.on');
    if (!item) return;
    const menu = lateral.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top < menu.top) lateral.scrollTop -= menu.top - r.top + 12;
    else if (r.bottom > menu.bottom) lateral.scrollTop += r.bottom - menu.bottom + 12;
  }

  function aplicar() {
    const ligada = !soAdm || /^#\/adm(\/|$)/.test(location.hash);
    corpo.classList.toggle('com-moldura', ligada);
    if (ligada && chaveDaTela() !== chaveMarcada) {
      chaveMarcada = chaveDaTela();
      marcarLateral();
    }
    if (ligada) mostrarMarcado();
  }
  aplicar();
  // Vindo de outra página da ADM, o menu volta à mesma rolagem. De novo no load: o logo do menu só tem altura depois de carregar.
  const rolagemInicial = PM.rolagemDoMenu();
  const voltarRolagem = () => { lateral.scrollTop = rolagemInicial; mostrarMarcado(); };
  voltarRolagem();
  let mexeu = false;
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(tipo => lateral.addEventListener(tipo, () => { mexeu = true; }, { once: true, passive: true }));
  window.addEventListener('load', () => { if (!mexeu) voltarRolagem(); }, { once: true });
  // Navegação dentro do Suporte: a origem é gravada ANTES de redesenhar o menu. Gravada depois, o menu era desenhado com a
  // origem antiga e o grupo Suporte sumia, trocado por outro grupo (corrigido em 26/12/2026).
  function anotarOrigem(urlAnterior) {
    const de = partesHash(new URL(urlAnterior, location.href).hash);
    const para = partesHash(location.hash);
    const g = GRID_DA_ROTA[para[1]];
    if (para[0] !== 'adm' || !g) return;
    const grid = GRIDS_SUP_CHAVES.includes(para[1]) && !para[2];
    if (grid && /[?&]o=menu\b/.test(location.hash)) gravarOrigem(g, 'grupo');
    else if (grid && de[0] === 'adm' && (!de[1] || de[1] === 'avisos')) gravarOrigem(g, 'hub');
    else if (de[0] !== 'adm') { if (grid) gravarOrigem(g, 'setor'); }
    // link de uma tela do Suporte para outra (ex.: Atrasados → protocolo do T.I.): com o grupo Suporte aberto, ele continua aberto
    else if (lerOrigem(g) === 'setor' && PM.grupoSuporte.setores.some(s => s.chave === chaveMarcada)) gravarOrigem(g, 'grupo');
  }
  window.addEventListener('hashchange', ev => {
    if (soAdm) anotarOrigem(ev.oldURL);
    aplicar();
  });

  // Cliques do menu: setores vão para o Dashboard ADM; itens dos módulos, para a página do módulo; "Encerrar a sessão (PIN)", para #/sair.
  casca.addEventListener('click', ev => {
    if (!ev.target.closest('.db-lateral')) return;
    const el = ev.target.closest('[data-act="adm-setor"]');
    if (!el) return;
    ev.preventDefault();
    ev.stopPropagation();
    const m = PM.porChave[el.dataset.v];
    if (m?.href) location.href = m.href;
    else if (m?.rota === 'sair') location.href = LS.raiz + 'dashboard-adm/index.html#/sair';
    else if (m?.rota) location.href = LS.raiz + 'dashboard-adm/index.html#/' + m.rota;
    else location.href = LS.raiz + 'dashboard-adm/index.html#/setor/' + el.dataset.v;
  });

  // ---------- trilha oficial da ADM (MENU ADM do Design Kit: ADM.caminho dentro do cabeçalho .db-cab) ----------
  // Mesma marcação de ADM.caminho (dashboard-adm/componentes-adm.js): seta de voltar, "Administração Interna ❤ Grupo › … › Tela".
  // Os itens que levam a telas do próprio módulo levam os mesmos data-act da trilha do módulo (o clique continua sendo do
  // módulo); os que levam à ADM usam data-pv-href. Regras, rascunhos e confirmações do módulo não mudam.
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  const RAIZ = { txt: 'Administração Interna', href: LS.raiz + 'dashboard-adm/index.html#/' };
  const itemGrupo = g => ({ txt: g?.nome || 'Tecnologia', href: LS.raiz + 'dashboard-adm/index.html#/setor/' + (g?.chave || PM.TECNOLOGIA) });
  // grupo do menu onde o módulo desta página está (Tecnologia para Mensagens, Termos e Contratos)
  const MODULOS = itemGrupo(achar(chaveAtual).grupo);
  const SUPORTE = itemGrupo(PM.grupoSuporte);
  const dataAttrs = el => [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => a.name + '="' + esc(a.value) + '"').join(' ');
  const alvo = t => (t.href ? 'data-pv-href="' + esc(t.href) + '"' : t.attrs || '');
  function trilhaHTML(itens, voltar) {
    const seta = voltar ? '<button type="button" class="db-voltar" aria-label="Voltar" title="Voltar" ' + alvo(voltar) + '>' + SETA + '</button>' : '';
    const partes = itens.map((t, i) => {
      const atual = i === itens.length - 1;
      const texto = atual || !(t.href || t.attrs) ? '<b' + (atual ? ' aria-current="page"' : '') + '>' + esc(t.txt) + '</b>'
        : '<button type="button" ' + alvo(t) + '>' + esc(t.txt) + '</button>';
      const antes = i === 1 ? '<span class="db-coracao" aria-hidden="true">❤</span>' : '<span class="db-trilha-sep" aria-hidden="true">›</span>';
      return i ? antes + texto : texto;
    });
    return '<h1 class="db-trilha">' + seta + partes.join('') + '</h1>';
  }
  const agora = () => new Date().toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const cabHTML = (itens, voltar, nome, sub) => '<div class="db-cab-linha"><div class="db-cab-tit">' + trilhaHTML(itens, voltar) + '</div>' +
    '<div class="db-cab-col"><div class="db-cab-dir"><div class="db-gestor"><b>' + esc(nome) + '</b><small>' + esc(sub) + '</small></div></div></div></div>';

  // Mensagens, Termos e Contratos: a trilha do módulo (.adm-trilha: "Área de trabalho da ADM › Módulo › Tela") vira a oficial.
  // Voltar: tela inicial do módulo → grupo do menu (Tecnologia); telas internas → a tela anterior da trilha do módulo.
  const INICIO = { 'mensagens-adm': 'data-act="nav-grid"', 'controle-de-termos': 'data-act="nav-grid"', 'contratos-assinatura-digital': 'data-act="nav-inicio"' };
  function cabModulo(topo) {
    const mod = PM.porChave[chaveAtual];
    const nav = topo.querySelector('.adm-trilha');
    const partes = nav ? [...nav.children].filter(e => e.tagName !== 'I') : [];
    const modEl = partes[1];
    const resto = partes.slice(2);
    const modItem = { txt: mod?.nome || '', attrs: modEl?.dataset.act ? dataAttrs(modEl) : INICIO[chaveAtual] };
    const itens = [RAIZ, MODULOS, modItem];
    resto.forEach(e => itens.push(e.tagName === 'B' || !e.dataset.act ? { txt: e.textContent.trim() } : { txt: e.textContent.trim(), attrs: dataAttrs(e) }));
    const clicaveis = resto.filter(e => e.tagName !== 'B' && e.dataset.act);
    const atual = itens.at(-1).txt;
    // Contratos (PDF v3): a tela inicial é "Todos os contratos" (antes, "Tela principal"); nos outros dois, o grid
    const inicio = !nav || (!clicaveis.length && (chaveAtual !== 'contratos-assinatura-digital' || /^(tela principal|todos os contratos)$/i.test(atual)));
    const voltar = clicaveis.length ? { attrs: dataAttrs(clicaveis.at(-1)) } : inicio ? MODULOS : modItem;
    const nome = topo.querySelector('.adm-usu b')?.textContent.trim() || 'Armando';
    const sub = topo.querySelector('.adm-usu small')?.textContent.trim() || 'ADM';
    topo.classList.add('previa-cab');
    topo.insertAdjacentHTML('beforeend', cabHTML(itens, voltar, nome, sub));
  }

  // Suporte (só as telas da ADM; as do corretor seguem o cartão do PDF): cabeçalho com a trilha acima do cartão.
  // Voltar conforme a origem: grid aberto pelo setor da ADM → o setor; aberto pela visão geral do Suporte → a visão geral.
  const GRIDS_SUP = {
    lider: { setor: 'vendas-imoveis', nome: 'Grid 1 · Pedidos da equipe' },
    ti: { setor: 'suporte-tecnico-help-desk', nome: 'Grid 2 · T.I.' },
    sugestoes: { setor: 'diretoria-presidencia', nome: 'Grid 3 · Sugestões' },
    ouvidoria: { setor: 'diretoria-presidencia', nome: 'Grid 4 · Ouvidoria' },
    atrasados: { setor: 'suporte-tecnico-help-desk', nome: 'Grid 6 · Atrasados (+48 h)' }
  };
  const GRID_DO_DETALHE = { t6: 'lider', t7: 'lider', t8: 'ti', resolver: 'sugestoes' };
  const HUB = { txt: 'Visão geral', href: '#/adm' };
  function itensSetor(gridKey) {
    const g = GRIDS_SUP[gridKey];
    const origem = lerOrigem(gridKey);
    if (origem === 'hub') return { base: [RAIZ, SUPORTE, HUB], volta: HUB };
    if (origem === 'grupo') return { base: [RAIZ, SUPORTE], volta: SUPORTE };
    const { grupo, setor } = achar(g.setor);
    const setorItem = { txt: setor?.nome || g.setor, href: LS.raiz + 'dashboard-adm/index.html#/setor/' + g.setor };
    return { base: [RAIZ, { txt: grupo?.nome || '', href: LS.raiz + 'dashboard-adm/index.html#/setor/' + (grupo?.chave || '') }, setorItem], volta: setorItem };
  }
  function cabSuporte() {
    const p = partesHash(location.hash);
    const sub = p[1] || '';
    const tit = (app.querySelector('.cab h1')?.textContent || 'Suporte').trim();
    const cartaoVolta = app.querySelector('main.pagina [data-voltar]');
    let itens, voltar;
    if (!sub) { itens = [RAIZ, SUPORTE, { txt: HUB.txt }]; voltar = SUPORTE; }
    else if (GRIDS_SUP[sub] && !p[2]) { const s = itensSetor(sub); itens = [...s.base, { txt: GRIDS_SUP[sub].nome }]; voltar = s.volta; }
    else if (GRID_DO_DETALHE[sub] || sub === 'resp') {
      const doCartao = /^#\/adm\/([a-z]+)$/.exec(cartaoVolta?.getAttribute('href') || '');
      const gridKey = doCartao && GRIDS_SUP[doCartao[1]] ? doCartao[1] : GRID_DO_DETALHE[sub] || 'ti';
      const s = itensSetor(gridKey);
      const gridItem = { txt: GRIDS_SUP[gridKey].nome, href: '#/adm/' + gridKey };
      itens = [...s.base, gridItem, { txt: tit }];
      // a seta repete o "‹ VOLTAR" do cartão; sem ele, volta para o grid
      voltar = cartaoVolta && !doCartao ? { txt: '', href: cartaoVolta.getAttribute('href') } : gridItem;
    } else { itens = [RAIZ, SUPORTE, HUB, { txt: tit }]; voltar = HUB; }
    // o "‹ VOLTAR" do cartão vai para o mesmo lugar que a seta da trilha (hub e grids)
    if (cartaoVolta && voltar.href && (!sub || (GRIDS_SUP[sub] && !p[2]))) cartaoVolta.setAttribute('href', voltar.href);
    const cab = document.createElement('header');
    cab.className = 'previa-cab previa-cab-suporte';
    cab.innerHTML = cabHTML(itens, voltar, 'Armando Ferrari Neto', 'ADM · Suporte (prévia simulada)');
    const pagina = app.querySelector('main.pagina');
    if (pagina) pagina.before(cab); else app.prepend(cab);
  }

  function cabecalhos() {
    if (soAdm) {
      if (/^#\/adm(\/|$)/.test(location.hash) && !app.querySelector('.previa-cab-suporte') && app.querySelector('main.pagina')) cabSuporte();
      return;
    }
    app.querySelectorAll('.adm-topo:not(.previa-cab)').forEach(cabModulo);
    // tela de entrada (PIN): mesma trilha, com o módulo como tela atual; o voltar leva ao grupo do módulo (Tecnologia)
    app.querySelectorAll('.ent-topo:not(.previa-cab)').forEach(topo => {
      topo.classList.add('previa-cab');
      topo.insertAdjacentHTML('beforeend', cabHTML([RAIZ, MODULOS, { txt: PM.porChave[chaveAtual]?.nome || '' }], MODULOS, 'Armando', 'ADM · acesso restrito (senha master)'));
    });
  }
  // cliques da trilha que levam à ADM (ou a outra tela do Suporte)
  document.addEventListener('click', ev => {
    const el = ev.target.closest?.('.previa-cab [data-pv-href]');
    if (!el) return;
    ev.preventDefault();
    location.href = el.dataset.pvHref;
  });

  // ---------- Botões do GRID: "Mais..." (Popover Mais ações do Design Kit) ----------
  // Mesmo desenho e comportamento de agruparAcoes()/LS.balao (lib/kit/ls-base.js): o que não cabe na linha vai para o botão
  // amarelo "Mais..." com a contagem (+N); o balão mostra "Mais ações", o registro e os mesmos botões. Implementação própria
  // porque a do kit depende de LS.render (os módulos desenham o próprio #app) e copia o HTML dos botões; aqui os botões de
  // verdade vão para o balão e voltam ao fechar, então os cliques continuam sendo do módulo (data-act ou link).
  let balao = null;
  let origem = null;
  function fecharBalao() {
    if (!balao) return;
    balao.querySelectorAll('.gb').forEach(b => origem?.querySelector('.pm-guardados')?.append(b));
    balao.remove();
    balao = null;
    origem = null;
  }
  function registro(linha) {
    const tr = linha.closest('tr');
    const b0 = linha.querySelector('[data-cod], [data-id]');
    const cod = b0?.dataset.cod || b0?.dataset.id || tr?.querySelector('td')?.textContent.trim() || '';
    const celulas = tr ? [...tr.querySelectorAll('td')] : [];
    // nome do registro: a coluna do título (Mensagem, Título, Contrato, Assunto…), pelo cabeçalho da tabela
    const ths = [...(linha.closest('table')?.querySelectorAll('thead th') || [])].map(th => th.textContent.trim());
    const iNome = ths.findIndex(t => /^(mensagem|t[ií]tulo|contrato|assunto|corretor|nome)/i.test(t));
    const celNome = celulas[iNome];
    const nome = (tr?.dataset.nome || celNome?.querySelector('b, strong')?.textContent || celNome?.childNodes[0]?.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 48);
    return [nome, cod].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' · ');
  }
  function abrirBalao(botao) {
    const linha = botao.closest('.g-acoes');
    if (balao && origem === linha) { fecharBalao(); return; }
    fecharBalao();
    const guardados = linha.querySelector('.pm-guardados');
    if (!guardados) return;
    origem = linha;
    const total = guardados.children.length;
    const partes = registro(linha);
    balao = document.createElement('div');
    balao.className = 'gb-balao';
    balao.setAttribute('role', 'dialog');
    balao.setAttribute('aria-label', 'Mais ações');
    balao.innerHTML = '<div class="gb-balao-cab"><b>Mais ações</b><button type="button" class="gb-balao-x" aria-label="Fechar">✕</button></div>' +
      '<div class="gb-balao-sub">' + esc((partes ? partes + ' · ' : '') + total + (total === 1 ? ' ação' : ' ações')) + '</div><div class="gb-balao-grade"></div>';
    balao.querySelector('.gb-balao-grade').append(...guardados.children);
    document.body.append(balao);
    // abre para baixo; sem espaço embaixo e com mais espaço em cima, abre para cima (seta embaixo), como LS.balao
    const r = botao.getBoundingClientRect();
    const largura = balao.offsetWidth;
    const esquerda = Math.max(10, Math.min(innerWidth - largura - 10, r.right - largura));
    const abaixo = innerHeight - r.bottom - 20;
    const acimaEsp = r.top - 20;
    const acima = balao.offsetHeight > abaixo && acimaEsp > abaixo;
    balao.style.maxHeight = Math.max(120, acima ? acimaEsp : abaixo) + 'px';
    balao.classList.toggle('acima', acima);
    balao.style.left = esquerda + 'px';
    balao.style.top = (acima ? r.top - balao.offsetHeight - 10 : r.bottom + 10) + 'px';
    balao.style.setProperty('--seta', Math.max(16, Math.min(largura - 16, r.left + r.width / 2 - esquerda)) + 'px');
    abertoEm = Date.now();
    balao.querySelector('.gb')?.focus({ preventScroll: true });
  }
  // Todas as linhas da mesma tabela mostram o mesmo número de botões (k), para as colunas ficarem alinhadas.
  const botoesDa = linha => [...linha.querySelectorAll(':scope > .gb:not(.mais)')];
  function desfazer(linha) {
    const guardados = linha.querySelector('.pm-guardados');
    if (guardados) { linha.append(...guardados.children); guardados.remove(); }
    linha.querySelector(':scope > .gb.mais')?.remove();
  }
  function limitar(linha, k) {
    desfazer(linha);
    const botoes = botoesDa(linha);
    if (botoes.length <= k) return;
    const n = botoes.length - k;
    const mais = document.createElement('button');
    mais.type = 'button';
    mais.className = 'gb mais';
    mais.innerHTML = '<span class="gb-mais-ico" aria-hidden="true">+</span><span class="gb-mais-txt">Mais...</span><span class="gb-mais-n">+' + n + '</span>';
    mais.setAttribute('aria-haspopup', 'dialog');
    mais.setAttribute('aria-label', 'Mais ações: ' + n + (n === 1 ? ' ação' : ' ações'));
    const caixa = document.createElement('span');
    caixa.className = 'pm-guardados';
    caixa.hidden = true;
    caixa.append(...botoes.slice(k));
    linha.append(mais, caixa);
  }
  const area = el => { // primeiro ancestral com rolagem horizontal (ou o próprio #app)
    for (let p = el.parentElement; p && p !== app; p = p.parentElement) {
      const o = getComputedStyle(p).overflowX;
      if (o === 'auto' || o === 'scroll' || o === 'hidden') return p;
    }
    return app;
  };
  const sobra = (tabela, caixa) => tabela.getBoundingClientRect().right - caixa.getBoundingClientRect().right > 1 || caixa.scrollWidth > caixa.clientWidth + 1;
  function agrupar() {
    fecharBalao();
    precisaAgrupar = false;
    const tabelas = new Set([...app.querySelectorAll('.g-acoes')].map(l => l.closest('table') || l.parentElement));
    tabelas.forEach(tabela => {
      const linhas = [...tabela.querySelectorAll('.g-acoes')];
      linhas.forEach(desfazer);
      tabela.style.minWidth = '';
      const caixa = area(tabela);
      if (!caixa.clientWidth || !sobra(tabela, caixa)) return;
      // a largura mínima fixa do grid (ex.: 1180 px) existe para caber todos os botões; com o "Mais..." ela é liberada
      if (tabela.tagName === 'TABLE') tabela.style.minWidth = 'auto';
      const max = Math.max(...linhas.map(l => botoesDa(l).length));
      // a ação principal (o 1º botão) fica sempre na linha, como no kit
      for (let k = max - 1; k >= 1; k--) {
        linhas.forEach(l => limitar(l, k));
        if (!sobra(tabela, caixa)) break;
      }
      // tela estreita (celular): nem com 1 botão a tabela cabe; como no kit, fica a ação principal + "Mais..." e a tabela
      // rola dentro do próprio grid (a página não ganha rolagem lateral)
    });
    vigiarLargura(tabelas);
  }
  // 29/12/2026 · ao abrir ou recarregar, a caixa do grid ainda muda de largura depois do primeiro cálculo (botões de teste, fonte,
  // barra de rolagem) e cortava o último botão. A conta é refeita quando a largura da caixa ou da tabela muda, antes de a tela ser pintada.
  // Teto de contas seguidas: se refazer a conta mudar a própria largura (barra de rolagem que vai e volta), ela não se repete sem fim.
  const TETO_SEGUIDAS = 8;
  let seguidas = 0;
  let zerarSeguidas = 0;
  let medidas = new Map();
  let agrupadas = [];
  const larguraDe = el => Math.round(el.getBoundingClientRect().width);
  const vigia = window.ResizeObserver ? new ResizeObserver(() => {
    if (![...medidas].some(([el, largura]) => el.isConnected && larguraDe(el) !== largura)) return;
    refazer();
  }) : null;
  function vigiarLargura(tabelas) {
    vigia?.disconnect();
    medidas = new Map();
    agrupadas = [...tabelas];
    agrupadas.forEach(tabela => [tabela, area(tabela)].forEach(el => medidas.set(el, larguraDe(el))));
    medidas.forEach((largura, el) => vigia?.observe(el));
  }
  function refazer() {
    if (seguidas >= TETO_SEGUIDAS) return;
    seguidas++;
    clearTimeout(zerarSeguidas);
    zerarSeguidas = setTimeout(() => { seguidas = 0; }, 500);
    precisaAgrupar = true;
    processar();
  }
  // Fonte que chega depois muda a largura dos botões sem mudar a da caixa. Com o balão "Mais..." aberto e tudo cabendo, ele fica aberto.
  function fonteChegou() {
    if (balao && !agrupadas.some(t => t.isConnected && sobra(t, area(t)))) return;
    refazer();
  }

  // ---------- redesenho do módulo: cabeçalho e "Mais..." de novo ----------
  let agendado = 0;
  let precisaAgrupar = false;
  function processar() {
    obs.disconnect();
    try {
      cabecalhos();
      if (precisaAgrupar) agrupar();
    } finally { obs.observe(app, { childList: true, subtree: true }); }
  }
  const agendar = () => { cancelAnimationFrame(agendado); agendado = requestAnimationFrame(processar); };
  const obs = new MutationObserver(muts => {
    if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches?.('.g-acoes, table, tr') || n.querySelector?.('.g-acoes'))))) precisaAgrupar = true;
    if (muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) agendar();
  });
  obs.observe(app, { childList: true, subtree: true });
  // só a altura mudou (barra do navegador no celular): o grid é o mesmo e o balão fica aberto
  let larguraJanela = innerWidth;
  window.addEventListener('resize', () => {
    if (innerWidth === larguraJanela) return;
    larguraJanela = innerWidth;
    seguidas = 0;
    precisaAgrupar = true;
    agendar();
  });
  document.fonts?.addEventListener?.('loadingdone', fonteChegou);
  window.addEventListener('hashchange', agendar);
  precisaAgrupar = true;
  processar();

  document.addEventListener('click', ev => {
    const mais = ev.target.closest?.('.gb.mais');
    if (mais && mais.closest('#app')) { ev.preventDefault(); abrirBalao(mais); return; }
    if (ev.target.closest?.('.gb-balao-x')) { fecharBalao(); return; }
    // um botão do balão dispara a ação do módulo (o clique segue normalmente) e o balão fecha logo depois
    if (balao && ev.target.closest?.('.gb-balao .gb')) { setTimeout(fecharBalao, 0); return; }
    if (balao && !ev.target.closest?.('.gb-balao')) fecharBalao();
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && balao) { const m = origem?.querySelector('.gb.mais'); fecharBalao(); m?.focus(); } });
  // rolar a página fecha o balão (como no kit); a rolagem que chega logo depois do toque que abriu o balão é ignorada
  let abertoEm = 0;
  window.addEventListener('scroll', ev => {
    if (!balao || Date.now() - abertoEm < 300 || balao.contains(ev.target)) return;
    fecharBalao();
  }, true);
})();
