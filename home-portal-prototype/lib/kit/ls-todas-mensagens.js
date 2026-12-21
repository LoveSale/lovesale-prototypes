/* Love Sale · Design Kit · Todas as Mensagens (ls-todas-mensagens.js)
   Tela padrão do botão TODAS AS MENSAGENS (job v3, 17/12/2026), igual para qualquer role e para a ADM (somente leitura).
   Inspirada no desenho do PDF (botões à esquerda, faixa com o contador, filtros, grid e janela de leitura),
   montada só com peças do kit: .gadv, .chip, .selo, .pill, .btn, LS.modal e tokens --ls-*.
   As regras ficam em lib/api/todas-mensagens.js (window.ApiTodasMensagens), carregado antes deste arquivo.
   Para plugar numa role: UI.todasMensagens({ papel, reg, usuario, voltar }) na rota do módulo
   e UI.rotuloTodasMensagens(papel, reg) no cartão da área de trabalho. */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = (LS.ui = LS.ui || {});
  const esc = LS.esc;
  const API = () => window.ApiTodasMensagens;

  // ---------- estado da tela (só na memória: ao sair e voltar, a ordem padrão volta) ----------
  const filtroInicial = () => ({ aba: 'todas', busca: '', de: '', ate: '', setor: [], ref: [], ultimas10: false, limite: 0 });
  let filtro = filtroInicial();
  let ctx = null;
  let naTela = false;
  let visiveis = [];
  // Ordem da janela de leitura: as mensagens do grid no momento em que a janela abriu.
  let navegacao = [];
  window.addEventListener('ls:render', () => {
    if (document.querySelector('#app .tm-layout[data-tm-usuario]')) return;
    if (naTela) filtro = filtroInicial();
    naTela = false;
  });
  UI.todasMensagensReiniciar = () => {
    filtro = filtroInicial();
  };

  // ---------- peças ----------
  const seloSetor = nome => {
    const s = API().setor(nome);
    return '<span class="selo s-' + s.cor + ' tm-setor">' + esc(s.nome) + '</span>';
  };
  // Botão da coluna da esquerda: ícone, título e explicação curta.
  UI.tmBotaoLado = ({ ico, titulo, sub = '', act, v = '', on = false, href = '', voltar = false, alternavel = false }) => {
    const miolo = '<span class="tm-lado-ico" aria-hidden="true">' + ico + '</span><span><b>' + esc(titulo) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>';
    const cls = 'tm-lado-bt' + (on ? ' on' : '') + (voltar ? ' tm-voltar' : '');
    if (href) return '<a class="' + cls + '" href="' + esc(href) + '" data-balao="' + esc(act) + '">' + miolo + '</a>';
    return '<button type="button" class="' + cls + '" data-act="' + esc(act) + '"' + (v ? ' data-v="' + esc(v) + '"' : '') +
      (alternavel ? ' aria-pressed="' + on + '"' : '') + '>' + miolo + '</button>';
  };
  UI.tmLado = (titulo, botoes) =>
    '<aside class="tm-lado" aria-label="' + esc(titulo || 'Consultas') + '">' + botoes.join('') + '</aside>';
  // Dropdown de múltipla escolha da coluna lateral (setor, referência): primeira opção marca/desmarca todos.
  const TODOS = '__todos__';
  UI.tmDropdown = ({ id, rotulo, ico, opcoes, selecionados }) => {
    const titulo = '<span class="tm-lado-ico" aria-hidden="true">' + ico + '</span><span><b>' + esc(rotulo) + '</b></span>';
    const todosMarcados = opcoes.length > 0 && opcoes.every(o => selecionados.includes(o.v));
    const caixaTodos =
      '<label class="tm-todos"><input type="checkbox" value="' + TODOS + '"' + (todosMarcados ? ' checked' : '') + '> <b>Marcar/desmarcar todos</b></label>';
    const itens = opcoes
      .map(o => '<label><input type="checkbox" value="' + esc(o.v) + '"' + (selecionados.includes(o.v) ? ' checked' : '') + '> ' + (o.rotulo || esc(o.v)) + '</label>')
      .join('');
    return '<details class="tm-setores" id="' + id + '">' +
      '<summary class="tm-lado-bt' + (selecionados.length ? ' on' : '') + '">' + titulo + '<span class="tm-setores-seta" aria-hidden="true">▾</span></summary>' +
      '<div class="tm-setores-opcoes" role="group" aria-label="' + esc(rotulo) + '">' + caixaTodos + itens + '</div></details>';
  };
  UI.tmSetoresDropdown = (id, selecionados) =>
    UI.tmDropdown({
      id,
      rotulo: 'Por setor que enviou',
      ico: '🏢',
      opcoes: API().SETORES.map(({ nome }) => ({ v: nome })),
      selecionados
    });
  UI.tmReferenciasDropdown = (id, selecionados, referencias) =>
    UI.tmDropdown({
      id,
      rotulo: 'Consultar por referência',
      ico: '🏷️',
      opcoes: referencias.map(r => ({ v: r.v, rotulo: esc(r.v) + ' <span class="cnt">' + r.n + '</span>' })),
      selecionados
    });
  // O filtro redesenha a grade. Reabra o seletor e mantenha o foco na opção alterada.
  UI.tmAoMudarSetores = (id, atualizar) => {
    document.addEventListener('change', ev => {
      const campo = ev.target;
      if (!campo.matches('input[type="checkbox"]') || campo.closest('.tm-setores')?.id !== id) return;
      const caixa = campo.closest('.tm-setores');
      const todas = Array.from(caixa.querySelectorAll('input[type="checkbox"]'));
      const valores = todas.filter(opcao => opcao.value !== TODOS).map(opcao => opcao.value);
      const marcados =
        campo.value === TODOS
          ? campo.checked
            ? valores
            : []
          : todas.filter(opcao => opcao.checked && opcao.value !== TODOS).map(opcao => opcao.value);
      atualizar(marcados);
      const seletor = document.getElementById(id);
      if (!seletor) return;
      seletor.open = true;
      Array.from(seletor.querySelectorAll('input')).find(opcao => opcao.value === campo.value)?.focus();
    });
  };
  UI.tmFaixa = ({ titulo, sub, pill, pills, extra = '' }) => {
    const lista = Array.isArray(pills) && pills.length ? pills : pill ? [pill] : [];
    const selos = lista.length || extra ? '<div class="tm-pills">' + lista.map(p => '<span class="pill">' + esc(p) + '</span>').join('') + extra + '</div>' : '';
    return '<header class="tm-faixa"><div><h2><span aria-hidden="true">💬</span>' + esc(titulo) + '</h2>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>' + selos + '</header>';
  };

  // Rótulo do botão da área de trabalho (sem contador no texto; a contagem vai no sino padrão do card).
  UI.rotuloTodasMensagens = () => 'TODAS AS MENSAGENS';

  const textoMensagem = (m, nome) => UI.formatar(String(m.texto || '').replace(/\[nome\]/g, nome || 'usuário'));
  const codigo = m => m.cod + (m.correcao ? ' · correção' : '');
  const dataCurta = iso => (iso ? iso.split('-').reverse().join('/') : '');

  function linha(m) {
    const ro = ctx.somenteLeitura;
    const check = '<input type="checkbox" class="tm-check" data-act="tm-lido" data-id="' + esc(m.id) + '"' + (m.lida ? ' checked' : '') + (ro ? ' disabled' : '') +
      ' aria-label="' + (m.lida ? 'Marcar como não lida: ' : 'Marcar como lida: ') + esc(m.titulo) + '">';
    const termo = m.termo
      ? m.aceite
        ? '<span class="selo s-verde tm-mini">Assinado ✓</span>'
        : '<span class="selo tm-selo-pendente tm-mini">Aguardando aceite</span>'
      : '';
    const cls = (m.lida ? 'tm-lida' : 'tm-nl') + (m.termoPendente ? ' tm-pendente' : '');
    return '<tr class="' + cls + '"><td class="tm-c-check">' + check + '</td>' +
      '<td class="tm-c-data">' + (m.lida ? '' : '<span class="tm-ponto" aria-hidden="true"></span>') + esc(m.quando) + '</td>' +
      '<td class="tm-c-ref"><span class="tm-titulo">' + esc(m.titulo) + '</span><span class="tm-ref-linha"><small>' + esc(m.ref) + '</small>' + termo + '</span></td>' +
      '<td>' + seloSetor(m.setor) + '</td>' +
      '<td class="tm-c-cod">' + esc(codigo(m)) + '</td>' +
      '<td class="tm-c-acao"><button type="button" class="gb' + (m.lida ? ' feito' : ' prim') + '" data-act="tm-abrir" data-id="' + esc(m.id) + '"><span aria-hidden="true">👁</span>Abrir</button></td></tr>';
  }
  function corpoGrade(itens) {
    if (!itens.length) return '<tr><td colspan="6"><div class="tc-vazio"><b>Nenhuma mensagem encontrada.</b><span>Troque o filtro ou limpe a busca.</span></div></td></tr>';
    const html = [];
    itens.forEach((m, i) => {
      const anterior = itens[i - 1];
      if (filtro.ultimas10 && i === 0) html.push('<tr class="tm-divisao"><td colspan="6">🔝 ÚLTIMAS 10 NO TOPO · mesmo as já lidas</td></tr>');
      if (filtro.ultimas10 && i === 10) html.push('<tr class="tm-divisao"><td colspan="6">Ordem padrão · não lidas em cima</td></tr>');
      const separa = !filtro.ultimas10 || i >= 10;
      if (separa && m.lida && !m.termoPendente && (!anterior || !anterior.lida || anterior.termoPendente || (filtro.ultimas10 && i === 10)))
        html.push('<tr class="tm-divisao tm-div-lidas"><td colspan="6">✓ JÁ LIDAS · ficam no final da folha</td></tr>');
      html.push(linha(m));
    });
    return html.join('');
  }
  // Filtros em uso, com o botão de limpar.
  function emUso() {
    const t = [];
    if (filtro.de || filtro.ate) t.push('Período: ' + (dataCurta(filtro.de) || 'início') + ' a ' + (dataCurta(filtro.ate) || 'hoje'));
    if (filtro.setor.length) t.push('Setores: ' + filtro.setor.join(', '));
    if (filtro.ref.length) t.push('Referências: ' + filtro.ref.join(', '));
    if (filtro.ultimas10) t.push('Últimas 10 no topo');
    if (!t.length) return '';
    return '<div class="tm-emuso" role="status"><span>' + t.map(esc).join(' · ') + '</span><button type="button" class="btn contorno" data-act="tm-limpar">Limpar filtros</button></div>';
  }

  // ---------- tela ----------
  // somenteLeitura: visão da ADM (não marca "Já li" nem aceita). lado: botões próprios no lugar dos do usuário.
  UI.todasMensagens = ({ papel, reg, usuario = '', voltar = { act: 'ir', v: 'area' }, voltarSub = 'para minha área de serviço', suporteRota = 'suporte', somenteLeitura = false, aviso = '' }) => {
    ctx = { papel, reg, usuario, somenteLeitura };
    naTela = true;
    const l = API().listar(papel, reg, { ...filtro, limite: filtro.limite || API().POR_PAGINA });
    visiveis = l.itens;
    const chip = (v, txt, n) => '<button type="button" class="chip' + (filtro.aba === v ? ' on' : '') + '" data-act="tm-aba" data-v="' + v + '">' + esc(txt) + (n === undefined ? '' : ' (' + n + ')') + '</button>';
    const voltarAttr = voltar.href ? { href: voltar.href } : { act: voltar.act === 'ir' ? 'tm-voltar' : voltar.act, v: voltar.v };
    const contagemRefs = contar(todasDoUsuario(), 'ref');
    const referencias = Object.keys(contagemRefs)
      .sort((a, b) => a.localeCompare(b, 'pt-BR'))
      .map(v => ({ v, n: contagemRefs[v] }));
    const lado = UI.tmLado('TODAS AS MENSAGENS', [
      UI.tmBotaoLado({ ico: '📅', titulo: 'Consultar por período', sub: 'do dia X até o dia Y', act: 'tm-periodo', on: !!(filtro.de || filtro.ate) }),
      UI.tmSetoresDropdown('tm-setores', filtro.setor),
      UI.tmReferenciasDropdown('tm-refs', filtro.ref, referencias),
      UI.tmBotaoLado({ ico: '🔝', titulo: 'Últimas 10 no topo', sub: 'traz as 10 mais recentes', act: 'tm-ultimas10', on: filtro.ultimas10 }),
      somenteLeitura ? '' : UI.tmBotaoLado({ ico: '🛟', titulo: 'Suporte', sub: 'fale com o suporte da rede', act: 'tm-suporte', v: suporteRota }),
      UI.tmBotaoLado({ ico: '◀', titulo: 'Voltar', sub: voltarSub, voltar: true, act: voltarAttr.act || 'tm-voltar', v: voltarAttr.v || '', href: voltarAttr.href || '' })
    ]);
    const pills = [
      ...(somenteLeitura ? ['Somente leitura'] : []),
      'Não lidas ' + l.naoLidas,
      l.termosPendentes === 1 ? '1 termo aguardando aceite' : l.termosPendentes + ' termos aguardando aceite',
      'Total: ' + l.todas.length + (l.todas.length === 1 ? ' mensagem' : ' mensagens') + ' · carregando ' + API().POR_PAGINA + ' por vez'
    ];
    const busca = '<label class="tm-busca"><span aria-hidden="true">🔎</span><input data-tm-busca="1" value="' + esc(filtro.busca) + '" placeholder="Buscar por código ou palavra" aria-label="Buscar por código ou palavra"></label>';
    const pe = '<div class="tm-pe"><span>Mostrando ' + l.itens.length + ' de ' + l.total + (l.total === 1 ? ' mensagem' : ' mensagens') + ' · ' + API().POR_PAGINA + ' por vez</span>' +
      (l.mais ? '<button type="button" class="btn contorno" data-act="tm-ver-mais">Ver mais</button>' : '') + '</div>';
    return '<main class="conteudo tm"><div class="tm-container">' +
      UI.tmFaixa({ titulo: 'TODAS AS MENSAGENS', sub: usuario, pills }) +
      '<div class="tm-layout" data-tm-usuario="' + esc(papel + '|' + reg) + '">' + lado +
      '<section class="tm-main">' +
      aviso +
      '<div class="tm-filtros chips">' + busca + chip('todas', 'Todas') + chip('naolidas', 'Não lidas', l.naoLidas) + chip('termos', 'Com termo', l.termos) + '</div>' +
      emUso() +
      '<div class="tabwrap"><table class="gadv tm-grade"><thead><tr><th class="tm-c-check">Já lido</th><th>Dia / hora</th><th>Referência da mensagem</th><th>Setor que enviou</th><th>Código</th><th class="tm-c-acao">Ação</th></tr></thead><tbody>' +
      corpoGrade(l.itens) + '</tbody></table></div>' + pe +
      '</section></div></div></main>';
  };

  // ---------- janela de leitura ----------
  function abrirMensagem(id) {
    const i = navegacao.indexOf(id);
    if (i < 0) return;
    if (!ctx.somenteLeitura) API().abrir(ctx.papel, ctx.reg, id);
    const m = API().listar(ctx.papel, ctx.reg).todas.find(x => x.id === id);
    if (!m) return;
    const ro = ctx.somenteLeitura;
    const para = m.para.reg ? ctx.usuario || m.para.reg : API().PAPEIS[ctx.papel].todos;
    const oficialTermo = m.termo && API().termoOficial ? API().termoOficial(m.termo) : { codigo: '', versao: '', rotulo: '', conteudo: '' };
    const esperadoTermo = m.termo ? { codigo: oficialTermo.codigo, versao: oficialTermo.versao, referencia: oficialTermo.rotulo } : null;
    const precisaLerNova = !!(m.termo && !m.aceite && m.leituraPendente && (!oficialTermo.rotulo || m.leituraPendente === oficialTermo.rotulo || m.leituraPendente === 'nova'));
    const avisoNovaVersao = precisaLerNova
      ? '<div class="tm-aviso-nova-versao" role="alert">Este termo foi atualizado para <b>' + esc(oficialTermo.rotulo || 'uma nova versão') + '</b>. Clique em <b>Ver termo</b> para ler a nova versão antes de aceitar.</div>'
      : '';
    const docConteudo = m.termo
      ? typeof LS.termos?.cartao === 'function'
        ? LS.termos.cartao({
            titulo: m.termo.arquivo,
            conteudo: oficialTermo.conteudo || API().conteudoTermo(m, ctx.usuario),
            codigo: oficialTermo.codigo,
            versao: oficialTermo.versao
          })
        : '<b>' + esc(m.termo.arquivo) + '</b>' + UI.formatar(API().conteudoTermo(m, ctx.usuario))
      : '';
    const anexo = m.termo
      ? '<div class="tm-anexo"><span>📄 <b>' + esc(m.termo.arquivo) + '</b>' + (m.termo.prazo && !m.aceite ? '<small>Aceite até ' + esc(m.termo.prazo) + '</small>' : '') + '</span>' +
        '<span class="tm-anexo-acoes"><button type="button" class="btn contorno" data-act="tm-ler-doc" data-id="' + esc(m.id) + '" data-ref="' + esc(oficialTermo.rotulo || '') + '" aria-expanded="false" aria-controls="tm-doc">👁 Ver termo</button>' +
        (m.aceite
          ? '<span class="selo s-verde">' + (m.termo.tipo === 'contrato' ? 'Assinado' : 'aceito') + ' ✓ · ' + esc(m.aceite.em) + '</span>'
          : '<span class="selo tm-selo-pendente">' + (ro ? 'Aguardando aceite do usuário' : 'Aguardando aceite') + '</span>') + '</span></div>' +
        '<div class="tm-doc" id="tm-doc" hidden>' + docConteudo + '</div>' +
        (m.aceite ? '<p class="tm-aceite-info">Aceite registrado em ' + esc(m.aceite.em) + ' por ' + esc(m.aceite.por) + '. O aceite não pode ser desfeito.</p>' : '')
      : '';
    const acaoMsg = m.acao?.rotulo
      ? '<div class="tm-ler-acao"><button type="button" class="btn azul" data-act="tm-acao-msg">✍ ' + esc(m.acao.rotulo) + '</button></div>'
      : '';
    const rodapeMsg = m.rodape?.esquerda || m.rodape?.direita
      ? '<div class="tm-ler-rodape"><span>' + esc(m.rodape.esquerda || '') + '</span><span>' + esc(m.rodape.direita || '') + '</span></div>'
      : '';
    const reenvio = m.reenvios.length ? '<p class="tm-aceite-info">Reenviada pela ADM em ' + esc(m.reenvios.at(-1).em) + '.</p>' : '';
    const rotuloLista = filtro.aba === 'naolidas' ? ' não lidas' : '';
    const corpo = '<div class="tm-ler-topo"><div><b>Setor:</b> ' + seloSetor(m.setor) + '</div><div><b>Dia / hora:</b> ' + esc(m.quando) + '</div>' +
      '<div><b>Referência:</b> ' + esc(m.ref) + '</div><div><b>Para:</b> ' + esc(para) + '</div></div>' +
      avisoNovaVersao +
      '<div class="tm-ler-texto">' + textoMensagem(m, ctx.usuario) + '</div>' + acaoMsg + anexo + reenvio + rodapeMsg +
      '<p class="tm-ler-pos">Mensagem ' + (i + 1) + ' de ' + navegacao.length + rotuloLista + ' · código ' + esc(codigo(m)) + (m.lida ? ' · ✓ lida' + (m.lidaEm ? ' em ' + esc(m.lidaEm) : '') : ' · não lida') + '</p>';
    const ir = k => () => {
      abrirMensagem(navegacao[k]);
      return false;
    };
    const botoes = [{ txt: '◀ Anterior', cls: 'contorno', desligado: i === 0, fn: i > 0 ? ir(i - 1) : null }];
    const pendenteAgora = () => !!API().listar(ctx.papel, ctx.reg).todas.find(x => x.id === m.id)?.leituraPendente;
    if (m.termo && !m.aceite && !ro) botoes.push({ txt: '✍ Aceitar termo', cls: 'amarelo', desligado: precisaLerNova, fn: () => (pendenteAgora() ? false : confirmarAceite(m, esperadoTermo)) });
    if (!ro) botoes.push({ txt: m.lida ? '✓ Já lida' : '☑ Já li', cls: 'verde', desligado: m.lida, fn: () => jaLi(m) });
    botoes.push({ txt: 'Próxima ▶', cls: 'contorno', desligado: i >= navegacao.length - 1, fn: i < navegacao.length - 1 ? ir(i + 1) : null });
    LS.modal({ titulo: codigo(m) + ' · ' + m.titulo, corpo, botoes, largo: true, classe: 'tm-modal' });
  }
  // Abre e fecha o texto do termo ou contrato dentro da janela, sem sair da mensagem.
  LS.acao('tm-ler-doc', el => {
    const caixa = el.closest('.mcaixa');
    const doc = caixa?.querySelector('.tm-doc');
    if (!doc) return;
    doc.hidden = !doc.hidden;
    el.setAttribute('aria-expanded', String(!doc.hidden));
    el.textContent = doc.hidden ? el.textContent.replace('Ocultar', '👁 Ver') : el.textContent.replace('👁 Ver', 'Ocultar');
    if (!doc.hidden) {
      if (el.dataset.id) {
        API().registrarLeituraTermo?.(ctx.papel, ctx.reg, el.dataset.id, el.dataset.ref || '');
        caixa.querySelector('.tm-aviso-nova-versao')?.remove();
        const btnAceite = [...caixa.querySelectorAll('.mpe .btn')].find(b => /Aceitar termo/.test(b.textContent));
        if (btnAceite) btnAceite.disabled = false;
      }
      doc.scrollIntoView({ block: 'nearest' });
    }
  });
  function jaLi(m) {
    const r = API().marcarLida(ctx.papel, ctx.reg, m.id, true);
    if (r.erro) {
      LS.toast(r.erro);
      return false;
    }
    LS.render();
    abrirMensagem(m.id);
    return false;
  }
  // Aceite não se desfaz: confirma antes (regra do kit para ação irreversível).
  function confirmarAceite(m, esperado = null) {
    setTimeout(() => LS.confirmar({
      titulo: 'Confirmar aceite?',
      texto: 'Esta ação não pode ser desfeita. Ficam gravados o dia, a hora e o seu usuário para <b>' + esc(m.termo.arquivo) + '</b>.',
      sim: 'Confirmar',
      cls: 'amarelo',
      fn: () => {
        const r = API().aceitarTermo(ctx.papel, ctx.reg, m.id, ctx.usuario, esperado);
        LS.toast(r.erro || 'Aceite registrado em ' + r.aceite.em + '.');
        LS.render();
        setTimeout(() => abrirMensagem(m.id), 0);
      }
    }), 0);
  }

  // ---------- consultas (botões da esquerda) ----------
  function escolher({ titulo, texto, opcoes, atual, campo }) {
    const chips = opcoes.length
      ? opcoes.map(o => '<button type="button" class="chip' + (o.v === atual ? ' on' : '') + '" data-act="tm-escolher" data-f="' + campo + '" data-v="' + esc(o.v) + '">' + o.html + '</button>').join('')
      : '<p class="mp">Nenhuma opção nas suas mensagens.</p>';
    LS.modal({
      titulo,
      corpo: '<p class="mp">' + esc(texto) + '</p><div class="chips tm-opcoes">' + chips + '</div>',
      botoes: [{ txt: 'Mostrar todas', cls: 'contorno', fn: () => aplicar({ [campo]: campo === 'ref' ? [] : '' }) }, { txt: 'Fechar', cls: 'contorno' }]
    });
  }
  const todasDoUsuario = () => API().listar(ctx.papel, ctx.reg).todas;
  const contar = (lista, campo) => lista.reduce((o, m) => ({ ...o, [m[campo]]: (o[m[campo]] || 0) + 1 }), {});
  function aplicar(mudanca) {
    Object.assign(filtro, mudanca, { limite: 0 });
    LS.fecharModal();
    LS.render();
  }
  UI.tmAoMudarSetores('tm-setores', setor => aplicar({ setor }));
  UI.tmAoMudarSetores('tm-refs', ref => aplicar({ ref }));
  LS.acao('tm-ref', () => {
    const n = contar(todasDoUsuario(), 'ref');
    escolher({
      titulo: 'Consultar por referência',
      texto: 'Escolha a referência. O grid mostra só as mensagens dela.',
      campo: 'ref',
      atual: filtro.ref[0] || '',
      opcoes: Object.keys(n).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(r => ({ v: r, html: esc(r) + ' <span class="cnt">' + n[r] + '</span>' }))
    });
  });
  LS.acao('tm-escolher', el => aplicar({ [el.dataset.f]: el.dataset.f === 'ref' ? [el.dataset.v] : el.dataset.v }));
  LS.acao('tm-periodo', () => {
    LS.modal({
      titulo: 'Consultar por período',
      corpo: '<p class="mp">Escolha as datas. O grid mostra só as mensagens do período.</p><div class="campos tm-periodo">' +
        '<div class="campo"><label for="tm-de">Do dia</label><input class="inp" type="date" id="tm-de" value="' + esc(filtro.de) + '"></div>' +
        '<div class="campo"><label for="tm-ate">Até o dia</label><input class="inp" type="date" id="tm-ate" value="' + esc(filtro.ate) + '"></div></div>' +
        '<div class="erro" id="tm-periodo-erro" hidden></div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        { txt: 'Mostrar mensagens', cls: 'azul', fn: caixa => {
          const de = caixa.querySelector('#tm-de').value;
          const ate = caixa.querySelector('#tm-ate').value;
          if (de && ate && de > ate) {
            const erro = caixa.querySelector('#tm-periodo-erro');
            erro.textContent = 'O primeiro dia precisa ser antes do último.';
            erro.hidden = false;
            return false;
          }
          aplicar({ de, ate });
          return false;
        } }
      ]
    });
  });
  LS.acao('tm-ultimas10', () => aplicar({ ultimas10: !filtro.ultimas10 }));
  LS.acao('tm-limpar', () => aplicar({ de: '', ate: '', setor: [], ref: [], ultimas10: false }));
  LS.acao('tm-aba', el => aplicar({ aba: el.dataset.v }));
  LS.acao('tm-ver-mais', () => {
    filtro.limite = (filtro.limite || API().POR_PAGINA) + API().POR_PAGINA;
    LS.render();
  });
  LS.acao('tm-voltar', el => LS.ir(el.dataset.v || ''));
  // SUPORTE: página própria dentro da área de trabalho da role (lib/kit/ls-suporte-area.js), sem sair para a prévia app/suporte/.
  LS.acao('tm-suporte', el => LS.ir(el.dataset.v || 'suporte'));
  LS.acao('tm-acao-msg', () => {
    LS.fecharModal();
    LS.render();
  });
  LS.acao('tm-abrir', el => {
    navegacao = visiveis.map(m => m.id);
    abrirMensagem(el.dataset.id);
  });
  LS.acao('tm-lido', el => {
    if (!ctx || ctx.somenteLeitura) return;
    const m = visiveis.find(x => x.id === el.dataset.id);
    if (!m) return;
    const r = API().marcarLida(ctx.papel, ctx.reg, m.id, !m.lida);
    if (r.erro) LS.toast(r.erro);
    LS.render();
  });
  // Busca: redesenha sem perder o foco do campo.
  document.addEventListener('input', ev => {
    if (!ev.target.dataset?.tmBusca) return;
    const pos = ev.target.selectionStart;
    filtro.busca = ev.target.value;
    filtro.limite = 0;
    LS.render();
    const campo = document.querySelector('[data-tm-busca]');
    if (campo) {
      campo.focus();
      campo.setSelectionRange(pos, pos);
    }
  });
})();
