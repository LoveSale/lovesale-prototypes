/* Starter · telas do usuário, montadas só com peças do kit (LS.ui e LS.campos).
   Fluxo: convite → criar conta → 2 etapas → resumo com aceite → ENVIAR CADASTRO (gera o código)
     → cartão de espera e acompanhamento → (ADM aprova, pede ajuste ou recusa) → área mínima ou correção.
   As regras ficam em lib/api/<modulo>.js (API.acoes). A visão da ADM fica em dashboard-adm/modulos/<modulo>.js.
   Rotas: #/ · #/criar-conta · #/entrar · #/cadastro/<etapa> · #/resumo · #/acompanhamento · #/correcao · #/mensagens */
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

  // ---------- estado: sessão do usuário do módulo e rascunho (salvo a cada mudança) ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const vazio = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = st.ler('rascunho', vazio());
  const salvarR = () => st.gravar('rascunho', R);
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { erroConta: {}, erroLogin: '', msgCat: 'TODAS' };
  const docUsado = cpf => API.docUsado(cpf, meu()?.id);

  // O e-mail de login vem da conta e fica travado no formulário.
  const sincronizar = d => {
    d.email = sessao().email || d.email;
  };
  const todosCampos = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat(D.aceitesEnvio);
  C.definir(todosCampos);
  C.ligar(() => R.d, (id, redesenhar) => {
    if (id) delete R.erros[id];
    sincronizar(R.d);
    salvarR();
    if (redesenhar) LS.render();
  });

  // ---------- progresso ----------
  const pct = d => {
    const req = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos))
      .filter(campo => C.visivel(campo, d) && C.obrig(campo) && !campo.travado);
    const ok = req.filter(campo => !LS.vazio(d[campo.id])).length;
    return Math.min(99, Math.round(ok / Math.max(1, req.length) * 99));
  };
  const estadosEtapas = (d, atual) => D.etapas.map((e, i) => ({
    nome: e.nome,
    estado: i === atual ? 'atual' : V.completa(i, d, docUsado) ? 'ok' : ''
  }));

  // ---------- cabeçalho e moldura ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'usuario' && r && m.reg === r.id);
  const topo = (titulo, trilha, rotaAtiva = '') => {
    const r = meu();
    const conta = r ? UI.menuAcompanhamento({
      nome: r.d.nome_completo,
      papel: PAPEL + ' · ' + r.id,
      naoLidas: msgsUsuario(r).filter(m => !m.lida).length,
      rota: rotaAtiva,
      acompanhamento: 'acompanhamento'
    }) : '';
    return UI.topo({ titulo, trilha, conta });
  };
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' +
    html + '</div></main>';

  // ---------- roteador das telas do usuário: devolve [id, nome, html] ----------
  function telaUsuario(rota) {
    const s = sessao();
    const r = meu();
    if (!s.email) return telaEntrada(rota);
    if (!r) {
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumo()];
      abrirEtapaDaRota(rota);
      return ['cadastro-' + D.etapas[R.etapa].slug, 'Cadastro · ' + D.etapas[R.etapa].nome, telaEtapa()];
    }
    if (rota === 'mensagens') return ['mensagens', 'Mensagens', telaMensagens()];
    if (r.status === ST.AJUSTE) {
      if (/^cadastro\//.test(rota)) {
        abrirEtapaDaRota(rota);
        return ['cadastro-' + D.etapas[R.etapa].slug, 'Corrigir · ' + D.etapas[R.etapa].nome, telaEtapa()];
      }
      return ['correcao', 'Corrigir cadastro', telaCorrecao()];
    }
    if (r.status === ST.ATIVO) return ['area', 'Área de trabalho', telaArea()];
    if (rota === 'acompanhamento' || r.status === ST.RECUSADO) {
      return ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento()];
    }
    return ['enviado', 'Cadastro enviado', telaEnviado()];
  }

  function abrirEtapaDaRota(rota) {
    const m = /^cadastro\/(.+)$/.exec(rota);
    const i = m ? D.etapas.findIndex(e => e.slug === m[1]) : -1;
    if (i >= 0) R.etapa = i;
  }

  // ---------- entrada: convite, criar conta e entrar ----------
  function telaEntrada(rota) {
    const trilha = 'Rede Love Sale · ' + MOD.nome;
    if (rota === 'criar-conta') {
      return ['criar-conta', 'Criar conta', pagina(UI.topo({ titulo: 'Criar conta · ' + MOD.nome, trilha }), UI.criarConta({
        tag: 'CADASTRO ABERTO',
        aviso: ['Cadastro aberto pelo site', 'Use um e-mail que você acessa: ele será o seu login.'],
        texto: 'Faça parte da <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro.',
        erros: mem.erroConta
      }))];
    }
    if (rota === 'entrar') {
      return ['entrar', 'Entrar', pagina(UI.topo({ titulo: 'Entrar · ' + MOD.nome, trilha }), UI.entrar({ erro: mem.erroLogin }))];
    }
    return ['convite', 'Convite', pagina(UI.topo({ titulo: MOD.nome, trilha }), UI.boasVindas({
      tag: 'CADASTRO ABERTO',
      titulo: 'Que bom ter você aqui!',
      texto: 'Crie a sua conta para começar. São ' + N + ' etapas e tudo fica salvo enquanto você preenche.',
      passos: [['Crie sua conta', 'e preencha as ' + N + ' etapas'], ['A equipe confere', 'dados e documento'], ['Cadastro aprovado', 'e você entra na rede']],
      entrar: 'Se você já tem cadastro,'
    }))];
  }

  // ---------- etapa do cadastro ----------
  function telaEtapa() {
    const r = meu();
    const i = R.etapa;
    const e = D.etapas[i];
    sincronizar(R.d);
    const ultimo = i === N - 1;
    let avancar = ultimo ? 'Salvar e ver resumo →' : 'Salvar e continuar →';
    if (R.voltaResumo) avancar = 'Salvar e voltar ao resumo';
    if (r) avancar = 'Salvar e voltar à correção';
    const status = r ? UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, 'Ajuste pedido: ' + r.ajuste.motivo) : '';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N),
      colMain(UI.progresso({ etapas: estadosEtapas(R.d, i), atual: i, pct: pct(R.d) }) + status +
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
  LS.acao('avancar', () => {
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, docUsado);
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (meu()) return LS.ir('correcao');
    if (R.voltaResumo || R.etapa === N - 1) {
      R.voltaResumo = false;
      salvarR();
      LS.ir('resumo');
      return;
    }
    irEtapa(R.etapa + 1);
  });

  // ---------- resumo e envio ----------
  const blocosResumo = editar => D.etapas.map((e, i) => UI.resumoBloco({
    i,
    total: N,
    titulo: e.titulo,
    d: R.d,
    ok: V.completa(i, R.d, docUsado),
    editar,
    campos: e.secoes.flatMap(s => s.campos).filter(campo => C.visivel(campo, R.d) && campo.tipo !== 'aceite')
  })).join('');
  const aceitesHTML = () => C.secao({
    titulo: 'AUTORIZAÇÃO PARA O ENVIO',
    sub: 'Leia e marque a autorização obrigatória.',
    campos: D.aceitesEnvio
  }, R.d, R.errosAceite || {});

  function telaResumo() {
    sincronizar(R.d);
    const pronto = D.etapas.every((_, i) => V.completa(i, R.d, docUsado)) && !Object.keys(V.aceites(R.d)).length;
    const bloqueio = pronto ? '' : ' disabled title="Complete as etapas e marque a autorização"';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Resumo'),
      colMain(UI.progresso({ etapas: estadosEtapas(R.d, -1), atual: N - 1, pct: pct(R.d) }) +
        '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
        '<p>Confira tudo. Se precisar, clique em EDITAR no bloco que quer mudar.</p></div><span class="pill">Resumo</span></div>' +
        blocosResumo(true) + aceitesHTML() +
        '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha">' +
        '<button class="btn verm grande" data-act="enviar-cadastro"' + bloqueio + '>ENVIAR CADASTRO</button></div></div></div>'));
  }
  LS.acao('rs-editar', el => {
    R.voltaResumo = true;
    irEtapa(+el.dataset.i);
  });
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
      return;
    }
    LS.confirmar({
      titulo: 'Enviar cadastro',
      texto: 'Enviar o cadastro para a conferência da equipe Love Sale? Depois do envio, você só altera o que a equipe pedir.',
      sim: 'Enviar cadastro',
      fn: () => {
        const id = API.acoes.enviarCadastro(R.d);
        gravarSessao({ ...sessao(), reg: id });
        R = vazio();
        salvarR();
        LS.ir('enviado');
      }
    });
  });

  // ---------- espera, acompanhamento, correção e área ----------
  function telaEnviado() {
    const r = meu();
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro enviado'), UI.espera({
      nome: LS.primeiroNome(r.d.nome_completo),
      codigo: r.id,
      titulo: 'Parabéns! Cadastro enviado.',
      status: D.STATUS[r.status].txt,
      statusCor: D.STATUS[r.status].cor,
      avisoTitulo: 'Acompanhe a conferência',
      avisoTexto: 'Use "Acompanhar cadastro" no menu da conta. Você pode sair e voltar com seu e-mail e senha.'
    }));
  }

  function telaAcompanhamento() {
    const r = meu();
    const status = D.STATUS[r.status];
    const motivo = r.recusa ? 'Motivo: ' + r.recusa.motivo : '';
    const historico = '<ul class="hist">' + r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Acompanhamento', 'acompanhamento'),
      colMain(UI.statusbox(status.txt, status.cor, motivo) +
        '<div class="card"><h3>Acompanhamento do cadastro</h3><p class="mp">Protocolo <b>' + esc(r.id) + '</b> · enviado em ' +
        esc(r.criado) + '.</p>' + historico + '</div>'));
  }

  function telaCorrecao() {
    const r = meu();
    // O rascunho da correção parte dos dados já enviados.
    if (R.reg !== r.id) {
      R = { ...vazio(), d: { ...r.d }, reg: r.id };
      salvarR();
    }
    const pronto = D.etapas.every((_, i) => V.completa(i, R.d, docUsado));
    return pagina(topo('Corrigir cadastro', 'Início · Correção solicitada', 'acompanhamento'),
      colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, 'Ajuste pedido: ' + r.ajuste.motivo) +
        '<div class="card form"><div class="form-top"><div><h2>Corrija e reenvie</h2>' +
        '<p>Clique em EDITAR no bloco indicado, corrija e reenvie o cadastro.</p></div><span class="pill">' + esc(r.id) + '</span></div>' +
        blocosResumo(true) +
        '<div class="rodape"><span class="salvo">✓ Correção salva automaticamente</span><div class="linha">' +
        '<button class="btn verm grande" data-act="reenviar"' + (pronto ? '' : ' disabled') + '>REENVIAR CADASTRO</button></div></div></div>'));
  }
  LS.acao('reenviar', () => {
    const r = meu();
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro corrigido para a conferência da equipe Love Sale?',
      sim: 'Reenviar cadastro',
      fn: () => {
        const res = API.acoes.reenviar(r.id, R.d);
        if (!res.ok) {
          LS.toast(res.erro);
          return false;
        }
        R = vazio();
        salvarR();
        LS.ir('enviado');
      }
    });
  });

  function telaArea() {
    const r = meu();
    return pagina(topo('Área de trabalho · ' + MOD.nome, 'Início · Área de trabalho'),
      colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) +
        '<div class="card hero"><div><div class="kicker">ÁREA DE TRABALHO</div><h2>Olá, ' + esc(LS.primeiroNome(r.d.nome_completo)) +
        '!</h2><p>Seu cadastro foi aprovado. A área de trabalho real é feita por outra equipe.</p></div></div>'));
  }

  function telaMensagens() {
    const r = meu();
    const itens = msgsUsuario(r);
    if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'usuario' && m.reg === r.id);
    return pagina(topo('Minhas mensagens', 'Início · Mensagens', 'mensagens'), '<main class="conteudo">' + UI.mensagens({
      categorias: ['CADASTRO', 'AVISOS'],
      ativa: mem.msgCat,
      itens,
      vazioTexto: 'As mensagens da equipe Love Sale aparecem aqui.'
    }) + '</main>');
  }
  LS.acao('msg-cat', el => {
    mem.msgCat = el.dataset.v;
    LS.render();
  });

  // ---------- conta do módulo (só hash da senha, via LS.criarApi) ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim();
    const senha = document.getElementById('c_senha').value;
    const repetida = document.getElementById('c_senha2').value;
    const e = {};
    if (!LS.valido.email(email)) e.c_email = 'Informe um e-mail válido.';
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
    salvarR();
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
    LS.ir('');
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
    telefone: '(13) 90000-0004',
    cidade: 'Santos',
    uf: 'SP',
    area_atuacao: 'Residencial',
    documento: 'documento-com-foto.pdf',
    declaracao: true
  };
  function preencher() {
    if (LS.rota() === 'criar-conta') {
      const valores = [['c_email', 'teste-' + Date.now() + '@example.invalid'], ['c_senha', 'LoveSaleTeste123!'], ['c_senha2', 'LoveSaleTeste123!']];
      valores.forEach(([id, valor]) => {
        const campo = document.getElementById(id);
        if (campo && !campo.value) campo.value = valor;
      });
      LS.toast('Dados fictícios preenchidos. Confira e clique em criar.');
      return;
    }
    if (LS.rota() === 'resumo') {
      D.aceitesEnvio.forEach(campo => {
        R.d[campo.id] = true;
      });
      R.errosAceite = {};
      salvarR();
      LS.render();
      return;
    }
    const d = R.d;
    let n = 0;
    for (const campo of V.campos(R.etapa)) {
      if (!C.visivel(campo, d) || campo.travado || !LS.vazio(d[campo.id])) continue;
      let valor = ficticios[campo.id];
      if (campo.id === 'cpf') {
        let k = 0;
        do {
          valor = API.cpfTeste(552300000 + k);
          k++;
        } while (docUsado(LS.dig(valor)) && k < 500);
      }
      d[campo.id] = valor;
      n++;
    }
    sincronizar(d);
    R.erros = {};
    salvarR();
    LS.render();
    LS.toast(n ? 'Etapa preenchida com dados fictícios. Confira e avance.' : 'Esta etapa já estava preenchida.');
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
      const rota = LS.rota();
      if (rota === 'criar-conta') return true;
      if (!sessao().email) return false;
      const r = meu();
      return !r ? rota === 'resumo' || /^cadastro\//.test(rota) || !rota : r.status === ST.AJUSTE && /^cadastro\//.test(rota);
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
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
