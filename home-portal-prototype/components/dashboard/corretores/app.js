/* Corretores · visão do corretor (v5). Telas montadas só com LS.ui e LS.campos; as regras ficam em lib/api/corretores.js.
   Padrão de 17/12/2026 · cadastro completo de uma vez: entrada aberta ou por convite (?ref=) › conta (CONVIDADO · CR-01) ›
   9 etapas (Básico com LGPD e autorização SPC/CRECI, perfil, documentos e termos da rede, com os avisos do módulo) › resumo ›
   ENVIAR CADASTRO › NOVO CORRETOR – PENDENTE (CR-02) › EM VERIFICAÇÃO › VERIFICADO › aprovação da ADM (CR-15) ›
   AGUARDANDO LÍDER (48 h) ou liderança da rede › PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO (CR-09 › coração) › ATIVO (CR-18).
   Registros antigos, enviados só com o básico, seguem o fluxo anterior (Meu cadastro com as etapas 2 a 9 depois da aprovação).
   Área: própria linha, liderança, links de convite (?ref=CRT-0000), mural da rede (CR-11/CR-16), vitrine de correspondentes. */
(() => {
  'use strict';
  const D = window.CorretoresDados,
    V = window.ValidacaoCorretores,
    API = window.ApiCorretores,
    A = API.acoes,
    K = window.CorretoresCampos;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st,
    MOD = LS.modulos.obter('corretores'),
    N = D.etapas.length,
    PERFIL = D.etapas.map((_, i) => i).slice(1);
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {}),
    meu = () => API.obter(sessao().reg),
    rascunhos = () => st.ler('rascunhos', {});
  const novo = () => ({ d: { email: sessao().email || '' }, etapa: 0, erros: {}, volta: false });
  let R = rascunhos()[sessao().email] || novo(),
    RD = { d: {}, erros: {} }, // reenvio de documento pedido pela ADM (Tela de Correção Focada e Meus dados)
    reenviandoDocs = false, // a tela aberta é a de correção do perfil: os anexos vão para RD
    erroConta = {},
    erroLogin = '',
    categoria = 'TODAS';
  const salvar = () => {
    if (!sessao().email) return;
    const rs = rascunhos();
    rs[sessao().email] = R;
    st.gravar('rascunhos', rs);
  };
  const emDocs = () => reenviandoDocs || LS.rota() === 'meus-dados';
  // Reenvio pertence ao cadastro da sessão: trocar de conta descarta o anexo não enviado (e a prévia guardada na página).
  const limparReenvio = () => {
    D.DOCS.forEach(k => C.esquecerArquivo(k));
    RD = { d: {}, erros: {}, reg: '' };
  };
  const abrirReenvio = r => {
    if (RD.reg === r.id) return;
    limparReenvio();
    RD.reg = r.id;
  };
  const aberto = () => (emDocs() ? RD : R);
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos.map(f => (D.DOCS.includes(f.id) ? { ...f, anexoLocal: true } : f)))));
  const mudou = (id, redesenhar, preenchidos = []) => {
    const alvo = aberto();
    if (id) delete alvo.erros[id];
    for (const campo of preenchidos) delete alvo.erros[campo];
    if (alvo === R) {
      R.d.email = sessao().email || R.d.email;
      // listas dependentes (por cidade, _2 e _3): trocar o estado limpa a cidade; trocar a cidade limpa os bairros
      const cascata = /^(estado_desejado|cidade_desejada)(_[23])?$/.exec(id || '');
      if (redesenhar && cascata) {
        const s = cascata[2] || '';
        if (cascata[1] === 'estado_desejado') R.d['cidade_desejada' + s] = '';
        R.d['bairros_desejados' + s] = [];
        R.d['todos_bairros' + s] = false;
        R.d['bairro_add' + s] = '';
      }
      salvar();
    }
    if (redesenhar) LS.render();
  };
  C.ligar(() => aberto().d, mudou);
  // Cidades de atuação: "Adicionar outra cidade" abre a próxima (até 3); "Remover cidade n" apaga essa e a seguinte.
  LS.acao('cr-mais-cidade', el => {
    aberto().d['mais_cidade_' + el.dataset.n] = 'Sim';
    salvar();
    LS.render();
  });
  LS.acao('cr-remover-cidade', el => {
    const d = aberto().d,
      n = Number(el.dataset.n);
    for (const k of [n, n + 1]) {
      const s = '_' + k;
      d['mais_cidade_' + k] = '';
      for (const campo of ['estado_desejado', 'cidade_desejada', 'bairro_add', 'bairros_desejados', 'todos_bairros'])
        d[campo + s] = campo === 'bairros_desejados' ? [] : campo === 'todos_bairros' ? false : '';
    }
    salvar();
    LS.render();
  });
  K.ligar(() => aberto().d, mudou);

  // ---------- peças de tela ----------
  const fasePerfil = r => !!r && (r.status === 'aprovado' || (r.status === 'falta' && r.faltaDe === 'perfil'));
  // Área de trabalho liberada após aprovação e definição da liderança.
  const liberado = r => !!r && (['aprovado', 'completo', 'ativo'].includes(r.status) || fasePerfil(r));
  const editavelBasico = r => !r || r.status === 'convidado' || (r.status === 'falta' && r.faltaDe !== 'perfil');
  const emAnalise = r => !!r && ['pendente', 'verificacao', 'verificado', 'escolher_lider', 'aguardando_lider'].includes(r.status);
  const analiseBasico = 'A ADM está verificando seu cadastro. Após a aprovação e a definição da liderança, você poderá completar seu perfil.';
  const analiseCompleto = 'A ADM está verificando seu CPF e seu CRECI. Após a aprovação e a definição da liderança, a equipe confere seus documentos.';
  const analise = r => (r?.completo ? analiseCompleto : analiseBasico);
  // Cadastro completo de uma vez: antes do envio (ou na correção de um cadastro completo) todas as etapas ficam abertas.
  const todasAbertas = r => !r || r.status === 'convidado' || !!r.completo;
  const primeiraIncompleta = () => {
    const k = D.etapas.findIndex((_, i) => !completa(i));
    return k < 0 ? N - 1 : k;
  };
  const analisePerfil = 'A ADM está conferindo seus documentos. Após a aprovação, serão liberadas as funcionalidades de corretor ativo.';
  const mensagens = r => API.mensagens().filter(m => m.para === 'Corretor' && m.reg === r.id);
  const cargo = r => (API.roles(r).includes('LIDER') ? 'Corretor de imóveis + Líder de vendas' : 'Corretor de imóveis');
  const topo = (titulo, rota) => {
    const r = meu();
    const naoLidas = r ? mensagens(r).filter(m => !m.lida).length : 0;
    const itens = [
      { act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Área de trabalho', on: rota === 'area' },
      ...(fasePerfil(r) ? [{
        act: 'ir',
        extra: 'data-v="perfil"',
        icone: 'documento',
        rotulo: 'Meu cadastro',
        aviso: 'Termine seu cadastro para continuar.',
        on: rota === 'perfil'
      }] : []),
      { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rota === 'meus-dados' },
      UI.itemNotificacoes(naoLidas, rota)
    ];
    return UI.topo({
      titulo,
      trilha: 'Rede Love Sale · Corretores',
      conta: liberado(r)
        ? UI.menuConta({ nome: API.nome(r), papel: 'Corretor · ' + r.id, avisos: naoLidas, itens })
        : r && r.status !== 'convidado'
          ? UI.menuAcompanhamento({ nome: API.nome(r), papel: 'Corretor · ' + r.id, naoLidas, rota, area: emAnalise(r) })
          : ''
    });
  };
  const pagina = (titulo, miolo, rota = '') => '<div class="principal cheia">' + topo(titulo, rota) + miolo + '</div>';
  const main = h => '<main class="conteudo"><div class="col-main conteudo-centro">' + h + '</div></main>';
  const usadoPorOutro = (c, v) => API.usado(c, v, meu()?.id);
  // CPF (Básico) e CRECI (Profissional) não podem repetir outro corretor.
  const completa = (i, d = R.d) => (i <= 1 ? !Object.keys(V.etapa(i, d, usadoPorOutro)).length : V.completa(i, d));
  const statusbox = r =>
    UI.statusbox(
      D.ST[r.status].txt + (fasePerfil(r) ? ' · ' + API.pct(r.d) + '%' : ''),
      D.ST[r.status].cor,
      ['falta', 'recusado', 'inativo'].includes(r.status) ? r.motivo : ''
    );
  // Cadastro 1: só o Básico; o Meu Perfil fica travado até a aprovação da ADM (bloqueio real).
  const progressoBasico = () =>
    UI.progresso({
      etapas: D.etapas.map((e, k) => ({ nome: e.nome, estado: k === 0 ? 'atual' : 'bloq', msg: 'Liberada depois da aprovação da ADM.' })),
      atual: 0,
      pct: completa(0) ? 11 : 0,
      legendaBloqueio: 'Liberada depois da aprovação'
    });
  // Etapa depois da primeira incompleta fica com cadeado e aviso (Roberto, 22/12/2026). Na correção pedida pela ADM todas abrem.
  const progressoNovo = i => {
    const limite = corrigindoBasico(meu()) ? N - 1 : primeiraIncompleta();
    return UI.progresso({
      etapas: D.etapas.map((e, k) => ({
        nome: e.nome,
        estado: k === i ? 'atual' : k > limite ? 'bloq' : completa(k) ? 'ok' : '',
        msg: 'Conclua as etapas anteriores.'
      })),
      atual: i,
      pct: Math.min(99, Math.round((D.etapas.filter((_, k) => completa(k)).length / N) * 100))
    });
  };
  // O percentual do perfil acompanha as etapas salvas depois da aprovação do Básico.
  const progressoPerfil = (r, i, legendaAtual) =>
    UI.progresso({
      etapas: D.etapas.map((e, k) => ({ nome: e.nome, estado: k === i ? 'atual' : k === 0 || completa(k, r.d) ? 'ok' : '' })),
      atual: i,
      pct: API.pct(r.d),
      legendaAtual
    });
  // Dados bancários e CPF do titular sempre mascarados fora do formulário (LGPD).
  const mascarado = d => ({
    ...d,
    conta: d.conta ? LS.mascarar('conta', d.conta) : '',
    cpf_cnpj_titular: d.cpf_cnpj_titular ? LS.mascarar(d.titular_tipo === 'CNPJ' ? 'cnpj' : 'cpf', d.cpf_cnpj_titular) : ''
  });
  const camposResumo = (i, d) => V.campos(i).filter(f => C.visivel(f, d) && f.resumo !== false && f.tipo !== 'info');
  const resumo = (d, editaveis = [], de = 0) =>
    D.etapas
      .map((e, i) =>
        i < de
          ? ''
          : UI.resumoBloco({ i, total: N, titulo: e.titulo, d: mascarado(d), campos: camposResumo(i, d), ok: completa(i, d), editar: editaveis.includes(i) })
      )
      .join('');
  // A própria linha do grid (o corretor vê só a dele).
  const minhaLinha = r =>
    '<div class="gpad"><div class="gpad-t">MEU CADASTRO DE CORRETOR · ' +
    esc(r.id) +
    '</div><div class="tabwrap"><table class="gadv"><thead><tr><th>Código</th><th>Nome</th><th>CRECI</th><th>Atuação</th><th>Liderança</th><th>Status</th>' +
    '<th class="acoes">Ações</th></tr></thead><tbody><tr>' +
    UI.cel('<span class="cod">' + esc(r.id) + '</span>', esc(r.criado)) +
    UI.cel('<span class="nm">' + esc(API.nome(r)) + '</span>', esc((r.d.especialidades || []).join(' · ') || 'Especialidades a informar')) +
    UI.cel(esc(API.creci(r.d)), r.d.creci_pj_numero ? esc(r.d.creci_pj_numero + '-J') : '') +
    UI.cel(esc(API.cidade(r.d)), esc(API.bairros(r.d))) +
    UI.cel(esc(API.nomeLider(r) || '—'), esc(r.vinculo ? D.VINCULOS[r.vinculo].split(' (')[0] : '')) +
    '<td>' +
    UI.selo(D.ST[r.status].txt, D.ST[r.status].cor) +
    (fasePerfil(r) ? '<small>Perfil ' + API.pct(r.d) + '%</small>' : '') +
    '</td><td class="acoes">' +
    UI.gb({ ico: '📂', txt: 'Abrir', act: 'ir-meus-dados', prim: true }) +
    UI.gb({ ico: '🕘', txt: 'Histórico', act: 'cr-meu-hist' }) +
    '</td></tr></tbody></table></div></div>';
  // Mural da rede (CR-11): novos corretores aprovados. Quem tiver alguma observação envia de forma sigilosa à ADM (CR-16).
  const mural = r => {
    const vistos = new Set();
    const l = API.mensagens()
      .filter(m => m.cod === 'CR-11' && m.para === 'Rede' && m.reg !== r.id && !vistos.has(m.reg) && vistos.add(m.reg))
      .slice(0, 6)
      .map(m => API.obter(m.reg))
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
                UI.cel('<span class="nm">' + esc(API.nome(c)) + '</span>', '') +
                UI.cel(esc(API.cidade(c.d)), esc(API.bairros(c.d))) +
                '<td class="acoes">' +
                UI.gb({ ico: '🔒', txt: 'Observação à ADM', act: 'cr-obs-sigilosa', id: c.id }) +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="4"><div class="tc-vazio"><b>Nenhum corretor novo no mural.</b></div></td></tr>') +
      '</tbody></table></div><small class="up-dica">A observação vai só para a ADM (CR-16). O corretor citado nunca vê.</small></div>'
    );
  };
  const docsComErro = r => D.DOCS.filter(k => r.docs?.[k]?.st === 'erro');
  // A correção foca o Básico ou as etapas do perfil que precisam de revisão.
  const corrigindoPerfil = r => !!r && ((r.status === 'falta' && r.faltaDe === 'perfil') || (r.status === 'completo' && docsComErro(r).length > 0));
  const corrigindoBasico = r => !!r && r.status === 'falta' && r.faltaDe !== 'perfil';
  const iDocs = D.etapas.findIndex(e => e.slug === 'documentos');
  // Cadastros do perfil salvos depois do pedido (no perfil cada etapa é salva direto no cadastro).
  const salvasNoPerfil = r => {
    const pedido = r.hist.findLastIndex(h => h[1].includes('correção pedida no perfil'));
    const depois = r.hist.slice(pedido + 1).map(h => h[1]);
    return PERFIL.filter(i => depois.some(txt => txt.includes(D.etapas[i].nome + ' salvo')));
  };
  const correcao = r => {
    const base = { codigo: r.id, status: D.ST[r.status].txt, motivo: r.motivo, original: r.d, total: N };
    if (corrigindoBasico(r)) {
      if (UI.prepararCorrecao(R, r, r.faltaEm)) salvar();
      R.d.email = sessao().email || R.d.email;
      const abertas = r.completo ? D.etapas.map((_, i) => i) : [0];
      return { ...base, d: R.d, salvas: R.salvas, etapas: abertas.map(i => ({ i, titulo: D.etapas[i].titulo, ok: completa(i) })) };
    }
    abrirReenvio(r);
    const erros = docsComErro(r);
    return {
      ...base,
      status: r.status === 'falta' ? base.status : 'REENVIO DE DOCUMENTO',
      motivo: r.status === 'falta' ? r.motivo : erros.map(k => API.nomeDoc(k) + ': ' + r.docs[k].motivo).join('\n'),
      d: RD.d,
      docs: erros.map(k => ({ campo: { ...V.campos(iDocs).find(f => f.id === k), l: API.nomeDoc(k) }, motivo: r.docs[k].motivo })),
      salvas: salvasNoPerfil(r),
      etapas: r.status === 'falta' ? PERFIL.map(i => ({ i, titulo: D.etapas[i].nome, ok: completa(i, r.d) })) : []
    };
  };
  const telaCorrecao = html => ['correcao', 'Corrigir cadastro', pagina('Corrigir cadastro', main(html), 'perfil')];
  const resumoCorrecao = (r, blocos) => ['resumo', 'Resumo do cadastro', pagina('Resumo do cadastro', main(UI.correcaoResumo({ codigo: r.id, blocos })), 'perfil')];
  const teste = (txt, botoes) =>
    window.LS_PROTOTIPO
      ? '<div class="espera-teste"><small>' +
        esc(txt) +
        ' · somente para testes deste protótipo</small>' +
        botoes.map(b => '<button type="button" class="btn ' + (b.cls || 'azul') + ' grande" data-act="' + b.act + '">' + esc(b.txt) + '</button>').join('') +
        '</div>'
      : '';

  function espera(r) {
    const S = D.ST[r.status],
      nome = LS.primeiroNome(API.nome(r));
    const base = { nome, codigo: r.id, status: S.txt, statusCor: S.cor };
    if (r.status === 'recusado')
      return UI.espera({
        ...base,
        etiqueta: 'CADASTRO NÃO APROVADO',
        titulo: 'Cadastro não aprovado',
        texto: 'o seu cadastro de corretor não foi aprovado pela equipe Love Sale.',
        avisoTitulo: 'Motivo',
        avisoTexto: r.motivo + ' Em caso de dúvida, fale com o suporte Love Sale.',
        alerta: true
      });
    if (r.status === 'inativo')
      return UI.espera({
        ...base,
        etiqueta: 'CADASTRO INATIVO',
        titulo: 'Cadastro inativo',
        texto: 'o seu cadastro de corretor está inativo na Rede Love Sale.',
        avisoTitulo: 'Fale com o suporte',
        avisoTexto: 'Para saber o motivo e os próximos passos, fale com o suporte Love Sale.',
        alerta: true
      });
    if (r.status === 'aguardando_lider')
      return UI.espera({
        ...base,
        etiqueta: 'CADASTRO APROVADO',
        titulo: 'Você foi aprovado!',
        texto: 'a ADM aprovou o seu cadastro e encaminhou você para um líder de equipe da sua região.',
        avisoTitulo: 'Aguardando o aceite do líder',
        avisoTexto: r.completo
          ? 'O líder tem até 48 horas para aceitar você na equipe. Depois do aceite, a ADM confere os seus documentos.'
          : 'O líder tem até 48 horas para aceitar você na equipe. Depois do aceite você completa o seu perfil.'
      });
    if (r.status === 'escolher_lider')
      return UI.espera({
        ...base,
        status: r.completo ? 'CADASTRO APROVADO' : 'CADASTRO BÁSICO APROVADO',
        etiqueta: 'CADASTRO APROVADO',
        titulo: 'Você foi aprovado!',
        texto: r.completo ? 'a ADM aprovou o seu cadastro e está definindo a sua liderança.' : 'a ADM aprovou o seu cadastro básico e está definindo a sua liderança.',
        avisoTitulo: 'Próximo passo',
        avisoTexto: r.completo
          ? 'Assim que a liderança for definida, a ADM confere os seus documentos.'
          : 'Assim que a liderança for definida você será avisado aqui para completar o seu perfil.'
      });
    if (r.status === 'completo')
      return UI.espera({ ...base, titulo: 'Perfil enviado', texto: 'recebemos seu perfil completo.', avisoTexto: analisePerfil });
    const verificando = r.status === 'verificacao' || r.status === 'verificado';
    return UI.espera({
      ...base,
      etiqueta: 'CADASTRO ENVIADO COM SUCESSO',
      texto: verificando
        ? 'o seu CPF (SPC/Serasa, por um correspondente bancário verificado) e o seu CRECI estão em verificação.'
        : (r.completo ? 'recebemos o seu cadastro completo.' : 'recebemos o seu cadastro básico.') +
          ' A equipe Love Sale vai verificar o seu CPF e o seu CRECI em até 24 horas.',
      avisoTitulo: 'Acompanhe sua aprovação',
      avisoTexto: r.completo
        ? 'Você será avisado aqui assim que a ADM concluir a análise. Depois da aprovação e da liderança, a ADM confere os seus documentos.'
        : 'Você será avisado aqui assim que a ADM concluir a análise. Depois da aprovação você completa o seu perfil.'
    });
  }

  const proximaEtapaPerfil = r => PERFIL.find(i => !completa(i, r.d));
  const SELO_CARD = { completo: ['COMPLETO', 'verde'], incompleto: ['INCOMPLETO', 'amarelo'], pendente: ['PENDENTE', 'cinza'] };
  function hub(r) {
    const prox = proximaEtapaPerfil(r);
    const cards = D.etapas.map((e, i) => {
      const estado = i === 0 ? 'completo' : V.estadoCard(i, r.d, r.salvos || []);
      const [txt, cor] = SELO_CARD[estado];
      const acao = i === 0 ? 'Consultar' : estado === 'completo' ? 'Editar' : 'Preencher';
      const descricao = i === 0 ? 'Confira o cadastro básico aprovado.' : e.sub;
      return (
        '<section class="rs-bloco"><div class="rs-top"><div><small>ETAPA ' + (i + 1) + ' DE ' + N + '</small><h3>' + esc(e.titulo) +
        '</h3></div>' + UI.selo(txt, cor) + '</div>' + (descricao ? '<p class="sec-sub">' + esc(descricao) + '</p>' : '') +
        '<button type="button" class="btn ' + (i === prox ? 'azul' : 'contorno') +
        ' rs-editar" data-act="cr-abrir-etapa" data-id="' + i + '" aria-label="' + esc(acao + ' ' + e.titulo) + '">' + acao + '</button></section>'
      );
    });
    const acao = prox === undefined
      ? '<button class="btn verm" data-act="ir" data-v="resumo">Revisar e finalizar</button>'
      : '<button class="btn azul" data-act="cr-continuar">Continuar de onde parei</button>';
    return main(
      progressoPerfil(r, prox ?? N - 1) + statusbox(r) +
        '<section class="card form"><div class="form-top"><div><h2>Meu cadastro</h2><p>Escolha uma etapa ou continue de onde parou.</p></div>' +
        acao + '</div><div class="cf-etapas">' + cards.join('') + '</div></section>' +
        (prox !== undefined ? teste('Simulação da passagem do tempo', [{ txt: 'Simular 1 dia (lembrete CR-13)', act: 'cr-sim-dia' }]) : '')
    );
  }

  function basicoAprovado(r) {
    const e = D.etapas[0];
    return main(
      progressoPerfil(r, 0, 'em consulta') + statusbox(r) +
        '<section class="card form"><div class="form-top"><div><h2>1 · ' + esc(e.titulo) +
        '</h2><p>Dados aprovados pela equipe. Para solicitar alterações, fale com o suporte.</p></div>' +
        '<button class="btn azul" data-act="cr-retomar-cadastro">Continuar cadastro</button></div>' +
        UI.resumoBloco({ i: 0, total: N, titulo: e.titulo, d: r.d, campos: camposResumo(0, r.d), ok: true, editar: false }) +
        '</section>'
    );
  }

  function area(r) {
    const avisoPerfil = corrigindoPerfil(r)
      ? '<div class="card form"><div class="aviso"><b>A equipe pediu uma correção no seu cadastro.</b></div>' +
        '<button class="btn azul grande" data-act="ir" data-v="correcao">CORRIGIR CADASTRO</button></div>'
      : fasePerfil(r)
      ? '<div class="card form"><div class="aviso"><b>Seu perfil está ' +
        API.pct(r.d) +
        '% completo.</b><br>Falta: ' +
        esc(API.blocosFaltam(r.d).join(', ')) +
        '.</div><button class="btn azul grande" data-act="ir" data-v="perfil">CONTINUAR CADASTRO</button></div>'
      : '';
    const avisoCompleto =
      r.status === 'completo'
        ? UI.cadastroEmAnalise({ codigo: r.id, texto: analisePerfil })
        : '';
    // Promoção a Líder pela ADM: o corretor completa só as etapas exclusivas de Líder com a mesma conta.
    const p = API.promocao(r);
    const promo =
      p && p.status === 'promocao'
        ? '<div class="card form"><div class="aviso"><b>Você foi promovido a Líder de Vendas (' +
          esc(p.id) +
          ').</b><br>Seus dados de corretor já foram aproveitados. Entre no cadastro de Líder com o mesmo e-mail e senha e ' +
          'complete só as etapas exclusivas de líder.</div><button class="btn azul grande" data-act="cr-ir-lideres">COMPLETAR CADASTRO DE LÍDER</button></div>'
        : '';
    // Corretor ATIVO convida Locatários, Investidores e colegas Corretores (?ref=CRT-0000 · só crédito de indicação, nunca liderança).
    const ativo = r.status === 'ativo';
    return UI.areaTrabalho({
      usuario: API.nome(r),
      cargo: cargo(r),
      aviso: avisoCompleto,
      cadastro: r.status === 'completo' ? 'acompanhar' : fasePerfil(r) ? 'perfil' : 'meus-dados',
      rotulo: r.status === 'completo' ? 'Acompanhar cadastro' : fasePerfil(r) ? 'Meu cadastro' : 'Meus dados',
      conteudo: statusbox(r) +
        avisoPerfil +
        promo +
        minhaLinha(r) +
        (ativo ? UI.linksConvite(r.id) + mural(r) : '') +
        window.VitrineCorrespondentes()
    });
  }

  function meusDados(r) {
    abrirReenvio(r);
    const erros = r.status === 'completo' ? docsComErro(r) : [];
    const reenvio = erros.length
      ? C.secao(
          {
            titulo: 'REENVIO DE DOCUMENTO',
            sub: 'A ADM pediu o reenvio. Anexe o arquivo correto e envie.',
            campos: erros.map(k => ({ ...V.campos(iDocs).find(f => f.id === k), l: API.nomeDoc(k) + ' · motivo: ' + r.docs[k].motivo, se: null, span: 3, req: true }))
          },
          RD.d,
          RD.erros
        ) + '<div class="rs-fim"><button class="btn verde grande" data-act="cr-reenviar-doc">ENVIAR DOCUMENTO</button></div>'
      : '';
    return main(
      statusbox(r) +
        '<div class="card form"><h2>Meus dados</h2><p>Somente consulta. Para alterações, fale com o suporte. Dados bancários aparecem mascarados.</p>' +
        reenvio +
        resumo(r.d) +
        '</div>' +
        UI.voltarArea()
    );
  }

  // Primeira entrada depois da aprovação: CR-09 › coração do fundador › escolha (uma vez só).
  function boasVindasAprovado(r) {
    if (st.ler('viu-aprovacao-' + r.id, false)) return;
    st.gravar('viu-aprovacao-' + r.id, true);
    const m = API.mensagens().find(x => x.reg === r.id && x.cod === 'CR-09' && x.para === 'Corretor');
    const escolha = () => UI.escolha({ opcoes: D.ESCOLHA, codigo: 'Esp. · Escolha pós-aprovação', fn: i => LS.ir(i === 0 ? 'perfil' : 'area') });
    const coracao = () => UI.coracao({ ...D.CORACAO, depois: r.completo ? () => LS.ir('area') : escolha });
    if (m) setTimeout(() => UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.cod, depois: coracao }), 60);
  }

  function tela(rota) {
    reenviandoDocs = false;
    if (!sessao().email) {
      // Entrada aberta pelo site ou por convite (?ref=LID/CRT/ADM): só o código de quem convidou aparece (ROLES §3).
      const ent = LS.convite.entrada('corretores', 'CORRETOR DE IMÓVEIS');
      if (rota === 'criar-conta')
        return [
          'criar-conta',
          'Criar conta',
          pagina('Criar conta', UI.criarConta({ tag: ent.tag, aviso: ent.aviso, texto: 'Crie sua conta para fazer o cadastro de corretor.', erros: erroConta }))
        ];
      if (rota === 'entrar') return ['entrar', 'Entrar', pagina('Entrar', UI.entrar({ erro: erroLogin }))];
      return [
        'convite',
        'Convite',
        pagina(
          'Corretores',
          UI.boasVindas({
            tag: ent.tag,
            titulo: ent.titulo,
            texto:
              (ent.ref ? 'Você foi convidado para fazer parte da Rede Love Sale como corretor. ' : 'Faça parte da Rede Love Sale como corretor. ') +
              'Preencha o cadastro completo de uma vez: a equipe verifica o seu CPF e o seu CRECI, define a sua liderança e confere os seus documentos.' +
              ent.selo,
            passos: [
              ['Crie sua conta', 'e preencha o cadastro completo'],
              ['Aguarde a aprovação', 'a ADM verifica CPF e CRECI e define o seu líder'],
              ['Documentos conferidos', 'e você fica ATIVO na rede']
            ],
            entrar: 'Se você já tem cadastro,'
          })
        )
      ];
    }
    const r = meu();
    if (r && r.status !== 'convidado' && rota === 'mensagens') {
      const itens = mensagens(r);
      if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'Corretor' && m.reg === r.id);
      return [
        'mensagens',
        'Mensagens',
        pagina(
          'Minhas mensagens',
          '<main class="conteudo">' +
            UI.mensagens({ categorias: ['CADASTRO', 'EQUIPE', 'AVISOS'], ativa: categoria, itens }) +
            '</main>',
          rota
        )
      ];
    }
    if (r && rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina('Meu cadastro', main(statusbox(r) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(r.d) })), 'area')];
    if (r && liberado(r)) {
      boasVindasAprovado(r);
      if (r.status === 'completo' && rota === 'acompanhar') {
        return ['acompanhar', 'Acompanhar cadastro', pagina('Acompanhar cadastro', espera(r), rota)];
      }
      if (rota === 'meus-dados') return ['meus-dados', 'Meus dados', pagina('Meus dados', meusDados(r), rota)];
      if (rota === 'cadastro/basico' && fasePerfil(r) && !corrigindoPerfil(r)) {
        return ['cadastro-basico', 'Cadastro básico', pagina('Meu cadastro', basicoAprovado(r), 'perfil')];
      }
      if (corrigindoPerfil(r) && rota !== 'area') {
        if (rota === 'resumo') return resumoCorrecao(r, resumo(r.d));
        const etapaAberta = fasePerfil(r) && D.etapas.some((e, i) => i > 0 && rota === 'cadastro/' + e.slug);
        if (!etapaAberta) {
          reenviandoDocs = true;
          return telaCorrecao(UI.correcaoFocada(correcao(r)));
        }
      }
      if (rota === 'area' || !fasePerfil(r)) return ['area', 'Área de trabalho', pagina('Minha área de trabalho', area(r), 'area')];
      // Meu Perfil (APROVADO – PERFIL INCOMPLETO ou correção pedida no perfil)
      if (rota === 'resumo' && API.pct(r.d) >= 100)
        return [
          'resumo',
          'Resumo do perfil',
          pagina(
            'Resumo do perfil',
            main(
              progressoPerfil(r, N - 1) +
                statusbox(r) +
                '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
                '<p>Confira as etapas antes de finalizar. Depois os dados ficam somente para consulta.</p></div></div>' +
                UI.concluirTopo({ act: 'cr-finalizar' }) +
                resumo(r.d, PERFIL, 1) +
                '<div class="rs-fim"><button class="btn verm grande rs-enviar" data-act="cr-finalizar">ENVIAR CADASTRO</button></div>' +
                UI.guiaResumo({ titulo: 'Falta só finalizar o seu perfil!', botao: 'ENVIAR CADASTRO' }) +
                '</div>'
            ),
            'perfil'
          )
        ];
      const idx = D.etapas.findIndex((e, i) => i > 0 && rota === 'cadastro/' + e.slug);
      if (idx > 0) {
        // rascunho de outro momento (ex.: o básico): recomeça pelos dados salvos no cadastro
        if (R.reg !== r.id) R = { d: JSON.parse(JSON.stringify(r.d)), etapa: idx, erros: {}, volta: false, reg: r.id };
        if (R.etapa !== idx) R.erros = {};
        R.etapa = idx;
        const e = D.etapas[idx];
        return [
          'cadastro-' + e.slug,
          e.titulo,
          pagina(
            'Meu cadastro',
            main(
              progressoPerfil(r, idx) +
                statusbox(r) +
                UI.formEtapa({
                  n: idx + 1,
                  total: N,
                  titulo: e.titulo,
                  sub: e.sub,
                  nErros: Object.keys(R.erros).length,
                  voltar: true,
                  avancar: 'Salvar e continuar →',
                  actAvancar: 'cr-salvar-etapa',
                  corpo: C.secoesVisiveis(e.secoes, R.d)
                    .map(s => C.secao(s, R.d, R.erros))
                    .join('')
                })
            ),
            'perfil'
          )
        ];
      }
      return ['hub', 'Meu cadastro', pagina('Meu cadastro', hub(r), 'perfil')];
    }
    if (emAnalise(r) && (!rota || rota === 'area')) {
      const aviso = UI.cadastroEmAnalise({
        codigo: r.id,
        titulo: ['escolher_lider', 'aguardando_lider'].includes(r.status) ? 'Definição da liderança' : 'Cadastro em verificação',
        texto: ['escolher_lider', 'aguardando_lider'].includes(r.status)
          ? r.completo
            ? 'Seu cadastro foi aprovado. Assim que a liderança for definida, a ADM confere seus documentos.'
            : 'Seu cadastro básico foi aprovado. Você poderá completar seu perfil assim que a liderança for definida.'
          : analise(r)
      });
      const conteudo = UI.areaTrabalho({ usuario: API.nome(r), cargo: cargo(r), aviso, conteudo: statusbox(r) });
      return ['area', 'Área de trabalho', pagina('Área de trabalho', conteudo, 'area')];
    }
    if (r && !editavelBasico(r)) return ['acompanhar', 'Acompanhar cadastro', pagina('Acompanhar cadastro', espera(r), 'acompanhar')];
    if (corrigindoBasico(r)) {
      const cfg = correcao(r);
      if (rota === 'resumo')
        return resumoCorrecao(r, UI.resumoBloco({ i: 0, total: N, titulo: D.etapas[0].titulo, d: R.d, campos: camposResumo(0, R.d), ok: completa(0), editar: false }));
      const etapaCorrecao = D.etapas.some((e, k) => rota === 'cadastro/' + e.slug && (k === 0 || r.completo));
      if (!etapaCorrecao) return telaCorrecao(UI.correcaoFocada(cfg));
    }
    // Cadastro completo de uma vez (padrão de 17/12/2026): as 9 etapas antes do envio, ou a correção pedida antes da aprovação.
    // Registros antigos, enviados só com o Básico, corrigem apenas a etapa 1.
    R.d.email = sessao().email || R.d.email;
    const enviado = r && r.status !== 'convidado';
    const novo9 = todasAbertas(r);
    if (rota === 'resumo-cadastro' && !corrigindoBasico(r) && D.etapas.every((_, k) => completa(k))) {
      const botao = 'ENVIAR CADASTRO';
      return [
        'resumo-cadastro',
        'Resumo do cadastro',
        pagina(
          'Resumo do cadastro',
          main(
            progressoNovo(N - 1) +
              '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
              '<p>Confira todas as etapas antes de enviar. A ADM verifica o seu CPF e o seu CRECI, define a sua liderança e confere os seus documentos.</p></div></div>' +
              UI.concluirTopo({ act: 'cr-enviar-cadastro', botao }) +
              resumo(R.d, D.etapas.map((_, k) => k)) +
              '<div class="rs-fim"><button class="btn verm grande rs-enviar" data-act="cr-enviar-cadastro">' +
              botao +
              '</button></div>' +
              UI.guiaResumo({ titulo: 'Falta só enviar o seu cadastro!', botao }) +
              '</div>'
          )
        )
      ];
    }
    const idxRota = D.etapas.findIndex(e => rota === 'cadastro/' + e.slug);
    let i = idxRota < 0 ? R.etapa || 0 : idxRota;
    if (!novo9) i = 0;
    else if (!corrigindoBasico(r)) i = Math.min(i, primeiraIncompleta());
    if (R.etapa !== i) R.erros = {};
    R.etapa = i;
    salvar();
    const e = D.etapas[i];
    const ultimo = i === N - 1;
    return [
      'cadastro-' + e.slug,
      e.titulo,
      pagina(
        'Cadastro do corretor',
        main(
          (novo9 ? progressoNovo(i) : progressoBasico()) +
            (enviado ? statusbox(r) : '') +
            UI.formEtapa({
              n: i + 1,
              total: N,
              titulo: e.titulo,
              sub: e.sub,
              nErros: Object.keys(R.erros).length,
              voltar: corrigindoBasico(r) || i > 0,
              avancar: corrigindoBasico(r)
                ? 'Salvar e voltar à correção'
                : R.volta
                  ? 'Salvar e voltar ao resumo'
                  : ultimo
                    ? 'Salvar e ver resumo'
                    : 'Salvar e continuar →',
              corpo: C.secoesVisiveis(e.secoes, R.d)
                .map(sec => C.secao(sec, R.d, R.erros))
                .join('')
            })
        )
      )
    ];
  }

  // ---------- ações ----------
  const tratar = ret => {
    if (!ret.ok) {
      LS.toast(ret.erro);
      return false;
    }
    return true;
  };
  const rolarErro = () => document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
  // Conserva o rascunho ao alternar entre etapas. Os dados bancários vêm com o favorecido do cadastro.
  const irEtapa = i => {
    const r = meu();
    if (!fasePerfil(r)) return;
    if (i === 0) return LS.ir('cadastro/basico');
    if (R.reg !== r.id) R = { d: JSON.parse(JSON.stringify(r.d)), etapa: i, erros: {}, volta: false, reg: r.id };
    if (R.etapa !== i) R.erros = {};
    R.etapa = i;
    if (D.etapas[i].slug === 'bancarios') {
      R.d.favorecido = R.d.favorecido || r.d.nome_completo;
      R.d.titular_tipo = R.d.titular_tipo || 'CPF';
      R.d.cpf_cnpj_titular = R.d.cpf_cnpj_titular || r.d.cpf;
    }
    salvar();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  // Cadastro completo de uma vez: abre a etapa no rascunho; Bancários vem com o favorecido e o CPF do próprio corretor.
  const irNovo = i => {
    if (R.etapa !== i) R.erros = {};
    R.etapa = i;
    if (D.etapas[i].slug === 'bancarios') {
      R.d.favorecido = R.d.favorecido || R.d.nome_completo;
      R.d.titular_tipo = R.d.titular_tipo || 'CPF';
      R.d.cpf_cnpj_titular = R.d.cpf_cnpj_titular || R.d.cpf;
    }
    salvar();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  const abrirNovo = i => {
    const e = D.etapas[i];
    if (!e) return;
    const m = e.aviso && !completa(i) ? D.MENSAGENS.find(x => x.id === e.aviso) : null;
    if (m) return UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.id, botao: 'Continuar', depois: () => irNovo(i) });
    irNovo(i);
  };
  // Aviso preparatório (CR-19 a CR-25) antes de abrir uma etapa pendente.
  const abrirEtapa = i => {
    const r = meu(),
      e = D.etapas[i];
    if (!fasePerfil(r) || !e) return;
    const m = e.aviso && !completa(i, r.d) ? D.MENSAGENS.find(x => x.id === e.aviso) : null;
    if (m) return UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.id, botao: 'Continuar', depois: () => irEtapa(i) });
    irEtapa(i);
  };
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('ir-meus-dados', () => LS.ir('meus-dados'));
  LS.acao('cr-ir-lideres', () => {
    const r = meu(), p = r && API.promocao(r);
    if (r && p && window.ApiLideres) {
      window.ApiLideres.entrarComoLider(r.d.email, p.id);
    }
    location.href = '../lideres/index.html';
  });
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim().toLowerCase(),
      s1 = document.getElementById('c_senha').value,
      s2 = document.getElementById('c_senha2').value;
    erroConta = {};
    if (!LS.valido.email(email) || await API.verificarEmailCadastro(email)) erroConta.c_email = 'Informe um e-mail válido ainda não cadastrado.';
    if (s1.length < 8) erroConta.c_senha = 'Use pelo menos 8 caracteres.';
    if (s1 !== s2) erroConta.c_senha2 = 'As senhas precisam ser iguais.';
    if (Object.keys(erroConta).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    await API.criarConta(email, s1);
    st.gravar('sessao', { email });
    R = novo();
    LS.convite.aplicar(R.d, 'corretores', 'origem');
    // CONVIDADO + CR-01 (com o código do convite, se veio por ?ref=)
    const c = A.criarConvidado(email, { origem: R.d.origem, indicador_codigo: R.d.indicador_codigo, origem_ref: R.d.origem_ref });
    st.gravar('sessao', { email, reg: c.id });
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
    const depois = reg?.status === 'ativo' && UI.depoisDeEntrar();
    if (depois) return location.assign(depois);
    if (corrigindoBasico(reg) || corrigindoPerfil(reg)) return LS.ir('correcao');
    LS.ir(editavelBasico(reg) ? 'cadastro/basico' : fasePerfil(reg) ? 'perfil' : liberado(reg) || emAnalise(reg) ? 'area' : 'acompanhar');
  });
  LS.acao('sair', () => {
    limparReenvio();
    salvar();
    st.gravar('sessao', {});
    R = novo();
    LS.ir('convite');
  });
  LS.acao('etapa', el => {
    const i = +el.dataset.i,
      r = meu();
    if (fasePerfil(r)) return abrirEtapa(i);
    if (editavelBasico(r) && todasAbertas(r)) return corrigindoBasico(r) || i <= primeiraIncompleta() ? irNovo(i) : null;
    if (liberado(r)) return LS.ir('meus-dados');
    LS.ir('cadastro/basico');
  });
  LS.acao('rs-editar', el => {
    const i = +el.dataset.i;
    if (fasePerfil(meu())) return irEtapa(i);
    R.volta = true;
    salvar();
    if (todasAbertas(meu())) return irNovo(i);
    LS.ir('cadastro/basico');
  });
  LS.acao('cr-abrir-etapa', el => abrirEtapa(+el.dataset.id));
  LS.acao('cr-continuar', () => {
    const r = meu(),
      i = proximaEtapaPerfil(r);
    if (i !== undefined) abrirEtapa(i);
  });
  LS.acao('cr-retomar-cadastro', () => {
    const r = meu();
    if (!fasePerfil(r)) return;
    if (R.reg === r.id && R.etapa > 0) return irEtapa(R.etapa);
    if (corrigindoPerfil(r)) return LS.ir('correcao');
    const i = proximaEtapaPerfil(r);
    if (i === undefined) return LS.ir('resumo');
    abrirEtapa(i);
  });
  LS.acao('voltar-etapa', () => {
    const r = meu();
    if (corrigindoBasico(r) || corrigindoPerfil(r)) return LS.ir('correcao');
    if (editavelBasico(r) && R.etapa > 0) return irNovo(R.etapa - 1);
    if (fasePerfil(r) && R.etapa > 0) return abrirEtapa(R.etapa - 1);
    LS.ir('perfil');
  });
  const termo = (t, quem) =>
    LS.modal({
      titulo: t.titulo,
      largo: true,
      corpo:
        '<p class="mp">Eu, <b>' +
        esc(quem || '[nome do corretor]') +
        '</b>, declaro que li e concordo com este termo:</p><ul>' +
        t.itens.map(x => '<li>' + esc(x) + '</li>').join('') +
        '</ul><p class="aviso">Versão ' +
        esc(t.versao) +
        '. O aceite fica registrado com data e hora no envio.</p>'
    });
  LS.acao('cr-termo', () => {
    if (!LS.termos.abrir('corretores', 'dados')) termo(D.TERMO, R.d.nome_completo);
  });
  LS.acao('cr-termo-rede', () => {
    if (!LS.termos.abrir('corretores', 'rede')) termo(D.TERMO_REDE, R.d.nome_completo || API.nome(meu()));
  });
  // Cadastro completo: valida a etapa aberta e segue para a próxima, para o resumo ou de volta à correção.
  LS.acao('avancar', async () => {
    const i = R.etapa || 0;
    R.erros = i <= 1 ? V.etapa(i, R.d, usadoPorOutro) : V.etapa(i, R.d);
    // Documentos (pedido do Roberto, 17/12/2026): o cadastro completo só é enviado com os documentos obrigatórios.
    // Sem anexo, a etapa não avança: cada documento que falta fica com a borda vermelha. Antes a tela abria o aviso
    // da etapa seguinte (CR-21) e voltava para os Documentos, sem explicar o motivo.
    if (D.etapas[i].slug === 'documentos') V.docsFaltando(R.d).forEach(k => (R.erros[k] = 'Anexe o arquivo.'));
    if (i === 0)
      Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
        ? await API.verificarContato(R.d, meu()?.id)
        : API.errosContato(R.d, meu()?.id));
    salvar();
    if (Object.keys(R.erros).length) {
      LS.render();
      return rolarErro();
    }
    if (corrigindoBasico(meu())) {
      UI.marcarCorrecao(R, i);
      salvar();
      return LS.ir('correcao');
    }
    if (R.volta || i === N - 1) {
      R.volta = false;
      salvar();
      return LS.ir('resumo-cadastro');
    }
    // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
    if (i === 0 && (!meu() || meu().status === 'convidado')) return LS.cadastroBasico.boasVindas({ R, salvar, papel: 'corretor', coracao: D.CORACAO, depois: () => abrirNovo(1) });
    abrirNovo(i + 1);
  });
  // ENVIAR CADASTRO: as 9 etapas, os documentos e os termos de uma vez (CR-02).
  LS.acao('cr-enviar-cadastro', () => {
    const r = meu();
    const falta = D.etapas.findIndex((_, i) => !completa(i));
    if (falta >= 0) return irNovo(falta);
    const ret = A.enviarCadastro(R.d, r ? r.id : '');
    if (!tratar(ret)) return;
    st.gravar('sessao', { email: sessao().email, reg: ret.id || r.id });
    R = novo();
    salvar();
    const registro = meu();
    UI.abrirAreaCadastro({ nome: API.nome(registro), codigo: registro.id, avisoTexto: analiseCompleto });
  });
  const enviarBasico = () => {
    if (!completa(0)) return LS.ir('cadastro/basico');
    if (!completa(1)) return LS.ir('cadastro/profissional');
    const r = meu(),
      reenvio = r && r.status === 'falta';
    const executar = () => {
      const ret = A.enviarBasico(R.d, r ? r.id : '');
      if (!tratar(ret)) return false;
      st.gravar('sessao', { email: sessao().email, reg: ret.id || r.id });
      R = novo();
      salvar();
      const registro = meu();
      UI.abrirAreaCadastro({ nome: API.nome(registro), codigo: registro.id, basico: !registro.completo, avisoTexto: analise(registro) });
      return true;
    };
    if (!reenvio) {
      executar();
      return;
    }
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'O cadastro vai para a ADM Love Sale, que verifica o seu CPF (SPC/Serasa) e o seu CRECI e define a sua liderança.',
      sim: 'Reenviar cadastro',
      cls: 'azul',
      fn: executar
    });
  };
  LS.acao('cr-enviar-basico', enviarBasico);
  // Tela de Correção Focada: abre a etapa pedida e reenvia pela ação própria de cada fase.
  LS.acao('cf-etapa', el => {
    const r = meu();
    if (corrigindoBasico(r)) return r.completo ? irNovo(+el.dataset.i) : LS.ir('cadastro/basico');
    abrirEtapa(+el.dataset.i);
  });
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (!corrigindoBasico(r) && !corrigindoPerfil(r)) return;
    const cfg = correcao(r);
    if (UI.correcaoPendencias(cfg).length) return;
    if (corrigindoBasico(r)) return enviarBasico();
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'O cadastro corrigido volta para a conferência da ADM Love Sale.',
      sim: 'Reenviar cadastro',
      cls: 'azul',
      fn: () => {
        const ids = cfg.docs.map(doc => doc.campo.id);
        if (r.status === 'completo') {
          for (const k of ids) if (!tratar(A.reenviarDoc(r.id, k, RD.d[k], RD.d.anexos?.[k]))) return false;
        } else {
          const d = { ...r.d, anexos: { ...r.d.anexos } };
          for (const k of ids) {
            d[k] = RD.d[k];
            d.anexos[k] = RD.d.anexos?.[k];
          }
          if (ids.length && !tratar(A.salvarEtapa(r.id, iDocs, d))) return false;
          if (!tratar(A.concluirPerfil(r.id))) return false;
        }
        limparReenvio();
        LS.ir('area', () => LS.toast('Cadastro reenviado. A ADM vai conferir de novo.'));
      }
    });
  });
  // Meu Perfil: salva a etapa e segue para o próximo cadastro em aberto (com o aviso dele) ou volta ao Hub.
  LS.acao('cr-salvar-etapa', () => {
    const r = meu(),
      i = R.etapa;
    if (!r || !(i > 0)) return;
    R.erros = V.etapa(i, R.d);
    salvar();
    if (Object.keys(R.erros).length) {
      LS.render();
      return rolarErro();
    }
    if (!tratar(A.salvarEtapa(r.id, i, R.d))) return;
    const atual = meu(),
      e = D.etapas[i],
      prox = PERFIL.find(k => k > i && !completa(k, atual.d)) ?? PERFIL.find(k => !completa(k, atual.d));
    const faltamDocs = e.slug === 'documentos' ? V.docsFaltando(atual.d).length : 0;
    LS.toast(
      e.nome + ' salvo. Perfil ' + API.pct(atual.d) + '% completo.' + (faltamDocs ? ' Faltam ' + faltamDocs + ' documento(s) para chegar a 100%.' : '')
    );
    const seguir = () => corrigindoPerfil(atual) ? LS.ir('correcao') : (prox !== undefined && prox !== i ? abrirEtapa(prox) : LS.ir(API.pct(atual.d) >= 100 ? 'resumo' : 'perfil'));
    // CR-17: confirmação de proteção dos dados bancários
    const m = e.slug === 'bancarios' ? API.mensagens().find(x => x.reg === r.id && x.cod === 'CR-17') : null;
    if (m) return UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.cod, depois: seguir });
    seguir();
  });
  LS.acao('cr-finalizar', () => {
    const r = meu();
    if (!r) return;
    if (!tratar(A.concluirPerfil(r.id))) return;
    UI.abrirAreaCadastro({ nome: API.nome(r), codigo: r.id, avisoTexto: analisePerfil });
  });
  LS.acao('cr-reenviar-doc', () => {
    const r = meu();
    if (!r) return;
    // Cada documento é reenviado sozinho: manda os anexados agora e mantém os outros pendentes.
    const prontos = docsComErro(r).filter(k => RD.d[k]);
    if (!prontos.length) {
      RD.erros = Object.fromEntries(docsComErro(r).map(k => [k, 'Anexe o arquivo.']));
      return LS.render();
    }
    for (const k of prontos) if (!tratar(A.reenviarDoc(r.id, k, RD.d[k], RD.d.anexos?.[k]))) return;
    limparReenvio();
    LS.render();
    LS.toast(prontos.length === 1 ? 'Documento reenviado. A ADM vai conferir de novo.' : 'Documentos reenviados. A ADM vai conferir de novo.');
  });
  LS.acao('cr-meu-hist', () => {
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
  // Mural · observação sigilosa à ADM (CR-16).
  LS.acao('cr-obs-sigilosa', el => {
    const r = meu(),
      alvo = API.obter(el.dataset.id);
    if (!r || !alvo) return;
    LS.modal({
      titulo: 'Observação sigilosa · ' + alvo.id,
      corpo:
        '<p class="mp">Sobre <b>' +
        esc(API.nome(alvo)) +
        '</b>. Só a ADM lê esta observação (CR-16); o corretor citado nunca vê.</p>' +
        '<label class="campo"><div class="rot">Observação <span class="ast">*</span></div>' +
        '<textarea class="inp vazio" id="cr-obs-texto" rows="4" maxlength="500"></textarea></label><div class="erro" id="cr-obs-erro" hidden></div>',
      botoes: [
        {
          txt: 'Enviar à ADM',
          cls: 'azul',
          fn: () => {
            const ret = A.observacaoSigilosa(alvo.id, document.getElementById('cr-obs-texto').value, r.id + ' · ' + API.nome(r));
            if (!ret.ok) {
              const e = document.getElementById('cr-obs-erro');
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
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('msg-cat', el => {
    categoria = el.dataset.v;
    LS.render();
  });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Corretores', secoes: D.TUTORIAL }));

  // ---------- simulações do protótipo (decisões da ADM/líder e passagem do tempo) ----------
  const simular = (fn, rota) => {
    const r = meu();
    if (window.LS_PROTOTIPO && r && tratar(fn(r))) rota ? LS.ir(rota) : LS.render();
  };
  LS.acao('cr-sim-dia', () => {
    simular(r => A.simularTempo(r.id, 24));
    LS.toast('Lembrete diário registrado (CR-13). No 5º dia a ADM e o líder também são avisados.');
  });

  // ---------- Preencher essa parte (dados fictícios; não avança e não aprova) ----------
  function preencher() {
    if (!window.LS_PROTOTIPO) return;
    if (LS.rota() === 'criar-conta') {
      for (const [id, v] of [
        ['c_email', 'corretor-teste-' + Date.now() + '@example.invalid'],
        ['c_senha', 'TesteCorretor2026!'],
        ['c_senha2', 'TesteCorretor2026!']
      ]) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = v;
      }
      return;
    }
    if (LS.app.tela().id === 'correcao') {
      UI.correcaoPreencher(correcao(meu()));
      return LS.render();
    }
    const ex = API.exemplo(5 + API.lista().length);
    ex.whatsapp = API.whatsappTeste();
    let n = 0;
    do ex.cpf = LS.cpfTeste(642180000 + n++);
    while (API.usado('cpf', LS.dig(ex.cpf), meu()?.id));
    n = 0;
    do ex.creci_pf_numero = LS.mascara('creci', String(197420 + n++ * 13));
    while (API.usado('creci', LS.dig(ex.creci_pf_numero) + '/SP', meu()?.id));
    ex.cpf_cnpj_titular = R.d.cpf || ex.cpf;
    ex.favorecido = R.d.nome_completo || ex.nome_completo;
    for (const f of V.campos(R.etapa)) {
      if (!C.precisaPreencher(f, R.d) || C.travado(f, R.d) || !C.visivel(f, R.d) || f.tipo === 'info') continue;
      if (f.req === false && !f.docObrig) continue;
      if (f.id === 'nome_completo' || f.id === 'favorecido') {
        R.d[f.id] = C.completarNome(R.d[f.id], ex[f.id]);
      } else if (ex[f.id] !== undefined && ex[f.id] !== '') {
        R.d[f.id] = JSON.parse(JSON.stringify(ex[f.id]));
        if (D.DOCS.includes(f.id)) (R.d.anexos ||= {})[f.id] = 'exemplo';
      } else {
        R.d[f.id] = C.valorPadrao(f, R.d);
      }
    }
    // bairros da cidade escolhida (até 3), se a pessoa não marcou todos
    if (R.etapa === 1 && R.d.cidade_desejada && !R.d.todos_bairros && !(R.d.bairros_desejados || []).length)
      R.d.bairros_desejados = D.bairrosDaCidade(R.d.cidade_desejada).slice(0, 3);
    R.erros = {};
    salvar();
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
    podePreencher: () => {
      const r = meu(),
        rota = LS.rota();
      if (rota === 'criar-conta') return true;
      if (!sessao().email) return false;
      if (LS.app.tela().id === 'correcao') return true;
      if (editavelBasico(r)) return /^cadastro\/[a-z]+$/.test(rota);
      return fasePerfil(r) && /^cadastro\/[a-z]+$/.test(rota) && rota !== 'cadastro/basico';
    },
    preencher,
    reiniciar() {
      limparReenvio();
      salvar();
      st.gravar('sessao', {});
      R = novo();
      LS.ir('convite');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
