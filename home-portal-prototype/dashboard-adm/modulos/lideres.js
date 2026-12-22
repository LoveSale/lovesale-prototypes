/* Líderes de Vendas · visão ADM, estações de cadastro e acesso restrito à ficha. */
(() => {
  'use strict';
  const D = window.LideresDados,
    API = window.ApiLideres,
    A = API.acoes,
    V = window.ValidacaoLideres,
    UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc;
  const MOD = LS.modulos.obter('lideres'),
    E = () => ADM.estado(MOD.codigo),
    base = MOD.codigo + '/',
    get = id => API.obter(id);
  const categorias = ['CADASTRO', 'AVISOS', 'EQUIPE'];
  const msgs = () => API.mensagens().filter(m => m.para === 'ADM interna');
  const shell = (resto, miolo, voltar = MOD.codigo) =>
    ADM.shell({ trilha: ADM.trilha(MOD, ...resto), voltar: { act: 'ir', v: voltar }, msgs: msgs().filter(m => !m.lida).length, miolo });
  const detalhe = (id, act, conteudo, classe = 'adv-status') =>
    '<button type="button" class="' + classe + '" data-act="lid-' + act + '" data-id="' + esc(id) + '">' + conteudo + '</button>';
  const selo = r => detalhe(r.id, 'status', UI.selo(D.STATUS_ADM[r.status][0], D.ST[r.status].cor));
  const creci = r => r.d.creci_fisico ? 'CRECI ' + r.d.creci_fisico + '-F' : 'CRECI pendente';
  const SIT_CONVITE = {
    enviado: ['Enviado', 'amarelo', 'O link está disponível para a pessoa convidada criar a conta.'],
    usado: ['Conta criada', 'verde', 'A pessoa convidada usou o link pessoal para criar a conta.'],
    cancelado: ['Cancelado', 'cinza', 'A ADM cancelou o convite e o link deixou de funcionar.'],
    expirado: ['Vencido', 'cinza', 'O prazo de 7 dias para usar o link terminou.']
  };
  const aberto = c => API.situacaoConvite(c) === 'enviado';
  const horas = ms => Math.floor((Date.now() - ms) / API.HORA);
  const dias = ms => Math.floor((Date.now() - ms) / API.DIA);

  // ---------- ações fixas da linha (padrão do grid único) ----------
  const bt = (r, ico, txt, act, motivo = '', feito = false) =>
    UI.gb({ ico, txt, act: 'lid-' + act, id: r.id, prim: act === 'abrir', motivo, aviso: true, feito });
  const zapBt = r => bt(r, '💬', 'Zap', 'zap', r.d.whatsapp ? '' : 'WhatsApp não cadastrado.');
  const acoesLid = (r, naFicha = false) => {
    const st = r.status;
    const docs = API.docsEnviados(r);
    const docsOk = docs.length > 0 && API.docsOk(r);
    const creciPode = st === 'analise' && API.docsOk(r);
    const aprovado = ['verificado', 'ativo'].includes(st);
    const nivelPode = aprovado;
    const faltaPode = st === 'analise';
    const bloqueado = st === 'bloqueado';
    const bloquear = bloqueado
      ? { txt: 'Liberar acesso', act: 'desbloquear', ico: '🔓' }
      : { txt: 'Bloquear', act: 'bloquear', ico: '🚫' };
    const itens = [
      // Conferir docs só na ficha (16/12/2026): sem bloqueio, leva à seção de documentos.
      ...(naFicha ? [{ ico: '📑', txt: 'Conferir docs', act: 'conferir', motivo: '', feito: docsOk }] : []),
      { ico: '🏛️', txt: 'Consultar CRECI', act: 'creci',
        motivo: creciPode ? '' : st === 'analise'
          ? 'Confira todos os documentos antes de consultar o CRECI.'
          : 'O CRECI só é consultado na análise do cadastro.', feito: !!r.creci },
      { ico: '✅', txt: 'Aprovar', act: 'aprovar',
        motivo: st === 'analise' ? API.motivoAprovacao(r)
          : 'A aprovação só está disponível na análise, com documentos conferidos e CRECI ATIVO.', feito: aprovado },
      { ico: '🏅', txt: 'Nível', act: 'nivel',
        motivo: nivelPode ? '' : 'O nível só é definido depois que o líder for verificado.', feito: !!r.nivel },
      { ico: '⚠️', txt: 'Pedir ajuste', act: 'pedir-ajuste',
        motivo: faltaPode ? '' : st === 'ajuste'
          ? 'Já existe um pedido de ajuste aguardando o líder.'
          : 'O pedido de ajuste só se aplica durante a análise.', feito: st === 'ajuste' },
      { ico: bloquear.ico, txt: bloquear.txt, act: bloquear.act, motivo: '', feito: false }
    ];
    return '<div class="lid-acoes">' +
      (naFicha ? '' : bt(r, '📂', 'Abrir', 'abrir')) + zapBt(r) +
      itens.map(i => bt(r, i.ico, i.txt, i.act, i.motivo, i.feito)).join('') +
      bt(r, '🕘', 'Histórico', 'hist') + '</div>';
  };

  // ---------- grid ----------
  const cidadeUF = r => [r.d.cidade_atuacao, r.d.uf_atuacao].filter(Boolean).join('/');
  const FILTROS_LID = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const ESTACAO_LID = { convites: 'pendentes', promocao: 'pendentes', documentos: 'pendentes', analise: 'pendentes' };
  function filtroLid(rota) {
    const chave = rota || 'lideres';
    const salvo = ESTACAO_LID[E().aba[chave]] || E().aba[chave];
    const inicial = ['preenchendo', 'cadastrados', 'recusados'].includes(rota) ? rota
      : (rota === 'pendentes' || rota === 'lideres' || ESTACAO_LID[rota]) ? 'pendentes' : 'todos';
    return FILTROS_LID.find(f => f.v === (salvo || inicial)) || FILTROS_LID[0];
  }
  const FILTROS = [
    ['cidade', 'Todas as cidades', cidadeUF],
    ['espec', 'Todas as especialidades', r => [...API.prefVendas(r.d), ...API.prefLocacao(r.d).map(x => x + ' (locação)')]],
    ['equipe', 'Todas as equipes', r => (API.capacidade(r) ? 'Até ' + API.capacidade(r) + ' corretores' : '')],
    ['nivel', 'Todos os níveis', r => r.nivel || 'Sem nível']
  ];
  const FILTROS_CONVITE = [
    ['convite', 'Todas as situações', c => SIT_CONVITE[API.situacaoConvite(c)][0],
      [SIT_CONVITE.enviado[0], SIT_CONVITE.usado[0], 'Encerrados']]
  ];
  const filtroHtml = (todos, filtros) => {
    const e = E();
    e.filtros = e.filtros || {};
    return filtros.map(([k, todosTxt, fn, opcoes]) => {
      const valores = [...new Set(opcoes || todos.flatMap(r => [].concat(fn(r))).filter(Boolean))];
      valores.sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
      return (
        '<label class="g-filtro"><select data-lid-filtro="' +
        k +
        '" aria-label="' +
        esc(todosTxt) +
        '"><option value="">' +
        esc(todosTxt) +
        '</option>' +
        valores.map(v => '<option' + (e.filtros[k] === v ? ' selected' : '') + '>' + esc(v) + '</option>').join('') +
        '</select></label>'
      );
    }).join('');
  };
  const passaFiltros = (r, filtros) => filtros.every(([k, , fn]) => !E().filtros?.[k] || [].concat(fn(r)).includes(E().filtros[k]));
  const buscaOk = (r, s) => {
    const t = String(s || '')
        .trim()
        .toLowerCase(),
      n = LS.dig(t);
    return (
      !t ||
      [r.id, r.d.nome_completo, r.d.cidade_atuacao].some(v => String(v).toLowerCase().includes(t)) ||
      (n && (LS.dig(r.id).includes(n) || LS.dig(r.d.creci_fisico).includes(n)))
    );
  };

  const especialidades = r => [
    ['Vendas', API.prefVendas(r.d)],
    ['Locação', API.prefLocacao(r.d)]
  ];
  const especialidadesCel = r => '<td>' + especialidades(r).map(([tipo, itens]) => {
    const mais = itens.length > 1 ? ' ' + detalhe(r.id, 'especialidades', '+' + (itens.length - 1), 'cod-bt') : '';
    return '<small>' + tipo + ': ' + esc(itens[0] || '—') + mais + '</small>';
  }).join('') + '</td>';
  const equipeCel = r => r.status === 'promocao'
    ? UI.cel('Origem: <span class="tel">' + esc(r.corretor_origem_id || '—') + '</span>')
    : UI.cel('Até ' + (API.capacidade(r) || '—'), API.equipe(r).length + ' na equipe');
  const creciCel = r => {
    const numero = (n, uf) => n + (uf ? '/' + uf : '');
    return UI.cel(esc(r.d.creci_fisico ? 'F · ' + numero(r.d.creci_fisico, r.d.creci_fisico_uf) : '—'),
      esc(r.d.creci_juridico ? 'J · ' + numero(r.d.creci_juridico, r.d.creci_juridico_uf) : ''));
  };
  const nivelCel = r => UI.cel(r.nivel ? UI.selo('Nível ' + r.nivel, 'amarelo') : 'Sem nível');
  const statusLidCel = r => {
    const docs = API.docsEnviados(r);
    const pend = API.docsAConferir(r).length;
    const conferidos = docs.filter(doc => API.parecerDoc(r, doc)?.st === 'ok').length;
    const detalhe = !docs.length ? ''
      : API.docsComErro(r).length ? 'Docs: reenviar'
        : API.docsOk(r) ? 'Docs: conferidos'
          : pend ? 'Docs: ' + conferidos + '/' + docs.length + ' conferidos' : 'Docs: aguardando';
    return UI.cel(selo(r), esc(detalhe));
  };
  const linhaLider = r => '<tr>' +
    ADM.codNome({ cod: r.id, nome: r.d.nome_completo, tel: LS.mascarar('tel', r.d.whatsapp),
      detalhe: esc(cidadeUF(r)) }) +
    creciCel(r) + especialidadesCel(r) + equipeCel(r) + nivelCel(r) + statusLidCel(r) +
    '<td class="acoes">' + acoesLid(r) + '</td></tr>';

  const copiarLink = c => UI.gb({
    ico: '🔗', txt: 'Copiar link', act: 'copiar-link', id: c.link,
    motivo: aberto(c) ? '' : 'Convite já usado, cancelado ou vencido.'
  });
  const btConvite = (c, ico, txt, act, motivo = '') =>
    UI.gb({ ico, txt, act: 'lid-' + act, id: c.id, motivo, aviso: true });
  const linhaConvite = c => {
    const [txt, cor] = SIT_CONVITE[API.situacaoConvite(c)];
    const cancelar = ['enviado', 'usado'].includes(API.situacaoConvite(c))
      ? btConvite(c, '🚫', 'Cancelar', 'cancelar-convite') : '';
    return '<tr>' + UI.cel('<span class="cod">' + esc(c.id) + '</span>', esc(c.em)) +
      UI.cel('<span class="nm">' + esc(c.nome) + '</span>', esc(c.whatsapp ? LS.mascarar('tel', c.whatsapp) : '')) +
      UI.cel(esc(LS.mascarar('email', c.email)), '') +
      '<td>' + detalhe(c.id, 'status-convite', UI.selo(txt, cor)) + '</td>' +
      '<td class="acoes">' + copiarLink(c) + cancelar +
      btConvite(c, '💬', 'Zap', 'zap-convite', c.whatsapp ? '' : 'WhatsApp não cadastrado.') + '</td></tr>';
  };

  function grade(rota) {
    const e = E(), sel = filtroLid(rota), todos = API.lista();
    const andamento = ADM.preenchendo('lideres', { busca: e.busca, colunas: 7 });
    const contadas = FILTROS_LID.map(f => ({ ...f, on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + andamento.n : f.v === 'preenchendo' ? andamento.n : todos.filter(r => API.grupoCadastro(r) === f.v).length }));
    // Agrupado por status, na ordem do fluxo, e FIFO dentro do status (16/12/2026).
    const itens = ADM.ordenarCadastros(todos.filter(r => (sel.v === 'todos' || API.grupoCadastro(r) === sel.v) &&
      passaFiltros(r, FILTROS) && buscaOk(r, e.busca)), { grupo: r => API.grupoCadastro(r), status: Object.values(D.ST) });
    const total = Math.ceil(itens.length / 20);
    const pagina = Math.min(typeof e.pag === 'number' ? e.pag : 1, Math.max(1, total));
    const pag = total > 1
      ? '<div class="linha"><button class="btn contorno" data-act="lid-pagina" data-v="' + (pagina - 1) +
        '"' + (pagina <= 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' + pagina + ' de ' + total +
        '</span><button class="btn contorno" data-act="lid-pagina" data-v="' + (pagina + 1) +
        '"' + (pagina >= total ? ' disabled' : '') + '>Próxima</button></div>'
      : '';
    const linhas = itens.slice((pagina - 1) * 20, pagina * 20).map(linhaLider);
    if (sel.v === 'preenchendo' || (sel.v === 'todos' && pagina >= total)) linhas.push(...andamento.linhas);
    return '<div class="lid-cadastros lid-grid">' + ADM.grade({
      titulo: 'Líderes de Vendas',
      desc: 'Todos os líderes no mesmo grid. Filtre por grupo, cidade, especialidade, equipe ou nível.',
      busca: e.busca,
      buscaPh: 'Buscar por nome, código LID ou CRECI',
      filtro: '<div class="lid-filtros">' + filtroHtml(todos, FILTROS) + '</div>',
      abas: contadas,
      // Cadastro de Líder é aberto pelo site (11/12/2026): sem "+ Convidar líder" e sem "Convites (N)" na tela.
      // A infraestrutura de convite (API, rota lideres/convites e link ?convite=) continua para uso futuro.
      acaoExtra: '<button type="button" class="btn azul lid-promover" data-act="lid-promover-corretor">⭐ Promover corretor</button>',
      gpadT: 'LÍDERES · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
      colunas: ['Líder', 'CRECI', 'Especialidades', 'Equipe', 'Nível', 'Status', 'Ações'],
      linhas,
      vazio: 'Nenhum líder com esses filtros.',
      rodape: pag
    }) + '</div>';
  }

  function gradeConvites() {
    const e = E();
    const encerrados = E().filtros?.convite === 'Encerrados';
    const todos = encerrados ? API.convitesEncerrados() : API.convitesPendentes();
    const termo = String(e.busca || '').trim().toLowerCase();
    const lista = todos.filter(c => (encerrados || passaFiltros(c, FILTROS_CONVITE)) &&
      [c.id, c.nome, c.email].some(v => String(v || '').toLowerCase().includes(termo)));
    const total = Math.ceil(lista.length / 20);
    const pagina = Math.min(typeof e.pag === 'number' ? e.pag : 1, Math.max(1, total));
    const pag = total > 1
      ? '<div class="linha"><button class="btn contorno" data-act="lid-pagina" data-v="' + (pagina - 1) +
        '"' + (pagina <= 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' + pagina + ' de ' + total +
        '</span><button class="btn contorno" data-act="lid-pagina" data-v="' + (pagina + 1) +
        '"' + (pagina >= total ? ' disabled' : '') + '>Próxima</button></div>'
      : '';
    return '<div class="lid-cadastros lid-convites">' + ADM.grade({
      titulo: 'Convites enviados',
      desc: 'Convites pessoais de líder, válidos por 7 dias e de uso único. Filtre por situação ou busque por nome, código ou e-mail.',
      busca: e.busca,
      buscaPh: 'Buscar por nome, código CVL ou e-mail',
      filtro: '<div class="lid-filtros">' + filtroHtml(todos, FILTROS_CONVITE) + '</div>',
      acaoExtra: '<button type="button" class="btn contorno lid-voltar" data-act="ir" data-v="lideres">Voltar aos líderes</button>',
      gpadT: 'CONVITES DE LÍDER (ADM)',
      colunas: ['Código', 'Nome', 'E-mail', 'Situação', 'Ações'],
      linhas: lista.slice((pagina - 1) * 20, pagina * 20).map(linhaConvite),
      vazio: 'Nenhum convite encontrado.',
      rodape: pag
    }) + '</div>';
  }

  // ---------- ficha ----------
  const assinaturaDocs = r => API.docsEnviados(r).map(doc => doc.chave + ':' + doc.arquivo + ':' + (doc.ref || '')).join('|');
  function conferenciaAtual(r) {
    const assinatura = assinaturaDocs(r);
    E().conferencia = E().conferencia || {};
    const atual = E().conferencia[r.id];
    if (!atual || atual.assinatura !== assinatura) E().conferencia[r.id] = { assinatura, est: {} };
    return E().conferencia[r.id];
  }
  const resultadoDoc = (r, doc) => conferenciaAtual(r).est[doc.chave] || API.parecerDoc(r, doc) || null;
  function concluirConferencia(r) {
    const pendentes = API.docsAConferir(r);
    const est = conferenciaAtual(r).est;
    const resultado = {};
    let faltam = 0;
    for (const doc of pendentes) {
      const v = est[doc.chave];
      if (!v || (v.st !== 'ok' && !(v.st === 'erro' && v.motivo))) { faltam += 1; continue; }
      resultado[doc.chave] = { ...v, arquivo: doc.arquivo, ref: doc.ref };
    }
    if (faltam) {
      LS.toast('Faltam ' + faltam + (faltam === 1 ? ' documento' : ' documentos') + ' para concluir a conferência.');
      LS.render();
      return;
    }
    const ret = A.conferirDocs(r.id, resultado);
    if (!ret.ok) { LS.toast(ret.erro); LS.render(); return; }
    delete E().conferencia[r.id];
    const ajuste = ret.r.status === 'ajuste';
    LS.render();
    LS.toast(ajuste ? 'Documento com erro. Ajuste solicitado ao líder.' : 'Documentos conferidos.');
  }
  function ficha(r) {
    const d = r.d;
    const consulta = r.creci;
    const enviados = API.docsEnviados(r);
    const pendentesDocs = r.status === 'analise' ? API.docsAConferir(r) : [];
    const conferindo = pendentesDocs.length > 0;
    const revisados = pendentesDocs.filter(doc => {
      const x = conferenciaAtual(r).est[doc.chave];
      return x && (x.st === 'ok' || (x.st === 'erro' && x.motivo));
    }).length;
    const valorDoc = doc => {
      const p = resultadoDoc(r, doc);
      const tag = p?.st === 'ok' ? ADM.tag(p.herdado ? 'Aprovado em Corretores ✓' : 'Correto ✓')
        : p?.st === 'erro' ? ADM.tag('Com erro: ' + p.motivo, 'erro') : ADM.tag('Aguardando conferência', '');
      const podeDecidir = conferindo && pendentesDocs.some(x => x.chave === doc.chave);
      const decisoes = podeDecidir
        ? '<button class="btn verde mini" data-act="lid-doc-ok" data-id="' + esc(r.id) + '" data-k="' + esc(doc.chave) + '">Confirmar</button>' +
          '<button class="btn verm-cont mini" data-act="lid-doc-erro" data-id="' + esc(r.id) + '" data-k="' + esc(doc.chave) + '">Recusar</button>'
        : '';
      return '<div class="dc-item adv-doc-item ' + (p?.st || '') + '"><span class="dc-ico">📄</span>' +
        '<div><b>' + esc(doc.nome) + '</b><small>' + esc(doc.arquivo) + '</small><div class="dc-meta">' + tag + '</div></div>' +
        '<button class="mini" data-act="lid-abrir-documento" data-id="' + esc(r.id) + '" data-k="' + esc(doc.chave) + '">Abrir</button>' +
        decisoes + '</div>';
    };
    const docDoCampo = f => enviados.find(doc => doc.chave === f.id);
    const valorCampo = f => {
      if (docDoCampo(f)) return valorDoc(docDoCampo(f));
      const campo = r.corretor_origem_id && (['rg', 'rg_orgao'].includes(f.id) || f.tipo === 'upload') ? { ...f, req: false } : f;
      return ADM.valorFicha(campo, d);
    };
    const ix = slug => D.etapas.findIndex(e => e.slug === slug);
    const extra = {
      [ix('dados')]:
        '<div class="fc-sec"><div class="aviso">Consulta do CRECI: ' +
        (consulta ? esc(consulta.resultado || consulta.fisico) + ' · ' + esc(consulta.por || r.por || 'ADM') + ' · ' + esc(consulta.em)
          : 'ainda não consultado.') +
        (consulta?.anexo ? ' · ' + detalhe(r.id, 'comprovante-creci', '👁 Abrir comprovante', 'fc-abrir') : '') + '</div></div>',
      [ix('bancarios')]: r.corretor_origem_id ? '' :
        '<div class="fc-sec"><button class="btn contorno" data-act="lid-bancarios" data-id="' +
        esc(r.id) +
        '">Abrir como ADM financeira (simulação · o acesso fica registrado)</button></div>',
      [ix('emocionais')]: r.ciclos?.length
        ? '<div class="fc-sec"><div class="fc-sec-t">CICLOS ANTERIORES (NOTAS NUNCA SÃO APAGADAS)</div><ul class="hist">' +
          r.ciclos
            .map(
              (c, i) =>
                '<li><b>Ciclo ' +
                (i + 1) +
                ' · ' +
                esc(c.em) +
                '</b> · média técnicas ' +
                window.LideresCampos.media(c.dados, 'notas_tecnicas', D.COMP_TECNICAS).toFixed(1).replace('.', ',') +
                ' · emocionais ' +
                window.LideresCampos.media(c.dados, 'notas_emocionais', D.COMP_EMOCIONAIS).toFixed(1).replace('.', ',') +
                '</li>'
            )
            .join('') +
          '</ul></div>'
        : '',
      8: (() => {
        const eq = API.equipe(r);
        return (
          '<div class="fc-sec"><div class="fc-sec-t">EQUIPE ATUAL · ' +
          eq.length +
          ' DE ATÉ ' +
          API.capacidade(r) +
          ' (MÓDULO CORRETORES)</div>' +
          (eq.length
            ? '<ul class="hist">' +
              eq
                .map(
                  c =>
                    '<li><b><a class="tl-link" href="#/corretores/ficha/' +
                    esc(c.id) +
                    '">' +
                    esc(c.id) +
                    '</a> · ' +
                    esc(c.nome) +
                    '</b> · ' +
                    esc(c.cidade) +
                    ' · perfil ' +
                    c.pct +
                    '%' +
                    (c.entrou ? ' · entrou em ' + esc(c.entrou) : '') +
                    '</li>'
                )
                .join('') +
              '</ul>'
            : '<div class="aviso">Ainda sem corretores na equipe. Os corretores entram pelo módulo Corretores (Enviar para + Aprovar).</div>') +
          '</div>'
        );
      })()
    };
    // Promoção: Básico e Bancários vêm do corretor (reaproveitados); as demais etapas são do processo de líder.
    const doCorretor = i => !!r.corretor_origem_id && D.REAPROVEITADAS.includes(D.etapas[i].slug);
    const okEtapa = i => doCorretor(i) || V.completa(i, d);
    const etapas = D.etapas.map((e, i) => ({
      titulo: e.titulo,
      tag: doCorretor(i) ? ADM.tag('Do corretor ' + r.corretor_origem_id + ' ✓') : okEtapa(i) ? ADM.tag('Completa ✓') : ADM.tag('Pendente', 'erro'),
      restrito: i === ix('bancarios')
        ? r.corretor_origem_id
          ? 'Dados bancários protegidos no cadastro de origem (Corretores).'
          : 'Dados bancários restritos à ADM financeira (RN-13). Cada abertura fica registrada no histórico.'
        : '',
      secoes: C.secoesVisiveis(e.secoes, d).map(s => ({
        t: s.titulo,
        campos: s.campos.filter(f => C.visivel(f, d) && f.resumo !== false)
          .map(f => ({ l: f.l, v: valorCampo(f), largo: (f.span || 1) > 1 }))
      })),
      extra: extra[i] || ''
    }));
    if (conferindo)
      etapas[ix('dados')].extra = (etapas[ix('dados')].extra || '') + '<div class="fc-sec"><div class="aviso">' +
        'Confira um documento por linha e use <b>Confirmar</b> ou <b>Recusar</b>. Já revisados: <b>' +
        revisados + ' de ' + pendentesDocs.length + '</b>.</div></div>';
    return ADM.ficha({
      aceites: { campos: D.aceites, d },
      nome: d.nome_completo,
      linha:
        r.id +
        ' · ' +
        creci(r) + (d.creci_fisico_uf ? '/' + d.creci_fisico_uf : '') +
        ' · ' +
        d.cidade_atuacao +
        '/' +
        d.uf_atuacao +
        (r.nivel ? ' · Nível ' + r.nivel : '') +
        (r.corretor_origem_id ? ' · promovido do corretor ' + r.corretor_origem_id + ' (CORRETOR + LÍDER)' : ''),
      selo: selo(r) + (['verificado', 'ativo'].includes(r.status) ? ' ' + UI.selo('✓ LÍDER VERIFICADO', 'verde') : ''),
      acoes: acoesLid(r, true),
      consulta: { api: API, id: r.id, documentos: enviados.length > 0 && (cadastro => API.docsEnviados(cadastro).map(doc => ({
        nome: doc.nome, arquivo: doc.arquivo, preparar: () => prepararDocumento(doc)
      }))) },
      conferir: r.status === 'analise' && API.docsAConferir(r).length
        ? { txt: '📑 ' + API.docsAConferir(r).length + ' documento(s) aguardando conferência.', act: 'lid-conferir', id: r.id } : null,
      prog: {
        pct: Math.round((D.etapas.filter((_, i) => okEtapa(i)).length / D.etapas.length) * 100),
        passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: okEtapa(i) ? 'ok' : 'falta' }))
      },
      etapas,
      historico: r.hist.slice().reverse()
    });
  }

  // ---------- lembrete para a ADM (regra do kit) ----------
  const lembrete = () => {
    A.verificarPrazos();
    const l = API.lista(),
      comCadastro = new Set(l.map(r => String(r.d.email).toLowerCase()));
    const parados = Object.entries(API.st.ler('rascunhos', {}))
      .filter(([email, R]) => !comCadastro.has(email) && R.ultimoAvanco && Date.now() - R.ultimoAvanco >= API.DIA && Date.now() - R.ultimoAvanco <= 3 * API.DIA)
      .map(([email, R]) => 'Cadastro parado: ' + email + ' · etapa ' + ((R.etapa || 0) + 1) + ' de ' + D.etapas.length + ' (lembrete enviado ao líder)');
    API.lembrarAdm('ADM interna', [
      ...l.filter(r => r.status === 'analise').map(r => r.id + ' · ' + r.d.nome_completo + ': ' +
        (!API.docsOk(r) ? 'conferir os documentos' : API.motivoAprovacao(r) ? 'consultar o CRECI' : 'aprovar o cadastro')),
      ...l.filter(r => ['verificado', 'ativo'].includes(r.status) && !r.nivel).map(r => r.id + ' · ' + r.d.nome_completo + ': definir o nível'),
      ...l
        .filter(r => r.status === 'ajuste' && dias(r.ajusteEm) >= 7)
        .map(r => r.id + ' · ' + r.d.nome_completo + ': ajuste sem correção há ' + dias(r.ajusteEm) + ' dias'),
      ...parados
    ]);
  };

  ADM.registrar({
    ...MOD,
    icone: 'lider',
    lembrete,
    existe: id => !!get(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Líderes de Vendas',
    grid: r => [API.grupoCadastro(r), API.estacaoAdm(r) || r.status],
    situacao: r => [D.STATUS_ADM[r.status][0], D.ST[r.status].cor],
    // Convites não somam mais em Pendentes (cadastro aberto desde 11/12/2026).
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return ['lid-grid', MOD.nome, shell([{ txt: 'Todos os líderes' }], grade(''), '')];
      if (rota === 'convites') return ['lid-convites', 'ADM · Líderes · Convites', shell([{ txt: 'Convites' }], gradeConvites(), MOD.codigo)];
      const tipo = rota === 'lideres' ? 'pendentes' : rota;
      if (Object.hasOwn(ADM.gruposCadastro, tipo)) {
        const { nome } = ADM.gruposCadastro[tipo];
        return ['lid-grid', 'ADM · Líderes · ' + nome, shell([{ txt: nome }], grade(tipo), MOD.codigo)];
      }
      if (D.ESTACOES_ADM.some(a => a.v === rota))
        return ['lid-grid', 'ADM · Líderes · Pendentes', shell([{ txt: 'Pendentes' }], grade('pendentes'), MOD.codigo)];
      if (rota.startsWith('ficha/')) {
        const r = get(rota.split('/')[1]);
        if (r) {
          const tela = 'lid-ficha-' + r.id;
          return [tela, 'Ficha ' + r.id, shell([{ txt: 'Ficha do líder' }], ficha(r), base + API.grupoCadastro(r))];
        }
      }
      if (rota === 'mensagens')
        return ['lid-mensagens', 'Mensagens', ADM.telaMensagens(MOD, msgs(), categorias, () => API.marcarLidas(m => m.para === 'ADM interna'))];
      if (rota === 'mensagens-padrao')
        return [
          'lid-mensagens-padrao',
          'Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({
              itens: D.MENSAGENS,
              sel: E().msgPadrao,
              previa: m => ADM.previaMensagem(m.titulo, m.texto, m.id)
            })
          )
        ];
      return null;
    }
  });

  // ---------- ações ----------
  const executar = (ret, aviso = 'Registro atualizado.') => {
    if (!ret.ok) {
      LS.toast(ret.erro);
      return false;
    }
    LS.render();
    LS.toast(aviso);
    return true;
  };
  const bind = (act, fn) =>
    LS.acao('lid-' + act, el => {
      const r = get(el.dataset.id);
      if (r) fn(r, el);
    });
  // Formulário em pop-up com os campos do kit. defs: campos do kit; intro: HTML acima dos campos.
  const form = ({ titulo, intro = '', extra = '', defs, d = {}, botao, fn }) => {
    let erros = {};
    const parte = { titulo: 'PARTE 1 · ' + titulo.toUpperCase(), sub: 'Preencha para registrar.', campos: defs };
    const camposHtml = () => C.secao(parte, d, erros);
    const painel = () => document.querySelector('#modal:not([hidden]) #lid-form-campos');
    C.definir(defs);
    C.ligar(
      () => (painel() ? d : null),
      (id, redesenhar) => {
        if (id) delete erros[id];
        if (redesenhar && painel()) painel().innerHTML = camposHtml();
      }
    );
    return LS.modal({
      titulo,
      classe: 'modal-formulario',
      corpo: intro + '<div id="lid-form-campos">' + camposHtml() + '</div>' + extra,
      botoes: [
        {
          txt: botao,
          cls: 'azul',
          fn: caixa => {
            erros = C.validar(defs, d);
            if (Object.keys(erros).length) {
              painel().innerHTML = camposHtml();
              return false;
            }
            return fn(d, caixa);
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  };
  bind('abrir', r => LS.ir(base + 'ficha/' + r.id));
  const fichaStatus = r => {
    const [txt, explicacao] = D.STATUS_ADM[r.status];
    const transicao = ' → ' + D.ST[r.status].txt;
    const [em, evento] = r.hist.slice().reverse().find(([, h]) => h.includes(transicao)) || r.hist[0] || [];
    const motivoHistorico = evento?.match(/ · Motivo: ([\s\S]*)/)?.[1];
    const motivo = r.status === 'bloqueado' && !r.por ? motivoHistorico : r.motivo || motivoHistorico;
    const espera = r.status === 'ajuste' && dias(r.ajusteEm) >= 7 ? 'Sem correção há ' + dias(r.ajusteEm) + ' dias.'
      : r.status === 'analise' && horas(r.concluidoEm) >= 24 ? 'Em análise há ' + horas(r.concluidoEm) + ' h.' : '';
    const autor = evento?.split(/ · |: /)[0];
    const metadados = '<p><b>Por</b> ' + esc(r.por || autor || 'Sem registro') +
      '<br><b>Em</b> ' + esc(r.em || em || 'Sem registro') + '</p>';
    LS.modal({
      titulo: txt + ' · ' + r.id,
      corpo: '<p class="mp">' + esc(explicacao) + '</p>' + (espera ? '<p>' + esc(espera) + '</p>' : '') +
        (motivo ? '<p><b>Motivo</b><br>' + esc(motivo).replace(/\r?\n/g, '<br>') + '</p>' : '') + metadados
    });
  };
  bind('status', fichaStatus);
  bind('especialidades', r => LS.modal({
    titulo: 'Conhece muito · ' + r.id,
    corpo: especialidades(r).map(([tipo, itens]) => '<p><b>' + tipo + '</b></p><ul class="hist">' +
      (itens.length ? itens.map(x => '<li>' + esc(x) + '</li>').join('') : '<li>Nenhuma informada.</li>') + '</ul>').join('')
  }));
  const bindConvite = (act, fn) => LS.acao('lid-' + act, el => {
    const convite = API.convites().find(c => c.id === el.dataset.id);
    if (convite) fn(convite);
  });
  bindConvite('status-convite', c => {
    const [txt, , explicacao] = SIT_CONVITE[API.situacaoConvite(c)];
    LS.modal({
      titulo: txt + ' · ' + c.id,
      corpo: '<p class="mp">' + esc(explicacao) + '</p><p><b>Criação do convite</b><br>Por ADM Love Sale<br>Em ' + esc(c.em) + '</p>' +
        (c.motivo ? '<p><b>Motivo do cancelamento</b><br>' + esc(c.motivo).replace(/\n/g, '<br>') + '</p>' : '') +
        (c.canceladoEm ? '<p><b>Cancelado por</b> ' + esc(c.canceladoPor || 'ADM Love Sale') + '<br><b>Em</b> ' + esc(c.canceladoEm) + '</p>' : '')
    });
  });
  bindConvite('zap-convite', c => {
    const [txt, cor] = SIT_CONVITE[API.situacaoConvite(c)];
    ADM.zap({
      api: { registrarConsultaFicha: A.registrarContatoConvite },
      nome: c.nome, cod: c.id, papel: 'Convite de líder', selo: UI.selo(txt, cor), tel: c.whatsapp, email: c.email,
      mensagem: aberto(c) ? 'Olá, ' + LS.primeiroNome(c.nome) +
        '! Aqui é da equipe Love Sale. Use este link para criar sua conta de líder em até 7 dias: ' + new URL(c.link, location.href).href : ''
    });
  });
  // Promoção de Corretor ATIVO a Líder. O cadastro de Líder também é aberto pelo site; o convite pessoal
  // (ação lid-convidar, sem botão na tela desde 11/12/2026) continua disponível para uso futuro.
  LS.acao('lid-promover-corretor', () => {
    const CR = window.ApiCorretores;
    const elegiveis = CR ? CR.ativos().filter(c => !CR.promocao(c)) : [];
    if (!elegiveis.length) {
      LS.toast('Nenhum corretor ATIVO disponível para promoção.');
      return;
    }
    const opcoes = elegiveis.map(c => '<option value="' + esc(c.id) + '">' + esc(c.id + ' · ' + CR.nome(c) + ' · ' + CR.cidade(c.d)) + '</option>').join('');
    LS.modal({
      titulo: 'Promover corretor a Líder',
      corpo: '<p class="mp">Escolha um corretor <b>ATIVO</b>. Os dados básicos, CRECI, endereço e bancários ' +
        'são reaproveitados automaticamente; ele completa apenas as etapas exclusivas de Líder.</p>' +
        '<label class="campo"><span class="rot">Corretor ativo <span class="ast">*</span></span>' +
        '<select id="lid_promo_crt" class="inp ok">' + opcoes + '</select></label>',
      botoes: [
        {
          txt: 'Promover a Líder',
          cls: 'azul',
          fn: () => {
            const crtId = document.getElementById('lid_promo_crt').value;
            const ret = A.promoverCorretor(crtId);
            if (!ret.ok) { LS.toast(ret.erro); return false; }
            LS.toast('Corretor promovido para Em promoção.');
            LS.ir(base + 'pendentes');
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('lid-convidar', () =>
    form({
      titulo: 'Convidar líder',
      intro:
        '<p class="mp">O convite gera um link pessoal de uso único, válido por 7 dias para este e-mail. A pessoa cria a conta ' +
        'e preenche as 10 etapas de líder.</p>',
      defs: [
        { id: 'lid_cv_nome', l: 'Nome completo', tipo: 'texto', span: 2 },
        { id: 'lid_cv_zap', l: 'WhatsApp com DDD', tipo: 'texto', mask: 'tel', req: false },
        { id: 'lid_cv_email', l: 'E-mail', tipo: 'email', span: 3 }
      ],
      botao: 'Gerar convite',
      fn: v => {
        const ret = A.convidar({ nome: v.lid_cv_nome, whatsapp: v.lid_cv_zap, email: v.lid_cv_email });
        if (!ret.ok) {
          LS.toast(ret.erro);
          return false;
        }
        if (E().filtros) delete E().filtros.convite;
        E().pag = 1;
        LS.ir(base + 'convites');
        setTimeout(
          () =>
            LS.modal({
              titulo: 'Convite ' + ret.convite.id,
              corpo:
                '<p class="mp">Convite para <b>' +
                esc(ret.convite.nome) +
                '</b> registrado. Envie o link pelo WhatsApp ou e-mail:</p><p><small class="quebra-tudo">' +
                esc(ret.convite.link) +
                '</small></p><p>' +
                copiarLink(ret.convite) +
                '</p><p class="aviso">Link pessoal: vale uma vez, só para este e-mail, por 7 dias. ' +
                'O envio do convite fica fora do escopo de Cadastros e é simulado aqui no protótipo.</p>',
              botoes: [{ txt: 'Ir', cls: 'azul', fn: () => window.open(ret.convite.link, '_blank', 'noopener') },
                { txt: 'Fechar', cls: 'contorno' }]
            }),
          30
        );
      }
    })
  );
  bind('hist', r =>
    LS.modal({
      titulo: 'Histórico · ' + r.id,
      corpo:
        '<p class="mp">Toda mudança de status com quem, quando e o motivo (RN-30).</p><ul class="hist">' +
        r.hist
          .slice()
          .reverse()
          .map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>')
          .join('') +
        '</ul>'
    })
  );
  bind('zap', r => ADM.zap({
    api: API, nome: r.d.nome_completo, cod: r.id, papel: 'Líder de Vendas', selo: UI.selo(D.STATUS_ADM[r.status][0], D.ST[r.status].cor),
    tel: r.d.whatsapp, email: r.d.email
  }));
  const mover = (ret, aviso, grupo, aba = '') => {
    if (!ret.ok) return executar(ret);
    E().aba[grupo] = aba;
    E().busca = '';
    E().filtros = {};
    E().pag = 1;
    LS.ir(base + grupo);
    LS.toast(aviso);
    return true;
  };
  bind('conferir', r => {
    // Vai à parte DOCUMENTOS da ficha, com ou sem anexos (17/12/2026).
    const ir = () => ADM.irParaDocumentos();
    if (LS.rota() === base + 'ficha/' + r.id) ir();
    else LS.ir(base + 'ficha/' + r.id, ir);
  });
  bind('doc-ok', async (r, el) => {
    const doc = API.docsEnviados(r).find(d => d.chave === el.dataset.k);
    if (!doc || !API.docsAConferir(r).some(d => d.chave === doc.chave)) return;
    const prep = await prepararDocumento(doc);
    if (!el.isConnected) return;
    if (!prep.disponivel && !prep.exemplo) {
      LS.toast('Conteúdo indisponível: abra a conferência novamente ou peça o reenvio.');
      return;
    }
    conferenciaAtual(r).est[doc.chave] = { st: 'ok', disponivel: prep.disponivel, arquivo: doc.arquivo, ref: doc.ref };
    concluirConferencia(r);
  });
  bind('doc-erro', (r, el) => {
    const doc = API.docsEnviados(r).find(d => d.chave === el.dataset.k);
    if (!doc || !API.docsAConferir(r).some(d => d.chave === doc.chave)) return;
    form({
      titulo: 'Recusar documento',
      intro: '<p class="mp">O líder reenvia apenas este arquivo. Os demais pareceres são mantidos.</p>',
      defs: [{ id: 'lid_doc_motivo', l: 'Motivo do reenvio', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Recusar documento',
      fn: v => {
        conferenciaAtual(r).est[doc.chave] = { st: 'erro', motivo: String(v.lid_doc_motivo || '').trim(), arquivo: doc.arquivo, ref: doc.ref };
        concluirConferencia(r);
      }
    });
  });
  bind('aprovar', r => LS.confirmar({
    titulo: 'Aprovar líder',
    texto: 'Aprovar <b>' + esc(r.d.nome_completo) + '</b> como Líder de Vendas? Documentos conferidos e CRECI ATIVO.',
    sim: 'Aprovar', cls: 'verde',
    fn: () => mover(A.aprovar(r.id), 'Líder verificado.', 'cadastrados')
  }));
  // Consulta do CRECI (peça ADM.consultar): situação + registro de quem consultou e quando, sem comprovante.
  bind('creci', r => ADM.consultarCreci({
    nome: r.d.nome_completo, opcoes: API.RESULTADOS_CRECI,
    registro: r.d.creci_fisico + '-F' + (r.d.creci_fisico_uf ? '/' + r.d.creci_fisico_uf : '') +
      (r.d.creci_juridico ? ' · ' + r.d.creci_juridico + '-J' + (r.d.creci_juridico_uf ? '/' + r.d.creci_juridico_uf : '') + (r.d.imobiliaria_nome ? ' (' + r.d.imobiliaria_nome + ')' : '') : ''),
    aoRegistrar: resultado => executar(A.consultarCreci(r.id, resultado),
      resultado === 'ATIVO' ? 'Consulta registrada. A ação Aprovar está liberada.' : 'Consulta do CRECI registrada.')
  }));
  bind('pedir-ajuste', r => form({
    titulo: 'Pedir ajuste',
    intro: '<p class="mp">O líder receberá o motivo e poderá corrigir e reenviar o cadastro.</p>',
    defs: [{ id: 'lid_motivo', l: 'Motivo do ajuste', tipo: 'area', span: 3, linhas: 3 }],
    botao: 'Pedir ajuste',
    fn: v => {
      if (executar(A.pedirAjuste(r.id, v.lid_motivo), 'Ajuste solicitado ao líder.') === false) return false;
    }
  }));
  bind('nivel', r => {
    const s = API.sugestaoNivel(r.d),
      n = x => x.toFixed(1).replace('.', ',');
    form({
      titulo: 'Definir nível do líder',
      intro:
        '<div class="aviso">Sugestão do protótipo: <b>' +
        esc(s.nivel) +
        '</b> · média das técnicas ' +
        n(s.tecnicas) +
        ' · emocionais ' +
        n(s.emocionais) +
        ' · tempo de mercado ' +
        esc(s.tempo) +
        '.<br><small>Regra provisória: a regra oficial dos níveis é do Armando.</small></div>',
      defs: [{ id: 'lid_nivel', l: 'Nível', tipo: 'chips', opcoes: D.NIVEIS, span: 3 }],
      d: { lid_nivel: r.nivel || s.nivel },
      botao: 'Definir nível',
      fn: v => executar(A.nivel(r.id, v.lid_nivel), 'Nível do líder definido.')
    });
  });
  bind('bloquear', r =>
    form({
      titulo: 'Bloquear líder',
      intro: '<p class="mp">O cadastro vai para Recusados com o histórico preservado. A ADM pode desbloqueá-lo pela ficha.</p>',
      defs: [{ id: 'lid_motivo_bloqueio', l: 'Motivo do bloqueio', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Bloquear',
      fn: v => mover(A.bloquear(r.id, v.lid_motivo_bloqueio), 'Líder bloqueado.', 'recusados')
    })
  );
  bind('desbloquear', r =>
    form({
      titulo: 'Desbloquear líder',
      intro: '<p class="mp">O líder volta ao status anterior. Se não houver um status anterior registrado, volta para análise.</p>',
      defs: [{ id: 'lid_motivo_desbloqueio', l: 'Motivo do desbloqueio', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Desbloquear',
      fn: v => {
        const ret = A.desbloquear(r.id, v.lid_motivo_desbloqueio);
        if (!ret.ok) return executar(ret);
        const grupo = API.grupoCadastro(ret.r);
        return mover(ret, 'Líder desbloqueado.', grupo, grupo === 'pendentes' ? API.estacaoAdm(ret.r) : '');
      }
    })
  );
  const prepararDocumento = doc => ADM.prepararAnexo('cr_' + doc.chave, doc.ref);
  bind('abrir-documento', async (r, el) => {
    const doc = API.docsEnviados(r).find(d => d.chave === el.dataset.k);
    if (!doc) return;
    const { chave, exemplo, previa } = await prepararDocumento(doc);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    C.verArquivo(doc.nome, doc.arquivo, chave, exemplo, previa);
  });
  bind('comprovante-creci', async (r, el) => {
    if (!r.creci?.anexo) return;
    const { anexo, anexoRef } = r.creci;
    await C.carregarArquivo(anexoRef, anexoRef);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    C.verArquivo('Comprovante da consulta CRECI', anexo, 'lid_creci', false, anexoRef);
  });
  bind('bancarios', r => {
    if (!A.registrarAcessoBancario(r.id).ok) return;
    LS.modal({
      titulo: 'Dados bancários · ADM financeira (simulação)',
      corpo:
        V.campos(D.etapas.findIndex(e => e.slug === 'bancarios'))
          .map(f => '<p><b>' + esc(f.l) + ':</b> ' + esc(r.d[f.id] || '—') + '</p>')
          .join('') + '<p class="aviso">Dados fictícios. No sistema real este acesso exige o perfil ADM financeira no servidor.</p>'
    });
    LS.render();
  });
  LS.acao('lid-cancelar-convite', el =>
    form({
      titulo: 'Cancelar convite',
      intro: '<p class="mp">O link e a conta do convite ' + esc(el.dataset.id) + ' deixam de funcionar na hora. O registro fica em Recusados.</p>',
      defs: [{ id: 'lid_motivo_convite', l: 'Motivo do cancelamento', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Cancelar convite',
      fn: v => executar(A.cancelarConvite(el.dataset.id, v.lid_motivo_convite), 'Convite cancelado.')
    })
  );
  LS.acao('lid-pagina', el => {
    E().pag = Math.max(1, +el.dataset.v);
    LS.render();
  });
  document.addEventListener('change', ev => {
    const k = ev.target.dataset?.lidFiltro;
    if (!k) return;
    const e = E();
    e.filtros = { ...(e.filtros || {}), [k]: ev.target.value };
    e.pag = 1;
    LS.render();
  });
})();
