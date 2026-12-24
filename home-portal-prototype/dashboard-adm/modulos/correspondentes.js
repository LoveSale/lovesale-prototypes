/* Love Sale · VISÃO DE ADMINISTRADOR · telas da ADM de Correspondentes Bancários (PDF v13, pp. 24 a 30).
   Só desenho e navegação. As regras ficam em lib/api/correspondentes.js (ApiCorrespondentes.acoes e .bloqueio).
   Quatro grids: Pendentes (com a linha de produção e o prazo de 48 h), Cadastrados, Recusados e Inativos.
   "Aprovar" (ADM interna) não é "Conferir" (financeiro).
   Fila compartilhada de consultas (SPC/Serasa de Corretores, Locatários e Compradores · pré-análise de crédito de Investidores): /consultas.
   Rotas: #/correspondentes · /pendentes · /cadastrados · /recusados · /inativos · /financeiro · /consultas · /ficha/COR-0000
          · /mensagens · /mensagens-padrao */
(() => {
  'use strict';
  const D = window.CorrespondentesDados,
    API = window.ApiCorrespondentes,
    A = API.acoes;
  const UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc,
    gb = ADM.gbGrade,
    cel = ADM.cel;
  const MOD = LS.modulos.obter('correspondentes');
  const E = () => ADM.estado(MOD.codigo);
  const N = D.etapas.length;
  const selo = st => UI.selo(D.STATUS[st]?.txt || st, D.STATUS[st]?.cor || 'cinza');
  const msgsAdm = () => API.mensagens().filter(m => m.para === 'ADM interna');
  const shell = (resto, miolo, voltar) =>
    ADM.shell({ trilha: ADM.trilha(MOD, ...resto), voltar: voltar || { act: 'ir', v: MOD.codigo }, msgs: msgsAdm().filter(m => !m.lida).length, miolo });
  const filtrar = l => {
    const b = LS.dig(E().busca) || E().busca.toLowerCase().trim();
    if (!b) return l;
    const contem = v => String(v || '').toLowerCase().includes(b);
    return l.filter(r => contem(r.id) || contem(r.d.nome_completo) || contem(r.d.cidade_moradia) || contem(LS.dig(r.d.cpf_cnpj)) || contem(LS.dig(r.d.cnpj)) || r.id.endsWith(b));
  };
  const reg = id => API.obter(id);
  const statusAdm = r => D.STATUS_ADM[r.status];
  const seloCadastro = r =>
    '<button type="button" class="adv-status" data-act="cor-status" data-id="' +
    esc(r.id) +
    '">' +
    UI.selo(statusAdm(r).txt, D.STATUS[r.status].cor) +
    '</button>';

  // Os motivos são regras: API.bloqueio. `regra` é o nome da ação na API.
  const bt = (r, ico, txt, act, regra = '') =>
    UI.gbGrade({ ico, txt, act: 'cor-' + act, id: r.id, prim: act === 'abrir', motivo: API.bloqueio[regra] ? API.bloqueio[regra](r) : '' });
  // Ações de cada grid, sempre na mesma ordem (PDF v13): [ícone, texto, ação, regra].
  const ZAP = ['💬', 'Zap', 'zap', 'zap'];
  // O hífen invisível deixa a palavra quebrar certo no botão e no título da coluna: Financia-mentos.
  const FINANCIAMENTOS = 'Financia\u00ADmentos';
  const ACOES = {
    pendentes: [['📜', 'Certificado', 'certificado', 'certificado'], ['🔎', 'SPC / Serasa', 'spc', 'spc'], ['✅', 'Aprovar', 'aprovar', 'aprovar'],
      ['✏️', 'Pedir correção', 'falta', 'falta'], ['⛔', 'Recusar', 'recusar', 'recusar'], ZAP],
    cadastrados: [['📜', 'Termo aceito', 'termo', 'termo'], ['👥', 'Corretores', 'corretores'], ['🏠', FINANCIAMENTOS, 'financiamentos'],
      ['🏦', 'Dados bancários', 'f-abrir', 'conta'], ZAP, ['⏸️', 'Inativar', 'desativar', 'inativar']],
    recusados: [['🔁', 'Reabrir cadastro', 'reabrir'], ZAP],
    inativos: [['▶️', 'Reativar', 'reativar'], ZAP]
  };
  const acoesDe = (r, visao = API.visao(r)) => ACOES[visao].map(a => bt(r, ...a)).join('');
  const acoesFicha = r =>
    '<div class="cor-acoes">' +
    acoesDe(r) +
    // Conferir docs só na ficha (16/12/2026), levando à seção de documentos.
    bt(r, '📑', 'Conferir docs', 'conferir') +
    (r.contrato && API.visao(r) !== 'cadastrados' ? bt(r, '📜', 'Termo aceito', 'termo', 'termo') : '') +
    // Comprovante bancário: só em cadastro antigo que enviou o arquivo.
    (r.d.comprovante_bancario ? bt(r, '📤', 'Comprov.', 'enviar-comprov', 'enviar') : '') +
    bt(r, '🕘', 'Histórico', 'hist') +
    '</div>';
  // Conferência de documentos na própria ficha, um item por linha (padrão do grid único).
  const assinaturaDocsCor = r => DOCS.map(f => f.id + ':' + (r.d.anexos?.[f.id] || r.d[f.id] || '')).join('|');
  function conferenciaAtualCor(r) {
    const assinatura = assinaturaDocsCor(r);
    E().conferencia = E().conferencia || {};
    const atual = E().conferencia[r.id];
    if (!atual || atual.assinatura !== assinatura) E().conferencia[r.id] = { assinatura, est: {} };
    return E().conferencia[r.id];
  }
  const statusDocCor = (r, f) => (f.id === 'certificado' ? r.cert : r.comprov);
  const resultadoDocCor = (r, f) => {
    const st = statusDocCor(r, f);
    if (st === 'ok') return { st: 'ok' };
    if (st === 'erro') return { st: 'erro', motivo: r.correcao?.docs?.[f.id] || r.correcao?.motivo || '' };
    return conferenciaAtualCor(r).est[f.id] || null;
  };
  const podeConferirDocs = r => r.status === 'concluido' && API.docsAConferir(r).length > 0;
  function docCardCor(r, f) {
    const res = resultadoDocCor(r, f);
    const tag =
      res?.st === 'ok'
        ? ADM.tag('Correto ✓')
        : res?.st === 'erro'
          ? ADM.tag('Com erro: ' + res.motivo, 'erro')
          : '<span class="fc-tag">Aguardando conferência</span>';
    const arquivo = r.d[f.id];
    const abrir = arquivo ? '<button type="button" class="mini" data-act="cor-doc-arquivo" data-id="' + r.id + '" data-k="' + f.id + '">Abrir</button>' : '';
    const decisoes =
      arquivo && podeConferirDocs(r) && API.docsAConferir(r).includes(f.id)
        ? '<button type="button" class="btn verde mini" data-act="cor-doc-ok" data-id="' +
          r.id +
          '" data-k="' +
          f.id +
          '">Confirmar</button>' +
          '<button type="button" class="btn verm-cont mini" data-act="cor-doc-erro" data-id="' +
          r.id +
          '" data-k="' +
          f.id +
          '">Recusar</button>'
        : '';
    const nome = arquivo ? '<small>' + esc(arquivo) + '</small>' : '<small>Não enviado' + (f.id === 'comprovante_bancario' ? ' (opcional)' : '') + '</small>';
    return (
      '<div class="dc-item adv-doc-item ' +
      (res?.st || '') +
      '"><span class="dc-ico">📄</span>' +
      '<div><b>' +
      esc(f.l) +
      '</b><div class="dc-meta">' +
      nome +
      tag +
      '</div></div>' +
      abrir +
      decisoes +
      '</div>'
    );
  }
  async function concluirConferenciaCor(r) {
    const pendentes = API.docsAConferir(r),
      est = conferenciaAtualCor(r).est,
      resultado = {};
    let faltam = 0;
    for (const id of pendentes) {
      const v = est[id];
      if (!v || (v.st !== 'ok' && !(v.st === 'erro' && v.motivo))) {
        faltam += 1;
        continue;
      }
      const f = DOCS.find(d => d.id === id);
      const doc = await prepararDocumento(r, f);
      resultado[id] = { st: v.st, motivo: v.motivo || '', versao: { arquivo: r.d[id], ref: r.d.anexos?.[id] }, disponivel: doc.disponivel };
    }
    if (faltam) {
      LS.toast('Faltam ' + faltam + (faltam === 1 ? ' documento' : ' documentos') + ' para concluir a conferência.');
      LS.render();
      return;
    }
    if (!Object.keys(resultado).length) return;
    const ret = A.conferirDocumentos(r.id, resultado);
    delete E().conferencia[r.id];
    concluir(ret, 'Documentos conferidos.');
  }
  const tempoDesde = ts => {
    const min = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (min < 1) return 'agora';
    if (min < 60) return 'há ' + min + ' min';
    const h = Math.floor(min / 60);
    return h < 24 ? 'há ' + h + ' h' : 'há ' + Math.floor(h / 24) + (h < 48 ? ' dia' : ' dias');
  };
  const situacaoComprovante = r => {
    if (!r.d.comprovante_bancario) return 'Sem comprov. bancário';
    if (r.comprovEnvio) return 'Comprov. enviado ' + tempoDesde(r.comprovEnvio.ts);
    return r.comprov === 'ok' ? 'Comprov. a enviar' : r.comprov === 'erro' ? 'Comprov. com erro' : 'Comprov. a conferir';
  };
  // Selo do envio: quem enviou, há quanto tempo e a data e hora.
  const seloComprovante = r =>
    r.comprovEnvio
      ? '<button type="button" class="adv-status" data-act="cor-comprov-info" data-id="' +
        esc(r.id) +
        '">' +
        UI.selo('Comprovante enviado ao financeiro', 'verde') +
        '</button><small class="cor-envio">' +
        esc(r.comprovEnvio.por + ' · ' + tempoDesde(r.comprovEnvio.ts) + ' · ' + r.comprovEnvio.em) +
        '</small>'
      : '';
  const bancosCurto = b => b.replace('Caixa Econômica Federal', 'Caixa').replace('Banco do Brasil', 'BB');
  const modalidadesDe = d => (d.modalidades || []).map(m => (m === 'Outra' && d.outra_modalidade ? d.outra_modalidade : m));
  // Até 2 itens na linha; o restante abre num clique.
  const celulaLista = (r, itens, act, curto = x => x) =>
    '<td><div class="cor-bancos">' +
    (itens.slice(0, 2).map(b => '<span class="sv-tag">' + esc(curto(b)) + '</span>').join('') || '<small>—</small>') +
    (itens.length > 2 ? '<button type="button" class="cod-bt" data-act="' + act + '" data-id="' + esc(r.id) + '">+' + (itens.length - 2) + '</button>' : '') +
    '</div></td>';
  const texto = v => '<td>' + esc(v || '—') + '</td>';

  // ---------- quatro grids: Pendentes, Cadastrados, Recusados e Inativos ----------
  const VISOES = {
    pendentes: 'Pendentes',
    cadastrados: 'Cadastrados',
    recusados: 'Recusados',
    inativos: 'Inativos'
  };
  const celNome = r => {
    const n = (r.d.assessores || []).length;
    const assessores = n ? n + (n === 1 ? ' assessor' : ' assessores') : 'Sem assessores';
    return ADM.codNome({ cod: r.id, nome: r.d.nome_completo, detalhe: r.status === 'ativo' ? esc(assessores) : '' });
  };
  const celPrazo = r => {
    const p = API.prazo(r);
    if (!p.corre) return '<td><small>' + (r.status === 'corrigir' ? 'Aguardando o reenvio' : 'Já respondido') + '</small></td>';
    const h = Math.max(1, Math.floor(Math.abs(p.resta)));
    return '<td>' + UI.selo(p.vencido ? 'Vencido há ' + h + ' h' : 'Restam ' + h + ' h', p.vencido ? 'vermelho' : 'verde') + '</td>';
  };
  const certificado = r => (!r.d.certificado ? 'Sem certificado' : r.cert === 'ok' ? 'Certificado conferido' : r.cert === 'erro' ? 'Certificado com erro' : 'Certificado a conferir');
  const base = r => celNome(r) + texto(r.d.cidade_moradia);
  const bancosEModalidades = r => celulaLista(r, r.d.bancos_correspondencia || [], 'cor-bancos', bancosCurto) + celulaLista(r, modalidadesDe(r.d), 'cor-especialidades');
  const parecerCels = p => '<td>' + esc(p?.em || 'Sem registro') + '</td><td>' + esc(p?.motivo || 'Sem registro') + '</td>' + texto(p?.por || 'ADM interna');
  const GRIDS = {
    pendentes: {
      colunas: ['Código / Nome', 'Cidade', 'Bancos', 'Modalidades', 'Enviado em', 'Prazo ' + D.PRAZO_ANALISE_H + ' h', 'Situação'],
      linha: r => base(r) + bancosEModalidades(r) + texto(API.enviadoEm(r)) + celPrazo(r) + '<td>' + seloCadastro(r) + '<small>' + certificado(r) + '</small></td>'
    },
    cadastrados: {
      colunas: ['Código / Nome', 'Cidade', 'Bancos', 'Modalidades', 'Corretores', FINANCIAMENTOS, 'Conta bancária', 'Aprovado em'],
      linha: r => base(r) + bancosEModalidades(r) + texto(String(API.corretoresDe(r).length)) + texto(String((r.financiamentos || []).length)) +
        texto({ sem_conta: 'Não', incompleta: 'Incompleta' }[r.fin] || 'Sim') + texto(r.aprovadoEm || r.contrato?.em)
    },
    recusados: { colunas: ['Código / Nome', 'Cidade', 'Recusado em', 'Motivo', 'Por'], linha: r => base(r) + parecerCels(r.recusa) },
    inativos: { colunas: ['Código / Nome', 'Cidade', 'Inativado em', 'Motivo', 'Por'], linha: r => base(r) + parecerCels(r.desativacao) }
  };
  const DESCRICOES = {
    pendentes: 'Cadastros aguardando a ADM. O prazo de ' + D.PRAZO_ANALISE_H + ' horas conta a partir do envio.',
    cadastrados: 'Correspondentes aprovados, com corretores, financiamentos e conta bancária.',
    recusados: 'Cadastros não aprovados. Reabrir devolve o cadastro para Pendentes.',
    inativos: 'Cadastros inativados. Nada é apagado: reativar devolve o cadastro para Cadastrados.'
  };

  // Linha de produção de Pendentes. Convidado e Em cadastro mostram quem criou a conta e ainda não enviou.
  function pendentes(todos, rota) {
    const parados = API.emPreenchimento();
    const naEstacao = v => todos.filter(r => API.estacao(r) === v);
    const doPreenchimento = v => parados.filter(e => v === 'preenchendo' || e.estacao === v);
    const PRE = ['convidado', 'em_cadastro', 'preenchendo'];
    const atual = E().aba[rota || MOD.codigo] || (rota === 'preenchendo' ? rota : 'todos');
    const estacoes = D.ESTACOES_ADM.map(e => {
      const n = PRE.includes(e.v) ? doPreenchimento(e.v).length : naEstacao(e.v).length;
      return { ...e, n, on: e.v === atual, adm: !!e.adm && n > 0 };
    });
    const enviados = todos.filter(r => API.visao(r) === 'pendentes');
    const navegacao = ADM.linhaProducao(estacoes, {
      filtros: [
        { v: 'todos', txt: 'Todos', guia: 'Enviados e pendentes.', ico: '☰', n: enviados.length, on: atual === 'todos' },
        { v: 'preenchendo', txt: 'Preenchendo', guia: 'Ainda não enviaram.', ico: '✍️', n: parados.length, on: atual === 'preenchendo' }
      ]
    });
    if (!PRE.includes(atual)) return { navegacao, lista: atual === 'todos' ? enviados : naEstacao(atual), extras: [] };
    const fora = parados.filter(e => !doPreenchimento(atual).includes(e)).map(e => e.id);
    return { navegacao, lista: [], extras: ADM.preenchendo(MOD.codigo, { busca: E().busca, colunas: 8, fora }).linhas };
  }

  function grade(rota) {
    const visao = VISOES[rota] ? rota : 'pendentes';
    const todos = API.lista();
    const g = GRIDS[visao];
    const daVisao = visao === 'pendentes' ? pendentes(todos, rota) : { navegacao: '', lista: todos.filter(r => API.visao(r) === visao), extras: [] };
    const abas = '<div class="abas">' + Object.entries(VISOES).map(([v, nome]) =>
      '<button type="button" class="' + (v === visao ? 'on' : '') + '" data-act="ir" data-v="' + MOD.codigo + '/' + v + '">' + nome + ' <span>' + todos.filter(r => API.visao(r) === v).length + '</span></button>'
    ).join('') + '</div>';
    const linhas = filtrar(ADM.ordenarCadastros(daVisao.lista, { grupo: r => API.grupoCadastro(r) })).map(r =>
      '<tr>' + g.linha(r) + '<td class="acoes">' + bt(r, '📄', 'Ver cadastro', 'abrir') + acoesDe(r, visao) + '</td></tr>'
    );
    return shell(
      [{ txt: VISOES[visao] }],
      '<div class="cor-cadastros cor-grid cor-' + visao + '">' +
        ADM.grade({
          titulo: 'Correspondentes Bancários',
          desc: DESCRICOES[visao],
          busca: E().busca,
          buscaPh: 'Nome, código, CPF/CNPJ ou cidade',
          navegacao: abas + daVisao.navegacao,
          gpadT: 'CORRESPONDENTES · ' + VISOES[visao].toUpperCase() + ' (ADM)',
          colunas: [...g.colunas, 'Ações'],
          linhas: [...linhas, ...daVisao.extras],
          vazio: 'Nenhum correspondente aqui.'
        }) +
        '</div>',
      rota ? { act: 'ir', v: MOD.codigo } : { act: 'ir', v: '' }
    );
  }

  function ficha(r) {
    const d = r.d,
      onde = API.visao(r);
    const valor = f =>
      f.tipo === 'upload' && d[f.id]
        ? '<span class="fc-doc">📄 ' +
          esc(d[f.id]) +
          '</span> <button class="fc-abrir" data-act="cor-doc-arquivo" data-id="' +
          r.id +
          '" data-k="' +
          f.id +
          '">👁 Abrir</button>'
        : ADM.valorFicha(f, d);
    const etapas = D.etapas.map((e, i) => ({
      titulo: e.titulo,
      tag: r.status === 'corrigir' && r.correcao?.etapas.includes(i) ? ADM.tag('Correção pedida', 'erro') : ADM.tag('Completa ✓'),
      restrito:
        i === D.ETAPA.conta
          ? 'Dados bancários e Pix: acesso exclusivo do financeiro (Dados bancários · financeiro). Status da conferência: ' + D.STATUS_FIN[r.fin].txt + '.'
          : '',
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(f => C.visivel(f, d) && f.tipo !== 'info').map(f => ({ l: f.l, v: valor(f), largo: (f.span || 1) >= 2 || f.tipo === 'aceite' }))
      })).filter(s => s.campos.length)
    }));
    etapas.unshift({
      avulsa: 'DOCUMENTOS',
      titulo: 'Documentos para conferência',
      tag: ADM.tag(
        API.docsOk(r) ? 'Conferidos ✓' : r.status === 'corrigir' ? 'Correção pedida' : API.docsAConferir(r).length ? 'A conferir' : 'Aguardando envio',
        API.docsOk(r) ? 'ok' : r.status === 'corrigir' ? 'erro' : ''
      ),
      secoes: [],
      extra:
        '<div class="fc-sec cor-docs-conferencia"><div class="fc-sec-t">Certificado de correspondente</div>' +
        (podeConferirDocs(r)
          ? '<div class="aviso">Confira um documento por linha e use <b>Confirmar</b> ou <b>Recusar</b>.' +
            ' Já revisados: <b>' +
            API.docsAConferir(r).filter(id =>
              resultadoDocCor(
                r,
                DOCS.find(f => f.id === id)
              )
            ).length +
            ' de ' +
            API.docsAConferir(r).length +
            '</b>.</div>'
          : '') +
        docsDe(r).map(f => docCardCor(r, f)).join('') +
        '</div>'
    });
    return shell(
      [{ txt: VISOES[onde], act: 'ir', v: MOD.codigo + '/' + onde }, { txt: 'Ficha do correspondente' }],
      ADM.ficha({
        aceites: { campos: D.aceitesEnvio, d },
        nome: d.nome_completo,
        linha: r.id + ' · ' + (ADM.identificacaoFicha('cpf_cnpj', D.documento(d)) || '—') + ' · ' + d.cidade_moradia + '/' + d.uf + ' · enviado em ' + r.criado,
        selo: seloCadastro(r) + ' ' + seloComprovante(r),
        acoes: acoesFicha(r),
        consulta: { api: API, id: r.id, documentos: cadastro => ADM.documentosFicha(cadastro, docsDe(cadastro), prepararDocumento) },
        prog: {
          pct: 100,
          passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: r.status === 'corrigir' && r.correcao?.etapas.includes(i) ? 'falta' : 'ok' }))
        },
        etapas,
        historico: r.hist.slice().reverse()
      }),
      { act: 'ir', v: MOD.codigo + '/' + onde }
    );
  }

  // ---------- Grid 2 · Dados bancários e Pix (exclusivo do financeiro) ----------
  function financeiro() {
    const abas = [
      { v: 'g1', txt: 'A conferir', st: 'conferir' },
      { v: 'g2', txt: 'Divergentes', st: 'divergente' },
      { v: 'g3', txt: 'Conferidos', st: 'conferido' }
    ];
    const aba = abas.find(a => a.v === E().aba.financeiro) || abas[0],
      todos = API.lista();
    const linhas = filtrar(todos.filter(r => r.fin === aba.st)).map(r => {
      const d = r.d;
      return (
        '<tr>' +
        cel('<span class="cod">' + r.id + '</span>', esc(d.nome_completo)) +
        cel(esc(d.favorecido_nome), esc(LS.mascarar('doc', d.favorecido_cpf_cnpj))) +
        cel(
          esc((d.banco || '').split(' · ')[1] || ''),
          'ag. ' + esc(d.agencia) + ' · conta ' + esc(LS.mascarar('conta', d.numero_conta)) + ' · ' + esc(d.tipo_conta)
        ) +
        cel(
          'Chave Pix',
          esc(/@/.test(d.chave_pix) ? d.chave_pix.replace(/^(.{2}).*(@.*)$/, '$1•••$2') : d.chave_pix ? '•••' + String(d.chave_pix).slice(-3) : 'Não informada')
        ) +
        UI.cel(UI.selo(D.STATUS_FIN[r.fin].txt, D.STATUS_FIN[r.fin].cor), esc(situacaoComprovante(r))) +
        '<td class="acoes">' +
        gb({ ico: '📂', txt: 'Abrir', act: 'cor-f-abrir', id: r.id, prim: true }) +
        bt(r, '🧾', 'Comprov.', 'f-comp', 'comprovante') +
        bt(r, '✅', 'Conferir', 'f-conferir', 'conferirBancarios') +
        bt(r, '⚠️', 'Divergente', 'f-divergente', 'divergencia') +
        bt(r, '🕘', 'Histórico', 'hist') +
        '</td></tr>'
      );
    });
    return shell(
      [{ txt: 'Dados bancários · financeiro' }],
      ADM.grade({
        titulo: 'Dados bancários e Pix',
        desc: 'Exclusivo do financeiro: confira a titularidade, a conta e o Pix antes de liberar pagamentos e cobranças. Cada acesso fica registrado.',
        busca: E().busca,
        buscaPh: 'Buscar por nome ou código',
        abas: abas.map(a => ({ ...a, n: todos.filter(r => r.fin === a.st).length, on: a === aba })),
        gpadT: aba.txt.toUpperCase() + ' (FINANCEIRO)',
        colunas: ['Correspondente', 'Favorecido', 'Conta', 'Pix', 'Status', 'Ações'],
        linhas
      })
    );
  }

  // ---------- Fila de consultas (ApiCorrespondentes.consultas) ----------
  // Grade única para os pedidos dos outros módulos. CPF mascarado na linha; completo só ao abrir para consultar (fica no histórico).
  const Q = API.consultas;
  const NOME_MOD = { corretores: 'Corretores', locatarios: 'Locatários', investidores: 'Investidores', compradores: 'Compradores', escreventes: 'Escreventes' };
  const ABERTA = ['aguardando', 'analise'],
    FINAL = ['respondida', 'aprovado', 'negado', 'cancelada'];
  const ABAS_Q = [
    { v: 'g1', txt: 'Aguardando', f: x => ABERTA.includes(x.status) },
    { v: 'g2', txt: 'Atrasadas (+' + Q.SLA_H + ' h)', f: x => Q.prazo(x).atrasada },
    { v: 'g3', txt: 'Respondidas', f: x => FINAL.includes(x.status) }
  ];
  const seloQ = x => UI.selo(Q.STATUS[x.status].txt, Q.STATUS[x.status].cor);
  const prazoTxt = x => {
    if (x.status !== 'aguardando') return x.respostaEm ? 'respondida em ' + x.respostaEm : 'com o banco';
    const p = Q.prazo(x);
    if (p.atrasada) return '⚠ atrasada há ' + Math.floor(p.horas - Q.SLA_H) + ' h · ' + (x.lembretes || 0) + ' lembrete(s)';
    const min = Math.max(0, Math.round(p.resta * 60));
    return 'restam ' + Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min';
  };
  const resultadoTxt = x => {
    if (x.tipo === 'SPC') return x.resultado ? Q.RESULTADO_SPC[x.resultado] : x.status === 'respondida' ? 'registrado na origem' : '—';
    if (x.status === 'aprovado') return 'Aprovado ' + (x.valor_aprovado || '');
    if (x.status === 'negado') return 'Negado';
    return x.banco ? 'Banco: ' + x.banco : '—';
  };
  const filtrarQ = l => {
    const b = E().busca.toLowerCase().trim();
    if (!b) return l;
    return l.filter(x => x.id.toLowerCase().includes(b) || x.ref_id.toLowerCase().includes(b) || x.nome.toLowerCase().includes(b));
  };
  const acoesQ = x =>
    bt(x, '👤', 'Definir quem', 'q-resp', 'definirQuem') +
    gb({ ico: '🔎', txt: x.tipo === 'SPC' ? 'Consultar' : 'Analisar', act: 'cor-q-abrir', id: x.id, prim: true, motivo: API.bloqueio.consultar(x) }) +
    bt(x, '📎', 'Anexo', 'q-anexo', 'anexo') +
    bt(x, '🕘', 'Histórico', 'q-hist');
  function fila() {
    Q.verificarPrazos();
    const todos = Q.lista(),
      aba = ABAS_Q.find(a => a.v === E().aba.consultas) || ABAS_Q[0];
    const linhas = filtrarQ(todos.filter(aba.f)).map(
      x =>
        '<tr class="' +
        (Q.prazo(x).atrasada ? 'nova' : '') +
        '">' +
        cel('<span class="cod">' + esc(x.id) + '</span>', esc(Q.TIPOS[x.tipo].nome)) +
        cel(esc(NOME_MOD[x.modulo] || x.modulo), esc(x.ref_id) + ' · por ' + esc(x.solicitante)) +
        cel('<span class="nm">' + esc(x.nome) + '</span>', esc(LS.mascarar('cpf', x.cpf)) + (x.cidade ? ' · ' + esc(x.cidade) : '')) +
        cel(esc(prazoTxt(x)), esc(x.correspondente_nome || 'fila geral')) +
        '<td>' +
        seloQ(x) +
        '<small>' +
        esc(resultadoTxt(x)) +
        '</small></td><td class="acoes">' +
        acoesQ(x) +
        '</td></tr>'
    );
    return shell(
      [{ txt: 'Fila de consultas' }],
      ADM.grade({
        titulo: 'Fila de consultas · SPC e crédito',
        desc:
          'Pedidos de Corretores, Locatários e Compradores (SPC/Serasa) e de Investidores (pré-análise de crédito), sempre com o consentimento do titular. ' +
          'Prazo de ' +
          Q.SLA_H +
          ' h; depois, lembrete a cada ' +
          Q.LEMBRETE_H +
          ' h.',
        busca: E().busca,
        buscaPh: 'Buscar por pedido (SPC-0001), cadastro de origem ou nome',
        abas: ABAS_Q.map(a => ({ ...a, n: todos.filter(a.f).length, on: a === aba })),
        gpadT: aba.txt.toUpperCase() + ' (CORRESPONDENTE)',
        colunas: ['Pedido', 'Origem', 'Titular', 'Prazo e responsável', 'Status', 'Ações'],
        linhas,
        vazio: 'Nenhum pedido nesta aba.'
      })
    );
  }
  const linhaQuadroQ = () => {
    const l = Q.lista();
    return l.filter(x => ABERTA.includes(x.status)).length + ' abertas · ' + l.filter(x => Q.prazo(x).atrasada).length + ' atrasadas';
  };

  // cadastros parados esperando a ADM → lembrete nas mensagens da ADM
  const lembrete = () =>
    API.lembrarAdm(
      'ADM interna',
      API.lista()
        .map(r => {
          const n = r.id + ' · ' + r.d.nome_completo + ': ';
          if (r.status === 'concluido')
            return (
              n +
              (!r.d.certificado
                ? 'aguardando o certificado (Pedir correção)'
                : API.docsAConferir(r).length
                  ? 'conferir os documentos'
                  : API.podeEnviarComprovante(r)
                    ? 'enviar o comprovante bancário ao financeiro'
                    : 'aprovar o cadastro') +
              (API.prazo(r).vencido ? ' · prazo de ' + D.PRAZO_ANALISE_H + ' h vencido' : '')
            );
          if (r.fin === 'conferir') return n + 'financeiro: conferir conta e Pix';
          return '';
        })
        .filter(Boolean)
    );

  ADM.registrar({
    ...MOD,
    icone: 'banco',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: 'Cadastro de correspondentes bancários parceiros · primeira página do módulo',
    dependencias: [
      {
        rota: 'financeiro',
        tit: 'Dados bancários · financeiro',
        icone: 'dinheiro',
        destino: 'Setor Financeiro da Rede Love Sale (módulo desenvolvido por outra equipe, com acesso restrito LGPD).',
        motivo:
          'a conferência de conta bancária e PIX não faz parte da aprovação cadastral da ADM Interna. ' +
          'Este card foi movido para cá para não misturar com o fluxo de cadastro de Correspondentes, ' +
          'ficando apenas como referência temporária até a integração com o Setor Financeiro.',
        pendencias: () => API.lista().filter(r => r.fin === 'conferir' && r.status !== 'inativo').length,
        linha: () => API.lista().filter(r => ['conferir', 'divergente'].includes(r.fin)).length + ' a conferir ou divergentes'
      },
      {
        rota: 'consultas',
        tit: 'Fila de consultas SPC e crédito',
        icone: 'alerta',
        destino: 'Área de Trabalho do Correspondente Bancário (desenvolvida por outra equipe).',
        motivo:
          'esta fila não pertence à ADM Interna — quem responde é o Correspondente Bancário ' +
          '(consultas de SPC de Corretores, Locatários e Compradores e pré-análise de crédito de Investidores). ' +
          'Foi mantida aqui temporariamente apenas para permitir simular o retorno do Correspondente e destravar os fluxos de aprovação nos testes.',
        pendencias: () => Q.lista().filter(x => ABERTA.includes(x.status)).length,
        linha: linhaQuadroQ
      }
    ],
    grid: r => [API.visao(r), API.estacao(r)],
    situacao: r => [statusAdm(r).txt, D.STATUS[r.status].cor],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota || rota === MOD.codigo) return ['cor-grid', MOD.nome, grade('')];
      if (VISOES[rota] || rota === 'preenchendo') return ['cor-grid', 'ADM · ' + (VISOES[rota] || 'Preenchendo'), grade(rota)];
      if (rota === 'financeiro') return ['cor-financeiro', 'ADM · Correspondentes · Dados bancários (financeiro)', financeiro()];
      if (rota === 'consultas') return ['cor-consultas', 'ADM · Correspondentes · Fila de consultas', fila()];
      const f = /^ficha\/(COR-\d+)$/.exec(rota);
      if (f && reg(f[1])) return ['cor-ficha', 'ADM · Ficha do correspondente', ficha(reg(f[1]))];
      if (rota === 'mensagens')
        return [
          'cor-mensagens',
          'ADM · Correspondentes · Mensagens',
          ADM.telaMensagens(MOD, msgsAdm(), ['CADASTRO', 'AVISOS'], () => API.marcarLidas(m => m.para === 'ADM interna'))
        ];
      if (rota === 'mensagens-padrao')
        return [
          'cor-mensagens-padrao',
          'ADM · Correspondentes · Mensagens padrão',
          shell(
            [{ txt: 'Mensagens padrão' }],
            ADM.mensagensPadrao({
              itens: D.MENSAGENS,
              sel: E().msgPadrao,
              previa: m =>
                ADM.previaMensagem(
                  m.titulo,
                  m.texto.replace(/\[nome_completo\]/g, 'Juliana Freitas Moraes').replace(/\[cod_correspondente\]/g, 'COR-0004'),
                  m.id
                )
            })
          )
        ];
      return null;
    }
  });

  // ---------- ações (as regras estão em ApiCorrespondentes.acoes) ----------
  LS.acao('cor-abrir', el => LS.ir(MOD.codigo + '/ficha/' + el.dataset.id));
  LS.acao('cor-zap', el => {
    const r = reg(el.dataset.id);
    ADM.zap({
      api: API,
      nome: r.d.nome_completo,
      cod: r.id,
      papel: 'Correspondente bancário',
      selo: selo(r.status),
      tel: r.d.telefone,
      email: r.d.email,
      linhas: [
        ['🏦 Bancos', (r.d.bancos_correspondencia || []).join(', ')],
        ['📍 Cidade', r.d.cidade_moradia]
      ]
    });
  });
  const concluir = (resultado, mensagem) => {
    LS.toast(resultado.ok ? mensagem : resultado.erro);
    if (!resultado.ok) return false;
    LS.render();
    return true;
  };
  const metadados = (por, em) => '<p class="mp"><b>Por</b> ' + esc(por || 'Sem registro') + '<br><b>Em</b> ' + esc(em || 'Sem registro') + '</p>';
  LS.acao('cor-status', el => {
    const r = reg(el.dataset.id);
    const status = statusAdm(r);
    const parecer = { corrigir: r.correcao, recusado: r.recusa, inativo: r.desativacao }[r.status];
    const detalhes = parecer
      ? '<p class="mp"><b>Motivo</b><br>' + esc(parecer.motivo || 'Sem registro').replace(/\n/g, '<br>') + '</p>' + metadados(parecer.por, parecer.em)
      : '';
    LS.modal({ titulo: status.txt, corpo: '<p class="mp">' + esc(status.desc) + '</p>' + detalhes });
  });
  LS.acao('cor-bancos', el => {
    const r = reg(el.dataset.id);
    const bancos = r.d.bancos_correspondencia || [];
    LS.modal({
      titulo: 'Bancos atendidos · ' + r.d.nome_completo,
      corpo:
        '<div class="fc-chips">' +
        bancos.map(b => '<span>' + esc(b) + '</span>').join('') +
        '</div>' +
        (r.d.outros_bancos ? '<p class="mp sep-topo">Outros: ' + esc(r.d.outros_bancos) + '</p>' : '')
    });
  });
  LS.acao('cor-especialidades', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Modalidades de crédito · ' + r.d.nome_completo,
      corpo:
        '<div class="fc-chips">' +
        modalidadesDe(r.d).map(i => '<span>' + esc(i) + '</span>').join('') +
        '</div>' +
        (r.d.faixa_valor?.length ? '<p class="mp sep-topo">Faixas de valor: <b>' + esc(r.d.faixa_valor.join(' · ')) + '</b></p>' : '')
    });
  });
  const DOCS = [
    { id: 'certificado', l: 'Certificado de correspondente' },
    { id: 'comprovante_bancario', l: 'Comprovante bancário', log: 'financeiro' }
  ];
  // O comprovante bancário não é mais pedido (PDF v13): só aparece em cadastro antigo que já enviou.
  const docsDe = r => DOCS.filter(f => f.id === 'certificado' || r.d[f.id]);
  const bancarios = d => [
    ['Banco', d.banco],
    ['Agência', d.agencia],
    ['Conta', d.numero_conta],
    ['Tipo de conta', d.tipo_conta],
    ['Favorecido', d.favorecido_nome],
    ['CPF/CNPJ do favorecido', d.favorecido_cpf_cnpj],
    ['Chave Pix', d.chave_pix]
  ];
  const prepararDocumento = async (r, f) => {
    const ref = r.d.anexos?.[f.id];
    const exemplo = ref === 'exemplo';
    const previa = ref && !exemplo ? ref : 'cor-exemplo-' + f.id;
    const disponivel = exemplo || (await C.carregarArquivo(ref, previa));
    return {
      chave: f.id,
      nome: f.l,
      arquivo: r.d[f.id],
      exemplo,
      previa,
      disponivel,
      log: f.log,
      dados: f.id === 'comprovante_bancario' ? bancarios(r.d) : []
    };
  };
  const verDocumento = d => C.verArquivo(d.nome, d.arquivo, d.chave, d.exemplo, d.previa);
  // Certificado pelo grid: mostra o arquivo e registra o parecer. Recusar o arquivo pede a correção ao correspondente (M4).
  LS.acao('cor-certificado', el => {
    const r = reg(el.dataset.id);
    const aConferir = r.status === 'concluido' && API.docsAConferir(r).includes('certificado');
    const parecer = async (st, motivo = '') => {
      const doc = await prepararDocumento(r, DOCS[0]);
      const versao = { arquivo: r.d.certificado, ref: r.d.anexos?.certificado };
      concluir(A.conferirCertificado(r.id, { st, motivo, versao, disponivel: doc.disponivel }), st === 'ok' ? 'Certificado conferido.' : 'Correção pedida ao correspondente.');
    };
    LS.modal({
      titulo: 'Certificado · ' + r.d.nome_completo,
      corpo:
        '<p class="mp"><b>' + esc(r.d.certificado) + '</b><br>' + esc(certificado(r)) + '</p>' +
        (r.cert === 'ok' ? metadados(r.certPor, r.certEm) : '') +
        '<p class="linha"><button type="button" class="btn azul" data-act="cor-doc-arquivo" data-k="certificado" data-id="' + esc(r.id) + '">Abrir certificado</button></p>' +
        (aConferir ? '<p class="mp">Depois de abrir o arquivo, confirme se ele está correto.</p>' : ''),
      botoes: [
        ...(aConferir
          ? [
              { txt: 'Confirmar certificado', cls: 'verde', fn: () => void parecer('ok') },
              {
                txt: 'Recusar certificado',
                cls: 'verm-cont',
                fn: () => {
                  setTimeout(() => motivoModal({
                    titulo: 'Recusar certificado · ' + r.d.nome_completo,
                    guia: 'O correspondente recebe a mensagem de correção e reenvia só este arquivo.',
                    botao: 'Recusar certificado',
                    cls: 'verm',
                    fn: motivo => (motivo.trim() ? { ok: true, motivo: motivo.trim() } : { ok: false, erro: 'Escreva o motivo.' }),
                    depois: ret => void parecer('erro', ret.motivo)
                  }), 0);
                }
              }
            ]
          : []),
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  });
  // SPC/Serasa do próprio correspondente, autorizado no cadastro 7. Abrir mostra o CPF completo e fica no histórico.
  LS.acao('cor-spc', el => {
    const r = reg(el.dataset.id);
    if (!ADM.registrarConsultaFicha(API, r.id, 'dados')) return;
    const doc = D.documento(r.d);
    const item = (v, txt) => '<label class="ck"><input type="radio" name="cor_spc" value="' + v + '"' + (r.spc?.resultado === v ? ' checked' : '') + '> <span>' + esc(txt) + '</span></label>';
    LS.modal({
      titulo: 'SPC / Serasa · ' + r.d.nome_completo,
      corpo:
        '<div class="aviso">Consulta autorizada pelo correspondente no cadastro 7. Este acesso ficou registrado.</div>' +
        '<p class="mp">CPF <b>' + esc(r.d.cpf_cnpj) + '</b>' + (doc !== r.d.cpf_cnpj ? ' · CNPJ <b>' + esc(doc) + '</b>' : '') + '</p>' +
        (r.spc ? metadados(r.spc.por, r.spc.em) : '') +
        '<div class="campo"><div class="rot">Resultado <span class="ast">*</span></div><div class="checks">' + Object.entries(Q.RESULTADO_SPC).map(([v, txt]) => item(v, txt)).join('') + '</div></div>' +
        '<label class="campo"><div class="rot">Pendências encontradas (obrigatório se houver restrições)</div><textarea id="cor_spc_pend" class="inp vazio" rows="3" maxlength="600">' + esc(r.spc?.pendencias || '') + '</textarea></label>' +
        '<div class="erro" id="cor_spc_erro" role="alert" hidden></div>',
      botoes: [
        {
          txt: 'Salvar resultado',
          cls: 'verde',
          fn: caixa => {
            const ret = A.registrarSpc(r.id, { resultado: caixa.querySelector('input[name="cor_spc"]:checked')?.value || '', pendencias: document.getElementById('cor_spc_pend').value });
            if (ret.ok) return concluir(ret, 'Resultado da consulta salvo.');
            const erro = document.getElementById('cor_spc_erro');
            erro.textContent = ret.erro;
            erro.hidden = false;
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('cor-termo', el => {
    const r = reg(el.dataset.id);
    if (!ADM.registrarConsultaFicha(API, r.id, 'contrato')) return;
    window.CorrespondentesCampos.verTermo(r.d, r.id, r.contrato.em);
  });
  const listaModal = (titulo, colunas, linhas, vazio) =>
    LS.modal({
      titulo,
      largo: true,
      corpo: linhas.length
        ? '<div class="gpad"><div class="tabwrap"><table class="gadv"><thead><tr>' + colunas.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div></div>'
        : '<div class="tc-vazio"><b>' + vazio + '</b></div>'
    });
  LS.acao('cor-corretores', el => {
    const r = reg(el.dataset.id);
    const linhas = API.corretoresDe(r).map(c => '<tr>' + UI.cel(esc(c.nome), esc(c.id)) + texto(c.cidade) + texto(c.zap) + '</tr>');
    listaModal('Corretores · ' + r.d.nome_completo, ['Corretor', 'Cidade', 'Zap'], linhas, 'Nenhum corretor relacionado ainda.');
  });
  LS.acao('cor-financiamentos', el => {
    const r = reg(el.dataset.id);
    const linhas = API.financiamentosDe(r).map(x => '<tr>' + UI.cel(esc(x.id), esc(x.em)) + UI.cel(esc(x.corretor.nome), esc(x.corretor.id)) +
      UI.cel(esc(x.imovel.endereco || x.imovel.id), esc([x.imovel.id, x.imovel.cidade, x.imovel.valor].filter(Boolean).join(' · '))) + texto(x.observacoes) + '</tr>');
    listaModal('Financiamentos · ' + r.d.nome_completo, ['Financiamento', 'Corretor', 'Imóvel', 'Observações'], linhas, 'Nenhum financiamento salvo ainda.');
  });
  LS.acao('cor-comprov-info', el => {
    const r = reg(el.dataset.id);
    const envio = r.comprovEnvio;
    LS.modal({
      titulo: 'Comprovante bancário · ' + r.id,
      corpo:
        '<p class="mp">O comprovante foi enviado para a conferência do financeiro ' +
        tempoDesde(envio.ts) +
        '.</p>' +
        metadados(envio.por, envio.em) +
        '<p class="mp"><b>Situação no financeiro</b><br>' +
        esc(D.STATUS_FIN[r.fin].txt) +
        '</p>'
    });
  });
  LS.acao('cor-enviar-comprov', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Enviar comprovante bancário',
      texto: 'Enviar o comprovante bancário de <b>' + esc(r.d.nome_completo) + '</b> para a conferência do financeiro?',
      sim: 'Enviar comprovante',
      cls: 'azul',
      fn: () => {
        if (!concluir(A.enviarComprovante(r.id), 'Comprovante enviado ao financeiro.')) return false;
        ADM.destinoDependencia(
          'correspondentes/financeiro',
          'O comprovante bancário foi encaminhado ao Financeiro.',
          r.id,
          r.fin === 'conferido' ? 'g3' : 'g1'
        );
      }
    });
  });
  LS.acao('cor-doc-arquivo', async el => {
    const r = reg(el.dataset.id);
    const campo = DOCS.find(f => f.id === el.dataset.k);
    if (!campo || !r?.d[campo.id]) return;
    const doc = await prepararDocumento(r, campo);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, campo.log || 'documentos')) return;
    LS.render();
    verDocumento(doc);
  });
  LS.acao('cor-conferir', el => {
    const r = reg(el.dataset.id);
    const ir = () => document.querySelector('.cor-docs-conferencia')?.scrollIntoView?.({ block: 'start' });
    if (LS.rota() === MOD.codigo + '/ficha/' + r.id) {
      ir();
      return;
    }
    LS.ir(MOD.codigo + '/ficha/' + r.id, ir);
  });
  LS.acao('cor-doc-ok', el => {
    const r = reg(el.dataset.id);
    conferenciaAtualCor(r).est[el.dataset.k] = { st: 'ok' };
    concluirConferenciaCor(reg(el.dataset.id));
  });
  const motivoModal = ({ titulo, guia, botao, cls, fn, depois }) =>
    LS.modal({
      titulo,
      corpo:
        '<p class="mp">' +
        guia +
        '</p>' +
        '<label class="campo"><div class="rot">Motivo <span class="ast">*</span></div><textarea id="cor_motivo" class="inp vazio" rows="4"></textarea></label>' +
        '<div class="erro" id="cor_motivo_erro" role="alert" hidden></div>',
      botoes: [
        {
          txt: botao,
          cls,
          fn: () => {
            const resultado = fn(document.getElementById('cor_motivo').value);
            if (resultado.ok) return depois(resultado);
            const erro = document.getElementById('cor_motivo_erro');
            erro.textContent = resultado.erro;
            erro.hidden = false;
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  LS.acao('cor-doc-erro', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Recusar documento · ' + r.d.nome_completo,
      guia: 'O correspondente reenvia apenas este arquivo. Os demais pareceres são mantidos.',
      botao: 'Recusar documento',
      cls: 'verm',
      fn: motivo => {
        const texto = String(motivo || '').trim();
        if (!texto) return { ok: false, erro: 'Escreva o motivo.' };
        conferenciaAtualCor(r).est[el.dataset.k] = { st: 'erro', motivo: texto };
        return { ok: true };
      },
      depois: () => concluirConferenciaCor(reg(r.id))
    });
  });
  LS.acao('cor-falta', el => {
    const r = reg(el.dataset.id),
      sel = new Set();
    LS.modal({
      titulo: 'Pedir correção · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O correspondente corrige só as etapas marcadas; as outras respostas continuam salvas.</p><div class="campo"><div class="rot">Etapas para corrigir <span class="ast">*</span></div><div class="chips" id="fi_et">' +
        D.etapas.map((e, i) => '<button type="button" class="chip" data-fi="' + i + '">' + esc(e.nome) + '</button>').join('') +
        '</div></div><label class="campo"><div class="rot">Motivo (até 5 linhas) <span class="ast">*</span></div><textarea id="fi_txt" class="inp vazio" rows="4"></textarea></label><div class="erro" id="fi_err" hidden>Escolha as etapas e escreva o motivo.</div>',
      botoes: [
        {
          txt: 'Enviar pedido',
          cls: 'verm',
          fn: () => {
            const resultado = A.pedirCorrecao(r.id, [...sel].sort(), document.getElementById('fi_txt').value);
            if (!resultado.ok) {
              const erro = document.getElementById('fi_err');
              erro.textContent = resultado.erro;
              erro.hidden = false;
              return false;
            }
            return concluir(resultado, 'Pedido de correção enviado.');
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
    document.getElementById('fi_et').onclick = e => {
      const b = e.target.closest('[data-fi]');
      if (!b) return;
      const i = +b.dataset.fi;
      sel.has(i) ? sel.delete(i) : sel.add(i);
      b.classList.toggle('on');
    };
  });
  LS.acao('cor-aprovar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Aprovar cadastro',
      texto:
        'Aprovar o cadastro de <b>' + esc(r.d.nome_completo) + '</b>? ' +
        (r.contrato ? 'O termo já foi aceito: a área de serviço é liberada agora.' : 'O correspondente ainda precisa aceitar o termo de prestação de serviços.'),
      sim: 'Aprovar',
      cls: 'verde',
      fn: () => concluir(A.aprovar(r.id), 'Cadastro aprovado.')
    });
  });
  LS.acao('cor-recusar', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Recusar cadastro · ' + r.d.nome_completo,
      guia: 'O correspondente recebe o motivo. O cadastro vai para Recusados e pode ser reaberto.',
      botao: 'Recusar cadastro',
      cls: 'verm',
      fn: motivo => A.recusar(r.id, motivo),
      depois: resultado => concluir(resultado, 'Cadastro recusado.')
    });
  });
  LS.acao('cor-reabrir', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Reabrir cadastro',
      texto: 'Reabrir o cadastro de <b>' + esc(r.d.nome_completo) + '</b>? Ele volta para Pendentes, com um novo prazo de ' + D.PRAZO_ANALISE_H + ' horas.',
      sim: 'Reabrir cadastro',
      cls: 'azul',
      fn: () => concluir(A.reabrir(r.id), 'Cadastro reaberto em Pendentes.')
    });
  });
  LS.acao('cor-desativar', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Inativar cadastro · ' + r.d.nome_completo,
      guia: 'O correspondente será avisado. O cadastro vai para Inativos, nada é apagado, e pode ser reativado.',
      botao: 'Inativar',
      cls: 'verm',
      fn: motivo => A.desativar(r.id, motivo),
      depois: resultado => concluir(resultado, 'Cadastro inativado.')
    });
  });
  LS.acao('cor-reativar', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Reativar cadastro · ' + r.d.nome_completo,
      guia: 'O cadastro volta ao grid em que estava antes. O motivo fica no histórico.',
      botao: 'Reativar',
      cls: 'verde',
      fn: motivo => A.reativar(r.id, motivo),
      depois: resultado => concluir(resultado, 'Cadastro reativado.')
    });
  });
  LS.acao('cor-f-abrir', el => {
    const r = reg(el.dataset.id),
      d = r.d;
    A.registrarAcessoBancario(r.id);
    LS.modal({
      titulo: 'Dados bancários · ' + r.id,
      corpo:
        '<div class="aviso">Acesso registrado: usuário, data e hora. No sistema real os dados completos chegam só para o financeiro autorizado.</div>' +
        UI.resumoBloco({
          i: D.ETAPA.conta,
          total: N,
          titulo: 'Conta bancária e Pix',
          d,
          editar: false,
          campos: D.etapas[D.ETAPA.conta].secoes
            .slice(0, 2)
            .flatMap(s => s.campos)
            .filter(f => C.visivel(f, d) && f.tipo !== 'info')
        })
    });
  });
  LS.acao('cor-f-comp', async el => {
    const r = reg(el.dataset.id);
    const doc = await prepararDocumento(r, DOCS[1]);
    if (!el.isConnected || !ADM.registrarConsultaFicha(API, r.id, 'financeiro')) return;
    LS.render();
    verDocumento(doc);
  });
  LS.acao('cor-f-conferir', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Conferir dados bancários',
      texto: 'Confirmar que a conta e o Pix de <b>' + esc(r.d.nome_completo) + '</b> estão no nome e no CPF/CNPJ do cadastro?',
      sim: 'Dados conferidos',
      cls: 'verde',
      fn: () => {
        A.conferirBancarios(r.id);
        LS.render();
      }
    });
  });
  LS.acao('cor-f-divergente', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Dados divergentes · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O correspondente é avisado para corrigir a conta ou o Pix. Pagamentos ficam bloqueados até a nova conferência.</p><label class="campo"><div class="rot">O que está divergente? <span class="ast">*</span></div><textarea id="dv_txt" class="inp vazio" rows="3"></textarea></label><div class="erro" id="dv_err" hidden>Escreva o que está divergente.</div>',
      botoes: [
        {
          txt: 'Marcar divergente',
          cls: 'verm',
          fn: () => {
            const m = document.getElementById('dv_txt').value.trim();
            if (!m) {
              document.getElementById('dv_err').hidden = false;
              return false;
            }
            A.divergenciaBancaria(r.id, m);
            LS.render();
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('cor-hist', el => {
    const r = reg(el.dataset.id);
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
    });
  });

  // ---------- ações da fila de consultas (regras em ApiCorrespondentes.consultas) ----------
  const campoCor = x =>
    '<label class="campo"><div class="rot">Responsável que atende <span class="ast">*</span></div><select id="q_cor" class="inp ok">' +
    '<option value="SUPERADMIN"' +
    (x.correspondente_id === 'SUPERADMIN' ? ' selected' : '') +
    '>SUPERADMIN · Superadmin (Armando · ADM)</option>' +
    API.vitrine()
      .map(c => '<option value="' + esc(c.id) + '"' + (c.id === x.correspondente_id ? ' selected' : '') + '>' + esc(c.id + ' · ' + c.nome) + '</option>')
      .join('') +
    '</select></label>';
  const campoQ = (rotulo, html) => '<label class="campo"><div class="rot">' + rotulo + '</div>' + html + '</label>';
  const erroQ = '<div class="erro" id="q_err" hidden></div>';
  const mostrarErro = txt => {
    const e = document.getElementById('q_err');
    e.textContent = txt;
    e.hidden = false;
    return false;
  };
  const val = id => (document.getElementById(id) || {}).value || '';
  // fn() devolve { ok, erro }: com erro o pop-up fica aberto e mostra a mensagem
  const enviarQ = (fn, aviso, depois) => () => {
    const ret = fn();
    if (!ret.ok) return mostrarErro(ret.erro);
    LS.toast(aviso);
    LS.render();
    depois?.();
  };
  const voltarOrigem = x => {
    if (x.modulo === 'investidores') {
      ADM.destinoDependencia('investidores/financiamentos', 'O resultado do crédito voltou para a fila de Financiamentos.', x.ref_id);
    } else {
      ADM.destino({
        nome: NOME_MOD[x.modulo],
        detalhe: 'A consulta foi respondida. Consulte o resultado na ficha do cadastro.',
        // Compradores não tem rota de ficha: o resultado abre pelo botão SPC do grid.
        rota: x.modulo === 'compradores' ? 'compradores' : x.modulo + '/ficha/' + x.ref_id
      });
    }
  };
  const modalSPC = (x, topo) =>
    LS.modal({
      titulo: 'Consulta SPC/Serasa · ' + x.id,
      corpo:
        topo +
        '<div class="campo"><div class="rot">Resultado <span class="ast">*</span></div><div class="checks">' +
        '<label class="ck"><input type="radio" name="q_res" value="SEM_RESTRICOES"> <span>Sem restrições</span></label>' +
        '<label class="ck"><input type="radio" name="q_res" value="COM_RESTRICOES"> <span>Possui restrições</span></label></div></div>' +
        campoQ('Pendências encontradas (obrigatório com restrições)', '<textarea id="q_pend" class="inp vazio" rows="3"></textarea>') +
        '<p class="ct-mini">Sem comprovante: o registro guarda quem respondeu e a data e a hora.</p>' +
        erroQ,
      botoes: [
        {
          txt: 'Enviar resposta',
          cls: 'verde',
          fn: caixa => {
            const resultado = caixa.querySelector('input[name="q_res"]:checked')?.value || '';
            const pendencias_texto = val('q_pend'),
              { correspondente_id } = x;
            if (resultado === 'COM_RESTRICOES' && !pendencias_texto.trim()) return mostrarErro('Descreva as pendências.');
            return enviarQ(
              () => Q.responderSPC(x.id, { resultado, pendencias_texto, correspondente_id }),
              'Resposta registrada na fila.',
              () => voltarOrigem(x)
            )();
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  const modalBanco = (x, topo) =>
    LS.modal({
      titulo: 'Pré-análise de crédito · ' + x.id,
      corpo: topo + campoQ('Banco da análise <span class="ast">*</span>', '<input id="q_banco" class="inp ok" value="' + esc(x.banco || '') + '">') + erroQ,
      botoes: [
        {
          txt: 'Enviar ao banco',
          cls: 'azul',
          fn: enviarQ(() => Q.enviarAoBanco(x.id, { banco: val('q_banco'), correspondente_id: x.correspondente_id }), 'Pedido em análise no banco.')
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  const modalResultado = (x, topo) =>
    LS.modal({
      titulo: 'Resultado do banco · ' + x.id,
      corpo:
        topo +
        '<p class="mp">Banco: <b>' +
        esc(x.banco) +
        '</b> · ' +
        esc(x.correspondente_nome) +
        '</p>' +
        campoQ('Valor aprovado (se aprovado)', '<input id="q_valor" class="inp vazio" placeholder="' + LS.exemplos.moeda + '">') +
        campoQ('Motivo (se negado)', '<textarea id="q_motivo" class="inp vazio" rows="2"></textarea>') +
        erroQ,
      botoes: [
        {
          txt: 'Crédito aprovado',
          cls: 'verde',
          fn: enviarQ(
            () => Q.resultadoCredito(x.id, { aprovado: true, valor: val('q_valor') }),
            'Crédito aprovado e devolvido a Investidores.',
            () => voltarOrigem(x)
          )
        },
        {
          txt: 'Crédito negado',
          cls: 'verm',
          fn: enviarQ(
            () => Q.resultadoCredito(x.id, { aprovado: false, motivo: val('q_motivo') }),
            'Resultado devolvido a Investidores.',
            () => voltarOrigem(x)
          )
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  const QUEM = () => LS.quemAdm() + ' · visão provisória do correspondente';
  LS.acao('cor-q-resp', el => {
    const x = Q.obter(el.dataset.id);
    if (!x || !ABERTA.includes(x.status)) return;
    LS.modal({
      titulo: 'Definir quem responde · ' + x.id,
      corpo: campoCor(x) + erroQ,
      botoes: [
        { txt: 'Salvar responsável', cls: 'azul', fn: enviarQ(() => Q.definirResponsavel(x.id, val('q_cor')), 'Responsável definido.') },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('cor-q-abrir', el => {
    const x = Q.obter(el.dataset.id);
    if (!x || !ABERTA.includes(x.status) || !x.correspondente_id) return;
    Q.registrarAcesso(x.id, QUEM());
    const topo =
      '<div class="aviso">Acesso registrado. Use o CPF só para esta consulta (consentimento do titular em ' +
      esc(x.consentimento.em) +
      ').</div>' +
      '<p class="mp"><b>' +
      esc(x.nome) +
      '</b> · CPF <b>' +
      esc(x.cpf) +
      '</b><br>' +
      esc(NOME_MOD[x.modulo] || x.modulo) +
      ' · ' +
      esc(x.ref_id) +
      (x.cidade ? ' · ' + esc(x.cidade) : '') +
      ' · ' +
      esc(prazoTxt(x)) +
      '<br>Responsável: <b>' +
      esc(x.correspondente_nome) +
      '</b></p>';
    if (x.tipo === 'SPC') modalSPC(x, topo);
    else if (x.status === 'aguardando') modalBanco(x, topo);
    else modalResultado(x, topo);
  });
  document.addEventListener('input', ev => {
    if (ev.target.id === 'q_valor') ev.target.value = LS.mascara('moeda', ev.target.value);
  });
  LS.acao('cor-q-anexo', async el => {
    const x = Q.obter(el.dataset.id);
    if (!x?.anexo) return;
    const chave = 'cor-q-' + x.id;
    await C.carregarArquivo(x.anexoRef, chave);
    if (!el.isConnected || !Q.registrarAcesso(x.id, QUEM(), 'Comprovante da consulta aberto')) return;
    C.verArquivo('Comprovante da consulta ' + x.id, x.anexo, chave, false);
  });
  LS.acao('cor-q-hist', el => {
    let x = Q.obter(el.dataset.id);
    if (!x) return;
    if (x.pendencias_texto) {
      x = Q.registrarAcesso(x.id, QUEM(), 'Pendências SPC/Serasa consultadas');
      if (!x) return;
    }
    LS.modal({
      titulo: 'Histórico · ' + x.id,
      corpo:
        (x.pendencias_texto ? '<div class="aviso">Pendências: ' + esc(x.pendencias_texto) + '</div>' : '') +
        '<ul class="hist">' +
        x.hist
          .slice()
          .reverse()
          .map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>')
          .join('') +
        '</ul>'
    });
  });
})();
