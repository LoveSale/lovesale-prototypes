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
  const novo = () => ({ d: { email: sessao().email || '' }, etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now() });
  let R = rascunhos()[sessao().email] || novo(),
    RV = null, // rascunho da reavaliação de 6 meses
    erroConta = {},
    erroLogin = '',
    categoria = 'TODAS';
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
    // Favorecido e documento abrem com o nome e o CPF do cadastro (valorPadrao do kit) e podem ser trocados.
  };
  const dadosAbertos = () => (RV && LS.rota() === 'reavaliacao' ? RV : R.d);
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat([D.aceite]));
  const mudou = (id, redesenhar, preenchidos = []) => {
    const erros = RV && LS.rota() === 'reavaliacao' ? RV.erros : R.erros;
    if (id) delete erros[id];
    for (const campo of preenchidos) delete erros[campo];
    if (id === 'favorecido_terceiro') {
      R.d.favorecido = '';
      R.d.doc_favorecido = '';
      delete erros.favorecido;
      delete erros.doc_favorecido;
    }
    if (id === 'capacidade_supervisao_opcao') {
      const opcao = R.d.capacidade_supervisao_opcao;
      if (opcao) R.d.capacidade_supervisao = /^\d+$/.test(opcao) ? opcao : '';
      delete erros.capacidade_supervisao;
    }
    if (!(RV && LS.rota() === 'reavaliacao')) {
      sinc(R.d);
      salvar();
    }
    if (redesenhar) LS.render();
  };
  C.ligar(() => (RV && LS.rota() === 'reavaliacao' ? RV.d : R.d), mudou);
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
  const marcarLidas = r => {
    API.marcarLidas(m => m.para === 'Líder' && m.reg === r.id);
    if (CR()) CR().marcarLidas(m => m.para === 'Líder' && m.lider === r.id);
  };
  const topo = (titulo, rota) => {
    const r = meu();
    const naoLidas = r ? mensagens(r).filter(m => !m.lida).length : 0;
    return UI.topo({
      titulo,
      trilha: 'Rede Love Sale · Líderes de Vendas',
      conta: liberado(r)
        ? UI.menuConta({
            nome: r.d.nome_completo,
            papel: 'Líder de vendas · ' + r.id,
            avisos: naoLidas,
            itens: [
              { act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Área do Líder', on: rota === 'area' },
              { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rota === 'meus-dados' },
              UI.itemNotificacoes(naoLidas, rota)
            ]
          })
        : r && r.status !== 'promocao'
          ? UI.menuAcompanhamento({ nome: r.d.nome_completo, papel: 'Líder de Vendas · ' + r.id, naoLidas, rota, area: r.status === 'analise' })
          : ''
    });
  };
  const pagina = (titulo, miolo, rota = '') => '<div class="principal cheia">' + topo(titulo, rota) + miolo + '</div>';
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
      extraPendencia: Object.keys(V.aceite(R.d)).length ? 'Aceite o termo.' : ''
    };
  };
  const statusbox = r => UI.statusbox(D.ST[r.status].txt, D.ST[r.status].cor, r.status === 'ajuste' ? r.motivo : '');
  // RN-09: lembrete de continuar, uma vez por dia, por 3 dias (Cód. 2). Só no rascunho.
  const lembrete = () => {
    const dias = Math.floor((Date.now() - (R.ultimoAvanco || Date.now())) / API.DIA);
    if (meu() || dias < 1 || dias > 3) return '';
    const faltam = D.etapas.filter((_, k) => !completa(k)).length;
    return (
      '<div class="aviso"><b>Cód. 2 · Continue o seu cadastro</b><br>Seu cadastro de líder está na etapa ' +
      (primeiro() + 1) +
      ' de 9. Faltam ' +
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
            .map(f => f.id === 'rg' && emPromocao() ? { ...f, req: false } : f),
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
    C.secao({ titulo: 'TERMO DE ACEITE', sub: 'Leia o termo de uso das suas informações antes de concluir.', campos: [D.aceite] }, R.d, R.erros);
  // A própria linha do grid (o líder vê só a dele · RN-29).
  const minhaLinha = r =>
    '<div class="gpad"><div class="gpad-t">MEU CADASTRO DE LÍDER · ' +
    esc(r.id) +
    '</div><table class="gadv"><thead><tr><th>Líder</th><th>Nome do líder</th><th>Especialidades</th><th>Equipe</th><th>Status</th><th>Ações</th></tr>' +
    '</thead><tbody><tr>' +
    UI.cel('<span class="cod">' + esc(r.id) + '</span>', 'CRECI ' + esc(r.d.creci_fisico + '-F')) +
    UI.cel('<span class="nm">' + esc(r.d.nome_completo) + '</span>', esc(r.d.cidade_atuacao + '/' + r.d.uf_atuacao)) +
    UI.cel(esc(API.prefVendas(r.d).join(' · ')), esc(API.prefLocacao(r.d).join(' · '))) +
    UI.cel(esc('até ' + API.capacidade(r)), esc(API.equipe(r).length + ' na equipe')) +
    '<td>' +
    UI.selo(D.ST[r.status].txt, D.ST[r.status].cor) +
    '</td><td class="acoes">' +
    UI.gb({ ico: '📂', txt: 'Abrir', act: 'lid-meus-dados', prim: true }) +
    UI.gb({ ico: '🕘', txt: 'Histórico', act: 'lid-meu-hist' }) +
    '</td></tr></tbody></table></div>';
  const selos = r =>
    '<div class="linha" style="gap:8px;margin:12px 0">' +
    (['verificado', 'ativo'].includes(r.status) ? UI.selo('✓ LÍDER VERIFICADO', 'verde') : '') +
    (r.nivel ? UI.selo('NÍVEL ' + r.nivel.toUpperCase(), 'azul') : UI.selo('NÍVEL A DEFINIR PELA ADM', 'cinza')) +
    '</div>';
  // Grid 5 · Novos corretores para aceitar (48 h): nota da ADM, bairros, Aceitar na equipe, Zap e Devolver à ADM (com motivo).
  const aceiteCard = r => {
    const CRS = CR();
    if (!CRS) return '';
    const l = CRS.paraAceitar(r.id);
    const linhas = l.map(
      c =>
        '<tr>' +
        UI.cel('<span class="cod">' + esc(c.id) + '</span>', esc(c.cidade || '')) +
        UI.cel('<span class="nm">' + esc(c.nome) + '</span>', esc(c.bairros)) +
        UI.cel(esc(c.nota_adm || 'Sem nota da ADM'), '') +
        '<td>' +
        (c.prazo.atrasado ? UI.selo('PRAZO VENCIDO', 'vermelho') : UI.selo('RESTAM ' + Math.ceil(c.prazo.resta) + ' H', 'amarelo')) +
        '</td><td class="acoes" style="min-width:208px">' +
        UI.gb({
          ico: '✅',
          txt: 'Aceitar',
          act: 'lid-aceitar-cr',
          id: c.id,
          destaque: 'Esta ação é sua, líder: aceite o corretor na equipe ou devolva à ADM em até 48 h.'
        }) +
        UI.gb({ ico: '💬', txt: 'Zap', act: 'lid-zap-cr', id: c.id }) +
        UI.gb({ ico: '↩️', txt: 'Devolver', act: 'lid-devolver-cr', id: c.id }) +
        '</td></tr>'
    );
    return (
      '<div class="gpad"><div class="gpad-t">NOVOS CORRETORES PARA ACEITAR · PRAZO DE 48 H (GRID 5)</div><div class="tabwrap"><table class="gadv"><thead><tr>' +
      '<th>Corretor</th><th>Nome e bairros</th><th>Nota da ADM</th><th>Prazo</th><th class="acoes">Ações</th></tr></thead><tbody>' +
      (linhas.length
        ? linhas.join('')
        : '<tr><td colspan="5"><div class="tc-vazio"><b>Nenhum corretor esperando o seu aceite.</b><span>A ADM encaminha os corretores aprovados da ' +
          'sua região. A vaga fica reservada já no encaminhamento.</span></div></td></tr>') +
      '</tbody></table></div></div>'
    );
  };
  // Grid 6 · Minha equipe: corretores reais do módulo Corretores (só os da própria equipe · ficha sem CPF, banco, SPC ou documentos).
  const equipeCard = r => {
    const eq = API.equipe(r),
      CRS = CR();
    const ativos = eq.filter(c => c.status === 'ativo').length,
      reservadas = API.reservadas(r),
      link = ['verificado', 'ativo'].includes(r.status) ? LS.convite.link(r.id, 'corretores') : '';
    const linhas = eq.map(c => {
      const x = CRS ? CRS.obter(c.id) : null,
        st = x ? CRS.fichaComercial(x) : null;
      return (
        '<tr>' +
        UI.cel('<span class="cod">' + esc(c.id) + '</span>', esc(st ? st.creci : '')) +
        UI.cel('<span class="nm">' + esc(c.nome) + '</span>', esc(c.cidade + (c.entrou ? ' · entrou em ' + c.entrou : ''))) +
        UI.cel(esc(st ? st.especialidades : '—'), esc('Perfil ' + c.pct + '%')) +
        '<td>' +
        (window.CorretoresDados ? UI.selo(window.CorretoresDados.ST[c.status].txt, window.CorretoresDados.ST[c.status].cor) : esc(c.status)) +
        '</td><td class="acoes">' +
        UI.gb({ ico: '📂', txt: 'Abrir', act: 'lid-abrir-corretor', id: c.id, prim: true }) +
        '</td></tr>'
      );
    });
    return (
      '<div class="gpad"><div class="gpad-t">MINHA EQUIPE (GRID 6) · ' +
      ativos +
      ' ATIVO(S) · ' +
      reservadas +
      ' DE ATÉ ' +
      API.capacidade(r) +
      ' VAGAS RESERVADAS</div>' +
      (link
        ? '<div class="linha" style="margin:8px 0;gap:8px;align-items:center">' +
          UI.gb({ ico: '🔗', txt: 'Convidar corretor', act: 'copiar-link', id: link }) +
          '<small class="quebra-tudo">' +
          esc(link) +
          '</small></div>'
        : '') +
      '<div class="tabwrap"><table class="gadv"><thead><tr><th>Corretor</th><th>Nome do corretor</th><th>Especialidades</th><th>Status</th>' +
      '<th class="acoes">Ações</th></tr></thead><tbody>' +
      (linhas.length
        ? linhas.join('')
        : '<tr><td colspan="5"><div class="tc-vazio"><b>Sua equipe ainda não tem corretores.</b><span>A ADM encaminha os corretores aprovados ' +
          'da sua região (Grid 5). Com o primeiro corretor ATIVO você fica ATIVO COM EQUIPE (RN-20).</span></div></td></tr>') +
      '</tbody></table></div><small class="up-dica">O link leva só o seu código (?ref=' +
      esc(r.id) +
      '), nunca o seu nome. Quem entra pelo link é indicação sua; a liderança é definida pela ADM.</small></div>'
    );
  };
  // Mural da rede (CR-11): novos corretores aprovados; observação sigilosa só para a ADM (CR-16).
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
      '<div class="gpad"><div class="gpad-t">MURAL DA REDE · NOVOS CORRETORES (CR-11)</div><div class="tabwrap"><table class="gadv"><thead><tr>' +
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
  const reavaliacaoCard = r =>
    r.reavaliar
      ? '<div class="card form"><div class="aviso"><b>Cód. 12 · Hora da reavaliação</b><br>Atualize sua experiência e suas competências.' +
        ' As notas anteriores ficam guardadas.</div><button class="btn azul grande" data-act="lid-reavaliar">ATUALIZAR MINHA AVALIAÇÃO</button></div>'
      : window.LS_PROTOTIPO && ['verificado', 'ativo'].includes(r.status)
        ? '<div class="espera-teste"><small>Simulação da passagem do tempo · somente para testes deste protótipo</small>' +
          '<button type="button" class="btn azul grande" data-act="lid-sim-6meses">Simular 6 meses (reavaliação)</button></div>'
        : '';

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
    if (r && rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina('Meu cadastro', main(statusbox(r) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(r.d, false) })), 'area')];
    if (r && r.status !== 'promocao' && rota === 'mensagens') {
      const itens = mensagens(r);
      if (itens.some(m => !m.lida)) marcarLidas(r);
      return [
        'mensagens',
        'Mensagens',
        pagina(
          'Mensagens',
          '<main class="conteudo">' +
            UI.mensagens({ categorias: ['CADASTRO', 'AVISOS', 'NÍVEL', 'EQUIPE'], ativa: categoria, itens }) +
            '</main>',
          rota
        )
      ];
    }
    if (r && liberado(r)) {
      if (rota === 'meus-dados')
        return [
          'meus-dados',
          'Meus dados',
          pagina(
            'Meus dados',
            main(
              statusbox(r) +
                '<div class="card form"><h2>Meus dados</h2><p>Somente consulta. Para alterações, fale com o suporte.</p>' +
                resumo(r.d, false) +
                '</div>' +
                UI.voltarArea()
            ),
            rota
          )
        ];
      if (rota === 'reavaliacao' && r.reavaliar) {
        if (!RV) RV = { d: JSON.parse(JSON.stringify(r.d)), erros: {} };
        const secoes = [4, 6, 7].flatMap(i => C.secoesVisiveis(D.etapas[i].secoes, RV.d).map(s => ({ ...s, titulo: s.titulo.replace(/^PARTE \d+ · /, '') })));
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
            conteudo: statusbox(r) +
              selos(r) +
              minhaLinha(r) +
              reavaliacaoCard(r) +
              (['verificado', 'ativo'].includes(r.status) ? aceiteCard(r) : '') +
              equipeCard(r) +
              (['verificado', 'ativo'].includes(r.status) ? muralCard(r) : '') +
              // Líder (CORRETOR + LIDER) convida Corretores, Locatários e Investidores (?ref=LID-0000).
              (['verificado', 'ativo'].includes(r.status) ? UI.linksConvite(r.id) : '') +
              (['verificado', 'ativo'].includes(r.status) ? window.VitrineCorrespondentes() : '')
          }),
          'area'
        )
      ];
    }
    if (r?.status === 'analise' && (!rota || rota === 'area')) {
      const aviso = UI.cadastroEmAnalise({ codigo: r.id, texto: analiseCadastro });
      const conteudo = UI.areaTrabalho({ usuario: r.d.nome_completo, cargo: 'Líder de vendas', aviso, conteudo: statusbox(r) });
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
      const botao = 'ENVIAR CADASTRO';
      return [
        'resumo',
        'Resumo do cadastro',
        pagina(
          'Resumo do cadastro',
          main(
            progresso(N - 1) +
              (r ? statusbox(r) : '') +
              avisoPromocao(r) +
              '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
              '<p>Confira as 10 etapas e aceite o termo antes de concluir.</p></div></div>' +
              UI.concluirTopo({ act: 'lid-concluir', botao, termos: termoSecao() }) +
              resumo(R.d, true) +
              '<div class="rs-fim"><button class="btn verm grande rs-enviar" data-act="lid-concluir">' +
              botao +
              '</button></div>' +
              UI.guiaResumo({ botao }) +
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
              avancar: emAjuste(r) ? 'Salvar e voltar à correção' : R.volta || R.etapa === N - 1 ? 'Salvar e ver resumo' : 'Salvar e continuar →',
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
  LS.acao('lid-meus-dados', () => LS.ir('meus-dados'));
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
      R = { d: JSON.parse(JSON.stringify(reg.d)), etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now(), reg: reg.id };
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
    LS.ir('convite');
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
    if (R.volta || R.etapa === N - 1) {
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
      titulo: 'Reenviar cadastro',
      texto: 'O cadastro corrigido volta para a análise da ADM Love Sale.',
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
      titulo: 'Aceitar na equipe',
      texto: 'Aceitar <b>' + esc(x.CRS.nome(x.c)) + '</b> na sua equipe? Ele recebe a CR-09 (com o coração do fundador) e começa o Meu Perfil.',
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
  LS.acao('lid-abrir-corretor', el => {
    const r = meu(),
      CRS = CR(),
      c = CRS && CRS.obter(el.dataset.id);
    if (!r || !c || c.lider_id !== r.id) return LS.toast('Este corretor não é da sua equipe.');
    const f = CRS.fichaComercial(c);
    const linhas = [
      ['Código', f.id],
      ['CPF', f.cpf],
      ['Celular', f.celular],
      ['CRECI', f.creci],
      ['Cidade de atuação', f.cidade],
      ['Especialidades', f.especialidades],
      ['Bairros de atuação', f.bairros],
      ['Nota da ADM', f.nota_adm || 'Sem nota'],
      ['Tempo de profissão', f.tempo],
      ['Status', f.status],
      ['Perfil preenchido', f.pct + '%']
    ];
    LS.modal({
      titulo: 'Ficha do corretor · ' + f.nome,
      corpo:
        linhas.map(([l, v]) => '<p><b>' + esc(l) + ':</b> ' + esc(v) + '</p>').join('') +
        '<p class="aviso">Visão do líder: sem CPF completo, dados bancários ou documentos anexos (LGPD).</p>'
    });
  });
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
    RV.erros = Object.assign({}, ...[4, 6, 7].map(i => V.etapa(i, RV.d)));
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
  LS.acao('msg-cat', el => {
    categoria = el.dataset.v;
    LS.render();
  });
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
    while (API.usado('creci', LS.dig(ex.creci_fisico) + '/SP', meu()?.id));
    const lista = LS.rota() === 'resumo' ? [D.aceite] : LS.rota() === 'reavaliacao' ? [4, 6, 7].flatMap(i => V.campos(i)) : V.campos(R.etapa);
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
