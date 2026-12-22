/* Love Sale · VISÃO DE ADMINISTRADOR · telas da ADM de Correspondentes Bancários (Grids pp. 1 a 5).
   Só desenho e navegação. As regras ficam em lib/api/correspondentes.js (ApiCorrespondentes.acoes).
   Grid 1 (ADM interna) e Grid 2 (financeiro). "Verificar" (ADM interna) não é "Conferir" (financeiro).
   Fila compartilhada de consultas (SPC/Serasa de Corretores, Locatários e Compradores · pré-análise de crédito de Investidores): /consultas.
   Rotas: #/correspondentes · /pendentes · /cadastrados · /financeiro · /consultas · /ficha/COR-0000 · /mensagens · /mensagens-padrao */
(() => {
  'use strict';
  const D = window.CorrespondentesDados,
    API = window.ApiCorrespondentes,
    A = API.acoes;
  const UI = LS.ui,
    ADM = LS.adm,
    C = LS.campos,
    esc = LS.esc,
    gb = ADM.gb,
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
    return l.filter(r => r.id.toLowerCase().includes(b) || r.d.nome_completo.toLowerCase().includes(b) || LS.dig(r.d.cpf_cnpj).includes(b) || r.id.endsWith(b));
  };
  const reg = id => API.obter(id);
  const statusAdm = r => D.STATUS_ADM[r.status] || D.STATUS_ADM[API.estacao(r)];
  const seloCadastro = r =>
    '<button type="button" class="adv-status" data-act="cor-status" data-id="' +
    esc(r.id) +
    '">' +
    UI.selo(statusAdm(r).txt, D.STATUS[r.status].cor) +
    '</button>';

  // ---------- Grid 1 · ADM interna (padrão do grid único) ----------
  const docsOkCor = r => r.cert === 'ok' && (!r.d.comprovante_bancario || r.comprov === 'ok');
  const acoesGrid1 = (r, naFicha = false) => {
    const estacao = API.estacao(r);
    const b = (ico, txt, act, motivo = '', jaFeito = false, extra = {}) =>
      gb({ ico, txt, act: 'cor-' + act, id: r.id, motivo, aviso: true, feito: jaFeito, ...extra });
    const podeEnviar = API.podeEnviarComprovante(r);
    const motivoEnviar = !r.d.comprovante_bancario
      ? 'O correspondente não enviou comprovante bancário (opcional).'
      : r.comprov !== 'ok'
        ? 'Confira o comprovante antes de enviar ao financeiro.'
        : r.comprovEnvio
          ? 'O comprovante já foi enviado ao financeiro.'
          : r.status === 'inativo'
            ? 'Cadastro inativo.'
            : '';
    const podeVerificar = estacao === 'g2';
    const motivoVerificar =
      r.status === 'corrigir'
        ? 'Aguarde o correspondente reenviar a correção.'
        : ['verificado', 'ativo'].includes(r.status)
          ? 'O cadastro já foi verificado.'
          : r.status === 'inativo'
            ? 'Cadastro inativo.'
            : 'Confira o certificado' + (r.d.comprovante_bancario ? ' e o comprovante' : '') + ' antes de verificar.';
    const podeAjuste = r.status === 'concluido';
    const motivoAjuste =
      r.status === 'corrigir'
        ? 'Já existe um pedido de correção aguardando o reenvio.'
        : 'O pedido de ajuste só se aplica ao cadastro aguardando conferência/verificação.';
    const feito = {
      conferir: docsOkCor(r),
      enviar: !!r.comprovEnvio,
      verificar: ['verificado', 'ativo'].includes(r.status) || !!r.contrato,
      ajuste: r.status === 'corrigir',
      reativar: (r.hist || []).some(h => /reativado/i.test(h[1] || ''))
    };
    const voltar = r.status === 'inativo' ? b('♻️', 'Reativar', 'reativar', '', feito.reativar) : b('⛔', 'Desativar', 'desativar', '');
    return (
      '<div class="cor-acoes">' +
      (naFicha ? '' : b('📂', 'Abrir', 'abrir', '', false, { prim: true })) +
      b('💬', 'Zap', 'zap', r.d.telefone ? '' : 'WhatsApp não cadastrado.') +
      // Conferir docs só na ficha (16/12/2026), levando à seção de documentos.
      (naFicha ? b('📑', 'Conferir docs', 'conferir', '', feito.conferir) : '') +
      b('📤', 'Comprov.', 'enviar-comprov', podeEnviar ? '' : motivoEnviar, feito.enviar) +
      b('✅', 'Verificar', 'verificar', podeVerificar ? '' : motivoVerificar, feito.verificar) +
      b('⚠️', 'Pedir ajuste', 'falta', podeAjuste ? '' : motivoAjuste, feito.ajuste) +
      voltar +
      b('🕘', 'Histórico', 'hist') +
      '</div>'
    );
  };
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
  const podeConferirDocs = r => r.status === 'concluido' && API.estacao(r) === 'g1' && API.docsAConferir(r).length > 0;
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
    concluir(ret, ret.ok ? 'Documentos conferidos.' : ret.erro, ret.ok ? API.estacao(reg(r.id)) : '');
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
  const celulaDocumentos = r => {
    const cert =
      r.cert === 'ok'
        ? '<button type="button" class="cod-bt" data-act="cor-cert-info" data-id="' + esc(r.id) + '">Certificado ok</button>'
        : !r.d.certificado
          ? '<span class="sv-alerta">Sem certificado</span>'
          : r.cert === 'erro'
            ? 'Certificado com erro'
            : 'Certificado a conferir';
    const envio = r.comprovEnvio;
    const comprov = envio
      ? '<button type="button" class="cod-bt" data-act="cor-comprov-info" data-id="' +
        esc(r.id) +
        '">✓ ' +
        esc(situacaoComprovante(r)) +
        '</button>' +
        '<br>' +
        esc(envio.por + ' · ' + envio.em)
      : esc(situacaoComprovante(r));
    return cel(cert, comprov);
  };
  const cidadesDe = d =>
    String(d.cidades_atuacao || '')
      .split(/,\s*/)
      .filter(Boolean);
  const servicosDe = d =>
    [
      d.emite_itbi === 'Sim' ? 'ITBI' : '',
      d.escritura_presencial === 'Sim' ? 'Escritura presencial' : '',
      d.escritura_gov === 'Sim' ? 'Escritura gov.br' : '',
      d.verifica_restricoes === 'Sim' ? 'SPC/Serasa' : ''
    ].filter(Boolean);
  const bancosCurto = b => b.replace('Caixa Econômica Federal', 'Caixa').replace('Banco do Brasil', 'BB');
  const especialidadesDe = d => [
    ...(d.modalidades || []).map(m => (m === 'Outra' && d.outra_modalidade ? d.outra_modalidade : m)),
    ...(d.produtos || []).filter(p => p && p !== 'Nenhum')
  ];
  const celulaBancos = r => {
    const bancos = r.d.bancos_correspondencia || [];
    if (!bancos.length) return '<td><small>—</small></td>';
    const visiveis = bancos
      .slice(0, 2)
      .map(b => '<span class="sv-tag">' + esc(bancosCurto(b)) + '</span>')
      .join('');
    const mais =
      bancos.length > 2 ? '<button type="button" class="cod-bt" data-act="cor-bancos" data-id="' + esc(r.id) + '">+' + (bancos.length - 2) + '</button>' : '';
    return '<td><div class="cor-bancos">' + visiveis + mais + '</div></td>';
  };
  const celulaEspecialidades = r => {
    const itens = especialidadesDe(r.d);
    if (!itens.length) return '<td><small>—</small></td>';
    // Até 4 itens curtos cabem confortavelmente em 2 linhas; acima disso exibe os 3 primeiros + link +X.
    const excede = itens.length > 4 || itens.join(' · ').length > 34;
    const mostra = excede ? itens.slice(0, 3) : itens;
    const mais = excede
      ? ' <button type="button" class="cod-bt" data-act="cor-especialidades" data-id="' + esc(r.id) + '">+' + (itens.length - mostra.length) + '</button>'
      : '';
    return '<td><div class="cor-esp">' + esc(mostra.join(' · ')) + mais + '</div></td>';
  };
  const celulaAtuacao = r => {
    const cid = cidadesDe(r.d);
    const servs = servicosDe(r.d);
    const maisCid =
      cid.length > 1
        ? '<button type="button" class="cod-bt" data-act="cor-cidades" data-id="' + esc(r.id) + '">+' + (cid.length - 1) + ' cidade(s)</button>'
        : '';
    const resumoServ = !servs.length
      ? 'Sem serviços extras'
      : servs.length === 1
        ? esc(servs[0])
        : '<button type="button" class="cod-bt" data-act="cor-servicos" data-id="' + esc(r.id) + '">Ver serviços (' + servs.length + ')</button>';
    return (
      '<td><div class="cor-atuacao"><b>' +
      esc(cid[0] || '—') +
      '</b>' +
      (maisCid ? '<small>' + maisCid + '</small>' : '') +
      '<small>' +
      resumoServ +
      '</small></div></td>'
    );
  };
  // ---------- grid único dos correspondentes ----------
  const FILTROS_COR = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const GRUPO_COR = { g1: 'pendentes', g2: 'pendentes', g3: 'pendentes' };
  function filtroCor(rota) {
    const chave = rota || 'correspondentes';
    const salvo = GRUPO_COR[E().aba[chave]] || E().aba[chave];
    const inicial = ['preenchendo', 'pendentes', 'cadastrados', 'recusados'].includes(rota) ? rota : 'todos';
    return FILTROS_COR.find(f => f.v === (salvo || inicial)) || FILTROS_COR[0];
  }
  function grade(rota) {
    const todos = API.lista(),
      sel = filtroCor(rota);
    const andamento = ADM.preenchendo('correspondentes', { busca: E().busca, colunas: 7 });
    const contadas = FILTROS_COR.map(f => ({
      ...f,
      on: f.v === sel.v,
      n: f.v === 'todos' ? todos.length + andamento.n : f.v === 'preenchendo' ? andamento.n : todos.filter(r => API.grupoCadastro(r) === f.v).length
    }));
    const ordenados = ADM.ordenarCadastros(todos.filter(r => sel.v === 'todos' || API.grupoCadastro(r) === sel.v), {
      grupo: r => API.grupoCadastro(r)
    });
    const linhas = filtrar(ordenados).map(r => {
      const d = r.d;
      const nova = r.status === 'concluido' && r.hist.length === 1;
      return (
        '<tr class="' +
        (nova ? 'nova' : '') +
        '">' +
        ADM.codNome({ cod: r.id, nome: d.nome_completo, tel: LS.mascarar('tel', d.telefone), detalhe: esc(d.cidade_moradia) }) +
        celulaBancos(r) +
        celulaEspecialidades(r) +
        celulaAtuacao(r) +
        celulaDocumentos(r) +
        '<td>' +
        seloCadastro(r) +
        '</td><td class="acoes">' +
        acoesGrid1(r) +
        '</td></tr>'
      );
    });
    if (['todos', 'preenchendo'].includes(sel.v)) linhas.push(...andamento.linhas);
    return shell(
      [{ txt: 'Todos os correspondentes' }],
      '<div class="cor-cadastros cor-grid">' +
        ADM.grade({
          titulo: 'Correspondentes Bancários',
          desc: 'Todos os correspondentes no mesmo grid, com documentos, especialidades e atuação. Filtre por grupo ou busque por nome, código ou CPF/CNPJ.',
          busca: E().busca,
          buscaPh: 'Buscar por nome, código ou CPF/CNPJ',
          abas: contadas,
          gpadT: 'CORRESPONDENTES · ' + (sel.v === 'todos' ? 'TODOS' : sel.txt.toUpperCase()) + ' (ADM)',
          colunas: ['Correspondente', 'Bancos', 'Especialidades', 'Atuação', 'Documentos', 'Status', 'Ações'],
          linhas
        }) +
        '</div>',
      rota ? { act: 'ir', v: MOD.codigo } : { act: 'ir', v: '' }
    );
  }

  function ficha(r) {
    const d = r.d,
      onde = API.grupoCadastro(r);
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
        i === 2
          ? 'Dados bancários e Pix: acesso exclusivo do financeiro (Dados bancários · financeiro). Status da conferência: ' + D.STATUS_FIN[r.fin].txt + '.'
          : '',
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(f => C.visivel(f, d)).map(f => ({ l: f.l, v: valor(f), largo: (f.span || 1) >= 2 || f.tipo === 'aceite' }))
      }))
    }));
    etapas.unshift({
      avulsa: 'DOCUMENTOS',
      titulo: 'Documentos para conferência',
      tag: ADM.tag(
        docsOkCor(r) ? 'Conferidos ✓' : r.status === 'corrigir' ? 'Correção pedida' : API.docsAConferir(r).length ? 'A conferir' : 'Aguardando envio',
        docsOkCor(r) ? 'ok' : r.status === 'corrigir' ? 'erro' : ''
      ),
      secoes: [],
      extra:
        '<div class="fc-sec cor-docs-conferencia"><div class="fc-sec-t">Certificado e comprovante</div>' +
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
        DOCS.map(f => docCardCor(r, f)).join('') +
        '</div>'
    });
    return shell(
      [{ txt: ADM.gruposCadastro[onde].nome, act: 'ir', v: MOD.codigo + '/' + onde }, { txt: 'Ficha do correspondente' }],
      ADM.ficha({
        aceites: { campos: D.aceitesEnvio, d },
        nome: d.nome_completo,
        linha: r.id + ' · ' + (ADM.identificacaoFicha('cpf_cnpj', d.cpf_cnpj) || '—') + ' · ' + d.cidade_moradia + '/' + d.uf + ' · enviado em ' + r.criado,
        selo: seloCadastro(r) + ' ' + seloComprovante(r),
        acoes: acoesGrid1(r, true),
        consulta: { api: API, id: r.id, documentos: cadastro => ADM.documentosFicha(cadastro, DOCS, prepararDocumento) },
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
          esc(d.tipo_chave_pix),
          esc(
            d.tipo_chave_pix === 'E-mail'
              ? d.chave_pix.replace(/^(.{2}).*(@.*)$/, '$1•••$2')
              : LS.mascarar(d.tipo_chave_pix === 'Telefone' ? 'tel' : 'doc', d.chave_pix) || '•••'
          )
        ) +
        UI.cel(UI.selo(D.STATUS_FIN[r.fin].txt, D.STATUS_FIN[r.fin].cor), esc(situacaoComprovante(r))) +
        '<td class="acoes">' +
        gb({ ico: '📂', txt: 'Abrir', act: 'cor-f-abrir', id: r.id, prim: true }) +
        gb({
          ico: '🧾',
          txt: 'Comprov.',
          act: 'cor-f-comp',
          id: r.id,
          motivo: d.comprovante_bancario ? '' : 'O correspondente não enviou comprovante bancário (é opcional).'
        }) +
        gb({
          ico: '✅',
          txt: 'Conferir',
          act: 'cor-f-conferir',
          id: r.id,
          motivo: r.fin === 'conferido' ? 'Dados já conferidos.' : '',
          destaque: r.fin === 'conferir' ? 'Esta ação é sua, financeiro: confira se a conta e o Pix estão no nome e no CPF/CNPJ do cadastro.' : ''
        }) +
        gb({
          ico: '⚠️',
          txt: 'Divergente',
          act: 'cor-f-divergente',
          id: r.id,
          motivo: r.fin === 'divergente' ? 'Já marcado como divergente. Aguarde a correção.' : ''
        }) +
        gb({ ico: '🕘', txt: 'Histórico', act: 'cor-hist', id: r.id }) +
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
  const NOME_MOD = { corretores: 'Corretores', locatarios: 'Locatários', investidores: 'Investidores', compradores: 'Compradores' };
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
    gb({
      ico: '👤',
      txt: 'Definir quem',
      act: 'cor-q-resp',
      id: x.id,
      motivo: ABERTA.includes(x.status) ? '' : 'Pedido já finalizado.',
      destaque: ABERTA.includes(x.status) && !x.correspondente_id ? 'Escolha quem vai responder este pedido.' : ''
    }) +
    gb({
      ico: '🔎',
      txt: x.tipo === 'SPC' ? 'Consultar' : 'Analisar',
      act: 'cor-q-abrir',
      id: x.id,
      prim: true,
      motivo: !ABERTA.includes(x.status)
        ? 'Pedido já finalizado. Abra o histórico para ver a resposta.'
        : x.correspondente_id
          ? ''
          : 'Defina quem vai responder antes de consultar.',
      destaque:
        x.status === 'aguardando' && x.correspondente_id ? 'Esta ação é do correspondente: consulte o CPF e registre o resultado em até ' + Q.SLA_H + ' h.' : ''
    }) +
    gb({ ico: '📎', txt: 'Anexo', act: 'cor-q-anexo', id: x.id, motivo: x.anexo ? '' : 'Só quando há restrições (anexo obrigatório).' }) +
    gb({ ico: '🕘', txt: 'Histórico', act: 'cor-q-hist', id: x.id });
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
                ? 'aguardando o certificado (Pedir ajuste)'
                : API.docsAConferir(r).length
                  ? 'conferir os documentos'
                  : API.podeEnviarComprovante(r)
                    ? 'enviar o comprovante bancário ao financeiro'
                    : 'verificar o cadastro')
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
        linha: () => API.lista().filter(r => r.fin !== 'conferido').length + ' a conferir ou divergentes'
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
    grid: r => [API.grupoCadastro(r), API.estacao(r)],
    situacao: r => [statusAdm(r).txt, D.STATUS[r.status].cor],
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota || rota === 'correspondentes') return ['cor-grid', MOD.nome, grade('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) return ['cor-grid', 'ADM · ' + ADM.gruposCadastro[rota].nome, grade(rota)];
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
  const concluir = (resultado, mensagem, estacao) => {
    LS.toast(resultado.ok ? mensagem : resultado.erro);
    if (!resultado.ok) return false;
    if (estacao) E().aba.pendentes = estacao;
    LS.render();
    return true;
  };
  const metadados = (por, em) => '<p class="mp"><b>Por</b> ' + esc(por || 'Sem registro') + '<br><b>Em</b> ' + esc(em || 'Sem registro') + '</p>';
  LS.acao('cor-status', el => {
    const r = reg(el.dataset.id);
    const status = statusAdm(r);
    const parecer = r.status === 'corrigir' ? r.correcao : r.status === 'inativo' ? r.desativacao : null;
    const historico = r.hist.findLast(([, evento]) =>
      r.status === 'corrigir' ? evento.startsWith('Falta informações') : r.status === 'inativo' && evento === 'Cadastro desativado · ADM'
    );
    const detalhes = ['corrigir', 'inativo'].includes(r.status)
      ? '<p class="mp"><b>Motivo</b><br>' +
        esc(parecer?.motivo || 'Sem registro').replace(/\n/g, '<br>') +
        '</p>' +
        metadados(parecer?.por || (historico ? 'ADM interna' : ''), parecer?.em || historico?.[0])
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
    const itens = especialidadesDe(r.d);
    LS.modal({
      titulo: 'Especialidades de crédito · ' + r.d.nome_completo,
      corpo:
        '<div class="fc-chips">' +
        itens.map(i => '<span>' + esc(i) + '</span>').join('') +
        '</div>' +
        (r.d.faixa_valor ? '<p class="mp sep-topo">Faixa de valor: <b>' + esc(r.d.faixa_valor) + '</b></p>' : '')
    });
  });
  LS.acao('cor-cidades', el => {
    const r = reg(el.dataset.id);
    const cid = cidadesDe(r.d);
    LS.modal({
      titulo: 'Cidades de atuação · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">Cidade de moradia: <b>' +
        esc(r.d.cidade_moradia || '—') +
        '</b></p>' +
        '<div class="fc-chips">' +
        cid.map(c => '<span>' + esc(c) + '</span>').join('') +
        '</div>'
    });
  });
  LS.acao('cor-servicos', el => {
    const r = reg(el.dataset.id);
    const servs = servicosDe(r.d);
    const obs = [r.d.obs_itbi && 'ITBI: ' + r.d.obs_itbi, r.d.obs_gov && 'gov.br: ' + r.d.obs_gov].filter(Boolean);
    LS.modal({
      titulo: 'Especializações e serviços · ' + r.d.nome_completo,
      corpo:
        '<div class="fc-chips">' +
        servs.map(s => '<span>' + esc(s) + '</span>').join('') +
        '</div>' +
        (obs.length ? '<p class="mp sep-topo">' + obs.map(esc).join('<br>') + '</p>' : '')
    });
  });
  const DOCS = [
    { id: 'certificado', l: 'Certificado de correspondente' },
    { id: 'comprovante_bancario', l: 'Comprovante bancário', log: 'financeiro' }
  ];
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
  LS.acao('cor-cert-info', el => {
    const r = reg(el.dataset.id);
    const abrir = r.d.certificado
      ? '<button type="button" class="btn azul" data-act="cor-doc-arquivo" data-k="certificado" data-id="' + esc(r.id) + '">Abrir certificado</button>'
      : '';
    LS.modal({ titulo: 'Certificado conferido · ' + r.id, corpo: metadados(r.certPor, r.certEm) + abrir });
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
      titulo: 'Pedir ajuste · ' + r.d.nome_completo,
      corpo:
        '<p class="mp">O correspondente corrige só as etapas marcadas; as outras respostas continuam salvas.</p><div class="campo"><div class="rot">Etapas para corrigir <span class="ast">*</span></div><div class="chips" id="fi_et">' +
        D.etapas.map((e, i) => '<button type="button" class="chip" data-fi="' + i + '">' + esc(e.nome) + '</button>').join('') +
        '</div></div><label class="campo"><div class="rot">Motivo (até 5 linhas) <span class="ast">*</span></div><textarea id="fi_txt" class="inp vazio" rows="4"></textarea></label><div class="erro" id="fi_err" hidden>Escolha as etapas e escreva o motivo.</div>',
      botoes: [
        {
          txt: 'Enviar',
          cls: 'verm',
          fn: () => {
            const resultado = A.pedirCorrecao(r.id, [...sel].sort(), document.getElementById('fi_txt').value);
            if (!resultado.ok) {
              const erro = document.getElementById('fi_err');
              erro.textContent = resultado.erro;
              erro.hidden = false;
              return false;
            }
            return concluir(resultado, 'Pedido de correção registrado.', 'g1');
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
  LS.acao('cor-verificar', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: 'Verificar cadastro',
      texto:
        'Confirmar a verificação de <b>' +
        esc(r.d.nome_completo) +
        '</b>? O correspondente será avisado da aprovação e receberá o contrato de prestação de serviços para aceite.',
      sim: 'Verificar',
      cls: 'verde',
      fn: () => concluir(A.verificar(r.id), 'Cadastro verificado.', 'g3')
    });
  });
  LS.acao('cor-desativar', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Desativar cadastro · ' + r.d.nome_completo,
      guia: 'O correspondente será avisado da desativação. A ADM pode reativar o cadastro pela ficha.',
      botao: 'Desativar',
      cls: 'verm',
      fn: motivo => A.desativar(r.id, motivo),
      depois: resultado => (LS.rota().includes('/ficha/') ? LS.ir(MOD.codigo + '/recusados') : concluir(resultado, 'Cadastro desativado.'))
    });
  });
  LS.acao('cor-reativar', el => {
    const r = reg(el.dataset.id);
    motivoModal({
      titulo: 'Reativar cadastro · ' + r.d.nome_completo,
      guia: 'O cadastro volta ao status anterior. O motivo fica no histórico.',
      botao: 'Reativar',
      cls: 'verde',
      fn: motivo => A.reativar(r.id, motivo),
      depois: resultado => concluir(resultado, 'Cadastro reativado.')
    });
  });
  LS.acao('cor-convidar', () =>
    LS.modal({
      titulo: 'Convidar correspondente',
      corpo:
        '<p class="mp">O convite vai por WhatsApp e e-mail, com link pessoal válido por 7 dias.</p><label class="campo"><div class="rot">Nome <span class="ast">*</span></div><input id="cv_nome" class="inp vazio"></label><label class="campo"><div class="rot">WhatsApp com DDD <span class="ast">*</span></div><input id="cv_tel" class="inp vazio" placeholder="' +
        LS.exemplos.tel +
        '"></label><label class="campo"><div class="rot">E-mail <span class="ast">*</span></div><input id="cv_email" class="inp vazio" placeholder="' +
        LS.exemplos.email +
        '"></label><div class="erro" id="cv_err" hidden>Preencha nome, WhatsApp e e-mail válidos.</div>',
      botoes: [
        {
          txt: 'Enviar convite',
          cls: 'verm',
          fn: () => {
            const n = document.getElementById('cv_nome').value.trim(),
              t = document.getElementById('cv_tel').value,
              e = document.getElementById('cv_email').value.trim();
            if (!n || !LS.valido.tel(t) || !LS.valido.email(e)) {
              document.getElementById('cv_err').hidden = false;
              return false;
            }
            A.convidar(n);
            ADM.destino({
              nome: 'Convite',
              detalhe: 'Convite registrado. Use a visão do convidado para testar o início do cadastro.',
              href: '../app/dashboard/correspondentes/index.html?ref=ADM#/convite',
              simulado: true
            });
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    })
  );
  document.addEventListener('input', ev => {
    if (ev.target.id === 'cv_tel') ev.target.value = LS.mascara('tel', ev.target.value);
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
          i: 2,
          total: N,
          titulo: 'Conta bancária e Pix',
          d,
          editar: false,
          campos: D.etapas[2].secoes
            .slice(0, 2)
            .flatMap(s => s.campos)
            .filter(f => C.visivel(f, d))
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
  const QUEM = 'Armando (ADM) · visão provisória do correspondente';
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
    Q.registrarAcesso(x.id, QUEM);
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
    if (!el.isConnected || !Q.registrarAcesso(x.id, QUEM, 'Comprovante da consulta aberto')) return;
    C.verArquivo('Comprovante da consulta ' + x.id, x.anexo, chave, false);
  });
  LS.acao('cor-q-hist', el => {
    let x = Q.obter(el.dataset.id);
    if (!x) return;
    if (x.pendencias_texto) {
      x = Q.registrarAcesso(x.id, QUEM, 'Pendências SPC/Serasa consultadas');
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
