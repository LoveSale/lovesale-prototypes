/* Locatários · páginas (PDF "Cadastro do locatário", versão de 01/01/2027). Regras em lib/api/locatarios.js.
   Locatário: link (P5) › criar login › cadastro de uma tela (P1) › enviar. Com pergunta em aberto: P7 (#/incompleto) › só o que falta (#/completar).
   Equipe com a conta logada na própria área: #/meus (corretor) e #/lider (líder), com as telas de grade.js (P2, P3, P4 e P6). */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const D = window.LocatariosDados;
  const V = window.ValidacaoLocatarios;
  const API = window.ApiLocatarios;
  const G = window.LocatariosGrade;
  const A = API.acoes;
  const S = D.ST;
  const st = API.st;
  const MOD = LS.modulos.obter('locatarios');
  const PAPEL_DA_ROTA = { meus: 'corretor', lider: 'lider' };
  LS.iniciarEntrada(st);

  // ---------- sessão e rascunho ----------
  const sessao = () => st.ler('sessao', {}) || {};
  const meu = () => API.obter(sessao().reg);
  const rascunhos = () => st.ler('rascunhos', {}) || {};
  const novo = () => ({ d: { email: sessao().email || '' }, etapa: 0, erros: {}, origem: {}, abertas: null, tudo: false });
  let R = { ...novo(), ...rascunhos()[sessao().email] };
  let erroConta = {};
  let erroLogin = '';
  const salvar = () => {
    if (!sessao().email) return;
    st.gravar('rascunhos', { ...rascunhos(), [sessao().email]: R });
  };
  const pendente = r => !!r && (!!r.falta || API.abertas(r).length > 0);
  // P7: respostas já enviadas e só as perguntas em aberto na tela. Falta informações sem pergunta em aberto mostra o cadastro todo.
  function prepararCompletar(r) {
    const marca = r.falta?.em || 'envio-' + r.hist.length;
    if (R.completando === marca) return;
    const abertas = API.abertas(r);
    R = { ...novo(), d: { ...r.d }, abertas, completando: marca, tudo: !abertas.length };
    salvar();
  }
  const camposDaTela = r => (r && !R.tudo ? V.doPedido(R.abertas || []) : D.CAMPOS);

  // ---------- moldura ----------
  const mensagens = r => API.mensagens().filter(m => m.para === 'Locatário' && m.reg === r.id);
  const TM = UI.mensagensDaRole({ papel: 'locatarios', nome: API.nome, mensagens });
  function topo(titulo, rota) {
    const r = meu();
    const base = { titulo, trilha: 'Locatários · Cadastro' };
    if (!sessao().email) return UI.topo(base);
    return UI.topo({ ...base, conta: r ? UI.menuAcompanhamento({
      nome: API.nome(r), papel: 'Locatário · ' + r.id, naoLidas: TM.naoLidas(r), rota, mensagens: 'todas-mensagens', area: true
    }) : TM.contaPreenchendo(rota || 'cadastro') });
  }
  function pagina(titulo, miolo, rota = '') {
    LS.app._tela = { id: rota || LS.rota() || 'convite', nome: titulo };
    return '<div class="principal cheia">' + topo(titulo, rota) + miolo + '</div>';
  }
  const main = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  // Mensagem da tela: a assinatura faz parte do texto, antes do botão. Embaixo do cartão, de quem é e para quem vai.
  const carta = ({ m, act, botao, de, para, extra = '' }) => UI.paginaMensagemCadastro({
    conteudo: LS.mensagemHTML({
      titulo: m.titulo, texto: m.texto, destaque: m.destaque, codigo: m.codigo, botao: '', tela: true, rodape: { esquerda: 'CADASTRO DO LOCATÁRIO' },
      acoesHTML: '<button type="button" class="lsm-carta-btn" data-act="' + act + '">👉 ' + esc(botao) + '</button>' + extra
    }) + '<p class="lsm-carta-de"><b>De:</b> ' + esc(de) + ' <b>Para:</b> ' + esc(para) + '</p>'
  });

  // ---------- P5 · entrada ----------
  const parametro = nome => new URLSearchParams(location.search).get(nome) || '';
  const linkAberto = () => API.linkPorId(parametro('link'));
  function telaConvite() {
    const nome = linkAberto()?.nome || '';
    return carta({
      m: API.textoConvite(nome), act: 'bv-criar', botao: 'FAZER MEU CADASTRO',
      de: 'REDE LOVE SALE (automático)', para: 'LOCATÁRIO' + (nome ? ' — ' + nome : ''),
      extra: '<p class="lsm-carta-link"><button type="button" class="link" data-act="entrar">Já tenho cadastro</button></p>'
    });
  }

  // ---------- P1 · cadastro, e P7 · só as perguntas em aberto ----------
  function telaCadastro(r) {
    const nErros = Object.keys(R.erros).length;
    C.definir([...D.CAMPOS, ...D.ACEITES]);
    C.ligar(() => R.d, mudouCampo);
    if (r) return telaAbertas(r, nErros);
    const i = R.etapa;
    const ultima = i === D.etapas.length - 1;
    const bloqueio = Object.keys(V.perguntas(R.d)).length ? 'Preencha o WhatsApp e confira as respostas para abrir os termos.' : '';
    const etapas = D.etapas.map((e, k) => ({
      nome: e.nome, msg: bloqueio, estado: k === i ? 'atual' : V.completa(k, R.d) ? 'ok' : k && bloqueio ? 'bloq' : ''
    }));
    return main(UI.progresso({ etapas, atual: i, pct: preenchido() }) + UI.formEtapa({
      n: i + 1, total: etapas.length, titulo: D.etapas[i].titulo, nErros,
      corpo: C.secaoNumerada({ ...D.SECOES[i], titulo: '' }, R.d, R.erros),
      ...(ultima ? { avancar: 'Enviar cadastro', actAvancar: 'loc-enviar' } : {})
    }));
  }
  function preenchido() {
    const campos = V.campos().filter(f => C.visivel(f, R.d));
    return Math.round(campos.filter(f => !LS.vazio(R.d[f.id]) && R.d[f.id] !== false).length / campos.length * 100);
  }
  // P7 · só as perguntas em aberto, sem etapas.
  function telaAbertas(r, nErros) {
    const aviso = r.falta
      ? '<div class="aviso"><b>Falta informações</b><br>' + esc(r.falta.texto).replace(/\n/g, '<br>') + '</div>'
      : '<div class="aviso">Responda somente as perguntas em aberto e envie novamente.</div>';
    // Devolvido pela equipe: a correção pode ser em uma resposta que já estava preenchida.
    const verTudo = r.falta && !R.tudo ? '<button type="button" class="btn contorno" data-act="loc-tudo">Corrigir outra resposta</button>' : '';
    return main(C.cartaoForm('Cadastro do locatário', aviso +
      (nErros ? '<div class="erro-geral" role="alert">' + (nErros === 1 ? 'Falta 1 item' : 'Faltam ' + nErros + ' itens') + ' para enviar. Veja os campos em vermelho.</div>' : '') +
      C.secaoNumerada({ campos: camposDaTela(r) }, R.d, R.erros) +
      '<div class="rodape"><button type="button" class="btn contorno" data-act="loc-voltar">← Voltar</button><div class="linha">' + verTudo +
      '<button type="button" class="btn verm" data-act="loc-enviar">Enviar cadastro</button></div></div>'));
  }
  function irEtapa(i) {
    R.etapa = i;
    salvar();
    LS.ir('cadastro/' + D.etapas[i].slug);
  }
  LS.acao('etapa', el => {
    R.erros = {};
    irEtapa(+el.dataset.i);
  });
  LS.acao('voltar-etapa', () => {
    R.erros = {};
    if (!R.etapa) return LS.voltar();
    irEtapa(R.etapa - 1);
  });
  const contatoErrado = async (d, id) => (LS.sincroniaCadastros?.disponivel() ? API.verificarContato(d, id) : API.errosContato(d, id));
  LS.acao('avancar', async () => {
    const d = respostas();
    R.erros = { ...await contatoErrado(d), ...V.perguntas(d, { usado: cpf => API.usado(cpf) }) };
    if (!Object.keys(R.erros).length) return irEtapa(1);
    salvar();
    LS.render();
    campoQueFalta();
  });
  let cidadeAnterior = R.d.cidade_busca;
  function mudouCampo(id, redesenhar) {
    if (id === 'cidade_busca' && R.d.cidade_busca !== cidadeAnterior) R.d.bairros_busca = [];
    cidadeAnterior = R.d.cidade_busca;
    delete R.erros[id];
    salvar();
    if (!redesenhar) return;
    LS.render();
    // Escolheu Outros? ou Outro: o cursor já vai para a linha de escrever.
    const f = D.CAMPOS.find(x => x.id === id);
    const linha = Object.entries(f?.escreve || {}).find(([o, alvo]) => [].concat(R.d[id] || []).includes(o) && !R.d[alvo])?.[1];
    if (linha) document.querySelector('[data-f="' + linha + '"]')?.focus({ preventScroll: true });
  }
  const campoQueFalta = () => document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
  // Pergunta que não aparece para a resposta atual não vai junto (ex.: quais animais, depois de trocar para Não).
  const respostas = () => {
    const d = { ...R.d };
    for (const f of D.CAMPOS) if (!C.visivel(f, d)) delete d[f.id];
    return d;
  };
  LS.acao('loc-enviar', async () => {
    const r = meu();
    if (r && !pendente(r)) return LS.ir('area');
    const d = respostas();
    R.erros = V.envio(d, { usado: cpf => API.usado(cpf, r?.id), campos: camposDaTela(r) });
    R.erros = { ...await contatoErrado(d, r?.id), ...R.erros };
    const ret = Object.keys(R.erros).length ? null : r ? A.completar(r.id, d) : A.enviar(d, R.origem);
    if (!ret?.ok) {
      // Resposta errada na etapa das perguntas: volta para ela, com o campo em vermelho.
      const naPrimeira = !r && D.CAMPOS.some(f => R.erros[f.id]);
      if (naPrimeira && R.etapa) irEtapa(0);
      salvar();
      LS.render();
      if (ret) LS.toast(ret.erro);
      return campoQueFalta();
    }
    st.gravar('sessao', { email: sessao().email, reg: ret.id });
    R = { ...novo(), d: { ...ret.r.d } };
    salvar();
    LS.concluirTelas(rota => /^(cadastro|completar|incompleto)/.test(rota));
    if (!ret.completo) return LS.ir('incompleto');
    UI.abrirAreaCadastro({ nome: API.nome(ret.r), codigo: ret.id, avisoTexto: 'Vamos enviar os imóveis compatíveis com o seu pedido para o seu e-mail ou zap.' });
  });
  LS.acao('loc-tudo', () => {
    R.tudo = true;
    salvar();
    LS.render();
  });
  LS.acao('loc-voltar', () => LS.voltar());
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('loc-completar', () => LS.ir('completar'));
  LS.acao('loc-termo', el => LS.termos.abrir('locatarios', el.dataset.v));

  const telaIncompleto = r => {
    const equipe = API.assinatura(r);
    const m = API.mensagemIncompleto(r);
    return carta({
      m: { ...m, texto: m.texto + (r.falta ? '\n\nMotivo: ' + r.falta.texto : '') }, act: 'loc-completar', botao: 'COMPLETAR MEU CADASTRO', para: 'LOCATÁRIO — ' + API.nome(r),
      de: equipe === 'Equipe Love Sale' ? 'REDE LOVE SALE' : equipe.replace(/^(\S+) /, (t, papel) => papel.toUpperCase() + ' — ')
    });
  };

  // ---------- depois do envio ----------
  const resumo = r => D.SECOES.map((s, i) => UI.resumoBloco({
    i, total: D.SECOES.length, titulo: s.titulo.replace(/^\d · /, ''), d: r.d, campos: s.campos.filter(f => C.visivel(f, r.d)), ok: true, editar: false
  })).join('');
  const area = r => UI.areaTrabalho({
    usuario: API.nome(r), cargo: 'Locatário', antes: TM.cartoes(r), mensagens: false,
    aviso: pendente(r)
      ? '<div class="aviso aviso-cadastro" role="status"><div><strong>Cadastro incompleto</strong><p>Responda as perguntas em aberto e envie novamente. ' +
        '<button type="button" class="link" data-act="loc-completar">COMPLETAR MEU CADASTRO</button></p></div></div>'
      : UI.cadastroEmAnalise({ codigo: r.id, titulo: 'Cadastro recebido', texto: 'Vamos enviar os imóveis compatíveis com o seu pedido para o seu e-mail ou zap.' })
  });

  // ---------- corretor e líder ----------
  function telaEquipe(rota) {
    const [inicio, ...resto] = rota.split('/');
    const papel = PAPEL_DA_ROTA[inicio];
    const perfil = API.logado(papel);
    const rotulo = papel === 'lider' ? 'líder de vendas' : 'corretor de vendas';
    const modulo = LS.modulos.obter(papel === 'lider' ? 'lideres' : 'corretores');
    const montar = (t, html) => {
      LS.app._tela = { id: t.id, nome: t.titulo };
      return '<div class="principal cheia">' + UI.topo({
        titulo: t.titulo, trilha: 'Início › Área de trabalho › Locatários' + (t.trilha ? ' › ' + t.trilha : ''),
        voltar: t.voltar ? '#/' + inicio + (t.voltar === 'ficha' ? '/ficha/' + t.reg : '') : undefined,
        rotuloVoltar: t.voltar === 'ficha' ? 'Ficha' : t.voltar ? 'Novo locatário' : undefined
      }) + '<main class="conteudo pagina-grade g-1-botao">' + html + '</main></div>';
    };
    if (!perfil) {
      return montar({ id: 'loc-sem-conta', titulo: 'Locatários' }, '<div class="card"><div class="aviso azulbox" role="note">Entre na sua conta de ' + rotulo +
        ' para ver os seus locatários.</div><p class="mp"><a class="btn azul" href="' + esc(LS.raiz + modulo.caminho + '#/area') + '">Ir para a área de trabalho</a></p></div>');
    }
    const t = G.tela({ perfil, rota: resto.join('/') });
    if (t) return montar(t, t.html);
    return montar({ id: 'loc-nao-encontrado', titulo: 'Cadastro não encontrado', voltar: 'grid' },
      '<div class="card"><div class="errbox" role="alert">Não existe locatário com esse código entre os seus.</div></div>');
  }
  UI.ligarBusca(texto => {
    if (PAPEL_DA_ROTA[LS.rota().split('/')[0]]) G.buscar(texto);
  });

  // ---------- rotas ----------
  LS.telasDePassagem.push(rota => rota === 'incompleto' || (['', 'convite'].includes(rota) && !sessao().email));
  function tela(rota) {
    if (PAPEL_DA_ROTA[rota.split('/')[0]]) return telaEquipe(rota);
    if (rota === 'analise-credito') {
      return pagina('Locatários · Análise de crédito', main('<div class="card form"><h2>Locatários · Análise de crédito</h2><p class="mp">Em construção.</p></div>'), rota);
    }
    if (!sessao().email) {
      if (rota === 'criar-conta') {
        return pagina('Criar conta', UI.criarConta({ tag: 'CADASTRO DO LOCATÁRIO', titulo: 'Crie o seu login', texto: 'Depois do login, você entra direto no cadastro.',
          aviso: ['Cadastro do locatário', 'Use o seu e-mail e crie uma senha.'], erros: erroConta, email: parametro('email') }));
      }
      if (rota === 'entrar') return pagina('Entrar', UI.entrar({ erro: erroLogin }));
      return pagina('Cadastro de locatário', telaConvite(), 'convite');
    }
    const r = meu();
    const tm = TM.tela(rota, r);
    if (tm) return pagina(tm.titulo, tm.html, tm.id);
    if (!r) {
      const i = D.etapas.findIndex(e => rota === 'cadastro/' + e.slug);
      if (i >= 0) R.etapa = i;
      // Os termos só abrem com as perguntas certas, também pelo endereço.
      if (R.etapa && Object.keys(V.perguntas(R.d)).length) R.etapa = 0;
      return pagina('Cadastro do locatário', telaCadastro(null), 'cadastro-' + D.etapas[R.etapa].slug);
    }
    if (pendente(r) && rota === 'incompleto') return pagina('Cadastro incompleto', telaIncompleto(r), rota);
    if (pendente(r) && rota === 'completar') {
      prepararCompletar(r);
      return pagina('Cadastro do locatário', telaCadastro(r), 'cadastro-completar');
    }
    if (rota === 'ver-cadastro') {
      return pagina('Meu cadastro', main(UI.statusbox(r.status, D.cor(r.status)) + UI.fichaCadastro({ codigo: r.id, corpo: resumo(r), atalhos: D.ATALHOS, etapas: D.SECOES })), rota);
    }
    return pagina('Minha área', area(r), 'area');
  }

  // ---------- conta ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('aceitar-convite', async () => {
    const valor = id => document.getElementById(id).value;
    const email = valor('c_email').trim().toLowerCase();
    const senha = valor('c_senha');
    erroConta = {};
    if (!LS.valido.email(email) || await API.verificarEmailCadastro(email)) erroConta.c_email = 'Informe um e-mail válido ainda não cadastrado.';
    if (senha.length < 8) erroConta.c_senha = 'Use pelo menos 8 caracteres.';
    if (senha !== valor('c_senha2')) erroConta.c_senha2 = 'As senhas precisam ser iguais.';
    if (Object.keys(erroConta).length) return LS.render();
    await API.criarConta(email, senha);
    st.gravar('sessao', { email });
    // O nome e o zap que o corretor digitou no link já vêm preenchidos.
    const link = linkAberto();
    R = { ...novo(), origem: { link: link?.id || '', ref: LS.convite.lerRef('locatarios') } };
    if (link) Object.assign(R.d, { nome_completo: link.nome, whatsapp: link.whatsapp });
    salvar();
    LS.ir('cadastro');
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim().toLowerCase();
    const ret = await API.entrar(email, document.getElementById('l_senha').value);
    if (!ret.ok) {
      erroLogin = ret.erro;
      return LS.render();
    }
    const r = API.lista().find(x => x.d.email === email);
    st.gravar('sessao', { email, reg: r?.id });
    R = { ...novo(), ...rascunhos()[email] };
    LS.ir(!r ? 'cadastro' : pendente(r) ? 'incompleto' : 'area');
  });
  LS.acao('sair', () => {
    salvar();
    st.gravar('sessao', {});
    R = novo();
    LS.irHome();
  });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Cadastro do locatário', secoes: D.TUTORIAL }));

  // ---------- botões do protótipo ----------
  const noFormulario = () => !!document.querySelector('.card.form .fnum');
  function preencher() {
    if (!window.LS_PROTOTIPO) return;
    if (LS.rota() === 'criar-conta') {
      for (const [id, v] of [['c_email', 'locatario-' + Date.now() + '@example.invalid'], ['c_senha', 'TesteLocatario123!'], ['c_senha2', 'TesteLocatario123!']]) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = v;
      }
      return;
    }
    if (!noFormulario()) return;
    const ex = API.exemplo(1 + API.lista().length);
    ex.whatsapp = API.whatsappTeste();
    let n = 0;
    do {
      ex.cpf = LS.cpfTeste(478639000 + n++);
    } while (API.usado(LS.dig(ex.cpf), meu()?.id));
    // Cidade já escolhida: os bairros do exemplo precisam ser dela.
    if (R.d.cidade_busca && R.d.cidade_busca !== ex.cidade_busca) ex.bairros_busca = [D.QUALQUER_BAIRRO];
    for (const f of meu() ? camposDaTela(meu()) : D.SECOES[R.etapa].campos) {
      if (!C.visivel(f, R.d) || C.travado(f, R.d) || !C.precisaPreencher(f, R.d)) continue;
      R.d[f.id] = f.id === 'nome_completo' ? C.completarNome(R.d[f.id], ex[f.id]) : ex[f.id] !== undefined ? ex[f.id] : C.valorPadrao(f, R.d);
    }
    cidadeAnterior = R.d.cidade_busca;
    R.erros = {};
    salvar();
    LS.render();
    LS.toast('Campos vazios preenchidos com dados fictícios.');
  }
  LS.app = {
    modulo: MOD,
    render: rota => tela(rota || ''),
    tela() {
      return this._tela || { id: 'convite', nome: 'Locatários' };
    },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () => LS.rota() === 'criar-conta' || noFormulario(),
    preencher,
    reiniciar() {
      salvar();
      st.gravar('sessao', {});
      R = novo();
      LS.ir('convite');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens, naArea: true });
  // Outra aba gravou (o locatário enviou, a equipe devolveu): a tela da equipe se atualiza na hora.
  st.aoAlterarEmOutraAba?.(['cadastros'], () => {
    if (PAPEL_DA_ROTA[LS.rota().split('/')[0]] && !document.activeElement?.matches?.('input, textarea')) LS.render();
  });
  document.addEventListener('DOMContentLoaded', () => LS.render());
})();
