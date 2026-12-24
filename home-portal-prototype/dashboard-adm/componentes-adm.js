/* Love Sale · Componentes compartilhados do Dashboard ADM e do Design Kit. */
(() => {
  'use strict';

  const LS = window.LS;
  const esc = LS.esc;
  const I = LS.icones;
  const UI = LS.ui;
  const ADM = (LS.adm = {});

  // trilha: [{ txt, act, v }] … o último item é a tela atual. Fica no título do cabeçalho azul, com a seta de voltar antes.
  const alvoCaminho = t => 'data-act="' + t.act + '" data-v="' + esc(t.v || '') + '"';
  const SETA_VOLTAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
  // Na tela inicial, a casinha ocupa o lugar da seta: o título não muda de posição entre as telas.
  const ICONE_INICIO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6 10v9h12v-9"/></svg>';
  ADM.caminho = (trilha = [], voltar = null) => {
    const seta = voltar
      ? '<button type="button" class="db-voltar" aria-label="Voltar" title="Voltar" ' + alvoCaminho(voltar) + '>' + SETA_VOLTAR + '</button>'
      : '<span class="db-inicio">' + ICONE_INICIO + '</span>';
    const itens = trilha.map((t, i) => {
      const atual = i === trilha.length - 1;
      // Nas telas internas, o título longo da raiz dá lugar ao nome curto para caber no banner.
      const rotulo = i === 0 && trilha.length > 1 && t.curto ? t.curto : t.txt;
      const texto = atual
        ? '<b aria-current="page">' + esc(rotulo) + '</b>'
        : '<button type="button" ' + alvoCaminho(t) + '>' + esc(rotulo) + '</button>';
      const antes = i === 1 ? '<span class="db-coracao" aria-hidden="true">❤</span>' : '<span class="db-trilha-sep" aria-hidden="true">›</span>';
      return i ? antes + texto : texto;
    });
    if (trilha.length === 1) itens.push('<span class="db-coracao" aria-hidden="true">❤</span>');
    return '<h1 class="db-trilha">' + seta + itens.join('') + '</h1>';
  };

  ADM.badgePendencias = n =>
    n ? '<span class="badge adm-pendencias" aria-label="' + n + (n === 1 ? ' pendência' : ' pendências') + '"><span aria-hidden="true">🔔</span> ' + n + '</span>' : '';

  // menu: { titulo, itens: [{ nome, v (rota), icone (SVG), on, act }] } → menu do próprio módulo no alto da barra lateral.
  ADM.shell = ({ trilha = [], voltar = null, miolo, menu = null }) => {
    const anterior = trilha.at(-2);
    if (anterior?.v === 'dependencias') voltar = anterior;
    const { grupoCadastros: grupo, setorCadastros: setor } = LS.moldura;
    if (voltar?.act === 'ir' && (!voltar.v || voltar.v === LS.rota())) {
      voltar = { act: 'ir', v: 'setor/' + setor.chave };
    }
    return LS.moldura.adm({
      conta: LS.auth.atual(),
      caminho: ADM.caminho(trilha, voltar),
      conteudo: miolo,
      grupo,
      setor,
      menu
    });
  };

  // ---------- quadros (peça visual usada pelo dashboard) ----------
  // Texto padrão da linha: "Abrir cadastro e conferência" (decisão 12) quando não houver números.
  // Card: ícone 3D saindo do topo, número no canto, título e resumo curto, faixa azul na base.
  const resumoQuadro = texto => {
    const partes = texto.split(' · ');
    return partes.length > 2 ? partes[0] : texto;
  };
  const EMOJI_QUADRO = {
    balanca: '⚖️',
    banco: '🏦',
    camera: '📸',
    leilao: '💰',
    locacao: '🔑',
    lider: '🏅',
    corretor: '🏡',
    documento: '📋',
    dinheiro: '💰',
    alerta: '⚠️',
    pessoa: '👤',
    cadastrados: '✅',
    certo: '✔️',
    ficha: '🪪',
    cartorio: '📜'
  };
  // Os ícones dos quadros são emojis Unicode (texto), desenhados pela fonte de emoji do sistema operacional.
  // Não há arquivo de imagem: no Windows 11 aparecem no desenho da Microsoft; no Mac/iPhone, no da Apple.
  ADM.emojisQuadro = Object.freeze({ ...EMOJI_QUADRO });
  const emojiQuadro = q => q.emoji || EMOJI_QUADRO[q.icone] || '📌';
  ADM.quadros = ({ itens, numerar = true }) =>
    '<div class="dbq-area"><div class="dbq-grade">' +
    itens
      .map((q, i) => {
        const estatico = !!q.estatico;
        const alvo = estatico
          ? ''
          : q.href
            ? 'data-act="ir-link" data-href="' + esc(q.href) + '"'
            : 'data-act="' + q.act + '"' + (q.v ? ' data-v="' + esc(q.v) + '"' : '');
        const info =
          !estatico && q.destino
            ? '<button type="button" class="dbq-info" data-act="dependencia-info" data-v="' +
              esc(q.v) +
              '" aria-label="Área definitiva de ' +
              esc(q.tit) +
              '">i</button>'
            : '';
        const linha = q.linha || 'Abrir cadastro e conferência';
        const titulo = estatico
          ? '<span class="dbq-tit">' + esc(q.tit) + '</span>'
          : '<button type="button" class="dbq-abrir" ' + alvo + '><span class="dbq-tit">' + esc(q.tit) + '</span></button>';
        return (
          '<div class="qcard dbq' +
          (estatico ? ' dbq-estatico' : '') +
          '" ' +
          alvo +
          ' title="' +
          esc(linha) +
          '">' +
          '<span class="dbq-emoji" aria-hidden="true">' +
          (q.logo ? '<img class="dbq-logo" src="' + esc(q.logo) + '" alt="">' : emojiQuadro(q)) +
          '</span>' +
          (numerar ? '<span class="dbq-num" aria-hidden="true">' + (i + 1) + '</span>' : '') +
          '<div class="dbq-topo">' +
          ADM.badgePendencias(q.pendencias) +
          info +
          '</div>' +
          '<div class="dbq-corpo">' +
          titulo +
          '<div class="dbq-linha">' +
          esc(resumoQuadro(linha)) +
          '</div></div></div>'
        );
      })
      .join('') +
    '</div></div>';
  LS.acao('ir-link', el => {
    location.href = el.dataset.href;
  });

  // botão e célula da grade: vêm do kit (também usados pelo usuário, ex.: Meus cadastros)
  // ---------- tela inicial: cards dos cadastros ----------
  ADM.gruposCadastro = {
    pendentes: { nome: 'Pendentes', icone: 'documento', desc: 'Cadastros que ainda dependem de alguma etapa.' },
    cadastrados: { nome: 'Cadastrados', icone: 'cadastrados', desc: 'Cadastros com ingresso confirmado na rede.' },
    recusados: { nome: 'Recusados', icone: 'alerta', desc: 'Cadastros recusados, inativos, bloqueados ou encerrados.' }
  };
  // Preenchendo (22/12/2026) tem filtro, rota e nome, mas fica fora dos quadros e dos totais acima: não depende da ADM.
  Object.defineProperty(ADM.gruposCadastro, 'preenchendo', { value: { nome: 'Preenchendo', icone: 'documento', desc: 'Criaram a conta e ainda não enviaram o cadastro.' } });
  // Ordem das grades de cadastro (16/12/2026): a lista vem agrupada por status, na ordem do fluxo
  // (pendentes → contrato enviado → cadastrados → recusados; dentro do grupo, a ordem dos status do módulo) e,
  // dentro de cada status, por ordem de chegada (FIFO: o cadastro mais antigo primeiro, pela data de cadastro
  // "criado"; empate ou sem data, pelo código, que é sequencial). Correção de 17/12/2026: antes valia só o código.
  // status: lista dos status do módulo na ordem do fluxo (ex.: Object.values(D.ST)); sem ela, vale a ordem de chegada.
  const ORDEM_GRUPOS = ['pendentes', 'contrato', 'cadastrados', 'recusados', 'preenchendo'];
  const numeroCodigo = r => Number(String(r?.id || '').replace(/\D/g, '')) || 0;
  // "dd/mm/aaaa" ou "dd/mm/aaaa hh:mm" (também com vírgula) → milissegundos; sem data válida, Infinity (vai para o fim).
  const dataCadastro = r => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:,?\s+(\d{2}):(\d{2}))?/.exec(String(r?.criado || ''));
    if (!m) return Infinity;
    return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime();
  };
  const chegada = (a, b) => dataCadastro(a) - dataCadastro(b) || numeroCodigo(a) - numeroCodigo(b);
  ADM.ordenarCadastros = (lista, { grupo = () => '', status = [] } = {}) => {
    const posGrupo = r => {
      const i = ORDEM_GRUPOS.indexOf(grupo(r));
      return i < 0 ? ORDEM_GRUPOS.length : i;
    };
    const fifo = [...lista].sort(chegada);
    // Status fora da lista: entra na ordem em que aparece pela primeira vez (do mais antigo para o mais novo).
    const ordem = [...status];
    for (const r of fifo) if (!ordem.includes(r.status)) ordem.push(r.status);
    return fifo.sort((a, b) => posGrupo(a) - posGrupo(b) || ordem.indexOf(a.status) - ordem.indexOf(b.status) || chegada(a, b));
  };
  ADM.totalRegistros = n => (n === 1 ? '1 registro' : n + ' registros');
  ADM.quadrosCadastro = (mod, API, esperaAdm = () => false, convites = 0) => {
    const lista = API.lista();
    const esperando = lista.filter(r => API.grupoCadastro(r) === 'pendentes' && esperaAdm(r)).length;
    const itens = Object.entries(ADM.gruposCadastro).map(([grupo, c]) => {
      const total = lista.filter(r => API.grupoCadastro(r) === grupo).length + (grupo === 'pendentes' ? convites : 0);
      const linha = grupo === 'pendentes' ? ADM.totalRegistros(total) + ' · ' + esperando + ' esperando a ADM' : ADM.totalRegistros(total);
      // O emoji vem do mapa oficial pelo ícone (EMOJI_GRUPO nunca existiu: a função quebrava ao ser chamada).
      return { tit: c.nome, icone: c.icone, act: 'ir', v: mod.codigo + '/' + grupo, linha };
    });
    return ADM.quadros({ itens });
  };
  ADM.resumoCadastro = (API, convites = 0) => {
    const lista = API.lista();
    return Object.entries(ADM.gruposCadastro)
      .map(([grupo, c]) => {
        const total = lista.filter(r => API.grupoCadastro(r) === grupo).length + (grupo === 'pendentes' ? convites : 0);
        const nome = c.nome.toLowerCase();
        return total + ' ' + (total === 1 ? nome.slice(0, -1) : nome);
      })
      .join(' · ');
  };
  ADM.abasComStatus = (abas, lista) => {
    const conhecidos = new Set(abas.flatMap(a => a.st));
    const st = [...new Set(lista.map(r => r.status))].filter(s => !conhecidos.has(s));
    return st.length ? [...abas, { v: 'outros', txt: 'Outros status', st }] : abas;
  };

  // botão e célula da grade: vêm do kit (também usados pelo usuário, ex.: Meus cadastros)
  ADM.gb = LS.ui.gb;
  // Na ADM o botão fica azul suave depois do primeiro clique, em vez de seguir a etapa do fluxo.
  LS.gradeCliques.ligar();
  ADM.gbGrade = LS.ui.gbGrade;
  ADM.cel = LS.ui.cel;
  // Código e nome na mesma célula (roles de 8 colunas): libera uma coluna inteira para o respiro do grid.
  // O telefone não aparece mais abaixo do código: fica no botão Zap da linha (10/12/2026). `tel` é aceito e ignorado.
  ADM.codNome = LS.ui.codNome;

  // ---------- quem ainda está preenchendo (22/12/2026) ----------
  // Filtro "Preenchendo" das grades: código definitivo, etapa em que parou e situação (PREENCHENDO CADASTRO ou ARQUIVADO após 30 dias).
  // Não entra na fila de análise nem em Pendentes. Antes do aceite LGPD a pessoa só deu o e-mail, que aparece mascarado.
  // separado: a grade tem uma coluna para o código e outra para o nome. fora: códigos que a grade já mostra em outra linha.
  ADM.preenchendo = (papel, { busca = '', colunas, separado = false, fora = [] }) => {
    const todos = LS.preenchimento.lista(papel).filter(e => !fora.includes(e.id));
    const termo = String(busca).trim().toLowerCase();
    const linhas = todos.filter(e => !termo || [e.id, e.nome, e.email].some(v => String(v || '').toLowerCase().includes(termo))).map(e => {
      const nome = e.nome || LS.mascarar('email', e.email);
      const desde = 'Conta criada em ' + e.criado;
      const parado = e.dias ? 'Parado há ' + e.dias + (e.dias === 1 ? ' dia' : ' dias') : 'Último avanço hoje';
      return '<tr class="adm-preenchendo">' +
        (separado
          ? ADM.cel('<span class="cod">' + esc(e.id) + '</span>') + ADM.cel('<span class="nm">' + esc(nome) + '</span>', esc(desde))
          : ADM.codNome({ cod: e.id, nome, detalhe: esc(desde) })) +
        '<td colspan="' + (colunas - (separado ? 4 : 3)) + '">Parou na etapa ' + (e.etapa + 1) + ' de ' + e.total + ' · ' + esc(e.nomeEtapa) + '<small>' + esc(parado) + '</small></td>' +
        '<td>' + LS.ui.selo(e.status, e.cor) + '</td>' +
        '<td class="acoes">' + ADM.gbGrade({ ico: '📂', txt: 'Abrir', act: 'adm-preenchendo', id: e.id, valor: papel, prim: true }) + '</td></tr>';
    });
    return { n: todos.length, linhas };
  };
  LS.acao('adm-preenchendo', el => {
    const e = LS.preenchimento.lista(el.dataset.v).find(x => x.id === el.dataset.id);
    if (!e) return;
    const item = (rotulo, valor) => '<p class="mp"><b>' + esc(rotulo) + ':</b> ' + esc(valor) + '</p>';
    LS.modal({
      titulo: 'Cadastro em preenchimento · ' + e.id,
      corpo: '<p class="mp">' + LS.ui.selo(e.status, e.cor) + '</p><p class="mp">' + (e.arquivado
        ? 'Parado há mais de ' + LS.preenchimento.ARQUIVO_DIAS + ' dias. Nada foi apagado: ao entrar e continuar, a pessoa volta para PREENCHENDO CADASTRO.'
        : 'A pessoa criou a conta e ainda não enviou o cadastro. O código continua o mesmo depois do envio.') + '</p>' +
        item('Nome', e.nome || 'Ainda não informado') +
        item('E-mail', LS.mascarar('email', e.email)) +
        item('WhatsApp', LS.mascarar('tel', e.whatsapp) || 'Ainda não informado') +
        item('Etapa em que parou', (e.etapa + 1) + ' de ' + e.total + ' · ' + e.nomeEtapa) +
        item('Conta criada em', e.criado) +
        item('Último avanço', e.avanco),
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  // A sequência é numerada. Os filtros ficam à direita da divisória, sem número de estação; `ico` (opcional) ocupa esse lugar.
  ADM.linhaProducao = (estacoes, { filtros = [], act = 'aba' } = {}) => {
    const botao = (a, numero, seta, divisoria = false) =>
      '<div class="adv-estacao' +
      (divisoria ? ' adv-renovacoes' : '') +
      '">' +
      '<button type="button" class="' +
      (a.on ? 'on' : '') +
      '" aria-pressed="' +
      Boolean(a.on) +
      '" data-act="' +
      esc(act) +
      '" data-v="' +
      esc(a.v) +
      '">' +
      '<span class="adv-estacao-indicadores">' +
      (numero ? '<span class="adv-numero">' + numero + '</span>' : a.ico ? '<span class="adv-icone" aria-hidden="true">' + esc(a.ico) + '</span>' : '') +
      (a.adm ? '<span class="adv-adm">ADM</span>' : '') +
      '<span>' +
      esc(a.n) +
      '</span></span>' +
      '<b>' +
      esc(a.txt) +
      '</b><small>' +
      esc(a.guia || '') +
      '</small></button>' +
      (seta ? '<span class="adv-seta" aria-hidden="true">→</span>' : '') +
      '</div>';
    return (
      '<section class="adv-producao" aria-label="Linha de Produção" style="--adm-estacoes:repeat(' +
      estacoes.length +
      ', minmax(0, 1fr))' +
      ' minmax(0, .9fr)'.repeat(filtros.length) +
      '"><div class="abas">' +
      estacoes.map((a, i) => botao(a, i + 1, i < estacoes.length - 1)).join('') +
      filtros.map((a, i) => botao(a, 0, false, i === 0)).join('') +
      '</div></section>'
    );
  };

  // ---------- grade padrão Love Sale ----------
  // O miolo é o do kit (LS.ui.gradeMiolo); aqui entra só a moldura da página da ADM.
  ADM.grade = opcoes => '<div class="adm-pagina"><div class="hub"><div class="hub-card">' + LS.ui.gradeMiolo(opcoes) + '</div></div></div>';
  ADM.ligarBusca = LS.ui.ligarBusca;

  // ---------- cartão de contato (botão Zap da grade — decisão 8) ----------
  // O cartão mostra telefone e e-mail completos: só abre depois de registrar o acesso no cadastro (LGPD).
  ADM.zap = ({ api, nome, cod, papel, selo, tel, email, linhas = [], mensagem }) => {
    if (!ADM.registrarConsultaFicha(api, cod, 'contato')) return;
    LS.render();
    const num = LS.dig(tel);
    const texto = mensagem || 'Olá, ' + LS.primeiroNome(nome) + '! Aqui é da equipe Love Sale, sobre o seu cadastro (' + cod + ').';
    LS.modal({
      titulo: 'Contato · ' + nome,
      botoes: [{ txt: 'Fechar', cls: 'contorno' }],
      corpo:
        '<div class="zap-card"><div class="zap-top"><span class="fc-av">' +
        esc(LS.iniciais(nome)) +
        '</span><div><b>' +
        esc(nome) +
        '</b><small>' +
        esc(cod) +
        ' · ' +
        esc(papel) +
        ' · ' +
        selo +
        '</small></div></div><div class="zap-linhas">' +
        '<div><span>📱 WhatsApp</span><b>' +
        esc(tel) +
        '</b><button class="mini" data-act="copiar" data-v="' +
        esc(tel) +
        '">Copiar</button></div>' +
        '<div><span>✉️ E-mail</span><b>' +
        esc(email) +
        '</b><button class="mini" data-act="copiar" data-v="' +
        esc(email) +
        '">Copiar</button></div>' +
        linhas.map(l => '<div><span>' + l[0] + '</span><b>' + esc(l[1]) + '</b></div>').join('') +
        '</div>' +
        '<a class="btn zap-bt" href="https://wa.me/55' +
        num +
        '?text=' +
        encodeURIComponent(texto) +
        '" target="_blank" rel="noopener">💬 Conversar no WhatsApp</a></div>'
    });
  };
  LS.acao('copiar', el => {
    try {
      navigator.clipboard.writeText(el.dataset.v);
      LS.toast('Copiado.');
    } catch (e) {
      LS.toast(el.dataset.v);
    }
  });

  // ---------- consulta manual (CRECI, OAB/CNA, SPC) · peça única do kit ----------
  // Sem comprovante (decisão de 11/12/2026): o registro guarda só quem consultou (usuário da sessão) e a data e a hora.
  //   topo: HTML do cabeçalho (nome, registro). topoBloco: true desenha o topo sem a faixa de aviso (ex.: ficha da OAB).
  //   link: { href, txt } abre a consulta oficial em outra aba.
  //   opcoes: situações possíveis. confirmar: texto de uma caixa de confirmação opcional.
  //   detalhe: { rotulo, quando(resultado) } abre um campo de texto obrigatório para alguns resultados (ex.: restrições).
  //   aoRegistrar({ resultado, conf, texto }) devolve true/false, { ok } ou { erro } (pode ser assíncrono).
  ADM.consultar = ({ titulo, topo = '', topoBloco = false, link = null, rotulo = 'Situação', opcoes, confirmar = '', detalhe = null,
    botao = 'Registrar consulta', cls = 'verde', aoRegistrar }) => {
    const linkHtml = link
      ? '<a class="btn contorno adm-consulta-link" href="' + esc(link.href) + '" target="_blank" rel="noopener">' + esc(link.txt) + ' ↗</a>'
      : '';
    const corpo =
      '<div class="adm-consulta">' +
      (topoBloco ? topo : topo || linkHtml ? '<div class="aviso adm-consulta-topo"><div>' + topo + '</div>' + linkHtml + '</div>' : '') +
      '<fieldset class="adm-consulta-bloco"><legend>' + esc(rotulo) + '</legend><div class="chips adm-consulta-opcoes">' +
      opcoes.map(o => '<label class="opt"><input type="radio" name="adm_consulta" value="' + esc(o) + '"> <span>' + esc(o) + '</span></label>').join('') +
      '</div>' +
      (confirmar ? '<label class="ck"><input type="checkbox" class="adm-consulta-conf"> <span>' + esc(confirmar) + '</span></label>' : '') +
      '</fieldset>' +
      (detalhe
        ? '<label class="campo adm-consulta-detalhe" hidden><span class="rot">' + esc(detalhe.rotulo) +
          ' <span class="ast">*</span></span><textarea class="inp" rows="3"></textarea></label>'
        : '') +
      '<p class="ct-mini adm-consulta-log">Fica registrado quem consultou, ' + esc(LS.quemAdm ? LS.quemAdm() : 'ADM Love Sale') + ', com a data e a hora.</p>' +
      '<p class="erro" role="alert" hidden></p></div>';
    const caixa = LS.modal({
      titulo,
      largo: true,
      classe: 'adm-consulta-modal',
      corpo,
      botoes: [
        {
          txt: botao,
          cls,
          desligado: true,
          fn: () => {
            registrar();
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
    const botaoEl = caixa.querySelector('.mpe [data-lado="direita"]');
    const aviso = caixa.querySelector('.adm-consulta > .erro');
    const campoDetalhe = caixa.querySelector('.adm-consulta-detalhe');
    const resultado = () => caixa.querySelector('[name="adm_consulta"]:checked')?.value || '';
    const pedeDetalhe = () => !!detalhe && !!resultado() && detalhe.quando(resultado());
    let enviando = false;
    const alertar = texto => {
      aviso.textContent = texto;
      aviso.hidden = !texto;
    };
    const atualizar = () => {
      if (campoDetalhe) campoDetalhe.hidden = !pedeDetalhe();
      botaoEl.disabled = enviando || !resultado();
    };
    caixa.addEventListener('change', atualizar);
    const falha = e => ({ erro: e instanceof Error ? e.message : 'Não foi possível registrar a consulta.' });
    const concluir = ret => {
      if (!caixa.isConnected) return;
      enviando = false;
      atualizar();
      if (ret === false) return;
      if (ret && ret.erro) return alertar(ret.erro);
      LS.fecharModal();
    };
    // Ação síncrona conclui na hora; ação assíncrona (ex.: OAB) conclui quando a promessa terminar.
    function registrar() {
      if (botaoEl.disabled) return;
      const texto = campoDetalhe ? campoDetalhe.querySelector('textarea').value.trim() : '';
      if (pedeDetalhe() && !texto) return alertar('Preencha: ' + detalhe.rotulo + '.');
      enviando = true;
      atualizar();
      let ret;
      try {
        ret = aoRegistrar({ resultado: resultado(), conf: !!caixa.querySelector('.adm-consulta-conf')?.checked, texto });
      } catch (e) {
        ret = falha(e);
      }
      if (ret && typeof ret.then === 'function') ret.then(concluir, e => concluir(falha(e)));
      else concluir(ret);
    }
    return caixa;
  };
  // Atalho da consulta do CRECI (Corretores e Líderes). Mantido com o mesmo nome por compatibilidade.
  ADM.consultarCreci = ({ nome, registro, opcoes, aoRegistrar }) =>
    ADM.consultar({
      titulo: 'Consultar CRECI',
      topo: '<b>' + esc(nome) + '</b> · CRECI <b>' + esc(registro) + '</b>',
      link: { href: 'https://www.crecisp.gov.br/cidadao/buscaporcorretores', txt: 'Abrir consulta CRECI' },
      rotulo: 'Situação no CRECI',
      opcoes,
      aoRegistrar: ({ resultado }) => aoRegistrar(resultado)
    });

  // ---------- ficha do cadastro ----------
  const mascarasFicha = {
    cpf: 'cpf',
    cpf_cnpj: 'doc',
    rg: 'rg',
    escritorio_cnpj: 'cnpj',
    cnpj_empresa: 'cnpj',
    cnpj: 'cnpj',
    conta_pix_pj: 'conta',
    imobiliaria_cnpj: 'cnpj',
    fiador_cpf: 'cpf',
    cpf_titular: 'cpf',
    cpf_conjuge: 'cpf',
    data_nascimento: 'data',
    email: 'email',
    email_financeiro: 'email',
    whatsapp: 'tel',
    celular: 'tel',
    telefone: 'tel',
    fiador_whatsapp: 'tel',
    ref_pessoal_tel: 'tel',
    ref1_zap: 'tel',
    ref2_zap: 'tel',
    decisor_whatsapp: 'tel'
  };
  let fichaRevelada = '';
  let fichaAberta = '';
  // Cada abertura da ficha (botão ou endereço) fica no histórico uma vez, mesmo que a tela seja redesenhada.
  const registrarAbertura = ({ api, id }) => {
    if (fichaAberta === LS.rota()) return;
    fichaAberta = LS.rota();
    api.registrarConsultaFicha(id, 'ficha');
  };
  window.addEventListener('hashchange', () => {
    if (fichaAberta !== LS.rota()) fichaAberta = '';
    if (fichaRevelada !== LS.rota()) fichaRevelada = '';
  });
  const dadosRevelados = () => !!fichaRevelada && fichaRevelada === LS.rota();
  ADM.identificacaoFicha = (id, valor) => {
    if (!valor || dadosRevelados() || !Object.hasOwn(mascarasFicha, id)) return valor;
    const mascarado = LS.mascarar(mascarasFicha[id], valor);
    return mascarado && mascarado !== valor ? mascarado : '••••';
  };
  // Anexo vazio na ficha: "Não enviado", para a ADM ver na seção de documentos o que ainda falta (16/12/2026).
  ADM.valorFicha = (campo, d) =>
    campo.tipo === 'upload' && !d[campo.id]
      ? '<span class="fc-opcional">Não enviado</span>'
      : UI.valor(campo, ADM.identificacaoFicha(campo.id, d[campo.id]), d);
  // Leva à seção de documentos da ficha aberta (a etapa cujo título fala em documentos; senão, a última).
  // 17/12/2026: antes da etapa, procura a parte "DOCUMENTOS" dentro das etapas (ex.: Líderes, no Cadastro básico).
  ADM.irParaDocumentos = () => {
    const etapas = [...document.querySelectorAll('[id^="fc-et-"]')];
    const parte = [...document.querySelectorAll('[id^="fc-et-"] .fc-sec')]
      .find(s => /documento/i.test(s.querySelector('.fc-sec-t')?.textContent || ''));
    const etapa = etapas.find(e => /documento/i.test(e.querySelector('h3, h4, b, .fc-et-tit')?.textContent || ''));
    const alvo = parte || etapa || etapas.at(-1);
    alvo?.scrollIntoView?.({ block: 'start' });
  };

  ADM.documentosFicha = (r, campos, preparar) =>
    campos
      .filter(f => r.d[f.id])
      .map(f => ({
        nome: f.l,
        arquivo: r.d[f.id],
        preparar: () => preparar(r, f)
      }));
  ADM.prepararAnexo = async (chave, ref, exemplo = ref === 'exemplo') => {
    const previa = exemplo ? 'exemplo-' + chave : ref || 'anexo-indisponivel';
    const disponivel = exemplo || (await LS.campos.carregarArquivo(ref, previa));
    return { chave, previa, exemplo, disponivel };
  };
  const dadosComparacao = d => {
    const registro = (numero, uf) => (numero ? [numero, uf].filter(Boolean).join('/') : '');
    const endereco = [d.logradouro || d.endereco, d.numero_complemento || d.numero, d.complemento, d.bairro, d.cep].filter(Boolean);
    const cidade = registro(d.cidade || d.cidade_moradia, d.estado || d.uf);
    return [
      ['Nome completo', d.nome_completo || d.nome],
      ['Data de nascimento', d.data_nascimento],
      ['CPF', d.cpf],
      [LS.dig(d.cpf_cnpj).length > 11 ? 'CNPJ' : 'CPF', d.cpf_cnpj],
      ['CNPJ do escritório', d.escritorio_cnpj],
      ['CNPJ da empresa', d.cnpj_empresa || d.cnpj],
      ['Razão social', d.razao_social],
      ['CNPJ da imobiliária', d.imobiliaria_cnpj],
      ['RG', d.rg],
      ['Empresa', d.empresa || d.escritorio_nome || d.imobiliaria_nome],
      ['SISANT', d.numero_sisant],
      ['OAB', registro(d.oab_numero, d.oab_uf)],
      ['CRECI físico', registro(d.creci_pf_numero || d.creci_fisico, d.creci_pf_uf || d.creci_fisico_uf)],
      ['CRECI jurídico', registro(d.creci_pj_numero || d.creci_juridico, d.creci_pj_uf || d.creci_juridico_uf)],
      ['Cidade', cidade],
      ['Endereço', endereco.join(', ')],
      ['Cidade onde busca imóvel', d.cidade_busca],
      ['Cidades onde quer comprar', d.cidades_compra?.join?.(', ')]
    ].filter(([, valor]) => valor);
  };
  ADM.registrarConsultaFicha = (api, id, tipo) => {
    if (api.registrarConsultaFicha(id, tipo)) return true;
    LS.toast('Não foi possível registrar a consulta.');
    return false;
  };
  const painelDados = (titulo, linhas) =>
    '<section class="fc-sec"><h4 class="fc-sec-t">' +
    esc(titulo) +
    '</h4><div class="fc-campos">' +
    linhas.map(([rotulo, valor]) => '<div class="fc-campo"><small>' + esc(rotulo) + '</small><div>' + esc(valor || '—') + '</div></div>').join('') +
    '</div></section>';
  const modalDocumentosFicha = (cadastro, documentos, registrar) => {
    const lista = documentos
      .map(
        (doc, i) =>
          '<div class="fot-doc-item"><div><b>' +
          esc(doc.nome) +
          '</b><small>' +
          esc(doc.arquivo) +
          '</small></div>' +
          '<button class="btn azul" data-act="ficha-doc-abrir" data-i="' +
          i +
          '">👁 Abrir</button></div>'
      )
      .join('');
    const abrir = () =>
      LS.modal({
        titulo: 'Documentos do cadastro · ' + cadastro.id,
        classe: 'modal-docs',
        corpo:
          '<div class="fc-comparacao">' +
          painelDados('Dados cadastrados', dadosComparacao(cadastro.d)) +
          '<section class="fc-sec" id="ficha-doc-painel"><h4 class="fc-sec-t">Documentos enviados</h4>' +
          (lista ? '<div class="fot-doc-lista">' + lista + '</div>' : '<p>Este cadastro não possui documentos anexados.</p>') +
          '</section></div>'
      });
    LS.acao('ficha-doc-abrir', async el => {
      const painel = el.closest('.mcaixa');
      const doc = documentos[el.dataset.i];
      const { chave, exemplo, previa } = await doc.preparar();
      if (!el.isConnected || !registrar('documentos')) return;
      LS.render();
      painel.querySelector('#ficha-doc-painel').innerHTML =
        '<h4 class="fc-sec-t">' +
        esc(doc.nome) +
        '</h4>' +
        LS.campos.previaArquivo(doc.nome, doc.arquivo, chave, exemplo, previa) +
        '<button class="btn contorno" data-act="ficha-doc-voltar">← Voltar aos documentos</button>';
      painel.querySelector('[data-act="ficha-doc-voltar"]').focus();
    });
    LS.acao('ficha-doc-voltar', abrir);
    abrir();
  };
  const acoesConsultaFicha = ({ api, id, documentos }) => {
    const rota = LS.rota();
    const registrar = tipo => LS.rota() === rota && ADM.registrarConsultaFicha(api, id, tipo);
    LS.acao('ficha-dados', () => {
      if (LS.rota() !== rota) return;
      if (dadosRevelados()) fichaRevelada = '';
      else {
        if (!registrar('dados')) return;
        fichaRevelada = rota;
        LS.toast('Consulta dos dados registrada no histórico.');
      }
      LS.render();
    });
    LS.acao('ficha-documentos', () => {
      if (!registrar('comparacao')) return;
      const cadastro = api.obter(id);
      LS.render();
      modalDocumentosFicha(cadastro, documentos?.(cadastro) || [], registrar);
    });
    return (
      ADM.gb({ ico: '👁️', txt: dadosRevelados() ? 'Ocultar dados' : 'Mostrar dados', act: 'ficha-dados', id }) +
      (documentos === false ? '' : ADM.gb({ ico: '📑', txt: 'Ver docs', act: 'ficha-documentos', id }))
    );
  };

  // Ações em barra no topo (decisão 15); "ETAPA x DE n" (decisão 13); sem "Voltar" repetido dentro do cartão (decisão 17).
  // Termos do resumo do cadastro (22/12/2026) na ficha: aceites: { campos, d }. Quem se cadastrou antes deles aparece como "Não informado".
  const blocoAceites = ({ campos, d }) => ({
    avulsa: 'RESUMO DO CADASTRO',
    titulo: 'Termos e autorizações',
    secoes: [{
      t: 'O QUE A PESSOA AUTORIZOU',
      campos: campos.filter(f => LS.campos.visivel(f, d)).map(f => ({
        l: f.l,
        largo: true,
        v: LS.campos.travado(f, d) || d[f.id] ? 'Sim ✓' : Object.hasOwn(d, f.id) ? 'Não' : '<span class="fc-opcional">Não informado</span>'
      }))
    }]
  });
  ADM.ficha = ({ nome, linha, selo, acoes = '', consulta, conferir = null, prog, etapas: etapasCadastro, aceites = null, historico = [] }) => {
    const etapas = aceites ? [...etapasCadastro, blocoAceites(aceites)] : etapasCadastro;
    if (consulta) registrarAbertura(consulta);
    // Bloco `avulsa` (ex.: roteamento) não é etapa do cadastro: fica sem número e fora da barra de progresso.
    const total = etapas.filter(e => !e.avulsa).length;
    let numero = 0;
    const cabecalho = e => {
      if (e.avulsa) return '<section class="fc-etapa"><div class="fc-et-top"><div><small>' + esc(e.avulsa) + '</small><h3>' + esc(e.titulo) + '</h3></div>';
      numero += 1;
      return (
        '<section class="fc-etapa" id="fc-et-' +
        (numero - 1) +
        '"><div class="fc-et-top"><div><small>ETAPA ' +
        numero +
        ' DE ' +
        total +
        '</small><h3>' +
        numero +
        ' · ' +
        esc(e.titulo) +
        '</h3></div>'
      );
    };
    return (
      '<div class="adm-pagina"><div class="hub ct-hub"><div class="hub-card">' +
      '<div class="fc-resumo"><span class="av fc-av">' +
      esc(LS.iniciais(nome)) +
      '</span><div class="fc-res-txt"><h2>' +
      esc(nome) +
      '</h2><div>' +
      esc(linha) +
      '</div></div><div class="fc-res-st">' +
      selo +
      '</div></div>' +
      (acoes || consulta ? '<div class="fc-acoes"><span>Ações:</span>' + acoes + (consulta ? acoesConsultaFicha(consulta) : '') + '</div>' : '') +
      (conferir
        ? '<div class="fc-conf fc-conf-top"><span>' +
          esc(conferir.txt) +
          '</span><button class="btn azul" data-act="' +
          conferir.act +
          '" data-id="' +
          esc(conferir.id) +
          '">📑 ' +
          esc(conferir.botao || 'Conferir documentos') +
          '</button></div>'
        : '') +
      '<div class="fc-prog"><div class="fc-prog-t"><b>' +
      prog.passos.length +
      ' etapas do cadastro</b><span>' +
      prog.pct +
      '% do cadastro preenchido</span></div><div class="fc-barra"><i style="width:' +
      prog.pct +
      '%"></i></div>' +
      '<div class="fc-passos" style="grid-template-columns:repeat(' +
      prog.passos.length +
      ',1fr)">' +
      prog.passos
        .map(
          (p, i) =>
            '<button class="fc-passo ' +
            p.estado +
            '" data-act="ficha-ir" data-v="' +
            i +
            '"><span>' +
            (p.estado === 'ok' ? '✓' : p.estado === 'bloq' ? '🔒' : i + 1) +
            '</span><small>' +
            esc(p.nome) +
            '</small></button>'
        )
        .join('') +
      '</div>' +
      '<div class="fc-leg"><span class="ok">✓ Completa</span><span class="falta">Falta preencher ou corrigir</span>' +
      (prog.legendaBloq ? '<span class="bloq">' + esc(prog.legendaBloq) + '</span>' : '') +
      '</div></div>' +
      etapas
        .map(
          e =>
            cabecalho(e) +
            (e.tag || '') +
            '</div>' +
            (e.restrito
              ? '<div class="fc-sec"><div class="aviso">' + esc(e.restrito) + '</div></div>'
              : e.secoes
                  .map(
                    s =>
                      '<div class="fc-sec"><div class="fc-sec-t">' +
                      esc(s.t) +
                      '</div><div class="fc-campos">' +
                      s.campos
                        .map(c => '<div class="fc-campo ' + (c.largo ? 'largo' : '') + '"><small>' + esc(c.l) + '</small><div>' + c.v + '</div></div>')
                        .join('') +
                      '</div></div>'
                  )
                  .join('')) +
            (e.extra || '') +
            '</section>'
        )
        .join('') +
      '<section class="fc-etapa"><div class="fc-et-top"><div><small>REGISTRO</small><h3>Histórico do cadastro</h3></div></div><ul class="hist">' +
      historico.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') +
      '</ul></section></div></div></div>'
    );
  };
  LS.acao('ficha-ir', el => document.getElementById('fc-et-' + el.dataset.v)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  ADM.tag = (txt, tipo = 'ok') => '<span class="fc-tag ' + tipo + '">' + esc(txt) + '</span>';

  // ---------- conferir documentos ----------
  // docs: [{ chave, nome, arquivo, estado: '' | 'ok' | 'erro', motivo, previa, exemplo, disponivel, fotos, dados, log }]
  //   fotos: [url, …] (galeria: todas precisam ser vistas) · dados: linhas extras na comparação · log: tipo do acesso (padrão: documentos).
  // Correto e Erro só aparecem com o arquivo aberto, ao lado dos dados cadastrados. Conteúdo indisponível não pode ser aprovado.
  // As marcações ficam guardadas se a janela for fechada no meio; só Concluir ou Cancelar as descartam.
  // aoConcluir(resultado) recebe { chave: { st: 'ok' | 'erro', motivo } } só quando todos foram conferidos.
  const conferencias = new Map();
  ADM.conferirDocs = ({ api, id, nome, docs, aoConcluir }) => {
    if (!ADM.registrarConsultaFicha(api, id, 'comparacao')) return;
    LS.render();
    const dados = dadosComparacao(api.obter(id).d);
    const lista = docs.filter(d => d.arquivo);
    const assinatura = JSON.stringify(lista.map(d => [d.chave, d.arquivo, d.previa]));
    if (conferencias.get(id)?.assinatura !== assinatura) {
      const inicial = d => ({ st: d.estado || '', motivo: d.motivo || '', vistas: new Set() });
      conferencias.set(id, { assinatura, est: Object.fromEntries(lista.map(d => [d.chave, inicial(d)])) });
    }
    const { est } = conferencias.get(id);
    let aberto = null;
    let foto = 0;
    let apontando = false;
    const situacao = e =>
      e.st === 'ok' ? ADM.tag('Correto ✓') : e.st === 'erro' ? ADM.tag('Com erro: ' + e.motivo, 'erro') : '<span class="fc-tag">Aguardando conferência</span>';
    const listaHtml = () => {
      const total = st => lista.filter(d => est[d.chave].st === st).length;
      return (
        '<p class="mp">Abra cada arquivo, compare com os dados e marque <b>Correto</b> ou <b>Erro</b>. Se houver erro, a pessoa reenvia só ele.</p>' +
        '<div class="dc-cont"><span>✔ Corretos: <b>' +
        total('ok') +
        '</b></span><span>✖ Com erro: <b>' +
        total('erro') +
        '</b></span>' +
        '<span>Faltam conferir: <b>' +
        total('') +
        '</b> de ' +
        lista.length +
        '</span></div><div class="dc-lista">' +
        lista
          .map(
            (d, i) =>
              '<div class="dc-item ' +
              est[d.chave].st +
              '"><span class="dc-ico">📄</span><div><b>' +
              (i + 1) +
              '. ' +
              esc(d.nome) +
              '</b>' +
              '<div class="dc-meta"><small>' +
              esc(d.arquivo) +
              '</small>' +
              situacao(est[d.chave]) +
              '</div></div>' +
              '<button class="btn azul" data-act="dc-ver" data-k="' +
              esc(d.chave) +
              '">👁 Abrir</button></div>'
          )
          .join('') +
        '</div>'
      );
    };
    const galeriaHtml = d =>
      '<div class="pf-visor-topo"><span aria-live="polite">Foto ' +
      (foto + 1) +
      ' de ' +
      d.fotos.length +
      '</span></div>' +
      '<div class="pf-visor"><button class="pf-seta" type="button" data-act="dc-foto" data-v="' +
      (foto - 1) +
      '" aria-label="Foto anterior"' +
      (foto ? '' : ' disabled') +
      '>‹</button><div class="pf-visor-imagem"><img src="' +
      esc(d.fotos[foto]) +
      '" alt="Foto ' +
      (foto + 1) +
      '"></div>' +
      '<button class="pf-seta" type="button" data-act="dc-foto" data-v="' +
      (foto + 1) +
      '" aria-label="Próxima foto"' +
      (foto < d.fotos.length - 1 ? '' : ' disabled') +
      '>›</button></div>';
    const arquivoHtml = d => {
      const faltam = d.fotos ? d.fotos.length - est[d.chave].vistas.size : 0;
      const bloqueio =
        d.disponivel === false
          ? 'Conteúdo indisponível: aponte o erro para pedir o reenvio.'
          : faltam
            ? 'Veja todas as fotos para liberar Correto (faltam ' + faltam + ').'
            : '';
      const botoes = apontando
        ? '<label class="campo"><div class="rot">O que está errado? <span class="ast">*</span></div><textarea id="dc_motivo" class="inp vazio" rows="2">' +
          esc(est[d.chave].motivo) +
          '</textarea></label><div class="linha"><button class="btn verm" data-act="dc-erro-ok">Registrar erro</button>' +
          '<button class="btn contorno" data-act="dc-erro-cancela">Cancelar erro</button></div>'
        : '<div class="linha dc-decisao"><button class="btn verde" data-act="dc-marca"' +
          (bloqueio ? ' disabled' : '') +
          '>✔ Correto</button>' +
          '<button class="btn verm-cont" data-act="dc-erro">✖ Erro</button>' +
          '<button class="btn contorno" data-act="dc-voltar">← Voltar à lista</button></div>' +
          (bloqueio ? '<p class="dc-info dc-aviso">' + esc(bloqueio) + '</p>' : '');
      return (
        '<h4 class="fc-sec-t">' +
        esc(d.nome) +
        '</h4>' +
        botoes +
        (d.fotos && d.disponivel !== false ? galeriaHtml(d) : LS.campos.previaArquivo(d.nome, d.arquivo, d.chave, d.exemplo, d.previa))
      );
    };
    const desenhar = () =>
      painelDados('Dados cadastrados', [...dados, ...(aberto?.dados || [])]) +
      '<section class="fc-sec">' +
      (aberto ? arquivoHtml(aberto) : listaHtml()) +
      '<div class="erro" id="dc_err" role="alert" hidden></div></section>';
    const redesenhar = () => {
      const area = document.getElementById('dc_area');
      if (area) area.innerHTML = desenhar();
    };
    const marcar = (st, motivo = '') => {
      Object.assign(est[aberto.chave], { st, motivo });
      aberto = null;
      apontando = false;
      redesenhar();
    };
    LS.acao('dc-ver', el => {
      const d = lista.find(x => x.chave === el.dataset.k);
      if (!ADM.registrarConsultaFicha(api, id, d.log || 'documentos')) return;
      LS.render();
      aberto = d;
      foto = 0;
      est[d.chave].vistas.add(0);
      redesenhar();
    });
    LS.acao('dc-foto', el => {
      foto = Number(el.dataset.v);
      est[aberto.chave].vistas.add(foto);
      redesenhar();
    });
    LS.acao('dc-voltar', () => {
      aberto = null;
      redesenhar();
    });
    LS.acao('dc-marca', () => marcar('ok'));
    LS.acao('dc-erro', () => {
      apontando = true;
      redesenhar();
      document.getElementById('dc_motivo')?.focus();
    });
    LS.acao('dc-erro-cancela', () => {
      apontando = false;
      redesenhar();
    });
    LS.acao('dc-erro-ok', () => {
      const campo = document.getElementById('dc_motivo');
      const motivo = campo.value.trim();
      if (motivo) marcar('erro', motivo);
      else campo.closest('.campo').classList.add('tem-erro');
    });
    const concluir = () => {
      const falta = lista.filter(d => !est[d.chave].st);
      if (falta.length) {
        const e = document.getElementById('dc_err');
        e.hidden = false;
        e.textContent = 'Ainda falta conferir: ' + falta.map(d => d.nome).join(', ') + '.';
        return false;
      }
      const ret = aoConcluir(Object.fromEntries(lista.map(d => [d.chave, { st: est[d.chave].st, motivo: est[d.chave].motivo }])));
      if (ret !== false) conferencias.delete(id);
      return ret;
    };
    LS.modal({
      titulo: 'Conferir documentos · ' + nome,
      classe: 'modal-docs modal-comparar',
      corpo: '<div id="dc_area" class="fc-comparacao">' + desenhar() + '</div>',
      botoes: [
        { txt: 'Concluir conferência', cls: 'verde', fn: concluir },
        {
          txt: 'Cancelar',
          cls: 'contorno',
          fn: () => {
            conferencias.delete(id);
          }
        }
      ]
    });
  };

  // Convite dos módulos de entrada aberta: gerar o convite e abrir a página do convidado são ações separadas.
  ADM.convidar = ({ api, modulo, papel }) =>
    LS.modal({
      titulo: 'Convidar ' + papel,
      corpo:
        '<p class="mp">Gere o link do convite para enviar por e-mail ou WhatsApp.</p>' +
        '<label class="campo"><div class="rot">Nome <span class="ast">*</span></div><input id="cv_nome" class="inp vazio"></label>' +
        '<label class="campo"><div class="rot">E-mail <span class="ast">*</span></div><input id="cv_mail" class="inp vazio" type="email" placeholder="' +
        LS.exemplos.email +
        '"></label><div class="erro" id="cv_err" hidden>Preencha nome e e-mail válidos.</div>',
      botoes: [
        {
          txt: 'Gerar convite',
          cls: 'verm',
          fn: () => {
            const convidado = document.getElementById('cv_nome').value.trim();
            const email = document.getElementById('cv_mail').value.trim().toLowerCase();
            if (!convidado || !LS.valido.email(email)) {
              document.getElementById('cv_err').hidden = false;
              return false;
            }
            const link = LS.convite.link('ADM', modulo);
            LS.acao('convite-abrir', () => {
              api.st.gravar('sessao', { conviteEmail: email });
              location.href = '../app/dashboard/' + modulo + '/index.html?ref=ADM#/convite';
            });
            LS.modal({
              titulo: 'Convite gerado',
              corpo:
                '<p class="mp">Convite de <b>' +
                esc(convidado) +
                '</b> pronto. Copie o link para compartilhar. O envio fica fora do escopo de Cadastros e é simulado aqui no protótipo.</p>' +
                '<p><small class="quebra-tudo">' +
                esc(link) +
                '</small></p><p>' +
                ADM.gb({ ico: '🔗', txt: 'Copiar link', act: 'copiar-link', id: link }) +
                '</p>' +
                (window.LS_PROTOTIPO ? '<p class="mp"><button type="button" class="btn azul" data-act="convite-abrir">Ir</button></p>' : '')
            });
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });

  // ---------- SPC: a ADM consulta e registra, ou encaminha a um correspondente (22/12/2026) ----------
  // Usado por Compradores e Escreventes. spc: { status, pedido, por, resultado, pendencias, em } do cadastro ou vazio.
  // registrar(codigoResultado, pendencias) → { ok, erro } · encaminhar(correspondenteId) → { ok, erro, pedido }. A regra fica na API do módulo.
  ADM.consultaSpc = ({ id, nome, cpf, spc = null, de, resultados, quando = v => v, registrar, encaminhar }) => {
    // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
    const depois = fn => () => {
      setTimeout(fn, 0);
    };
    const info = (rot, val) => '<p class="mp"><b>' + esc(rot) + ':</b> ' + esc(val) + '</p>';
    const consultar = () =>
      ADM.consultar({
        titulo: 'Consultar SPC · ' + id,
        topo: '<b>' + esc(nome) + '</b><br>CPF ' + esc(cpf) + ' · consulta autorizada pelo ' + esc(de),
        rotulo: 'Resultado do SPC',
        opcoes: Object.values(resultados),
        detalhe: { rotulo: 'Pendências encontradas', quando: v => v === resultados.COM_RESTRICOES },
        aoRegistrar: v => registrar(Object.keys(resultados).find(k => resultados[k] === v.resultado) || '', v.texto)
      });
    const opcao = c =>
      '<label class="opt lider-op"><input type="radio" name="adm-spc-correspondente" value="' + esc(c.id) + '"><span><b>' + esc(c.nome) +
      '</b><small>' + esc([c.id, c.cidade].filter(Boolean).join(' · ')) + '</small></span></label>';
    const escolher = () => {
      const lista = [{ id: 'SUPERADMIN', nome: 'Superadmin (Armando · ADM)', cidade: '' }, ...window.ApiCorrespondentes.vitrine()];
      LS.modal({
        titulo: 'Encaminhar SPC · ' + id,
        corpo: '<p class="mp">Escolha quem vai consultar o SPC de <b>' + esc(nome) + '</b>. O pedido entra na fila com prazo de 24 horas e o correspondente é avisado.</p>' +
          '<div class="lider-lista">' + lista.map(opcao).join('') + '</div>',
        botoes: [
          { txt: 'Cancelar', cls: 'contorno' },
          {
            txt: 'ENCAMINHAR',
            cls: 'azul',
            fn: caixa => {
              const cor = caixa?.querySelector('input[name="adm-spc-correspondente"]:checked')?.value || '';
              if (!cor) return LS.toast('Escolha o correspondente.'), false;
              const ret = encaminhar(cor);
              if (!ret.ok) return false;
              ADM.destinoDependencia('correspondentes/consultas', 'A consulta de SPC deste ' + de + ' aguarda a resposta do correspondente.', ret.pedido);
            }
          }
        ]
      });
    };
    const aguardando = spc?.status === 'aguardando';
    const situacao = !spc
      ? '<p class="mp">Consulte você mesmo e registre o resultado, ou encaminhe para um correspondente bancário.</p>'
      : aguardando
        ? '<p class="aviso">Aguardando a resposta de <b>' + esc(spc.por) + '</b> (pedido ' + esc(spc.pedido) + '). Se você consultar aqui, esse pedido é fechado.</p>'
        : info('Resultado', resultados[spc.resultado]) + (spc.pendencias ? info('Pendências', spc.pendencias) : '') +
          info('Quem consultou', spc.por) + info('Quando', quando(spc.em));
    LS.modal({
      titulo: 'SPC · ' + nome,
      corpo: situacao,
      botoes: [
        ...(registrar ? [{ txt: spc && !aguardando ? 'Consultar de novo' : 'Consultar (ADM)', cls: 'azul', fn: depois(consultar) }] : []),
        ...(aguardando || !encaminhar ? [] : [{ txt: 'Encaminhar ao correspondente', cls: 'contorno', fn: depois(escolher) }]),
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  };

  // ---------- Mensagens padrão do módulo (só ADM) ----------
  // Lista + prévia. O código e a edição ficam no catálogo: Tecnologia › Mensagens de todos › Catálogo de mensagens.
  ADM.mensagensPadrao = ({ itens, sel, previa, formatar = false }) => {
    const atual = itens.find(m => m.id === sel) || itens[0];
    return (
      '<div class="adm-pagina"><div class="hub ct-hub"><div class="hub-card">' +
      '<div class="ct-topo"><div><h2>Mensagens padrão do módulo</h2><div class="ct-sub">Só administradores veem esta página. Clique em uma linha para ver a prévia.</div></div></div>' +
      '<div class="ct-grade"><div class="ct-tab-wrap"><table class="ct-tab"><thead><tr><th>Código</th><th>Conteúdo da mensagem</th><th>Quando é enviada</th></tr></thead><tbody>' +
      itens
        .map(
          m =>
            '<tr class="' +
            (m === atual ? 'on' : '') +
            '" data-act="ct-linha" data-v="' +
            esc(m.id) +
            '" tabindex="0"><td><b class="ct-id">' +
            esc(m.codigo || m.id) +
            '</b><small>' +
            esc(m.para) +
            '</small></td><td><b>' +
            esc(m.titulo) +
            '</b><br>' +
            (formatar ? UI.formatar(m.texto) : esc(m.texto).replace(/\n/g, '<br>')).replace(/\[([a-z_]+)\]/g, '<mark>[$1]</mark>') +
            '</td><td>' +
            esc(m.quando) +
            '</td></tr>'
        )
        .join('') +
      '</tbody></table></div><aside class="ct-lado"><div class="ct-lado-t"><small>PRÉVIA DA MENSAGEM</small><b>' +
      esc(atual.codigo || atual.id) +
      '</b></div><div class="ct-prev">' +
      previa(atual) +
      '</div><p class="ct-mini">A prévia usa dados de exemplo. Para mudar um texto, abra Tecnologia › Mensagens de todos › Catálogo de mensagens.</p><button type="button" class="btn azul" data-act="ir" data-v="mensagens-de-todos/catalogo">Abrir o catálogo</button></aside></div></div></div></div>'
    );
  };
  // Mini-prévia no formato da mensagem padrão Love Sale (mesma carta do LS.mensagem).
  ADM.previaMensagem = (titulo, texto, codigo) =>
    LS.mensagemHTML({ titulo, texto, codigo, inerte: true, estilo: 'position:static;max-width:100%;box-shadow:none' });
})();
