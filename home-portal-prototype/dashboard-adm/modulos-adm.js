/* ===== Módulos ADM · acréscimos ao Dashboard ADM, sem mudar os outros arquivos dele =====
   Carregado em dashboard-adm/index.html logo depois de app-adm.js, fora do bloco gerado por npm run modulos:adm.
   1. Menu lateral (14/12/2026; revisto em 17/12): Mensagens, Termos e Contratos no começo de Tecnologia e "Encerrar a sessão (PIN)"
      no fim dele; grupo "Suporte" abaixo de Marketing (visão geral e grids da ADM). O grupo "Módulos ADM" saiu do menu em 17/12/2026:
      #/setor/modulos-adm (favoritos, links antigos) abre Tecnologia.
      Os sete cadastros continuam no setor Pessoas & contratação › Cadastros.
   2. Suporte v2 nos setores que já existiam (mesmos lugares do menu do Diego, 09/12/2026):
      Tecnologia › Suporte técnico / Help desk = grid padrão da T.I. e protocolos atrasados;
      Clientes e negócios › Vendas imóveis = pedidos do líder (provisório); Direção e gestão › Diretoria = sugestões e ouvidoria.
   3. Clientes e negócios › Captação de imóveis abre direto o grid das captações (app/dashboard/lojas), sem escolher o tipo.
      Visitas de Imóveis em Clientes e negócios › Visitas de Imóveis (botão no menu e no quadro do setor).
   4. #/sair (Encerrar a sessão do PIN): o próximo módulo aberto pede o PIN de novo; a tela volta para Tecnologia.
   Depende de LS (kit), LS.moldura, LS.adm, LS.app (app-adm.js) e components/modulos-adm/modulos-adm.js, carregados antes. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const esc = LS.esc;
  // ---------- 1. Tecnologia e Suporte (definidos em components/modulos-adm/modulos-adm.js) ----------
  const { grupos: GRUPOS, porChave, instalar, TECNOLOGIA, CHAVES_ANTIGAS } = window.PREVIA_MODULOS_ADM;
  instalar(LS.moldura.catalogo);

  // sessão do PIN dos módulos (mesma chave lida por app/adm/*/js/8b-entrada.js e pelo Suporte)
  const CHAVE_ENTRADA = 'lovesale_previa_adm_entrada_v1';
  function encerrarPin() {
    try { const st = JSON.parse(localStorage.getItem(CHAVE_ENTRADA)) || {}; delete st.ate; localStorage.setItem(CHAVE_ENTRADA, JSON.stringify(st)); } catch (e) { /* sem armazenamento */ }
  }
  function abrirModulo(m) {
    if (m.href) location.href = m.href;
    else if (m.rota === 'sair') {
      encerrarPin();
      avisarPin();
      LS.ir('setor/' + TECNOLOGIA);
    } else LS.ir(m.rota);
  }
  // Setores que abrem direto a página do módulo, sem tela de quadros no meio.
  const ABRE_DIRETO = { 'captacao-de-imoveis': LS.raiz + 'app/dashboard/lojas/index.html#/adm/1' };
  // O menu lateral e os quadros usam data-act="adm-setor"; para os módulos, o clique abre a página do módulo.
  document.addEventListener('click', ev => {
    const el = ev.target.closest?.('[data-act="adm-setor"]');
    const m = el && (porChave[el.dataset.v] || (ABRE_DIRETO[el.dataset.v] && { href: ABRE_DIRETO[el.dataset.v] }));
    if (!m) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    abrirModulo(m);
  }, true);

  function avisarPin() {
    setTimeout(() => LS.toast('Sessão encerrada: o próximo módulo aberto pede a senha master (PIN) de novo.'), 50);
  }

  // ---------- 2. Suporte v2 nos setores ----------
  const SUPORTE_NOS_SETORES = {
    'suporte-tecnico-help-desk': [
      { tit: 'Protocolos SUP · grid padrão', emoji: '🛠️', href: LS.raiz + 'app/suporte/index.html#/adm/ti', linha: 'Suporte v2 · grid 2 · T.I.' },
      { tit: 'Protocolos atrasados (+48 h)', emoji: '⏰', href: LS.raiz + 'app/suporte/index.html#/adm/atrasados', linha: 'Suporte v2 · grid 6 · provisório' }
    ],
    'vendas-imoveis': [
      { tit: 'Suporte · pedidos da minha equipe', emoji: '👥', href: LS.raiz + 'app/suporte/index.html#/adm/lider', linha: 'Suporte v2 · grid 1 · líder (provisório)' }
    ],
    'diretoria-presidencia': [
      { tit: 'Sugestões de melhoria', emoji: '💡', href: LS.raiz + 'app/suporte/index.html#/adm/sugestoes', linha: 'Suporte v2 · grid 3 · gestor' },
      { tit: 'Ouvidoria sigilosa', emoji: '🔐', href: LS.raiz + 'app/suporte/index.html#/adm/ouvidoria', linha: 'Suporte v2 · grid 4 · só o principal gestor' }
    ]
  };

  // ---------- 3. outros módulos nos setores ----------
  // Botões direto (sem pop-up), um card por destino do módulo de visitas.
  const VISITAS_BASE = LS.raiz + 'app/dashboard/visitas/index.html';
  const CARDS_VISITAS = [
    { tit: 'Nova Visitação', emoji: '＋', href: VISITAS_BASE, linha: 'Visitação de imóvel' },
    { tit: 'Minhas Visitações', emoji: '📋', href: VISITAS_BASE + '#/meus-pedidos', linha: 'Visitações do usuário logado' },
    { tit: 'Visitações', emoji: '🗂', href: VISITAS_BASE + '#/pedidos', linha: 'Grid de visitações' },
    { tit: 'Avaliações', emoji: '📝', href: VISITAS_BASE + '#/avaliacoes', linha: 'Avaliações e respostas enviadas pelo corretor' }
  ];
  const PROPOSTA_BASE = LS.raiz + 'app/adm/proposta-rapida/index.html';
  const CARDS_PROPOSTAS = [
    { tit: 'Proposta rápida?', emoji: '⚡', href: PROPOSTA_BASE + '#/mensagem-inicial', linha: 'Mensagem inicial e cadastro rápido' },
    { tit: 'Propostas', emoji: '📋', href: PROPOSTA_BASE + '#/propostas-adm', linha: 'Propostas de todos os líderes' },
    { tit: 'Propostas para aprovação', emoji: '✅', href: PROPOSTA_BASE + '#/aprovacao', linha: 'Grid do líder de vendas e ADM' },
    { tit: 'Aprovar proposta (Área de serviço)', emoji: '👤', href: PROPOSTA_BASE + '#/aprovo', linha: 'Aprovação de comprador, corretor e captador' }
  ];
  const CARDS_NOS_SETORES = {
    'vendas-imoveis': CARDS_VISITAS,
    'visitas-de-imoveis': CARDS_VISITAS,
    'propostas': CARDS_PROPOSTAS
  };

  // ---------- telas próprias da prévia, dentro da moldura do Roberto ----------
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  function achar(chave) {
    const grupo = LS.moldura.catalogo.find(c => c.chave === chave || c.setores.some(s => s.chave === chave));
    return { grupo, setor: grupo?.setores.find(s => s.chave === chave) };
  }
  function tela(id, nome, { grupo, setor, extra, conteudo }) {
    const trilha = [raiz];
    if (grupo) trilha.push({ txt: grupo.nome, act: 'adm-setor', v: grupo.chave });
    if (setor) trilha.push(extra ? { txt: setor.nome, act: 'adm-setor', v: setor.chave } : { txt: setor.nome });
    if (extra) trilha.push({ txt: extra });
    const caminho = ADM.caminho(trilha, trilha.at(-2));
    return [id, nome, LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo, grupo, setor })];
  }
  const aviso = txt => '<p class="previa-nota" role="note">' + txt + '</p>';

  function telaPrevia(rota) {
    const chave = rota.startsWith('setor/') ? rota.slice(6) : '';
    const proprio = GRUPOS.find(g => g.chave === chave);
    if (proprio) {
      // mesmos quadros do setor; o Suporte usa o cartão compacto, só com ícone e título
      const nota = proprio.chave === 'suporte' ? aviso('Suporte (prévia simulada, dados fictícios): os grids da ADM e a visão geral. ' +
        'O perfil de quem vê cada grid é escolhido em "Ver como", no topo do Suporte. A tela do corretor fica no site, em Mais informações › Suporte.') : '';
      const conteudo = nota + ADM.quadros({ numerar: false, compacto: proprio.chave === 'suporte', itens: proprio.setores.map(m => ({ tit: m.nome, emoji: m.emoji, act: 'adm-setor', v: m.chave, linha: m.linha })) });
      return tela('grupo-' + proprio.chave, proprio.nome, { grupo: proprio, conteudo });
    }
    const m = porChave[chave];
    if (m) {
      const { grupo, setor } = achar(chave);
      const conteudo = '<section class="card db-setor-vazio"><h2>' + esc(m.nome) + '</h2><p class="mp">' + esc(m.linha) + '.</p>' +
        '<p><button type="button" class="btn azul" data-act="adm-setor" data-v="' + esc(m.chave) + '">Abrir ' + esc(m.nome) + '</button></p></section>';
      return tela('modulo-' + chave, m.nome, { grupo, setor, conteudo });
    }
    const itens = SUPORTE_NOS_SETORES[chave];
    if (itens) {
      const { grupo, setor } = achar(chave);
      const conteudo = aviso('Módulo Suporte v2 (prévia simulada, dados fictícios): os quadros abrem os grids da ADM do Suporte. ' +
        'O perfil de quem vê cada grid é escolhido em "Ver como", no topo do Suporte.') + ADM.quadros({ itens });
      return tela('setor-' + chave, setor.nome, { grupo, setor, conteudo });
    }
    // endereço antigo salvo nos favoritos: troca pela página do módulo, sem deixar esta no histórico
    if (ABRE_DIRETO[chave]) {
      const { grupo, setor } = achar(chave);
      location.replace(ABRE_DIRETO[chave]);
      return tela('setor-' + chave, setor.nome, { grupo, setor, conteudo: aviso('Abrindo as captações…') });
    }
    const cards = CARDS_NOS_SETORES[chave];
    if (cards) {
      const { grupo, setor } = achar(chave);
      return tela('setor-' + chave, setor.nome, { grupo, setor, conteudo: ADM.quadros({ itens: cards }) });
    }
    return null;
  }

  const renderOriginal = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    // endereço antigo do grupo Módulos ADM: troca pelo de Tecnologia, sem deixar o antigo no histórico
    const nova = String(rota || '').startsWith('setor/') && CHAVES_ANTIGAS[rota.slice(6)];
    if (nova) {
      rota = 'setor/' + nova;
      history.replaceState(null, '', location.pathname + location.search + '#/' + rota);
    }
    if (LS.auth.atual()?.role !== 'SUPERADM') return renderOriginal(rota); // o original leva ao Login
    const r = telaPrevia(rota);
    if (!r) return renderOriginal(rota);
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };

  // "Encerrar a sessão (PIN)" vindo da moldura de um módulo (#/sair): encerra e mostra Tecnologia
  if (location.hash === '#/sair') {
    encerrarPin();
    history.replaceState(null, '', location.pathname + location.search + '#/setor/' + TECNOLOGIA);
    document.addEventListener('DOMContentLoaded', avisarPin);
  }
})();
