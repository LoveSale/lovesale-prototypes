/* Escreventes de Cartório · telas do usuário, montadas só com peças do kit (LS.ui e LS.campos).
   Fluxo: link da ADM (?convite=ESC-0000) ou cadastro aberto → criar conta → 6 cadastros → resumo com termos → ENVIAR CADASTRO
     → CADASTRO CONCLUÍDO → área de serviço, com os botões à esquerda. A ADM pede o SPC e aprova ou recusa.
   As regras ficam em lib/api/escreventes.js (API.acoes). A visão da ADM fica em dashboard-adm/modulos/escreventes.js.
   Rotas: #/ · #/criar-conta · #/entrar · #/cadastro/<etapa> · #/resumo · #/area · #/ver-cadastro · #/ver-cadastro/<etapa>
     · #/acompanhamento · #/todas-mensagens · #/suporte · #/dados/ESC-0000 (toda a rede: escrevente aprovado) */
(() => {
  'use strict';

  const D = window.EscreventesDados;
  const V = window.ValidacaoEscreventes;
  const API = window.ApiEscreventes;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const st = API.st;
  const ST = D.ST;
  const MOD = LS.modulos.obter('escreventes');
  const N = D.etapas.length;
  const PAPEL = 'Escrevente de cartório';
  const ANALISE = 'A equipe Love Sale está conferindo o seu cadastro. Você recebe uma mensagem quando a análise terminar.';

  // ---------- estado: sessão do usuário do módulo e rascunho (salvo a cada mudança) ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const vazio = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = st.ler('rascunho', vazio());
  const salvarR = () => st.gravar('rascunho', R);
  // O VER TERMO preenche os campos entre colchetes com os dados do cadastro.
  LS.termos.dados(MOD.codigo, () => R.d || {});
  // Registro da sessão. Quem veio pelo link da ADM e foi recusado antes de enviar também vê a tela de recusa.
  const meu = () => {
    const s = sessao();
    if (s.reg) return API.obter(s.reg);
    const convidado = s.convite ? API.obter(s.convite) : null;
    return convidado?.status === ST.RECUSADO ? convidado : null;
  };
  const mem = { erroConta: {}, erroLogin: '' };
  const docUsado = cpf => API.docUsado(cpf, meu()?.id || sessao().convite);
  // Link enviado pela ADM: ?convite=ESC-0000. Vale só enquanto ninguém criou a conta com ele.
  const conviteDaUrl = () => {
    const bruto = new URLSearchParams(location.search).get('convite') || '';
    return /^ESC-\d{4}$/.test(bruto) ? API.acoes.conviteAberto(bruto) : null;
  };

  // O e-mail vem da conta. A conta bancária acompanha o nome e o CPF do cadastro básico.
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    if (d.titular_conta) d.titular_conta = d.nome_completo;
    if (d.cpf_titular) d.cpf_titular = d.cpf;
  };
  const camposDe = e => e.secoes.flatMap(s => s.campos);
  C.definir(D.etapas.flatMap(camposDe).concat(D.aceitesEnvio, D.camposEnvio));
  C.ligar(() => R.d, (id, redesenhar, preenchidos = []) => {
    if (id) delete R.erros[id];
    for (const campo of preenchidos) delete R.erros[campo];
    sincronizar(R.d);
    salvarR();
    if (redesenhar) LS.render();
    else atualizarDadosEnvio();
  });

  // ---------- progresso ----------
  // 100% só depois do envio.
  const pct = d => {
    const req = D.etapas.flatMap(camposDe).filter(campo => C.visivel(campo, d) && C.obrig(campo) && !campo.travado);
    const ok = req.filter(campo => !LS.vazio(d[campo.id])).length;
    return Math.min(99, Math.round(ok / Math.max(1, req.length) * 99));
  };
  const estadosEtapas = (d, atual) => D.etapas.map((e, i) => ({
    nome: e.nome,
    estado: i === atual ? 'atual' : V.completa(i, d, docUsado) ? 'ok' : ''
  }));

  // ---------- cabeçalho e moldura ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'usuario' && r && m.reg === r.id);
  // Minhas Mensagens e Suporte (kit): cartão da área, número do sino e as telas #/todas-mensagens e #/suporte.
  const TM = UI.mensagensDaRole({ papel: MOD.codigo, nome: r => r.d.nome_completo, mensagens: msgsUsuario });
  const topo = (titulo, trilha, ativo = '') => {
    const r = meu();
    const conta = r
      ? UI.menuAcompanhamento({
          nome: r.d.nome_completo,
          papel: PAPEL + ' · ' + r.id,
          naoLidas: TM.naoLidas(r),
          rota: ativo,
          acompanhamento: 'acompanhamento',
          mensagens: 'todas-mensagens',
          area: r.status !== ST.RECUSADO
        })
      : TM.contaPreenchendo(ativo);
    return UI.topo({ titulo, trilha, conta });
  };
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';

  // ---------- roteador das telas do usuário: devolve [id, nome, html] ----------
  const etapaDaRota = rota => D.etapas.findIndex(e => 'cadastro/' + e.slug === rota);
  function telaUsuario(rota) {
    const publico = /^dados\/(ESC-\d{4})$/.exec(rota || '');
    if (publico) return ['dados', 'Dados do escrevente', telaDadosPublicos(publico[1])];
    const r = meu();
    if (!sessao().email) return telaEntrada(rota);
    const tm = TM.tela(rota, r);
    if (tm) return [tm.id, tm.titulo, pagina(topo(tm.titulo, tm.trilha, tm.id), tm.html)];
    if (!r) {
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumo()];
      const i = etapaDaRota(rota);
      if (i >= 0) R.etapa = i;
      return ['cadastro-' + D.etapas[R.etapa].slug, 'Cadastro · ' + D.etapas[R.etapa].nome, telaEtapa()];
    }
    if (r.status === ST.RECUSADO) return ['recusado', 'Cadastro recusado', telaRecusado(r)];
    if (/^ver-cadastro(\/|$)/.test(rota)) return ['ver-cadastro', 'Meu cadastro', telaVerCadastro(r, rota.split('/')[1])];
    if (rota === 'acompanhamento') return ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento(r)];
    return ['area', 'Área de trabalho', telaArea(r)];
  }

  // ---------- entrada: convite, criar conta e entrar ----------
  // Aberta pelo site ou por convite (?ref=CODIGO): o kit entrega os textos certos para cada caso.
  function telaEntrada(rota) {
    const trilha = 'Rede Love Sale · ' + MOD.nome;
    const convidado = conviteDaUrl();
    const ent = {
      ...LS.convite.entrada(MOD.codigo, 'ESCREVENTES DE CARTÓRIO'),
      ...(convidado ? {
        tag: 'CONVITE · ' + convidado.id,
        titulo: 'Olá, ' + LS.primeiroNome(convidado.d.nome_completo) + '! Você foi indicado(a) para a rede',
        aviso: ['Convite ' + convidado.id, 'Crie a sua conta para começar o cadastro.'],
        selo: ''
      } : {})
    };
    if (rota === 'criar-conta') {
      return ['criar-conta', 'Criar conta', pagina(UI.topo({ titulo: 'Criar conta · ' + MOD.nome, trilha }), UI.criarConta({
        tag: ent.tag,
        aviso: ent.aviso,
        texto: 'Faça parte da <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro.',
        erros: mem.erroConta
      }))];
    }
    if (rota === 'entrar') {
      return ['entrar', 'Entrar', pagina(UI.topo({ titulo: 'Entrar · ' + MOD.nome, trilha }), UI.entrar({ erro: mem.erroLogin }))];
    }
    return ['convite', 'Convite', pagina(UI.topo({ titulo: ent.topo, trilha }), UI.boasVindas({
      tag: ent.tag,
      titulo: ent.titulo,
      texto: 'Crie a sua conta para começar. São ' + N + ' cadastros curtos e tudo fica salvo enquanto você preenche.' + ent.selo,
      passos: [
        ['Crie sua conta', 'e preencha os ' + N + ' cadastros'],
        ['A equipe confere', 'dados, documento e SPC'],
        ['Cadastro aprovado', 'e a rede conhece você']
      ],
      entrar: 'Se você já tem cadastro,'
    }))];
  }

  // ---------- etapa do cadastro ----------
  function telaEtapa() {
    const i = R.etapa;
    const e = D.etapas[i];
    sincronizar(R.d);
    let avancar = i === N - 1 ? 'Salvar e ver resumo →' : 'Salvar e continuar →';
    if (R.voltaResumo) avancar = 'Salvar e voltar ao resumo';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N, 'cadastro'),
      colMain(UI.progresso({ etapas: estadosEtapas(R.d, i), atual: i, pct: pct(R.d) }) +
        UI.formEtapa({
          n: i + 1,
          total: N,
          titulo: e.titulo,
          sub: e.sub,
          nErros: Object.keys(R.erros).length,
          voltar: i > 0,
          avancar,
          corpo: (e.slug === 'cartorio' ? dadosEnvio(R.d, R.d) : '') + C.secoesVisiveis(e.secoes, R.d).map(s => C.secao(s, R.d, R.erros)).join('')
        })));
  }
  const irEtapa = i => {
    R.etapa = i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => {
    if (R.etapa > 0) irEtapa(R.etapa - 1);
  });
  LS.acao('avancar', async () => {
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, docUsado);
    // E-mail e WhatsApp não podem repetir em nenhum cadastro da rede.
    if (R.etapa === 0) Object.assign(R.erros, await API.verificarContato(R.d, sessao().convite));
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (R.voltaResumo || R.etapa === N - 1) {
      R.voltaResumo = false;
      salvarR();
      LS.ir('resumo');
      return;
    }
    const seguir = () => irEtapa(R.etapa + 1);
    // Fim do Cadastro Básico: mensagem padrão e coração do fundador (uma vez), depois a etapa seguinte.
    if (R.etapa === 0) LS.cadastroBasico.boasVindas({ R, salvar: salvarR, papel: PAPEL, depois: seguir });
    else seguir();
  });

  // ---------- resumo e envio ----------
  const blocosResumo = editar => D.etapas.map((e, i) => UI.resumoBloco({
    i,
    total: N,
    titulo: e.titulo,
    d: R.d,
    ok: V.completa(i, R.d, docUsado),
    editar,
    campos: camposDe(e).filter(campo => C.visivel(campo, R.d) && !['aceite', 'info'].includes(campo.tipo))
  })).join('');

  function telaResumo() {
    sincronizar(R.d);
    const pronto = D.etapas.every((_, i) => V.completa(i, R.d, docUsado));
    const bloqueio = pronto ? '' : ' disabled title="Complete todas as etapas para enviar"';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Resumo', 'cadastro'),
      colMain(UI.progresso({ etapas: estadosEtapas(R.d, -1), atual: N - 1, pct: pct(R.d) }) +
        '<div class="card form">' + UI.resumoTitulo() + blocosResumo(true) +
        UI.resumoEnvio({ aceites: D.aceitesEnvio, d: R.d, erros: R.errosAceite, act: 'enviar-cadastro', bloqueio }) +
        '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span></div></div>'));
  }
  LS.acao('rs-editar', el => {
    R.voltaResumo = true;
    irEtapa(+el.dataset.i);
  });
  // Envio direto, sem pop-up de confirmação: a carta com o código abre por cima da área de trabalho.
  LS.acao('enviar-cadastro', () => {
    sincronizar(R.d);
    const falta = D.etapas.findIndex((_, i) => !V.completa(i, R.d, docUsado));
    if (falta >= 0) {
      irEtapa(falta);
      return;
    }
    R.errosAceite = V.aceites(R.d);
    if (Object.keys(R.errosAceite).length) {
      salvarR();
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    const res = API.acoes.enviarCadastro(R.d, sessao().convite);
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    const r = res.cadastro;
    gravarSessao({ email: sessao().email, reg: r.id });
    R = vazio();
    salvarR();
    const m = D.MENSAGENS.find(x => x.id === 'cadastro-concluido');
    LS.ir('area', () => UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.codigo, destaque: 'CADASTRO ENVIADO · Protocolo ' + r.id, botao: m.acao.rotulo }));
  });

  // ---------- área de trabalho, ficha, acompanhamento e encerramento ----------
  // A pessoa não vê os passos internos da ADM nem o andamento do SPC: até a decisão, o status dela é EM ANÁLISE.
  const statusPessoa = r => ([ST.ATIVO, ST.RECUSADO].includes(r.status) ? D.STATUS[r.status] : { txt: 'EM ANÁLISE', cor: 'amarelo' });
  const EVENTOS_PESSOA = /^(Indicado|Link do cadastro|Conta criada|Cadastro enviado|Aprovado na rede|Cadastro recusado)/;
  // Botões da esquerda, na ordem do documento: abrem o que a pessoa enviou, as listas de documentos, o suporte e as mensagens.
  const menuLado = r => UI.tmLado(PAPEL.toUpperCase(), D.MENU.map(b => UI.tmBotaoLado({
    ico: b.ico,
    titulo: b.titulo,
    sub: b.sub,
    act: b.act || 'ir',
    v: b.etapa ? 'ver-cadastro/' + b.etapa : b.v,
    alerta: b.mensagens ? TM.cartoes(r)[0]?.[3] || 0 : 0
  })));
  function telaArea(r) {
    const status = statusPessoa(r);
    return pagina(topo('Área de serviço · ' + PAPEL, 'Início · Área de serviço', 'area'), UI.areaTrabalho({
      usuario: r.d.nome_completo,
      cargo: PAPEL,
      lado: menuLado(r),
      antes: TM.cartoes(r),
      mensagens: false,
      aviso: r.status === ST.ATIVO ? '' : UI.cadastroEmAnalise({ codigo: r.id, texto: ANALISE }),
      conteudo: UI.statusbox(status.txt, status.cor)
    }));
  }

  // Sem etapa: o cadastro inteiro. Com etapa: só o cadastro do botão clicado. Sempre só para consulta.
  function telaVerCadastro(r, slug = '') {
    const etapa = D.etapas.find(e => e.slug === slug);
    const corpo = UI.blocosFicha(etapa ? [etapa] : D.etapas, r.d);
    return pagina(topo(etapa ? etapa.titulo : 'Meu cadastro', 'Início · Área de serviço · ' + (etapa ? etapa.titulo : 'Meu cadastro'), 'area'),
      colMain((slug === 'cartorio' ? dadosEnvio(r.d, R.d) : '') + UI.fichaCadastro({ codigo: r.id, corpo })));
  }

  // ---------- Dados para enviar: dados do cartório por zap, e-mail ou cópia ----------
  const linhasEnvio = d => API.dadosParaEnviar(d).map(([rotulo, valor]) => '<div class="rs-l"><small>' + esc(rotulo) + '</small><b>' + esc(valor || '—') + '</b></div>').join('');
  function dadosEnvio(d, envio) {
    return '<div class="card"><h3>Dados para enviar</h3><div class="rs-grade" id="esc-envio">' + linhasEnvio(d) + '</div>' +
      C.secao({ titulo: 'DESEJA ENVIAR?', campos: D.camposEnvio }, envio, {}) +
      '<p class="linha"><button type="button" class="btn azul" data-act="esc-envio-zap">Enviar para o zap</button> ' +
      '<button type="button" class="btn azul" data-act="esc-envio-email">Enviar por e-mail</button> ' +
      '<button type="button" class="btn contorno" data-act="esc-envio-copiar">Copiar os dados</button></p></div>';
  }
  // Os dados acompanham o que a pessoa digita na etapa.
  function atualizarDadosEnvio() {
    const caixa = document.getElementById('esc-envio');
    if (caixa && !meu()) caixa.innerHTML = linhasEnvio(R.d);
  }
  const textoEnvio = () => {
    const linhas = API.dadosParaEnviar(meu()?.d || R.d);
    if (linhas.some(([, valor]) => LS.vazio(valor))) {
      LS.toast('Preencha os dados do cartório antes de enviar.');
      return '';
    }
    return linhas.map(([rotulo, valor]) => rotulo + ': ' + valor).join('\n');
  };
  LS.acao('esc-envio-zap', () => {
    const texto = textoEnvio();
    if (!texto) return;
    if (!LS.valido.tel(R.d.envio_zap)) return LS.toast('Informe o zap da pessoa, com DDD.');
    window.open('https://wa.me/55' + LS.dig(R.d.envio_zap) + '?text=' + encodeURIComponent(texto), '_blank', 'noopener');
  });
  LS.acao('esc-envio-email', () => {
    const texto = textoEnvio();
    if (!texto) return;
    if (!LS.valido.email(R.d.envio_email)) return LS.toast('Informe o e-mail da pessoa.');
    location.href = 'mailto:' + encodeURIComponent(R.d.envio_email) + '?subject=' + encodeURIComponent('Dados do cartório') + '&body=' + encodeURIComponent(texto);
  });
  LS.acao('esc-envio-copiar', async () => {
    const texto = textoEnvio();
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      LS.toast('Dados copiados.');
    } catch {
      LS.toast('Não foi possível copiar neste navegador.');
    }
  });

  // ---------- listas de documentos (só leitura) ----------
  const listaHTML = itens => '<ul class="mp">' + itens.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>';
  const avisoPdf = '<div class="aviso">' + esc(D.AVISO_PDF) + '</div>';
  const FECHAR = [{ txt: 'Fechar', cls: 'contorno' }];
  LS.acao('esc-docs-imovel', () => LS.modal({
    titulo: 'Lista de documentos do imóvel',
    corpo: avisoPdf + listaHTML(D.DOCS_IMOVEL),
    botoes: FECHAR
  }));
  LS.acao('esc-docs-pessoais', () => LS.modal({
    titulo: 'Documentos pessoais',
    largo: true,
    corpo: avisoPdf +
      ['Compradores', 'Vendedores'].map(quem => '<div class="card"><h3>' + quem + '</h3>' + listaHTML(D.DOCS_PESSOA) + '</div>').join('') +
      '<div class="card"><h3>Certidão do estado civil</h3><ul class="mp">' +
      D.DOCS_ESTADO_CIVIL.map(([estado, documento]) => '<li><b>' + esc(estado) + ':</b> ' + esc(documento) + '</li>').join('') + '</ul></div>' +
      '<div class="card"><h3>Se for empresa</h3>' + listaHTML(D.DOCS_EMPRESA) + '</div>',
    botoes: FECHAR
  }));

  // ---------- dados do escrevente para a rede (botão da mensagem NOVO ESCREVENTE NA REDE) ----------
  function telaDadosPublicos(id) {
    const p = API.dadosPublicos(id);
    const cartao = p
      ? '<div class="card"><h2>' + esc(p.nome) + '</h2><p class="mp">' + UI.selo('APROVADO NA REDE', 'verde') + ' ' + esc(p.id) + '</p><div class="rs-grade">' +
        p.linhas.map(([rotulo, valor]) => '<div class="rs-l"><small>' + esc(rotulo) + '</small><b>' + esc(valor || '—') + '</b></div>').join('') + '</div></div>'
      : '<div class="card"><h2>Escrevente não encontrado</h2><p class="mp">Este escrevente não está liberado na rede.</p></div>';
    return pagina(UI.topo({ titulo: 'Dados do escrevente', trilha: 'Rede Love Sale · ' + MOD.nome }), colMain(cartao));
  }

  function telaAcompanhamento(r) {
    const status = statusPessoa(r);
    const historico = '<ul class="hist">' + r.hist.filter(h => EVENTOS_PESSOA.test(h[1])).map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Acompanhamento do cadastro', 'acompanhamento'),
      colMain(UI.statusbox(status.txt, status.cor) +
        '<div class="card"><h3>Acompanhamento do cadastro</h3><p class="mp">Protocolo <b>' + esc(r.id) + '</b> · enviado em ' +
        esc(r.criado) + '.</p>' + historico + '</div>' + UI.voltarArea()));
  }

  // alerta: tela de encerramento. O kit acrescenta o botão Falar com o suporte.
  function telaRecusado(r) {
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro recusado'), UI.espera({
      nome: LS.primeiroNome(r.d.nome_completo),
      codigo: r.id,
      alerta: true,
      etiqueta: 'CADASTRO RECUSADO',
      titulo: 'Seu cadastro não foi aprovado',
      texto: 'a equipe Love Sale analisou o seu cadastro e não pôde aprovar.',
      status: D.STATUS[r.status].txt,
      statusCor: D.STATUS[r.status].cor,
      avisoTitulo: 'Motivo',
      avisoTexto: r.recusa.motivo
    }));
  }

  // ---------- conta do módulo (só hash da senha, via LS.criarApi) ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim();
    const senha = document.getElementById('c_senha').value;
    const repetida = document.getElementById('c_senha2').value;
    const e = {};
    if (!LS.valido.email(email)) e.c_email = 'Informe um e-mail válido.';
    else if (await API.verificarEmailCadastro(email)) e.c_email = 'Este e-mail já está cadastrado na Rede Love Sale.';
    if (senha.length < 8) e.c_senha = 'A senha precisa ter pelo menos 8 caracteres.';
    if (senha !== repetida) e.c_senha2 = 'As senhas não são iguais.';
    mem.erroConta = e;
    if (Object.keys(e).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    // Indicado: continua com o código da indicação e já encontra nome, WhatsApp e quem indicou preenchidos.
    const convidado = conviteDaUrl();
    await API.criarConta(email, senha, { reg: convidado?.id });
    if (convidado) API.acoes.aceitarConvite(convidado.id, email);
    gravarSessao({ email, convite: convidado?.id || '' });
    R = { ...vazio(), d: { ...(convidado ? { ...convidado.d, como_conheceu: 'Indicação de alguém da rede' } : {}), email } };
    LS.convite.aplicar(R.d, MOD.codigo, 'como_conheceu');
    irEtapa(0);
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim();
    const senha = document.getElementById('l_senha').value;
    const res = await API.entrar(email, senha);
    if (!res.ok) {
      mem.erroLogin = res.erro;
      LS.render();
      document.getElementById('l_email').value = email;
      return;
    }
    mem.erroLogin = '';
    const reg = API.lista().find(x => String(x.d.email || '').toLowerCase() === email.toLowerCase());
    if (reg && reg.status !== ST.LINK) {
      gravarSessao({ email, reg: reg.id });
      LS.ir('area');
      return;
    }
    // Quem ainda não enviou volta para o rascunho guardado, na etapa em que parou.
    gravarSessao({ email, convite: reg?.id || '' });
    R = LS.preenchimento.rascunho(MOD.codigo, email) || { ...vazio(), d: { email } };
    irEtapa(R.etapa);
  });
  LS.acao('sair', () => {
    gravarSessao({});
    LS.irHome();
  });
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('tutorial', () => UI.tutorial({
    subtitulo: MOD.nome + ' · primeira página do módulo',
    secoes: D.TUTORIAL
  }));

  // ---------- ferramentas do protótipo (Preencher essa parte / Reiniciar cadastro) ----------
  const ficticios = {
    nome_completo: 'Camila Rezende Barros',
    data_nascimento: '12/08/1990',
    como_conheceu: 'Instagram',
    rg: '41.204.118-6',
    rg_orgao_uf: 'SSP/SP',
    estado_civil: 'Solteiro(a)',
    anexo_documento_foto: 'documento-com-foto.pdf',
    cep_residencial: '11060-001',
    endereco_residencial: 'Rua Exemplo',
    numero_residencial: '100',
    cidade_uf_residencial: 'Santos – SP',
    bairro_residencial: 'Gonzaga',
    ddd_telefone: '13',
    telefone: '3300-4000',
    nome_cartorio: '1º Tabelião de Notas de Exemplo',
    telefone_cartorio: '(13) 3300-5000',
    cep_cartorio: '11060-002',
    endereco_cartorio: 'Avenida Exemplo',
    numero_cartorio: '200',
    cidade_cartorio: 'Santos',
    bairro_cartorio: 'Gonzaga',
    tabeliao_responsavel: 'Osvaldo Exemplo Prates',
    email_servicos: 'escrituras@example.invalid',
    tabeliao_ciente: 'Sim',
    cargo: 'Escrevente autorizado',
    tempo_cartorio: '4 anos',
    servicos: ['Escritura de compra e venda', 'Procurações'],
    atendimento: 'Os dois',
    dias_atendimento: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'],
    horario_atendimento_inicio: '09:00',
    horario_atendimento_fim: '17:00',
    trabalhou_outro_cartorio: 'Não',
    canais_preferidos: ['Zap', 'E-mail'],
    melhor_horario: 'Qualquer horário',
    dias_contato: ['Segunda a sexta'],
    conhece_corretor_rede: 'Não',
    prazo_resposta: 'Até 12 horas',
    ref1_nome: 'Paula Exemplo Ribeiro',
    ref1_zap: '(13) 99710-2001',
    ref1_como: 'Trabalhamos juntos no cartório.',
    ref2_nome: 'Sérgio Exemplo Matos',
    ref2_zap: '(13) 99710-2002',
    ref2_como: 'Cliente antigo do cartório.',
    banco: '001 · Banco do Brasil',
    agencia: '0001',
    conta: '00000100-0',
    tipo_conta: 'Corrente'
  };
  function preencherConta() {
    const senha = 'LoveSaleTeste123!';
    const valores = [['c_email', 'teste-' + Date.now() + '@example.invalid'], ['c_senha', senha], ['c_senha2', senha]];
    for (const [id, valor] of valores) {
      const campo = document.getElementById(id);
      if (campo && !campo.value) campo.value = valor;
    }
    LS.toast('Dados fictícios preenchidos. Confira e clique em criar.');
  }
  function cpfLivre() {
    let base = 552300000;
    while (docUsado(LS.dig(API.cpfTeste(base)))) base++;
    return API.cpfTeste(base);
  }
  function preencherEtapa() {
    const d = R.d;
    let n = 0;
    for (const campo of V.campos(R.etapa)) {
      if (!C.visivel(campo, d) || campo.travado || campo.req === false || !C.precisaPreencher(campo, d)) continue;
      let valor = ficticios[campo.id] ?? C.valorPadrao(campo, d);
      if (campo.tipo === 'aceite') valor = true;
      if (campo.id === 'nome_completo') valor = C.completarNome(d.nome_completo, valor);
      if (campo.id === 'cpf') valor = cpfLivre();
      if (campo.id === 'whatsapp') valor = API.whatsappTeste();
      if (campo.id === 'confirmacao_email') valor = d.email;
      if (campo.tipo === 'upload') (d.anexos ||= {})[campo.id] = 'escreventes';
      d[campo.id] = valor;
      n++;
    }
    sincronizar(d);
    R.erros = {};
    salvarR();
    LS.render();
    LS.toast(n ? 'Etapa preenchida com dados fictícios. Confira e avance.' : 'Esta etapa já estava preenchida.');
  }
  function preencher() {
    if (LS.rota() === 'criar-conta') return preencherConta();
    const tela = LS.app.tela().id;
    if (tela === 'resumo') {
      for (const campo of D.aceitesEnvio) if (campo.req !== false) R.d[campo.id] = true;
      R.errosAceite = {};
      salvarR();
      return LS.render();
    }
    preencherEtapa();
  }

  LS.app = {
    modulo: MOD,
    render(rota) {
      const [id, nome, html] = telaUsuario(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela || { id: 'inicio', nome: 'Início' };
    },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () => {
      const tela = LS.app.tela().id;
      return tela === 'criar-conta' || tela.startsWith('cadastro-') || (tela === 'resumo' && !meu());
    },
    preencher,
    reiniciar() {
      const s = sessao();
      gravarSessao({});
      R = vazio();
      salvarR();
      LS.ir('');
      if (s.reg) LS.toast('Cadastro reiniciado. O cadastro ' + s.reg + ' continua na visão de administrador.');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
