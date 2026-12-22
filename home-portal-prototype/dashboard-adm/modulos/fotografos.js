/* Love Sale · VISÃO DE ADMINISTRADOR · telas da ADM de Fotógrafos (documento "Grid do fotógrafo – área de trabalho da ADM interna").
   Só desenho e navegação. As regras ficam em lib/api/fotografos.js (ApiFotografos.acoes).
   A ADM decide: Aprovar, Enviar para o líder da região, Falta info ou Recusar. A recusa do líder só vale depois da confirmação da ADM.
   Rotas: #/fotografos · #/fotografos/pendentes · #/fotografos/cadastrados · #/fotografos/ficha/FOT-0000 · #/fotografos/mensagens · #/fotografos/mensagens-padrao */
(() => {
  'use strict';
  const D = window.FotografosDados,
    V = window.ValidacaoFotografos,
    API = window.ApiFotografos,
    A = API.acoes,
    PF = window.FotografosPortfolio;
  const UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc,
    ST = D.ST,
    gb = ADM.gb,
    cel = ADM.cel;
  const MOD = LS.modulos.obter('fotografos');
  const E = () => ADM.estado(MOD.codigo);
  const selo = s => UI.selo(s, D.COR[s] || 'cinza');
  const msgsAdm = () => API.mensagens().filter(m => m.para === 'ADM');
  const shell = (resto, miolo, voltar) =>
    ADM.shell({ trilha: ADM.trilha(MOD, ...resto), voltar: voltar || { act: 'ir', v: MOD.codigo }, msgs: msgsAdm().filter(m => !m.lida).length, miolo });
  const filtrar = l => {
    const b = E().busca.toLowerCase().trim(),
      n = LS.dig(b);
    if (!b) return l;
    return l.filter(r => r.id.toLowerCase().includes(b) || (r.d.nome_completo || '').toLowerCase().includes(b) || (n && r.id.endsWith(n)));
  };
  const reg = id => API.obter(id);

  const botaoLink = (r, act, txt, classe = 'cod-bt') =>
    '<button type="button" class="' + classe + '" data-act="fot-' + act + '" data-id="' + esc(r.id) + '">' + esc(txt) + '</button>';
  const simular = r => (window.LS_PROTOTIPO ? botaoLink(r, 'lider-sim', 'Simular resposta', 'link') : '');
  const statusAdm = r => D.STATUS_ADM[r.status] || D.STATUS_ADM[r.recusaLider ? 'recusaLider' : API.estacao(r)];
  const seloCadastro = r => {
    const status = statusAdm(r);
    return '<button type="button" class="adv-status" data-act="fot-status" data-id="' + esc(r.id) + '">' + UI.selo(status.txt, status.cor) + '</button>';
  };

  // ---------- ações fixas da linha (ordem cronológica) ----------
  // Padrão aprovado com o grid de Advogados: sem pulso, sem cinza; ações feitas em azul médio,
  // indisponíveis com aparência normal e alerta no clique (itens 17 e 33).
  const docsOk = r => A.documentosOk(r);
  const docsLista = r => A.docsEnviados(r);
  // Documentos pedidos no cadastro e ainda não enviados: aparecem na seção como "Não enviado" (17/12/2026).
  const faltando = r => {
    const enviados = new Set(docsLista(r).map(f => f.id));
    const pedidos = D.DOCS.filter(x => C.visivel(x.campo, r.d) && !enviados.has(x.id));
    if (!(r.d.portfolio || []).length) pedidos.push({ id: 'portfolio', campo: { l: 'Portfólio de fotografias' } });
    return pedidos
      .map(x => '<div class="dc-item"><span class="dc-ico">📄</span><div><b>' + esc(x.campo.l) +
        '</b><div class="dc-meta"><span class="fc-vazio">Não enviado</span></div></div></div>')
      .join('');
  };
  const listaTexto = itens => (itens.length <= 1 ? itens[0] || '' : itens.slice(0, -1).join(', ') + ' e ' + itens[itens.length - 1]);
  const faltaAprovar = r => {
    const faltas = [];
    if (!docsOk(r)) faltas.push('conferir todos os documentos e o portfólio');
    if (!r.contrato) faltas.push('o aceite do contrato');
    return faltas;
  };
  const motivoConferir = r => (docsLista(r).length ? '' : 'O fotógrafo ainda não enviou documentos para conferência.');
  const feito = {
    conferir: r => docsOk(r) || [ST.ATIVO, ST.REC, ST.INATIVO].includes(r.status),
    enviar: r => !!r.lider || (r.hist || []).some(h => /enviado para/i.test(h[1] || '')),
    retomar: r => (r.hist || []).some(h => /retomado do líder/i.test(h[1] || '')),
    aprovar: r => !!r.aprovado || [ST.ATIVO, ST.INATIVO].includes(r.status),
    falta: r => !!r.falta || !!r.correcao,
    recusar: r => r.status === ST.REC,
    inativar: r => r.status === ST.INATIVO,
    voltar: r => (r.hist || []).some(h => /reaberto para nova análise|reativado/i.test(h[1] || ''))
  };
  const motivoEnviar = r => {
    if (!API.lideres().length) return 'Nenhum líder verificado ou ativo no momento.';
    if (!API.daAdm(r)) return 'Só cadastros em análise pela ADM podem ser encaminhados ao líder.';
    if (!docsOk(r)) return 'Confira todos os documentos e o portfólio antes de enviar ao líder.';
    return '';
  };
  const motivoAprovar = r => {
    if (!API.daAdm(r)) {
      if (r.status === ST.LIDER) return 'O cadastro está com o líder da região. Aguarde a resposta, simule ou use Retomar.';
      if (r.status === ST.PEND) return 'Aguarde o fotógrafo corrigir e reenviar o cadastro.';
      if (r.status === ST.ATIVO) return 'Este fotógrafo já está ativo na rede.';
      return 'Cadastro recusado ou inativo não está disponível para aprovação.';
    }
    const faltas = faltaAprovar(r);
    return faltas.length ? 'Antes de aprovar, é necessário ' + listaTexto(faltas) + '.' : '';
  };
  const motivoAjuste = r => {
    if (API.daAdm(r)) return '';
    if (r.status === ST.LIDER) return 'O cadastro está com o líder da região. Use Simular resposta para o líder pedir ajuste.';
    if (r.status === ST.PEND) return 'Já existe uma correção pendente aguardando o fotógrafo.';
    return 'O pedido de ajuste só se aplica a cadastros em análise pela ADM.';
  };
  const motivoRecusar = r => {
    if (API.daAdm(r) || r.status === ST.PEND) return '';
    if (r.status === ST.LIDER) return 'O cadastro está com o líder. Se o líder sugerir recusa, ela volta para a ADM confirmar.';
    if (r.status === ST.ATIVO) return 'Fotógrafo ativo deve ser inativado, não recusado.';
    if (r.status === ST.REC) return 'Este cadastro já está recusado.';
    return 'Fotógrafo inativo não está disponível para recusa.';
  };
  const motivoInativar = r => {
    if (r.status === ST.ATIVO) return '';
    if (r.status === ST.INATIVO) return 'Este fotógrafo já está inativo.';
    if (r.status === ST.REC) return 'Cadastro recusado não está ativo na rede.';
    return 'Este fotógrafo ainda não está ativo na rede; não é possível inativar.';
  };
  const voltarOpcao = r => (r.status === ST.INATIVO ? { ico: '♻️', txt: 'Reativar', act: 'reativar' } : { ico: '♻️', txt: 'Reabrir', act: 'reabrir' });
  const motivoVoltar = r => {
    if ([ST.REC, ST.INATIVO].includes(r.status)) return '';
    if (r.status === ST.ATIVO) return 'Fotógrafo ativo não precisa ser reaberto nem reativado.';
    return 'Só cadastros recusados ou fotógrafos inativos podem ser reabertos ou reativados.';
  };
  const acoes = (r, naFicha = false) => {
    const botao = (ico, txt, act, motivo = '', jaFeito = false, extra = {}) =>
      gb({ ico, txt, act: 'fot-' + act, id: r.id, motivo, aviso: true, feito: jaFeito, ...extra });
    const voltar = voltarOpcao(r);
    const abrir = naFicha ? '' : botao('📂', 'Abrir', 'abrir', '', false, { prim: true });
    const zap = botao('', 'Zap', 'zap');
    return (
      '<div class="fot-acoes">' +
      abrir +
      zap +
      // Conferir docs só na ficha (16/12/2026): sem bloqueio, leva à seção de documentos.
      (naFicha ? botao('📑', 'Conferir docs', 'conferir', '', feito.conferir(r)) : '') +
      botao('📤', 'Para líder', 'enviar', motivoEnviar(r), feito.enviar(r)) +
      botao('↩️', 'Retomar', 'retomar', r.status === ST.LIDER ? '' : 'O cadastro não está com o líder da região.', feito.retomar(r)) +
      botao('✅', 'Aprovar', 'aprovar', motivoAprovar(r), feito.aprovar(r)) +
      botao('⚠️', 'Pedir ajuste', 'falta', motivoAjuste(r), feito.falta(r)) +
      botao('⛔', 'Recusar', 'recusar', motivoRecusar(r), feito.recusar(r)) +
      botao('🚫', 'Inativar', 'inativar', motivoInativar(r), feito.inativar(r)) +
      botao(voltar.ico, voltar.txt, voltar.act, motivoVoltar(r), feito.voltar(r)) +
      '</div>'
    );
  };

  const cidades = d => d.cidades_atuacao || [];
  const alcance = d => {
    const km = d.distancia_maxima_km;
    return [d.estado_atuacao, km && (km.startsWith('mais') ? km : 'até ' + km)].filter(Boolean).join(' · ');
  };
  const celulaCidades = r => {
    const lista = cidades(r.d);
    const mais = lista.length > 1 ? ' ' + botaoLink(r, 'cidades', '+' + (lista.length - 1)) : '';
    return cel(esc(lista[0] || 'Não informada') + mais, esc(alcance(r.d)));
  };
  const celulaServicos = d => {
    const nomes = { Fotografia: 'Foto', Vídeo: 'Vídeo', Drone: 'Drone' };
    const tags = (d.servicos || []).map(s => '<span class="sv-tag">' + esc(nomes[s] || s) + '</span>').join('');
    const prazo = d.prazo_entrega_dias ? '<small>Prazo: ' + esc(d.prazo_entrega_dias) + '</small>' : '';
    return '<td>' + tags + (API.droneSemSisant(d) ? '<span class="sv-alerta">⚠ sem SISANT</span>' : prazo) + '</td>';
  };
  const linkPortfolio = r => (r.d.portfolio?.length ? botaoLink(r, 'galeria', 'Portfólio (' + r.d.portfolio.length + ')') : '');
  const celulaDocumentos = r => {
    if (API.estacao(r) === 'g3') return cel(esc(r.lider || 'Líder da região'), simular(r));
    if (r.status !== ST.PEND && A.documentosOk(r)) return '<td>' + botaoLink(r, 'docs-info', 'conferidos') + '</td>';
    const docs = A.docsEnviados(r);
    const ok = docs.filter(d => r.docs?.[d.id]?.st === 'ok').length;
    const comErro = docs.some(d => r.docs?.[d.id]?.st === 'erro');
    const contagem = ok === 0 ? 'Não conferido' : ok + '/' + docs.length + ' conferidos';
    return cel(comErro ? '<span class="g-alerta">Com erro</span>' : contagem, linkPortfolio(r));
  };

  // ---------- grade única (todos os cadastros no mesmo grid) ----------
  const FILTROS = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  // Atalhos por estação continuam abrindo a grade única, já filtrada pelo grupo certo.
  const GRUPO_DA_ESTACAO = { g1: 'pendentes', g2: 'pendentes', g3: 'pendentes' };
  function filtroDaRota(rota) {
    const chave = rota || 'fotografos';
    const salvo = GRUPO_DA_ESTACAO[E().aba[chave]] || E().aba[chave];
    const inicial = ['preenchendo', 'pendentes', 'cadastrados', 'recusados'].includes(rota) ? rota : 'todos';
    return FILTROS.find(f => f.v === (salvo || inicial)) || FILTROS[0];
  }
  function grade(rota) {
    const todos = API.lista(),
      sel = filtroDaRota(rota);
    const andamento = ADM.preenchendo('fotografos', { busca: E().busca, colunas: 7, separado: true });
    const contadas = FILTROS.map(f => ({
      ...f,
      on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + andamento.n : f.v === 'preenchendo' ? andamento.n : todos.filter(r => API.grupoCadastro(r) === f.v).length
    }));
    const ordenados = ADM.ordenarCadastros(todos.filter(r => sel.v === 'todos' || API.grupoCadastro(r) === sel.v), {
      grupo: r => API.grupoCadastro(r),
      status: Object.values(D.ST)
    });
    const linhas = filtrar(ordenados).map(r => {
      const d = r.d;
      const local = [d.cidade, d.estado].filter(Boolean).join('/');
      return (
        '<tr class="' +
        (r.status === ST.AGUARD && r.novo ? 'nova' : '') +
        '">' +
        cel('<span class="cod">' + esc(r.id) + '</span>') +
        cel('<span class="nm">' + esc(d.nome_completo) + '</span>', esc(local)) +
        celulaServicos(d) +
        celulaCidades(r) +
        celulaDocumentos(r) +
        '<td>' +
        seloCadastro(r) +
        '</td><td class="acoes">' +
        acoes(r) +
        '</td></tr>'
      );
    });
    if (['todos', 'preenchendo'].includes(sel.v)) linhas.push(...andamento.linhas);
    return shell(
      [{ txt: 'Todos os fotógrafos' }],
      '<div class="fot-cadastros">' +
        ADM.grade({
          titulo: 'Fotógrafos',
          desc: 'Pendentes, com líder, ativos, inativos e recusados no mesmo grid. Filtre por grupo ou busque pelo nome ou código.',
          busca: E().busca,
          buscaPh: 'Buscar por nome ou código',
          abas: contadas,
          gpadT: 'FOTÓGRAFOS · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
          colunas: ['Código', 'Nome', 'Serviços', 'Cidades', 'Documentos · Líder', 'Status', 'Ações'],
          linhas,
          vazio: 'Nenhum fotógrafo com esses filtros.'
        }) +
        '</div>',
      rota ? { act: 'ir', v: MOD.codigo } : { act: 'ir', v: '' }
    );
  }

  // ---------- ficha ----------
  const BANCO = ['agencia', 'numero_conta', 'favorecido_cpf_cnpj', 'chave_pix'];
  const docTag = (r, k) =>
    (r.docs || {})[k]?.st === 'ok'
      ? ADM.tag('Correto ✓')
      : (r.docs || {})[k]?.st === 'erro'
        ? ADM.tag('Com erro', 'erro')
        : '<span class="fc-tag">Aguardando conferência</span>';
  // A conferência acontece na própria ficha, um documento por linha (padrão do grid único).
  const assinaturaDocs = r =>
    docsLista(r)
      .map(f => f.id + ':' + (f.id === 'portfolio' ? (r.d.portfolio || []).join('|') : r.d.anexos?.[f.id] || r.d[f.id] || ''))
      .join('|');
  function conferenciaAtual(r) {
    const assinatura = assinaturaDocs(r);
    E().conferencia = E().conferencia || {};
    const atual = E().conferencia[r.id];
    if (!atual || atual.assinatura !== assinatura) E().conferencia[r.id] = { assinatura, est: {}, vistas: {} };
    const c = E().conferencia[r.id];
    if (!c.vistas) c.vistas = {};
    if (!c.vistas.portfolio) c.vistas.portfolio = new Set();
    return c;
  }
  const resultadoDoc = (r, f) => r.docs?.[f.id] || conferenciaAtual(r).est[f.id] || null;
  const podeConferir = r => API.daAdm(r) && API.estacao(r) === 'g1' && docsLista(r).length > 0;
  const revisadosDocs = r => docsLista(r).filter(f => resultadoDoc(r, f)).length;
  function docCard(r, f) {
    const res = resultadoDoc(r, f);
    const tag =
      res?.st === 'ok'
        ? ADM.tag('Correto ✓')
        : res?.st === 'erro'
          ? ADM.tag('Com erro: ' + res.motivo, 'erro')
          : '<span class="fc-tag">Aguardando conferência</span>';
    const nome = f.id === 'portfolio' ? (r.d.portfolio || []).length + ' fotos' : r.d[f.id];
    const abrir =
      f.id === 'portfolio'
        ? '<button type="button" class="mini" data-act="fot-galeria" data-id="' + r.id + '">Abrir</button>'
        : '<button type="button" class="mini" data-act="fot-doc" data-id="' + r.id + '" data-k="' + f.id + '">Abrir</button>';
    const decisoes = podeConferir(r)
      ? '<button type="button" class="btn verde mini" data-act="fot-doc-ok" data-id="' +
        r.id +
        '" data-k="' +
        f.id +
        '">Confirmar</button>' +
        '<button type="button" class="btn verm-cont mini" data-act="fot-doc-erro" data-id="' +
        r.id +
        '" data-k="' +
        f.id +
        '">Recusar</button>'
      : '';
    return (
      '<div class="dc-item adv-doc-item ' +
      (res?.st || '') +
      '"><span class="dc-ico">📄</span>' +
      '<div><b>' +
      esc(f.l) +
      '</b><div class="dc-meta"><small>' +
      esc(nome) +
      '</small>' +
      tag +
      '</div></div>' +
      abrir +
      decisoes +
      '</div>'
    );
  }
  function concluirConferencia(r) {
    const docs = docsLista(r);
    const est = conferenciaAtual(r).est;
    const resultado = {};
    let faltam = 0;
    for (const f of docs) {
      const v = r.docs?.[f.id] || est[f.id];
      if (!v || (v.st !== 'ok' && !(v.st === 'erro' && v.motivo))) {
        faltam += 1;
        continue;
      }
      resultado[f.id] = v;
    }
    if (faltam) {
      LS.toast('Faltam ' + faltam + (faltam === 1 ? ' documento' : ' documentos') + ' para concluir a conferência.');
      LS.render();
      return;
    }
    const ret = A.conferirDocumentos(r.id, resultado);
    delete E().conferencia[r.id];
    if (ret?.erro) {
      LS.toast(ret.erro);
      LS.render();
      return;
    }
    concluir(
      ret,
      ret ? 'Pedido de correção enviado ao fotógrafo.' : 'Documentos conferidos. Cadastro pronto para aprovar.',
      ret ? 'g1' : 'g2',
      ret ? r.id : ''
    );
  }
  const prepararDocumento = (r, f) => {
    const ref = A.refDocumento(r, f.id);
    return ADM.prepararAnexo(f.id, ref, ref === 'exemplo');
  };
  // Todas as fotos do portfólio; a galeria só pode ser aprovada se o conteúdo de cada uma estiver disponível.
  const prepararPortfolio = async r => {
    const fotos = await PF.carregar(r.d.portfolio, A.refDocumento(r, 'portfolio'));
    const disponivel = fotos.every(Boolean);
    return { chave: 'portfolio', previa: r.d.portfolio.join('|'), exemplo: false, fotos, disponivel };
  };
  function ficha(r) {
    const d = r.d,
      onde = API.grupoCadastro(r),
      revelar = E().revelar === r.id;
    const conferindo = podeConferir(r),
      revisados = revisadosDocs(r);
    const valor = f => {
      if (f.tipo === 'upload')
        return d[f.id]
          ? '<span class="fc-doc">📄 ' +
              esc(d[f.id]) +
              '</span> <button class="fc-abrir" data-act="fot-doc" data-id="' +
              r.id +
              '" data-k="' +
              f.id +
              '">👁 Abrir</button> ' +
              docTag(r, f.id)
          : '<span class="fc-vazio">Não enviado</span>';
      if (f.tipo === 'portfolio')
        return (
          UI.valor(f, d.portfolio, d) +
          ((d.portfolio || []).length
            ? ' <button class="fc-abrir" data-act="fot-galeria" data-id="' + r.id + '">👁 Ver galeria</button> ' + docTag(r, 'portfolio')
            : '')
        );
      if (BANCO.includes(f.id) && !revelar && d[f.id]) return '<span class="fc-masc">' + esc(String(d[f.id]).slice(0, 2)) + '••••</span>';
      return ADM.valorFicha(f, d);
    };
    const aviso = t => '<div class="fc-sec"><div class="aviso">' + t + '</div></div>';
    const etapas = D.etapas.map((e, i) => {
      const pedido = r.status === ST.PEND && (r.blocos || []).includes(i),
        ok = V.completa(i, d, () => false);
      let extra = '';
      if (i === 2)
        extra =
          '<div class="fc-conf"><span>🔒 Agência, conta, CPF/CNPJ do favorecido e chave Pix aparecem só para o perfil financeiro.</span><button class="btn contorno" data-act="fot-revelar" data-id="' +
          r.id +
          '">' +
          (revelar ? 'Esconder dados bancários' : '🔓 Mostrar (perfil financeiro)') +
          '</button></div>' +
          (d.cpf_cnpj && d.favorecido_cpf_cnpj && LS.dig(d.cpf_cnpj) !== LS.dig(d.favorecido_cpf_cnpj)
            ? aviso('CPF/CNPJ do favorecido diferente do cadastro: o financeiro precisa conferir e aprovar antes dos repasses.')
            : '');
      if (i === 3 && API.droneSemSisant(d)) extra = aviso('⚠ Marcou drone sem o número do SISANT: peça o ajuste para receber o registro e o certificado.');
      if (i === D.CONTRATO_I) {
        const versaoContrato = (r.contrato || {}).versao || d.contrato_versao || '1.0';
        extra = aviso(
          '✍️ Contrato aceito por clique em ' +
            esc(d.contrato_em || (r.contrato || {}).em || '—') +
            ' · ' +
            esc(/^COD\s+/i.test(String(versaoContrato)) ? versaoContrato : 'versão ' + versaoContrato) +
            '. <button class="link" data-act="fot-contrato" data-id="' +
            r.id +
            '">Ver contrato aceito</button>'
        );
      }
      if (i === D.ANEXOS_I) {
        const docs = docsLista(r);
        extra =
          '<div class="fc-sec"><div class="fc-sec-t">Documentos e portfólio</div>' +
          (conferindo
            ? '<div class="aviso">Confira um documento por linha e use <b>Confirmar</b> ou <b>Recusar</b>.' +
              ' Já revisados: <b>' +
              revisados +
              ' de ' +
              docs.length +
              '</b>. No portfólio, abra todas as fotos antes de confirmar.</div>'
            : '') +
          docs.map(f => docCard(r, f)).join('') +
          faltando(r) +
          '</div>';
      }
      return {
        titulo: e.titulo,
        tag: pedido ? ADM.tag('Correção pedida ao fotógrafo', 'erro') : ok ? ADM.tag('Completa ✓') : ADM.tag('Falta preencher', 'erro'),
        extra,
        restrito: '',
        secoes:
          i === D.ANEXOS_I
            ? []
            : e.secoes.map(s => ({
                t: s.titulo,
                campos: s.campos
                  .filter(f => C.visivel(f, d) && f.tipo !== 'info')
                  .map(f => ({ l: f.l, v: valor(f), largo: (f.span || 1) >= 2 || ['precos-fot', 'portfolio', 'checks'].includes(f.tipo) }))
              }))
      };
    });
    const conferido = A.documentosOk(r);
    const consultar = conferido ? botaoLink(r, 'docs-info', 'Documentos conferidos') : '';
    return shell(
      [{ txt: ADM.gruposCadastro[onde].nome, act: 'ir', v: MOD.codigo + '/' + onde }, { txt: 'Ficha do fotógrafo' }],
      ADM.ficha({
        aceites: { campos: D.aceites, d },
        nome: d.nome_completo,
        linha: r.id + ' · ' + API.servTxt(d) + ' · ' + cidades(d).join(', ') + '/' + (d.estado_atuacao || '') + ' · enviado em ' + r.criado,
        selo: seloCadastro(r),
        acoes: acoes(r, true) + consultar + (r.status === ST.LIDER ? simular(r) : ''),
        consulta: {
          api: API,
          id: r.id,
          documentos: cadastro =>
            ADM.documentosFicha(
              cadastro,
              D.DOCS.map(doc => doc.campo),
              prepararDocumento
            )
        },
        prog: {
          pct: r.pct || 100,
          passos: D.etapas.map((e, i) => ({
            nome: e.nome,
            estado: r.status === ST.PEND && (r.blocos || []).includes(i) ? 'falta' : V.completa(i, d, () => false) ? 'ok' : 'falta'
          }))
        },
        etapas,
        historico: r.hist.slice().reverse()
      }),
      { act: 'ir', v: MOD.codigo + '/' + onde }
    );
  }

  // ---------- mensagens padrão (lista + prévia) ----------
  const exemplo = {
    nome: 'Camila Rocha Nunes',
    primeiro: 'Camila',
    cod: 'FOT-0006',
    email: 'camila.foto@example.invalid',
    servicos: 'Foto · Vídeo · Drone',
    cidades: 'Santos, São Vicente',
    estado: 'SP',
    prazo: '3',
    lider: 'Marcos Silva',
    data: '04/12/2026',
    hora: '10:00',
    motivo: 'motivo de exemplo.',
    campos: '3 · Bancários',
    aprovado_por: 'ADM'
  };
  const previa = m =>
    m.id === 'LS-0321'
      ? '<div class="db-previa-coracao">' + UI.coracaoHTML({ titulo: m.titulo, texto: m.texto, codigo: m.id, inerte: true }) + '</div>'
      : m.id === 'LS-0322'
        ? UI.escolhaHTML({ opcoes: m.texto.split('\n'), codigo: m.id, inerte: true })
        : ADM.previaMensagem(
            API.preencher(m.titulo, exemplo),
            API.preencher(m.texto, exemplo) + (m.destaque ? '\n\n' + API.preencher(m.destaque, exemplo) : ''),
            m.id
          );
  const PARA = { ADM: 'para a equipe', líder: 'para o líder da região', corretor: 'para os corretores', fotografo: 'para o fotógrafo' };

  // cadastros parados esperando a ADM → lembrete nas mensagens da ADM
  const lembrete = () => {
    A.verificarPrazos();
    API.lembrarAdm(
      'ADM',
      API.lista()
        .map(r => {
          if (!API.daAdm(r)) return '';
          const n = r.id + ' · ' + r.d.nome_completo + ': ';
          if (r.recusaLider) return n + 'confirmar a recusa sugerida pelo líder (botão Recusar)';
          if (V.droneSemSisant(r.d)) return n + 'drone sem SISANT: solicitar o registro (Pedir ajuste)';
          if (API.estacao(r) === 'g1') return n + 'conferir os anexos e o portfólio';
          return n + 'aprovar, encaminhar ao líder, pedir ajuste ou recusar';
        })
        .filter(Boolean)
    );
  };

  ADM.registrar({
    ...MOD,
    icone: 'camera',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Cadastro de fotógrafos parceiros · primeira página do módulo',
    grid: r => [API.grupoCadastro(r), API.estacao(r)],
    situacao: r => [statusAdm(r).txt, statusAdm(r).cor],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return ['fot-grid', 'ADM · Fotógrafos', grade('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) return ['fot-grid', 'ADM · Fotógrafos', grade(rota)];
      const f = /^ficha\/(FOT-\d+)$/.exec(rota);
      if (f && reg(f[1])) return ['fot-ficha', 'ADM · Ficha do fotógrafo', ficha(reg(f[1]))];
      if (rota === 'mensagens')
        return [
          'fot-mensagens',
          'ADM · Fotógrafos · Mensagens',
          ADM.telaMensagens(MOD, msgsAdm(), ['CADASTRO', 'ANÁLISE', 'AVISOS'], () => API.marcarLidas(m => m.para === 'ADM'))
        ];
      if (rota === 'mensagens-padrao')
        return [
          'fot-mensagens-padrao',
          'ADM · Fotógrafos · Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({ itens: D.MENSAGENS.map(m => ({ ...m, para: PARA[m.para] || m.para })), sel: E().msgPadrao, previa })
          )
        ];
      return null;
    }
  });

  // ---------- ações da ADM (as regras estão em ApiFotografos.acoes) ----------
  const texto = (id, rot, valor = '') =>
    '<label class="campo"><div class="rot">' +
    rot +
    ' <span class="ast">*</span></div><textarea id="' +
    id +
    '" class="inp vazio" rows="3">' +
    esc(valor) +
    '</textarea></label>';
  const lerTexto = id => {
    const texto = document.getElementById(id).value.trim();
    if (texto.length >= 10) return texto;
    const erro = document.getElementById('m_err');
    erro.hidden = false;
    erro.textContent = 'Escreva o motivo com pelo menos 10 caracteres.';
    return '';
  };
  LS.acao('fot-abrir', el => {
    A.abrir(el.dataset.id);
    LS.ir(MOD.codigo + '/ficha/' + el.dataset.id);
  });
  LS.acao('fot-zap', el => {
    const r = reg(el.dataset.id);
    ADM.zap({
      api: API,
      nome: r.d.nome_completo,
      cod: r.id,
      papel: 'Fotógrafo parceiro',
      selo: selo(r.status),
      tel: r.d.whatsapp,
      email: r.d.email,
      linhas: [
        ['📸 Serviços', API.servTxt(r.d) || '—'],
        ['📍 Cidades', (r.d.cidades_atuacao || []).join(', ') || '—']
      ]
    });
  });
  window.addEventListener('hashchange', () => {
    if (LS.rota() !== MOD.codigo + '/ficha/' + E().revelar) E().revelar = '';
  });
  LS.acao('fot-revelar', el => {
    const id = el.dataset.id;
    if (LS.rota() !== MOD.codigo + '/ficha/' + id) return;
    if (E().revelar === id) E().revelar = '';
    else {
      if (!ADM.registrarConsultaFicha(API, id, 'financeiro')) return;
      E().revelar = id;
    }
    LS.render();
  });
  LS.acao('fot-doc', async el => {
    const r = reg(el.dataset.id);
    const f = D.DOCS.find(x => x.id === el.dataset.k)?.campo;
    if (!r || !f || !r.d[f.id]) return;
    const { chave, previa, exemplo } = await prepararDocumento(r, f);
    if (!LS.rota().startsWith(MOD.codigo) || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    C.verArquivo(f.l, r.d[f.id], chave, exemplo, previa);
  });
  LS.acao('fot-galeria', async el => {
    const r = reg(el.dataset.id);
    if (!r?.d.portfolio?.length) return;
    const { fotos } = await prepararPortfolio(r);
    if (!LS.rota().startsWith(MOD.codigo) || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    const semConteudo = C.desenho.svg(900, 600, C.desenho.texto(450, 300, 'Foto indisponível neste navegador', { s: 30, a: 'middle' }));
    const c = conferenciaAtual(r);
    PF.abrir({
      nomes: r.d.portfolio,
      urls: fotos.map(url => url || semConteudo),
      somenteVer: true,
      aoVer: i => {
        if (podeConferir(r)) c.vistas.portfolio.add(i);
      }
    });
  });
  LS.acao('fot-contrato', el => {
    const r = reg(el.dataset.id);
    if (!r?.contrato || !ADM.registrarConsultaFicha(API, r.id, 'contrato')) return;
    LS.render();
    window.FotografosContrato.abrir({ d: r.d, cl: r.d.contrato_texto });
  });
  const metadados = (por, em) => '<p class="mp"><b>Por</b> ' + esc(por || 'Sem registro') + '<br><b>Em</b> ' + esc(em || 'Sem registro') + '</p>';
  const parecerLegado = (r, motivo, prefixo) => {
    const [em, evento] = motivo ? r.hist.findLast(([, texto]) => texto.startsWith(prefixo) && texto.endsWith(' · ' + motivo)) || [] : [];
    const por = evento?.slice(prefixo.length, -(motivo.length + 3));
    return { motivo, por, em };
  };
  LS.acao('fot-status', el => {
    const r = reg(el.dataset.id);
    const status = statusAdm(r);
    let detalhe = null;
    if (r.status === ST.PEND) detalhe = r.correcao || parecerLegado(r, r.falta, r.status + ' · ');
    if ([ST.REC, ST.INATIVO].includes(r.status)) detalhe = r.decisao || parecerLegado(r, r.motivo, r.status + ' · ');
    if (r.recusaLider) {
      const por = r.lider ? 'Líder ' + r.lider : '';
      const evento = ST.ANALISE + ' · ' + por + ' · recusa sugerida: ' + r.recusaLider;
      const [em] = r.hist.findLast(([, texto]) => texto === evento) || [];
      detalhe = r.parecerLider || { motivo: r.recusaLider, por, em };
    }
    LS.modal({
      titulo: status.txt + ' · ' + r.id,
      corpo:
        '<p class="mp">' +
        esc(status.guia) +
        '</p>' +
        (detalhe ? '<p class="mp"><b>Motivo</b> ' + esc(detalhe.motivo || 'Sem registro') + '</p>' + metadados(detalhe.por, detalhe.em) : '')
    });
  });
  LS.acao('fot-cidades', el => {
    const r = reg(el.dataset.id);
    const lista = cidades(r.d);
    LS.modal({
      titulo: 'Cidades atendidas · ' + r.id,
      corpo: '<p class="mp">' + esc(alcance(r.d)) + '</p><ul class="hist">' + lista.map(nome => '<li>' + esc(nome) + '</li>').join('') + '</ul>'
    });
  });
  LS.acao('fot-docs-info', el => {
    const r = reg(el.dataset.id);
    const docs = A.docsEnviados(r);
    const [em] = r.hist.findLast(([, texto]) => texto === 'ADM · documentos conferidos, todos corretos') || [];
    LS.modal({
      titulo: 'Documentos conferidos · ' + r.id,
      corpo:
        metadados(r.docsPor || (em && 'ADM'), r.docsEm || em) +
        '<ul class="hist">' +
        docs
          .map(d => {
            const arquivo =
              d.id === 'portfolio'
                ? linkPortfolio(r)
                : '<button type="button" class="cod-bt" data-act="fot-doc" data-id="' + esc(r.id) + '" data-k="' + d.id + '">' + esc(r.d[d.id]) + '</button>';
            return '<li><b>' + esc(d.l) + '</b> · ' + arquivo + '</li>';
          })
          .join('') +
        '</ul>'
    });
  });
  const avisarErro = ret => {
    if (!ret?.erro) return false;
    LS.toast(ret.erro);
    return true;
  };
  const concluir = (ret, mensagem, estacao, retornoId) => {
    if (avisarErro(ret)) return false;
    if (estacao) E().aba.pendentes = estacao;
    LS.toast(mensagem);
    LS.render();
    return true;
  };
  LS.acao('fot-conferir', el => {
    const r = reg(el.dataset.id);
    LS.ir(MOD.codigo + '/ficha/' + r.id, () => {
      document.getElementById('fc-et-' + D.ANEXOS_I)?.scrollIntoView?.({ block: 'start' });
    });
  });
  LS.acao('fot-doc-ok', el => {
    const r = reg(el.dataset.id),
      k = el.dataset.k;
    if (k === 'portfolio') {
      const c = conferenciaAtual(r),
        total = (r.d.portfolio || []).length;
      if (c.vistas.portfolio.size < total) {
        LS.modal({
          titulo: 'Veja todas as fotos',
          corpo:
            '<p class="mp">Abra as <b>' + total + '</b> fotos do portfólio antes de confirmar. Faltam <b>' + (total - c.vistas.portfolio.size) + '</b>.</p>'
        });
        return;
      }
    }
    conferenciaAtual(r).est[k] = { st: 'ok' };
    concluirConferencia(reg(el.dataset.id));
  });
  LS.acao('fot-doc-erro', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Recusar documento · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O fotógrafo reenvia apenas este arquivo. Os demais pareceres são mantidos.</p>' +
        texto('m_txt', 'Motivo (mínimo de 10 caracteres)') +
        '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: 'Recusar documento',
          cls: 'verm',
          fn: () => {
            const motivo = lerTexto('m_txt');
            if (!motivo) return false;
            conferenciaAtual(r).est[el.dataset.k] = { st: 'erro', motivo };
            concluirConferencia(reg(el.dataset.id));
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('fot-enviar', el => {
    const r = reg(el.dataset.id);
    const todos = API.lideres();
    if (!todos.length) {
      LS.toast('Nenhum líder verificado ou ativo no momento.');
      return;
    }
    const daRegiao = todos.filter(l => cidades(r.d).includes(l.cidade));
    const lista = daRegiao.length ? daRegiao : todos;
    const guia = daRegiao.length
      ? 'Escolha um líder das cidades atendidas pelo fotógrafo.'
      : 'Nenhum líder atua nas cidades do fotógrafo. Escolha um líder da rede.';
    LS.modal({
      titulo: 'Encaminhar ao líder · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">' +
        guia +
        ' O líder será avisado para analisar o cadastro.</p><div class="lider-lista">' +
        lista
          .map(
            (l, i) =>
              '<label class="opt lider-op"><input type="radio" name="lider" value="' +
              esc(l.id) +
              '"' +
              (i ? '' : ' checked') +
              '><span><b>' +
              esc(l.nome) +
              '</b><small>' +
              esc(l.id) +
              ' · ' +
              esc(l.cidade) +
              '</small></span></label>'
          )
          .join('') +
        '</div>',
      botoes: [
        {
          txt: 'Enviar para o líder',
          cls: 'azul',
          fn: () => {
            const lider = document.querySelector('input[name=lider]:checked')?.value;
            const nome = lista.find(l => l.id === lider)?.nome;
            if (!concluir(A.enviarLider(r.id, lider), 'Cadastro encaminhado para ' + nome + '.', 'g3')) return false;
            ADM.destino({
              nome: 'Com o líder da região',
              rota: MOD.codigo + '/pendentes',
              busca: r.id,
              aba: 'g3',
              simulado: true,
              detalhe: 'O cadastro aguarda o parecer de ' + nome + '. Use Simular resposta na estação.'
            });
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  function faltaModal(r, quem) {
    const sisant = API.droneSemSisant(r.d);
    const sel = new Set(sisant ? [3] : []);
    const sugestao = sisant ? 'Informe o número do SISANT e anexe o certificado do drone.' : '';
    LS.modal({
      titulo: 'Pedir ajuste · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O fotógrafo recebe o motivo e pode corrigir as etapas marcadas.</p>' +
        '<div class="campo"><div class="rot">Etapas a corrigir <span class="ast">*</span></div><div class="chips" id="fi_et">' +
        D.etapas
          .slice(0, D.ANEXOS_I)
          .map(
            (e, i) => '<button type="button" class="chip' + (sel.has(i) ? ' on' : '') + '" data-fi="' + i + '">' + (i + 1) + ' · ' + esc(e.nome) + '</button>'
          )
          .join('') +
        '</div></div>' +
        texto('m_txt', 'Motivo (mínimo de 10 caracteres)', sugestao) +
        '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: 'Enviar pedido de correção',
          cls: 'verm',
          fn: () => {
            if (!sel.size) {
              const e = document.getElementById('m_err');
              e.hidden = false;
              e.textContent = 'Marque pelo menos uma etapa a corrigir.';
              return false;
            }
            const motivo = lerTexto('m_txt');
            return motivo ? concluir(A.pedirCorrecao(r.id, [...sel], motivo, quem), 'Pedido de correção enviado ao fotógrafo.', 'g1', r.id) : false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
    document.getElementById('fi_et').onclick = e => {
      const b = e.target.closest('[data-fi]');
      if (!b) return;
      const i = Number(b.dataset.fi);
      if (sel.has(i)) sel.delete(i);
      else sel.add(i);
      b.classList.toggle('on');
    };
  }
  LS.acao('fot-falta', el => faltaModal(reg(el.dataset.id)));
  LS.acao('fot-recusar', el => {
    const r = reg(el.dataset.id);
    const sugestao = r.recusaLider
      ? '<div class="aviso">Recusa sugerida por ' + esc(r.lider || 'líder da região') + '<br>' + esc(r.recusaLider) + '</div>'
      : '';
    LS.modal({
      titulo: 'Recusar · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O fotógrafo recebe o motivo da recusa. A ficha fica disponível em Recusados.</p>' +
        sugestao +
        texto('m_txt', 'Motivo (mínimo de 10 caracteres)', r.recusaLider || '') +
        '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: 'Recusar cadastro',
          cls: 'verm',
          fn: () => {
            const motivo = lerTexto('m_txt');
            return motivo ? concluir(A.recusar(r.id, motivo), 'Cadastro recusado. Consulte a ficha em Recusados.') : false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('fot-aprovar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Aprovar cadastro',
      texto: 'Aprovar <b>' + esc(r.d.nome_completo) + '</b>? O fotógrafo ficará ativo para receber indicações da rede.',
      sim: 'Aprovar',
      cls: 'verde',
      fn: () => concluir(A.aprovar(r.id), 'Cadastro aprovado. O fotógrafo está em Cadastrados.')
    });
  });
  // Na rede real o líder decide na própria área de trabalho.
  LS.acao('fot-lider-sim', el => {
    const r = reg(el.dataset.id);
    if (!window.LS_PROTOTIPO || r.status !== ST.LIDER) return;
    const id = esc(r.id);
    LS.modal({
      titulo: 'Simular resposta do líder · ' + r.lider,
      corpo:
        '<p class="mp">Escolha a decisão do líder para este cadastro.</p><div class="lider-sim">' +
        '<button class="btn verde" data-act="fot-ls-aprovar" data-id="' +
        id +
        '">✔ Líder aprovou</button>' +
        '<button class="btn amarelo" data-act="fot-ls-falta" data-id="' +
        id +
        '">⚠ Líder pediu informações</button>' +
        '<button class="btn verm" data-act="fot-ls-recusar" data-id="' +
        id +
        '">✖ Líder recusou</button></div>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });
  LS.acao('fot-ls-aprovar', el => {
    const r = reg(el.dataset.id);
    if (!window.LS_PROTOTIPO || r.status !== ST.LIDER) return;
    const ret = A.aprovar(r.id, 'Líder ' + r.lider);
    if (avisarErro(ret)) return;
    LS.fecharModal();
    concluir(ret, 'O líder aprovou. O fotógrafo está em Cadastrados.');
  });
  LS.acao('fot-ls-falta', el => {
    const r = reg(el.dataset.id);
    if (window.LS_PROTOTIPO && r.status === ST.LIDER) faltaModal(r, 'Líder ' + r.lider);
  });
  LS.acao('fot-ls-recusar', el => {
    const r = reg(el.dataset.id);
    if (!window.LS_PROTOTIPO || r.status !== ST.LIDER) return;
    LS.modal({
      titulo: 'Recusa sugerida · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O cadastro volta à ADM para confirmar ou rever a sugestão.</p>' +
        texto('m_txt', 'Motivo do líder (mínimo de 10 caracteres)') +
        '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: 'Registrar sugestão de recusa',
          cls: 'verm',
          fn: () => {
            const motivo = lerTexto('m_txt');
            if (!motivo) return false;
            const ret = A.liderRecusou(r.id, motivo);
            const st = API.estacao(reg(r.id));
            return concluir(ret, 'Recusa sugerida registrada. O cadastro voltou para a ADM.', st);
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('fot-retomar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Retomar para a ADM',
      texto: 'Puxar <b>' + esc(r.d.nome_completo) + '</b> de volta do líder ' + esc(r.lider || '') + ' para a estação Aprovar cadastro?',
      sim: 'Retomar',
      cls: 'azul',
      fn: () => {
        const res = A.retomarDaLideranca(r.id);
        if (res?.erro) return LS.toast(res.erro);
        E().aba.pendentes = 'g2';
        LS.toast('Cadastro retomado para Aprovar cadastro.');
        LS.render();
      }
    });
  });
  LS.acao('fot-inativar', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Inativar fotógrafo · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O fotógrafo sai de Cadastrados e vai para Recusados (pode ser reativado pela ficha).</p>' +
        texto('m_txt', 'Motivo (mínimo de 10 letras)') +
        '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: 'Inativar',
          cls: 'verm',
          fn: () => {
            const t = lerTexto('m_txt');
            if (!t) return false;
            const res = A.inativar(r.id, t);
            if (res?.erro) {
              LS.toast(res.erro);
              return false;
            }
            LS.toast('Fotógrafo inativado.');
            LS.ir(MOD.codigo + '/recusados');
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  const voltarComMotivo = (r, acao, guia, fn, grupo) =>
    LS.modal({
      titulo: acao + ' · ' + r.d.nome_completo,
      corpo: '<p class="mp">' + guia + '</p>' + texto('m_txt', 'Motivo (mínimo de 10 caracteres)') + '<div class="erro" id="m_err" hidden></div>',
      botoes: [
        {
          txt: acao,
          cls: 'verde',
          fn: () => {
            const motivo = lerTexto('m_txt');
            if (!motivo || avisarErro(fn(r.id, motivo))) return false;
            LS.toast('Cadastro atualizado.');
            LS.ir(MOD.codigo + '/' + grupo);
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  LS.acao('fot-reativar', el => {
    const r = reg(el.dataset.id);
    voltarComMotivo(r, 'Reativar', 'O fotógrafo volta para Cadastrados. O motivo fica no histórico.', A.reativar, 'cadastrados');
  });
  LS.acao('fot-reabrir', el => {
    const r = reg(el.dataset.id);
    voltarComMotivo(r, 'Reabrir', 'O cadastro volta para Pendentes para nova análise. O motivo fica no histórico.', A.reabrir, 'pendentes');
  });
  LS.acao('fot-convidar', () => ADM.convidar({ api: API, modulo: MOD.codigo, papel: 'fotógrafo' }));
})();
