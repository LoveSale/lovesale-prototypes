/* Locatários · visão do usuário. O fluxo e as decisões pertencem à API; a tela usa o Design Kit. */
(() => {
  'use strict';
  const D = window.LocatariosDados, V = window.ValidacaoLocatarios, API = window.ApiLocatarios, A = API.acoes, S = D.ST;
  const UI = LS.ui, C = LS.campos, esc = LS.esc, st = API.st;
  const MOD = LS.modulos.obter('locatarios'), N = D.etapas.length;
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {}), meu = () => API.obter(sessao().reg), rascunhos = () => st.ler('rascunhos', {});
  const novo = () => ({ d: { email: sessao().email || '' }, etapa: 0, erros: {}, volta: false, ultimoAvanco: Date.now() });
  let R = rascunhos()[sessao().email] || novo(), erroConta = {}, erroLogin = '', categoria = 'TODAS';
  let cidadeBuscaAnterior = R.d.cidade_busca;
  const salvar = () => {
    if (!sessao().email)
      return;
    const rs = rascunhos();
    rs[sessao().email] = R;
    st.gravar('rascunhos', rs);
  };
  const sinc = () => {
    D.normalizar(R.d);
    R.d.email = sessao().email || R.d.email;
    R.d.i_cidade = R.d.cidade_busca;
    cidadeBuscaAnterior = R.d.cidade_busca;
  };
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)));
  C.ligar(() => R.d, (id, redesenhar, preenchidos = []) => {
    if (id === 'cidade_busca' && R.d.cidade_busca !== cidadeBuscaAnterior) {
      for (const n of [1, 2, 3]) {
        delete R.d['bairro_' + n];
        delete R.d['bairro_' + n + '_outro'];
      }
    }
    delete R.erros[id];
    for (const campo of preenchidos) delete R.erros[campo];
    sinc();
    salvar();
    if (redesenhar)
      LS.render();
  });
  window.LocatariosCampos.ligar(() => R.d, salvar);
  const mensagens = r => API.mensagens().filter(m => m.para === 'Locatário' && m.reg === r.id);
  const status = r => UI.statusbox(r.status, D.cor(r.status), r.status === S.FALTA ? r.motivo : '');
  const liberado = r => !!r && [S.APROV, S.COMPLETO, S.LOC, S.VENC].includes(r.status);
  const emAnalise = r => !!r && [S.NOVO, S.VERIF, S.OK, S.AGU].includes(r.status);
  const analiseBasico = 'A ADM está verificando seu cadastro. Após a aprovação, a equipe indica seu corretor e confere sua garantia.';
  const analisePerfil = 'A ADM está conferindo seu perfil e sua garantia. Após a aprovação, você poderá escolher um imóvel para locação.';
  // Padrão de 17/12/2026: o cadastro é preenchido inteiro (seis etapas) antes do envio.
  // Só registros antigos, enviados com o básico, ainda esperam a aprovação para abrir as etapas 4 a 6.
  const soBasico = r => !!r && !r.completo && !liberado(r) && r.fase !== 'perfil';
  const fase = r => soBasico(r) ? 'basico' : 'perfil';
  const editavel = r => !r || r.status === S.APROV || r.status === S.FALTA;
  const emCorrecao = r => r?.status === S.FALTA;
  const completa = i => V.completa(i, R.d, cpf => API.usado(cpf, meu()?.id));
  const primeiro = () => {
    const i = D.etapas.findIndex((_, j) => !completa(j));
    return i < 0 ? N - 1 : i;
  };
  const progresso = (i, r) => UI.progresso({ etapas: D.etapas.map((e, k) => ({ nome: e.nome,
      estado: k === i ? 'atual' : k >= 3 && fase(r) === 'basico' ? 'bloq' : completa(k) ? 'ok' : '',
      msg: k >= 3 && fase(r) === 'basico' ? 'Aguarde a aprovação do cadastro básico pela ADM.' : 'Complete as etapas anteriores.' })),
    atual: i, pct: Math.min(99, Math.round(D.etapas.filter((_, j) => completa(j)).length / N * 100)) });
  const irEtapa = i => {
    const r = meu();
    if (!editavel(r))
      return LS.ir('acompanhar');
    const min = r?.status === S.APROV ? 3 : r?.status === S.FALTA && r.fase === 'perfil' ? 2 : 0;
    const max = fase(r) === 'basico' ? 2 : 5;
    R.etapa = Math.max(min, Math.min(i, primeiro(), max));
    R.erros = {};
    salvar();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  };
  // Tela de Correção Focada (kit): só as etapas da fase em correção. No perfil, as etapas 1 e 2 já aprovadas continuam travadas.
  const correcao = r => {
    const pedido = r.hist.findLast(h => h[1].includes('correção solicitada'))?.[0] || '';
    if (UI.prepararCorrecao(R, r, pedido + ' · ' + r.motivo)) {
      sinc();
      salvar();
    }
    const etapas = (r.fase === 'perfil' ? [2, 3, 4, 5] : r.completo ? [0, 1, 2, 3, 4, 5] : [0, 1, 2]).map(i => ({ i, titulo: D.etapas[i].titulo, ok: completa(i) }));
    return { codigo: r.id, status: r.status, motivo: r.motivo, d: R.d, original: r.d, total: N, salvas: R.salvas, etapas };
  };
  const topo = (titulo, rota) => {
    const r = meu();
    const naoLidas = r ? mensagens(r).filter(m => !m.lida).length : 0;
    return UI.topo({ titulo, trilha: 'Rede Love Sale · Locatários', conta: liberado(r) ? UI.menuConta({
        nome: r.d.nome_completo, papel: 'Locatário · ' + r.id, avisos: naoLidas,
        itens: [{ act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Minha área', on: rota === 'area' },
          { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rota === 'meus-dados' },
          UI.itemNotificacoes(naoLidas, rota)]
      }) : r ? UI.menuAcompanhamento({
      nome: r.d.nome_completo, papel: 'Locatário · ' + r.id, naoLidas, rota, area: emAnalise(r)
    }) : '' });
  };
  const pagina = (titulo, miolo, rota = '') => {
    if (LS.app?._tela)
      LS.app._tela.nome = titulo;
    return '<div class="principal cheia">' + topo(titulo, rota) + miolo + '</div>';
  };
  const main = h => '<main class="conteudo"><div class="col-main conteudo-centro">' + h + '</div></main>';
  const situacaoRascunho = () => st.ler('situacoes-rascunho', {})[sessao().email]?.status;
  const lembrete = () => {
    const dias = Math.floor((Date.now() - (R.ultimoAvanco || Date.now())) / 86400000);
    if (meu() || dias < 1 || dias > 3)
      return '';
    return '<div class="card form"><div class="aviso"><b>LS-0204 · Vários imóveis estão esperando por você!</b><br>Seu rascunho está salvo.</div>' +
      '<button class="btn azul" data-act="loc-rascunho" data-v="continuar">Completar meu pedido</button> ' +
      '<button class="btn contorno" data-act="loc-rascunho" data-v="sem">Não tenho interesse no momento</button> ' +
      '<button class="btn contorno" data-act="loc-rascunho" data-v="ofertas">Receber ofertas sem compromisso</button></div>';
  };
  const resumo = (d, editar, r) => D.etapas.slice(0, fase(r) === 'perfil' ? N : 3).map((e, i) => UI.resumoBloco({ i, total: N, titulo: e.titulo, d,
    campos: V.campos(i).filter(f => C.visivel(f, d) && f.resumo !== false), ok: V.completa(i, d),
    editar: editar && (!r || i >= 3) })).join('');
  function espera(r) {
    let acoesHTML = '', aviso = 'Nossa equipe vai conferir o cadastro. Você será avisado sobre o resultado.';
    const textos = {
      [S.NOVO]: ['CADASTRO ENVIADO COM SUCESSO', 'Obrigado pelo seu cadastro!', r.completo ? 'recebemos seu cadastro completo.' : 'recebemos seu cadastro básico.'],
      [S.VERIF]: ['CADASTRO EM VERIFICAÇÃO', 'Cadastro em análise', 'a equipe está conferindo suas informações.'],
      [S.OK]: ['VERIFICAÇÕES CONCLUÍDAS', 'Cadastro verificado', 'aguarde a decisão da equipe.'],
      [S.AGU]: [r.completo ? 'CADASTRO APROVADO NA VERIFICAÇÃO' : 'CADASTRO BÁSICO APROVADO', 'Seu cadastro foi aprovado!', 'a equipe vai indicar seu corretor.'],
      [S.APROV]: ['CADASTRO BÁSICO APROVADO', 'Continue seu cadastro!', 'agora complete as três etapas do perfil.'],
      [S.COMPLETO]: ['PERFIL COMPLETO', r.completo ? 'Seu corretor foi indicado!' : 'Recebemos seu perfil!', 'aguarde a conferência da garantia escolhida.'],
      [S.REC]: ['CADASTRO NÃO APROVADO', 'Acompanhe seu cadastro', 'seu cadastro não foi aprovado nesta etapa.'],
      [S.LOC]: ['CADASTRO APROVADO PARA LOCAÇÃO', 'PARABÉNS!', 'seu cadastro foi aprovado para seleção de imóvel.'],
      [S.VENC]: ['VALIDADE ENCERRADA', 'Cadastro vencido', 'a validade da aprovação terminou.']
    };
    const [etiqueta, titulo, texto] = textos[r.status] || textos[S.NOVO];
    if (r.status === S.APROV) {
      aviso = 'Complete seu perfil para que a equipe confira a garantia.';
      acoesHTML = '<button class="btn azul grande" data-act="loc-retomar">Continuar cadastro</button>';
    }
    if (r.status === S.OK)
      aviso = 'Aguarde a decisão da ADM.';
    if (r.status === S.AGU)
      aviso = 'A equipe está escolhendo o responsável pelo atendimento.';
    if (r.status === S.COMPLETO)
      aviso = 'Sua garantia será conferida antes da aprovação para locação.';
    if (r.status === S.REC)
      aviso = 'Entre em contato com a equipe Love Sale em caso de dúvidas.';
    if (r.status === S.VENC)
      aviso = 'Entre em contato com a equipe para verificar os próximos passos.';
    if (r.status === S.LOC) {
      aviso = 'A aprovação permite selecionar imóvel até ' + API.data(r.venc) + '. A análise completa ocorre depois da escolha.';
      acoesHTML = '<button class="btn azul grande" data-act="ir" data-v="area">Ir para minha área</button>';
    }
    return UI.espera({ nome: LS.primeiroNome(r.d.nome_completo), codigo: r.id, status: r.status, statusCor: D.cor(r.status),
      avisoTitulo: r.status === S.LOC ? 'Cadastro aprovado para locação' : 'Acompanhe seu cadastro', avisoTexto: aviso,
      etiqueta, titulo, texto, alerta: [S.REC, S.VENC].includes(r.status), acoesHTML });
  }
  function tela(rota) {
    if (!sessao().email) {
      // Entrada aberta pelo site ou por convite (?ref=CRT/LID/ADM, com ?imovel= opcional): só o código de quem convidou aparece.
      const ent = LS.convite.entrada('locatarios', 'PEDIDO DE IMÓVEL · LOCAÇÃO');
      if (rota === 'criar-conta')
        return pagina('Criar conta', UI.criarConta({ tag: ent.tag, aviso: ent.aviso, texto: 'Crie sua conta para fazer seu pedido de imóvel.',
          erros: erroConta }));
      if (rota === 'entrar')
        return pagina('Entrar', UI.entrar({ erro: erroLogin }));
      return pagina('Locatários', UI.boasVindas({ tag: ent.tag, titulo: ent.ref ? ent.titulo : 'Faça seu pedido de imóvel', texto:
        (ent.ref ? 'Obrigado por aceitar o convite! ' : '') + 'Faça seu pedido de imóvel de locação.' + ent.selo,
        passos: [['Crie sua conta', 'e preencha o cadastro completo'], ['Aguarde a análise', 'e conheça seu corretor'], ['Tenha a garantia conferida',
          'para selecionar um imóvel']],
        entrar: 'Se você já tem cadastro,' }));
    }
    const r = meu();
    sinc();
    if (!r && [S.SEMINT, S.OFERTAS].includes(situacaoRascunho()))
      return pagina('Meu pedido', main(UI.statusbox(situacaoRascunho(), 'cinza') +
        '<div class="card form"><p>Seu rascunho foi preservado.</p>' +
        '<button class="btn azul" data-act="loc-rascunho" data-v="continuar">Continuar cadastro</button>' +
        ' <button class="btn contorno" data-act="sair">Sair da conta</button></div>'));
    if (r && rota === 'ver-cadastro')
      return pagina('Meu cadastro', main(status(r) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(r.d, false, r) })), 'area');
    if (r && rota === 'mensagens') {
      const itens = mensagens(r);
      if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'Locatário' && m.reg === r.id);
      return pagina('Mensagens', '<main class="conteudo">' + UI.mensagens({
        categorias: ['CADASTRO', 'AVISOS', 'CORRETOR', 'IMÓVEIS'], ativa: categoria, itens, formatar: true
      }) + '</main>', rota);
    }
    if (r && rota === 'meus-dados' && liberado(r))
      return pagina('Meus dados', main(status(r) + '<div class="card form">' + resumo(r.d, false, r) + '</div>' + UI.voltarArea()), rota);
    if ((rota === 'area' && liberado(r)) || ((!rota || rota === 'area') && emAnalise(r))) {
      if (r.completo && r.corretor && liberado(r) && r.status !== S.VENC && !st.ler('bem-vindo-' + r.id, false)) setTimeout(() => boasVindas(r));
      let aviso = '';
      if (r.status === S.AGU) {
        aviso = UI.cadastroEmAnalise({
          codigo: r.id,
          titulo: 'Aguardando indicação do corretor',
          texto: r.completo ? 'Seu cadastro foi aprovado na verificação. Assim que a ADM indicar seu corretor, a equipe confere sua garantia.'
            : 'Seu cadastro básico foi aprovado. Assim que a ADM indicar seu corretor, você poderá completar o perfil.'
        });
      } else if (emAnalise(r) || r.status === S.COMPLETO) {
        aviso = UI.cadastroEmAnalise({ codigo: r.id, texto: r.status === S.COMPLETO ? analisePerfil : analiseBasico });
      }
      return pagina('Minha área', UI.areaTrabalho({
        usuario: r.d.nome_completo,
        cargo: 'Locatário',
        aviso,
        conteudo: status(r) + (r.status === S.APROV ? '<button class="btn azul" data-act="loc-retomar">Completar meu cadastro</button>' : '')
      }), 'area');
    }
    if (emCorrecao(r)) {
      const cfg = correcao(r);
      if (rota === 'resumo')
        return pagina('Resumo do cadastro', main(UI.correcaoResumo({ codigo: r.id, blocos: resumo(R.d, false, r) })));
      if (!D.etapas.some(e => rota === 'cadastro/' + e.slug))
        return pagina('Corrigir cadastro', main(UI.correcaoFocada(cfg)));
    }
    if (r && (!editavel(r) || rota === 'acompanhar'))
      return pagina('Acompanhar cadastro', espera(r), 'acompanhar');
    if (rota === 'resumo' && (!r || r.status === S.APROV) && D.etapas.every((_, j) => completa(j)))
      return pagina('Resumo do cadastro', main(progresso(5, r) + (r ? status(r) : '') +
        '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2><p>Confira todas as respostas antes de enviar.</p></div></div>' +
        UI.concluirTopo({ act: 'loc-enviar-perfil' }) +
        resumo(R.d, true, r) + '<div class="rs-fim"><button class="btn verm grande rs-enviar" data-act="loc-enviar-perfil">ENVIAR CADASTRO</button></div>' +
          UI.guiaResumo() + '</div>'));
    const min = r?.status === S.APROV ? 3 : r?.status === S.FALTA && r.fase === 'perfil' ? 2 : 0;
    const max = fase(r) === 'basico' ? 2 : 5, idx = D.etapas.findIndex(e => rota === 'cadastro/' + e.slug);
    R.etapa = Math.max(min, Math.min(idx < 0 ? R.etapa : idx, primeiro(), max));
    salvar();
    const e = D.etapas[R.etapa];
    return pagina('Cadastro de locatário', main(progresso(R.etapa, r) + (r ? status(r) : lembrete()) + UI.formEtapa({ n: R.etapa + 1, total: N,
      titulo: e.titulo, sub: 'Preencha os campos para continuar.', nErros: Object.keys(R.erros).length, voltar: emCorrecao(r) || R.etapa > min,
      avancar: emCorrecao(r) ? 'Salvar e voltar à correção' : R.etapa === 2 && max === 2 ? 'ENVIAR CADASTRO' : R.etapa === 5 || R.volta ? 'Salvar e ver resumo' : 'Salvar e continuar →',
      corpo: C.secoesVisiveis(e.secoes, R.d).map(s => C.secao(s, R.d, R.erros)).join('') })));
  }
  const tratar = ret => { if (!ret.ok) {
    LS.toast(ret.erro);
    return false;
  } return true; };
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim().toLowerCase(), s1 = document.getElementById('c_senha').value, s2 =
      document.getElementById('c_senha2').value;
    erroConta = {};
    if (!LS.valido.email(email) || await API.verificarEmailCadastro(email))
      erroConta.c_email = 'Informe um e-mail válido ainda não cadastrado.';
    if (s1.length < 8)
      erroConta.c_senha = 'Use pelo menos 8 caracteres.';
    if (s1 !== s2)
      erroConta.c_senha2 = 'As senhas precisam ser iguais.';
    if (Object.keys(erroConta).length) {
      LS.render();
      return;
    }
    await API.criarConta(email, s1);
    st.gravar('sessao', { email });
    R = novo();
    A.estadoRascunho(email, S.CONV);
    const p = new URLSearchParams(location.search), corretor = API.corretores.find(c => c.id === p.get('corretor'));
    // Link ?corretor=: "Indicado pelo corretor" com o nome dele na lista suspensa do básico unificado (18/12/2026).
    R.d.origem_cadastro = corretor ? LS.cadastroBasico.INDICADO_CORRETOR : '';
    if (corretor) R.d.corretor_indicacao = corretor.nome || '';
    R.d.origem_link = R.d.origem_cadastro;
    R.d.corretor_indicador_id = corretor?.id || '';
    // ?ref=CRT-0000 / LID-0000 / ADM (ROLES-E-INTEGRACOES §3): origem = Convite + indicador_codigo travado.
    // O link antigo ?corretor=CR-0000 continua valendo; um ?ref= de corretor ATIVO também preenche corretor_indicador_id.
    const ref = LS.convite.aplicar(R.d, 'locatarios', 'origem_cadastro');
    if (ref && !corretor) R.d.corretor_indicador_id = API.corretores.find(c => c.id === LS.convite.idCorretor(ref))?.id || '';
    if (ref) R.d.origem_link = LS.convite.ORIGEM;
    R.d.cod_imovel = p.get('imovel') || '';
    salvar();
    LS.ir('cadastro/locatario', () => {
      const m = window.LocatariosMensagens.find(x => x.id === 'LS-0201');
      UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, destaque: m.destaque, codigo: m.id });
    });
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim().toLowerCase(), ret = await API.entrar(email, document.getElementById('l_senha').value);
    if (!ret.ok) {
      erroLogin = ret.erro;
      LS.render();
      return;
    }
    const r = API.lista().find(x => x.d.email === email);
    st.gravar('sessao', { email, reg: r?.id });
    R = rascunhos()[email] || novo();
    if (r && !R.d.nome_completo)
      R.d = { ...r.d };
    const rota = r ? 'acompanhar' : 'cadastro/' + D.etapas[R.etapa].slug;
    LS.ir(emAnalise(r) || r?.status === S.COMPLETO ? 'area' : rota);
  });
  LS.acao('sair', () => {
    salvar();
    st.gravar('sessao', {});
    R = novo();
    LS.irHome();
  });
  LS.acao('loc-rascunho', el => {
    const status = { continuar: S.INCOMP, sem: S.SEMINT, ofertas: S.OFERTAS }[el.dataset.v];
    if (!status || !sessao().email || meu())
      return;
    A.estadoRascunho(sessao().email, status);
    if (status === S.INCOMP) {
      R.ultimoAvanco = Date.now();
      salvar();
      irEtapa(R.etapa);
    }
    else
      LS.render();
  });
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => emCorrecao(meu()) ? LS.ir('correcao') : irEtapa(R.etapa - 1));
  LS.acao('rs-editar', el => { R.volta = true; irEtapa(+el.dataset.i); });
  LS.acao('loc-retomar', () => {
    const r = meu();
    if (r?.status !== S.APROV)
      return;
    R.d = { ...r.d, ...R.d };
    if (!st.ler('bem-vindo-' + r.id, false))
      return boasVindas(r);
    irEtapa(3);
  });
  LS.acao('loc-termo', el => {
    if (LS.termos.abrir('locatarios', el.dataset.v)) return;
    const t = window.LocatariosTermos[el.dataset.v];
    if (t) LS.modal({ titulo: t[0], corpo: t[1].map(p => '<p>' + esc(p) + '</p>').join('') });
  });
  LS.acao('avancar', async () => {
    sinc();
    const r = meu();
    if (!editavel(r))
      return;
    R.erros = V.etapa(R.etapa, R.d, cpf => API.usado(cpf, r?.id));
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d, r?.id)
      : API.errosContato(R.d, r?.id));
    salvar();
    if (Object.keys(R.erros).length) {
      LS.render();
      return;
    }
    R.ultimoAvanco = Date.now();
    salvar();
    if (!r)
      A.estadoRascunho(sessao().email, S.INCOMP);
    if (emCorrecao(r)) {
      UI.marcarCorrecao(R, R.etapa);
      salvar();
      return LS.ir('correcao');
    }
    if (R.etapa === 2 && fase(r) === 'basico') {
      const ret = A.enviarBasico(R.d);
      if (!tratar(ret))
        return;
      st.gravar('sessao', { email: sessao().email, reg: ret.id });
      const registro = meu();
      UI.abrirAreaCadastro({ nome: registro.d.nome_completo, codigo: registro.id, basico: true, avisoTexto: analiseBasico });
      return;
    }
    if (R.etapa === 5 || R.volta) {
      R.volta = false;
      salvar();
      LS.ir('resumo');
    }
    else if (R.etapa === 0 && !r)
      // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
      LS.cadastroBasico.boasVindas({ R, salvar, papel: 'locatário', depois: () => irEtapa(1) });
    else
      irEtapa(R.etapa + 1);
  });
  LS.acao('loc-enviar-perfil', () => {
    const r = meu();
    // Primeiro envio: as seis etapas de uma vez (padrão de 17/12/2026).
    if (!r) {
      const ret = A.enviar(R.d);
      if (!tratar(ret))
        return;
      st.gravar('sessao', { email: sessao().email, reg: ret.id });
      const registro = meu();
      UI.abrirAreaCadastro({ nome: registro.d.nome_completo, codigo: registro.id, avisoTexto: analiseBasico });
      return;
    }
    if (!tratar(A.concluirPerfil(r.id, R.d)))
      return;
    UI.abrirAreaCadastro({ nome: r.d.nome_completo, codigo: r.id, avisoTexto: analisePerfil });
  });
  // Tela de Correção Focada: abre a etapa pedida e reenvia.
  LS.acao('cf-etapa', el => irEtapa(+el.dataset.i));
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (!emCorrecao(r) || UI.correcaoPendencias(correcao(r)).length)
      return;
    LS.confirmar({ titulo: 'Reenviar cadastro', texto: 'Reenviar o cadastro corrigido para a conferência da equipe Love Sale?', sim: 'Reenviar cadastro',
      fn: () => {
        if (!tratar(A.reenviar(r.id, R.d)))
          return false;
        delete R.correcao;
        salvar();
        LS.ir('area');
      } });
  });
  const boasVindas = r => {
    const c = window.LocatariosMensagens.find(m => m.id === 'LS-0225'), e = window.LocatariosMensagens.find(m => m.id === 'LS-0226');
    st.gravar('bem-vindo-' + r.id, true);
    // Cadastro completo: só o coração; a escolha completar agora ou depois vale para os registros antigos do básico.
    if (r.completo)
      return UI.coracao({ titulo: c.titulo, texto: c.texto, codigo: c.id, depois: () => LS.render() });
    UI.coracao({ titulo: c.titulo, texto: c.texto, codigo: c.id, depois: () => UI.escolha({ opcoes: e.texto.split('\n'), codigo: e.id,
        fn: i => i === 0 ? irEtapa(3) : LS.ir('area') }) });
  };
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('msg-cat', el => { categoria = el.dataset.v; LS.render(); });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Cadastro de locatários', secoes: D.TUTORIAL }));
  function preencher() {
    if (!window.LS_PROTOTIPO)
      return;
    if (LS.rota() === 'criar-conta') {
      for (const [id, v] of [['c_email', 'locatario-' + Date.now() + '@example.invalid'], ['c_senha', 'TesteLocatario123!'], ['c_senha2',
        'TesteLocatario123!']]) {
        const el = document.getElementById(id);
        if (el && !el.value)
          el.value = v;
      }
      return;
    }
    if (!editavel(meu()))
      return;
    const ex = API.exemplo(1 + API.lista().length);
    ex.whatsapp = API.whatsappTeste();
    let n = 0;
    do {
      ex.cpf = LS.cpfTeste(478639000 + n++);
    } while (API.usado(LS.dig(ex.cpf), meu()?.id));
    for (const f of V.campos(R.etapa)) {
      if (!C.precisaPreencher(f, R.d) || !C.visivel(f, R.d) || C.travado(f, R.d) || f.tipo === 'info') continue;
      if (f.id === 'nome_completo' || f.id === 'nome') R.d[f.id] = C.completarNome(R.d[f.id], ex[f.id]);
      else if (ex[f.id] !== undefined) R.d[f.id] = ex[f.id];
      else if (f.req !== false) R.d[f.id] = C.valorPadrao(f, R.d);
    }
    sinc();
    R.erros = {};
    salvar();
    LS.render();
    LS.toast('Campos vazios preenchidos com dados fictícios.');
  }
  LS.app = { modulo: MOD, render(rota) { this._tela = { id: rota || 'convite', nome: 'Locatários' }; return tela(rota); },
    tela() { return this._tela || { id: 'convite', nome: 'Locatários' }; },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () => LS.rota() === 'criar-conta' || (!!sessao().email && editavel(meu()) && LS.rota().startsWith('cadastro/')),
    preencher, reiniciar() { salvar(); st.gravar('sessao', {}); R = novo(); LS.ir('convite'); } };
  UI.atualizarEspera({ st, meu, mensagens, naArea: true });
  document.addEventListener('DOMContentLoaded', () => { A.verificarPrazos(); LS.render(); });
})();
