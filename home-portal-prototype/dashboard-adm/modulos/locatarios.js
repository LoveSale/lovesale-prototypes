/* Locatários · quadros de cadastro da ADM e demonstração da visão restrita do corretor.
  Toda mutação chama ApiLocatarios.acoes; sem consultas ou encaminhamentos reais. */
(() => {
  'use strict';
  const D = window.LocatariosDados, API = window.ApiLocatarios, A = API.acoes, V = window.ValidacaoLocatarios, K = window.LocatariosCampos;
  const ADM = LS.adm, UI = LS.ui, C = LS.campos, esc = LS.esc, S = D.ST;
  const MOD = LS.modulos.obter('locatarios'), base = MOD.codigo + '/', E = () => ADM.estado(MOD.codigo);
  const msgs = () => API.mensagens().filter(m => m.para === 'ADM');
  const categorias = ['CADASTRO', 'VERIFICAÇÃO', 'CORRETOR', 'AVISOS', 'IMÓVEIS'];
  const shell = (trilha, miolo, voltar = MOD.codigo) => ADM.shell({ trilha: ADM.trilha(MOD, ...trilha),
    voltar: { act: 'ir', v: voltar }, msgs: msgs().filter(m => !m.lida).length, miolo });
  const corretorGrid = 'Meus locatários (visão do corretor)';
  const listaCorretor = () => API.lista().filter(r => r.corretor && r.status !== S.REC && (!E().verComo || r.corretor.id === E().verComo));
  const esperaAdm = r => [S.NOVO, S.OK, S.AGU, S.COMPLETO].includes(r.status) || API.prazoAtrasado(r);
  const cel = (b, s = '') => UI.cel(esc(b || '—'), esc(s));
  const selo = r => UI.selo(r.status, D.cor(r.status));
  const seloClicavel = r => '<button type="button" class="adv-status" data-act="loc-status" data-id="' + esc(r.id) + '">' + selo(r) + '</button>';
  const aceite = r => {
    if (!r.corretor) return ['Sem corretor', ''];
    if (r.corretor.id === 'CRT-FUNDADOR') return ['Sem prazo', 'Rede Love Sale'];
    if (r.aceitoEm) return ['Aceito', 'Atendimento iniciado'];
    const prazo = r.prazo ? new Date(r.prazo).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
    return [API.prazoAtrasado(r) ? 'Aceite atrasado' : 'Aguardando aceite', prazo ? 'Até ' + prazo : ''];
  };
  const acoes = (r, corretor = false, ficha = false) => {
    const bot = (txt, act, ico, destaque = '', motivo = '') => UI.gb({ txt, act: 'loc-' + act, ico, id: r.id,
      prim: act === 'abrir' || act === 'abrir-corretor', motivo, destaque });
    const abrir = ficha ? '' : bot('Abrir', corretor ? 'abrir-corretor' : 'abrir', '📂');
    const zap = bot('Zap', 'zap', '', '', !corretor && !r.d.whatsapp ? 'WhatsApp não cadastrado.' : '');
    const inicio = abrir + zap;
    if (corretor)
      return inicio + (!r.aceitoEm && r.status !== S.VENC
        ? bot('Aceitar', 'aceitar', '🤝', 'Esta ação é sua, corretor: aceite o atendimento em até 12 horas.') : '') + bot('Visita', 'visita', '📅', '', !r.aceitoEm || r.status === S.VENC ? 'Inicie o atendimento primeiro.' : '') +
        bot('Proposta', 'proposta', '📝', '', r.status === S.LOC && r.venc > Date.now() && r.aceitoEm ? '' : 'Exige aprovação válida para locação.');

    const ajuste = bot('Pedir ajuste', 'falta', '⚠️', '', r.status === S.FALTA ? 'Já está em correção.' : '');
    const recusar = bot('Recusar', 'recusar', '⛔');
    const escolher = bot('Corretor', 'atribuir', '👤', r.status === S.AGU || !r.corretor ? 'Escolha o corretor responsável pelo atendimento.' : '');
    const atrasado = API.prazoAtrasado(r);
    const prorrogar = atrasado ? bot('Mais 4 h', 'prorrogar', '🕘') : '';
    const transferir = atrasado ? bot('Transferir', 'atribuir', '👤') : '';
    switch (r.status) {
      case S.NOVO:
      case S.VERIF:
      case S.OK: {
        // Decisão de 11/12/2026: a ADM registra o SPC e aprova direto; o correspondente é opcional.
        const spc = !r.spc && r.d.autoriza_consulta_spc ? bot('SPC', 'enviar-spc', '📤', 'Registre o SPC ou encaminhe ao correspondente (opcional).') : '';
        const renda = !r.renda ? bot('Analisar renda', 'analisar-renda', '💰', 'Registre o resultado da análise de renda.') : '';
        const aprovar = API.podeAprovarBasico(r) ? bot('Aprovar', 'aprovar', '✅', 'Aprove o cadastro (SPC opcional).') : '';
        return inicio + spc + renda + aprovar + ajuste + recusar;
      }
      case S.AGU:
        return inicio + escolher + recusar;
      case S.APROV:
        return inicio + prorrogar + transferir + recusar;
      case S.FALTA:
        return inicio + ajuste + recusar;
      case S.COMPLETO:
        if (!r.garantiaOk)
          return inicio + bot('Garantia', 'garantia', '📋', 'Confira a garantia antes de aprovar.') + ajuste + recusar + (ficha ? prorrogar : '');
        return inicio + escolher + bot('Aprovar', 'liberar', '✅', 'Libere a aprovação para locação por 90 dias.',
          r.corretor ? '' : 'Escolha o corretor antes de aprovar.') + ajuste + (ficha ? recusar + prorrogar : '');
      case S.LOC:
        return inicio + (ficha ? prorrogar + transferir + bot('Inativar', 'inativar', '⛔') : '');
      case S.REC:
      case S.VENC:
        return inicio + (ficha ? bot('Reabrir', 'reabrir', '↩️') : '');
      default:
        return inicio;
    }
  };
  // ---------- ações fixas da linha (padrão do grid único) ----------
  const acoesLoc = (r, naFicha = false) => {
    const b = (ico, txt, act, motivo = '', jaFeito = false, extra = {}) => UI.gb({ ico, txt, act: 'loc-' + act,
      id: r.id, motivo, aviso: true, feito: jaFeito, ...extra });
    const st = r.status;
    const feito = {
      spc: !!r.spc,
      renda: !!r.renda,
      corretor: !!r.corretor,
      garantia: !!r.garantiaOk,
      aprovar: [S.AGU, S.APROV, S.COMPLETO, S.LOC, S.VENC].includes(st),
      liberar: st === S.LOC || st === S.VENC || r.statusAnterior === S.LOC,
      falta: st === S.FALTA,
      negativo: st === S.REC,
      reabrir: (r.hist || []).some(h => /reaberto/i.test(h[1] || ''))
    };
    // SPC: a ADM registra o resultado direto ou encaminha ao correspondente (opcional).
    const podeSpc = [S.NOVO, S.VERIF, S.OK].includes(st) && !r.spc && r.d.autoriza_consulta_spc;
    const motivoSpc = feito.spc ? 'O resultado do SPC já foi registrado.'
      : !r.d.autoriza_consulta_spc ? 'O locatário não autorizou a consulta SPC.'
        : 'A consulta SPC não se aplica ao status atual.';
    const podeRenda = [S.NOVO, S.VERIF, S.OK].includes(st) && !r.renda;
    const motivoRenda = r.renda ? 'A renda já foi analisada.' : 'A análise de renda não se aplica ao status atual.';
    const podeCorretor = st === S.AGU || st === S.LOC || (st === S.COMPLETO && r.garantiaOk) ||
      (st === S.APROV && API.prazoAtrasado(r));
    const motivoCorretor = [S.NOVO, S.VERIF, S.OK, S.FALTA].includes(st)
      ? 'Escolha o corretor depois da aprovação básica.'
      : st === S.COMPLETO && !r.garantiaOk ? 'Confira a garantia antes de escolher o corretor.'
        : st === S.APROV ? 'O corretor já está definido. Use Mais 4 h na ficha se o prazo venceu.'
          : [S.REC, S.VENC].includes(st) ? 'Cadastro encerrado.' : 'O cadastro não está disponível para escolher corretor.';
    const podeGarantia = st === S.COMPLETO && !r.garantiaOk;
    const motivoGarantia = r.garantiaOk ? 'A garantia já foi conferida.' : 'A garantia só é conferida no perfil completo.';
    const podeAprovar = API.podeAprovarBasico(r);
    const motivoAprovar = [S.NOVO, S.VERIF, S.OK].includes(st)
      ? (r.spc === 'Restrição' ? 'O SPC tem restrição: a aprovação fica bloqueada.' : 'A aprovação exige a renda conferida.')
      : st === S.FALTA ? 'Aguarde o reenvio do cadastro.'
          : feito.aprovar ? 'O cadastro já foi aprovado.' : 'O cadastro não está disponível para aprovação.';
    const podeLiberar = st === S.COMPLETO && r.garantiaOk && !!r.corretor;
    const motivoLiberar = [S.LOC, S.VENC].includes(st) ? 'O cadastro já foi aprovado para locação.'
      : st !== S.COMPLETO ? 'A liberação só fica disponível com o perfil completo.'
        : !r.garantiaOk ? 'Confira a garantia antes de liberar.'
          : !r.corretor ? 'Escolha o corretor antes de liberar.' : '';
    const podeFalta = [S.NOVO, S.VERIF, S.OK, S.COMPLETO].includes(st);
    const motivoFalta = st === S.FALTA ? 'Já está em correção.' : 'O pedido de ajuste só se aplica antes da aprovação.';
    const negativo = st === S.LOC ? { txt: 'Inativar', act: 'inativar', ico: '⛔' }
      : { txt: 'Recusar', act: 'recusar', ico: '⛔' };
    const podeNegativo = st === S.LOC || [S.NOVO, S.VERIF, S.OK, S.FALTA, S.AGU, S.APROV, S.COMPLETO].includes(st);
    const motivoNegativo = [S.REC, S.VENC].includes(st) ? 'O cadastro já está encerrado.' : 'O cadastro não está disponível para recusa.';
    const podeReabrir = [S.REC, S.VENC].includes(st);
    return '<div class="loc-acoes">' +
      (naFicha ? '' : b('📂', 'Abrir', 'abrir', '', false, { prim: true })) +
      b('💬', 'Zap', 'zap', r.d.whatsapp ? '' : 'WhatsApp não cadastrado.') +
      b('📤', 'SPC', 'enviar-spc', podeSpc ? '' : motivoSpc, feito.spc) +
      b('💰', 'Analisar renda', 'analisar-renda', podeRenda ? '' : motivoRenda, feito.renda) +
      b('✅', 'Aprovar', 'aprovar', podeAprovar ? '' : motivoAprovar, feito.aprovar) +
      b('👤', 'Corretor', 'atribuir', podeCorretor ? '' : motivoCorretor, feito.corretor) +
      b('📋', 'Garantia', 'garantia', podeGarantia ? '' : motivoGarantia, feito.garantia) +
      b('🔓', 'Liberar', 'liberar', podeLiberar ? '' : motivoLiberar, feito.liberar) +
      b('⚠️', 'Pedir ajuste', 'falta', podeFalta ? '' : motivoFalta, feito.falta) +
      b(negativo.ico, negativo.txt, negativo.act, podeNegativo ? '' : motivoNegativo, feito.negativo) +
      b('↩️', 'Reabrir', 'reabrir', podeReabrir ? '' : 'Só cadastros recusados ou vencidos podem ser reabertos.', feito.reabrir) +
      b('🕘', 'Histórico', 'hist') +
      '</div>';
  };
  const imovel = r => r.d.tipo_imovel + (r.d.tipo_imovel === 'Loja comercial' ? '' : ' · ' + r.d.dormitorios + ' dorm');
  const imovelCel = r => {
    const d = r.d;
    const dorm = d.tipo_imovel === 'Loja comercial' ? '' : (d.dormitorios ? d.dormitorios + ' dormitórios' : '');
    return '<td><div class="loc-imovel"><b>' + esc(d.tipo_imovel) + '</b>' +
      (dorm ? '<small>' + esc(dorm) + '</small>' : '') +
      '<small>' + esc(d.valor_total_max) + '</small></div></td>';
  };
  const rendaLocCel = r => '<td><div class="loc-renda"><b>' + esc(r.renda || 'Aguardando') + '</b>' +
    '<small>' + esc(K.percentual(r.d)) + '</small>' +
    '<small>' + esc(API.moeda(K.renda(r.d))) + '</small></div></td>';
  // ---------- grid único dos locatários ----------
  const FILTROS_LOC = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const GRUPO_LOC = { novos: 'pendentes', verificacoes: 'pendentes', 'escolher-corretor': 'pendentes',
    'preenchendo-perfil': 'pendentes', completos: 'pendentes' };
  function filtroLoc(rota) {
    const chave = rota || 'locatarios';
    const salvo = GRUPO_LOC[E().aba[chave]] || E().aba[chave];
    const inicial = GRUPO_LOC[rota] || (['preenchendo', 'pendentes', 'cadastrados', 'recusados'].includes(rota) ? rota : 'todos');
    return FILTROS_LOC.find(f => f.v === (salvo || inicial)) || FILTROS_LOC[0];
  }
  function gradeLoc(rota) {
    const e = E(), sel = filtroLoc(rota), todos = API.lista();
    const andamento = ADM.preenchendo('locatarios', { busca: e.busca, colunas: 7 });
    const contadas = FILTROS_LOC.map(f => ({ ...f, on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + andamento.n : f.v === 'preenchendo' ? andamento.n : todos.filter(r => API.grupoCadastro(r) === f.v).length }));
    const busca = String(e.busca || '').toLowerCase();
    // Agrupado por status, na ordem do fluxo, e FIFO dentro do status (16/12/2026).
    const itens = ADM.ordenarCadastros(todos.filter(r => (sel.v === 'todos' || API.grupoCadastro(r) === sel.v) &&
      (!busca || [r.id, r.d.nome_completo, r.d.whatsapp, r.d.cidade_busca].some(v => String(v || '').toLowerCase().includes(busca)))), { grupo: r => API.grupoCadastro(r), status: Object.values(D.ST) });
    const atual = Math.min(e.pag?.[rota || 'locatarios'] || 1, Math.max(1, Math.ceil(itens.length / 20)));
    const linhas = itens.slice((atual - 1) * 20, atual * 20).map(r => {
      const d = r.d;
      const sugestao = API.sugestao(r);
      const detalheCorretor = r.status === S.COMPLETO
        ? 'Garantia: ' + (d.tipo_garantia || '—') + ' · ' + (r.garantiaOk ? 'conferida' : 'a conferir')
        : r.status === S.LOC ? 'Válido até ' + API.data(r.venc)
          : r.status === S.AGU ? (sugestao?.nome ? 'Sugestão: ' + sugestao.nome : 'Escolher corretor')
            : aceite(r)[0];
      return '<tr>' +
        ADM.codNome({ cod: r.id, nome: d.nome_completo, tel: LS.mascarar('tel', d.whatsapp),
          detalhe: esc(d.cidade_busca + '/SP') }) +
        imovelCel(r) +
        rendaLocCel(r) +
        cel(r.spc || 'Aguardando', r.spc ? (r.spcEm || r.correspondente) : r.correspondente || 'Sem pedido') +
        cel(r.corretor?.nome || '—', detalheCorretor) +
        UI.cel(seloClicavel(r), r.status === S.FALTA ? esc(r.motivo || '') : '') +
        '<td class="acoes">' + acoesLoc(r) + '</td></tr>';
    });
    if (sel.v === 'preenchendo' || (sel.v === 'todos' && atual * 20 >= itens.length)) linhas.push(...andamento.linhas);
    const pag = itens.length <= 20 ? '' : '<div class="rodape"><button class="btn contorno" data-act="loc-pagina" data-v="' +
      (atual - 1) + '"' + (atual === 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' + atual + ' de ' +
      Math.ceil(itens.length / 20) + '</span><button class="btn contorno" data-act="loc-pagina" data-v="' +
      (atual + 1) + '"' + (atual * 20 >= itens.length ? ' disabled' : '') + '>Próxima</button></div>';
    return '<div class="loc-cadastros loc-grid">' + ADM.grade({
      titulo: 'Locatários',
      desc: 'Todos os locatários no mesmo grid. Filtre por grupo ou busque por nome, código, WhatsApp ou cidade.',
      busca: e.busca, buscaPh: 'Buscar por nome, código, WhatsApp ou cidade',
      abas: contadas,
      gpadT: 'LOCATÁRIOS · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
      colunas: ['Locatário', 'Imóvel', 'Renda', 'SPC', 'Corretor', 'Status', 'Ações'],
      linhas, rodape: pag
    }) + '</div>';
  }
  function grade(tipo, rota) {
    const grupo = ADM.gruposCadastro[tipo], e = E(), busca = String(e.busca || '').toLowerCase();
    const corretor = tipo === 'corretor', pendentes = tipo === 'pendentes';
    const todos = corretor ? listaCorretor() : API.lista().filter(r => API.grupoCadastro(r) === tipo);
    const estacao = D.ESTACOES_ADM.find(a => a.v === e.aba[rota]) || D.ESTACOES_ADM.find(a => a.v === rota) || D.ESTACOES_ADM[0];
    const titulo = grupo?.nome || corretorGrid;
    const detalhes = pendentes ? estacao.col : corretor ? ['Imóvel', 'Prazo'] : ['Imóvel', 'Corretor'];
    const colunas = ['Locatário', ...detalhes, 'Status', 'Ações'];
    const opcoes = ['todos', ...new Set(todos.map(r => r.status))];
    const aba = opcoes.includes(e.aba[rota]) ? e.aba[rota] : 'todos';
    const aceita = r => pendentes ? API.estacao(r) === estacao.v : aba === 'todos' || r.status === aba;
    const itens = todos.filter(r => aceita(r) && (!busca || [r.id, r.d.nome_completo, r.d.whatsapp, r.d.cidade_busca]
      .some(v => String(v || '').toLowerCase().includes(busca))));
    const atual = Math.min(e.pag?.[rota] || 1, Math.max(1, Math.ceil(itens.length / 20)));
    const linhas = itens.slice((atual - 1) * 20, atual * 20).map(r => {
      const etapa = pendentes ? estacao.v : '';
      let campos = ADM.codNome({ cod: r.id, nome: r.d.nome_completo, tel: LS.mascarar('tel', r.d.whatsapp),
        detalhe: esc(etapa === 'completos' && r.status === S.COMPLETO ? 'Perfil 100%' : r.d.cidade_busca + '/SP') });
      if (etapa === 'novos')
        campos += cel(imovel(r), r.d.valor_total_max) + UI.cel(UI.selo(K.percentual(r.d), K.cor(r.d)), esc(API.moeda(K.renda(r.d))));
      if (etapa === 'verificacoes')
        campos += cel(r.spc || 'Aguardando', r.spc ? r.spcEm || r.correspondente : r.correspondente) +
          cel(r.renda || 'Aguardando', K.percentual(r.d));
      if (etapa === 'escolher-corretor') {
        const indicador = API.sugestao(r);
        campos += cel(imovel(r), r.d.valor_total_max) + cel(indicador?.nome, indicador?.id);
      }
      if (etapa === 'preenchendo-perfil')
        campos += cel(r.corretor?.nome) + cel(...aceite(r));
      if (etapa === 'completos')
        campos += cel(r.d.tipo_garantia, r.garantiaOk ? 'Conferida' : 'A conferir') + cel(r.corretor?.nome, aceite(r)[0]);
      if (corretor)
        campos += cel(imovel(r), r.d.valor_total_max) + cel(r.status === S.LOC ? 'Válido até' : r.aceitoEm ? 'Em atendimento' : 'Aceitar em',
          r.status === S.LOC ? API.data(r.venc) : r.aceitoEm ? 'Perfil do locatário' : Math.max(0, Math.ceil((r.prazo - Date.now()) / 3600000)) + ' h');
      if (!pendentes && !corretor)
        campos += cel(imovel(r), r.d.valor_total_max) + cel(r.corretor?.nome, r.status === S.LOC ? 'Válido até ' + API.data(r.venc) : '');
      const st = !corretor ? seloClicavel(r) : r.aceitoEm ? selo(r) : UI.selo('NOVO PARA VOCÊ', 'azul');
      return '<tr>' + campos + '<td>' + st + '</td><td class="acoes">' + acoes(r, corretor) + '</td></tr>';
    });
    const estacoes = D.ESTACOES_ADM.map(a => ({ ...a, n: todos.filter(r => API.estacao(r) === a.v).length, on: a === estacao }));
    const abas = pendentes ? [] : opcoes.map(v => ({ v, txt: v === 'todos' ? 'Todos' : v,
      n: v === 'todos' ? todos.length : todos.filter(r => r.status === v).length, on: v === aba }));
    const pag = itens.length <= 20 ? '' : '<div class="rodape"><button class="btn contorno" data-act="loc-pagina" data-v="' + (atual - 1) +
      '"' + (atual === 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' + atual + ' de ' + Math.ceil(itens.length / 20) +
      '</span><button class="btn contorno" data-act="loc-pagina" data-v="' + (atual + 1) + '"' + (atual * 20 >= itens.length ? ' disabled' : '') +
        '>Próxima</button></div>';
    // Grid 4: a ADM escolhe qual corretor ATIVO ou Líder VERIFICADO/ATIVO simular; a visão continua restrita (RL-21).
    const filtro = tipo !== 'corretor' ? '' : '<label class="g-filtro"><select data-loc-corretor="1" aria-label="Ver como corretor"><option value="">' +
      'Todos os corretores e líderes</option>' + API.corretores.map(x => '<option value="' + esc(x.id) + '"' + (e.verComo === x.id ? ' selected' : '') +
      '>' + esc(x.nome + ' · ' + x.cidade + (x.lider ? ' · Líder' : '')) + '</option>').join('') + '</select></label>';
    return '<div class="adv-conteudo loc-corretor-grade">' + ADM.grade({
      titulo, desc: grupo?.desc || 'Acompanhe os locatários encaminhados ao corretor ou líder.',
      busca: e.busca, buscaPh: 'Buscar por nome, código ou WhatsApp', abas, filtro,
      navegacao: pendentes ? ADM.linhaProducao(estacoes) : '',
      gpadT: (pendentes ? estacao.txt : titulo).toUpperCase() + (corretor ? ' · SIMULAÇÃO RESTRITA' : ' (ADM)'),
      colunas, linhas, rodape: pag }) + '</div>';
  }
  function ficha(r, corretor = false) {
    // RL-21 · nunca renderizar CPF, SPC, renda ou referências na visão simulada do corretor.
    const permitidos = new Set(['nome_completo', 'cidade_busca', 'bairros_busca',
      'tipo_imovel', 'dormitorios', 'tipo_garagem', 'mobilias', 'valor_total_max', 'canais', 'horario_visitas', 'horario_contato']);
    const d = r.d, etapas = D.etapas.map((e, i) => ({ titulo: e.titulo, tag: ADM.tag(V.completa(i, d) ? 'Completa ✓' : 'Não preenchida'),
      secoes: C.secoesVisiveis(e.secoes, d, f => C.visivel(f, d) && f.resumo !== false && (!corretor || permitidos.has(f.id)))
        .map(s => ({ t: s.titulo, campos: s.campos.filter(f => C.visivel(f, d) && f.resumo !== false && (!corretor || permitidos.has(f.id)))
          .map(f => ({ l: f.l, v: ADM.valorFicha(f, d), largo: (f.span || 1) > 1 })) })) }));
    return ADM.ficha({ aceites: corretor ? null : { campos: D.aceitesResumo, d }, nome: d.nome_completo,
      linha: (corretor ? [r.id, d.cidade_busca] :
        [r.id, ADM.identificacaoFicha('cpf', d.cpf), d.cidade_busca, r.corretor?.nome, ...(r.corretor ? aceite(r) : [])]
      ).filter(Boolean).join(' · '),
      // Locatários não enviam comprovantes (decisão D2, 07/12/2026): não há Ver docs.
      consulta: corretor ? null : { api: API, id: r.id, documentos: false },
      selo: corretor ? selo(r) : seloClicavel(r),
      acoes: corretor ? acoes(r, true, true) : acoesLoc(r, true) +
        (API.prazoAtrasado(r) ? UI.gb({ ico: '🕘', txt: 'Mais 4 h', act: 'loc-prorrogar', id: r.id }) : ''),
      prog: { pct: Math.round(D.etapas.filter((_, i) => V.completa(i, d)).length / 6 * 100), passos: D.etapas.map((e, i) => ({ nome: e.nome, estado:
        V.completa(i, d) ? 'ok' : '' })) },
      etapas: corretor ? etapas.filter(e => e.secoes.some(s => s.campos.length)) : etapas, historico: corretor ? [] : r.hist.slice().reverse() });
  }
  const tratar = ret => { if (!ret.ok) {
    LS.toast(ret.erro);
    return false;
  } LS.render(); return true; };
  const encaminhar = (ret, destino) => {
    if (!ret.ok) return ret;
    const r = ret.r;
    if (destino === 'consultas' && r.consultaId) {
      ADM.destinoDependencia('correspondentes/consultas', 'A consulta deste locatário aguarda resposta do correspondente.', r.consultaId);
    } else if (destino === 'corretor') {
      ADM.destino({ nome: corretorGrid, detalhe: 'O cadastro foi encaminhado para ' + r.corretor.nome +
        (r.completo ? '. O cadastro já está completo e segue para a conferência da garantia.' : '. O locatário já pode preencher o perfil.'), rota: base + 'corretor-ficha/' + r.id, simulado: true });
    }
    return ret;
  };
  const acao = (act, fn) => LS.acao('loc-' + act, el => { const r = API.obter(el.dataset.id); if (r)
    fn(r); });
  // Formulários da ADM usam a mesma grade, campos e validação do kit.
  function form(titulo, campos, fn, sub = '', inicial = {}) {
    const d = { ...inicial }, id = 'loc-form-campos', anterior = C._definicoes;
    const html = erros => C.secao({ titulo: 'PARTE 1 · ' + titulo.toUpperCase(), info: sub, campos }, d, erros);
    C.definir(campos);
    C.ligar(() => d, (f, redesenhar) => {
      // Uma escolha anterior não pode permanecer quando a lista dependente muda.
      if (f === 'loc_opcao')
        delete d.loc_corretor;
      if (redesenhar) {
        const el = document.getElementById(id);
        if (el)
          el.innerHTML = html({});
      }
    });
    LS.modal({ titulo, classe: 'modal-formulario', largo: true, corpo: '<div id="' + id + '">' + html({}) + '</div>', botoes: [{ txt: 'Confirmar', cls:
      'azul', fn: () => {
            const erros = C.validar(campos, d);
            if (Object.keys(erros).length) {
              document.getElementById(id).innerHTML = html(erros);
              return false;
            }
            if (!tratar(fn(d)))
              return false;
            C._definicoes = anterior;
            C.ligar(() => null, () => { });
          } }, { txt: 'Cancelar', cls: 'contorno' }] });
  }
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  acao('abrir', r => LS.ir(base + 'ficha/' + r.id));
  acao('abrir-corretor', r => LS.ir(base + 'corretor-ficha/' + r.id));
  acao('aceitar', r => LS.confirmar({ titulo: 'Aceitar atendimento', texto: 'Aceitar o atendimento de <b>' + esc(r.d.nome_completo) + '</b>?',
    sim: 'Aceitar', cls: 'verde', fn: () => tratar(A.aceitar(r.id)) }));
  acao('status', r => {
    const [em, evento] = r.hist.findLast(([, texto]) => texto.includes('→ ' + r.status) && !texto.includes(r.status + ' → ' + r.status)) || r.hist[0] || [];
    LS.modal({ titulo: r.status + ' · ' + r.id, corpo: '<p class="mp">' + esc(D.STATUS_ADM[r.status] || '') + '</p>' +
      (r.motivo ? '<p><b>Motivo</b><br>' + esc(r.motivo).replace(/\n/g, '<br>') + '</p>' : '') +
      (evento ? '<p><b>Registro</b> ' + esc(evento) + '<br><b>Em</b> ' + esc(em) + '</p>' : '') });
  });
  acao('zap', r => ADM.zap({ api: API, nome: r.d.nome_completo, cod: r.id, papel: 'Locatário', tel: r.d.whatsapp, email: r.d.email, selo: selo(r) }));
  acao('hist', r => LS.modal({ titulo: 'Histórico · ' + r.id,
    corpo: '<ul class="hist">' + r.hist.slice().reverse().map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>' }));
  // Botão SPC (decisão de 11/12/2026): registrar o resultado pela ADM ou, se quiser, encaminhar ao correspondente.
  acao('enviar-spc', r => {
    const depois = fn => () => {
      setTimeout(fn, 0);
    };
    const podeEncaminhar = [S.NOVO, S.VERIF].includes(r.status) && !r.correspondente;
    LS.modal({
      titulo: 'SPC · ' + r.id,
      corpo: '<p class="mp">Registre o resultado do SPC aqui mesmo ou, se preferir, encaminhe ao correspondente bancário. ' +
        'A aprovação não depende do correspondente.</p>',
      botoes: [
        { txt: 'Registrar resultado (ADM)', cls: 'azul', fn: depois(() => registrarSpc(r)) },
        ...(podeEncaminhar ? [{ txt: 'Encaminhar ao correspondente', cls: 'contorno', fn: depois(() => encaminharSpc(r)) }] : []),
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  const registrarSpc = r => form('Registrar SPC (ADM)', [
    F('loc_spc', 'Resultado do SPC', 'chips', { opcoes: ['Nada consta', 'Restrição'], span: 3 })
  ], d => A.resultadoSPC(r.id, d.loc_spc), 'O registro guarda quem consultou e quando.');
  const encaminharSpc = r => {
    const responsaveis = API.correspondentesSpc();
    const porRotulo = new Map(responsaveis.map(c => [c.id + ' · ' + c.nome, c.id]));
    if (responsaveis.length === 1)
      API.CORRESPONDENTES_LEGADO.forEach(nome => porRotulo.set(nome, nome));
    form('Enviar consulta SPC', [
      F('loc_correspondente', 'Correspondente bancário ou Superadmin', 'select', {
        opcoes: [...porRotulo.keys()], span: 3
      })
    ], d => encaminhar(A.enviarVerificacao(r.id, porRotulo.get(d.loc_correspondente)), 'consultas'));
  };
  function resumoRenda(r) {
    const d = r.d;
    const ocupacao = (profissao, renda) => esc(profissao || 'Profissão não informada') + '<br>' + esc(renda || 'Renda bruta não informada');
    const moradores = Array.isArray(d.moradores) && d.moradores.length
      ? '<br>' + UI.valor({ tipo: 'moradores' }, d.moradores, d) : '';
    const dados = [
      ['Locatário', esc(r.id + ' · ' + d.nome_completo)],
      ['Titular · profissão e renda bruta', ocupacao(d.profissao_marido, d.renda_bruta_marido)],
      ...(d.profissao_esposa || d.renda_bruta_esposa
        ? [['Cônjuge ou parceiro(a) · profissão e renda bruta', ocupacao(d.profissao_esposa, d.renda_bruta_esposa)]] : []),
      ['Renda familiar somada', esc(API.moeda(K.renda(d)))],
      ['Imóvel desejado', esc(imovel(r) + ' · ' + d.cidade_busca)],
      ['Valor máximo total', esc(d.valor_total_max || '—')],
      ['Comprometimento da renda', UI.selo(K.percentual(d), K.cor(d))],
      ['Garantia escolhida', esc(d.tipo_garantia || '—')],
      ['Moradores', esc(d.qtd_moradores || 'Não informado') + moradores]
    ];
    return '<div class="fc-campos">' + dados.map(([rotulo, valor]) =>
      '<div class="fc-campo"><small>' + esc(rotulo) + '</small><div>' + valor + '</div></div>').join('') + '</div>';
  }
  acao('analisar-renda', r => ADM.registrarConsultaFicha(API, r.id, 'renda') && form('Analisar renda', [
    F('loc_resumo_renda', '', 'info', { span: 3, html: resumoRenda(r) }),
    F('loc_renda', 'Resultado da análise de renda', 'chips', { opcoes: ['Conferida', 'Insuficiente'], span: 3 })
  ], d => A.resultadoRenda(r.id, d.loc_renda)));
  acao('falta', r => form('Pedir ajuste', [F('loc_motivo', 'O que precisa corrigir? (até 5 linhas)', 'area', { span: 3 })], d => encaminhar(A.falta(r.id,
    d.loc_motivo), 'usuario')));
  acao('recusar', r => form('Recusar cadastro', [
    F('loc_recusa', 'Motivo da recusa', 'chips', { opcoes: D.MOTIVOS_RECUSA, span: 3 }),
    F('loc_recusa_detalhe', 'Explique o motivo (até 5 linhas)', 'area', { span: 3, se: d => !!d.loc_recusa && !D.MOTIVOS_OBJETIVOS.includes(d.loc_recusa) }),
    F('loc_recusa_obs', 'Observação (opcional, até 5 linhas)', 'area', { span: 3, req: false, se: d => D.MOTIVOS_OBJETIVOS.includes(d.loc_recusa) })
  ], d => A.recusar(r.id, d.loc_recusa, D.MOTIVOS_OBJETIVOS.includes(d.loc_recusa) ? d.loc_recusa_obs : d.loc_recusa_detalhe)));
  const campoMotivo = F('loc_motivo', 'Motivo (até 5 linhas)', 'area', { span: 3 });
  acao('inativar', r => form('Inativar cadastro', [campoMotivo], d => A.inativar(r.id, d.loc_motivo),
    'A aprovação para locação será encerrada.'));
  acao('reabrir', r => form('Reabrir cadastro', [campoMotivo], d => A.reabrir(r.id, d.loc_motivo),
    'O cadastro volta para Pendentes com o status ' + API.destinoReabertura(r) + '.'));
  acao('aprovar', r => LS.confirmar({ titulo: 'Aprovar cadastro', texto:
    'Ao aprovar o cadastro, escolha o corretor de locação que dará continuidade ao atendimento.', sim: 'Aprovar', fn: () => tratar(A.aprovarBasico(
    r.id)) }));
  const opcoesCorretor = { 'Corretor de locação da área': 'A', 'Corretor da rede': 'B', 'Rede Love Sale · Armando Ferrari Neto': 'C' };
  // A/B incluem Líderes VERIFICADOS/ATIVOS (Líder também é CORRETOR). O indicador do convite, se elegível, vem no topo.
  const rotulo = c => c.id === 'CRT-FUNDADOR' ? c.nome : c.nome + ' · ' + c.id + (c.lider ? ' · Líder' : ' · Corretor');
  const corretoresDisponiveis = (r, d) => API.ordenados(r, API.corretores.filter(c => opcoesCorretor[d.loc_opcao] === 'C' ? c.id === 'CRT-FUNDADOR' :
    c.id !== 'CRT-FUNDADOR' && (opcoesCorretor[d.loc_opcao] !== 'A' || API.locacaoDaArea(c, r.d.cidade_busca))));
  acao('atribuir', r => {
    const sug = API.sugestao(r), letra = Object.fromEntries(Object.entries(opcoesCorretor).map(([k, v]) => [v, k]));
    const inicial = sug ? { loc_opcao: letra[sug.opcao], loc_corretor: rotulo(API.corretores.find(c => c.id === sug.id)) } : {};
    form('Escolher corretor', [F('loc_opcao', 'Quem vai atender o locatário?', 'chips', { opcoes: Object.keys(opcoesCorretor), span: 3 }),
      F('loc_corretor', 'Corretor ou Líder cadastrado', 'select', { se: d => !!d.loc_opcao, opcoesDe: d => corretoresDisponiveis(r, d).map(rotulo), span: 3 }),
      F('loc_nota', 'Nota da ADM', 'area', { req: false, span: 3, linhas: 2 })], d => encaminhar(A.atribuir(r.id, corretoresDisponiveis(r, d).find(c =>
        rotulo(c) === d.loc_corretor)?.id, opcoesCorretor[d.loc_opcao], d.loc_nota), 'corretor'), 'Escolha o responsável pelo atendimento em ' + r.d.cidade_busca +
        '. O corretor tem 12 h para aceitar. A Rede Love Sale recebe sem prazo de aceite.' +
        (sug ? ' Sugestão: indicador do convite ' + sug.id + (sug.lider ? ' (Líder)' : '') + ', compatível com a opção ' + sug.opcao + '.' : ''), inicial);
  });
  acao('garantia', r => form('Conferir garantia', [F('loc_confere', 'Garantia conferida', 'aceite', { span: 3 }),
    F('loc_fiador', 'Aceite próprio do fiador registrado', 'aceite', { span: 3, se: () => r.d.tipo_garantia === 'Fiador' })], d => A.conferirGarantia(r.id,
      !!d.loc_fiador)));
  acao('liberar', r => LS.confirmar({ titulo: 'Aprovar para locação', texto:
    'A aprovação terá validade de 90 dias para seleção de imóvel e proposta. A análise de crédito final ocorre depois da escolha.', sim: 'Aprovar', fn: (
    ) => tratar(encaminhar(A.liberar(r.id), 'usuario')) }));
  acao('prorrogar', r => tratar(A.prorrogar(r.id)));
  acao('visita', r => form('Agendar visita', [F('loc_imovel', 'Código do imóvel'), F('loc_dia', 'Data', 'texto', { mask: 'data' })], d => A.visita(r.id,
    d.loc_imovel, d.loc_dia)));
  acao('proposta', r => form('Registrar proposta', [F('loc_imovel', 'Código do imóvel')], d => A.proposta(r.id, d.loc_imovel)));
  document.addEventListener('change', ev => {
    if (!ev.target.dataset?.locCorretor) return;
    E().verComo = ev.target.value;
    LS.render();
  });
  LS.acao('loc-pagina', el => { const e = E(); e.pag = e.pag || {}; e.pag[LS.rota().split('/').pop()] = +el.dataset.v; LS.render(); });
  const lembrete = () => {
    A.verificarPrazos();
    API.lembrarAdm('ADM', API.lista().filter(esperaAdm)
      .map(r => r.id + ' · ' + r.d.nome_completo + ': ' + r.status));
  };
  ADM.registrar({ ...MOD, icone: 'locacao', lembrete, existe: id => !!API.obter(id), tutorial: D.TUTORIAL, tutorialSub: 'Cadastro de locatários',
    dependencias: [{
      rota: 'corretor', ficha: 'corretor-ficha', tit: corretorGrid, icone: 'locacao',
      destino: 'Área de Trabalho do Corretor e do Líder de Vendas (módulo de Locação / CRM, desenvolvido por outra equipe).',
      motivo: 'simula a visão restrita do profissional (sem CPF, renda detalhada, resultado de SPC ou referências) ' +
        'para aceitar o atendimento em até 12 h e registrar visita ou proposta durante os testes do protótipo.',
      pendencias: () => API.lista().filter(r => r.corretor && r.status === S.APROV && !r.aceitoEm).length,
      linha: () => ADM.totalRegistros(listaCorretor().length)
    }],
    grid: r => [API.grupoCadastro(r), API.estacao(r)],
    situacao: r => [r.status, D.cor(r.status)],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return ['loc-grid', MOD.nome, shell([{ txt: 'Todos os locatários' }], gradeLoc(''), '')];
      if (D.ESTACOES_ADM.some(a => a.v === rota))
        return ['loc-grid', 'ADM · Locatários · Pendentes', shell([{ txt: 'Pendentes' }], gradeLoc(rota), MOD.codigo)];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) {
        const nome = ADM.gruposCadastro[rota].nome;
        return ['loc-grid', 'ADM · Locatários · ' + nome, shell([{ txt: nome }], gradeLoc(rota), MOD.codigo)];
      }
      if (rota === 'corretor') return ['loc-corretor', corretorGrid, shell([{ txt: corretorGrid }], grade('corretor', 'corretor'), MOD.codigo)];
      if (rota.startsWith('ficha/') || rota.startsWith('corretor-ficha/')) {
        const r = API.obter(rota.split('/')[1]), corretor = rota.startsWith('corretor-ficha/');
        if (r) {
          const voltar = base + (corretor ? 'corretor' : API.estacao(r) || API.grupoCadastro(r));
          return ['loc-ficha-' + r.id, 'Ficha ' + r.id, shell([{ txt: 'Ficha do locatário' }], ficha(r, corretor), voltar)];
        }
      }
      if (rota === 'mensagens')
        return ['loc-mensagens', 'Mensagens', ADM.telaMensagens(MOD, msgs(), categorias, () => API.marcarLidas(m => m.para === 'ADM'), true)];
      if (rota === 'mensagens-padrao')
        return ['loc-mensagens-padrao', 'Mensagens padrão', shell([{ txt: 'Mensagens padrão' }], ADM.mensagensPadrao({
            itens: window.LocatariosMensagens, sel: E().msgPadrao, formatar: true, previa: m => ADM.previaMensagem(m.titulo, m.texto, m.id, true)
          }))];
      return null;
    } });
})();
