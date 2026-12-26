/* Starter · telas do usuário, montadas só com peças do kit (LS.ui e LS.campos).
   Fluxo: convite → criar conta (o código nasce aqui) → etapas → resumo com termos → ENVIAR CADASTRO (envio direto)
     → carta com o código → área de trabalho → (ADM aprova, pede ajuste ou recusa) → correção focada, se for o caso.
   As regras ficam em lib/api/<modulo>.js (API.acoes). A visão da ADM fica em dashboard-adm/modulos/<modulo>.js.
   Rotas: #/ · #/criar-conta · #/entrar · #/cadastro/<etapa> · #/resumo · #/area · #/ver-cadastro · #/acompanhamento
     · #/correcao · #/todas-mensagens · #/suporte */
(() => {
  'use strict';

  const D = window.ExemploDados;
  const V = window.ValidacaoExemplo;
  const API = window.ApiExemplo;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const st = API.st;
  const ST = D.ST;
  const MOD = LS.modulos.obter('exemplo');
  const N = D.etapas.length;
  const PAPEL = MOD.nome;
  const ANALISE = 'A equipe Love Sale está conferindo seus dados e o documento. Você recebe uma mensagem quando a análise terminar.';

  // ---------- estado: sessão do usuário do módulo e rascunho (salvo a cada mudança) ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const vazio = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = st.ler('rascunho', vazio());
  const salvarR = () => st.gravar('rascunho', R);
  // O VER TERMO preenche os campos entre colchetes com os dados do cadastro.
  LS.termos.dados(MOD.codigo, () => R.d || {});
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { erroConta: {}, erroLogin: '' };
  const docUsado = cpf => API.docUsado(cpf, meu()?.id);

  // O e-mail de login vem da conta e fica travado no formulário.
  const sincronizar = d => {
    d.email = sessao().email || d.email;
  };
  const camposDe = e => e.secoes.flatMap(s => s.campos);
  C.definir(D.etapas.flatMap(camposDe).concat(D.aceitesEnvio));
  C.ligar(() => R.d, (id, redesenhar, preenchidos = []) => {
    if (id) delete R.erros[id];
    for (const campo of preenchidos) delete R.erros[campo];
    sincronizar(R.d);
    salvarR();
    if (redesenhar) LS.render();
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
          area: [ST.ANALISE, ST.ATIVO].includes(r.status)
        })
      : TM.contaPreenchendo(ativo);
    return UI.topo({ titulo, trilha, conta });
  };
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';

  // ---------- roteador das telas do usuário: devolve [id, nome, html] ----------
  const etapaDaRota = rota => D.etapas.findIndex(e => 'cadastro/' + e.slug === rota);
  function telaUsuario(rota) {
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
    if (rota === 'ver-cadastro') return ['ver-cadastro', 'Meu cadastro', telaVerCadastro(r)];
    if (r.status === ST.AJUSTE) return telasCorrecao(rota, r);
    if (rota === 'acompanhamento') return ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento(r)];
    return ['area', 'Área de trabalho', telaArea(r)];
  }

  // ---------- entrada: convite, criar conta e entrar ----------
  // Aberta pelo site ou por convite (?ref=CODIGO): o kit entrega os textos certos para cada caso.
  function telaEntrada(rota) {
    const trilha = 'Rede Love Sale · ' + MOD.nome;
    const ent = LS.convite.entrada(MOD.codigo, MOD.nome.toUpperCase());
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
      texto: 'Crie a sua conta para começar. São ' + N + ' etapas e tudo fica salvo enquanto você preenche.' + ent.selo,
      passos: [
        ['Crie sua conta', 'e preencha as ' + N + ' etapas'],
        ['A equipe confere', 'dados e documento'],
        ['Cadastro aprovado', 'e você entra na rede']
      ],
      entrar: 'Se você já tem cadastro,'
    }))];
  }

  // ---------- etapa do cadastro ----------
  function telaEtapa() {
    const r = meu();
    const i = R.etapa;
    const e = D.etapas[i];
    sincronizar(R.d);
    let avancar = i === N - 1 ? 'Salvar e ver resumo →' : 'Salvar e continuar →';
    if (R.voltaResumo) avancar = 'Salvar e voltar ao resumo';
    if (r) avancar = 'Salvar e voltar à correção';
    const estados = estadosEtapas(R.d, i).map((x, k) => (r && !podeCorrigir(r, k)
      ? { ...x, estado: 'bloq', msg: 'Só as etapas que a equipe pediu para corrigir ficam abertas.' }
      : x));
    const status = r ? UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, 'A equipe pediu correção: ' + r.ajuste.motivo) : '';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N, 'cadastro'),
      colMain(UI.progresso({ etapas: estados, atual: i, pct: pct(R.d) }) + status +
        UI.formEtapa({
          n: i + 1,
          total: N,
          titulo: e.titulo,
          sub: e.sub,
          nErros: Object.keys(R.erros).length,
          voltar: i > 0 || !!r,
          avancar,
          corpo: C.secoesVisiveis(e.secoes, R.d).map(s => C.secao(s, R.d, R.erros)).join('')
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
    if (meu()) return LS.ir('correcao');
    if (R.etapa > 0) irEtapa(R.etapa - 1);
  });
  LS.acao('avancar', async () => {
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, docUsado);
    // E-mail e WhatsApp não podem repetir em nenhum cadastro da rede.
    if (R.etapa === 0) Object.assign(R.erros, await API.verificarContato(R.d, meu()?.id));
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (meu()) {
      UI.marcarCorrecao(R, R.etapa);
      salvarR();
      LS.ir('correcao');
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
    campos: camposDe(e).filter(campo => C.visivel(campo, R.d) && campo.tipo !== 'aceite')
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
    const res = API.acoes.enviarCadastro(R.d);
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    const r = res.cadastro;
    gravarSessao({ ...sessao(), reg: r.id });
    R = vazio();
    salvarR();
    UI.abrirAreaCadastro({ nome: r.d.nome_completo, codigo: r.id, avisoTexto: ANALISE });
  });

  // ---------- correção focada: só o que a equipe pediu ----------
  const podeCorrigir = (r, i) => r.ajuste.etapas.includes(i);
  const etapaDoCampo = id => D.etapas.findIndex(e => camposDe(e).some(campo => campo.id === id));
  function correcao(r) {
    const { motivo, em, etapas, docs } = r.ajuste;
    if (UI.prepararCorrecao(R, r, em + ' · ' + motivo, docs)) salvarR();
    sincronizar(R.d);
    return {
      codigo: r.id,
      status: D.STATUS[r.status].txt,
      motivo,
      d: R.d,
      original: r.d,
      total: N,
      salvas: R.salvas,
      docs: docs.map(id => ({ campo: camposDe(D.etapas[etapaDoCampo(id)]).find(campo => campo.id === id), motivo })),
      etapas: etapas
        .filter(i => !docs.some(id => etapaDoCampo(id) === i))
        .map(i => ({ i, titulo: D.etapas[i].titulo, ok: V.completa(i, R.d, docUsado) }))
    };
  }
  function telasCorrecao(rota, r) {
    const cfg = correcao(r);
    const i = etapaDaRota(rota);
    if (i >= 0 && podeCorrigir(r, i)) {
      R.etapa = i;
      return ['cadastro-' + D.etapas[i].slug, 'Corrigir · ' + D.etapas[i].nome, telaEtapa()];
    }
    const tela = html => pagina(topo('Corrigir cadastro', 'Início · Correção solicitada', 'acompanhamento'), colMain(html));
    if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', tela(UI.correcaoResumo({ codigo: r.id, blocos: blocosResumo(false) }))];
    return ['correcao', 'Corrigir cadastro', tela(UI.correcaoFocada(cfg))];
  }
  LS.acao('cf-etapa', el => irEtapa(+el.dataset.i));
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (r?.status !== ST.AJUSTE || UI.correcaoPendencias(correcao(r)).length) return;
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro corrigido para a conferência da equipe Love Sale?',
      sim: 'Reenviar cadastro',
      cls: 'verm',
      fn: () => {
        const res = API.acoes.reenviar(r.id, R.d);
        if (!res.ok) {
          LS.toast(res.erro);
          return false;
        }
        R = vazio();
        salvarR();
        LS.ir('area');
      }
    });
  });

  // ---------- área de trabalho, ficha, acompanhamento e encerramento ----------
  function telaArea(r) {
    const status = D.STATUS[r.status];
    return pagina(topo('Área de trabalho · ' + MOD.nome, 'Início · Área de trabalho', 'area'), UI.areaTrabalho({
      usuario: r.d.nome_completo,
      cargo: PAPEL,
      antes: TM.cartoes(r),
      mensagens: false,
      aviso: r.status === ST.ANALISE ? UI.cadastroEmAnalise({ codigo: r.id, texto: ANALISE }) : '',
      conteudo: UI.statusbox(status.txt, status.cor)
    }));
  }

  function telaVerCadastro(r) {
    const status = D.STATUS[r.status];
    return pagina(topo('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', 'area'),
      colMain(UI.statusbox(status.txt, status.cor) + UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d), atalhos: D.ATALHOS, etapas: D.etapas })));
  }

  function telaAcompanhamento(r) {
    const status = D.STATUS[r.status];
    const historico = '<ul class="hist">' + r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>';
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
    await API.criarConta(email, senha);
    gravarSessao({ email });
    R = { ...vazio(), d: { email } };
    // ?ref=CODIGO: "Como conheceu" fica travado no convite, só com o código de quem indicou.
    LS.convite.aplicar(R.d, MOD.codigo, 'origem');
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
    const reg = API.lista().find(x => x.d.email.toLowerCase() === email.toLowerCase());
    gravarSessao({ email, reg: reg?.id });
    if (reg) {
      LS.ir('area');
      return;
    }
    // Quem ainda não enviou volta para o rascunho guardado, na etapa em que parou.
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
    origem: 'Instagram',
    data_nascimento: '12/08/1990',
    rg: '41.204.118-6',
    rg_orgao: 'SSP/SP',
    uf: 'SP',
    cidade: 'Santos',
    cidades_atuacao: 'Santos, São Vicente',
    area_atuacao: 'Residencial',
    documento: 'documento-com-foto.pdf'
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
      let valor = ficticios[campo.id];
      if (campo.tipo === 'aceite') valor = true;
      if (campo.id === 'nome_completo') valor = C.completarNome(d.nome_completo, valor);
      if (campo.id === 'cpf') valor = cpfLivre();
      if (campo.id === 'whatsapp') valor = API.whatsappTeste();
      if (campo.tipo === 'upload') (d.anexos ||= {})[campo.id] = 'exemplo';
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
    if (tela === 'correcao') {
      UI.correcaoPreencher(correcao(meu()));
      salvarR();
      return LS.render();
    }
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
      return tela === 'criar-conta' || tela === 'correcao' || tela.startsWith('cadastro-') || (tela === 'resumo' && !meu());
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
