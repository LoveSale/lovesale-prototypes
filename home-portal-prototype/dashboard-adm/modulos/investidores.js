/* Investidores de Leilão · ADM provisória (v3). Grades: Investidores (responsável e realocação), Meus investidores
   (visão restrita do responsável: Corretor, Líder ou Rede Love Sale), Financiamentos (pré-análise na fila do Correspondente)
   e Captação (captador = responsável, realocável). Filtros de interesse = Grids 5, 6 e 8.
   Pendentes: a ADM define o responsável em até 24 h. Cadastrados: acompanhamento do trabalho do responsável.
   Toda mudança chama ApiInvestidores.acoes. */
(() => {
  'use strict';
  const D = window.InvestidoresDados,
    API = window.ApiInvestidores,
    A = API.acoes,
    UI = LS.ui,
    ADM = LS.adm,
    esc = LS.esc;
  const MOD = LS.modulos.obter('investidores'),
    E = () => ADM.estado(MOD.codigo),
    base = MOD.codigo + '/',
    get = id => API.obter(id);
  const categorias = ['CADASTRO', 'AVISOS', 'FINANCIAMENTO', 'CAPTAÇÃO'];
  const msgs = () => API.mensagens().filter(m => m.para.startsWith('ADM'));
  const shell = (resto, miolo, voltar = MOD.codigo) =>
    ADM.shell({ trilha: ADM.trilha(MOD, ...resto), voltar: { act: 'ir', v: voltar }, msgs: msgs().filter(m => !m.lida).length, miolo });
  const selo = (t, s) => UI.selo(t[s]?.txt || s, t[s]?.cor || 'cinza'),
    cel = (b, s = '') => UI.cel(esc(b || '—'), esc(s));
  const seloClicavel = r => '<button type="button" class="adv-status" data-act="inv-status" data-id="' + esc(r.id) + '">' + selo(D.STATUS, r.status) + '</button>';
  // Visão do responsável: a ADM escolhe quem simular (Corretor, Líder ou Rede); sem escolha, todos.
  const verComo = () => E().verComo || '';
  const lista = tipo =>
    API.lista().filter(r =>
      tipo === 'investidores'
        ? true
        : tipo === 'responsavel'
          ? !['inativo'].includes(r.status) && (!verComo() || r.responsavel?.id === verComo())
          : tipo === 'financiamentos' ? r.fin : r.cap
    );
  const cfg = {
    investidores: {
      nome: 'Investidores cadastrados',
      status: D.STATUS,
      chave: r => r.status,
      col: ['Código', 'Nome', 'Busca', 'Compra', 'Responsável', 'Status', 'Ações']
    },
    responsavel: {
      nome: 'Meus investidores (visão do responsável)',
      status: D.STATUS,
      chave: r => r.status,
      col: ['Investidor', 'Nome', 'Busca', 'Interesses', 'Atendimento', 'Status', 'Ações']
    },
    financiamentos: {
      nome: 'Financiamentos',
      status: D.FIN,
      chave: r => r.fin.status,
      col: ['Investidor', 'Nome', 'Entrada', 'Imóvel buscado', 'Fila do correspondente', 'Status', 'Ações']
    },
    captacao: {
      nome: 'Novos imóveis – captação',
      status: D.CAP,
      chave: r => r.cap.status,
      col: ['Investidor', 'Nome', 'Imóvel do cliente', 'Compra desejada', 'Captador', 'Status', 'Ações']
    }
  };
  const ativo = r => !['inativo', 'compra'].includes(r.status);
  const bot = (r, txt, act, ico, permitido = true, motivo = '', destaque = '') =>
    UI.gb({
      txt,
      act: 'inv-' + act,
      ico,
      id: r.id,
      prim: act === 'abrir',
      motivo: permitido ? '' : motivo || 'Ação indisponível neste status.',
      destaque: permitido ? destaque : ''
    });
  const historico = r => bot(r, 'Histórico', 'hist', '🕘');
  const ofertas = r => r.oportunidades || [];
  const qtdOfertas = r => (ofertas(r).length === 1 ? '1 imóvel ofertado' : ofertas(r).length + ' imóveis ofertados');
  const descOferta = x => [x.tipo, x.cidade, x.finalidade, x.valor, x.em].filter(Boolean).join(' · ');
  // Espera a ADM: novo com a Rede Love Sale ou com o prazo de 24 h vencido.
  const esperaAdm = r => r.status === 'novo' && (r.responsavel?.tipo === 'ADM' || API.atrasado(r));
  // naFicha: dentro da ficha o botão "Abrir" não faz sentido
  const acoes = (r, tipo, naFicha = false) => {
    const abrir = naFicha ? '' : bot(r, 'Abrir', 'abrir', '📂'),
      a = ativo(r),
      zap = bot(r, 'Zap', 'zap', '💬', !!r.d.whatsapp, 'WhatsApp não cadastrado.');
    const iniciar = (txt, destaque) =>
      bot(r, txt, 'iniciar', '▶', a && r.status === 'novo', 'O atendimento já foi iniciado ou terminou.', destaque);
    if (tipo === 'financiamentos') {
      const naFila = API.consultaAberta(r);
      return (
        abrir +
        bot(r, 'Simular', 'simular', '🧮', a && ['simulacao', 'negado'].includes(r.fin.status), 'Aguarde um novo pedido.') +
        bot(
          r,
          'Banco',
          'banco',
          '🏦',
          a && r.fin.status === 'simulacao' && !!r.fin.simulacao && r.d.autorizou_consulta && !naFila,
          naFila ? 'A pré-análise já está na fila do correspondente.' : 'Exige simulação e autorização registrada do investidor.',
          'Opcional: encaminhe a pré-análise ao correspondente bancário.'
        ) +
        bot(r, 'Resultado', 'resultado', '✅', a && (r.fin.status === 'analise' || (r.fin.status === 'simulacao' && !!r.fin.simulacao)),
          'Registre a simulação antes do resultado.') +
        historico(r)
      );
    }
    if (tipo === 'captacao')
      return (
        abrir +
        zap +
        bot(r, 'Captador', 'captador', '👤', a && ['contato', 'visita'].includes(r.cap.status), 'A captação já terminou.') +
        bot(
          r,
          'Agendar',
          'agendar',
          '📅',
          a && r.cap.status === 'contato',
          'A visita já foi agendada ou o atendimento terminou.',
          'Esta ação é do captador: agende a visita.'
        ) +
        bot(r, 'Captar', 'captar', '🏷', a && r.cap.status === 'visita', 'Agende a visita antes.', 'Esta ação é do captador: registre o imóvel captado.') +
        historico(r)
      );
    // Visão restrita do responsável (Corretor/Líder/Rede): um botão para cada ação do atendimento.
    if (tipo === 'responsavel') {
      const atendendo = r.status === 'atendimento';
      const bloqueio = !a
        ? 'O atendimento já terminou.'
        : r.status === 'novo' ? 'Inicie o atendimento primeiro.' : 'O investidor já está aguardando. Oferte um novo imóvel para retomar o atendimento.';
      return (
        abrir +
        zap +
        iniciar('Iniciar', 'Esta ação é sua, responsável: inicie o atendimento em até 24 horas.') +
        bot(r, 'Ofertar imóvel', 'ofertar', '🏠', atendendo || r.status === 'aguardando', bloqueio,
          atendendo && !ofertas(r).length ? 'Esta ação é sua, responsável: oferte o primeiro imóvel.' : '') +
        bot(r, 'Aguardar imóvel', 'aguardar', '⏳', atendendo, bloqueio) +
        bot(r, 'Registrar compra', 'compra', '✅', atendendo, bloqueio)
      );
    }
    const rede = r.responsavel?.tipo === 'ADM';
    return (
      abrir +
      zap +
      bot(
        r,
        'Realocar',
        'corretor',
        '👤',
        a && ['novo', 'atendimento', 'aguardando'].includes(r.status),
        'O atendimento não permite realocação.',
        !esperaAdm(r)
          ? ''
          : rede
            ? 'Esta ação é sua, ADM/Armando: atenda pela Rede ou realoque a um Corretor ou Líder.'
            : 'Esta ação é sua, ADM: o prazo de 24 h passou, realoque o responsável.'
      ) +
      (rede && r.status === 'novo' ? iniciar('Atender', '') : '') +
      ((naFicha && r.status !== 'inativo') || r.status === 'novo' ? bot(r, 'Desativar', 'desativar', '🚫') : '') +
      (naFicha || r.status !== 'novo' ? historico(r) : '')
    );
  };
  // Padrão do grid único (Advogados/Fotógrafos): sem pulso, sem cinza, ação feita em azul médio.
  const acoesInvestidor = (r, naFicha = false) => {
    const a = ativo(r), rede = r.responsavel?.tipo === 'ADM';
    const podeRealocar = a && ['novo', 'atendimento', 'aguardando'].includes(r.status);
    const motivoRealocar = a ? 'O atendimento não permite realocação.' : 'O atendimento já terminou.';
    const podeAtender = r.status === 'novo' && rede;
    const motivoAtender = r.status !== 'novo' ? 'O atendimento já foi iniciado.'
      : 'O atendimento está com ' + (r.responsavel?.nome || 'outro responsável') + '. Use Realocar ou acompanhe pela ficha.';
    const voltar = r.status === 'inativo' ? { txt: 'Reabrir', act: 'reabrir', ico: '↩️' }
      : { txt: 'Desativar', act: 'desativar', ico: '🚫' };
    const feito = {
      realocar: r.responsavel?.tipo !== 'ADM',
      atender: r.status !== 'novo' || !!r.inicioEm,
      reabrir: (r.hist || []).some(h => /reaberto/i.test(h[1] || ''))
    };
    const b = (ico, txt, act, motivo = '', jaFeito = false, extra = {}) => UI.gb({ ico, txt, act: 'inv-' + act,
      id: r.id, motivo, aviso: true, feito: jaFeito, ...extra });
    return '<div class="inv-acoes">' +
      (naFicha ? '' : b('📂', 'Abrir', 'abrir', '', false, { prim: true })) +
      b('💬', 'Zap', 'zap', r.d.whatsapp ? '' : 'WhatsApp não cadastrado.') +
      b('🏦', 'Ver bancários', 'bancarios') +
      b('▶', 'Atender', 'iniciar', podeAtender ? '' : motivoAtender, feito.atender) +
      b('👤', 'Realocar', 'corretor', podeRealocar ? '' : motivoRealocar, feito.realocar) +
      b(voltar.ico, voltar.txt, voltar.act, '', r.status === 'inativo' ? feito.reabrir : false) +
      b('🕘', 'Histórico', 'hist') +
      '</div>';
  };
  const tipoResp = D.tipoResponsavel;
  // Código de origem (LID-0001/CRT-0001) não pode quebrar no hífen; o resto do texto quebra entre palavras.
  const origemHtml = txt => esc(txt || '').replace(/((?:LID|CRT)-\d+)/g, '<span class="tel">$1</span>');
  const interessesTxt = d => API.interesses(d).map(k => D.INTERESSES[k].txt);
  const filtroValor = (r, s) => {
    const t = String(s || '')
        .trim()
        .toLowerCase(),
      n = LS.dig(t);
    return (
      !t ||
      [r.id, r.d.nome_completo, r.responsavel?.id, r.responsavel?.nome, ...D.regioesCompra(r.d)].some(v => String(v || '').toLowerCase().includes(t)) ||
      (n && LS.dig(r.d.cpf).includes(n))
    );
  };
  const resumoLista = itens => {
    const l = itens || [];
    return (l[0] || '—') + (l.length > 1 ? ' · +' + (l.length - 1) : '');
  };
  const formaCurta = forma => ['À vista', 'Dinheiro + FGTS', 'Financiado'][D.formas.indexOf(forma)] || forma;
  const G = window.GradeInvestidores;
  const buscaCel = d => cel(resumoLista(d.tipos_imovel), [resumoLista(D.regioesCompra(d)), resumoLista(d.finalidades)].filter(x => x && x !== '—').join(' · '));
  const compraCel = d => cel(formasCurtas(d), [G.parceria(d), d.valor_dinheiro, resumoLista(G.interesses(d))].filter(x => x && x !== '—').join(' · '));
  const formasCurtas = d => resumoLista((d.formas_compra || []).map(formaCurta));
  const prazo = r =>
    r.status !== 'novo'
      ? [qtdOfertas(r), r.inicioEm ? 'Iniciado em ' + new Date(r.inicioEm).toLocaleString('pt-BR').slice(0, 17) : '']
      : API.atrasado(r)
        ? ['Passou de 24 h', 'Cód. 20 enviado à ADM']
        : ['Iniciar em ' + Math.max(1, Math.ceil((r.atribuidoEm + 24 * API.HORA - Date.now()) / API.HORA)) + ' h', 'Prazo de 24 h'];
  // Filtros de interesse (Grid 5 leilões, Grid 6 outro corretor, Grid 8 parceiros) + responsável simulado.
  const filtros = tipo => {
    if (!['investidores', 'responsavel'].includes(tipo)) return '';
    const e = E(),
      sel = (attr, rotulo, ops, v) =>
        '<label class="g-filtro"><select data-' + attr + '="1" aria-label="' + esc(rotulo) + '">' +
        ops.map(([k, t]) => '<option value="' + esc(k) + '"' + (v === k ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
    const interesse = sel('inv-interesse', 'Filtrar por interesse', [['', 'Todos os interesses'], ...Object.entries(D.INTERESSES).map(([k, x]) => [k, x.txt])],
      e.interesse || '');
    if (tipo !== 'responsavel') return interesse;
    const pessoas = [['', 'Todos os responsáveis'], [D.REDE.id, D.REDE.nome], ...API.candidatos().map(c => [c.id, tipoResp(c) + ' · ' + c.nome + ' · ' + c.id])];
    return sel('inv-ver-como', 'Ver como responsável', pessoas, verComo()) + interesse;
  };
  function grade(tipo, quadro, rota = tipo) {
    const c = cfg[tipo],
      todos = lista(tipo).filter(r => !quadro || API.grupoCadastro(r) === quadro),
      e = E(),
      int = ['investidores', 'responsavel'].includes(tipo) ? e.interesse || '' : '';
    const pendentes = quadro === 'pendentes';
    const cadastrados = quadro === 'cadastrados';
    const producao = pendentes || cadastrados;
    const grupo = ADM.gruposCadastro[quadro];
    const opcoes = producao
      ? pendentes ? [...D.ESTACOES_PENDENTES, D.FILTRO_ATRASADOS] : D.ESTACOES_CADASTRADOS
      : [{ v: 'todos', txt: 'Todos' }, ...[...new Set(todos.map(c.chave))].map(v => ({ v, txt: c.status[v]?.txt || v }))];
    const aba = opcoes.find(a => a.v === e.aba[rota]) || opcoes[0];
    const agora = Date.now();
    const chave = producao ? r => API.estacaoAdm(r, agora) : c.chave;
    const list = todos.filter(
      r => (aba.v === 'todos' || chave(r) === aba.v) && filtroValor(r, e.busca) && (!int || API.interesses(r.d).includes(int))
    );
    const paginaAtual = Math.min(e.pag?.[rota] || 1, Math.max(1, Math.ceil(list.length / 20)));
    const linhas = list.slice((paginaAtual - 1) * 20, paginaAtual * 20).map(r => {
      const d = r.d;
      let campos =
        UI.cel('<span class="cod">' + esc(r.id) + '</span>', tipo === 'financiamentos' ? esc(LS.mascarar('cpf', d.cpf)) : '') +
        UI.cel('<span class="nm">' + esc(d.nome_completo) + '</span>', esc(resumoLista(d.cidades_investimento)));
      if (tipo === 'investidores')
        campos +=
          buscaCel(d) +
          compraCel(d) +
          // Nos cadastrados importa o andamento; a origem do roteamento continua na ficha.
          UI.cel(esc(r.responsavel?.nome || '—'), esc(tipoResp(r.responsavel) + ' · ') +
            (cadastrados ? esc(qtdOfertas(r)) : origemHtml(r.origem_roteamento)));
      else if (tipo === 'responsavel')
        campos +=
          cel(resumoLista(d.tipos_imovel), resumoLista(D.regioesCompra(d))) +
          cel(resumoLista(interessesTxt(d)), formasCurtas(d)) +
          cel(...prazo(r));
      else if (tipo === 'financiamentos') {
        const q = API.consultaDe(r);
        campos +=
          cel(d.valor_dinheiro, d.valor_fgts || 'FGTS não informado') +
          cel(resumoLista(d.tipos_imovel), resumoLista(D.regioesCompra(d))) +
          cel(q ? q.id : d.autorizou_consulta ? 'Sem pedido na fila' : 'Sem autorização', q ? q.status.toUpperCase() : 'Pré-análise');
      } else
        campos +=
          cel(r.cap.tipo || 'A informar', r.cap.motivo || r.cap.endereco || 'No primeiro contato') +
          cel(resumoLista(d.tipos_imovel), d.valor_dinheiro) +
          cel(API.captadorDe(r).nome, r.cap.captador ? 'Captador alocado' : 'Responsável do investidor');
      // Cód. 4 (PARABÉNS) e Cód. 5 enviados na conclusão aparecem como indicador da coluna de status.
      const st = tipo === 'investidores' ? seloClicavel(r)
        : tipo === 'responsavel' && r.status === 'novo' ? UI.selo('NOVO PARA VOCÊ', 'azul') : selo(c.status, c.chave(r));
      return '<tr>' + campos + UI.cel(st, tipo === 'investidores' ? '❤️ Cód. 4 · Cód. 5' : '') + '<td class="acoes">' + acoes(r, tipo) + '</td></tr>';
    });
    const abas = opcoes.map(a => ({ ...a, n: a.v === 'todos' ? todos.length : todos.filter(r => chave(r) === a.v).length, on: a === aba }));
    const pag =
      list.length > 20
        ? '<div class="linha"><button class="btn contorno" data-act="inv-pagina" data-v="' +
          (paginaAtual - 1) +
          '"' +
          (paginaAtual <= 1 ? ' disabled' : '') +
          '>Anterior</button><span>Página ' +
          paginaAtual +
          ' de ' +
          Math.ceil(list.length / 20) +
          '</span><button class="btn contorno" data-act="inv-pagina" data-v="' +
          (paginaAtual + 1) +
          '"' +
          (paginaAtual * 20 >= list.length ? ' disabled' : '') +
          '>Próxima</button></div>'
        : '';
    const gradeHtml = ADM.grade({
      titulo: grupo?.nome || c.nome,
      desc: grupo?.desc || 'A linha mais nova fica no topo.',
      busca: e.busca,
      buscaPh: producao ? 'Buscar por nome, código, CPF ou cidade' : 'Buscar por nome, código, CPF, cidade ou responsável',
      abas,
      navegacao: producao ? ADM.linhaProducao(pendentes ? abas.slice(0, -1) : abas, { filtros: pendentes ? abas.slice(-1) : [] }) : '',
      filtro: filtros(tipo),
      gpadT: (producao ? aba.txt : c.nome).toUpperCase() + (tipo === 'responsavel' ? ' · SIMULAÇÃO RESTRITA' : ' (ADM)'),
      colunas: cadastrados ? c.col.map(x => (x === 'Responsável' ? 'Responsável e imóveis' : x)) : c.col,
      linhas,
      rodape: pag
    });
    if (tipo === 'responsavel') return '<div class="inv-responsavel">' + gradeHtml + '</div>';
    return producao ? '<div class="inv-cadastrados' + (cadastrados ? ' inv-acompanhamento' : '') + '">' + gradeHtml + '</div>' : gradeHtml;
  }
  // ---------- grid único dos investidores (todos os status no mesmo grid) ----------
  const FILTROS_INV = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const GRUPO_INV = { novo: 'pendentes', atrasado: 'pendentes', atendimento: 'cadastrados',
    aguardando: 'cadastrados', compra: 'cadastrados', inativo: 'recusados' };
  function filtroInv(rota) {
    const chave = rota || 'investidores';
    const salvo = GRUPO_INV[E().aba[chave]] || E().aba[chave];
    const inicial = ['pendentes', 'cadastrados', 'recusados'].includes(rota) ? rota : 'todos';
    return FILTROS_INV.find(f => f.v === (salvo || inicial)) || FILTROS_INV[0];
  }
  const linhaParcial = r => '<tr class="adm-preenchendo">' +
    UI.cel('<span class="cod">' + esc(r.codigo || '—') + '</span>', esc(G.etapa(r))) +
    UI.cel('<span class="nm">' + esc(r.d.nome_completo) + '</span>', esc(resumoLista(r.d.cidades_investimento))) +
    buscaCel(r.d) +
    compraCel(r.d) +
    UI.cel(esc(r.responsavel.nome), esc(tipoResp(r.responsavel) + ' · ') + origemHtml(r.origem_roteamento)) +
    UI.cel(UI.selo('PREENCHENDO CADASTRO', 'amarelo'), 'ainda não enviado') +
    '<td class="acoes"><div class="inv-acoes">' + G.botaoOpcoes(r) + '</div></td></tr>';
  function gradeInvestidores(rota) {
    const e = E(), sel = filtroInv(rota), todos = API.lista();
    // Quem ainda está preenchendo já aparece com as opções de investimento (Roberto, 22/12/2026).
    const parciais = API.emPreenchimento();
    const inicio = ADM.preenchendo('investidores', { busca: e.busca, colunas: cfg.investidores.col.length, separado: true, fora: parciais.map(r => r.codigo) });
    const contadas = FILTROS_INV.map(f => ({ ...f, on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + parciais.length + inicio.n : f.v === 'preenchendo' ? parciais.length + inicio.n : todos.filter(r => API.grupoCadastro(r) === f.v).length }));
    const int = e.interesse || '';
    // Agrupado por status e FIFO dentro do status (16/12/2026).
    const list = ADM.ordenarCadastros(todos.filter(r => (sel.v === 'todos' || API.grupoCadastro(r) === sel.v) &&
      filtroValor(r, e.busca) && (!int || API.interesses(r.d).includes(int))), { grupo: r => API.grupoCadastro(r) });
    if (['todos', 'preenchendo'].includes(sel.v))
      list.unshift(...parciais.filter(r => (!int || API.interesses(r.d).includes(int)) && filtroValor(r, e.busca)));
    const paginaAtual = Math.min(e.pag?.[rota || 'investidores'] || 1, Math.max(1, Math.ceil(list.length / 20)));
    const linhas = list.slice((paginaAtual - 1) * 20, paginaAtual * 20).map(r => {
      const d = r.d;
      if (r.parcial) return linhaParcial(r);
      const campos = UI.cel('<span class="cod">' + esc(r.id) + '</span>') +
        UI.cel('<span class="nm">' + esc(d.nome_completo) + '</span>', esc(resumoLista(d.cidades_investimento))) +
        buscaCel(d) +
        compraCel(d) +
        UI.cel(esc(r.responsavel?.nome || '—'), esc(tipoResp(r.responsavel) + ' · ') +
          (r.status === 'novo'
            ? origemHtml(r.origem_roteamento)
            : esc(qtdOfertas(r))));
      return '<tr>' + campos + UI.cel(seloClicavel(r), '❤️ Cód. 4 · Cód. 5') +
        '<td class="acoes">' + acoesInvestidor(r) + '</td></tr>';
    });
    if (!int && ['todos', 'preenchendo'].includes(sel.v) && paginaAtual * 20 >= list.length) linhas.push(...inicio.linhas);
    const pag = list.length > 20
      ? '<div class="linha"><button class="btn contorno" data-act="inv-pagina" data-v="' + (paginaAtual - 1) + '"' +
        (paginaAtual <= 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' + paginaAtual + ' de ' +
        Math.ceil(list.length / 20) + '</span><button class="btn contorno" data-act="inv-pagina" data-v="' +
        (paginaAtual + 1) + '"' + (paginaAtual * 20 >= list.length ? ' disabled' : '') + '>Próxima</button></div>'
      : '';
    return shell([{ txt: 'Todos os investidores' }], '<div class="inv-cadastrados inv-grid">' + ADM.grade({
      titulo: 'Investidores de Leilão',
      desc: 'Todos os investidores no mesmo grid, com o responsável e o andamento do atendimento. Quem ainda está preenchendo aparece com as opções já escolhidas. Filtre por grupo ou busque por nome, código, CPF ou cidade.',
      busca: e.busca, buscaPh: 'Buscar por nome, código, CPF ou cidade',
      filtro: filtros('investidores'),
      abas: contadas,
      gpadT: 'INVESTIDORES · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
      colunas: cfg.investidores.col,
      linhas, rodape: pag
    }) + '</div>', rota ? MOD.codigo : '');
  }
  // Bancários sempre mascarados (Setor Financeiro fora de escopo · ROLES §1).
  const valorFicha = (f, d) => {
    if (f.id === 'conta') return d.conta ? esc(LS.mascarar('conta', d.conta)) : UI.valor(f, '', d);
    if (f.id === 'agencia') return UI.valor(f, d[f.id] ? '••••' : '', d);
    if (f.id === 'cpf_cnpj_favorecido') {
      const mascara = LS.mascarar('doc', d[f.id]);
      return UI.valor(f, mascara === d[f.id] && mascara ? '••••' : mascara, d);
    }
    if (f.id === 'pix') return d.pix ? '<span class="fc-opcional">Chave cadastrada (mascarada)</span>' : UI.valor(f, '', d);
    return ADM.valorFicha(f, d);
  };
  // restrita = visão do responsável (sem CPF, sem bancários e sem dados de crédito).
  function ficha(r, restrita = false) {
    const d = r.d;
    const etapas = D.etapas
      .map((e, i) => ({
        titulo: e.titulo + (i === D.OPCIONAL ? ' (opcional)' : ''),
        tag: ADM.tag(i === D.OPCIONAL && d.bancarios_opcao !== 'preencher' ? 'Não informado (opcional)' : 'Completa ✓'),
        restrito: i === D.OPCIONAL ? 'Dados bancários salvos e mascarados (LGPD). Não há fluxo do Setor Financeiro neste módulo.' : '',
        secoes: e.secoes.map(s => ({
          t: s.titulo,
          campos: s.campos
            .filter(f => LS.campos.visivel(f, d) && f.resumo !== false && f.tipo !== 'info' && (i !== D.OPCIONAL || d.bancarios_opcao === 'preencher'))
            .filter(f => !restrita || !['cpf', 'data_nascimento'].includes(f.id))
            .map(f => ({ l: f.l, v: valorFicha(f, d), largo: (f.span || 1) > 1 }))
        }))
      }))
      .filter((_, i) => !restrita || i !== D.OPCIONAL);
    const ind = d.indicador_codigo ? LS.roles.resolver(d.indicador_codigo) : null;
    const resp = r.responsavel || D.REDE;
    // Bloco de atendimento: não é etapa do cadastro, por isso não entra na numeração nem na barra.
    etapas.unshift({
      avulsa: 'ATENDIMENTO',
      titulo: 'Roteamento e responsável',
      tag: ADM.tag(r.inicioEm ? 'Em atendimento' : API.atrasado(r) ? 'Passou de 24 h' : 'Aguardando início'),
      secoes: [
        {
          t: 'ROTEAMENTO (ROLES-E-INTEGRACOES §5.1)',
          campos: [
            { l: 'Responsável', v: esc(resp.nome + ' · ' + resp.id + ' · ' + tipoResp(resp)), largo: true },
            { l: 'Origem do roteamento', v: esc(r.origem_roteamento || '—'), largo: true },
            // Tela interna: o código do indicador vira nome aqui (na tela pública só aparece o código).
            {
              l: 'Indicador (código)',
              v: esc(d.indicador_codigo ? d.indicador_codigo + (ind ? ' · ' + ind.nome + ' · ' + ind.status : ' · não encontrado') : '—')
            },
            { l: 'Interesses', v: esc(interessesTxt(d).join(' · ') || '—'), largo: true },
            ...(r.cap ? [{ l: 'Captação', v: esc((r.cap.motivo || '') + ' · captador ' + API.captadorDe(r).nome), largo: true }] : []),
            ...(!restrita && r.fin
              ? [{
                l: 'Pré-análise de crédito',
                v: esc(r.fin.consultaId ? r.fin.consultaId + ' · ' + (API.consultaDe(r)?.status || '') : 'Sem pedido na fila'),
                largo: true
              }]
              : [])
          ]
        },
        {
          t: 'IMÓVEIS OFERTADOS (' + ofertas(r).length + ')',
          campos: ofertas(r).length
            ? ofertas(r).map(x => ({ l: x.codigo + (x.codigo === r.imovel_comprado ? ' · comprado' : ''), v: esc(descOferta(x)), largo: true }))
            : [{ l: 'Imóveis', v: 'Nenhum imóvel ofertado ainda.', largo: true }]
        },
        ...(r.imovel_comprado ? [{ t: 'COMPRA REALIZADA', campos: [{ l: 'Código do imóvel', v: esc(r.imovel_comprado) }] }] : [])
      ]
    });
    const extras = () => {
      if (restrita) return '';
      return r.cap ? bot(r, 'Não captado', 'nao-captar', '✕', ativo(r) && ['contato', 'visita'].includes(r.cap.status)) : '';
    };
    return ADM.ficha({
      aceites: restrita ? null : { campos: D.aceites, d },
      nome: d.nome_completo,
      linha: r.id + (restrita ? '' : ' · ' + ADM.identificacaoFicha('cpf', d.cpf)) +
        ' · ' + resumoLista(D.regioesCompra(d)) + ' · responsável ' + resp.nome,
      selo: restrita ? selo(D.STATUS, r.status) : seloClicavel(r),
      acoes: (restrita ? acoes(r, 'responsavel', true) : acoesInvestidor(r, true)) + extras(),
      consulta: restrita ? null : { api: API, id: r.id, documentos: false },
      prog: { pct: 100, passos: D.etapas.filter((_, i) => !restrita || i !== D.OPCIONAL).map(e => ({ nome: e.nome, estado: 'ok' })) },
      etapas,
      historico: restrita ? [] : r.hist.slice().reverse()
    });
  }
  const lembrete = () => {
    A.verificarPrazos();
    const l = API.lista();
    API.lembrarAdm(
      'ADM interna',
      l
        .filter(esperaAdm)
        .map(r =>
          r.id + ' · ' + r.d.nome_completo + ': ' +
          (API.atrasado(r) ? 'passou de 24 h sem atendimento (' + r.responsavel.nome + ')' : 'Rede Love Sale: atender ou realocar')
        )
    );
    API.lembrarAdm(
      'ADM Financiamentos',
      l
        .filter(r => ativo(r) && r.fin?.status === 'simulacao')
        .map(
          r =>
            r.id +
            ' · ' +
            r.d.nome_completo +
            ': ' +
            (r.fin.consultaId ? 'pré-análise ' + r.fin.consultaId + ' na fila do correspondente'
              : !r.fin.simulacao ? 'registrar simulação' : 'registrar o resultado do crédito (correspondente opcional)')
        )
    );
    API.lembrarAdm(
      'ADM Novos Imóveis',
      l.filter(r => ativo(r) && r.cap?.status === 'contato').map(r => r.id + ' · ' + r.d.nome_completo + ': agendar captação')
    );
  };
  ADM.registrar({
    ...MOD,
    icone: 'leilao',
    lembrete,
    existe: id => !!get(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Investidores de Leilão · texto provisório',
    dependencias: [
      { rota: 'financiamentos',
        pendencias: () => API.lista().filter(r => ativo(r) && r.fin?.status === 'simulacao' &&
          (!r.fin.simulacao || (r.d.autorizou_consulta && !API.consultaAberta(r)))).length,
        tit: cfg.financiamentos.nome, icone: 'dinheiro', linha: () => ADM.totalRegistros(lista('financiamentos').length),
        destino: 'Setor de Crédito Imobiliário / Financiamentos (integrado aos Correspondentes Bancários), fora do módulo de Cadastros.',
        motivo: 'reúne investidores que marcaram compra financiada sem crédito aprovado. ' +
          'Não é uma etapa de aprovação de cadastro, mas ficou aqui provisoriamente para validar o encaminhamento automático à pré-análise de crédito.' },
      { rota: 'captacao',
        pendencias: () => API.lista().filter(r => ativo(r) && ['contato', 'visita'].includes(r.cap?.status)).length,
        tit: cfg.captacao.nome, icone: 'documento', linha: () => ADM.totalRegistros(lista('captacao').length),
        destino: 'Setor de Captação de Imóveis e Área de Trabalho do Corretor / Líder captador (módulo de Imóveis, outra equipe).',
        motivo: 'lista investidores que informaram ter imóvel para vender ou precisar vender antes de comprar. ' +
          'Não faz parte do cadastro em si, mas foi mantido aqui para testar a vinculação automática ao responsável ou a alocação de um captador.' },
      { rota: 'responsavel',
        pendencias: () => API.lista().filter(r => r.status === 'novo' && !esperaAdm(r)).length, ficha: 'resp-ficha', tit: cfg.responsavel.nome, icone: 'pessoa',
        linha: () => ADM.totalRegistros(lista('responsavel').length),
        destino: 'Área de Trabalho do Corretor e do Líder de Vendas (CRM comercial, desenvolvido por outra equipe).',
        motivo: 'simula a visão restrita (sem CPF nem dados bancários) de quem recebeu o investidor por indicação (?ref=) ou realocação da Rede Love Sale, ' +
          'permitindo testar o início em 24 h, a oferta de imóveis, a espera e a compra enquanto a Área de Trabalho definitiva não existe.' }
    ],
    grid: r => [API.grupoCadastro(r), API.estacaoAdm(r, Date.now())],
    situacao: r => [D.STATUS[r.status].txt, D.STATUS[r.status].cor],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota || rota === 'investidores') return ['inv-grid', MOD.nome, gradeInvestidores('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) {
        const { nome } = ADM.gruposCadastro[rota];
        return ['inv-grid', nome, gradeInvestidores(rota)];
      }
      if (Object.hasOwn(cfg, rota)) return ['inv-' + rota, cfg[rota].nome, shell([{ txt: cfg[rota].nome }], grade(rota))];
      if (rota.startsWith('ficha/') || rota.startsWith('resp-ficha/')) {
        const r = get(rota.split('/')[1]),
          restrita = rota.startsWith('resp-ficha/');
        if (r)
          return [
            'inv-ficha-' + r.id,
            'Ficha ' + r.id,
            shell(
              [{ txt: restrita ? 'Ficha (visão do responsável)' : 'Ficha do investidor' }],
              ficha(r, restrita),
              base + (restrita ? 'responsavel' : API.grupoCadastro(r))
            )
          ];
      }
      if (rota === 'mensagens')
        return ['inv-mensagens', 'Mensagens', ADM.telaMensagens(MOD, msgs(), categorias, () => API.marcarLidas(m => m.para.startsWith('ADM')))];
      if (rota === 'mensagens-padrao')
        return [
          'inv-mensagens-padrao',
          'Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({
              itens: D.MENSAGENS.map(m => ({ ...m, quando: m.sugestao ? 'Sugestão não confirmada' : m.titulo })),
              sel: E().msgPadrao,
              previa: m => ADM.previaMensagem(m.titulo, m.texto, m.id)
            })
          )
        ];
      return null;
    }
  });
  const executar = ret => {
    if (!ret.ok) {
      LS.toast(ret.erro);
      return false;
    }
    LS.render();
    LS.toast('Registro atualizado (simulação).');
    return true;
  };
  const bind = (act, fn) =>
    LS.acao('inv-' + act, el => {
      const r = get(el.dataset.id);
      if (r) fn(r);
    });
  bind('bancarios', r => {
    const ir = () => document.getElementById('fc-et-' + D.OPCIONAL)?.scrollIntoView({ block: 'start' });
    if (LS.rota() === MOD.codigo + '/ficha/' + r.id) {
      ir();
      return;
    }
    LS.ir(MOD.codigo + '/ficha/' + r.id, ir);
  });
  const form = (titulo, campos, fn, botao = 'Registrar', topo = '') => {
    const C = LS.campos,
      d = {},
      // cada campo: [chave, rótulo, opções (lista) ou null, obrigatório, { mask, ph… }]
      defs = campos.map(([k, l, op, req = true, extra = {}]) => ({ id: 'inv_' + k, l, tipo: op ? 'select' : 'texto', opcoes: op, req, span: 3, ...extra }));
    let erros = {};
    const camposHtml = () => C.secao({ titulo: 'PARTE 1 · INFORMAÇÕES', sub: 'Preencha os campos abaixo.', campos: defs }, d, erros);
    const painel = () => document.querySelector('#modal:not([hidden]) #inv-form-campos');
    C.definir(defs);
    C.ligar(
      () => (painel() ? d : null),
      (id, redesenhar) => {
        if (id) delete erros[id];
        if (redesenhar && painel()) painel().innerHTML = camposHtml();
      }
    );
    LS.modal({
      titulo,
      corpo: topo + '<p class="mp">Use somente dados fictícios. Nenhuma operação externa será executada.</p><div id="inv-form-campos">' + camposHtml() + '</div>',
      botoes: [
        {
          txt: botao,
          cls: 'azul',
          fn: () => {
            erros = C.validar(defs, d);
            if (Object.keys(erros).length) {
              painel().innerHTML = camposHtml();
              return false;
            }
            return executar(fn(Object.fromEntries(campos.map(([k]) => [k, String(d['inv_' + k] || '').trim()]))));
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  };
  bind('abrir', r => LS.ir(base + (LS.rota().endsWith('/responsavel') || LS.rota().includes('resp-ficha/') ? 'resp-ficha/' : 'ficha/') + r.id));
  bind('iniciar', r => executar(A.iniciarAtendimento(r.id)));
  bind('hist', r =>
    LS.modal({
      titulo: 'Histórico · ' + r.id,
      corpo:
        '<ul class="hist">' +
        r.hist
          .slice()
          .reverse()
          .map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>')
          .join('') +
        '</ul>'
    })
  );
  bind('status', r => {
    // O motivo da desativação fica no próprio registro do histórico.
    const inativacao = r.status === 'inativo' && r.hist.findLast(([, texto]) => texto.includes('desativado'));
    const [em, evento] = inativacao || r.hist.at(-1) || [];
    const [autor, motivo] = String(evento || '').split(' · Motivo: ');
    LS.modal({ titulo: D.STATUS[r.status].txt + ' · ' + r.id, corpo: '<p class="mp">' + esc(D.STATUS_ADM[r.status]) + '</p>' +
      (motivo ? '<p><b>Motivo</b><br>' + esc(motivo) + '</p>' : '') +
      '<p><b>Registro</b> ' + esc(autor || '—') + '<br><b>Em</b> ' + esc(em || '—') + '</p>' });
  });
  bind('zap', r => ADM.zap({
    api: API,
    nome: r.d.nome_completo, cod: r.id, papel: 'Investidor de Leilão',
    tel: r.d.whatsapp, email: r.d.email, selo: selo(D.STATUS, r.status)
  }));
  // Escolha de responsável/captador: Rede Love Sale (Armando) ou Corretor ATIVO / Líder VERIFICADO compatível.
  const escolherPessoa = ({ titulo, texto, atual, botao, permitirSeguir = false, fn, depois }) => {
    const op = (v, nome, sub, marcado) =>
      '<label class="opt lider-op"><input type="radio" name="inv-resp" value="' + esc(v) + '"' + (marcado ? ' checked' : '') + '> <span><b>' + esc(nome) +
      '</b><small>' + esc(sub) + '</small></span></label>';
    return (r, lista) =>
      LS.modal({
        titulo,
        corpo:
          '<p class="mp">' + esc(texto(r)) + '</p><div class="lider-lista">' +
          (permitirSeguir ? op('', 'Seguir o responsável do investidor', (r.responsavel?.nome || '') + ' · ' + (r.responsavel?.id || ''), !atual(r)) : '') +
          op(D.REDE.id, D.REDE.nome, 'Rede Love Sale · atende diretamente, sem prazo de realocação', atual(r) === D.REDE.id) +
          lista
            .map(c =>
              op(
                c.id,
                c.nome,
                tipoResp(c) + ' · ' + c.id + ' · ' + c.cidade + (c.leilao ? ' · investimento/leilões' : '') +
                  (API.atende(c, r) ? ' · atende as cidades do investidor' : ''),
                atual(r) === c.id
              )
            )
            .join('') +
          '</div><div class="erro" id="inv-resp-erro" hidden></div>',
        botoes: [
          {
            txt: botao,
            cls: 'azul',
            fn: () => {
              const escolha = document.querySelector('input[name="inv-resp"]:checked');
              if (!escolha) {
                const e = document.getElementById('inv-resp-erro');
                e.hidden = false;
                e.textContent = 'Selecione uma opção.';
                return false;
              }
              const ret = fn(r, escolha.value);
              if (!executar(ret)) return false;
              depois(ret.r);
              return true;
            }
          },
          { txt: 'Cancelar', cls: 'contorno' }
        ]
      });
  };
  bind('corretor', r =>
    escolherPessoa({
      titulo: 'Responsável pelo investidor',
      texto: x => 'Mantenha ' + x.d.nome_completo + ' com a Rede Love Sale ou realoque para um Corretor ATIVO ou Líder verificado. ' +
        'Primeiro os compatíveis (cidades da busca + investimento/leilões). Origem: ' + (x.origem_roteamento || '—') + '.',
      atual: x => x.responsavel?.id,
      botao: 'Confirmar responsável',
      fn: (x, v) => A.atribuir(x.id, v),
      depois: x => ADM.destino({ nome: cfg.responsavel.nome, rota: base + 'resp-ficha/' + x.id, simulado: true,
        detalhe: 'O atendimento foi encaminhado para ' + x.responsavel.nome + '.' })
    })(r, API.responsaveisPara(r))
  );
  bind('captador', r =>
    escolherPessoa({
      titulo: 'Captador do imóvel do investidor',
      texto: x => 'Sem captador próprio, a captação segue o responsável do investidor. Você pode alocar um Corretor ou Líder captador da cidade.',
      atual: x => x.cap?.captador?.id || '',
      botao: 'Confirmar captador',
      permitirSeguir: true,
      fn: (x, v) => A.atribuirCaptador(x.id, v),
      depois: x => ADM.destinoDependencia(base + 'captacao', 'O responsável pela captação foi definido. Continue na fila de captação.', x.id)
    })(r, API.responsaveisPara(r))
  );
  bind('simular', r =>
    form(
      'Registrar simulação de financiamento',
      [
        ['valor', 'Valor simulado', null, true, { mask: 'moeda' }],
        ['prazo', 'Prazo (meses)', null, true, { mask: 'num', ph: '360' }],
        ['parcela', 'Parcela', null, true, { mask: 'moeda' }]
      ],
      v => A.simular(r.id, v)
    )
  );
  bind('banco', r => form('Registrar encaminhamento fictício', [['banco', 'Banco', D.BANCOS]], v => {
    const ret = A.banco(r.id, v.banco);
    const consulta = ret.ok && get(r.id).fin?.consultaId;
    if (consulta) ADM.destinoDependencia('correspondentes/consultas', 'A pré-análise de crédito foi encaminhada ao correspondente.', consulta);
    return ret;
  }));
  bind('resultado', r =>
    form(
      'Registrar resposta fictícia do banco',
      [
        ['status', 'Resultado', ['Aprovado', 'Negado']],
        ['valor', 'Valor aprovado (quando aplicável)', null, false, { mask: 'moeda' }]
      ],
      v => A.resultado(r.id, v.status === 'Aprovado', v.valor)
    )
  );
  bind('agendar', r =>
    form(
      'Agendar visita de captação',
      [
        ['tipo', 'Tipo de imóvel'],
        ['endereco', 'Endereço fictício'],
        ['data', 'Data e hora', null, true, { ph: 'DD/MM/AAAA 00:00' }]
      ],
      v => A.agendar(r.id, v)
    )
  );
  bind('captar', r => form('Registrar imóvel captado', [['codigo', 'Código fictício do imóvel']], v => A.captar(r.id, v.codigo)));
  bind('nao-captar', r => form('Registrar imóvel não captado', [['motivo', 'Motivo']], v => A.naoCaptar(r.id, v.motivo)));
  // Os imóveis já ofertados aparecem antes do formulário para não repetir a oferta.
  const listaOfertas = r =>
    '<p class="mp"><b>Imóveis já ofertados (' + ofertas(r).length + ')</b></p>' +
    (ofertas(r).length
      ? '<ul class="hist">' + ofertas(r).map(x => '<li><b>' + esc(x.codigo) + '</b> · ' + esc(descOferta(x)) + '</li>').join('') + '</ul>'
      : '<p class="mp">Nenhum imóvel ofertado ainda.</p>');
  bind('ofertar', r =>
    form(
      'Ofertar imóvel · ' + r.id,
      [
        ['codigo', 'Código do imóvel'],
        ['tipo', 'Tipo', r.d.tipos_imovel],
        ['cidade', 'Cidade', D.compraEmQualquerCidade(r.d) ? null : D.cidadesCompra(r.d)],
        ['finalidade', 'Finalidade', r.d.finalidades],
        ['valor', 'Valor do imóvel', null, true, { mask: 'moeda' }]
      ],
      v => A.oportunidade(r.id, v),
      'Ofertar imóvel',
      listaOfertas(r)
    )
  );
  bind('aguardar', r => executar(A.aguardarImovel(r.id)));
  bind('compra', r => form('Registrar compra · ' + r.id, [['codigo', 'Código do imóvel']], v => A.compra(r.id, v.codigo), 'Registrar compra'));
  bind('desativar', r => form('Desativar cadastro', [['motivo', 'Motivo da desativação']], v => A.desativar(r.id, v.motivo), 'Desativar'));
  bind('reabrir', r => form('Reabrir cadastro', [['motivo', 'Motivo da reabertura']], v => A.reabrir(r.id, v.motivo), 'Reabrir'));
  // Filtros da grade: interesse e "ver como" responsável.
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.dataset?.invInteresse) E().interesse = t.value;
    else if (t.dataset?.invVerComo) E().verComo = t.value;
    else return;
    LS.render();
  });
  LS.acao('inv-pagina', el => {
    const tipo = LS.rota().split('/').pop();
    E().pag = E().pag || {};
    E().pag[tipo] = Math.max(1, +el.dataset.v);
    LS.render();
  });
})();
