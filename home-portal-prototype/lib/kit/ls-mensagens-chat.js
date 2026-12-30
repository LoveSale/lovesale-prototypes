/* Love Sale · Design Kit · Mensagens em chat (ls-mensagens-chat.js)
   Miolo da tela Minhas Mensagens (aprovado em 22/12/2026, no lugar do grid): contatos à esquerda (setores da rede e
   pessoas de outras roles) e a conversa em balões à direita. Filtros, busca, "Já li" e a janela de leitura ficam em
   ls-todas-mensagens.js, que chama UI.mensagensChat.corpo. Regras das conversas em lib/api/mensagens-chat.js.
   Para ligar numa role use UI.mensagensDaRole. Guias no Design Kit: ?secao=mensagens-chat (desenho e regras)
   e ?secao=todas-mensagens (como plugar). */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = (LS.ui = LS.ui || {});
  const esc = LS.esc;
  const T = () => window.ApiTodasMensagens;
  const C = () => window.ApiMensagensChat;
  const ICONES = { 'Jurídico': '⚖️', Contratos: '📄', 'ADM Rede': '🏢', Financeiro: '💰', Tecnologia: '💻', Suporte: '🛟' };
  const CORES = { corretores: 'azul', lideres: 'roxo', correspondentes: 'verde', advogados: 'cinza', fotografos: 'vermelho', investidores: 'verde', locatarios: 'roxo', administradoras: 'azul', compradores: 'amarelo', proprietario: 'amarelo' };
  // Cadastro novo: a cor vem de `mensagens.cor` no catálogo (lib/modulos.js); sem ela, azul.
  for (const m of LS.modulos?.lista || []) if (m.mensagens) CORES[m.codigo] ||= m.mensagens.cor || 'azul';
  const papelDe = papel => {
    const p = T().PAPEIS[papel];
    if (p) return p.nome.replace('(a)', '');
    return { proprietario: 'Proprietário', comprador: 'Comprador' }[papel] || papel;
  };

  // ---------- estado da tela (só na memória: ao sair ou trocar de conta, recomeça) ----------
  // eu: { papel, reg, nome, somenteLeitura, suporteRota } de quem é a caixa de mensagens aberta.
  // fechada: a pessoa saiu da conversa pelo Voltar do topo e vê só a lista, sem conversa aberta.
  const inicio = () => ({ escolhida: '', fechada: false, limites: {}, desenhada: '', rolar: false, rascunhos: {} });
  let eu = { papel: '', reg: '', nome: '', somenteLeitura: false, suporteRota: 'suporte' };
  let { escolhida, fechada, limites, desenhada, rolar, rascunhos } = inicio();
  // Ids que continuam em Não lidas depois de lidos: o mesmo Set do filtro da tela (ls-todas-mensagens.js).
  let manter = new Set();
  // Conversa pedida por outra tela (#/todas-mensagens?conversa=<id>), aberta ao entrar.
  const conversaPedida = () => {
    try {
      const h = String(location.hash || '');
      const q = h.includes('?') ? h.slice(h.indexOf('?') + 1) : location.search.replace(/^\?/, '');
      return new URLSearchParams(q).get('conversa') || '';
    } catch (_) { return ''; }
  };
  function reiniciar() {
    ({ escolhida, fechada, limites, desenhada, rolar, rascunhos } = inicio());
    const pedida = conversaPedida();
    if (pedida) escolhida = pedida;
  }
  // A ADM só vê as mensagens da rede: a conversa entre duas pessoas é delas (LGPD).
  const minhasPessoas = () => (eu.somenteLeitura ? [] : C().pessoas(eu));

  // ---------- peças ----------
  const doisDigitos = n => String(n).padStart(2, '0');
  const diaDe = d => doisDigitos(d.getDate()) + '/' + doisDigitos(d.getMonth() + 1) + '/' + d.getFullYear();
  const dia = m => diaDe(new Date(m.ts));
  const hora = m => {
    const d = new Date(m.ts);
    return doisDigitos(d.getHours()) + ':' + doisDigitos(d.getMinutes());
  };
  function nomeDoDia(texto) {
    const ontem = new Date();
    ontem.setDate(ontem.getDate() - 1);
    if (texto === diaDe(new Date())) return 'Hoje';
    return texto === diaDe(ontem) ? 'Ontem' : texto;
  }
  const quando = m => {
    if (!m || m.ts == null) return '—';
    const rotulo = nomeDoDia(dia(m));
    return rotulo === 'Hoje' ? hora(m) : rotulo;
  };
  const texto = m => String(m.texto || '').replace(/\[nome\]/g, eu.nome);
  // Prévia do contato: o título da última mensagem, em uma linha só.
  const previa = m => !m ? 'Nenhuma mensagem' : (m.titulo ? (m.termo ? '📄 ' : '') + m.titulo : (m.minha ? 'Você: ' : '') + m.texto);
  const corDe = id => T().setor(id).cor;
  const avatar = id => '<span class="chat-avatar chat-' + corDe(id) + '" aria-hidden="true">' + (ICONES[id] || '💬') + '</span>';
  const avatarDe = c => (c.pessoa ? '<span class="chat-avatar chat-iniciais chat-' + CORES[c.pessoa.papel] + '" aria-hidden="true">' + esc(LS.iniciais(c.nome)) + '</span>' : avatar(c.id));

  function contato(c, aberta) {
    const pendente = c.termosPendentes ? '<span class="selo tm-selo-pendente">Aguardando aceite</span>' : '';
    const numero = c.naoLidas ? '<span class="chat-num" aria-label="' + c.naoLidas + (c.naoLidas === 1 ? ' não lida' : ' não lidas') + '">' + c.naoLidas + '</span>' : '';
    return '<li><button type="button" class="chat-contato' + (c.id === aberta ? ' on' : '') + (c.naoLidas ? ' chat-nova' : '') + '" data-act="chat-abrir" data-v="' + esc(c.id) + '"' +
      (c.id === aberta ? ' aria-current="true"' : '') + '>' + avatarDe(c) +
      '<span class="chat-contato-txt"><span class="chat-linha"><b>' + esc(c.nome) + '</b><time>' + esc(quando(c.ultima)) + '</time></span>' + (c.pessoa ? '<span class="chat-papel">' + esc(papelDe(c.pessoa.papel)) + '</span>' : '') +
      '<span class="chat-linha"><span class="chat-previa">' + esc(previa(c.ultima)) + '</span>' + numero + '</span>' + pendente + '</span></button></li>';
  }
  function anexo(m) {
    if (!C().precisaAbrir(m)) return '';
    const nome = m.termo ? '📄 <b>' + esc(m.termo.arquivo) + '</b>' + (m.termo.prazo && !m.aceite ? '<small>Aceite até ' + esc(m.termo.prazo) + '</small>' : '') : '✍ <b>' + esc(m.acao?.rotulo || 'Mensagem completa') + '</b>';
    const situacao = !m.termo
      ? ''
      : m.aceite
        ? '<span class="selo s-verde">' + (m.termo.tipo === 'contrato' ? 'Assinado' : 'Aceito') + ' ✓</span>'
        : '<span class="selo tm-selo-pendente">Aguardando aceite</span>';
    return '<div class="tm-anexo"><span>' + nome + '</span><span class="tm-anexo-acoes">' + situacao +
      '<button type="button" class="btn azul" data-act="tm-abrir" data-id="' + esc(m.id) + '" aria-haspopup="dialog" aria-label="Abrir: ' + esc(m.titulo) + '">👁 Abrir</button></span></div>';
  }
  // Mensagem lida: dois certos embaixo do coração, com a dica "Foi lido".
  function coracao(m) {
    const ico = '<div class="tl-ico" aria-hidden="true">' + LS.icones.coracao + '</div>';
    return m.lida ? '<div class="chat-visto" role="img" aria-label="Foi lido" data-dica="Foi lido">' + ico + '<span aria-hidden="true">✓✓</span></div>' : ico;
  }
  function balao(m) {
    // Termo, contrato e mensagem com botão ficam lidos ao clicar em Abrir. Mensagem simples: Já li aqui mesmo.
    const jaLi = !eu.somenteLeitura && !m.lida && !C().precisaAbrir(m)
      ? '<button type="button" class="btn contorno chat-jali" data-act="tm-lido" data-id="' + esc(m.id) + '" aria-label="Já li: ' + esc(m.titulo) + '">☑ Já li</button>'
      : '';
    return '<article class="tl-item chat-item' + (C().pedeAtencao(m) ? ' chat-atencao' : '') + '" data-id="' + esc(m.id) + '">' + coracao(m) +
      '<div class="tl-card' + (m.lida ? '' : ' nova') + '"><div class="tl-tag"><span class="chat-' + corDe(m.setor) + '">' + esc(m.ref) + '</span><b>' + esc(m.cod + (m.correcao ? ' · correção' : '')) + '</b></div>' +
      '<h5>' + esc(m.titulo) + '</h5><p>' + UI.formatar(texto(m)) + '</p>' + anexo(m) +
      '<div class="tl-pe"><span>' + esc(dia(m) + ' ' + hora(m)) + '</span><span class="chat-pe-dir">' + jaLi + (m.lida ? '<span class="ld">✓✓ LIDA</span>' : '<span class="nl">● NÃO LIDA</span>') + '</span></div></div></article>';
  }
  // Fala de uma pessoa: as minhas à direita, as da outra pessoa à esquerda.
  function fala(m, c) {
    const estado = m.minha ? '<span>' + (m.vista ? '✓✓ Lida' : '✓ Enviada') + '</span>' : '';
    return '<article class="chat-item chat-fala' + (m.minha ? ' chat-minha' : '') + (m.lida ? '' : ' chat-atencao') + '" data-id="' + esc(m.id) + '">' + (m.minha ? '' : avatarDe(c)) +
      '<div class="chat-balao"><span class="chat-oculto">' + esc(m.minha ? 'Você' : c.nome) + ': </span><p>' + UI.formatar(m.texto) + '</p><div class="chat-hora"><time>' + esc(hora(m)) + '</time>' + estado + '</div></div></article>';
  }
  const escrever = c =>
    '<footer class="chat-pe chat-escrever"><label class="chat-oculto" for="chat-texto">Mensagem para ' + esc(c.nome) + '</label>' +
    '<textarea class="inp" id="chat-texto" rows="1" maxlength="' + C().MAX_TEXTO + '" placeholder="Escreva uma mensagem" data-v="' + esc(c.id) + '">' + esc(rascunhos[c.id] || '') + '</textarea>' +
    '<button type="button" class="btn azul" data-act="chat-enviar" data-v="' + esc(c.id) + '">Enviar</button></footer>';
  // Resposta nova do suporte aparece no botão da conversa.
  function botaoSuporte() {
    if (eu.somenteLeitura) return '';
    const novas = window.ApiSuporteArea?.naoLidas?.(eu.papel, eu.reg) || 0;
    const numero = novas ? ' <span class="chat-num" aria-label="' + novas + (novas === 1 ? ' resposta nova' : ' respostas novas') + '">' + novas + '</span>' : '';
    return '<button type="button" class="btn contorno" data-act="tm-suporte" data-v="' + esc(eu.suporteRota) + '">🛟 Falar com o suporte' + numero + '</button>';
  }
  const peRede = () =>
    '<footer class="chat-pe"><span>' + (eu.somenteLeitura ? 'Somente leitura: a ADM não responde nem marca como lida.' : 'Esta conversa só recebe mensagens da rede.') + '</span>' + botaoSuporte() + '</footer>';
  function conversaHTML(c, parte) {
    const linhas = [];
    let ultimoDia = '';
    let marcou = false;
    for (const m of parte.mensagens) {
      const d = dia(m);
      if (d !== ultimoDia) linhas.push('<div class="tl-dia">' + esc(nomeDoDia(d)) + '</div>');
      ultimoDia = d;
      if (!m.lida && !marcou) {
        linhas.push('<div class="chat-novas" role="separator"><span>Mensagens não lidas</span></div>');
        marcou = true;
      }
      linhas.push(c.pessoa ? fala(m, c) : balao(m));
    }
    const total = c.mensagens.length;
    const resumo = total + (total === 1 ? ' mensagem' : ' mensagens') + (c.naoLidas ? ' · ' + c.naoLidas + (c.naoLidas === 1 ? ' não lida' : ' não lidas') : '');
    const anteriores = parte.anteriores
      ? '<button type="button" class="btn contorno chat-anteriores" data-act="chat-anteriores" data-v="' + esc(c.id) + '">Ver mensagens anteriores (' + parte.anteriores + ')</button>'
      : '';
    return '<section class="chat-conversa" aria-label="Conversa com ' + esc(c.nome) + '"><header class="chat-topo">' +
      '<button type="button" class="btn contorno chat-volta" data-act="chat-contatos" aria-label="Voltar para os contatos">←</button>' + avatarDe(c) +
      '<div><h3>' + esc(c.nome) + '</h3><small>' + esc(c.pessoa ? papelDe(c.pessoa.papel) + ' · ' + c.pessoa.reg : resumo) + '</small></div></header>' +
      '<div class="chat-rolagem" data-manter-rolagem tabindex="0" role="log" aria-label="Mensagens de ' + esc(c.nome) + '">' + anteriores + linhas.join('') + '</div>' +
      (c.pessoa ? escrever(c) : peRede()) + '</section>';
  }

  function miolo(ico, nome, valor) {
    return '<span aria-hidden="true">' + ico + '</span><span class="chat-consulta-txt"><b>' + esc(nome) + '</b>' + (valor ? '<small>' + esc(valor) + '</small>' : '') + '</span>';
  }
  // Lista de marcar com desenho de campo, para não parecer um contato. Nada marcado = todos.
  // Os ids e a classe tm-setores ligam as caixas ao filtro do kit (UI.tmAoMudarSetores em ls-todas-mensagens.js).
  function lista(id, { ico, nome, todos, total, marcados, opcoes }) {
    const opcao = o =>
      '<label class="chat-setor">' + o.icone + '<b>' + esc(o.v) + '</b><span class="cnt">' + o.n + '</span><input type="checkbox" value="' + esc(o.v) + '"' + (marcados.includes(o.v) ? ' checked' : '') + '></label>';
    return '<details class="tm-setores chat-setores" id="' + id + '"><summary class="chat-consulta' + (marcados.length ? ' on' : '') + '">' + miolo(ico, nome, marcados.join(', ')) +
      '<span class="tm-setores-seta" aria-hidden="true">▾</span></summary>' +
      '<div class="chat-setores-lista" role="group" aria-label="' + esc(nome) + '">' +
      '<button type="button" class="chat-setor" data-act="tm-escolher" aria-pressed="' + !marcados.length + '">' +
      '<span class="chat-avatar chat-azul" aria-hidden="true">💬</span><b>' + esc(todos) + '</b><span class="cnt">' + total + '</span></button>' +
      opcoes.map(opcao).join('') + '</div></details>';
  }
  const quantas = conversas => conversas.reduce((n, c) => n + c.mensagens.length, 0);
  // Só em Avisos da Rede (e na ADM).
  function filtroSetores(todas, marcados) {
    const opcoes = T().SETORES.map(({ nome }) => ({ v: nome, n: todas.filter(m => m.setor === nome).length, icone: avatar(nome) }));
    return lista('tm-setores', { ico: '🏢', nome: 'Por setor que enviou', todos: 'Todos os setores', total: todas.length, marcados, opcoes });
  }
  // Só em Mensagens: os cargos com quem a pessoa conversa.
  function filtroCargos(gente, marcados) {
    const papeis = [...new Set(gente.map(c => c.pessoa.papel))].sort((a, b) => papelDe(a).localeCompare(papelDe(b), 'pt-BR'));
    const opcoes = papeis.map(p => ({
      v: papelDe(p),
      n: quantas(gente.filter(c => c.pessoa.papel === p)),
      icone: '<span class="chat-avatar chat-iniciais chat-' + CORES[p] + '" aria-hidden="true">' + esc(LS.iniciais(papelDe(p))) + '</span>'
    }));
    return lista('tm-cargos', { ico: '👤', nome: 'Por cargo que enviou', todos: 'Todos os cargos', total: quantas(gente), marcados, opcoes });
  }
  // Seletor em cima dos contatos: Mensagens (pessoas) ou Avisos da Rede, cada um com o seu número de não lidas.
  const ICONES_GRUPO = { pessoas: '💬', rede: '📢' };
  function seletor(grupo, naoLidas) {
    const opcao = ([id, nome]) => {
      const n = naoLidas[id];
      const numero = n ? '<span class="chat-num" aria-label="' + n + (n === 1 ? ' não lida' : ' não lidas') + '">' + n + '</span>' : '';
      return '<button type="button" data-act="tm-grupo" data-v="' + id + '" data-balao="tm-grupo-' + id + '" aria-pressed="' + (id === grupo) + '"><span aria-hidden="true">' + ICONES_GRUPO[id] + '</span>' + esc(nome) + numero + '</button>';
    };
    return '<div class="chat-grupos" role="group" aria-label="O que mostrar">' + Object.entries(C().GRUPOS).map(opcao).join('') + '</div>';
  }
  // A ADM só vê os avisos (LGPD), por isso não tem o seletor. todas: avisos da pessoa; gente: conversas dela.
  function consultas(filtro, naoLidas, { todas = [], gente = [] } = {}) {
    const data = iso => iso.split('-').reverse().join('/');
    const periodo = filtro.de || filtro.ate ? (filtro.de ? data(filtro.de) : 'início') + ' a ' + (filtro.ate ? data(filtro.ate) : 'hoje') : '';
    return '<div class="chat-consultas" role="group" aria-label="Consultas">' + (eu.somenteLeitura ? '' : seletor(filtro.grupo, naoLidas)) +
      (filtro.grupo === 'rede' ? filtroSetores(todas, filtro.setor || []) : filtroCargos(gente, filtro.cargo || [])) +
      '<button type="button" class="chat-consulta' + (periodo ? ' on' : '') + '" data-act="tm-periodo" aria-haspopup="dialog">' + miolo('📅', 'Consultar por período', periodo) + '</button></div>';
  }
  // Sem mensagens (24/12/2026): a tela continua a mesma, com a lista de contatos e a conversa vazias.
  // Com busca ou filtro em uso, se o outro botão tem resultado, a lista oferece o atalho.
  function listaVazia(filtrando, outro, n) {
    if (!filtrando) return '<div class="chat-vazio"><b>Nenhuma conversa ainda</b></div>';
    const atalho = n ? '<button type="button" class="btn contorno" data-act="tm-grupo" data-v="' + outro + '" data-balao="tm-grupo-' + outro + '">Ver em ' + esc(C().GRUPOS[outro]) + ' (' + n + ')</button>' : '';
    return '<div class="chat-vazio"><b>Nenhuma mensagem encontrada</b><span>Troque o filtro ou limpe a busca.</span>' + atalho + '</div>';
  }
  function conversaVazia(filtrando, grupo, escolher = false) {
    const nome = C().GRUPOS[grupo];
    const dica = grupo === 'rede' ? 'Os avisos da rede aparecem aqui.' : 'Quando alguém da rede falar com você, a conversa aparece aqui.';
    const pe = grupo === 'rede'
      ? peRede()
      : '<footer class="chat-pe chat-escrever"><textarea class="inp" rows="1" placeholder="Escreva uma mensagem" aria-label="Mensagem" disabled></textarea><button type="button" class="btn azul" disabled>Enviar</button></footer>';
    return '<section class="chat-conversa" aria-label="' + esc(nome) + '"><header class="chat-topo"><span class="chat-avatar chat-azul" aria-hidden="true">' + ICONES_GRUPO[grupo] + '</span>' +
      '<div><h3>' + esc(nome) + '</h3><small>' + (escolher ? 'Nenhuma conversa aberta' : 'Nenhuma mensagem') + '</small></div></header>' +
      '<div class="chat-rolagem chat-rolagem-vazia"><p>' + (escolher ? 'Escolha uma conversa na lista ao lado.' : filtrando ? 'Nenhuma mensagem para este filtro.' : dica) + '</p></div>' + pe + '</section>';
  }
  // ---------- tela ----------
  // Recebe a lista já filtrada por UI.todasMensagens. Devolve { html, visiveis, naoLidas }: visiveis é a ordem da janela de leitura
  // e naoLidas soma as conversas com pessoas.
  function corpo(lista, filtro, dono) {
    if (dono.papel !== eu.papel || dono.reg !== eu.reg) reiniciar();
    eu = dono;
    ({ manter } = filtro);
    const gente = minhasPessoas();
    const naoLidas = gente.reduce((n, c) => n + c.naoLidas, 0);
    const achados = { pessoas: C().filtrar(gente, { ...filtro, nomeCargo: papelDe }), rede: C().conversas(lista.itens) };
    const contatos = C().ordenar(achados[filtro.grupo]);
    const topo = consultas(filtro, { pessoas: naoLidas, rede: lista.naoLidas }, { todas: lista.todas, gente });
    if (!contatos.length) {
      desenhada = '';
      const outro = filtro.grupo === 'rede' ? 'pessoas' : 'rede';
      const filtrando = filtro.aba !== 'todas' || !!(filtro.busca || filtro.de || filtro.ate || filtro.setor?.length || filtro.cargo?.length);
      return { visiveis: [], naoLidas, html: '<div class="chat"><nav class="chat-contatos" aria-label="Contatos">' + topo +
        listaVazia(filtrando, outro, quantas(achados[outro])) + '</nav>' + conversaVazia(filtrando, filtro.grupo) + '</div>' };
    }
    if (fechada) {
      desenhada = '';
      return { visiveis: [], naoLidas, html: '<div class="chat"><nav class="chat-contatos" aria-label="Contatos">' + topo + '<ul data-manter-rolagem>' +
        contatos.map(x => contato(x, '')).join('') + '</ul></nav>' + conversaVazia(false, filtro.grupo, true) + '</div>' };
    }
    const daPessoa = contatos.find(c => c.id === escolhida);
    const c = daPessoa || contatos[0];
    const parte = C().trecho(c, limites[c.id]);
    // Conversa ou filtro diferente: a rolagem recomeça na primeira não lida (ou no fim).
    const chave = JSON.stringify([c.id, filtro]);
    rolar = chave !== desenhada;
    desenhada = chave;
    return {
      visiveis: c.pessoa ? [] : parte.mensagens,
      naoLidas,
      html: '<div class="chat' + (daPessoa ? ' chat-lendo' : '') + '"><nav class="chat-contatos" aria-label="Contatos">' + topo + '<ul data-manter-rolagem>' +
        contatos.map(x => contato(x, c.id)).join('') + '</ul></nav>' + conversaHTML(c, parte) + '</div>'
    };
  }
  window.addEventListener('ls:render', () => {
    if (!document.querySelector('#app .chat')) return reiniciar();
    const caixa = document.querySelector('.chat-rolagem');
    if (!caixa || !rolar) return;
    rolar = false;
    const alvo = caixa.querySelector('.chat-novas') || caixa.querySelector('.chat-atencao');
    caixa.scrollTop = alvo ? alvo.offsetTop - 12 : caixa.scrollHeight;
  });

  // ---------- ações ----------
  const naTela = () => !!document.querySelector('#app .chat');
  function lerConversa(id) {
    manter.add(id);
    C().marcarLidas(eu, id);
  }
  const abrir = id => {
    escolhida = id;
    fechada = false;
    lerConversa(id);
  };
  LS.acao('chat-abrir', el => {
    abrir(el.dataset.v);
    LS.render();
    // No celular a lista dá lugar à conversa: o foco vai para o botão de voltar.
    const volta = document.querySelector('.chat-volta');
    const foco = volta?.offsetParent ? volta : document.querySelector('.chat-contato.on');
    foco?.focus({ preventScroll: true });
    if (volta?.offsetParent) document.querySelector('.chat').scrollIntoView({ block: 'start' });
  });
  function enviar(id) {
    const r = C().enviar(eu, id, rascunhos[id]);
    if (r.erro) {
      LS.toast(r.erro);
      document.getElementById('chat-texto')?.focus();
      return;
    }
    abrir(id);
    delete rascunhos[id];
    LS.render();
    const caixa = document.querySelector('.chat-rolagem');
    caixa.scrollTop = caixa.scrollHeight;
    document.getElementById('chat-texto')?.focus({ preventScroll: true });
  }
  LS.acao('chat-enviar', el => enviar(el.dataset.v));
  // O campo cresce com o texto, e o rascunho de cada conversa fica guardado enquanto a página está aberta.
  const ajustar = campo => {
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight + 2, 140) + 'px';
  };
  document.addEventListener('input', ev => {
    if (ev.target.id !== 'chat-texto') return;
    rascunhos[ev.target.dataset.v] = ev.target.value;
    ajustar(ev.target);
  });
  // Enter envia; Shift + Enter quebra a linha.
  document.addEventListener('keydown', ev => {
    if (ev.target.id !== 'chat-texto' || ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
    ev.preventDefault();
    enviar(ev.target.dataset.v);
  });
  // Voltar do topo: fecha a conversa que a pessoa abriu e deixa só a lista. O próximo clique já sai de Minhas Mensagens.
  LS.voltarDentro?.push(() => {
    if (!naTela() || !escolhida) return false;
    escolhida = '';
    fechada = true;
    LS.render();
    return true;
  });
  LS.acao('chat-contatos', () => {
    const antes = escolhida;
    escolhida = '';
    LS.render();
    [...document.querySelectorAll('.chat-contato')].find(b => b.dataset.v === antes)?.focus();
  });
  LS.acao('chat-anteriores', el => {
    const id = el.dataset.v;
    const antes = document.querySelector('.chat-rolagem');
    const doFim = antes.scrollHeight - antes.scrollTop;
    const mostradas = antes.querySelectorAll('.chat-item').length;
    limites[id] = mostradas + C().POR_CONVERSA;
    LS.render();
    const depois = document.querySelector('.chat-rolagem');
    depois.scrollTop = depois.scrollHeight - doFim;
    depois.focus({ preventScroll: true });
  });

  // Clique fora fecha a lista de setores ou de cargos.
  document.addEventListener('click', ev => {
    if (!ev.target.isConnected) return;
    document.querySelectorAll('.chat-setores[open]').forEach(caixa => {
      if (!caixa.contains(ev.target)) caixa.open = false;
    });
  });

  // Mensagem enviada em outra aba (pela ADM ou pela outra pessoa) aparece na hora, sem atrapalhar uma janela aberta.
  function redesenhar() {
    if (!naTela() || !document.getElementById('modal').hidden) return;
    const campo = document.activeElement?.id === 'chat-texto' ? document.activeElement : null;
    const pos = campo?.selectionStart;
    LS.render();
    const novo = document.getElementById('chat-texto');
    if (novo && rascunhos[novo.dataset.v]) ajustar(novo);
    if (!campo || !novo) return;
    novo.focus({ preventScroll: true });
    novo.setSelectionRange(pos, pos);
  }
  T()?.st.aoAlterarEmOutraAba(['base'], redesenhar);
  C()?.st.aoAlterarEmOutraAba(['conversas'], () => {
    // Conversa aberta na frente da pessoa: a mensagem que chega já fica lida e a tela desce até ela.
    if (naTela() && escolhida && !document.hidden && minhasPessoas().find(c => c.id === escolhida)?.naoLidas) {
      lerConversa(escolhida);
      desenhada = '';
    }
    redesenhar();
  });

  // pecas: as mesmas funções da tela, para a amostra do Design Kit.
  UI.mensagensChat = Object.freeze({ corpo, abrir, ICONES, CORES, pecas: Object.freeze({ contato, consultas, balao, fala, escrever, avatar, papelDe }) });
})();
