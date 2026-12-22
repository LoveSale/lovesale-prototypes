/* Administradoras de Imóveis · VISÃO DE ADMINISTRADOR (somente desenho e navegação).
   As regras ficam em lib/api/administradoras.js (API.acoes, API.bloqueio, API.feito). Esta tela só chama a API.
   Grade única: as mesmas ações em todas as linhas, sem pulso e sem cinza (LS.ui.gbGrade).
   Linha de Produção com as 8 filas do PDF: Indicações · Novas · Verificação · Perfis incompletos · Aguardando liberação ·
   Diretório · Renovações · Reclamações e suspensões.
   Rotas: #/administradoras · /pendentes · /cadastrados · /recusados · /ficha/<ADMI-0000> · /verificacao/<ADMI-0000> (C11)
          · /mensagens · /mensagens-padrao */
(() => {
  'use strict';

  const D = window.AdministradorasDados;
  const V = window.ValidacaoAdministradoras;
  const API = window.ApiAdministradoras;
  const A = API.acoes;
  const ST = D.ST;
  const ADM = LS.adm;
  const C = LS.campos;
  const esc = LS.esc;
  const MOD = LS.modulos.obter('administradoras');
  const P = MOD.sigla.toLowerCase() + '-';
  const E = () => ADM.estado(MOD.codigo);
  const reg = id => API.obter(id);
  const ROTA_FICHA = new RegExp('^ficha\\/(' + MOD.sigla + '-\\d+)$');
  const ROTA_VERIFICACAO = new RegExp('^verificacao\\/(' + MOD.sigla + '-\\d+)$');
  const LINK_CRECI = 'https://www.crecisp.gov.br/cidadao/buscaporcorretor';
  const LINK_CNPJ = 'https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp';
  const selo = r => LS.ui.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor);
  const msgsAdm = () => API.mensagens().filter(m => m.para === 'ADM');
  const shell = (resto, miolo, voltar) => ADM.shell({
    trilha: ADM.trilha(MOD, ...resto),
    voltar: voltar || { act: 'ir', v: MOD.codigo },
    miolo
  });
  const estadoTela = () => {
    const e = E();
    e.master = e.master || {};
    e.verificacao = e.verificacao || {};
    return e;
  };

  // ---------- Linha de Produção: 8 filas + Todos e Encerradas ----------
  const FILTROS_EXTRA = [
    { v: 'todos', txt: 'Todos', guia: 'Grade completa', ico: '☰' },
    { v: 'encerradas', txt: 'Encerradas', guia: 'Recusadas e desligadas', ico: '⛔' }
  ];
  const doFiltro = (lista, v) => {
    if (v === 'todos') return lista;
    if (v === 'encerradas') return lista.filter(API.encerrada);
    const fila = API.FILAS.find(x => x.v === v);
    return fila ? lista.filter(r => API.naFila(r, fila)) : lista;
  };
  const filtrarBusca = lista => {
    const busca = E().busca.toLowerCase().trim();
    if (!busca) return lista;
    const exato = lista.find(r => r.id.toLowerCase() === busca);
    if (exato) return [exato];
    // CNPJ só é buscado quando o termo tem apenas números e pontuação (não confundir código ADMI-0000 com CNPJ).
    const digitos = /^[\d./\-\s]+$/.test(busca) ? LS.dig(busca) : '';
    return lista.filter(r => r.id.toLowerCase().includes(busca) ||
      API.nome(r).toLowerCase().includes(busca) ||
      String(r.d.nome_completo || '').toLowerCase().includes(busca) ||
      (digitos.length >= 4 && LS.dig(r.d.cnpj).includes(digitos)));
  };

  // ---------- ações da linha (mesma ordem em todas as linhas) ----------
  const acoesLinha = (r, naFicha = false) => {
    const b = (ico, txt, acao, extra = {}) => ADM.gbGrade({ ico, txt, act: P + acao, id: r.id, ...extra });
    const regra = chave => {
      const feito = API.feito[chave] ? API.feito[chave](r) : false;
      return { feito, motivo: feito ? '' : API.bloqueio[chave](r) };
    };
    return (naFicha ? '' : b('📂', 'Abrir', 'abrir', { prim: true })) +
      b('💬', 'Zap', 'zap') +
      b('📨', 'Convite', 'convite', regra('convite')) +
      b('🔎', 'Verificar CRECI/CNPJ', 'verificar', regra('verificar')) +
      b('✅', 'Aprovar registros', 'aprovar', regra('aprovar')) +
      b('✏️', 'Pedir info', 'pedir', regra('pedirInfo')) +
      b('⏳', '+5 dias', 'prazo', regra('prazo')) +
      // Conferir docs só na ficha (16/12/2026): sem bloqueio; sem documentos, leva à seção de documentos.
      (naFicha ? b('📑', 'Conferir docs', 'conferir') : '') +
      b('🚀', 'Liberar', 'liberar', regra('liberar')) +
      b('🔁', 'Renovar', 'renovar', regra('renovar')) +
      b('⚑', 'Problemas', 'reportes', regra('reportes')) +
      b('⏸️', 'Suspender', 'suspender', regra('suspender')) +
      b('⛔', 'Recusar', 'recusar', regra('recusar')) +
      b('♻️', 'Reabrir', 'reabrir', regra('reabrir')) +
      b('🕘', 'Histórico', 'hist');
  };

  const celAdministradora = r => ADM.codNome({
    cod: r.id,
    nome: API.nome(r),
    detalhe: esc(API.cidade(r) + (r.indicacao ? ' · indicada por ' + r.indicacao.por : ''))
  });
  const celCreci = r => (r.d.creci_j
    ? ADM.cel(esc('CRECI-J ' + r.d.creci_j), esc((r.d.nome_completo || '') + ' · ' + (r.d.creci_fisico || '')))
    : ADM.cel('<span class="fc-opcional">Sem cadastro</span>', esc('WhatsApp ' + LS.mascarar('tel', r.d.ind_whatsapp))));
  const celAtuacao = r => ADM.cel(
    esc((r.d.cidades_atuacao || []).slice(0, 2).join(', ') || API.cidade(r)),
    esc(r.d.taxa_adm ? 'Taxa ' + r.d.taxa_adm + ' · repasse ' + (r.d.repasse || '—') : '')
  );
  const celPerfil = r => {
    const verif = r.verificacao ? (r.verificacao.regular ? 'Registros regulares' : 'Registro irregular') : 'Sem verificação';
    const perfil = [ST.PERFIL_INCOMPLETO, ST.AGUARDANDO_LIBERACAO, ST.ATIVA, ST.SUSPENSA, ST.RENOVACAO, ST.BLOQUEADA].includes(r.status)
      ? 'Perfil ' + API.percentual(r) + '%' + (r.docsOk ? ' · docs ✓' : '')
      : '—';
    const relatos = API.reportesAbertos(r).length;
    return ADM.cel(esc(perfil), esc(verif + (relatos ? ' · ' + relatos + ' relato(s)' : '')));
  };

  function grade(rota) {
    const e = E();
    const andamento = ADM.preenchendo('administradoras', { busca: e.busca, colunas: 6 });
    // Convidada que já criou a conta aparece só em Preenchendo, com o mesmo código do convite.
    const emAndamento = new Set(LS.preenchimento.lista('administradoras').map(x => x.id));
    const todos = API.lista().filter(r => !emAndamento.has(r.id));
    let comAndamento = false;
    const grupo = rota === 'preenchendo' ? null : ADM.gruposCadastro[rota];
    let navegacao;
    let titulo;
    let lista;
    if (grupo) {
      lista = todos.filter(r => API.grupoCadastro(r) === rota);
      titulo = grupo.nome;
      navegacao = '<div class="abas">' + Object.entries(ADM.gruposCadastro).map(([v, g]) => '<button class="' + (v === rota ? 'on' : '') +
        '" data-act="ir" data-v="' + MOD.codigo + '/' + v + '">' + esc(g.nome) + ' <span>' +
        todos.filter(r => API.grupoCadastro(r) === v).length + '</span></button>').join('') + '</div>';
    } else {
      const atual = rota === 'preenchendo' ? rota : e.aba[MOD.codigo] || 'todos';
      const estacoes = API.FILAS.map(f => ({
        v: f.v,
        txt: f.txt,
        guia: f.guia,
        n: todos.filter(r => API.naFila(r, f)).length,
        adm: todos.some(r => API.naFila(r, f) && API.aguardaAdm(r)),
        on: f.v === atual
      }));
      const filtros = FILTROS_EXTRA.map(f => ({ ...f, n: doFiltro(todos, f.v).length + (f.v === 'todos' ? andamento.n : 0), on: f.v === atual }));
      lista = atual === 'preenchendo' ? [] : doFiltro(todos, atual);
      comAndamento = ['todos', 'preenchendo'].includes(atual);
      titulo = atual === 'preenchendo' ? 'Preenchendo' : (API.FILAS.find(f => f.v === atual) || FILTROS_EXTRA.find(f => f.v === atual) || FILTROS_EXTRA[0]).txt;
      navegacao = ADM.linhaProducao(estacoes, { filtros });
    }
    lista = ADM.ordenarCadastros(lista, { grupo: r => API.grupoCadastro(r), status: Object.values(D.ST) });
    const linhas = filtrarBusca(lista).map(r => '<tr>' +
      celAdministradora(r) +
      celCreci(r) +
      celAtuacao(r) +
      celPerfil(r) +
      '<td><button type="button" class="adv-status" data-act="' + P + 'status" data-id="' + esc(r.id) + '">' + selo(r) + '</button></td>' +
      '<td class="acoes">' + acoesLinha(r) + '</td></tr>');
    if (comAndamento) linhas.push(...andamento.linhas);
    const diretorio = '<a class="btn contorno" href="' + esc(LS.raiz + MOD.caminho + '#/diretorio') + '" target="_blank" rel="noopener">Ver Diretório como corretor</a>' +
      // Preenchendo fica fora da Linha de Produção: ainda não é trabalho da ADM.
      '<button type="button" class="btn ' + (titulo === 'Preenchendo' ? 'azul' : 'contorno') + '" data-act="aba" data-v="preenchendo">✍️ Preenchendo (' + andamento.n + ')</button>';
    return shell([{ txt: titulo }], '<div class="admi-cadastros">' + ADM.grade({
      titulo: MOD.nome,
      desc: 'Indicação, verificação, perfil, liberação, Diretório e renovação no mesmo grid. Filtre pela fila ou busque por nome, código ou CNPJ.',
      busca: e.busca,
      buscaPh: 'Buscar por nome, código ou CNPJ',
      acaoExtra: diretorio,
      navegacao,
      gpadT: MOD.sigla + ' · ' + titulo.toUpperCase() + ' (ADM)',
      colunas: ['Administradora', 'CRECI e responsável', 'Atuação', 'Perfil e registros', 'Status', 'Ações'],
      linhas
    }) + '</div>', grupo ? { act: 'ir', v: MOD.codigo } : null);
  }

  // ---------- ficha completa ----------
  const campoFicha = (campo, d) => ({ l: campo.l, v: ADM.valorFicha(campo, d), largo: (campo.span || 1) >= 2 || campo.tipo === 'aceite' });
  const secoesFicha = (secoes, d) => C.secoesVisiveis(secoes, d).map(s => ({
    t: s.titulo,
    campos: s.campos.filter(campo => C.visivel(campo, d)).map(campo => campoFicha(campo, d))
  }));
  const linhaTexto = (l, v, largo = false) => ({ l, v: v ? esc(v) : '<span class="fc-opcional">Não informado</span>', largo });

  function ficha(r) {
    const d = r.d;
    const temCadastro = !!d.nome_completo;
    // Cadastro completo (padrão de 17/12/2026): o perfil chega junto com o envio.
    const temPerfil = !!r.completo || !!r.aprovado1 || [ST.PERFIL_INCOMPLETO, ST.AGUARDANDO_LIBERACAO, ST.ATIVA, ST.SUSPENSA, ST.RENOVACAO, ST.BLOQUEADA, ST.DESLIGADA].includes(r.status);
    const indicacao = {
      avulsa: 'C01 · INDICAÇÃO',
      titulo: 'Indicação da administradora',
      tag: r.indicacao ? ADM.tag('Indicada por ' + r.indicacao.por) : ADM.tag('Cadastro pelo site', 'ok'),
      secoes: [{
        t: 'DADOS DA INDICAÇÃO',
        campos: [
          linhaTexto('Nome fantasia indicado', d.ind_nome_fantasia),
          linhaTexto('Cidade', d.ind_cidade),
          linhaTexto('WhatsApp da administradora', d.ind_whatsapp),
          linhaTexto('Primeiro indicador', r.indicacao ? (LS.roles.resolver(r.indicacao.por)?.nome || '') + ' ' + r.indicacao.por + ' · ' + r.indicacao.em : 'Cadastro direto'),
          linhaTexto('Outras indicações', (r.indicacoesExtras || []).map(x => x.por + ' · ' + x.em).join('; ')),
          linhaTexto('Observação', d.ind_obs, true)
        ]
      }]
    };
    const etapasCadastro = D.etapas.map((e, i) => ({
      titulo: (i + 1) + ' · ' + e.titulo,
      tag: temCadastro ? ADM.tag(V.completa(i, d) ? 'Completa ✓' : 'Incompleta', V.completa(i, d) ? 'ok' : 'erro') : ADM.tag('Não iniciada', 'erro'),
      secoes: secoesFicha(e.secoes, d).concat(i === D.etapas.length - 1 ? [{ t: 'TERMO DE AUTORIZAÇÃO', campos: D.aceitesEnvio.map(campo => campoFicha(campo, d)) }] : [])
    }));
    const blocosPerfil = D.perfil.map((p, i) => ({
      titulo: (D.etapas.length + i + 1) + ' · ' + p.titulo,
      tag: temPerfil ? ADM.tag(V.blocoCompleto(i, d) ? 'Completo ✓' : 'Incompleto', V.blocoCompleto(i, d) ? 'ok' : 'erro') : ADM.tag('Liberado depois da aprovação', 'erro'),
      restrito: temPerfil ? '' : 'Documentos e termo final ainda não enviados.',
      secoes: temPerfil ? secoesFicha(p.secoes, d) : []
    }));
    const v = r.verificacao;
    const verificacao = {
      avulsa: 'C11 · ADM LOVE SALE',
      titulo: 'Verificação do CRECI e do CNPJ',
      tag: v ? ADM.tag(v.regular ? 'Regular ✓' : 'Irregular', v.regular ? 'ok' : 'erro') : ADM.tag('Não verificada', 'erro'),
      secoes: [{
        t: 'RESULTADO DA CONSULTA',
        campos: v ? [
          linhaTexto('CRECI-J e razão social', d.creci_j + ' · ' + d.razao_social, true),
          linhaTexto('Situação do CRECI jurídico', v.v_creci_j),
          linhaTexto('Situação do CRECI físico', v.v_creci_fisico),
          linhaTexto('Situação do CNPJ', v.v_cnpj),
          linhaTexto('Atividade de administração de imóveis', v.v_atividade),
          linhaTexto('Print da consulta', v.v_print + ' · ' + (v.v_print_em || v.em)),
          linhaTexto('Periodicidade', v.v_periodicidade),
          linhaTexto('Próxima revalidação', API.dataBR(r.revalidarEm)),
          linhaTexto('Conferido por', v.por + ' · ' + v.em)
        ] : [linhaTexto('Situação', 'Abra Verificar CRECI/CNPJ com a senha master.', true)]
      }]
    };
    const termos = {
      avulsa: 'LOG DE ACEITES',
      titulo: 'Termos e declarações assinados',
      tag: ADM.tag((r.termos || []).length + ' registro(s)', (r.termos || []).length ? 'ok' : 'erro'),
      secoes: [{
        t: 'DATA, HORA, IP SIMULADO E VERSÃO',
        campos: (r.termos || []).length
          ? r.termos.map(t => linhaTexto(t.termo + ' · ' + t.nome, t.em + ' · ' + t.ip + ' · ' + t.versao, true))
          : [linhaTexto('Termos', '', true)]
      }]
    };
    const reportes = {
      avulsa: 'SÓ ADM · LGPD',
      titulo: 'Problemas reportados pelos corretores',
      tag: ADM.tag(API.reportesAbertos(r).length + ' aberto(s)', API.reportesAbertos(r).length ? 'erro' : 'ok'),
      secoes: [{
        t: 'RELATOS',
        campos: (r.reportes || []).length
          ? r.reportes.map(x => linhaTexto(x.id + ' · ' + x.por + ' · ' + x.em + (x.st === 'aberto' ? ' · ABERTO' : ' · tratado'), x.texto + (x.nota ? ' → ' + x.nota : ''), true))
          : [linhaTexto('Relatos', '', true)]
      }]
    };
    const etapas = [indicacao, ...etapasCadastro, ...blocosPerfil, verificacao, termos, reportes];
    if (r.renovacao) {
      etapas.push({
        avulsa: 'C12 · ADM LOVE SALE',
        titulo: 'Renovação do prestador',
        tag: ADM.tag('Decidida'),
        secoes: [{
          t: 'DECISÃO',
          campos: [
            linhaTexto('Prazo vencido em', r.renovacao.venceuEm),
            linhaTexto('Decisão', r.renovacao.decisao + (r.renovacao.quantidade ? ' · ' + r.renovacao.quantidade : '')),
            linhaTexto('Motivos do desligamento', r.renovacao.motivo, true),
            linhaTexto('Decidido por', r.renovacao.por + ' · ' + r.renovacao.em)
          ]
        }]
      });
    }
    const passos = D.etapas.map((e, i) => ({ nome: e.nome, estado: temCadastro && V.completa(i, d) ? 'ok' : '' }))
      .concat(D.perfil.map((p, i) => ({ nome: p.nome, estado: !temPerfil ? 'bloq' : V.blocoCompleto(i, d) ? 'ok' : '' })));
    const motivo = r.ajuste?.motivo || r.recusa?.motivo || r.suspensao?.motivo || r.desligamento?.motivo || '';
    return shell([{ txt: 'Ficha ' + r.id }], ADM.ficha({
      nome: API.nome(r),
      linha: r.id + ' · ' + API.cidade(r) + (d.nome_completo ? ' · Responsável: ' + d.nome_completo : '') + (motivo ? ' · Motivo: ' + motivo : ''),
      selo: selo(r),
      acoes: acoesLinha(r, true),
      consulta: {
        api: API,
        id: r.id,
        documentos: c => API.camposDocs().filter(campo => c.d[campo.id]).map(campo => ({
          nome: campo.l,
          arquivo: c.d[campo.id],
          preparar: async () => ({ chave: campo.id, exemplo: true, previa: '' })
        }))
      },
      prog: {
        passos,
        pct: temPerfil ? API.percentual(r) : Math.round(passos.filter(p => p.estado === 'ok').length / passos.length * 100),
        legendaBloq: '🔒 Liberado depois da aprovação da 1ª etapa'
      },
      etapas,
      historico: r.hist
    }));
  }

  // ---------- C11 · Verificação do CRECI e do CNPJ (senha master) ----------
  function telaVerificacao(r) {
    const e = estadoTela();
    const trilha = [{ txt: 'Ficha ' + r.id, act: 'ir', v: MOD.codigo + '/ficha/' + r.id }, { txt: 'Verificação C11' }];
    if (!e.master[r.id]) {
      return shell(trilha, '<div class="adm-pagina"><div class="hub"><div class="hub-card">' +
        '<h2 class="g-titulo">C11 · Verificação do CRECI e do CNPJ</h2>' +
        '<div class="aviso">Acesso protegido. Digite a senha master da ADM para abrir a verificação de <b>' + esc(API.nome(r)) + '</b> (' + esc(r.id) + ').</div>' +
        '<div class="linha sep-topo"><button class="btn azul" data-act="' + P + 'master" data-id="' + esc(r.id) + '">🔒 Digitar senha master</button>' +
        '<button class="btn contorno" data-act="ir" data-v="' + MOD.codigo + '">← Voltar à grade</button></div></div></div></div>');
    }
    if (!e.verificacao[r.id]) {
      e.verificacao[r.id] = { v_periodicidade: '3 meses', ...(r.verificacao || {}) };
      e.errosVerificacao = {};
    }
    const v = e.verificacao[r.id];
    const campos = D.verificacao.flatMap(s => s.campos);
    C.definir(campos);
    C.ligar(
      () => (LS.rota() === MOD.codigo + '/verificacao/' + r.id ? v : null),
      (id, redesenhar) => {
        if (id) delete e.errosVerificacao[id];
        if (redesenhar) LS.render();
      }
    );
    const meses = parseInt(v.v_periodicidade, 10) || 3;
    const proxima = new Date();
    proxima.setMonth(proxima.getMonth() + meses);
    const travados = '<section class="secao"><div class="sec-t">REGISTRO EM CONSULTA</div><div class="campos tres">' +
      '<div class="campo trav" style="grid-column: span 2"><div class="rot">CRECI-J e razão social</div><div class="inp-trav">' +
      esc(r.d.creci_j + ' · ' + r.d.razao_social + ' · CNPJ ' + r.d.cnpj) + '</div></div>' +
      '<div class="campo trav"><div class="rot">CRECI físico do responsável</div><div class="inp-trav">' + esc(r.d.creci_fisico + ' · ' + r.d.nome_completo) + '</div></div>' +
      '<div class="campo trav"><div class="rot">Próxima revalidação (automática)</div><div class="inp-trav">' + esc(proxima.toLocaleDateString('pt-BR')) + '</div></div>' +
      '</div><div class="linha"><a class="btn contorno" href="' + LINK_CRECI + '" target="_blank" rel="noopener">Consultar CRECI</a>' +
      '<a class="btn contorno" href="' + LINK_CNPJ + '" target="_blank" rel="noopener">Consultar CNPJ na Receita</a></div></section>';
    const aprovar = API.feito.aprovar(r) ? '' : ADM.gbGrade({ ico: '✅', txt: 'Você foi aprovado', act: P + 'aprovar', id: r.id, motivo: API.bloqueio.aprovar(r) });
    return shell(trilha, '<div class="adm-pagina"><div class="hub"><div class="hub-card">' +
      '<div class="card form"><div class="form-top"><div><h2>C11 · Verificação do CRECI e do CNPJ</h2>' +
      '<p>' + esc(API.nome(r)) + ' · ' + esc(r.id) + '. A aprovação só habilita com CRECI-J ATIVO, CRECI físico ATIVO, CNPJ ATIVA, atividade = Sim e print anexado.</p></div>' +
      selo(r) + '</div>' +
      travados +
      C.secoesVisiveis(D.verificacao, v).map(s => C.secao(s, v, e.errosVerificacao || {})).join('') +
      '<div class="rodape"><span class="salvo">Quem consultou e quando ficam no histórico.</span><div class="linha">' +
      '<button class="btn contorno" data-act="ir" data-v="' + MOD.codigo + '">← Voltar</button>' +
      '<button class="btn verm" data-act="' + P + 'registrar-verificacao" data-id="' + esc(r.id) + '">Registrar verificação</button>' +
      aprovar + '</div></div></div></div></div></div>');
  }

  // ---------- lembrete nas mensagens da ADM (regra do kit) ----------
  const proximaAcao = r => {
    if (API.reportesAbertos(r).length) return 'tratar problema reportado por corretor';
    const textos = {
      [ST.INDICADA]: 'enviar o convite (AI-00)',
      [ST.PENDENTE]: 'verificar CRECI-J, CRECI físico e CNPJ (C11)',
      [ST.VERIFICACAO]: 'concluir a verificação (C11)',
      [ST.VERIFICADA]: 'aprovar os registros',
      [ST.PERFIL_INCOMPLETO]: 'perfil vencido: dar mais 5 dias ou arquivar',
      [ST.AGUARDANDO_LIBERACAO]: 'conferir os 8 documentos e liberar',
      [ST.SUSPENSA]: 'tratar a suspensão',
      [ST.RENOVACAO]: 'decidir a renovação (C12)'
    };
    return textos[r.status] || 'conferir o cadastro';
  };
  const lembrete = () => {
    A.verificarPrazos();
    API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · ' + API.nome(r) + ': ' + proximaAcao(r)));
  };

  ADM.registrar({
    ...MOD,
    icone: 'ficha',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: MOD.nome + ' · primeira página do módulo',
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return [P + 'grid', MOD.nome, grade('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) return [P + 'grid', 'ADM · ' + ADM.gruposCadastro[rota].nome, grade(rota)];
      const f = ROTA_FICHA.exec(rota);
      if (f && reg(f[1])) return [P + 'ficha', 'ADM · Ficha', ficha(reg(f[1]))];
      const v = ROTA_VERIFICACAO.exec(rota);
      if (v && reg(v[1])) return [P + 'verificacao', 'ADM · Verificação C11', telaVerificacao(reg(v[1]))];
      if (rota === 'mensagens') {
        return [P + 'mensagens', 'ADM · ' + MOD.nome + ' · Mensagens',
          ADM.telaMensagens(MOD, msgsAdm(), ['CADASTRO', 'AVISOS'], () => API.marcarLidas(m => m.para === 'ADM'), true)];
      }
      if (rota === 'mensagens-padrao') {
        return [P + 'mensagens-padrao', 'ADM · ' + MOD.nome + ' · Mensagens padrão', shell([{ txt: 'Mensagens padrão' }],
          ADM.mensagensPadrao({
            itens: D.MENSAGENS,
            sel: E().msgPadrao,
            formatar: true,
            previa: m => ADM.previaMensagem(m.titulo, API.preencher(m.texto, {
              nome_fantasia: 'Enseada Administração de Imóveis',
              codigo: MOD.sigla + '-0001',
              nome_indicador: 'CRT-0001',
              nome_responsavel: 'Camila Rezende Barros',
              cidade: 'Santos',
              percentual: 60
            }), m.id)
          }))];
      }
      return null;
    }
  });

  // ---------- ações da ADM (cada uma chama a regra em API.acoes) ----------
  const concluir = (res, texto) => {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) LS.render();
    return res.ok;
  };
  const pedirTexto = (titulo, rotulo, sim, fn, intro = '', valor = '') => LS.modal({
    titulo,
    corpo: (intro ? '<p class="mp">' + intro + '</p>' : '') +
      '<label class="campo"><div class="rot">' + esc(rotulo) + ' <span class="ast">*</span></div>' +
      '<textarea class="inp" id="admi-texto" rows="4">' + esc(valor) + '</textarea></label>',
    botoes: [
      { txt: sim, cls: 'azul', fn: caixa => fn(caixa.querySelector('#admi-texto').value.trim()) },
      { txt: 'Cancelar', cls: 'contorno' }
    ]
  });
  // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
  const depois = fn => setTimeout(fn, 0);

  LS.acao(P + 'abrir', el => LS.ir(MOD.codigo + '/ficha/' + el.dataset.id));
  LS.acao(P + 'zap', el => {
    const r = reg(el.dataset.id);
    ADM.zap({ api: API, nome: r.d.nome_completo || API.nome(r), cod: r.id, papel: MOD.nome, selo: selo(r), tel: API.telefone(r), email: r.d.email || '' });
  });
  LS.acao(P + 'status', el => {
    const r = reg(el.dataset.id);
    const info = D.STATUS[r.status];
    const motivo = r.ajuste?.motivo || r.recusa?.motivo || r.suspensao?.motivo || r.desligamento?.motivo;
    const ultima = (r.transicoes || []).at(-1);
    LS.modal({
      titulo: info.n + ' · ' + info.txt,
      corpo: '<p class="mp">' + esc(info.desc) + '</p><p class="mp"><b>Quem coloca:</b> ' + esc(info.quem) + '</p>' +
        (ultima ? '<p class="mp"><b>Última mudança</b><br>' + esc(ultima.quando + ' · ' + ultima.quem + ' · ' + ultima.acao) + '</p>' : '') +
        (motivo ? '<p class="mp"><b>Motivo</b><br>' + esc(motivo) + '</p>' : '')
    });
  });
  LS.acao(P + 'convite', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Enviar convite (AI-00)',
      texto: 'Enviar o link de convite para <b>' + esc(API.nome(r)) + '</b> (' + esc(r.d.ind_whatsapp) + ')? O status passa para CONVIDADA.',
      sim: 'Enviar convite',
      cls: 'azul',
      fn: () => {
        const res = A.enviarConvite(r.id);
        if (!concluir(res, 'Convite enviado.')) return false;
        depois(() => LS.modal({
          titulo: 'Link do convite',
          corpo: '<p class="mp">Envie pelo WhatsApp da administradora:</p><p class="mp quebra-tudo"><b>' + esc(res.cadastro.convite.link) + '</b></p>' +
            '<p class="mp"><a class="btn azul" href="' + esc(res.cadastro.convite.link) + '" target="_blank" rel="noopener">Abrir convite (protótipo)</a></p>'
        }));
      }
    });
  });
  LS.acao(P + 'verificar', el => LS.ir(MOD.codigo + '/verificacao/' + el.dataset.id));
  // Senha master: confere o acesso SuperADM (hash em lib/auth/sessao.js). Nenhuma senha fica neste arquivo.
  LS.acao(P + 'master', el => {
    const id = el.dataset.id;
    LS.modal({
      titulo: 'Senha master · Verificação C11',
      corpo: '<p class="mp">Confirme o acesso da ADM para consultar os registros. O acesso fica no histórico do cadastro.</p>' +
        '<label class="campo"><div class="rot">Usuário ou e-mail da ADM <span class="ast">*</span></div><input class="inp" id="admi-master-usuario" autocomplete="username"></label>' +
        '<label class="campo"><div class="rot">Senha master <span class="ast">*</span></div><input class="inp" id="admi-master-senha" type="password" autocomplete="current-password"></label>' +
        '<div class="erro" id="admi-master-erro" hidden>Usuário ou senha incorretos.</div>',
      botoes: [
        {
          txt: 'Abrir verificação',
          cls: 'azul',
          fn: caixa => {
            const usuario = caixa.querySelector('#admi-master-usuario').value;
            const senha = caixa.querySelector('#admi-master-senha').value;
            LS.auth.entrar(usuario, senha).then(ok => {
              if (!ok) {
                caixa.querySelector('#admi-master-erro').hidden = false;
                return;
              }
              estadoTela().master[id] = true;
              A.iniciarVerificacao(id);
              LS.fecharModal();
              LS.render();
            });
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao(P + 'registrar-verificacao', el => {
    const id = el.dataset.id;
    const e = estadoTela();
    const v = e.verificacao[id];
    e.errosVerificacao = V.verificacao(v);
    if (Object.keys(e.errosVerificacao).length) {
      LS.render();
      LS.toast('Marque a situação de cada registro e anexe o print da consulta.');
      return;
    }
    const irregular = API.irregularidades(v);
    const texto = irregular.length
      ? 'Registro irregular: <b>' + esc(irregular.map(x => x.documento + ' ' + x.situacao).join(', ')) + '</b>. ' +
        'Se a administradora já estiver ativa, ela é suspensa automaticamente (AI-20) e sai do Diretório.'
      : 'Todos os registros estão regulares. Registrar a verificação?';
    LS.confirmar({
      titulo: 'Registrar verificação (C11)',
      texto,
      sim: 'Registrar',
      cls: irregular.length ? 'verm' : 'azul',
      fn: () => {
        const res = A.registrarVerificacao(id, v);
        if (res.ok) delete e.verificacao[id];
        return concluir(res, 'Verificação registrada.');
      }
    });
  });
  LS.acao(P + 'aprovar', el => LS.confirmar({
    titulo: 'Aprovar registros',
    texto: API.obter(el.dataset.id)?.completo
      ? 'Aprovar os registros de ' + esc(el.dataset.id) + '? O cadastro completo segue para a conferência dos 8 documentos.'
      : 'Aprovar a primeira etapa de ' + esc(el.dataset.id) + '? A administradora recebe a AI-06 e tem 5 dias para completar o perfil.',
    sim: 'Aprovar registros',
    cls: 'verde',
    fn: () => concluir(A.aprovarPrimeiraEtapa(el.dataset.id), 'Registros aprovados.')
  }));
  LS.acao(P + 'pedir', el => pedirTexto('Falta informações (AI-04)', 'O que está faltando?', 'Pedir informações',
    itens => concluir(A.pedirInformacoes(el.dataset.id, itens), 'Pedido de informações enviado.')));
  LS.acao(P + 'prazo', el => LS.confirmar({
    titulo: 'Dar mais 5 dias',
    texto: 'Dar mais 5 dias para ' + esc(el.dataset.id) + ' completar o perfil? Os lembretes diários (AI-08) recomeçam.',
    sim: 'Dar mais 5 dias',
    cls: 'azul',
    fn: () => concluir(A.maisPrazo(el.dataset.id), 'Prazo estendido por 5 dias.')
  }));
  LS.acao(P + 'conferir', el => {
    const r = reg(el.dataset.id);
    // Sem documentos para conferir (16/12/2026): em vez de "Ação bloqueada", vai à seção de documentos da ficha.
    ADM.irParaDocumentos();
    if (API.bloqueio.conferir(r)) return;
    ADM.conferirDocs({
      api: API,
      id: r.id,
      nome: API.nome(r),
      docs: API.camposDocs().map(campo => ({
        chave: campo.id,
        nome: campo.l,
        arquivo: r.d[campo.id],
        exemplo: true,
        estado: r.docs?.[campo.id]?.st || '',
        motivo: r.docs?.[campo.id]?.motivo || ''
      })),
      aoConcluir: resultado => {
        const erro = Object.values(resultado).some(doc => doc.st === 'erro');
        concluir(A.conferirDocs(r.id, resultado), erro ? 'Erro apontado. A administradora recebe a AI-04.' : 'Documentos conferidos: 8 de 8.');
      }
    });
  });
  LS.acao(P + 'liberar', el => LS.confirmar({
    titulo: 'Quero aprovar essa administradora',
    texto: 'Liberar ' + esc(el.dataset.id) + '? Ela fica ATIVA no Diretório (AI-11) e a próxima revalidação é agendada.',
    sim: 'Liberar administradora',
    cls: 'verde',
    fn: () => concluir(A.liberar(el.dataset.id), 'Administradora ativa no Diretório.')
  }));

  // C12 · formulário em pop-up com os campos do kit (sem anexo).
  LS.acao(P + 'renovar', el => {
    const r = reg(el.dataset.id);
    const d = {};
    let erros = {};
    const parte = { titulo: 'PARTE 1 · DECISÃO DA ADM', sub: 'Escolha a decisão e informe meses, dias ou motivos.', campos: D.renovacao };
    const painel = () => document.querySelector('#modal:not([hidden]) #admi-renovacao');
    const camposHtml = () => C.secao(parte, d, erros);
    C.definir(D.renovacao);
    C.ligar(
      () => (painel() ? d : null),
      (id, redesenhar) => {
        if (id) delete erros[id];
        if (redesenhar && painel()) painel().innerHTML = camposHtml();
      }
    );
    LS.modal({
      titulo: 'C12 · Renovação do prestador · ' + r.id,
      classe: 'modal-formulario',
      corpo: '<div class="aviso">Prazo vencido em <b>' + esc(API.dataBR(r.revalidarEm)) + '</b> · ' + esc(API.nome(r)) + '.</div>' +
        '<div id="admi-renovacao">' + camposHtml() + '</div>',
      botoes: [
        {
          txt: 'Confirmar decisão',
          cls: 'azul',
          fn: () => {
            erros = V.renovacao(d);
            if (/^3 /.test(d.r_decisao || '') && !String(d.r_motivo || '').trim()) erros.r_motivo = 'Informe os motivos do desligamento.';
            if (Object.keys(erros).length) {
              painel().innerHTML = camposHtml();
              return false;
            }
            return concluir(A.decidirRenovacao(r.id, d), 'Decisão de renovação registrada.');
          }
        },
        { txt: 'Voltar', cls: 'contorno' }
      ]
    });
  });

  // Problemas reportados (discretos): só a ADM vê.
  LS.acao(P + 'reportes', el => {
    const r = reg(el.dataset.id);
    const itens = (r.reportes || []).map(x => '<li><b>' + esc(x.id + ' · ' + x.em + ' · ' + x.por) + '</b><br>' + esc(x.texto) +
      (x.st === 'aberto'
        ? '<div class="linha sep-topo"><button class="btn azul" data-act="' + P + 'tratar" data-id="' + esc(r.id) + '" data-rp="' + esc(x.id) + '">Registrar tratamento</button></div>'
        : '<br><small>Tratado · ' + esc(x.tratadoPor + ' · ' + x.tratadoEm + ' · ' + x.nota) + '</small>') + '</li>').join('');
    LS.modal({
      titulo: 'Problemas reportados · ' + API.nome(r),
      corpo: '<p class="mp">Relatos sigilosos dos corretores. A administradora não vê estes relatos.</p><ul class="hist">' + itens + '</ul>'
    });
  });
  LS.acao(P + 'tratar', el => {
    const { id, rp } = el.dataset;
    depois(() => pedirTexto('Registrar tratamento · ' + rp, 'O que a ADM fez?', 'Registrar',
      nota => concluir(A.tratarReporte(id, rp, nota), 'Relato tratado.')));
  });
  LS.acao(P + 'suspender', el => pedirTexto('Suspender administradora', 'Motivo da suspensão', 'Suspender',
    motivo => concluir(A.suspender(el.dataset.id, motivo), 'Administradora suspensa e fora do Diretório.'),
    'A administradora sai do Diretório até uma nova verificação regular (C11).'));
  LS.acao(P + 'recusar', el => {
    const r = reg(el.dataset.id);
    const arquivar = [ST.INDICADA, ST.CONVIDADA, ST.PERFIL_INCOMPLETO].includes(r.status);
    pedirTexto(arquivar ? 'Arquivar cadastro' : 'Recusar cadastro (AI-05)', arquivar ? 'Motivo do arquivamento' : 'Pendências (motivo da recusa)',
      arquivar ? 'Arquivar' : 'Recusar',
      motivo => concluir(A.recusar(r.id, motivo), arquivar ? 'Cadastro arquivado.' : 'Cadastro recusado.'));
  });
  LS.acao(P + 'reabrir', el => {
    const r = reg(el.dataset.id);
    pedirTexto('Reabrir cadastro', 'Motivo da reabertura', 'Reabrir',
      motivo => concluir(A.reabrir(r.id, motivo), 'Cadastro reaberto.'),
      'O cadastro volta para nova análise. Se foi arquivado antes do envio, volta para a fase em que estava. O motivo fica no histórico.');
  });
  LS.acao(P + 'hist', el => {
    const r = reg(el.dataset.id);
    const transicoes = (r.transicoes || []).slice().reverse().map(t => '<li><b>' + esc(t.quando) + '</b> · ' + esc(t.quem) + ' · ' + esc(t.acao) +
      (t.de ? ' · ' + esc(D.STATUS[t.de].txt) + ' → ' : ' · ') + esc(D.STATUS[t.para].txt) + (t.detalhe ? ' · ' + esc(t.detalhe) : '') + '</li>').join('');
    LS.modal({
      titulo: 'Histórico do cadastro · ' + r.id,
      corpo: '<p class="mp">Toda mudança de status com quem, quando, de, para, ação e detalhe.</p><ul class="hist">' +
        (transicoes || r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('')) + '</ul>'
    });
  });
})();
