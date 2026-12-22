/* Corretores · Linha de Produção da ADM, fichas e mensagens.
   A grade preserva o mascaramento e as mudanças de cadastro passam por ApiCorretores.acoes. */
(() => {
  'use strict';
  const D = window.CorretoresDados,
    API = window.ApiCorretores,
    A = API.acoes,
    V = window.ValidacaoCorretores,
    UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc;
  const MOD = LS.modulos.obter('corretores'),
    E = () => ADM.estado(MOD.codigo),
    base = MOD.codigo + '/',
    get = id => API.obter(id);
  const categorias = ['CADASTRO', 'EQUIPE', 'AVISOS'];
  const msgs = () => API.mensagens().filter(m => m.para === 'ADM interna');
  const lerMsgs = () => API.marcarLidas(m => m.para === 'ADM interna');
  const shell = (resto, miolo, voltar = MOD.codigo) =>
    ADM.shell({ trilha: ADM.trilha(MOD, ...resto), voltar: { act: 'ir', v: voltar }, msgs: msgs().filter(m => !m.lida).length, miolo });
  // Quem ainda não enviou o básico só tem o e-mail, que aparece mascarado.
  const nome = r => r.d.nome_completo || LS.mascarar('email', r.d.email);
  const selo = r => UI.selo(D.ST[r.status]?.txt || r.status, D.ST[r.status]?.cor || 'cinza');
  const L = () => window.ApiLideres || null;
  const link = (r, act, txt, cls = 'cod-bt') => '<button type="button" class="' + cls + '" data-act="cr-' + act +
    '" data-id="' + esc(r.id) + '">' + esc(txt) + '</button>';
  // Consultas não pedem mais comprovante (11/12/2026). Só registros antigos que já têm anexo mostram o link.
  const comprovante = (r, tipo, arquivo) => (arquivo ? '<p><b>Anexo (registro antigo)</b> ' +
    link(r, 'ver-anexo-' + tipo, 'Abrir comprovante') + '</p>' : '');
  for (const [chave, arquivo] of Object.entries(D.EXEMPLOS_ADM)) {
    C.exemplos['cr_' + chave] = () => LS.asset('documentos-exemplo/' + arquivo);
  }

  // ---------- ações fixas da linha (padrão do grid único) ----------
  const bt = (r, ico, txt, act, motivo = '', feito = false) =>
    UI.gb({ ico, txt, act: 'cr-' + act, id: r.id, prim: act === 'abrir', motivo, aviso: true, feito });
  const zapBt = r => bt(r, '💬', 'Zap', 'zap', r.d.whatsapp ? '' : 'WhatsApp ainda não informado.');
  const acoesCrt = (r, naFicha = false) => {
    const st = r.status;
    const docs = D.DOCS.filter(k => r.d[k]);
    const docsOk = docs.length > 0 && API.docsAprovados(r);
    const p = API.promocao(r);
    const aposAprovar = ['escolher_lider', 'aguardando_lider', 'aprovado', 'completo', 'ativo', 'inativo'].includes(st);
    // SPC: a ADM registra o resultado direto ou, se quiser, encaminha ao correspondente (decisão de 11/12/2026).
    const cpfFeito = r.spc?.status === 'respondida';
    const cpfPode = ['pendente', 'verificacao'].includes(st) && !!r.d.autoriza_consulta_cpf_creci && r.spc?.status !== 'respondida';
    const cpfMotivo = cpfPode ? ''
      : !r.d.autoriza_consulta_cpf_creci
        ? 'A consulta de CPF precisa da autorização do corretor. Use Pedir ajuste para solicitar a autorização.'
        : st === 'convidado' ? 'O corretor ainda precisa enviar o cadastro.'
          : st === 'falta' ? 'Aguarde o corretor enviar a correção do cadastro.'
            : 'O SPC já foi registrado ou o cadastro não está em análise.';
    const creciPode = ['pendente', 'verificacao', 'verificado'].includes(st);
    const creciFeito = !!r.creciVer?.resultado;
    const creciMotivo = creciPode ? ''
      : st === 'convidado' ? 'O corretor ainda precisa enviar o cadastro.'
        : st === 'falta' ? 'Aguarde o corretor enviar a correção do cadastro.'
          : 'O CRECI já foi consultado e o cadastro avançou.';
    // A ADM aprova direto com o CRECI ATIVO; o SPC é opcional (decisão de 11/12/2026).
    const emAnalise = ['pendente', 'verificacao', 'verificado'].includes(st);
    const aprovarPode = emAnalise && !API.motivoAprovacao(r);
    const aprovarMotivo = emAnalise ? API.motivoAprovacao(r)
      : aposAprovar ? 'O cadastro já foi aprovado.'
        : st === 'convidado' || st === 'falta' ? 'Aguarde o cadastro do corretor.'
          : 'Esta ação não se aplica ao status atual.';
    const liderPode = ['escolher_lider', 'aguardando_lider', 'aprovado', 'completo', 'ativo', 'inativo'].includes(st);
    const liderMotivo = liderPode ? ''
      : st === 'recusado' ? 'Reabra o cadastro antes de definir a liderança.'
        : 'A liderança é escolhida depois da aprovação do cadastro.';
    const liberarPode = st === 'completo' && docsOk;
    const liberarFeito = !!r.ativoEm || ['ativo', 'inativo'].includes(st);
    const liberarMotivo = st === 'completo' ? 'Confira e aprove todos os documentos antes de liberar o início dos trabalhos.'
      : liberarFeito ? 'O corretor já foi liberado para iniciar os trabalhos.'
        : 'A liberação só fica disponível com o perfil completo e os documentos conferidos.';
    const faltaPode = ['pendente', 'verificacao', 'verificado', 'completo'].includes(st);
    const faltaMotivo = st === 'falta' ? 'Já existe um pedido de ajuste aguardando o corretor.'
      : 'O pedido de ajuste só se aplica ao cadastro em análise. Para documentos, use Conferir docs.';
    const negativo = st === 'convidado' ? { txt: 'Encerrar', act: 'recusar', ico: '⛔' }
      : ['aprovado', 'completo', 'ativo'].includes(st) ? { txt: 'Inativar', act: 'inativar', ico: '🚫' }
        : { txt: 'Recusar', act: 'recusar', ico: '⛔' };
    const negativoPode = ['convidado', 'pendente', 'verificacao', 'verificado', 'escolher_lider', 'falta', 'aguardando_lider',
      'aprovado', 'completo', 'ativo'].includes(st);
    const negativoMotivo = st === 'recusado' ? 'O cadastro já está recusado: use Reabrir.'
      : st === 'inativo' ? 'O corretor está inativo: use Reativar.'
        : 'Esta ação não se aplica ao status atual.';
    const recuperar = st === 'inativo' ? { txt: 'Reativar', act: 'reativar', ico: '♻️' }
      : { txt: 'Reabrir', act: 'reabrir', ico: '♻️' };
    const recuperarPode = ['recusado', 'inativo'].includes(st);
    const recuperarMotivo = 'Só cadastros recusados podem ser reabertos e corretores inativos podem ser reativados.';
    const promoverPode = st === 'ativo' && !p && !!L();
    const promoverMotivo = p ? 'Já tem processo de líder: ' + p.id + '.'
      : !L() ? 'Módulo Líderes não carregado.'
        : 'Só um Corretor ATIVO pode ser promovido a Líder.';
    const itens = [
      { ico: '🪪', txt: 'SPC', act: 'cpf', motivo: cpfPode ? '' : cpfMotivo, feito: cpfFeito },
      { ico: '🏛️', txt: 'Consultar CRECI', act: 'creci-resultado', motivo: creciPode ? '' : creciMotivo, feito: creciFeito },
      { ico: '✅', txt: 'Aprovar', act: 'aprovar', motivo: aprovarPode ? '' : aprovarMotivo, feito: aposAprovar },
      { ico: '👥', txt: 'Liderança', act: st === 'escolher_lider' ? 'escolher-lider' : 'lideranca',
        motivo: liderPode ? '' : liderMotivo, feito: !!r.vinculo },
      // Conferir docs só na ficha (16/12/2026): sem bloqueio, leva à seção de documentos.
      ...(naFicha ? [{ ico: '📑', txt: 'Conferir docs', act: 'conferir', motivo: '', feito: docsOk }] : []),
      { ico: '🔓', txt: 'Liberar', act: 'liberar', motivo: liberarPode ? '' : liberarMotivo, feito: liberarFeito },
      { ico: '⚠️', txt: 'Pedir ajuste', act: 'falta', motivo: faltaPode ? '' : faltaMotivo, feito: st === 'falta' },
      { ico: negativo.ico, txt: negativo.txt, act: negativo.act,
        motivo: negativoPode ? '' : negativoMotivo, feito: st === 'recusado' },
      { ico: recuperar.ico, txt: recuperar.txt, act: recuperar.act,
        motivo: recuperarPode ? '' : recuperarMotivo, feito: false },
      { ico: '⭐', txt: 'Promover a Líder', act: 'promover', motivo: promoverPode ? '' : promoverMotivo, feito: !!p },
      { ico: '🕘', txt: 'Histórico', act: 'hist', motivo: '', feito: false }
    ];
    return '<div class="crt-acoes">' +
      (naFicha ? '' : bt(r, '📂', 'Abrir', 'abrir')) + zapBt(r) +
      itens.map(i => bt(r, i.ico, i.txt, i.act, i.motivo, i.feito)).join('') + '</div>';
  };

  const FILTROS_CRT = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const ESTACAO_CRT = { basico: 'pendentes', verificados: 'pendentes', lideranca: 'pendentes',
    lider: 'pendentes', perfil: 'pendentes', liberacao: 'pendentes', atrasadas: 'pendentes' };
  function filtroCrt(rota) {
    const chave = rota || 'corretores';
    const salvo = ESTACAO_CRT[E().aba[chave]] || E().aba[chave];
    const inicial = ['preenchendo', 'cadastrados', 'recusados'].includes(rota) ? rota
      : (rota === 'pendentes' || ESTACAO_CRT[rota]) ? 'pendentes' : 'todos';
    return FILTROS_CRT.find(f => f.v === (salvo || inicial)) || FILTROS_CRT[0];
  }
  const FILTROS = [
    ['cidade', 'Todas as cidades', r => API.cidade(r.d)],
    ['creci', 'CRECI F ou J', r => (r.d.creci_pj_numero ? ['F', 'J'] : r.d.creci_pf_numero ? ['F'] : ['PENDENTE'])],
    ['lider', 'Todas as lideranças', r => API.nomeLider(r) || 'A definir'],
    ['atraso', 'Todos os prazos', r => API.atrasos(r).length ? 'Atrasados' : 'Em dia']
  ];
  const filtroHtml = todos => {
    const e = E();
    e.filtros = e.filtros || {};
    return FILTROS.map(([k, todosTxt, fn]) => {
      const valores = [...new Set(todos.flatMap(r => [].concat(fn(r))))].sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'));
      return (
        '<label class="g-filtro"><select data-cr-filtro="' +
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
  const passaFiltros = r => FILTROS.every(([k, , fn]) => !E().filtros?.[k] || [].concat(fn(r)).includes(E().filtros[k]));
  // Busca por nome, código (CRT-0018 ou 0018) ou número do CRECI.
  const buscaOk = (r, s) => {
    const t = String(s || '')
        .trim()
        .toLowerCase(),
      n = LS.dig(t);
    return !t || [r.id, API.nome(r)].some(v => String(v).toLowerCase().includes(t)) || (n && (LS.dig(r.id).includes(n) || LS.dig(r.d.creci_pf_numero).includes(n)));
  };
  // Situação das verificações paralelas (SPC + CRECI) em uma linha.
  const verificacoes = r => {
    const s =
      !r.spc || r.spc.status === 'cancelada'
        ? 'SPC: a enviar'
        : r.spc.status === 'aguardando'
          ? 'SPC: aguardando'
          : 'SPC: ' + API.RESULTADO_SPC[r.spc.resultado];
    const c = !r.creciVer ? 'CRECI: a consultar' : r.creciVer.status === 'aguardando' ? 'CRECI: a consultar' : 'CRECI: ' + r.creciVer.resultado;
    return s + ' · ' + c;
  };
  const statusGrade = r => {
    if (r.status === 'falta' && r.faltaDe !== 'perfil') return { txt: 'Travado · corrigir cadastro', cor: 'vermelho' };
    if (API.docsComErro(r).length && r.status === 'completo') return { txt: 'Travado · reenviar documento', cor: 'vermelho' };
    return D.ST[r.status] || { txt: r.status, cor: 'cinza' };
  };
  const celulaStatus = r => {
    const { txt, cor } = statusGrade(r);
    const docs = D.DOCS.filter(k => r.d[k]);
    const conferidos = docs.filter(k => r.docs?.[k]?.st === 'ok').length;
    const detalhe = !docs.length ? ''
      : API.docsComErro(r).length ? 'Docs: reenviar'
        : API.docsAprovados(r) ? 'Docs: conferidos'
          : API.docsAConferir(r).length ? 'Docs: ' + conferidos + '/' + docs.length + ' conferidos'
            : 'Docs: aguardando';
    return UI.cel('<button type="button" class="adv-status" data-act="cr-status" data-id="' + esc(r.id) + '">' +
      UI.selo(txt, cor) + '</button>', detalhe ? esc(detalhe) : '');
  };
  const lideranca = r => API.nomeLider(r) || (r.vinculo === 'SEM_LIDER' ? 'Sem líder' : 'A definir');
  const celulaAtuacao = r => {
    const bairros = r.d.bairros_desejados || [];
    const mais = bairros.length > 1 ? ' ' + link(r, 'bairros', '+' + (bairros.length - 1)) : '';
    const detalhe = r.d.todos_bairros ? 'Todos os bairros' : esc(bairros[0] || '') + mais;
    return UI.cel(esc(API.cidade(r.d)), detalhe);
  };
  const celulaCreci = ({ d }) => {
    const numero = (n, uf) => n + (uf ? '/' + uf : '');
    return UI.cel(esc(d.creci_pf_numero ? 'F · ' + numero(d.creci_pf_numero, d.creci_pf_uf) : '—'),
      esc(d.creci_pj_numero ? 'J · ' + numero(d.creci_pj_numero, d.creci_pj_uf) : ''));
  };
  const celulaVerificacoes = r => {
    const spc = !r.spc || r.spc.status === 'cancelada' ? 'SPC: a enviar'
      : r.spc.status === 'aguardando' ? 'SPC: aguardando'
        : 'SPC: ' + (API.RESULTADO_SPC[r.spc.resultado] || r.spc.resultado);
    const creci = !r.creciVer || r.creciVer.status === 'aguardando'
      ? 'CRECI: a consultar' : 'CRECI: ' + (r.creciVer.resultado || '—');
    const spcTxt = r.spc?.resultado
      ? link(r, 'spc', 'SPC') + ' · ' + esc(API.RESULTADO_SPC[r.spc.resultado] || r.spc.resultado) : esc(spc);
    const creciTxt = r.creciVer?.resultado ? link(r, 'creci-ver', 'CRECI') + ' · ' + esc(r.creciVer.resultado) : esc(creci);
    return UI.cel(spcTxt, creciTxt);
  };
  // CONVIDADO: criou a conta e está preenchendo; mostra a etapa em que parou.
  const andamentoDe = r => (r.status === 'convidado' ? LS.preenchimento.lista('corretores').find(x => x.id === r.id) : null);
  const parouEm = r => {
    const e = andamentoDe(r);
    return e ? 'Parou na etapa ' + (e.etapa + 1) + ' de ' + e.total + ' · ' + e.nomeEtapa + (e.arquivado ? ' · ARQUIVADO há ' + e.dias + ' dias' : '') : 'Preenchendo cadastro';
  };
  const celulaLideranca = r => {
    const devolucao = (r.devolucoes || []).at(-1);
    const detalhe = r.status === 'escolher_lider' ? (r.d.indicador_codigo || 'Sem convite')
      : r.status === 'aguardando_lider' ? 'Restam ' + Math.ceil(API.prazoLider(r).resta) + ' h'
        : ['aprovado', 'completo'].includes(r.status) ? 'Perfil ' + API.pct(r.d) + '%'
          : r.status === 'ativo' ? 'Ativo na rede'
            : r.status === 'inativo' ? (r.antes ? 'Antes: ' + (D.ST[r.antes]?.txt || r.antes) : 'Inativo')
              : r.status === 'recusado' ? 'Cadastro encerrado'
                : r.status === 'convidado' ? parouEm(r)
                  : r.vinculo ? 'Liderança definida' : 'A definir';
    const atrasos = API.atrasos(r);
    const pequeno = detalhe + (atrasos.length ? ' · ' + atrasos.join(' · ') : '') +
      (devolucao ? ' · Devolvido por ' + devolucao.lider : '');
    return UI.cel(esc(lideranca(r)), esc(pequeno));
  };
  function grade(rota) {
    const e = E(), sel = filtroCrt(rota), todos = API.lista();
    const contadas = FILTROS_CRT.map(f => ({ ...f, on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length : todos.filter(r => API.grupoCadastro(r) === f.v).length }));
    // Agrupado por status, na ordem do fluxo, e FIFO dentro do status (16/12/2026).
    const itens = ADM.ordenarCadastros(todos.filter(r => (sel.v === 'todos' || API.grupoCadastro(r) === sel.v) &&
      passaFiltros(r) && buscaOk(r, e.busca)), { grupo: r => API.grupoCadastro(r), status: Object.values(D.ST) });
    e.pag = e.pag || {};
    const total = Math.ceil(itens.length / 20);
    const pagina = Math.min(e.pag[rota || 'corretores'] || 1, Math.max(1, total));
    const linhas = itens.slice((pagina - 1) * 20, pagina * 20).map(r =>
      '<tr' + (r.status === 'convidado' ? ' class="adm-preenchendo"' : '') + '>' +
      ADM.codNome({ cod: r.id, nome: andamentoDe(r)?.nome || nome(r), tel: LS.mascarar('tel', r.d.whatsapp),
        detalhe: esc((r.d.especialidades || []).join(' · ') || 'Perfil a completar') }) +
      celulaCreci(r) + celulaAtuacao(r) + celulaVerificacoes(r) + celulaLideranca(r) +
      celulaStatus(r) + '<td class="acoes">' + acoesCrt(r) + '</td></tr>');
    const pag = total > 1
      ? '<div class="linha"><button class="btn contorno" data-act="cr-pagina" data-v="' +
        (pagina - 1) + '"' + (pagina <= 1 ? ' disabled' : '') + '>Anterior</button><span>Página ' +
        pagina + ' de ' + total + '</span><button class="btn contorno" data-act="cr-pagina" data-v="' +
        (pagina + 1) + '"' + (pagina >= total ? ' disabled' : '') + '>Próxima</button></div>'
      : '';
    return '<div class="crt-cadastros crt-grid">' + ADM.grade({
      titulo: 'Corretores',
      desc: 'Todos os corretores no mesmo grid. Filtre por grupo, cidade, CRECI, liderança ou prazos.',
      busca: e.busca,
      buscaPh: 'Buscar por nome, código (CRT-0000) ou CRECI',
      filtro: filtroHtml(todos),
      abas: contadas,
      gpadT: 'CORRETORES · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
      colunas: ['Corretor', 'CRECI', 'Atuação', 'Verificações', 'Liderança', 'Status', 'Ações'],
      linhas,
      vazio: 'Nenhum corretor com esses filtros.',
      rodape: pag
    }) + '</div>';
  }

  // ---------- ficha ----------
  const iDocs = D.etapas.findIndex(e => e.slug === 'documentos');
  const assinaturaDocs = r => D.DOCS.map(k => k + ':' + (r.d.anexos?.[k] || r.d[k] || '')).join('|');
  function conferenciaAtual(r) {
    const assinatura = assinaturaDocs(r);
    E().conferencia = E().conferencia || {};
    const atual = E().conferencia[r.id];
    if (!atual || atual.assinatura !== assinatura) E().conferencia[r.id] = { assinatura, est: {} };
    return E().conferencia[r.id];
  }
  const resultadoDoc = (r, k) => r.docs?.[k] || conferenciaAtual(r).est[k] || null;
  function concluirConferencia(r) {
    const pendentes = API.docsAConferir(r);
    const est = conferenciaAtual(r).est;
    const resultado = {};
    let faltam = 0;
    for (const k of pendentes) {
      const v = est[k];
      if (!v || (v.st !== 'ok' && !(v.st === 'erro' && v.motivo))) { faltam += 1; continue; }
      resultado[k] = v;
    }
    if (faltam) {
      LS.toast('Faltam ' + faltam + (faltam === 1 ? ' documento' : ' documentos') + ' para concluir a conferência.');
      LS.render();
      return;
    }
    const ret = A.conferirDocs(r.id, resultado);
    if (!ret.ok) { LS.toast(ret.erro); LS.render(); return; }
    delete E().conferencia[r.id];
    LS.render();
    LS.toast('Conferência registrada.' + (Object.values(resultado).some(v => v.st === 'erro')
      ? ' Pedido de reenvio enviado ao corretor.' : ''));
  }
  function ficha(r) {
    const d = r.d;
    const docs = D.DOCS.filter(k => r.d[k]);
    const pendentesDocs = r.status === 'completo' ? API.docsAConferir(r) : [];
    const conferindo = pendentesDocs.length > 0;
    const revisados = pendentesDocs.filter(k => {
      const x = conferenciaAtual(r).est[k];
      return x && (x.st === 'ok' || (x.st === 'erro' && x.motivo));
    }).length;
    const valorCampo = f => {
      // Dados bancários sempre mascarados (o Setor Financeiro é de outra equipe · ROLES-E-INTEGRACOES §1).
      if (f.id === 'agencia') return UI.valor(f, d.agencia ? '••••' : '', d);
      if (f.id === 'conta') return d.conta ? esc(LS.mascarar('conta', d.conta)) : UI.valor(f, '', d);
      if (f.id === 'cpf_cnpj_titular') return d[f.id] ? esc(LS.mascarar(d.titular_tipo === 'CNPJ' ? 'cnpj' : 'cpf', d[f.id])) : UI.valor(f, '', d);
      if (f.id === 'pix') return d.pix ? '<span class="fc-opcional">Chave cadastrada (mascarada)</span>' : UI.valor(f, '', d);
      if (f.tipo === 'upload' && d[f.id] && D.DOCS.includes(f.id)) {
        const res = resultadoDoc(r, f.id);
        const tag = res?.st === 'ok' ? ADM.tag('Correto ✓')
          : res?.st === 'erro' ? ADM.tag('Com erro: ' + res.motivo, 'erro')
            : ADM.tag('Aguardando conferência', '');
        const podeDecidir = conferindo && pendentesDocs.includes(f.id);
        const decisoes = podeDecidir
          ? '<button class="btn verde mini" data-act="cr-doc-ok" data-id="' + esc(r.id) + '" data-k="' + f.id + '">Confirmar</button>' +
            '<button class="btn verm-cont mini" data-act="cr-doc-erro" data-id="' + esc(r.id) + '" data-k="' + f.id + '">Recusar</button>'
          : '';
        return '<div class="dc-item adv-doc-item ' + (res?.st || '') + '"><span class="dc-ico">📄</span>' +
          '<div><b>' + esc(d[f.id]) + '</b><div class="dc-meta">' + tag + '</div></div>' +
          '<button class="mini" data-act="cr-ver-arquivo" data-id="' + esc(r.id) + '" data-k="' + f.id + '">Abrir</button>' +
          decisoes + '</div>';
      }
      return ADM.valorFicha(f, d);
    };
    const ok = i => V.completa(i, d);
    const mostrar = f => C.visivel(f, d) && f.resumo !== false && f.tipo !== 'info';
    const lista = (titulo, itens) =>
      itens.length
        ? '<div class="fc-sec-t">' + esc(titulo) + '</div><ul class="hist">' + itens.map(x => '<li>' + x + '</li>').join('') + '</ul>'
        : '';
    const p = API.promocao(r);
    const extra = {
      0:
        '<div class="fc-sec"><div class="fc-sec-t">VERIFICAÇÕES (SPC + CRECI EM PARALELO)</div><div class="aviso">' +
        esc(verificacoes(r)) +
        (r.spc?.pedido ? ' · pedido ' + esc(r.spc.pedido) : '') +
        (r.status === 'convidado' ? ' · aguardando envio do cadastro' : r.d.autoriza_consulta_cpf_creci ? '' : ' · sem autorização de consulta registrada') +
        '</div>' +
        '<div class="fc-sec-t">LIDERANÇA</div><p>' +
        (r.vinculo
          ? '<b>' +
            esc(D.VINCULOS[r.vinculo]) +
            '</b>' +
            (API.nomeLider(r) ? ' · ' + esc(API.nomeLider(r)) : '') +
            (r.nota_adm ? '<br>Nota da ADM: ' + esc(r.nota_adm) : '')
          : 'Definida na estação Escolher liderança.') +
        '</p><p>Roles: <b>' +
        esc(API.roles(r).join(' + ')) +
        '</b>' +
        (p ? ' · processo de líder ' + esc(p.id) + ' (' + esc(window.LideresDados ? window.LideresDados.ST[p.status].txt : p.status) + ')' : '') +
        '</p>' +
        lista(
          'DEVOLUÇÕES DO LÍDER',
          (r.devolucoes || []).map(x => '<b>' + esc(x.em) + '</b> · ' + esc(x.lider) + ' · ' + esc(x.motivo))
        ) +
        lista(
          'OBSERVAÇÕES SIGILOSAS (SÓ A ADM VÊ)',
          (r.observacoes || []).map(x => '<b>' + esc(x.em) + '</b> · ' + esc(x.autor) + ': ' + esc(x.texto))
        ) +
        '</div>',
      2:
        '<div class="fc-sec"><div class="aviso">Dados bancários salvos e mascarados (LGPD). Não há conferência financeira neste módulo: ' +
        'o Setor Financeiro é feito por outra equipe.</div></div>'
    };
    const etapas = D.etapas.map((e, i) => ({
      titulo: (i ? e.nome.split(' ')[0] + ' · ' : '') + e.titulo,
      tag: ok(i) ? ADM.tag('Completa ✓') : ADM.tag(i === iDocs && D.DOCS.some(k => d[k]) ? 'Incompleta' : i === 0 ? 'Incompleta' : 'Pendente', 'erro'),
      secoes: C.secoesVisiveis(e.secoes, d, mostrar).map(s => ({
        t: s.titulo,
        campos: s.campos.filter(mostrar).map(f => ({ l: f.l, v: valorCampo(f), largo: (f.span || 1) > 1 }))
      })),
      restrito: '',
      extra: extra[i] || ''
    }));
    if (conferindo)
      etapas[iDocs].extra = (etapas[iDocs].extra || '') + '<div class="fc-sec"><div class="aviso">' +
        'Confira um documento por linha e use <b>Confirmar</b> ou <b>Recusar</b>. Já revisados: <b>' +
        revisados + ' de ' + pendentesDocs.length + '</b>.</div></div>';
    const conferir =
      r.status === 'completo' && !API.docsComErro(r).length && API.docsAConferir(r).length
        ? { txt: '📑 ' + API.docsAConferir(r).length + ' documento(s) aguardando conferência.', act: 'cr-conferir', id: r.id, botao: 'Conferir documentos' }
        : null;
    const extras =
      (r.spc ? bt(r, '📄', 'Abrir SPC', 'spc') : '') +
      (r.creciVer ? bt(r, '🏛️', 'Abrir CRECI', 'creci-ver') : '') +
      (r.vinculo || ['escolher_lider', 'aguardando_lider', 'aprovado', 'completo', 'ativo', 'inativo'].includes(r.status)
        ? bt(r, '👥', 'Ver líder', 'ver-lider') : '') +
      bt(r, '🔒', 'Nota ADM', 'obs');
    return ADM.ficha({
      aceites: { campos: D.aceites, d },
      nome: nome(r),
      linha: r.id + ' · CRECI ' + API.creci(d) + ' · ' + API.cidade(d) + ' · cadastro em ' + r.criado + (API.nomeLider(r) ? ' · ' + API.nomeLider(r) : ''),
      selo: selo(r) + (r.status === 'aprovado' ? ' ' + UI.selo('PERFIL ' + API.pct(d) + '%', 'azul') : ''),
      acoes: acoesCrt(r, true) + extras,
      consulta: { api: API, id: r.id, documentos: cadastro => ADM.documentosFicha(cadastro,
        D.DOCS.map(id => ({ id, l: API.nomeDoc(id) })), (cadastro, f) => carregarDoc(cadastro, f.id)) },
      conferir,
      prog: { pct: API.pct(d), passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: ok(i) ? 'ok' : 'falta' })) },
      etapas,
      historico: r.hist.slice().reverse()
    });
  }

  // ---------- lembrete para a ADM (regra do kit) ----------
  const lembrete = () => {
    A.verificarPrazos();
    const l = API.lista();
    API.lembrarAdm('ADM interna', [
      ...l.filter(r => r.status === 'pendente').map(r => r.id + ' · ' + API.nome(r) + ': consultar o CRECI e aprovar (SPC opcional)'),
      ...l.filter(r => r.status === 'verificacao' && r.creciVer?.status === 'aguardando').map(r => r.id + ' · ' + API.nome(r) + ': registrar o resultado do CRECI'),
      ...l.filter(r => r.status === 'verificado').map(r => {
        const acao = API.motivoAprovacao(r) ? 'refazer a consulta do CRECI' : 'aprovar o cadastro';
        return r.id + ' · ' + API.nome(r) + ': ' + acao;
      }),
      ...l.filter(r => r.status === 'escolher_lider').map(r => r.id + ' · ' + API.nome(r) + ': escolher a liderança'),
      ...l.filter(r => r.status === 'completo').map(r => r.id + ' · ' + API.nome(r) + ': conferir documentos e liberar o início dos trabalhos'),
      ...l.filter(r => API.atrasos(r).length).map(r => r.id + ' · ' + API.nome(r) + ': ' + API.atrasos(r).join(', '))
    ]);
  };
  ADM.registrar({
    ...MOD,
    icone: 'corretor',
    lembrete,
    existe: id => !!get(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Corretores',
    grid: r => [API.grupoCadastro(r), API.estacao(r)],
    situacao: r => [D.ST[r.status].txt, D.ST[r.status].cor],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return ['cr-grid', MOD.nome, shell([{ txt: 'Todos os corretores' }], grade(''), '')];
      if (D.ESTACOES_ADM.some(a => a.v === rota))
        return ['cr-grid', 'ADM · Corretores · Pendentes', shell([{ txt: 'Pendentes' }], grade(rota), MOD.codigo)];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) {
        const { nome } = ADM.gruposCadastro[rota];
        return ['cr-grid', 'ADM · Corretores · ' + nome, shell([{ txt: nome }], grade(rota), MOD.codigo)];
      }
      const f = /^ficha\/(CRT?-\d+)$/.exec(rota);
      const reg = f && (get(f[1]) || get(API.novoCodigo(f[1])));
      if (reg) {
        const tela = 'cr-ficha-' + reg.id;
        const onde = API.grupoCadastro(reg);
        const trilha = [{ txt: ADM.gruposCadastro[onde].nome, act: 'ir', v: base + onde }, { txt: 'Ficha do corretor' }];
        return [tela, 'ADM · Ficha do corretor', shell(trilha, ficha(reg), base + onde)];
      }
      if (rota === 'mensagens')
        return ['cr-mensagens', 'ADM · Corretores · Mensagens', ADM.telaMensagens(MOD, msgs(), categorias, lerMsgs)];
      if (rota === 'mensagens-padrao')
        return [
          'cr-mensagens-padrao',
          'ADM · Corretores · Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({
              itens: D.MENSAGENS.map(m => ({ ...m, para: [].concat(m.para).join(' e ') })),
              sel: E().msgPadrao,
              previa: m =>
                ADM.previaMensagem(
                  m.titulo,
                  m.texto
                    .replace(/\[nome_corretor\]/g, 'Thiago Nogueira Prado')
                    .replace(/\[cod_corretor\]/g, 'CRT-0018')
                    .replace(/\[lider\]/g, 'Marcelo'),
                  m.id
                )
            })
          )
        ];
      return null;
    }
  });

  // ---------- ações ----------
  const executar = (ret, aviso = 'Registro atualizado.', depois) => {
    if (!ret.ok) {
      LS.toast(ret.erro);
      return false;
    }
    LS.render();
    LS.toast(aviso);
    depois?.(ret.r);
    return true;
  };
  const bind = (act, fn) =>
    LS.acao('cr-' + act, el => {
      const r = get(el.dataset.id);
      if (r) fn(r, el);
    });
  const metadados = (por, em) => '<p><b>Por</b> ' + esc(por || 'Sem registro') + '<br><b>Em</b> ' + esc(em || 'Sem registro') + '</p>';
  bind('status', r => {
    const erros = r.status === 'completo' ? API.docsComErro(r) : [];
    const motivo = ['falta', 'inativo', 'recusado'].includes(r.status) ? r.motivo : '';
    const [em, evento] = (r.hist || []).findLast(([, t]) => motivo ? t.endsWith('Motivo: ' + motivo) :
      t.split(' · ').some(parte => parte.endsWith('→ ' + D.ST[r.status]?.txt))) || [];
    const detalhes = erros.map(k => {
      const doc = r.docs[k];
      return '<p><b>' + esc(API.nomeDoc(k)) + '</b><br>' + esc(doc.motivo) + '</p>' + metadados(doc.por || r.docsPor, doc.em || r.docsEm);
    }).join('');
    LS.modal({
      titulo: statusGrade(r).txt + ' · ' + r.id,
      corpo: '<p class="mp">' + esc(erros.length ? 'Aguarde o corretor reenviar os documentos apontados.' : D.STATUS_ADM[r.status] || '') + '</p>' +
        (detalhes || (motivo ? '<p><b>Motivo</b><br>' + esc(motivo) + '</p>' : '') +
          metadados((motivo && r.por) || evento?.split(' · ')[0], (motivo && r.em) || em))
    });
  });
  bind('bairros', r => {
    const bairros = r.d.bairros_desejados || [];
    LS.modal({
      titulo: 'Bairros de atuação · ' + API.cidade(r.d),
      corpo: r.d.todos_bairros ? '<p class="mp">Todos os bairros</p>' : '<ul class="hist">' + bairros.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>'
    });
  });
  bind('docs-info', r => LS.modal({
    titulo: 'Documentos conferidos · ' + r.id,
    corpo: '<p class="mp">Todos os documentos obrigatórios foram conferidos e aprovados.</p>' + metadados(r.docsPor, r.docsEm)
  }));
  // Formulário em pop-up com os campos do kit (mesmo padrão de Líderes).
  const form = ({ titulo, intro = '', extra = '', defs, d = {}, botao, cls = 'azul', fn }) => {
    let erros = {};
    const parte = { titulo: 'PARTE 1 · ' + titulo.toUpperCase(), sub: 'Preencha para registrar.', campos: defs };
    const camposHtml = () => C.secao(parte, d, erros);
    const painel = () => document.querySelector('#modal:not([hidden]) #cr-form-campos');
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
      corpo: intro + '<div id="cr-form-campos">' + camposHtml() + '</div>' + extra,
      botoes: [
        {
          txt: botao,
          cls,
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
  bind('hist', r =>
    LS.modal({
      titulo: 'Histórico · ' + r.id,
      corpo:
        '<p class="mp">Toda mudança de status com quem, quando e o motivo.</p><ul class="hist">' +
        r.hist
          .slice()
          .reverse()
          .map(([em, evento]) => '<li><b>' + esc(em) + '</b> · ' + esc(evento.replace(/ \(CR-\d{2}\)/g, '')) + '</li>')
          .join('') +
        '</ul>'
    })
  );
  bind('zap', r => ADM.zap({
    api: API, nome: API.nome(r), cod: r.id, papel: 'Corretor', selo: selo(r), tel: r.d.whatsapp, email: r.d.email
  }));
  // Botão SPC (decisão de 11/12/2026): a ADM registra o resultado direto; encaminhar ao correspondente é opcional.
  const SPC_OPCOES = { 'Sem restrições': 'SEM_RESTRICOES', 'Possui restrições': 'COM_RESTRICOES' };
  const registrarSpc = r =>
    form({
      titulo: 'Registrar SPC (ADM)',
      intro: '<div class="aviso"><b>' + esc(API.nome(r)) + '</b> autorizou a consulta de CPF no Básico (' +
        esc(r.autorizacao_spc_creci?.em || 'registro do envio') + '). O registro guarda quem consultou e quando.</div>',
      defs: [
        { id: 'cr_spc', l: 'Resultado do SPC', tipo: 'chips', opcoes: Object.keys(SPC_OPCOES), span: 3 },
        { id: 'cr_spc_obs', l: 'Pendências encontradas', tipo: 'area', span: 3, linhas: 4, se: d => d.cr_spc === 'Possui restrições' }
      ],
      botao: 'Registrar SPC',
      fn: v => executar(A.registrarSpcAdm(r.id, SPC_OPCOES[v.cr_spc], v.cr_spc_obs || ''), 'SPC registrado pela ADM.')
    });
  bind('cpf', r => {
    const podeEncaminhar = API.podeEnviarCpf(r) && !!window.ApiCorrespondentes;
    // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
    const depois = fn => () => {
      setTimeout(fn, 0);
    };
    LS.modal({
      titulo: 'SPC · ' + r.id,
      corpo: '<p class="mp">Você pode registrar o resultado do SPC aqui mesmo ou, se preferir, encaminhar o CPF ao correspondente bancário. ' +
        'A aprovação não depende do correspondente.</p>' +
        (r.spc?.status === 'aguardando' ? '<p class="aviso">Já existe um pedido na fila (' + esc(r.spc.pedido || '') +
          '). Registrar aqui cancela esse pedido.</p>' : ''),
      botoes: [
        { txt: 'Registrar resultado (ADM)', cls: 'azul', fn: depois(() => registrarSpc(r)) },
        ...(podeEncaminhar ? [{ txt: 'Encaminhar ao correspondente', cls: 'contorno', fn: depois(() => encaminharCpf(r)) }] : []),
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  // Opcional · Enviar CPF para consulta SPC: Superadmin no topo + correspondentes ATIVOS (verificados e com contrato aceito).
  const encaminharCpf = r => {
    const cors = window.ApiCorrespondentes ? window.ApiCorrespondentes.vitrine() : [];
    const rotulo = c => c.id + ' · ' + c.nome + ' · ' + c.cidade;
    const opcoes = ['SUPERADMIN · Superadmin (Armando · ADM)', ...cors.map(rotulo)];
    form({
      titulo: 'Enviar CPF para consulta SPC',
      intro:
        '<div class="aviso"><b>' +
        esc(API.nome(r)) +
        '</b> autorizou a consulta de CPF no Básico (' +
        esc(r.autorizacao_spc_creci?.em || 'registro do envio') +
        '). O pedido entra na fila de consultas com prazo de 24 horas. A grade mostra o CPF mascarado.</div>',
      defs: [{ id: 'cr_cor', l: 'Correspondente bancário ou Superadmin', tipo: 'select', span: 3, opcoes }],
      d: { cr_cor: opcoes[0] },
      botao: 'Enviar CPF',
      fn: v => executar(A.enviarCpf(r.id, String(v.cr_cor).split(' · ')[0]), 'CPF enviado à fila de consultas.',
        x => ADM.destinoDependencia('correspondentes/consultas', 'A consulta SPC deste corretor aguarda resposta do correspondente.', x.spc.pedido))
    });
  };
  // Consulta direta ao CRECI em 1 passo (peça ADM.consultar): situação + registro de quem consultou e quando.
  bind('creci-resultado', r => ADM.consultarCreci({
    nome: API.nome(r), registro: API.creci(r.d), opcoes: D.RESULTADOS_CRECI,
    aoRegistrar: resultado => executar(A.resultadoCreci(r.id, resultado), 'Consulta do CRECI registrada.')
  }));
  // Grid 3 · Abrir SPC: o resultado completo só com registro do acesso (LGPD).
  bind('spc', r => {
    if (!A.registrarAcesso(r.id, 'SPC').ok) return;
    const s = r.spc || {};
    LS.modal({
      titulo: 'Resultado do SPC · ' + r.id,
      corpo:
        '<p><b>Resultado:</b> ' +
        esc(API.RESULTADO_SPC[s.resultado] || 'sem resposta') +
        '</p>' + metadados(s.correspondente_nome || s.correspondente_id, s.em) +
        (s.pedido ? '<p><b>Pedido:</b> ' + esc(s.pedido) + '</p>' : '') +
        (s.pendencias_texto ? '<p><b>Pendências:</b> ' + esc(s.pendencias_texto) + '</p>' : '') +
        comprovante(r, 'spc', s.anexo) +
        '<p class="aviso">O acesso ao resultado ficou registrado no histórico.</p>'
    });
    LS.render();
  });
  bind('creci-ver', r =>
    LS.modal({
      titulo: 'Resultado do CRECI · ' + r.id,
      corpo:
        '<p><b>CRECI:</b> ' +
        esc(API.creci(r.d)) +
        (r.d.creci_pj_numero ? ' · J ' + esc(r.d.creci_pj_numero + '/' + r.d.creci_pj_uf) : '') +
        '</p><p><b>Situação:</b> ' +
        esc(r.creciVer?.resultado || 'sem resposta') +
        '</p>' + metadados(r.creciVer?.por, r.creciVer?.em) + comprovante(r, 'creci', r.creciVer?.anexo)
    })
  );
  // Ver líder: sugestão para a aprovação (líder do convite ou da cidade com menor equipe, respeitando RN-19).
  bind('ver-lider', r => {
    const ops = API.lideresDisponiveis(r);
    const ind = r.d.indicador_codigo ? LS.roles.resolver(r.d.indicador_codigo) : null;
    LS.modal({
      titulo: 'Líderes para ' + r.id,
      corpo:
        '<p class="mp">' +
        (r.status === 'aguardando_lider'
          ? 'Encaminhado a <b>' + esc(API.nomeLider(r)) + '</b> (' + esc(r.lider_id) + '). Restam ' + Math.ceil(API.prazoLider(r).resta) + ' h para o aceite.'
          : 'A liderança é escolhida depois da aprovação do cadastro.') +
        (ind ? '<br>Convite: <b>' + esc(ind.codigo) + '</b> · ' + esc(ind.nome) : '') +
        '</p><ul class="hist">' +
        (ops.length
          ? ops
              .map(
                o =>
                  '<li><b>' +
                  esc(o.id + ' · ' + o.nome) +
                  '</b>' +
                  (o.sugerido ? ' · ★ sugerido' : '') +
                  (o.indicador ? ' · líder do convite' : '') +
                  ' · ' +
                  esc(o.cidade) +
                  ' · ' +
                  (o.livre > 0 ? o.livre + ' vaga(s) de ' + o.capacidade : 'equipe completa') +
                  '</li>'
              )
              .join('')
          : '<li>Nenhum líder verificado ou ativo.</li>') +
        '</ul>'
    });
  });
  // Formulário das 3 opções de liderança (estação Escolher liderança e realocação em Cadastrados).
  const formLideranca = (r, { titulo, botao, intro, fn }) => {
    const ops = API.lideresDisponiveis(r).filter(o => o.livre > 0 || (r.status === 'inativo' && o.id !== r.lider_id));
    const rotulo = o => (o.sugerido ? '★ ' : '') + o.id + ' · ' + o.nome + ' · ' + o.cidade + ' · ' + o.livre + ' vaga(s)' + (o.indicador ? ' · convite' : '');
    const nomes = Object.fromEntries(Object.entries(D.VINCULOS).map(([k, v]) => [v, k]));
    form({
      titulo,
      intro,
      defs: [
        { id: 'cr_vinculo', l: 'Liderança', tipo: 'chips', opcoes: Object.values(D.VINCULOS), span: 3 },
        { id: 'cr_lider', l: 'Líder', tipo: 'select', span: 3, opcoes: ops.map(rotulo), se: d => nomes[d.cr_vinculo] === 'SUBALTERNO_LIDER' },
        {
          id: 'cr_nota',
          l: 'Nota para o líder (até 5 linhas)',
          tipo: 'area',
          span: 3,
          linhas: 5,
          req: false,
          se: d => nomes[d.cr_vinculo] === 'SUBALTERNO_LIDER'
        }
      ],
      d: { cr_lider: ops[0] ? rotulo(ops[0]) : '' },
      botao,
      fn: v => {
        const vinculo = nomes[v.cr_vinculo];
        const lider_id = vinculo === 'SUBALTERNO_LIDER' ? (/LID-\d{4}/.exec(v.cr_lider || '') || [''])[0] : '';
        return fn({ vinculo, lider_id, nota_adm: v.cr_nota || '' });
      }
    });
  };
  const irParaEstacao = (ret, aviso, estacao) => {
    if (ret.ok && !LS.rota().includes('/ficha/')) E().aba.pendentes = estacao;
    return executar(ret, aviso);
  };
  bind('aprovar', r =>
    LS.confirmar({
      titulo: 'Aprovar cadastro',
      texto: 'Aprovar o cadastro de <b>' + esc(API.nome(r)) + '</b>? ' + esc(verificacoes(r)) + '. A liderança é escolhida na próxima estação.',
      sim: 'Aprovar',
      cls: 'verde',
      fn: () => irParaEstacao(A.aprovar(r.id), 'Cadastro aprovado. Falta escolher a liderança.', 'lideranca')
    })
  );
  bind('escolher-lider', r =>
    formLideranca(r, {
      titulo: 'Escolher liderança',
      botao: 'Salvar liderança',
      intro:
        '<div class="aviso"><b>' +
        esc(API.nome(r)) +
        '</b>.<br>Escolha a liderança. Ao indicar um líder, reserve a vaga por 48 h para o aceite. Com a Rede Love Sale ' +
        'ou sem líder, ' + (r.completo ? 'o cadastro completo segue direto para a conferência dos documentos.' : 'o corretor pode preencher o perfil imediatamente.') + '</div>',
      fn: v =>
        executar(
          A.escolherLideranca(r.id, v),
          v.vinculo === 'SUBALTERNO_LIDER' ? 'Corretor encaminhado ao líder.'
            : r.completo ? 'Liderança definida. O cadastro segue para a conferência dos documentos.' : 'Liderança definida. O corretor já pode preencher o perfil.',
          x => {
            if (x.status === 'aguardando_lider') {
              const lider = window.ApiLideres.sessaoLider().reg === x.lider_id;
              ADM.destino({ nome: 'Com o líder da região', simulado: true,
                detalhe: 'O cadastro aguarda o aceite de ' + API.nomeLider(x) + '. Abra Novos corretores na Área do Líder.' +
                  (lider ? '' : ' Entre com a conta do líder indicado.'),
                href: '../app/dashboard/lideres/index.html#/' + (lider ? 'area' : 'entrar') });
            }
          }
        )
    })
  );
  bind('lideranca', r =>
    formLideranca(r, {
      titulo: 'Liderança do corretor',
      botao: 'Salvar liderança',
      intro:
        '<div class="aviso">Atual: <b>' +
        esc(r.vinculo ? D.VINCULOS[r.vinculo] : 'a definir') +
        '</b>' +
        (API.nomeLider(r) ? ' · ' + esc(API.nomeLider(r)) : '') +
        '. A troca libera a vaga no líder anterior na hora.</div>',
      fn: v => executar(A.realocar(r.id, v), 'Liderança atualizada.')
    })
  );
  // Via 2 da entrada de Líderes: promoção de Corretor ATIVO (regra em ApiLideres.acoes.promoverCorretor).
  bind('promover', r =>
    LS.confirmar({
      titulo: 'Promover a Líder',
      texto:
        'Promover <b>' +
        esc(API.nome(r)) +
        '</b> a Líder de Vendas? O processo de líder reaproveita Básico, CRECI, endereço, atividade e dados bancários do corretor. ' +
        'Ele completa só as etapas exclusivas de líder com a mesma conta e, depois da verificação, acumula CORRETOR + LÍDER.',
      sim: 'Promover a Líder',
      cls: 'azul',
      fn: () => {
        const ret = L() ? L().acoes.promoverCorretor(r.id) : { ok: false, erro: 'Módulo Líderes não carregado.' };
        return executar(ret, ret.ok ? 'Processo de líder ' + ret.id + ' criado. Cód. 1 enviada ao corretor.' : '');
      }
    })
  );
  bind('falta', r =>
    form({
      titulo: 'Pedir ajuste',
      intro:
        '<p class="mp">O corretor recebe este pedido e corrige ' +
        (r.status === 'completo' ? 'o Meu Perfil (a vaga no líder continua reservada).' : 'o cadastro (as verificações são refeitas).') +
        '</p>',
      defs: [{ id: 'cr_falta', l: 'O que falta ou precisa corrigir', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Enviar pedido',
      fn: v => executar(A.faltaInfo(r.id, v.cr_falta), 'Pedido de ajuste enviado ao corretor.')
    })
  );
  bind('recusar', r =>
    form({
      titulo: r.status === 'convidado' ? 'Encerrar convite' : 'Recusar corretor',
      intro: '<p class="mp">Confirme o encerramento de <b>' + esc(nome(r)) + '</b>. O cadastro fica no histórico e pode ser reaberto pela ADM.</p>',
      defs: [{ id: 'cr_recusa', l: 'Motivo da recusa (o corretor recebe este texto)', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Confirmar recusa',
      cls: 'verm',
      fn: v => executar(A.recusar(r.id, v.cr_recusa), 'Cadastro recusado. O corretor foi avisado.')
    })
  );
  bind('reabrir', r =>
    form({
      titulo: 'Reabrir cadastro',
      intro: '<p class="mp">O cadastro volta para Pendentes e as verificações de SPC e CRECI são refeitas.</p>',
      defs: [{ id: 'cr_reabrir', l: 'Motivo da reabertura', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Reabrir',
      fn: v => executar(A.reabrir(r.id, v.cr_reabrir), 'Cadastro reaberto.')
    })
  );
  bind('inativar', r =>
    form({
      titulo: 'Inativar corretor',
      intro: '<p class="mp">O cadastro não é apagado: fica INATIVO, libera a vaga no líder e o histórico é preservado.</p>',
      defs: [{ id: 'cr_inativo', l: 'Motivo da inativação', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Inativar',
      cls: 'verm',
      fn: v => executar(A.inativar(r.id, v.cr_inativo), 'Corretor inativado.')
    })
  );
  bind('reativar', r =>
    form({
      titulo: 'Reativar corretor',
      intro: '<p class="mp">O corretor volta ao status anterior e à equipe do líder, se houver vaga.</p>',
      defs: [{ id: 'cr_reativar', l: 'Motivo da reativação', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Reativar',
      fn: v => executar(A.reativar(r.id, v.cr_reativar), 'Corretor reativado.')
    })
  );
  bind('obs', r =>
    form({
      titulo: 'Observação sigilosa',
      intro: '<p class="mp">A observação ficará visível apenas na ficha da ADM.</p>',
      defs: [{ id: 'cr_obs', l: 'Observação', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Registrar',
      fn: v => executar(A.observacaoSigilosa(r.id, v.cr_obs, 'ADM interna'), 'Observação sigilosa registrada.')
    })
  );
  // Grid 7 · LGPD: a conferência registra a abertura da comparação e de cada anexo (mesmo se a ADM cancelar).
  const carregarDoc = async (r, k) => {
    const ref = API.refDocumento(r, k);
    const chave = 'cr_' + k;
    const exemplo = ref === 'exemplo';
    const previa = [r.id, k, ref].join('|');
    const disponivel = exemplo || await LS.campos.carregarArquivo(ref, previa);
    return { chave, ref, exemplo, disponivel, previa, nome: API.nomeDoc(k), arquivo: r.d[k] };
  };
  bind('conferir', r => LS.ir(base + 'ficha/' + r.id, () => {
    document.getElementById('fc-et-' + iDocs)?.scrollIntoView?.({ block: 'start' });
  }));
  bind('doc-ok', (r, el) => {
    const k = el.dataset.k;
    if (!API.docsAConferir(r).includes(k)) return;
    // O parecer leva a versão do arquivo conferido: a API recusa parecer sobre um anexo trocado depois.
    conferenciaAtual(r).est[k] = { st: 'ok', ref: API.refDocumento(r, k), arquivo: r.d[k] };
    concluirConferencia(r);
  });
  bind('doc-erro', (r, el) => {
    const k = el.dataset.k;
    if (!API.docsAConferir(r).includes(k)) return;
    form({
      titulo: 'Recusar documento',
      intro: '<p class="mp">O corretor reenvia apenas este arquivo. Os demais pareceres são mantidos.</p>',
      defs: [{ id: 'cr_doc_motivo', l: 'Motivo do reenvio', tipo: 'area', span: 3, linhas: 3 }],
      botao: 'Recusar documento',
      cls: 'verm',
      fn: v => {
        conferenciaAtual(r).est[k] = { st: 'erro', motivo: String(v.cr_doc_motivo || '').trim(), ref: API.refDocumento(r, k), arquivo: r.d[k] };
        concluirConferencia(r);
      }
    });
  });
  bind('liberar', r =>
    LS.confirmar({
      titulo: 'Liberar início dos trabalhos',
      texto:
        'Documentos conferidos. <b>' +
        esc(API.nome(r)) +
        '</b> ficará ativo. O sistema registra a data de ingresso e avisa o corretor e seu líder, quando houver.',
      sim: 'Liberar',
      cls: 'verde',
      fn: () => executar(A.aprovarInicio(r.id), 'Corretor ativo e liberado para iniciar os trabalhos.')
    })
  );
  bind('ver-arquivo', async (r, el) => {
    const k = el.dataset.k;
    if (!D.DOCS.includes(k) || !r.d[k] || !A.registrarAcesso(r.id, 'DOCS').ok) return;
    const d = await carregarDoc(r, k);
    LS.campos.verArquivo(d.nome, d.arquivo, d.chave, d.exemplo, d.previa);
    LS.render();
  });
  const abrirComprovante = async (tipo, consulta, titulo) => {
    if (!consulta?.anexo) return;
    const chave = 'cr_' + tipo;
    const exemplo = consulta.anexoRef === 'exemplo';
    if (!exemplo) await C.carregarArquivo(consulta.anexoRef, consulta.anexoRef);
    C.verArquivo(titulo, consulta.anexo, chave, exemplo, consulta.anexoRef || chave);
  };
  bind('ver-anexo-spc', r => {
    if (A.registrarAcesso(r.id, 'SPC').ok) return abrirComprovante('spc', r.spc, 'Comprovante da consulta SPC');
  });
  bind('ver-anexo-creci', r => {
    if (!r.creciVer?.anexo || !ADM.registrarConsultaFicha(API, r.id, 'documentos')) return;
    LS.render();
    return abrirComprovante('creci', r.creciVer, 'Comprovante da consulta CRECI');
  });
  LS.acao('cr-pagina', el => {
    const e = E();
    e.pag = { ...(e.pag || {}), [LS.rota().split('/').pop()]: Math.max(1, +el.dataset.v) };
    LS.render();
  });
  document.addEventListener('change', ev => {
    const k = ev.target.dataset?.crFiltro;
    if (!k) return;
    const e = E();
    e.filtros = { ...(e.filtros || {}), [k]: ev.target.value };
    e.pag = {};
    LS.render();
  });
})();
