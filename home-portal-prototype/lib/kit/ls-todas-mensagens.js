/* Love Sale · Design Kit · Minhas Mensagens (ls-todas-mensagens.js)
   Tela padrão do botão MINHAS MENSAGENS, igual para qualquer role e para a ADM (somente leitura). Desde 22/12/2026 o miolo
   é o chat de ls-mensagens-chat.js: contatos e conversa no lugar do grid, sem coluna da esquerda nem faixa azul.
   O nome na tela é Minhas Mensagens (24/12/2026); arquivos, funções e endereço continuam todas-mensagens.
   Aqui ficam os filtros, a busca, a ligação com a role e a janela de leitura. Peças do kit: .chip, .selo, .btn, LS.modal e tokens --ls-*.
   As regras ficam em lib/api/todas-mensagens.js (window.ApiTodasMensagens), carregado antes deste arquivo.
   Para plugar numa role: UI.mensagensDaRole({ papel, nome, mensagens }) no app.js do módulo. Ele entrega o cartão da área
   de trabalho, o número do sino e as telas #/todas-mensagens, #/suporte e #/meus-suportes. */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = (LS.ui = LS.ui || {});
  const esc = LS.esc;
  const API = () => window.ApiTodasMensagens;

  // ---------- estado da tela (só na memória: ao sair e voltar, a ordem padrão volta) ----------
  // grupo: 'pessoas' (Mensagens) ou 'rede' (Avisos da Rede); vazio, a regra escolhe ao abrir a tela.
  // manter: o que a pessoa leu agora e continua em Não lidas até ela trocar de filtro ou sair da tela (24/12/2026).
  // setor só vale em Avisos da Rede e cargo só em Mensagens: trocar de botão limpa os dois.
  const semListas = () => ({ setor: [], cargo: [] });
  const filtroInicial = () => ({ grupo: '', aba: 'todas', busca: '', de: '', ate: '', ...semListas(), manter: new Set() });
  let filtro = filtroInicial();
  let ctx = null;
  let naTela = false;
  let visiveis = [];
  // Ordem da janela de leitura: as mensagens da conversa no momento em que a janela abriu.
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
  // alerta: número de respostas novas; o botão ganha destaque e um contador para ser visto na hora.
  UI.tmBotaoLado = ({ ico, titulo, sub = '', act, v = '', on = false, href = '', voltar = false, alternavel = false, alerta = 0 }) => {
    const contador = alerta ? '<span class="tm-lado-num" aria-label="' + alerta + (alerta === 1 ? ' resposta nova' : ' respostas novas') + '">' + alerta + '</span>' : '';
    const miolo = '<span class="tm-lado-ico" aria-hidden="true">' + ico + '</span><span><b>' + esc(titulo) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + contador;
    const cls = 'tm-lado-bt' + (on ? ' on' : '') + (voltar ? ' tm-voltar' : '') + (alerta ? ' tm-lado-alerta' : '');
    if (href) return '<a class="' + cls + '" href="' + esc(href) + '" data-balao="' + esc(act) + '">' + miolo + '</a>';
    return '<button type="button" class="' + cls + '" data-act="' + esc(act) + '"' + (v ? ' data-v="' + esc(v) + '"' : '') +
      (alternavel ? ' aria-pressed="' + on + '"' : '') + '>' + miolo + '</button>';
  };
  UI.tmLado = (titulo, botoes) =>
    '<aside class="tm-lado" aria-label="' + esc(titulo || 'Consultas') + '">' + botoes.join('') + '</aside>';
  // Valor da caixa "marcar/desmarcar todos" das listas de setores (LS.ui.tmAoMudarSetores).
  const TODOS = '__todos__';
  // O filtro redesenha a tela. Reabra o seletor e mantenha o foco na opção alterada.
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
  UI.rotuloTodasMensagens = () => 'MINHAS MENSAGENS';

  const textoMensagem = (m, nome) => UI.formatar(String(m.texto || '').replace(/\[nome\]/g, nome || 'usuário'));
  const codigo = m => m.cod + (m.correcao ? ' · correção' : '');
  const dataCurta = iso => (iso ? iso.split('-').reverse().join('/') : '');

  // Filtros em uso, com o botão de limpar.
  function emUso() {
    const t = [];
    if (filtro.de || filtro.ate) t.push('Período: ' + (dataCurta(filtro.de) || 'início') + ' a ' + (dataCurta(filtro.ate) || 'hoje'));
    if (filtro.setor.length) t.push('Setores: ' + filtro.setor.join(', '));
    if (filtro.cargo.length) t.push('Cargos: ' + filtro.cargo.join(', '));
    if (!t.length) return '';
    return '<div class="tm-emuso" role="status"><span>' + t.map(esc).join(' · ') + '</span><button type="button" class="btn contorno" data-act="tm-limpar">Limpar filtros</button></div>';
  }

  // ---------- tela ----------
  // somenteLeitura: visão da ADM (não marca "Já li", não aceita e não vê conversa entre pessoas). voltarSub completa o botão "Voltar"; voltar: null tira o botão.
  UI.todasMensagens = ({ papel, reg, usuario = '', voltar = { act: 'ir', v: 'area' }, voltarSub = 'para minha área', suporteRota = 'suporte', somenteLeitura = false }) => {
    if (ctx && (ctx.papel !== papel || ctx.reg !== reg)) filtro = filtroInicial(); // outra conta: recomeça
    ctx = { papel, reg, usuario, somenteLeitura };
    naTela = true;
    // Conversa pedida por outra tela (#/todas-mensagens?conversa=<id>).
    const conversa = (() => {
      try {
        const h = String(location.hash || '');
        const q = h.includes('?') ? h.slice(h.indexOf('?') + 1) : '';
        return new URLSearchParams(q).get('conversa') || '';
      } catch (_) { return ''; }
    })();
    if (conversa && !somenteLeitura) filtro.grupo = 'pessoas';
    filtro.grupo ||= somenteLeitura ? 'rede' : window.ApiMensagensChat.grupoInicial(ctx, API().naoLidas(papel, reg));
    const l = API().listar(papel, reg, { ...filtro, limite: Infinity });
    const dono = { papel, reg, nome: usuario, somenteLeitura, suporteRota };
    const chat = UI.mensagensChat.corpo(l, { ...filtro }, dono);
    if (conversa && !somenteLeitura) {
      UI.mensagensChat.abrir(conversa);
      const aberto = UI.mensagensChat.corpo(l, { ...filtro }, dono);
      chat.html = aberto.html;
      chat.visiveis = aberto.visiveis;
      chat.naoLidas = aberto.naoLidas;
    }
    visiveis = chat.visiveis;
    const chip = (v, txt, n) => '<button type="button" class="chip' + (filtro.aba === v ? ' on' : '') + '" data-act="tm-aba" data-v="' + v + '" aria-pressed="' + (filtro.aba === v) + '">' + esc(txt) + (n === undefined ? '' : ' (' + n + ')') + '</button>';
    const dicaBusca = 'Buscar por código ou palavra chave';
    const busca = '<label class="tm-busca"><span aria-hidden="true">🔎</span><input data-tm-busca="1" value="' + esc(filtro.busca) + '" placeholder="' + dicaBusca + '" aria-label="' + dicaBusca + '"></label>';
    const botaoVoltar = voltar && '<button type="button" class="btn contorno chat-voltar" data-act="' + esc(voltar.act === 'ir' ? 'tm-voltar' : voltar.act) + '" data-v="' + esc(voltar.v || '') + '">◀ Voltar ' + esc(voltarSub) + '</button>';
    return '<main class="conteudo tm tm-chat"><div class="tm-container"><div class="tm-layout" data-tm-usuario="' + esc(papel + '|' + reg) + '"><section class="tm-main" aria-label="Minhas Mensagens">' +
      '<div class="tm-filtros chips">' + busca + chip('todas', 'Todas') + chip('naolidas', 'Não lidas', filtro.grupo === 'rede' ? l.naoLidas : chat.naoLidas) + chip('termos', 'Com termo', l.termos) +
      (somenteLeitura ? UI.selo('Somente leitura', 'azul') : '') + (botaoVoltar || '') + '</div>' +
      emUso() + chat.html + '</section></div></div></main>';
  };

  // Suporte aberto pelo botão da conversa. Vale até a pessoa sair do Suporte.
  let suportePelaConversa = false;
  window.addEventListener('hashchange', () => {
    if (!LS.rota().endsWith('suporte')) suportePelaConversa = false;
  });

  // ---------- ligação com o módulo da role (22/12/2026): a mesma em todos os cadastros ----------
  // papel: código do módulo; nome(r): nome de quem está logado; mensagens(r): as mensagens do cadastro dele (entram na lista sem duplicar);
  // prefixo(r): começo das rotas do módulo, quando a rota leva o código (ex.: Compradores, 'c/CMP-0001/').
  // semArea(r): registro que já existe, mas a pessoa ainda não tem área de trabalho (ex.: Corretores CONVIDADO).
  UI.mensagensDaRole = ({ papel, nome, mensagens = () => [], prefixo = () => '', semArea = () => false }) => {
    // Quem criou a conta e ainda não enviou o cadastro (r vazio) também tem menu, mensagens e suporte, com o código definitivo.
    const emAndamento = r => (!r || semArea(r) ? LS.preenchimento.atual(papel) : null);
    const novasSuporte = r => window.ApiSuporteArea?.naoLidas(papel, r.id) || 0;
    const naoLidasDe = r => {
      API().importar(papel, r.id, mensagens(r));
      return API().naoLidas(papel, r.id) + window.ApiMensagensChat.naoLidas(papel, r.id);
    };
    return Object.freeze({
      // Sino do menu da conta: não lidas (rede e pessoas) + respostas novas do Suporte.
      naoLidas: r => (r ? naoLidasDe(r) + novasSuporte(r) : 0),
      // Menu da conta de quem ainda está preenchendo: continuar o cadastro, mensagens e sair. Vazio quando não é o caso.
      contaPreenchendo(rota = '', r = null) {
        const a = emAndamento(r);
        if (!a) return '';
        const num = naoLidasDe(a) + novasSuporte(a);
        return UI.menuConta({ nome: a.d.nome, papel: API().PAPEIS[papel].nome + ' · ' + a.id, avisos: num, itens: [
          { act: 'ir', extra: 'data-v="cadastro/' + a.preenchendo.slug + '"', icone: 'ficha', rotulo: 'Continuar meu cadastro', on: /^(cadastro|perfil)/.test(rota) },
          UI.itemNotificacoes(num, rota, 'todas-mensagens')
        ] });
      },
      // Cartão da área de trabalho: UI.areaTrabalho({ antes: TM.cartoes(r), mensagens: false }).
      // Meus suportes (24/12/2026): os pedidos de suporte da própria pessoa, com o número de respostas novas.
      cartoes: r => [
        ...(API().oculto ? [] : [[prefixo(r) + 'todas-mensagens', UI.rotuloTodasMensagens(), '📨', naoLidasDe(r)]]),
        ...UI.cartoesSuporte(papel, r.id, prefixo(r))
      ],
      // Tela da rota (sem o prefixo): { id, titulo, trilha, html } ou null quando a rota não é daqui. #/mensagens é o endereço antigo.
      tela(rota, cadastro) {
        const andamento = ['mensagens', 'todas-mensagens', 'suporte', 'meus-suportes'].includes(rota) ? emAndamento(cadastro) : null;
        const r = andamento || cadastro;
        if (!r) return null;
        const base = { papel, reg: r.id, usuario: andamento ? andamento.d.nome : nome(r) };
        const de = prefixo(r);
        if (rota === 'mensagens' || rota === 'todas-mensagens') {
          API().importar(papel, r.id, mensagens(r));
          API().registrarAcessoUsuario(papel, r.id);
          return { id: 'todas-mensagens', titulo: 'Minhas Mensagens', trilha: 'Início · Área de trabalho · Minhas Mensagens',
            html: UI.todasMensagens({ ...base, suporteRota: de + 'suporte',
              // Quem ainda preenche volta pelo menu da conta › Continuar meu cadastro (24/12/2026).
              voltar: andamento ? null : { act: 'ir', v: de + 'area' } }) };
        }
        if (rota === 'suporte') {
          return { id: 'suporte', titulo: 'Suporte', trilha: 'Início · Área de trabalho · Suporte',
            // Volta para onde a pessoa estava: a conversa ou a área. Quem ainda preenche volta sempre para as mensagens.
            html: UI.suporteArea(suportePelaConversa || andamento
              ? { ...base, voltar: { act: 'ir', v: de + 'todas-mensagens' } }
              : { ...base, voltar: { act: 'ir', v: de + 'area' }, voltarSub: 'para minha área' }) };
        }
        if (rota === 'meus-suportes') {
          return { id: 'meus-suportes', titulo: 'Meus suportes', trilha: 'Início · Área de trabalho · Meus suportes',
            html: UI.suporteArea({ ...base, inicio: 'meus', voltar: { act: 'ir', v: de + 'area' }, voltarSub: 'para minha área' }) };
        }
        return null;
      }
    });
  };

  // ---------- janela de leitura ----------
  // Termo da mensagem aberta, para a tela cheia do Ver termo.
  let termoAberto = null;
  // Cartão do termo na versão oficial vigente e a referência que o aceite precisa confirmar.
  function cartaoTermo(m) {
    const oficial = API().termoOficial ? API().termoOficial(m.termo) : { codigo: '', versao: '', rotulo: '', conteudo: '' };
    // O texto oficial pode citar a pessoa: entram o nome e o CPF (mascarado) de quem recebeu. Os dados da empresa são do Jurídico.
    const cpf = API().usuarios().find(u => u.papel === ctx.papel && u.reg === ctx.reg)?.cpf || '';
    const conteudo = String(oficial.conteudo || API().conteudoTermo(m, ctx.usuario))
      .replace(/\[(nome_completo|NOME_INVESTIDOR)\]/g, () => ctx.usuario || 'usuário')
      .replace(/\[CPF_INVESTIDOR\]/g, () => LS.mascarar('cpf', cpf) || 'não informado');
    const doc = typeof LS.termos?.cartao === 'function'
      ? LS.termos.cartao({ titulo: m.termo.arquivo, conteudo, codigo: oficial.codigo, versao: oficial.versao })
      : '<b>' + esc(m.termo.arquivo) + '</b>' + UI.formatar(conteudo);
    return { doc, esperado: { codigo: oficial.codigo, versao: oficial.versao, referencia: oficial.rotulo } };
  }
  // Abrir já conta como lida (24/12/2026): o número de não lidas baixa na hora. O aceite do termo continua separado.
  const lerAgora = id => API().listar(ctx.papel, ctx.reg).todas.find(x => x.id === id);
  function abrirMensagem(id) {
    const i = navegacao.indexOf(id);
    if (i < 0) return;
    if (!ctx.somenteLeitura && lerAgora(id)?.lida === false) {
      marcar({ id }, true);
      LS.render();
    }
    const m = lerAgora(id);
    if (!m) return;
    const ro = ctx.somenteLeitura;
    const para = m.para.reg ? ctx.usuario || m.para.reg : API().PAPEIS[ctx.papel].todos;
    // O aceite existe só na tela Ver termo (22/12/2026).
    const oficialTermo = m.termo && API().termoOficial ? API().termoOficial(m.termo) : { codigo: '', versao: '', rotulo: '', conteudo: '' };
    const esperadoTermo = m.termo ? { codigo: oficialTermo.codigo, versao: oficialTermo.versao, referencia: oficialTermo.rotulo } : null;
    // Qualquer pendência de leitura vale para a versão vigente (mesmo que outra versão tenha saído no meio).
    const precisaLerNova = !!(m.termo && !m.aceite && m.leituraPendente);
    const avisoNovaVersao = precisaLerNova
      ? '<div class="tm-aviso-nova-versao" role="alert">Este termo foi atualizado para <b>' + esc(oficialTermo.rotulo || 'uma nova versão') + '</b>. Clique em <b>Ver termo</b> para ler a nova versão antes de aceitar.</div>'
      : '';
    const docConteudo = m.termo ? cartaoTermo(m).doc : '';
    const anexo = m.termo
      ? '<div class="tm-anexo"><span>📄 <b>' + esc(m.termo.arquivo) + '</b>' + (m.termo.prazo && !m.aceite ? '<small>Aceite até ' + esc(m.termo.prazo) + '</small>' : '') + '</span>' +
        '<span class="tm-anexo-acoes"><button type="button" class="btn contorno" data-act="tm-ler-doc" data-id="' + esc(m.id) + '" data-ref="' + esc(oficialTermo.rotulo || '') + '" aria-haspopup="dialog">👁 Ver termo</button>' +
        (m.aceite
          ? '<span class="selo s-verde">' + (m.termo.tipo === 'contrato' ? 'Assinado' : 'aceito') + ' ✓ · ' + esc(m.aceite.em) + '</span>'
          : '<span class="selo tm-selo-pendente">' + (ro ? 'Aguardando aceite do usuário' : 'Aguardando aceite') + '</span>') + '</span></div>' +
        (m.aceite ? '<p class="tm-aceite-info">Aceite registrado em ' + esc(m.aceite.em) + ' por ' + esc(m.aceite.por) + '. O aceite não pode ser desfeito.</p>' : '')
      : '';
    const acaoMsg = m.acao?.rotulo
      ? '<div class="tm-ler-acao"><button type="button" class="btn azul" data-act="tm-acao-msg" data-rota="' + esc(m.acao.rota || '') + '" data-url="' + esc(m.acao.url || '') + '">✍ ' + esc(m.acao.rotulo) + '</button></div>'
      : '';
    const rodapeMsg = m.rodape?.esquerda || m.rodape?.direita
      ? '<div class="tm-ler-rodape"><span>' + esc(m.rodape.esquerda || '') + '</span><span>' + esc(m.rodape.direita || '') + '</span></div>'
      : '';
    const soNoTermo = m.termo && !m.aceite && !ro ? '<p class="tm-aceite-info">Para aceitar, clique em <b>Ver termo</b> e leia até o fim. O botão de aceite fica lá.</p>' : '';
    const reenvio = m.reenvios.length ? '<p class="tm-aceite-info">Reenviada pela ADM em ' + esc(m.reenvios.at(-1).em) + '.</p>' : '';
    const rotuloLista = filtro.aba === 'naolidas' ? ' não lidas' : '';
    const corpo = '<div class="tm-ler-topo"><div><b>Setor:</b> ' + seloSetor(m.setor) + '</div><div><b>Dia / hora:</b> ' + esc(m.quando) + '</div>' +
      '<div><b>Referência:</b> ' + esc(m.ref) + '</div><div><b>Para:</b> ' + esc(para) + '</div></div>' +
      avisoNovaVersao +
      '<div class="tm-ler-texto">' + textoMensagem(m, ctx.usuario) + '</div>' + acaoMsg + anexo + soNoTermo + reenvio + rodapeMsg +
      '<p class="tm-ler-pos">Mensagem ' + (i + 1) + ' de ' + navegacao.length + rotuloLista + ' · código ' + esc(codigo(m)) + (m.lida ? ' · ✓ lida' + (m.lidaEm ? ' em ' + esc(m.lidaEm) : '') : ' · não lida') + '</p>';
    const ir = k => () => {
      abrirMensagem(navegacao[k]);
      return false;
    };
    const botoes = [{ txt: '◀ Anterior', cls: 'contorno', lado: 'esquerda', desligado: i === 0, fn: i > 0 ? ir(i - 1) : null }];
    if (!ro) botoes.push({ txt: '✓ Já lida', cls: 'verde', desligado: true });
    botoes.push({ txt: 'Próxima ▶', cls: 'contorno', desligado: i >= navegacao.length - 1, fn: i < navegacao.length - 1 ? ir(i + 1) : null });
    termoAberto = m.termo ? { m, doc: docConteudo, esperado: esperadoTermo } : null;
    LS.modal({ titulo: codigo(m) + ' · ' + m.titulo, corpo, botoes, largo: true, classe: 'tm-modal' });
  }
  // Ver termo (21/12/2026): o termo abre em tela cheia para ler bem, com o aceite nessa mesma tela
  // e o botão Voltar, que retorna direto para a mensagem.
  LS.acao('tm-ler-doc', el => {
    const t = termoAberto;
    if (!t || t.m.id !== el.dataset.id) return;
    // Sempre a versão vigente no momento do clique (o catálogo pode ter mudado desde que a mensagem abriu).
    const vigente = cartaoTermo(t.m);
    t.doc = vigente.doc;
    t.esperado = vigente.esperado;
    API().registrarLeituraTermo?.(ctx.papel, ctx.reg, t.m.id, vigente.esperado.referencia || '');
    const pendente = !t.m.aceite && !ctx.somenteLeitura;
    const situacao = t.m.aceite
      ? '<p class="tm-termo-cheio-info"><span class="selo s-verde">' + (t.m.termo.tipo === 'contrato' ? 'Assinado' : 'aceito') + ' ✓ · ' + esc(t.m.aceite.em) + '</span></p>'
      : pendente
        ? '<p class="tm-termo-cheio-info">Leu até o fim? Clique em <b>Aceitar termo</b> aqui embaixo. Ficam gravados o dia, a hora e o seu usuário.</p>'
        : '';
    const voltar = { txt: '◀ Voltar para a mensagem', cls: 'contorno', fn: () => {
      setTimeout(() => abrirMensagem(t.m.id), 0);
    } };
    const botoes = [voltar];
    if (pendente) botoes.push({ txt: '✍ Aceitar termo', cls: 'amarelo', fn: () => confirmarAceite(t.m, t.esperado) });
    LS.modal({ titulo: '📄 ' + t.m.termo.arquivo, corpo: '<div class="tm-doc" id="tm-doc">' + t.doc + '</div>' + situacao, botoes, largo: true, classe: 'tm-termo-cheio' });
  });
  function marcar(m, lida) {
    filtro.manter.add(m.id);
    return API().marcarLida(ctx.papel, ctx.reg, m.id, lida);
  }
  // Aceite não se desfaz: confirma antes (regra do kit para ação irreversível).
  function confirmarAceite(m, esperado = null) {
    setTimeout(() => LS.confirmar({
      ...LS.popup('confirmar-aceite', { termo: m.termo.arquivo }),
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

  // ---------- consultas ----------
  function aplicar(mudanca) {
    Object.assign(filtro, mudanca, { manter: new Set() });
    LS.fecharModal();
    LS.render();
  }
  LS.acao('tm-periodo', () => {
    LS.modal({
      titulo: 'Consultar por período',
      corpo: '<p class="mp">Escolha as datas. A tela mostra só as mensagens do período.</p><div class="campos tm-periodo">' +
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
  UI.tmAoMudarSetores('tm-setores', setor => aplicar({ setor }));
  UI.tmAoMudarSetores('tm-cargos', cargo => aplicar({ cargo }));
  LS.acao('tm-escolher', () => aplicar(semListas()));
  LS.acao('tm-limpar', () => aplicar({ de: '', ate: '', ...semListas() }));
  // Termo e contrato só existem em Avisos da Rede: Com termo leva para lá, e Mensagens sai desse filtro.
  LS.acao('tm-aba', el => aplicar({ aba: el.dataset.v, ...(el.dataset.v === 'termos' ? { grupo: 'rede', cargo: [] } : {}) }));
  LS.acao('tm-grupo', el => aplicar({ grupo: el.dataset.v, ...semListas(), ...(filtro.aba === 'termos' ? { aba: 'todas' } : {}) }));
  // Abre Minhas Mensagens já na conversa com uma pessoa. Use depois de LS.ir('todas-mensagens').
  UI.abrirConversa = id => {
    filtro = { ...filtroInicial(), grupo: 'pessoas' };
    UI.mensagensChat.abrir(id);
    LS.render();
  };
  LS.acao('tm-voltar', el => LS.ir(el.dataset.v || ''));
  // SUPORTE: página própria dentro da área de trabalho da role (lib/kit/ls-suporte-area.js), sem sair para a prévia app/suporte/.
  LS.acao('tm-suporte', el => {
    suportePelaConversa = true;
    LS.ir(el.dataset.v || 'suporte');
  });
  // Botão da mensagem: acao.url abre outra página do portal; acao.rota abre uma tela desta área. A ADM só lê: o botão não sai da consulta.
  LS.acao('tm-acao-msg', el => {
    const { url = '', rota = '' } = el.dataset;
    LS.fecharModal();
    if (!ctx.somenteLeitura && /^app\/[a-z0-9/-]+\/index\.html(#[\w/-]*)?$/i.test(url)) location.href = LS.raiz + url;
    else if (!ctx.somenteLeitura && rota && rota !== 'todas-mensagens') LS.ir(rota);
    else LS.render();
  });
  LS.acao('tm-abrir', el => {
    navegacao = visiveis.map(m => m.id);
    abrirMensagem(el.dataset.id);
  });
  LS.acao('tm-lido', el => {
    if (!ctx || ctx.somenteLeitura) return;
    const m = visiveis.find(x => x.id === el.dataset.id);
    if (!m) return;
    const r = marcar(m, !m.lida);
    if (r.erro) LS.toast(r.erro);
    LS.render();
  });
  // Busca: redesenha sem perder o foco do campo.
  document.addEventListener('input', ev => {
    if (!ev.target.dataset?.tmBusca) return;
    const pos = ev.target.selectionStart;
    filtro.busca = ev.target.value;
    LS.render();
    const campo = document.querySelector('[data-tm-busca]');
    if (campo) {
      campo.focus();
      campo.setSelectionRange(pos, pos);
    }
  });
})();
