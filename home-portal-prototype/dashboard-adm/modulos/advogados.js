/* Love Sale · VISÃO DE ADMINISTRADOR · telas da ADM de Advogados (documento "GRIDS – MÓDULO CADASTRO DE ADVOGADOS").
   Só desenho e navegação. As regras ficam em lib/api/advogados.js (ApiAdvogados.acoes).
   Rotas: #/advogados (grid único) · #/advogados/pendentes · #/advogados/cadastrados · #/advogados/recusados (mesmo grid filtrado)
   · #/advogados/ficha/ADV-0000 · #/advogados/mensagens · #/advogados/mensagens-padrao */
(() => {
  'use strict';
  const D = window.AdvogadosDados,
    V = window.ValidacaoAdvogados,
    API = window.ApiAdvogados,
    A = API.acoes;
  const UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc,
    ST = D.ST,
    gb = ADM.gb,
    cel = ADM.cel;
  const MOD = LS.modulos.obter('advogados');
  const E = () => ADM.estado(MOD.codigo);
  const selo = s => UI.selo(s, D.COR[s] || 'cinza');
  const msgsAdm = () => API.mensagens().filter(m => m.para === 'ADM');
  const shell = (resto, miolo, voltar) =>
    ADM.shell({
      trilha: ADM.trilha(MOD, ...resto),
      voltar: voltar || { act: 'ir', v: MOD.codigo },
      msgs: msgsAdm().filter(m => !m.lida).length,
      miolo: '<div class="adv-conteudo">' + miolo + '</div>'
    });
  const filtrar = l => {
    const b = E().busca.toLowerCase().trim(),
      n = LS.dig(b);
    if (!b) return l;
    return l.filter(
      r => r.id.toLowerCase().includes(b) || (r.d.nome || '').toLowerCase().includes(b) || (n && (LS.dig(r.d.oab_numero).includes(n) || r.id.endsWith(n)))
    );
  };
  const reg = id => API.obter(id);

  const ABAS = { pendentes: D.ABAS_PEND, cadastrados: D.ABAS_CAD, recusados: D.ABAS_REC };
  const abaDe = r => API.grupoCadastro(r) === 'preenchendo' ? 'preenchendo' : ABAS[API.grupoCadastro(r)].find(a => a.st.includes(r.status))?.v || 'c4';
  // Na grade, "Contrato enviado" tem aba própria; nos resumos da ADM continua contando como pendente.
  // Básico enviado e perfil por concluir: fica em Preenchendo, fora da fila de análise (Roberto, 22/12/2026).
  const preenchendoPerfil = r => API.grupoCadastro(r) === 'preenchendo';
  const grupoGrade = r => (r.status === ST.CONTRATO ? 'contrato' : API.grupoCadastro(r));
  const motivoStatus = r => r.falta || r.motivo || (A.oabIrregular(r) && r.status === ST.OK ? 'Situação no CNA: ' + r.oab.sit : '');
  const travaStatus = r => 'Travado · ' + (r.status === ST.COMPLETO ? 'reenviar documento' : 'corrigir básico/OAB');
  const estado = (r, clicavel = false) => {
    const mostrar = (tipo, selo) =>
      clicavel
        ? '<button type="button" class="adv-status" data-act="adv-status" data-id="' + esc(r.id) + '" data-v="' + tipo + '">' + selo + '</button>'
        : selo;
    const irregular = A.oabIrregular(r) && abaDe(r) === 'g2';
    let status = irregular ? mostrar('oab', UI.selo('OAB irregular', 'vermelho')) : r.falta ? '' : mostrar('status', selo(r.status));
    if (r.falta) status += mostrar('trava', UI.selo(travaStatus(r), 'vermelho'));
    if (clicavel) return status;
    const motivo = motivoStatus(r);
    return status + (motivo ? '<small class="adv-motivo" title="' + esc(motivo) + '">' + esc(motivo.replace(/\s+/g, ' ')) + '</small>' : '');
  };
  // ---------- ações fixas da linha (ordem cronológica do fluxo) ----------
  // Todas as linhas mostram os mesmos botões. O que não se aplica ao status fica cinza com o motivo (decisão 3)
  // e só a próxima ação da ADM recebe o destaque pulsante (decisões 17 e 33).
  const basico = r => [ST.NOVO, ST.VERIF, ST.OK].includes(r.status);
  const emFluxo = r => [ST.NOVO, ST.VERIF, ST.OK, ST.APROV, ST.COMPLETO, ST.RENOV].includes(r.status);
  const etapaFluxo = r => {
    switch (r.status) {
      case ST.NOVO:
      case ST.VERIF:
      case ST.FALTA:
        return 'Cadastro básico';
      case ST.OK:
        return 'Conferir OAB';
      case ST.APROV:
        return 'Preenchendo';
      case ST.COMPLETO:
        return 'Conferir documentos';
      case ST.CONTRATO:
        return 'Contrato enviado';
      case ST.ATIVO:
        return 'Ativo';
      case ST.RENOV:
        return 'Renovação';
      default:
        return 'Encerrado';
    }
  };
  const detalheEtapa = r => {
    if (r.status === ST.RENOV) return 'vence ' + (r.venc || '—') + (r.media ? ' · média ' + r.media : '');
    if (r.status === ST.ATIVO) return 'vence ' + (r.venc || '—');
    if (r.status === ST.CONTRATO) return 'aguardando assinatura';
    if ([ST.REC, ST.NAOREN].includes(r.status)) return 'motivo registrado na ficha';
    if (r.status === ST.COMPLETO) {
      const ds = A.docsEnviados(r),
        ok = ds.filter(f => r.docs?.[f.id]?.st === 'ok').length;
      return 'perfil ' + (r.pct || 0) + '% · docs ' + ok + '/' + ds.length;
    }
    const e = preenchendoPerfil(r) && LS.preenchimento.lista('advogados').find(x => x.id === r.id);
    return 'perfil ' + (r.pct || 0) + '%' + (e ? ' · parou na etapa ' + (e.etapa + 1) + ' de ' + e.total + (e.arquivado ? ' · arquivado há ' + e.dias + ' dias' : '') : '');
  };
  const motivoRenovar = r => {
    if (r.falta) return 'Aguarde o advogado concluir o ajuste solicitado antes de renovar.';
    if (r.status === ST.ATIVO) return 'Este advogado já é parceiro ativo. A renovação só fica disponível ' + 'quando a parceria entrar em renovação pendente.';
    if (r.status === ST.RENOV) return 'O perfil precisa estar completo para renovar a parceria.';
    if ([ST.REC, ST.NAOREN].includes(r.status)) return 'Cadastro recusado ou encerrado não tem contrato ativo ' + 'para renovar. Reabra o cadastro primeiro.';
    return 'Este advogado ainda não é parceiro ativo da rede: está no cadastro básico e não pode renovar contrato agora.';
  };
  const motivoContrato = r => {
    if ([ST.ATIVO, ST.RENOV].includes(r.status))
      return r.contrato
        ? 'O contrato deste advogado já foi gerado e a assinatura foi registrada.'
        : 'Este advogado já é parceiro ativo no Diretório Jurídico: não há contrato novo para gerar agora.';
    if ([ST.REC, ST.NAOREN].includes(r.status)) return 'Cadastro recusado ou encerrado: reabra o cadastro antes de gerar um contrato.';
    if (r.falta) return 'Aguarde o advogado concluir o ajuste solicitado.';
    if (r.status !== ST.COMPLETO) return 'O contrato é gerado depois que o advogado completar as nove etapas do perfil.';
    if (!A.oabOk(r)) return 'Registre a consulta regular da OAB antes de gerar o contrato.';
    return 'Confira e aprove todos os documentos antes de gerar o contrato.';
  };
  const negativo = r =>
    r.status === ST.RENOV
      ? { ico: '⛔', txt: 'Encerrar', act: 'naorenovar' }
      : r.status === ST.ATIVO
        ? { ico: '🚫', txt: 'Inativar', act: 'inativar' }
        : { ico: '⛔', txt: 'Recusar', act: 'recusar' };
  function fluxo(r, naFicha = false) {
    const st = r.status,
      completo = API.perfilCompleto(r),
      docsOk = A.documentosOk(r);
    const confirmado = [ST.CONTRATO, ST.ATIVO, ST.RENOV, ST.NAOREN].includes(st);
    const oabPermitir = !!r.oab || A.podeConsultarOAB(r);
    const podeAjustar = !r.falta && (basico(r) || st === ST.APROV);
    const podeContrato = (st === ST.COMPLETO && !r.falta && A.oabOk(r) && docsOk) || (st === ST.CONTRATO && !!r.contrato);
    const feito = {
      oab: !!r.oab,
      conferir: docsOk || confirmado || (st === ST.COMPLETO && !!r.falta),
      renovar: (r.hist || []).some(h => /parceria renovada/i.test(h[1] || '')),
      falta: !!r.falta && (basico(r) || st === ST.APROV),
      negativo: [ST.REC, ST.NAOREN].includes(st),
      reabrir: (r.hist || []).some(h => /reaberto para nova análise/i.test(h[1] || ''))
    };
    const neg = negativo(r);
    const item = (ico, txt, act, permitir, motivo, jaFeito) => ({ ico, txt, act, motivo: permitir ? '' : motivo, feito: !!jaFeito });
    return [
      item(
        '⚖️',
        'Consultar OAB',
        'oab',
        oabPermitir,
        r.falta
          ? 'Aguarde o reenvio do cadastro corrigido antes de consultar a OAB.'
          : 'A consulta da OAB fica disponível enquanto o cadastro está em análise.',
        feito.oab
      ),
      // Conferir docs só na ficha (16/12/2026): sem bloqueio, leva à seção de documentos.
      ...(naFicha ? [item('📑', 'Conferir docs', 'conferir', true, '', feito.conferir)] : []),
      // Gerar contrato (no lugar de Liberar): leva ao campo de 10 linhas da ficha.
      item('✍️', 'Gerar contrato', 'gerar-contrato', podeContrato, motivoContrato(r), !!r.contrato),
      item('🔁', 'Renovar', 'renovar', st === ST.RENOV && !r.falta && completo, motivoRenovar(r), feito.renovar),
      item(
        '⚠️',
        'Pedir ajuste',
        'falta',
        podeAjustar,
        r.falta
          ? 'Já existe um pedido de ajuste aguardando o advogado.'
          : 'O pedido de ajuste do cadastro básico só se aplica enquanto o advogado preenche o perfil. Para documentos, use Conferir docs.',
        feito.falta
      ),
      item(
        neg.ico,
        neg.txt,
        neg.act,
        emFluxo(r) || st === ST.ATIVO,
        [ST.REC, ST.NAOREN].includes(st) ? 'Este cadastro já está recusado ou encerrado.' : 'Esta ação não se aplica ao status atual.',
        feito.negativo
      ),
      item('♻️', 'Reabrir', 'reabrir', [ST.REC, ST.NAOREN].includes(st), 'Só cadastros recusados ou não renovados podem ser reabertos.', feito.reabrir)
    ];
  }
  const acoes = (r, naFicha = false) => {
    const botao = (ico, txt, act, op = {}) => gb({ ico, txt, act: 'adv-' + act, id: r.id, ...op });
    const abrir = naFicha ? '' : botao('📂', 'Abrir', 'abrir', { prim: true });
    const zap = botao('💬', 'Zap', 'zap');
    return (
      '<div class="adv-acoes">' +
      abrir +
      zap +
      fluxo(r, naFicha)
        .map(a =>
          botao(a.ico, a.txt, a.act, {
            motivo: a.motivo,
            aviso: true,
            feito: a.feito
          })
        )
        .join('') +
      '</div>'
    );
  };

  // ---------- grade única (todos os cadastros no mesmo grid) ----------
  const FILTROS = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'contrato', txt: 'Contrato enviado' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  // Atalhos por estação continuam abrindo a grade única, já filtrada pelo grupo certo.
  const GRUPO_DA_ESTACAO = { g1: 'pendentes', g2: 'pendentes', c1: 'pendentes', g3: 'pendentes', g4: 'contrato', c3: 'pendentes', c2: 'cadastrados', c4: 'recusados' };
  function filtroDaRota(rota) {
    const chave = rota || 'advogados';
    const salvo = GRUPO_DA_ESTACAO[E().aba[chave]] || E().aba[chave];
    const inicial = ['preenchendo', 'pendentes', 'contrato', 'cadastrados', 'recusados'].includes(rota) ? rota : 'todos';
    return FILTROS.find(f => f.v === (salvo || inicial)) || FILTROS[0];
  }
  function grade(rota) {
    const todos = API.lista(),
      sel = filtroDaRota(rota);
    const andamento = ADM.preenchendo('advogados', { busca: E().busca, colunas: 7, separado: true, fora: todos.map(r => r.id) });
    const contadas = FILTROS.map(f => ({
      ...f,
      on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + andamento.n : todos.filter(r => grupoGrade(r) === f.v).length + (f.v === 'preenchendo' ? andamento.n : 0)
    }));
    const doFiltro = ADM.ordenarCadastros(todos.filter(r => sel.v === 'todos' || grupoGrade(r) === sel.v), {
      grupo: grupoGrade,
      status: Object.values(ST)
    });
    const linhas = filtrar(doFiltro).map(r => {
      const historico = esc((r.hist.at(-1) || []).join(' · '));
      // Situação da OAB em linha própria, abaixo de "OAB/UF · CNA".
      const situacao = r.oab?.sit
        ? '<button type="button" class="link" data-act="adv-abrir-oab" data-id="' + esc(r.id) + '">' + esc(r.oab.sit) + '</button>'
        : 'a consultar';
      const oab =
        '<td><b>' + esc(r.d.oab_numero) + '</b><small>OAB/' + esc(r.d.oab_uf) + ' · CNA</small><small>' + situacao + '</small></td>';
      // "Indicado por" ainda não tem módulo: pill de em construção.
      const indicado = '<td>' + UI.selo('Em construção', 'cinza') + '</td>';
      return (
        '<tr class="' +
        (r.status === ST.NOVO && r.novo ? 'nova' : '') +
        '">' +
        cel('<span class="cod">' + r.id + '</span>') +
        cel('<span class="nm">' + esc(r.d.nome) + '</span>', esc((r.d.cidade || '') + '/' + (r.d.estado || 'SP'))) +
        indicado +
        cel(esc(etapaFluxo(r)), esc(detalheEtapa(r))) +
        oab +
        '<td title="' +
        historico +
        '">' +
        estado(r, true) +
        '</td>' +
        '<td class="acoes">' +
        acoes(r) +
        '</td></tr>'
      );
    });
    if (['todos', 'preenchendo'].includes(sel.v)) linhas.push(...andamento.linhas);
    return shell(
      [{ txt: 'Todos os advogados' }],
      ADM.grade({
        titulo: 'Advogados',
        desc: '',
        dica: '',
        buscaAbaixo: true,
        busca: E().busca,
        buscaPh: 'Buscar por nome, código ou OAB',
        abas: contadas,
        gpadT: 'ADVOGADOS · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
        colunas: ['ID', 'Nome', 'Indicado por', 'Etapa do fluxo', 'OAB', 'Status', 'Ações'],
        linhas
      }),
      rota ? { act: 'ir', v: MOD.codigo } : { act: 'ir', v: '' }
    );
  }

  // ---------- ficha ----------
  // A conferência de documentos agora acontece na própria ficha, um documento por linha.
  const assinaturaDocs = r =>
    A.docsEnviados(r)
      .map(f => f.id + ':' + (r.d.anexos?.[f.id] || r.d[f.id] || ''))
      .join('|');
  function conferenciaAtual(r) {
    const assinatura = assinaturaDocs(r);
    E().conferencia = E().conferencia || {};
    const atual = E().conferencia[r.id];
    if (!atual || atual.assinatura !== assinatura) E().conferencia[r.id] = { assinatura, est: {} };
    return E().conferencia[r.id];
  }
  const resultadoDoc = (r, f) => r.docs?.[f.id] || conferenciaAtual(r).est[f.id] || null;
  function concluirConferencia(r) {
    const docs = A.docsEnviados(r);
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
    const m = A.conferirDocumentos(r.id, resultado);
    delete E().conferencia[r.id];
    if (m?.erro) {
      LS.toast(m.erro);
      LS.render();
      return;
    }
    sucesso(m, m ? 'Ajuste enviado ao advogado.' : 'Documentos corretos. Escreva o contrato no fim da ficha.', m ? r.id : '');
  }
  // Contrato de parceria (até 10 linhas): a ADM escreve depois da OAB regular e dos documentos corretos.
  // O texto fica no cadastro do advogado; o envio ao módulo Contratos de Assinatura Digital aguarda a decisão do
  // gestor (17/12/2026). Gerado, o contrato fica só para leitura e a ADM registra a assinatura aqui.
  function blocoContrato(r) {
    if (r.contrato) {
      const assinado = r.status !== ST.CONTRATO;
      return (
        '<div class="fc-sec adv-contrato" id="adv_contrato_bloco_' +
        esc(r.id) +
        '"><h4>Contrato de parceria</h4>' +
        '<p class="adv-contrato-sit">Gerado em ' +
        esc(r.contrato.em || '—') +
        ' por ' +
        esc(r.contrato.por || 'ADM') +
        ' · ' +
        UI.selo(assinado ? 'ASSINADO' : 'AGUARDANDO ASSINATURA', assinado ? 'verde' : 'amarelo') +
        '</p><div class="adv-contrato-texto">' +
        esc(r.contrato.texto) +
        '</div>' +
        (assinado
          ? ''
          : '<button type="button" class="btn verde" data-act="adv-contrato-assinar" data-id="' + esc(r.id) + '">Registrar assinatura</button>') +
        '</div>'
      );
    }
    const pronto = r.status === ST.COMPLETO && !r.falta && A.oabOk(r) && A.documentosOk(r);
    if (!pronto) return '';
    return (
      '<div class="fc-sec adv-contrato"><h4>Contrato de parceria</h4>' +
      '<label class="campo"><div class="rot">Texto do contrato (até ' +
      API.linhasContrato +
      ' linhas) <span class="ast">*</span></div>' +
      '<textarea id="adv_contrato_' +
      esc(r.id) +
      '" class="inp" rows="' +
      API.linhasContrato +
      '" maxlength="' +
      API.limiteContrato +
      '" placeholder="Escreva aqui o contrato de parceria do advogado..."></textarea></label>' +
      '<div class="erro" id="adv_contrato_erro_' +
      esc(r.id) +
      '" hidden></div>' +
      '<button type="button" class="btn azul" data-act="adv-contrato-gerar" data-id="' +
      esc(r.id) +
      '">Gerar contrato</button></div>'
    );
  }
  function ficha(r) {
    const d = r.d,
      lib = !!r.aprovado;
    const docs = A.docsEnviados(r);
    const conferindo = r.status === ST.COMPLETO && !r.falta && API.perfilCompleto(r) && !A.documentosOk(r);
    const revisados = docs.filter(f => resultadoDoc(r, f)).length;
    const valor = f => {
      if (f.id === 'aceites') return ADM.valorFicha({ ...f, todos: false }, d);
      if (f.tipo !== 'upload' || !d[f.id]) return ADM.valorFicha(f, d);
      const res = resultadoDoc(r, f);
      const tag =
        res?.st === 'ok' ? ADM.tag('Correto ✓') : res?.st === 'erro' ? ADM.tag('Com erro: ' + res.motivo, 'erro') : ADM.tag('Aguardando conferência', '');
      const decisoes = conferindo
        ? '<button class="btn verde mini" data-act="adv-doc-ok" data-id="' +
          r.id +
          '" data-k="' +
          f.id +
          '">Confirmar</button>' +
          '<button class="btn verm-cont mini" data-act="adv-doc-erro" data-id="' +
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
        esc(d[f.id]) +
        '</b><div class="dc-meta">' +
        tag +
        '</div></div>' +
        '<button class="mini" data-act="adv-ver-doc" data-id="' +
        r.id +
        '" data-k="' +
        f.id +
        '">Abrir</button>' +
        decisoes +
        '</div>'
      );
    };
    const etapas = D.etapas.map((e, i) => {
      const bloq = i > 0 && !lib,
        ok = i === 0 || V.completa(i, d, () => false);
      const ultima = i === D.etapas.length - 1;
      return {
        titulo: e.titulo,
        tag: bloq ? ADM.tag('Liberada depois da aprovação', '') : ok ? ADM.tag('Completa ✓') : ADM.tag('Falta preencher', 'erro'),
        restrito: bloq ? 'O advogado preenche esta etapa ao concluir o cadastro básico.' : '',
        extra:
          (ultima ? blocoContrato(r) : '') +
          (ultima && conferindo
            ? '<div class="fc-sec"><div class="aviso">Confira um documento por linha e use <b>Confirmar</b> ou <b>Recusar</b>.' +
              ' Já revisados: <b>' +
              revisados +
              ' de ' +
              docs.length +
              '</b>. Com todos corretos, escreva o contrato logo abaixo.</div></div>'
            : ''),
        secoes: e.secoes.map(s => ({
          t: s.titulo,
          campos: s.campos
            .filter(f => C.visivel(f, d) && f.tipo !== 'info')
            .map(f => ({ l: f.l, v: valor(f), largo: f.tipo === 'upload' || (f.span || 1) >= 2 }))
        }))
      };
    });
    const onde = grupoGrade(r);
    const nomeGrupo = onde === 'contrato' ? 'Contrato enviado' : ADM.gruposCadastro[onde].nome;
    return shell(
      [{ txt: nomeGrupo, act: 'ir', v: MOD.codigo + '/' + onde }, { txt: 'Ficha do advogado' }],
      ADM.ficha({
        aceites: { campos: D.aceites, d },
        nome: d.nome,
        linha: r.id + ' · OAB ' + d.oab_numero + '/' + d.oab_uf + ' · ' + d.cidade + '/' + d.estado + ' · cadastro em ' + r.criado,
        selo: estado(r),
        acoes: acoes(r, true),
        consulta: { api: API, id: r.id, documentos: cadastro => ADM.documentosFicha(cadastro, A.docsEnviados(cadastro), previaDocumento) },
        prog: {
          pct: r.pct || 0,
          legendaBloq: lib ? '' : 'Liberada depois da aprovação',
          passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: i > 0 && !lib ? 'bloq' : i === 0 || V.completa(i, d, () => false) ? 'ok' : 'falta' }))
        },
        etapas,
        historico: r.hist.slice().reverse()
      }),
      { act: 'ir', v: MOD.codigo + '/' + onde }
    );
  }

  // ---------- mensagens padrão (lista + prévia) ----------
  const exemplo = {
    nome: 'Fernanda Alves Lima',
    primeiro: 'Fernanda',
    oab: '256.390/SP',
    cod: 'ADV-0015',
    comarcas: 'Santos, São Vicente',
    venc: '04/06/2027',
    situacao: 'REGULAR',
    data: '04/12',
    motivo: 'motivo de exemplo.'
  };
  const previa = m =>
    m.id === 'LS-0113'
      ? '<div class="db-previa-coracao">' + UI.coracaoHTML({ titulo: m.titulo, texto: m.texto, codigo: m.id, inerte: true }) + '</div>'
      : ADM.previaMensagem(
          API.preencher(m.titulo, exemplo),
          API.preencher(m.texto, exemplo) + (m.destaque ? '\n\n' + API.preencher(m.destaque, exemplo) : ''),
          m.id
        );

  const esperaAdm = r => !!API.proximaAcaoAdm(r);
  const lembrete = () =>
    API.lembrarAdm(
      'ADM',
      API.lista()
        .filter(esperaAdm)
        .map(r => r.id + ' · ' + r.d.nome + ': ' + API.proximaAcaoAdm(r))
    );

  ADM.registrar({
    ...MOD,
    icone: 'balanca',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Cadastro de advogados parceiros · primeira página do módulo',
    grid: r => [API.grupoCadastro(r), abaDe(r)],
    situacao: r => [r.status, D.COR[r.status]],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return ['adv-grid', 'ADM · Advogados', grade('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota) || rota === 'contrato') return ['adv-grid', 'ADM · Advogados', grade(rota)];
      const f = /^ficha\/(ADV-\d+)$/.exec(rota);
      if (f && reg(f[1])) return ['adv-ficha', 'ADM · Ficha do advogado', ficha(reg(f[1]))];
      if (rota === 'mensagens')
        return [
          'adv-mensagens',
          'ADM · Advogados · Mensagens',
          ADM.telaMensagens(MOD, msgsAdm(), ['CADASTRO', 'OAB', 'DOCUMENTOS', 'AVISOS', 'RENOVAÇÃO'], () => API.marcarLidas(m => m.para === 'ADM'))
        ];
      if (rota === 'mensagens-padrao')
        return [
          'adv-mensagens-padrao',
          'ADM · Advogados · Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({
              itens: D.MENSAGENS.map(m => ({ ...m, para: m.para === 'ADM' ? 'para a equipe' : 'para o advogado' })),
              sel: E().msgPadrao,
              previa
            })
          )
        ];
      return null;
    }
  });

  // ---------- ações da ADM (as regras estão em ApiAdvogados.acoes) ----------
  const motivoModal = (titulo, aviso, fn, botao = 'Enviar') =>
    LS.modal({
      titulo,
      corpo:
        '<p class="mp">' +
        aviso +
        '</p><label class="campo"><div class="rot">Motivo (até 5 linhas) <span class="ast">*</span></div><textarea id="m_txt" class="inp vazio" rows="4"></textarea></label><div class="erro" id="m_err" hidden>Escreva o motivo.</div>',
      botoes: [
        {
          txt: botao,
          cls: 'verm',
          fn: () => {
            const t = document.getElementById('m_txt').value.trim();
            if (t) return fn(t);
            document.getElementById('m_err').hidden = false;
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  const oabDoc = r =>
    '<section class="adv-oab-bloco"><h4>Resumo do advogado</h4><div class="adv-oab-resumo">' +
    '<div><small>Nome no cadastro</small><b>' +
    esc(r.d.nome) +
    '</b></div>' +
    '<div><small>OAB/UF</small><b>' +
    esc(r.d.oab_numero) +
    '/' +
    esc(r.d.oab_uf) +
    '</b></div>' +
    '<a class="btn contorno" href="' +
    D.CNA_URL +
    '" target="_blank" rel="noopener">Abrir o CNA (site da OAB) ↗</a></div></section>';
  const auditoriaHTML = (a, rotulo = 'Registrado por') =>
    '<dl class="adv-auditoria"><div><dt>' +
    rotulo +
    '</dt><dd>' +
    esc(a.por || 'Identificação indisponível') +
    '</dd></div><div><dt>Data e hora</dt><dd>' +
    esc(a.em || 'Indisponíveis') +
    '</dd></div></dl>';
  LS.acao('adv-status', el => {
    const r = reg(el.dataset.id);
    const status = el.dataset.v;
    const irregular = status === 'oab';
    const travado = status === 'trava';
    const encerrado = [ST.REC, ST.NAOREN].includes(r.status);
    const titulo = irregular ? 'OAB irregular' : travado ? travaStatus(r) : r.status;
    const passos = {
      [ST.NOVO]: ['O cadastro básico foi recebido.', 'Consulte a inscrição no CNA.'],
      [ST.VERIF]: ['O cadastro básico está em análise.', 'Conclua a consulta no CNA.'],
      [ST.OK]: ['O cadastro básico está na etapa de conferência da OAB.', 'Registre a situação da inscrição no CNA.'],
      [ST.APROV]: ['O advogado concluiu o cadastro básico e já está preenchendo o perfil.', 'Consulte a OAB e acompanhe o preenchimento do perfil.'],
      [ST.COMPLETO]: ['O advogado enviou as nove etapas do perfil.', 'Confira os documentos e libere o perfil após aprovar todos.'],
      [ST.ATIVO]: ['O advogado está disponível no Diretório Jurídico.', 'Acompanhe a vigência da parceria para a próxima renovação.'],
      [ST.RENOV]: ['A parceria aguarda uma decisão de renovação.', 'Renove por seis meses ou encerre a parceria.'],
      [ST.REC]: ['A ADM recusou o cadastro.', 'Consulte o motivo registrado e mantenha a ficha como histórico.'],
      [ST.NAOREN]: ['A parceria foi encerrada.', 'Consulte o motivo registrado e mantenha a ficha como histórico.']
    };
    let [texto, proximo] = passos[r.status] || ['O cadastro aguarda análise.', 'Confira o histórico na ficha.'];
    if (irregular) {
      texto = 'A situação no CNA bloqueia a aprovação do cadastro.';
      proximo = 'Verifique se a inscrição foi regularizada antes de aprovar.';
    } else if (travado) {
      texto = 'A ADM solicitou uma correção antes de seguir.';
      proximo = r.status === ST.COMPLETO ? 'Aguarde o reenvio do documento apontado.' : 'Aguarde o reenvio dos dados básicos corrigidos.';
    } else if (r.status === ST.COMPLETO && A.documentosOk(r)) {
      proximo = 'Libere o perfil no Diretório Jurídico.';
    } else if (r.status === ST.OK && !A.oabOk(r)) {
      proximo = 'Complete a consulta e confirme os dados da inscrição no CNA.';
    } else if (r.status === ST.OK && A.bloqueioAprovar(r)) {
      proximo = A.bloqueioAprovar(r);
    }
    const detalhe = irregular ? r.oab : r;
    const motivo = irregular ? 'Situação no CNA: ' + r.oab.sit : motivoStatus(r);
    LS.modal({
      titulo,
      corpo:
        '<p class="mp">' +
        esc(texto) +
        '</p>' +
        '<div class="aviso"><b>Próximo passo</b><br>' +
        esc(proximo) +
        '</div>' +
        (irregular || travado || encerrado
          ? '<section class="adv-oab-bloco"><h4>Motivo</h4><p class="adv-motivo-completo">' +
            esc(motivo || 'Motivo indisponível.') +
            '</p>' +
            auditoriaHTML(detalhe) +
            '</section>'
          : '')
    });
  });
  LS.acao('adv-abrir', el => LS.ir(MOD.codigo + '/ficha/' + el.dataset.id));
  LS.acao('adv-zap', el => {
    const r = reg(el.dataset.id);
    ADM.zap({
      api: API,
      nome: r.d.nome,
      cod: r.id,
      papel: 'Advogado parceiro',
      selo: selo(r.status),
      tel: r.d.celular,
      email: r.d.email,
      linhas: [
        ['⚖️ OAB', r.d.oab_numero + '/' + r.d.oab_uf],
        ['📍 Cidade', r.d.cidade + '/' + r.d.estado],
        ['🗺️ Comarcas', (r.d.comarcas || []).join(', ')]
      ]
    });
  });
  const sucesso = (resultado, mensagem, retornoId) => {
    if (resultado?.erro) {
      LS.toast(resultado.erro);
      return false;
    }
    LS.toast(mensagem);
    LS.render();
  };
  // Consulta da OAB no CNA (peça ADM.consultar): situação + conferência de nome e foto.
  // Sem comprovante (decisão de 11/12/2026): fica só quem consultou e quando.
  function abrirConsulta(r) {
    ADM.consultar({
      titulo: 'Consultar OAB · ' + r.d.nome,
      topo: oabDoc(r),
      topoBloco: true,
      rotulo: 'Situação no CNA',
      opcoes: API.situacoesCNA,
      confirmar: 'Nome e foto do CNA conferem com o cadastro',
      botao: 'Registrar verificação',
      aoRegistrar: async ({ resultado, conf }) => {
        const ret = await A.registrarOAB(r.id, { sit: resultado, conf });
        if (ret.erro) return ret;
        sucesso(ret, 'Consulta registrada. A linha passou para Conferir OAB.');
        return true;
      }
    });
  }
  function abrirOabRegistrada(r) {
    const o = r?.oab;
    if (!o) return LS.toast('Nenhuma consulta de OAB registrada para este cadastro.');
    // Consultas antigas com anexo continuam abrindo o arquivo; as novas mostram só quem consultou e quando.
    const print = o.printArquivo
      ? '<button type="button" class="btn contorno" data-act="adv-print-cna" data-id="' + esc(r.id) + '">Abrir anexo antigo (' + esc(o.printArquivo) + ')</button>'
      : '';
    const reconsultar = A.podeConsultarOAB(r);
    LS.modal({
      titulo: 'Consulta no CNA · ' + r.d.nome,
      largo: true,
      corpo:
        '<div class="adv-oab-modal">' +
        oabDoc(r) +
        '<section class="adv-oab-bloco"><h4>Situação registrada no CNA</h4>' +
        UI.selo(o.sit, A.oabIrregular(r) ? 'vermelho' : 'verde') +
        '<p class="mp">' +
        (o.conf ? 'Nome e foto do CNA conferem com o cadastro.' : 'Nome e foto sem confirmação.') +
        '</p></section>' +
        '<section class="adv-oab-bloco"><h4>Registro da consulta</h4>' +
        auditoriaHTML(o, 'Consultado por') +
        print +
        '</section></div>',
      botoes: [
        ...(reconsultar
          ? [
              {
                txt: 'Consultar novamente',
                cls: 'azul',
                fn: () => {
                  abrirConsulta(r);
                  return false;
                }
              }
            ]
          : []),
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  }
  LS.acao('adv-oab', el => {
    const r = reg(el.dataset.id);
    if (A.podeConsultarOAB(r)) abrirConsulta(r);
    else abrirOabRegistrada(r);
  });
  LS.acao('adv-abrir-oab', el => abrirOabRegistrada(reg(el.dataset.id)));
  LS.acao('adv-print-cna', async el => {
    const r = reg(el.dataset.id);
    const o = r?.oab;
    if (!o?.printRef) return;
    const exemplo = o.printRef === 'exemplo';
    const previa = exemplo ? 'adv-exemplo-cna' : o.printRef;
    if (!exemplo) await C.carregarArquivo(o.printRef, previa);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    const titulo = 'Comprovante da consulta no CNA';
    C.verArquivo(titulo, o.printArquivo, 'print_cna', exemplo, previa);
  });
  LS.acao('adv-falta', el => {
    const r = reg(el.dataset.id);
    motivoModal('Pedir correção · ' + r.d.nome, 'O advogado recebe a mensagem e corrige o cadastro básico.', t =>
      sucesso(A.pedirCorrecao(r.id, t), 'Pedido enviado.', r.id)
    );
  });
  LS.acao('adv-recusar', el => {
    const r = reg(el.dataset.id);
    motivoModal('Recusar · ' + r.d.nome, 'O advogado recebe uma mensagem com o motivo.', t =>
      sucesso(A.recusar(r.id, t), 'Cadastro recusado.')
    );
  });
  LS.acao('adv-aprovar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Liberar cadastro básico legado',
      texto: 'Liberar <b>' + esc(r.d.nome) + '</b> para preencher o perfil? O cadastro básico novo já segue direto para o perfil.',
      sim: 'Liberar perfil',
      cls: 'verde',
      fn: () => sucesso(A.aprovar(r.id), 'Cadastro básico liberado. A linha passou para Preenchendo perfil.', r.id)
    });
  });

  // Registros de demonstração usam as prévias fictícias do kit.
  async function previaDocumento(r, f) {
    const arquivo = r.d[f.id];
    const ref = r.d.anexos?.[f.id];
    const exemplo = (r.demonstracao && arquivo === API.arquivosExemplo[f.id] && !ref) || ref === 'exemplo';
    const previa = exemplo ? 'adv-exemplo-' + f.id : ref || 'adv-indisponivel';
    const disponivel = exemplo || (!!ref && (await C.carregarArquivo(ref, previa)));
    return { chave: f.id, nome: f.l, arquivo, estado: r.docs?.[f.id]?.st, motivo: r.docs?.[f.id]?.motivo, previa, exemplo: !!exemplo, disponivel };
  }
  LS.acao('adv-ver-doc', async el => {
    const r = reg(el.dataset.id);
    const campo = A.docsEnviados(r).find(f => f.id === el.dataset.k);
    if (!campo) return;
    const d = await previaDocumento(r, campo);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    C.verArquivo(d.nome, d.arquivo, d.chave, d.exemplo, d.previa);
  });
  LS.acao('adv-conferir', el => {
    const r = reg(el.dataset.id);
    LS.ir(MOD.codigo + '/ficha/' + r.id, () => {
      document.getElementById('fc-et-' + (D.etapas.length - 1))?.scrollIntoView?.({ block: 'start' });
    });
  });
  LS.acao('adv-doc-ok', el => {
    const r = reg(el.dataset.id);
    conferenciaAtual(r).est[el.dataset.k] = { st: 'ok' };
    concluirConferencia(reg(el.dataset.id));
  });
  LS.acao('adv-doc-erro', el => {
    const r = reg(el.dataset.id);
    motivoModal(
      'Recusar documento · ' + r.d.nome,
      'O advogado reenvia apenas este arquivo. Os demais pareceres são mantidos.',
      t => {
        conferenciaAtual(r).est[el.dataset.k] = { st: 'erro', motivo: t };
        concluirConferencia(r);
      },
      'Recusar documento'
    );
  });
  // ---------- contrato (no lugar de Liberar, pedido do Roberto em 16/12/2026) ----------
  // Sem envio ao módulo Contratos de Assinatura Digital até a decisão do gestor (17/12/2026): tudo fica no cadastro.
  LS.acao('adv-contrato-gerar', el => {
    const r = reg(el.dataset.id);
    const campo = document.getElementById('adv_contrato_' + r.id);
    const texto = campo ? campo.value : '';
    const erroEl = document.getElementById('adv_contrato_erro_' + r.id);
    const linhas = String(texto).replace(/\r/g, '').trim().split('\n').length;
    if (!String(texto).trim() || linhas > API.linhasContrato) {
      if (erroEl) {
        erroEl.textContent = String(texto).trim() ? 'Use no máximo ' + API.linhasContrato + ' linhas.' : 'Escreva o contrato antes de gerar.';
        erroEl.hidden = false;
      }
      campo?.focus();
      return;
    }
    LS.confirmar({
      titulo: 'Gerar contrato',
      texto:
        'Gerar o contrato de parceria de <b>' +
        esc(r.d.nome) +
        '</b>? O cadastro fica em <b>Contrato enviado</b> até a ADM registrar a assinatura.',
      sim: 'Gerar contrato',
      cls: 'azul',
      fn: () => {
        const m = A.gerarContrato(r.id, texto);
        if (m?.erro) return sucesso(m);
        LS.toast('Contrato gerado. O advogado está em Contrato enviado.');
        LS.ir(MOD.codigo + '/contrato');
      }
    });
  });
  LS.acao('adv-contrato-assinar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Registrar assinatura',
      texto: 'Registrar que <b>' + esc(r.d.nome) + '</b> assinou o contrato de parceria? O advogado entra no Diretório Jurídico por seis meses.',
      sim: 'Registrar assinatura',
      cls: 'verde',
      fn: () => {
        const m = A.registrarAssinatura(r.id);
        if (m?.erro) return sucesso(m);
        LS.toast('Assinatura registrada. Advogado ATIVO em Cadastrados.');
        LS.ir(MOD.codigo + '/cadastrados');
      }
    });
  });
  // Gerar contrato (grade e ficha): abre a ficha no campo de 10 linhas do contrato.
  LS.acao('adv-gerar-contrato', el => {
    const id = el.dataset.id;
    const focar = () => {
      const campo = document.getElementById('adv_contrato_' + id) || document.getElementById('adv_contrato_bloco_' + id);
      campo?.scrollIntoView?.({ block: 'center' });
      campo?.focus?.();
    };
    if (LS.rota() === MOD.codigo + '/ficha/' + id) focar();
    else LS.ir(MOD.codigo + '/ficha/' + id, focar);
  });
  LS.acao('adv-renovar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Renovar parceria',
      texto: 'Renovar <b>' + esc(r.d.nome) + '</b> por mais seis meses? Média: ' + esc(r.media || '—') + '.',
      sim: 'Renovar +6 meses',
      cls: 'verde',
      fn: () => sucesso(A.renovar(r.id), 'Parceria renovada.')
    });
  });
  LS.acao('adv-naorenovar', el => {
    const r = reg(el.dataset.id);
    motivoModal('Encerrar parceria · ' + r.d.nome, 'O advogado sai do Diretório Jurídico e recebe o aviso de encerramento.', t =>
      sucesso(A.naoRenovar(r.id, t), 'Parceria encerrada.')
    );
  });
  LS.acao('adv-inativar', el => {
    const r = reg(el.dataset.id);
    motivoModal('Inativar advogado · ' + r.d.nome, 'O advogado sai do Diretório Jurídico e vai para Recusados (pode ser reaberto pela ficha).', t => {
      const m = A.inativar(r.id, t);
      if (m?.erro) return sucesso(m);
      LS.toast('Advogado inativado.');
      LS.ir(MOD.codigo + '/recusados');
    });
  });
  LS.acao('adv-reabrir', el => {
    const r = reg(el.dataset.id);
    motivoModal(
      'Reabrir cadastro · ' + r.d.nome,
      'O cadastro volta para Pendentes para nova análise. O motivo fica no histórico.',
      t => {
        const res = A.reabrir(r.id, t);
        if (res?.erro) return sucesso(res);
        LS.toast('Cadastro reaberto em Pendentes.');
        LS.ir(MOD.codigo + '/pendentes');
      },
      'Reabrir'
    );
  });
  LS.acao('adv-convidar', () => ADM.convidar({ api: API, modulo: MOD.codigo, papel: 'advogado' }));
})();
