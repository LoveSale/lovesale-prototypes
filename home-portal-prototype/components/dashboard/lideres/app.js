/* Líderes de Vendas · visão do líder. Telas montadas só com LS.ui e LS.campos; as regras ficam em lib/api/lideres.js
   (e, para o aceite/devolução do corretor, em lib/api/corretores.js).
   Fluxo: cadastro aberto pelo site (ou, opcional, convite pessoal da ADM · ?convite=<token>) › conta › 10 etapas em ordem (salvas na hora · RN-07) › resumo com o termo de aceite ›
   PARABÉNS e EM ANÁLISE (Cód. 3) › VERIFICADO (Cód. 6) ou AJUSTE PEDIDO (Cód. 7) › Área do Líder.
   Promoção de Corretor ATIVO: entra com o mesmo e-mail e senha de corretor; Básico e Bancários vêm do corretor e ele completa
   só as etapas exclusivas de líder.
   Área do Líder: própria linha, Grid 5 (aceitar/devolver corretor em 48 h), Grid 6 Minha equipe (vagas reservadas RN-19,
   ATIVO COM EQUIPE RN-20, link ?ref=LID-0000), mural da rede (CR-11/CR-16) e links de convite. */
(() => {
  'use strict';
  const D = window.LideresDados,
    V = window.ValidacaoLideres,
    API = window.ApiLideres,
    A = API.acoes,
    K = window.LideresCampos;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st,
    MOD = LS.modulos.obter('lideres'),
    N = D.etapas.length;
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {}),
    meu = () => API.obter(sessao().reg),
    rascunhos = () => st.ler('rascunhos', {});
  // v: 2 = ordem das etapas com Bancários por último (22/12/2026).
  const novo = () => ({ v: 2, d: { email: sessao().email || '' }, etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now() });
  let R = rascunhos()[sessao().email] || novo(),
    RV = null, // rascunho da reavaliação de 6 meses
    erroConta = {},
    erroLogin = '';
  const salvar = () => {
    if (!sessao().email) return;
    const rs = rascunhos();
    rs[sessao().email] = R;
    st.gravar('rascunhos', rs);
  };
  // Na promoção CRT → LID (ou abertura direta pela sessão), preenche no rascunho os dados reaproveitados do registro.
  (() => {
    const r = meu();
    if (!r?.d || r.status === 'ajuste') return; // no ajuste, UI.prepararCorrecao monta o rascunho
    let mudou = false;
    for (const [k, v] of Object.entries(r.d)) {
      if (LS.vazio(R.d[k]) && !LS.vazio(v)) {
        R.d[k] = JSON.parse(JSON.stringify(v));
        mudou = true;
      }
    }
    if (mudou) salvar();
  })();
  const sinc = d => {
    d.email = sessao().email || d.email;
  };
  const dadosAbertos = () => (RV && LS.rota() === 'reavaliacao' ? RV : R.d);
  // Minha Equipe (29/12/2026): telas P1 a P4, P6, P7, P9 e P10 em components/dashboard/minha-equipe/telas.js.
  // Equipe e Distribuir Cliente (29/12/2026). As tabelas de novos e de vinculados são deste módulo.
  const EQ = window.MinhaEquipe.lider({ meu, novos: r => aceiteCard(r), vinculados: r => equipeCard(r), quantosNovos: r => novosCorretores(r) });
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat(D.aceites, EQ.campos));
  // Conta bancária depois do envio (kit).
  const conta = UI.contaDepois({ meu, conta: D.CONTA, bloqueio: API.bloqueioConta, validar: V.conta, salvar: A.cadastrarConta });
  const mudou = (id, redesenhar, preenchidos = []) => {
    if (EQ.mudou(id, redesenhar) || conta.mudou(id, redesenhar, preenchidos)) return;
    const erros = RV && LS.rota() === 'reavaliacao' ? RV.erros : R.erros;
    if (id) delete erros[id];
    for (const campo of preenchidos) delete erros[campo];
    if (id === 'favorecido_terceiro') {
      R.d.favorecido = '';
      R.d.doc_favorecido = '';
      delete erros.favorecido;
      delete erros.doc_favorecido;
    }
    if (!(RV && LS.rota() === 'reavaliacao')) {
      sinc(R.d);
      salvar();
    }
    if (redesenhar) LS.render();
  };
  C.ligar(() => (EQ.aberta() ? EQ.dados() : conta.dados(RV && LS.rota() === 'reavaliacao' ? RV.d : R.d)), mudou);
  K.ligar(() => (RV && LS.rota() === 'reavaliacao' ? RV.d : R.d), mudou);

  // ---------- peças de tela ----------
  const liberado = r => !!r && ['verificado', 'ativo', 'bloqueado'].includes(r.status);
  const analiseCadastro = 'A ADM está verificando seu cadastro. Após a aprovação, serão liberadas as funcionalidades da Área do Líder.';
  const emAjuste = r => r?.status === 'ajuste';
  const editavel = r => !r || ['ajuste', 'promocao'].includes(r.status);
  // Promoção: Básico e Bancários vêm do cadastro do corretor (não são preenchidos de novo).
  const emPromocao = () => !!meu()?.corretor_origem_id;
  // CRECI e documentos ficam na etapa Dados (cadastro básico unificado, 18/12/2026).
  const I_DADOS = D.etapas.findIndex(e => e.slug === 'dados');
  const corrigindoBasico = i => i === I_DADOS && API.camposCorrecaoPromovido(meu()).length > 0;
  const reaproveitada = i => emPromocao() && D.REAPROVEITADAS.includes(D.etapas[i].slug) && !corrigindoBasico(i);
  const camposValidacao = i => corrigindoBasico(i) ? API.camposCorrecaoPromovido(meu()) : undefined;
  // Mensagens do líder: as do módulo Líderes + as do módulo Corretores sobre a equipe dele (Cód. 6, 8 e 11 de Corretores).
  const CR = () => window.ApiCorretores || null;
  const quandoChave = q => String(q || '').replace(/^(\d{2})\/(\d{2})\/(\d{4})\s*(.*)$/, '$3$2$1 $4');
  const daEquipe = r => (CR() ? CR().mensagens().filter(m => m.para === 'Líder' && m.lider === r.id) : []);
  const mensagens = r =>
    [...API.mensagens().filter(m => m.para === 'Líder' && m.reg === r.id), ...daEquipe(r)].sort((a, b) =>
      quandoChave(b.quando).localeCompare(quandoChave(a.quando))
    );
  // Minhas Mensagens e Suporte da role (kit): cartão da área, sino do menu e telas.
  const TM = UI.mensagensDaRole({ papel: 'lideres', nome: r => r.d.nome_completo, mensagens: mensagens });
  const NEGOCIOS = ['compradores', 'locatarios', 'equipe', 'distribuir-cliente', 'investidores'];
  const novosCorretores = r => CR()?.paraAceitar(r.id).length || 0;
  const topo = (titulo, rota, trilha = 'Rede Love Sale · Líderes de Vendas') => {
    const r = meu();
    const naoLidas = TM.naoLidas(r);
    return UI.topo({
      titulo,
      trilha,
      conta: liberado(r)
        ? UI.menuConta({
            nome: r.d.nome_completo,
            papel: 'Líder de vendas · ' + r.id,
            avisos: naoLidas,
            itens: [
              { act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Área do Líder', on: rota === 'area' },
              { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rota === 'meus-dados' },
              UI.itemNotificacoes(naoLidas, rota, 'todas-mensagens')
            ]
          })
        : r && r.status !== 'promocao'
          ? UI.menuAcompanhamento({ nome: r.d.nome_completo, papel: 'Líder de Vendas · ' + r.id, naoLidas, rota, mensagens: 'todas-mensagens', area: r.status === 'analise' })
          : TM.contaPreenchendo(rota || 'cadastro')
    });
  };
  const pagina = (titulo, miolo, rota = '', trilha = undefined) => '<div class="principal cheia">' + topo(titulo, rota, trilha) + miolo + '</div>';
  const main = h => '<main class="conteudo"><div class="col-main conteudo-centro">' + h + '</div></main>';
  const usadoPorOutro = (c, v) => API.usado(c, v, meu()?.id);
  // Etapa opcional (Bancários) só ganha o ✓ depois de salva ou quando o cadastro já foi enviado.
  const salvaNoRascunho = i => !V.soOpcional(i) || (R.feitas || []).includes(i) || !!meu();
  const completa = i => reaproveitada(i) || (V.completa(i, R.d, usadoPorOutro, camposValidacao(i)) && salvaNoRascunho(i));
  // próxima etapa a preencher depois de i (pula as reaproveitadas na promoção)
  const proxima = i => {
    let k = i + 1;
    while (k < N && reaproveitada(k)) k++;
    return Math.min(k, N - 1);
  };
  // Promoção: Bancários (a última etapa) vem do cadastro de corretor, então Equipe já segue para o resumo.
  const ultimaAberta = i => i === N - 1 || D.etapas.slice(i + 1).every((_, k) => reaproveitada(i + 1 + k));
  const primeiro = () => {
    const i = D.etapas.findIndex((_, k) => !completa(k));
    return i < 0 ? N - 1 : i;
  };
  // RN-08: a barra mostra a etapa atual e quantas faltam (calculada sempre pelas etapas completas).
  const progresso = i =>
    UI.progresso({
      etapas: D.etapas.map((e, k) => ({
        nome: e.nome,
        estado: k === i ? 'atual' : completa(k) ? 'ok' : k > primeiro() ? 'bloq' : '',
        msg: 'Conclua as etapas anteriores.'
      })),
      atual: i,
      pct: Math.min(99, Math.round((D.etapas.filter((_, k) => completa(k)).length / N) * 100))
    });
  // Tela de Correção Focada (kit): documentos recusados; no ajuste geral, as etapas que o líder pode editar.
  const correcao = r => {
    const erros = API.docsComErro(r);
    const ids = erros.map(doc => doc.chave);
    if (UI.prepararCorrecao(R, r, r.ajusteEm, ids)) salvar();
    sinc(R.d);
    const d = { ...R.d };
    const original = { ...r.d, anexos: { ...r.d.anexos } };
    for (const doc of erros) {
      d[doc.chave] ||= doc.arquivo;
      original[doc.chave] = doc.arquivo;
      original.anexos[doc.chave] = doc.ref;
    }
    const creci = API.camposCorrecaoPromovido(r).some(f => !ids.includes(f.id));
    const etapas = D.etapas
      .map((e, i) => ({ i, titulo: e.titulo, ok: reaproveitada(i) || V.completa(i, d, usadoPorOutro, camposValidacao(i)) }))
      .filter(e => !reaproveitada(e.i) && (!ids.length || !e.ok || (e.i === I_DADOS && creci)));
    return {
      codigo: r.id, status: D.ST.ajuste.txt, motivo: r.motivo, d: R.d, original, total: N, salvas: R.salvas, etapas,
      docs: erros.map(doc => ({ campo: V.campos(I_DADOS).find(f => f.id === doc.chave), motivo: API.parecerDoc(r, doc).motivo })),
      extra: Object.keys(V.aceite(r.d)).length ? termoSecao() : '',
      extraPendencia: Object.keys(V.aceite(R.d)).length ? 'Marque os termos obrigatórios.' : ''
    };
  };
  // Líder verificado já está aprovado: a barra não aparece.
  const statusbox = r => (r.status === 'verificado' ? '' : UI.statusbox(D.ST[r.status].txt, D.ST[r.status].cor, r.status === 'ajuste' ? r.motivo : ''));
  // RN-09: lembrete de continuar, uma vez por dia, por 3 dias (Cód. 2). Só no rascunho.
  const lembrete = () => {
    const dias = Math.floor((Date.now() - (R.ultimoAvanco || Date.now())) / API.DIA);
    if (meu() || dias < 1 || dias > 3) return '';
    const faltam = D.etapas.filter((_, k) => !completa(k)).length;
    return (
      '<div class="aviso"><b>Cód. 2 · Continue o seu cadastro</b><br>Seu cadastro de líder está na etapa ' +
      (primeiro() + 1) +
      ' de ' + N + '. Faltam ' +
      faltam +
      ' cadastros para concluir. Tudo o que você preencheu está salvo.</div>'
    );
  };
  const resumo = (d, editar, botao = editar) =>
    D.etapas
      .map((e, i) =>
        UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo,
          d,
          campos: V.campos(i).filter(f => C.visivel(f, d) && f.resumo !== false)
            .map(f => ['rg', 'rg_orgao'].includes(f.id) && emPromocao() ? { ...f, req: false } : f),
          ok: editar ? completa(i) : true,
          editar: botao && !reaproveitada(i)
        })
      )
      .join('');
  const avisoPromocao = r =>
    r && r.corretor_origem_id
      ? '<div class="aviso"><b>Promoção a Líder · corretor ' +
        esc(r.corretor_origem_id) +
        '</b><br>' + (API.camposCorrecaoPromovido(r).length ? 'Corrija os campos pedidos pela ADM antes de reenviar.' :
        'Seus dados de corretor (Básico, CRECI, endereço, documentos e dados bancários) foram aproveitados. Complete só as etapas ' +
        'exclusivas de líder e aceite o termo.') + '</div>'
      : '';
  const termoSecao = () =>
    C.secao({ titulo: 'TERMOS E AUTORIZAÇÕES', campos: D.aceites }, R.d, R.erros);
  const selos = r =>
    '<div class="linha espaco-v">' +
    (['verificado', 'ativo'].includes(r.status) ? UI.selo('✓ LÍDER VERIFICADO', 'verde') : '') +
    (r.nivel ? UI.selo('NÍVEL ' + r.nivel.toUpperCase(), 'azul') : UI.selo('NÍVEL A DEFINIR PELA ADM', 'cinza')) +
    '</div>';
  // Equipe › Novos corretores (Grid 5) · Novos corretores para aceitar (48 h): nota da ADM, bairros, Aceitar na equipe, Zap e Devolver à ADM (com motivo).
  const aceiteCard = r => UI.grade({
    desc: 'Aceite ou devolva em até 48 horas. A vaga já fica reservada.',
    dica: '',
    semBusca: true,
    gpadT: 'NOVOS CORRETORES',
    colunas: ['Código', 'Nome', 'Cidades', 'Bairros', 'Nota da ADM', 'Prazo', 'Ações'],
    linhas: (CR()?.paraAceitar(r.id) || []).map(c =>
      '<tr><td><span class="cod">' + esc(c.id) + '</span></td><td><span class="nm">' + esc(c.nome) + '</span></td>' +
      '<td>' + esc(c.cidade || '—') + '</td><td>' + UI.pares(c.bairros || '—') + '</td><td>' + esc(c.nota_adm || 'Sem nota da ADM') + '</td>' +
      '<td>' + (c.prazo.atrasado ? UI.selo('PRAZO VENCIDO', 'vermelho') : UI.selo('RESTAM ' + Math.ceil(c.prazo.resta) + ' H', 'amarelo')) + '</td><td class="acoes">' +
      UI.gb({ ico: '✅', txt: 'Aceitar', act: 'lid-aceitar-cr', id: c.id, destaque: 'Esta ação é sua, líder: aceite o corretor na equipe ou devolva à ADM em até 48 h.' }) +
      UI.gb({ ico: '💬', txt: 'Zap', act: 'lid-zap-cr', id: c.id }) +
      UI.gb({ ico: '↩️', txt: 'Devolver', act: 'lid-devolver-cr', id: c.id }) +
      '</td></tr>'),
    vazio: 'Nenhum corretor esperando o seu aceite.'
  });
  // Equipe › Corretores vinculados (Grid 6): corretores reais do módulo Corretores (só os da própria equipe · ficha sem CPF, banco, SPC ou documentos).
  let buscaVinculados = '';
  const equipeCard = r => {
    const semAcento = x => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const todos = API.equipe(r);
    const ativos = todos.filter(c => c.status === 'ativo').length;
    const linhas = todos.map(c => ({ ...c, f: CR().fichaComercial(CR().obter(c.id)) }))
      .filter(c => semAcento([c.id, c.nome, c.f.cidade, c.f.bairros, c.f.especialidades].join(' ')).includes(semAcento(buscaVinculados.trim())));
    const status = c => window.CorretoresDados.ST[c.status];
    return UI.grade({
      desc: todos.length + (todos.length === 1 ? ' corretor ligado' : ' corretores ligados') + ' a você, ' + ativos + (ativos === 1 ? ' ativo.' : ' ativos.') + ' O link de convite leva só o seu código, nunca o seu nome.',
      dica: '',
      busca: buscaVinculados,
      buscaPh: 'Buscar por nome, código, cidade ou bairro',
      acaoExtra: '<button type="button" class="btn azul" data-act="copiar-link" data-id="' + esc(LS.convite.link(r.id, 'corretores')) + '">🔗 Convidar corretor</button>',
      gpadT: 'CORRETORES VINCULADOS',
      colunas: ['Corretor', 'CRECI', 'Cidades', 'Bairros', 'Especialidades', 'Entrou em', 'Status', 'Ações'],
      linhas: linhas.map(c => '<tr>' + UI.codNome({ cod: c.id, nome: c.nome }) +
        '<td class="sem-quebra">' + esc(c.f.creci) + '</td><td>' + esc(c.f.cidade) + '</td><td>' + UI.pares(c.f.bairros) + '</td><td>' + esc(c.f.especialidades) + '</td>' +
        '<td class="sem-quebra">' + esc(c.entrou || '—') + '</td><td class="selo-quebra">' + UI.selo(status(c).txt, status(c).cor) + '<small>Perfil ' + c.pct + '%</small></td><td class="acoes">' +
        UI.gb({ ico: '📂', txt: 'Abrir', act: 'lid-abrir-corretor', id: c.id, prim: true }) + '</td></tr>'),
      vazio: todos.length ? 'Nenhum corretor com essa busca.' : 'Sua equipe ainda não tem corretores. Os encaminhados pela ADM chegam em Novos corretores.'
    });
  };
  // A busca redesenha o grid sem tirar o cursor do campo.
  UI.ligarBusca(texto => {
    const pos = document.activeElement?.selectionStart;
    buscaVinculados = texto;
    LS.render();
    const campo = document.querySelector('[data-gbusca]');
    campo?.focus();
    campo?.setSelectionRange(pos, pos);
  });
  // Rede Love Sale › Mural da rede (CR-11): novos corretores aprovados; observação sigilosa só para a ADM (CR-16).
  const muralCard = r => {
    const CRS = CR();
    if (!CRS) return '';
    const vistos = new Set();
    const l = CRS.mensagens()
      .filter(m => m.cod === 'CR-11' && m.para === 'Rede' && !vistos.has(m.reg) && vistos.add(m.reg))
      .slice(0, 6)
      .map(m => CRS.obter(m.reg))
      .filter(Boolean);
    return (
      '<div class="gpad"><div class="gpad-t">MURAL DA REDE · NOVOS CORRETORES</div><div class="tabwrap"><table class="gadv"><thead><tr>' +
      '<th>Corretor</th><th>Nome</th><th>Atuação</th><th class="acoes">Ações</th></tr></thead><tbody>' +
      (l.length
        ? l
            .map(
              c =>
                '<tr>' +
                UI.cel('<span class="cod">' + esc(c.id) + '</span>', esc(c.data_aprovacao || '')) +
                UI.cel('<span class="nm">' + esc(CRS.nome(c)) + '</span>', '') +
                UI.cel(esc(CRS.cidade(c.d)), esc(CRS.bairros(c.d))) +
                '<td class="acoes">' +
                UI.gb({ ico: '🔒', txt: 'Observação à ADM', act: 'lid-obs-cr', id: c.id }) +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="4"><div class="tc-vazio"><b>Nenhum corretor novo no mural.</b></div></td></tr>') +
      '</tbody></table></div></div>'
    );
  };
  // A pendência aparece no alto da área; a simulação de testes fica em Meus dados.
  const reavaliacaoCard = r => (r.reavaliar
    ? '<div class="card form"><div class="aviso"><b>Cód. 12 · Hora da reavaliação</b><br>Atualize sua experiência e suas competências.' +
      ' As notas anteriores ficam guardadas.</div><button class="btn azul grande" data-act="lid-reavaliar">ATUALIZAR MINHA AVALIAÇÃO</button></div>'
    : '');
  const simulacaoReavaliacao = r => (window.LS_PROTOTIPO && !r.reavaliar
    ? '<div class="espera-teste"><small>Simulação da passagem do tempo · somente para testes deste protótipo</small>' +
      '<button type="button" class="btn azul grande" data-act="lid-sim-6meses">Simular 6 meses (reavaliação)</button></div>'
    : '');
  // Área do líder só com botões (29/12/2026): cada bloco que ficava solto na página tem a própria tela.
  const REDE = [
    ['area-mural', 'Mural da rede', '📣', 0, { sub: 'Novos corretores' }],
    ['area-convites', 'Links de convite', '🔗', 0, { sub: 'Convidar com o seu código' }],
    ['area-correspondentes', 'Correspondentes bancários', '🏦', 0, { sub: 'Verificados da rede' }]
  ];
  const BLOCOS = {
    'area-investidores': ['Meus investidores', r => window.GradeInvestidores.meus(r.id)],
    'area-mural': ['Mural da rede', r => muralCard(r)],
    // Líder (CORRETOR + LIDER) convida Corretores, Locatários e Investidores (?ref=LID-0000).
    'area-convites': ['Links de convite', r => UI.linksConvite(r.id)],
    'area-correspondentes': ['Correspondentes bancários', () => window.VitrineCorrespondentes()]
  };
  const telaBloco = (rota, r) => {
    if (!Object.hasOwn(BLOCOS, rota)) return null;
    const [titulo, html] = BLOCOS[rota];
    return [rota, titulo, pagina(titulo, '<main class="conteudo pagina-grade">' + html(r) + '</main>', 'area', 'Área de Trabalho · ' + titulo)];
  };
  // Equipe › Corretores vinculados › 📂 Abrir: ficha em página própria, sem CPF completo, dados bancários ou documentos (LGPD).
  const FICHA_CORRETOR = 'equipe/vinculados/';
  const telaCorretor = (rota, r) => {
    if (!rota.startsWith(FICHA_CORRETOR)) return null;
    const c = CR()?.obter(rota.slice(FICHA_CORRETOR.length));
    const titulo = 'Ficha do corretor';
    if (!c || c.lider_id !== r.id) return ['equipe-ficha', titulo, pagina(titulo, main('<div class="card form"><p class="mp">Este corretor não é da sua equipe.</p></div>'), 'area')];
    const f = CR().fichaComercial(c);
    const campos = [
      ['CPF', f.cpf], ['Celular', f.celular], ['CRECI', f.creci], ['Cidade de atuação', f.cidade], ['Especialidades', f.especialidades], ['Bairros de atuação', f.bairros],
      ['Tempo de profissão', f.tempo], ['Perfil preenchido', f.pct + '%'], ['Nota da ADM', f.nota_adm || 'Sem nota']
    ].map(([l, v]) => ({ l, v: esc(v) }));
    const miolo = UI.fichaMiolo({
      nome: f.nome,
      linha: f.id,
      selo: UI.selo(f.status),
      prog: null,
      etapas: [{ avulsa: 'VISÃO DO LÍDER', titulo: 'Dados do corretor', secoes: [{ t: 'SEM CPF COMPLETO, DADOS BANCÁRIOS OU DOCUMENTOS (LGPD)', campos }] }]
    });
    return ['equipe-ficha', titulo, pagina(titulo, '<main class="site area-conteudo">' + miolo + '</main>', 'area', 'Área de Trabalho · Equipe · Corretores vinculados')];
  };

  function espera(r) {
    const ST = D.ST[r.status];
    if (r.status === 'bloqueado')
      return UI.espera({
        nome: LS.primeiroNome(r.d.nome_completo),
        codigo: r.id,
        etiqueta: 'CADASTRO BLOQUEADO',
        titulo: 'Cadastro bloqueado',
        texto: 'o seu cadastro de líder está bloqueado pela ADM Love Sale.',
        status: ST.txt,
        statusCor: ST.cor,
        avisoTitulo: 'Fale com o suporte',
        avisoTexto: 'Para saber o motivo e os próximos passos, fale com o suporte Love Sale.',
        alerta: true
      });
    if (['verificado', 'ativo'].includes(r.status))
      return UI.espera({
        nome: LS.primeiroNome(r.d.nome_completo),
        codigo: r.id,
        etiqueta: 'LÍDER VERIFICADO',
        titulo: 'PARABÉNS!',
        texto: 'seu cadastro de líder foi verificado e você recebeu o selo Líder verificado.',
        status: ST.txt,
        statusCor: ST.cor,
        avisoTitulo: 'Área do Líder liberada',
        avisoTexto: 'Acompanhe sua equipe, seu nível e suas mensagens na Área do Líder.',
        acoesHTML: '<button class="btn azul grande" data-act="ir" data-v="area">IR PARA A ÁREA DO LÍDER</button>'
      });
    return UI.paginaMensagemCadastro({
      codigo: r.id,
      titulo: 'Cadastro concluído',
      texto: 'Olá, ' + LS.primeiroNome(r.d.nome_completo) + '! Recebemos seu cadastro de líder de vendas.\n\n' +
        'A equipe Love Sale vai conferir seus documentos e o CRECI. Você receberá uma mensagem aqui no app quando a análise terminar.',
      destaque: ST.txt + ' · Protocolo: ' + r.id,
      botao: false,
      acoesHTML: '<button class="lsm-carta-btn" data-act="ir" data-v="area">Continuar</button>'
    });
  }

  // Token do convite pessoal (?convite=...), opcional: sem token a entrada é aberta pelo site; token inválido mostra "Convite indisponível".
  const tokenUrl = () => {
    try {
      return new URLSearchParams(location.search).get('convite') || '';
    } catch (e) {
      return '';
    }
  };
  function tela(rota) {
    if (!sessao().email) {
      const conv = tokenUrl() ? A.conferirConvite(tokenUrl()) : { ok: false, erro: '' };
      // Entrada aberta pelo site; o convite continua valendo quando o link traz ?convite=…
      const convidado = conv.ok;
      if (rota === 'criar-conta' && (convidado || !tokenUrl()))
        return [
          'criar-conta',
          'Criar conta',
          pagina(
            'Criar conta',
            UI.criarConta({
              tag: 'LÍDERES DE VENDAS',
              texto: convidado
                ? 'Crie sua conta para fazer o cadastro de líder. Use o e-mail que recebeu o convite.'
                : 'Crie sua conta para fazer o cadastro de líder de vendas da Rede Love Sale.',
              email: convidado ? conv.convite.email : '',
              erros: erroConta
            })
          )
        ];
      if (rota === 'entrar') return ['entrar', 'Entrar', pagina('Entrar', UI.entrar({ erro: erroLogin }))];
      // Link de convite inválido ou já usado.
      if (tokenUrl() && !conv.ok)
        return [
          'convite',
          'Convite',
          pagina(
            'Líderes de Vendas',
            UI.boasVindas({
              tag: 'LÍDER DE VENDAS',
              titulo: 'Convite indisponível',
              texto: esc(conv.erro || 'Este link de convite não está mais disponível.') +
                '<br><small>Você ainda pode criar sua conta pelo site ou entrar com o seu e-mail e senha.</small>',
              botao: 'ENTRAR',
              act: 'entrar'
            })
          )
        ];
      return [
        'convite',
        'Convite',
        pagina(
          'Líderes de Vendas',
          UI.boasVindas({
            tag: convidado ? 'CONVITE · LÍDER DE VENDAS' : 'LÍDERES DE VENDAS',
            titulo: convidado ? 'Convite para líder de vendas' : 'Cadastre-se como líder de vendas',
            texto: convidado
              ? 'Você foi convidado para ser líder de vendas da Rede Love Sale. O cadastro tem 10 etapas e leva cerca de 15 minutos.<br>' +
                '<small>Código da mensagem: Cód. 1</small>' +
                '<div class="conv-box"><b>Convite pessoal de ' + esc(LS.primeiroNome(conv.convite.nome)) +
                '</b><span>Vale uma única vez, só para o e-mail convidado.</span></div>'
              : 'Faça o cadastro de líder de vendas da Rede Love Sale. São 10 etapas e leva cerca de 15 minutos.<br>' +
                '<small>Você pode entrar com o seu e-mail e senha a qualquer momento.</small>',
            entrar: 'Se você já tem cadastro,'
          })
        )
      ];
    }
    const r = meu();
    if (conta.aberta()) return ['conta-depois', 'Conta bancária', pagina('Conta bancária', main(conta.tela(r)), 'area')];
    if (r && rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina('Meu cadastro', main(statusbox(r) + conta.aviso(r) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(r.d, false), atalhos: D.ATALHOS, etapas: D.etapas })), 'area')];
    const tm = r?.status !== 'promocao' && TM.tela(rota, r);
    if (tm) return [tm.id, tm.titulo, pagina(tm.titulo, tm.html, tm.id)];
    if (r && liberado(r)) {
      const bloco = r.status !== 'bloqueado' && (telaBloco(rota, r) || telaCorretor(rota, r));
      if (bloco) return bloco;
      const equipe = r.status !== 'bloqueado' && EQ.tela(rota, r);
      if (equipe) return [equipe.id, equipe.titulo, pagina(equipe.titulo, equipe.html, 'area', equipe.trilha)];
      const negocio = UI.telaNegocio(rota, NEGOCIOS);
      if (negocio) return [negocio.id, negocio.titulo, pagina(negocio.titulo, negocio.html, 'area')];
      if (rota === 'meus-dados')
        return [
          'meus-dados',
          'Meus dados',
          pagina(
            'Meus dados',
            main(
              statusbox(r) + conta.aviso(r) + selos(r) +
                UI.fichaCadastro({ codigo: r.id, titulo: 'Meus dados', texto: 'Somente consulta. Para alterações, fale com o suporte.', corpo: resumo(r.d, false), atalhos: D.ATALHOS, etapas: D.etapas }) +
                simulacaoReavaliacao(r)
            ),
            rota
          )
        ];
      if (rota === 'reavaliacao' && r.reavaliar) {
        if (!RV) RV = { d: JSON.parse(JSON.stringify(r.d)), erros: {} };
        const secoes = D.REAVALIACAO.flatMap(i => C.secoesVisiveis(D.etapas[i].secoes, RV.d).map(s => ({ ...s, titulo: s.titulo.replace(/^PARTE \d+ · /, '') })));
        const numeradas = secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }));
        return [
          'reavaliacao',
          'Reavaliação',
          pagina(
            'Reavaliação de 6 meses',
            main(
              UI.formEtapa({
                n: 1,
                total: 1,
                titulo: 'Reavaliação de 6 meses',
                sub: 'Atualize sua experiência e suas competências. As notas anteriores ficam guardadas.',
                nErros: Object.keys(RV.erros).length,
                voltar: false,
                avancar: 'Salvar reavaliação',
                actAvancar: 'lid-salvar-reavaliacao',
                corpo: numeradas.map(s => C.secao(s, RV.d, RV.erros)).join('')
              })
            ),
            'area'
          )
        ];
      }
      if (r.status === 'bloqueado' || rota === 'acompanhar') return ['acompanhar', 'Acompanhar cadastro', pagina('Acompanhar cadastro', espera(r), 'acompanhar')];
      // Primeira entrada depois da aprovação: mostra a Cód. 6 uma vez.
      if (!st.ler('viu-aprovacao-' + r.id, false)) {
        st.gravar('viu-aprovacao-' + r.id, true);
        const m = API.mensagens().find(x => x.reg === r.id && x.cod === 'Cód. 6');
        if (m) setTimeout(() => UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.cod }), 60);
      }
      return [
        'area',
        'Área do Líder',
        pagina(
          'Área do Líder',
          UI.areaTrabalho({
            usuario: r.d.nome_completo,
            cargo: 'Líder de vendas',
            cadastro: 'meus-dados',
            rotulo: 'Meus dados',
            antes: TM.cartoes(r),
            mensagens: false,
            negocios: NEGOCIOS,
            sinosNegocios: { equipe: novosCorretores(r) },
            aviso: conta.aviso(r) + reavaliacaoCard(r),
            conteudo: UI.areaSecao({ id: 'area-rede', titulo: 'Rede Love Sale', itens: REDE })
          }),
          'area'
        )
      ];
    }
    if (r?.status === 'analise' && (!rota || rota === 'area')) {
      const aviso = UI.cadastroEmAnalise({ codigo: r.id, texto: analiseCadastro }) + conta.aviso(r);
      const conteudo = UI.areaTrabalho({ usuario: r.d.nome_completo, cargo: 'Líder de vendas', aviso, antes: TM.cartoes(r), mensagens: false });
      return ['area', 'Área do Líder', pagina('Área do Líder', conteudo, 'area')];
    }
    if (r && !editavel(r)) return ['acompanhar', 'Acompanhar cadastro', pagina('Acompanhar cadastro', espera(r), 'acompanhar')];
    if (emAjuste(r)) {
      const cfg = correcao(r);
      if (rota === 'resumo')
        return ['resumo', 'Resumo do cadastro', pagina('Resumo do cadastro', main(UI.correcaoResumo({ codigo: r.id, blocos: resumo(R.d, true, false) })))];
      if (!D.etapas.some(e => rota === 'cadastro/' + e.slug)) return ['correcao', 'Corrigir cadastro', pagina('Corrigir cadastro', main(UI.correcaoFocada(cfg)))];
    }
    sinc(R.d);
    if (rota === 'resumo' && D.etapas.every((_, i) => completa(i))) {
      return [
        'resumo',
        'Resumo do cadastro',
        pagina(
          'Resumo do cadastro',
          main(
            progresso(N - 1) +
              (r ? statusbox(r) : '') +
              avisoPromocao(r) +
              '<div class="card form">' + UI.resumoTitulo() +
              resumo(R.d, true) +
              UI.resumoEnvio({ aceites: D.aceites, d: R.d, erros: R.erros, act: 'lid-concluir' }) +
              '</div>'
          )
        )
      ];
    }
    const idx = D.etapas.findIndex(e => rota === 'cadastro/' + e.slug);
    R.etapa = Math.min(idx < 0 ? R.etapa : idx, primeiro());
    if (reaproveitada(R.etapa)) R.etapa = primeiro();
    salvar();
    const e = D.etapas[R.etapa];
    const ajusteBasico = corrigindoBasico(R.etapa);
    const apresentacao = UI.avisoEtapaCadastro(e.aviso, sessao().email, e.slug);
    if (apresentacao) return ['aviso-' + e.slug, e.titulo, apresentacao];
    const titulo = ajusteBasico ? 'Corrigir cadastro' : e.titulo;
    const secoes = ajusteBasico ? [{ titulo: 'PARTE 1 · CORREÇÃO', campos: camposValidacao(R.etapa) }] : e.secoes;
    return [
      'cadastro-' + e.slug,
      titulo,
      pagina(
        'Cadastro do líder',
        main(
          progresso(R.etapa) +
            (r ? statusbox(r) + avisoPromocao(r) : lembrete()) +
            UI.formEtapa({
              n: R.etapa + 1,
              total: N,
              titulo,
              sub: ajusteBasico ? 'Salve a correção para voltar e reenviar o cadastro.' :
                'Etapa ' + (R.etapa + 1) + ' de ' + N + ' · ' +
                (N - 1 - R.etapa ? 'faltam ' + (N - 1 - R.etapa) + ' cadastros' : 'último cadastro') +
                '. Tudo é salvo na hora.',
              nErros: Object.keys(R.erros).length,
              voltar: emAjuste(r) || R.etapa > 0 && !(emPromocao() && D.etapas.slice(0, R.etapa).every((_, k) => reaproveitada(k))),
              avancar: emAjuste(r) ? 'Salvar e voltar à correção' : R.volta || ultimaAberta(R.etapa) ? 'Salvar e ver resumo' : 'Salvar e continuar →',
              corpo: C.secoesVisiveis(secoes, R.d)
                .map(s => C.secao(s, R.d, R.erros))
                .join('')
            })
        )
      )
    ];
  }

  // ---------- ações ----------
  const irEtapa = i => {
    if (reaproveitada(i)) {
      LS.toast('Esta etapa vem do seu cadastro de corretor (' + meu().corretor_origem_id + ').');
      i = primeiro();
    }
    R.etapa = Math.max(0, Math.min(i, primeiro()));
    R.erros = {};
    salvar();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  };
  const tratar = ret => {
    if (!ret.ok) {
      LS.toast(ret.erro);
      return false;
    }
    return true;
  };
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim().toLowerCase(),
      s1 = document.getElementById('c_senha').value,
      s2 = document.getElementById('c_senha2').value;
    erroConta = {};
    const conv = tokenUrl() ? A.conferirConvite(tokenUrl()) : { ok: true, aberto: true };
    if (!conv.ok) return LS.ir('convite');
    if (!LS.valido.email(email) || await API.verificarEmailCadastro(email)) erroConta.c_email = 'Informe um e-mail válido ainda não cadastrado.';
    else if (!conv.aberto && email !== conv.convite.email) erroConta.c_email = 'Use o e-mail que recebeu o convite.';
    if (s1.length < 8) erroConta.c_senha = 'Use pelo menos 8 caracteres.';
    if (s1 !== s2) erroConta.c_senha2 = 'As senhas precisam ser iguais.';
    if (Object.keys(erroConta).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    const uso = conv.aberto ? await A.criarConta(email, s1) : await A.criarContaPorConvite(tokenUrl(), email, s1);
    if (!uso.ok) {
      erroConta.c_email = uso.erro;
      return LS.render();
    }
    st.gravar('sessao', { email });
    R = novo();
    salvar();
    LS.ir('cadastro/basico');
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim().toLowerCase(),
      ret = await API.entrar(email, document.getElementById('l_senha').value);
    if (!ret.ok) {
      erroLogin = ret.erro;
      LS.render();
      return;
    }
    const reg = API.lista().find(x => String(x.d.email).toLowerCase() === email);
    st.gravar('sessao', { email, reg: reg?.id });
    R = rascunhos()[email] || novo();
    const depois = ['verificado', 'ativo'].includes(reg?.status) && UI.depoisDeEntrar();
    if (depois) return location.assign(depois);
    // Promoção: o rascunho começa pelos dados reaproveitados do corretor.
    if (reg && reg.status === 'promocao' && R.reg !== reg.id) {
      R = { v: 2, d: JSON.parse(JSON.stringify(reg.d)), etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now(), reg: reg.id };
      salvar();
      return LS.ir('cadastro/' + D.etapas[primeiro()].slug);
    }
    LS.ir(reg ? (liberado(reg) || reg.status === 'analise' ? 'area' : 'acompanhar') : 'cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('sair', () => {
    salvar();
    st.gravar('sessao', {});
    R = novo();
    RV = null;
    LS.irHome();
  });
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => (emAjuste(meu()) ? LS.ir('correcao') : irEtapa(R.etapa - 1)));
  LS.acao('rs-editar', el => {
    R.volta = true;
    irEtapa(+el.dataset.i);
  });
  LS.acao('avancar', async () => {
    sinc(R.d);
    R.erros = V.etapa(R.etapa, R.d, usadoPorOutro, camposValidacao(R.etapa));
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d, meu()?.id)
      : API.errosContato(R.d, meu()?.id));
    salvar();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    R.ultimoAvanco = Date.now();
    R.feitas = [...new Set([...(R.feitas || []), R.etapa])];
    if (emAjuste(meu())) {
      UI.marcarCorrecao(R, R.etapa);
      salvar();
      return LS.ir('correcao');
    }
    salvar();
    if (R.volta || ultimaAberta(R.etapa)) {
      R.volta = false;
      salvar();
      LS.ir('resumo');
    } else if (R.etapa === 0 && !meu()) {
      // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
      LS.cadastroBasico.boasVindas({ R, salvar, papel: 'líder de vendas', depois: () => irEtapa(proxima(0)) });
    } else irEtapa(proxima(R.etapa));
  });
  LS.acao('lid-termo', () => {
    if (!LS.termos.abrir('lideres', 'dados')) LS.modal({ titulo: D.TERMO.titulo, largo: true, corpo: D.TERMO.itens.map(t => '<p>' + esc(t) + '</p>').join('') });
  });
  LS.acao('lid-concluir', () => {
    sinc(R.d);
    const falta = D.etapas.findIndex((_, i) => !completa(i));
    if (falta >= 0) return irEtapa(falta);
    R.erros = V.aceite(R.d);
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    const r = meu(); // com registro aqui é sempre a promoção; o ajuste reenvia em cf-reenviar
    const ret = r ? A.concluirPromocao(r.id, R.d) : A.concluir(R.d);
    if (!tratar(ret)) return;
    st.gravar('sessao', { email: sessao().email, reg: r ? r.id : ret.id });
    R = novo();
    salvar();
    const registro = meu();
    UI.abrirAreaCadastro({ nome: registro.d.nome_completo, codigo: registro.id, avisoTexto: analiseCadastro });
  });
  // Tela de Correção Focada: abre a etapa pedida e reenvia para a análise.
  LS.acao('cf-etapa', el => irEtapa(+el.dataset.i));
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (!emAjuste(r) || UI.correcaoPendencias(correcao(r)).length) return;
    LS.confirmar({
      ...LS.popup('lider-correcao'),
      sim: 'Reenviar cadastro',
      cls: 'azul',
      fn: () => {
        if (!tratar(A.reenviar(r.id, R.d))) return false;
        R = novo();
        salvar();
        LS.ir('area');
      }
    });
  });
  // Grid 5: aceite / devolução (regra em ApiCorretores.acoes · a vaga já está reservada desde o encaminhamento).
  const doGrid5 = id => {
    const r = meu(),
      CRS = CR(),
      c = CRS && CRS.obter(id);
    return r && c && c.lider_id === r.id && c.status === 'aguardando_lider' ? { r, c, CRS } : null;
  };
  LS.acao('lid-aceitar-cr', el => {
    const x = doGrid5(el.dataset.id);
    if (!x) return LS.toast('Este corretor não está esperando o seu aceite.');
    LS.confirmar({
      ...LS.popup('lider-aceitar', { nome: x.CRS.nome(x.c) }),
      sim: 'Aceitar na equipe',
      cls: 'verde',
      fn: () => {
        if (!tratar(x.CRS.acoes.liderAceitar(x.c.id, x.r.id))) return false;
        LS.render();
        LS.toast('Corretor aceito na equipe.');
      }
    });
  });
  LS.acao('lid-devolver-cr', el => {
    const x = doGrid5(el.dataset.id);
    if (!x) return LS.toast('Este corretor não está esperando o seu aceite.');
    LS.modal({
      titulo: 'Devolver à ADM · ' + x.c.id,
      corpo:
        '<p class="mp">O corretor volta para a ADM escolher outra liderança e a vaga é liberada na hora.</p>' +
        '<label class="campo"><div class="rot">Motivo da devolução <span class="ast">*</span></div>' +
        '<textarea class="inp vazio" id="lid-dev-motivo" rows="3" maxlength="400"></textarea></label><div class="erro" id="lid-dev-erro" hidden></div>',
      botoes: [
        {
          txt: 'Devolver à ADM',
          cls: 'verm',
          fn: () => {
            const ret = x.CRS.acoes.liderDevolver(x.c.id, x.r.id, document.getElementById('lid-dev-motivo').value);
            if (!ret.ok) {
              const e = document.getElementById('lid-dev-erro');
              e.hidden = false;
              e.textContent = ret.erro;
              return false;
            }
            LS.render();
            LS.toast('Corretor devolvido à ADM.');
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('lid-zap-cr', el => {
    const x = doGrid5(el.dataset.id);
    if (!x) return;
    LS.modal({
      titulo: 'WhatsApp · ' + x.c.id,
      corpo:
        '<p class="mp"><b>' +
        esc(x.CRS.nome(x.c)) +
        '</b> · ' +
        esc(x.c.d.whatsapp) +
        '</p><p>Olá, ' +
        esc(LS.primeiroNome(x.CRS.nome(x.c))) +
        '! Sou ' +
        esc(LS.primeiroNome(x.r.d.nome_completo)) +
        ', líder de equipe da Rede Love Sale.</p><p class="aviso">Prévia da mensagem. No protótipo nada é enviado.</p>'
    });
  });
  LS.acao('lid-obs-cr', el => {
    const r = meu(),
      CRS = CR(),
      c = CRS && CRS.obter(el.dataset.id);
    if (!r || !c) return;
    LS.modal({
      titulo: 'Observação sigilosa · ' + c.id,
      corpo:
        '<p class="mp">Sobre <b>' +
        esc(CRS.nome(c)) +
        '</b>. Só a ADM lê esta observação (CR-16); o corretor citado nunca vê.</p>' +
        '<label class="campo"><div class="rot">Observação <span class="ast">*</span></div>' +
        '<textarea class="inp vazio" id="lid-obs-texto" rows="4" maxlength="500"></textarea></label><div class="erro" id="lid-obs-erro" hidden></div>',
      botoes: [
        {
          txt: 'Enviar à ADM',
          cls: 'azul',
          fn: () => {
            const ret = CRS.acoes.observacaoSigilosa(c.id, document.getElementById('lid-obs-texto').value, r.id + ' · ' + r.d.nome_completo);
            if (!ret.ok) {
              const e = document.getElementById('lid-obs-erro');
              e.hidden = false;
              e.textContent = ret.erro;
              return false;
            }
            LS.toast('Observação enviada só para a ADM.');
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('lid-abrir-corretor', el => LS.ir(FICHA_CORRETOR + el.dataset.id));
  LS.acao('lid-meu-hist', () => {
    const r = meu();
    if (!r) return;
    LS.modal({
      titulo: 'Meu histórico · ' + r.id,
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
  LS.acao('lid-reavaliar', () => {
    RV = null;
    LS.ir('reavaliacao');
  });
  LS.acao('lid-salvar-reavaliacao', () => {
    const r = meu();
    if (!r || !RV) return;
    RV.erros = Object.assign({}, ...D.REAVALIACAO.map(i => V.etapa(i, RV.d)));
    if (Object.keys(RV.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (!tratar(A.reavaliar(r.id, RV.d))) return;
    RV = null;
    LS.ir('area');
    LS.toast('Reavaliação salva. As notas anteriores ficaram guardadas.');
  });
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Líderes de Vendas', secoes: D.TUTORIAL }));

  LS.acao('lid-sim-6meses', () => {
    const r = meu();
    if (r && tratar(A.simularSeisMeses(r.id))) LS.render();
  });

  // ---------- Preencher essa parte (dados fictícios; não avança e não aprova) ----------
  function preencher() {
    if (!window.LS_PROTOTIPO) return;
    if (LS.rota() === 'criar-conta') {
      for (const [id, v] of [
        ['c_email', 'lider-teste-' + Date.now() + '@example.invalid'],
        ['c_senha', 'TesteLider2026!'],
        ['c_senha2', 'TesteLider2026!']
      ]) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = v;
      }
      return;
    }
    if (conta.aberta()) return conta.preencher();
    if (EQ.aberta()) return EQ.preencher();
    if (LS.app.tela().id === 'correcao') {
      UI.correcaoPreencher(correcao(meu()));
      salvar();
      return LS.render();
    }
    const alvo = LS.rota() === 'reavaliacao' ? RV : R;
    if (!alvo) return;
    const ex = API.exemplo(5 + API.lista().length);
    ex.whatsapp = API.whatsappTeste();
    let n = 0;
    do ex.cpf = LS.cpfTeste(612480000 + n++);
    while (API.usado('cpf', LS.dig(ex.cpf), meu()?.id));
    n = 0;
    do ex.creci_fisico = LS.mascara('creci', String(187420 + n++ * 13));
    while (API.usado('creci', LS.dig(ex.creci_fisico), meu()?.id));
    const lista = LS.rota() === 'resumo' ? D.aceites : LS.rota() === 'reavaliacao' ? D.REAVALIACAO.flatMap(i => V.campos(i)) : V.campos(R.etapa);
    for (const f of lista) {
      const vazio = C.precisaPreencher(f, alvo.d) || (typeof alvo.d[f.id] === 'object' && !Array.isArray(alvo.d[f.id]) && !Object.keys(alvo.d[f.id]).length);
      if (!vazio || C.travado(f, alvo.d) || !C.visivel(f, alvo.d) || f.req === false || f.tipo === 'info') continue;
      if (f.tipo === 'upload') {
        alvo.d[f.id] = ex[f.id] || 'creci_pj_exemplo.pdf';
        (alvo.d.anexos ||= {})[f.id] = 'exemplo';
        continue;
      }
      if (f.id === 'nome_completo' || f.id === 'favorecido') alvo.d[f.id] = C.completarNome(alvo.d[f.id], ex[f.id]);
      else if (ex[f.id] !== undefined && ex[f.id] !== '') alvo.d[f.id] = JSON.parse(JSON.stringify(ex[f.id]));
      else alvo.d[f.id] = C.valorPadrao(f, alvo.d);
    }
    if (alvo === R) sinc(R.d);
    alvo.erros = {};
    if (alvo === R) salvar();
    LS.render();
    LS.toast('Campos vazios preenchidos com dados fictícios. Confira antes de continuar.');
  }

  LS.app = {
    modulo: MOD,
    render(rota) {
      A.verificarPrazos();
      const [id, nome, html] = tela(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela || { id: 'convite', nome: 'Convite' };
    },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () =>
      LS.rota() === 'criar-conta' ||
      conta.aberta() ||
      (EQ.aberta() && LS.app.tela().id === 'equipe-cadastro') ||
      LS.app.tela().id === 'correcao' ||
      (!!sessao().email && editavel(meu()) && (LS.rota().startsWith('cadastro/') || (LS.rota() === 'resumo' && !emAjuste(meu())))) ||
      (LS.rota() === 'reavaliacao' && !!RV),
    preencher,
    reiniciar() {
      salvar();
      st.gravar('sessao', {});
      R = novo();
      RV = null;
      LS.ir('convite');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
