/* Despachante Imobiliário · telas do usuário, montadas só com peças do kit (LS.ui e LS.campos).
   Fluxo: criar conta (o código nasce aqui) → 6 cadastros → resumo com termos → ENVIAR CADASTRO → PARABÉNS → área de trabalho.
     DESEJA INDICAR? aparece antes do cadastro 5 e CADASTRO NÃO OBRIGATÓRIO antes do cadastro 6 (conta bancária e Pix).
   As regras ficam em lib/api/despachantes.js (API.acoes). A visão da ADM fica em dashboard-adm/modulos/despachantes.js.
   Rotas: #/ · #/criar-conta · #/entrar · #/cadastro/<etapa> · #/indicar · #/resumo · #/area · #/meu-grid · #/ver-cadastro
     · #/atualizar · #/atualizar/<etapa> · #/correcao · #/acompanhamento · #/documentos · #/contrato · #/todas-mensagens · #/suporte */
(() => {
  'use strict';

  const D = window.DespachantesDados;
  const V = window.ValidacaoDespachantes;
  const API = window.ApiDespachantes;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const st = API.st;
  const ST = D.ST;
  const MOD = LS.modulos.obter('despachantes');
  const N = D.etapas.length;
  const PAPEL = 'Despachante imobiliário';
  const ANALISE = 'O gestor está analisando o seu cadastro. O retorno é em até 48 horas.';
  const PRECOS = 3;
  const INDICACOES = 4;
  const CONTA = 5;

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
  const mem = { erroConta: {}, erroLogin: '', indicacao: {}, errosIndicacao: {}, edicao: null };
  const docUsado = cpf => API.docUsado(cpf, meu()?.id);

  // O e-mail de login vem da conta e fica travado no formulário.
  const sincronizar = d => {
    d.email = sessao().email || d.email;
  };
  const camposDe = e => e.secoes.flatMap(s => s.campos);
  // Onde cada tela guarda o que a pessoa digita: a indicação, a atualização do perfil ou o rascunho do cadastro.
  const formulario = () => {
    if (LS.rota() === 'indicar') return { d: mem.indicacao, erros: mem.errosIndicacao };
    if (mem.edicao && LS.rota() === 'atualizar/' + mem.edicao.slug) return mem.edicao;
    return R;
  };
  C.definir(D.etapas.flatMap(camposDe).concat(D.aceitesEnvio, D.camposIndicacao));
  C.ligar(() => formulario().d, (id, redesenhar, preenchidos = []) => {
    const { erros } = formulario();
    for (const campo of [id, ...preenchidos]) delete erros[campo];
    sincronizar(R.d);
    salvarR();
    if (redesenhar) LS.render();
  });

  const encerrado = r => [ST.RECUSADO, ST.INATIVO].includes(r.status);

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
          area: !encerrado(r)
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
      if (rota === 'indicar') return ['des-indicar', 'Indicar', telaIndicar(null)];
      const i = etapaDaRota(rota);
      if (i >= 0) R.etapa = i;
      return ['cadastro-' + D.etapas[R.etapa].slug, 'Cadastro · ' + D.etapas[R.etapa].nome, telaEtapa()];
    }
    if (encerrado(r)) return ['encerrado', D.STATUS[r.status].txt, telaEncerrado(r)];
    if (r.status === ST.PENDENTE && (['correcao', 'resumo'].includes(rota) || etapaDaRota(rota) >= 0)) return telasCorrecao(rota, r);
    const [tela, slug = ''] = rota.split('/');
    if (tela === 'meu-grid') return ['des-meu-grid', 'Meu grid', telaGrid(r)];
    if (tela === 'ver-cadastro') return ['des-ver-cadastro', 'Meu cadastro', telaVerCadastro(r)];
    if (tela === 'atualizar') return ['des-atualizar', 'Atualizar perfil', telaAtualizar(r, slug)];
    if (tela === 'indicar') return ['des-indicar', 'Indicar', telaIndicar(r)];
    if (tela === 'documentos') return ['des-documentos', 'Meus documentos', telaDocumentos(r)];
    if (tela === 'contrato') return ['des-contrato', 'Meu contrato', telaContrato(r)];
    if (tela === 'acompanhamento') return ['acompanhamento', 'Histórico', telaAcompanhamento(r)];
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
      texto: 'Crie a sua conta para começar. São ' + N + ' cadastros e tudo fica salvo enquanto você preenche.' + ent.selo,
      passos: [
        ['Crie sua conta', 'e preencha os ' + N + ' cadastros'],
        ['O gestor analisa', 'e responde em até 48 horas'],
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
  const irParaErro = () => {
    LS.render();
    document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  // CPF, WhatsApp ou e-mail que já existe na rede: explica e leva ao login.
  const avisarJaCadastrado = erros => {
    if (!Object.values(erros).some(texto => /já está cadastrado/.test(texto))) return;
    LS.modal({
      titulo: 'Já tem cadastro na rede',
      corpo: '<p class="mp">Estes dados já estão em um cadastro da Rede Love Sale. Se o cadastro é seu, entre com o seu e-mail e a sua senha.</p>',
      botoes: [
        { txt: 'Fechar', cls: 'contorno' },
        { txt: 'Ir para o login', cls: 'azul', fn: () => location.assign(LS.raiz + 'app/login/index.html') }
      ]
    });
  };
  // Mensagem do cadastro com dois botões: o "não" à esquerda e o "sim" à direita.
  const perguntar = (id, nao, sim) => {
    const m = D.MENSAGENS.find(x => x.id === id);
    const botao = (cls, v, txt) => '<button type="button" class="btn ' + cls + '" data-act="des-u-resposta" data-v="' + id + ':' + v + '">' + esc(txt) + '</button>';
    UI.mensagemCadastro({
      titulo: m.titulo,
      texto: m.texto,
      codigo: m.codigo,
      botao: false,
      acoesHTML: '<div class="espera-acoes"><div class="linha">' + botao('contorno', 'nao', nao) + botao('azul', 'sim', sim) + '</div></div>'
    });
  };
  const RESPOSTAS = {
    'deseja-indicar:sim': () => LS.ir('indicar'),
    'deseja-indicar:nao': () => irEtapa(INDICACOES),
    'conta-opcional:sim': () => {
      R.d.conta_agora = D.CONTA_SIM;
      irEtapa(CONTA);
    },
    'conta-opcional:nao': () => {
      R.d.conta_agora = D.CONTA_NAO;
      salvarR();
      LS.ir('resumo');
    }
  };
  LS.acao('des-u-resposta', el => UI.continuarMensagemCadastro(RESPOSTAS[el.dataset.v]));
  const irEtapa = i => {
    R.etapa = i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => {
    if (mem.edicao && meu()) {
      mem.edicao = null;
      return LS.ir('ver-cadastro');
    }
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
      irParaErro();
      avisarJaCadastrado(R.erros);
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
    else if (R.etapa === PRECOS && !R.d.indicacoes?.length) perguntar('deseja-indicar', 'NÃO', 'SIM, QUERO INDICAR');
    else if (R.etapa === INDICACOES && R.d.conta_agora !== D.CONTA_SIM) perguntar('conta-opcional', 'NÃO, IREI FAZER NO FUTURO', 'SIM, QUERO CADASTRAR');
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
    if (meu()) {
      mem.edicao = null;
      return LS.ir('atualizar/' + D.etapas[+el.dataset.i].slug);
    }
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
      irParaErro();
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
    const m = D.MENSAGENS.find(x => x.id === 'cadastro-concluido');
    LS.ir('area', () => UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, codigo: m.codigo, destaque: 'CADASTRO ENVIADO · Protocolo ' + r.id, botao: m.acao.rotulo }));
  });

  // ---------- correção focada: só o que a equipe pediu ----------
  const podeCorrigir = (r, i) => r.ajuste.etapas.includes(i);
  function correcao(r) {
    const { motivo, em, etapas } = r.ajuste;
    if (UI.prepararCorrecao(R, r, em + ' · ' + motivo)) salvarR();
    sincronizar(R.d);
    return {
      codigo: r.id,
      status: D.STATUS[r.status].txt,
      motivo,
      d: R.d,
      original: r.d,
      total: N,
      salvas: R.salvas,
      etapas: etapas.map(i => ({ i, titulo: D.etapas[i].titulo, ok: V.completa(i, R.d, docUsado) }))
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
    if (r?.status !== ST.PENDENTE || UI.correcaoPendencias(correcao(r)).length) return;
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

  // ---------- área de trabalho ----------
  const statusTela = r => UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor);
  const avisoArea = r => {
    if (r.status === ST.ANALISE) return UI.cadastroEmAnalise({ codigo: r.id, texto: ANALISE });
    if (r.contrato?.status === 'enviado') {
      return '<div class="aviso"><strong>Contrato para assinar</strong><p>O seu contrato com a Rede Love Sale está pronto. Leia e assine.</p>' +
        '<button type="button" class="btn azul" data-act="ir" data-v="contrato">Abrir meu contrato</button></div>';
    }
    if (r.status !== ST.PENDENTE) return '';
    return '<div class="aviso"><strong>A equipe pediu uma correção</strong><p>' + esc(r.ajuste.motivo) + '</p>' +
      '<button type="button" class="btn azul" data-act="ir" data-v="correcao">Corrigir e reenviar</button></div>';
  };
  function telaArea(r) {
    return pagina(topo('Área de serviço · ' + PAPEL, 'Início · Área de serviço', 'area'), UI.areaTrabalho({
      usuario: r.d.nome_completo,
      cargo: PAPEL,
      // Minhas Mensagens, Ver cadastro e Suporte são cartões daqui; o resto fica no Meu grid (26/12/2026).
      antes: TM.cartoes(r),
      extras: [['meu-grid', 'Meu grid', '🗂️']],
      mensagens: false,
      aviso: avisoArea(r),
      conteudo: statusTela(r)
    }));
  }
  // Tela aberta por um botão da área: título, trilha, conteúdo e a volta para a área.
  const telaInterna = (titulo, html, ativo = 'area') => pagina(topo(titulo, 'Início · Área de serviço · ' + titulo, ativo), colMain(html));
  // ---------- meu grid (P12): a mesma linha da ADM, só com o cadastro da pessoa ----------
  function telaGrid(r) {
    const motivo = b => (b.soPendente && r.status !== ST.PENDENTE ? 'A equipe não pediu correção no seu cadastro. Se pedir, este botão abre o que corrigir.' : '');
    const botoes = D.BOTOES_GRID.map(({ soPendente, ...b }) => UI.gbGrade({ ...b, id: r.id, motivo: motivo({ soPendente }) })).join('');
    const detalhe = [r.d.cidade + '/' + r.d.estado, API.totalServicos(r), 'Conta bancária: ' + (API.temConta(r) ? 'cadastrada' : 'no futuro')].map(esc).join('<br>');
    return pagina(topo('Meu grid', 'Início · Área de serviço · Meu grid', 'area'), '<main class="conteudo"><div class="col-main">' + UI.grade({
      titulo: 'Meu cadastro',
      desc: 'A mesma linha que a equipe Love Sale vê, atualizada na hora.',
      semBusca: true,
      gpadT: MOD.sigla + ' · MEU CADASTRO',
      colunas: ['Despachante', 'Status', 'Ações'],
      linhas: ['<tr>' + UI.codNome({ cod: r.id, nome: r.d.nome_completo, detalhe }) + '<td>' + UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + '</td>' +
        '<td class="acoes">' + botoes + '</td></tr>']
    }) + '</div></main>');
  }
  const abrirSecao = i => document.getElementById('rs-bloco-' + i).scrollIntoView?.({ block: 'start' });
  LS.acao('des-u-servicos', () => LS.ir('ver-cadastro', () => abrirSecao(D.etapas.findIndex(e => e.slug === 'atuacao'))));

  // ---------- quero falar com o líder: WhatsApp, e-mail ou mensagem pelo sistema ----------
  const eu = r => ({ papel: MOD.codigo, reg: r.id, nome: r.d.nome_completo });
  LS.acao('des-u-falar', () => {
    const r = meu();
    const lider = API.contatoLider(r);
    if (!lider) {
      return LS.modal({
        titulo: 'Quero falar com o líder',
        corpo: '<p class="mp">O seu cadastro ainda não tem um líder responsável. Por enquanto, fale com a equipe pelo Suporte.</p>',
        botoes: [{ txt: 'Fechar', cls: 'contorno' }, { txt: 'Abrir o suporte', cls: 'azul', fn: () => LS.ir('suporte') }]
      });
    }
    const texto = 'Olá, ' + LS.primeiroNome(lider.nome) + '! Sou despachante da Rede Love Sale (' + r.id + ') e quero falar com você.';
    const zap = 'https://wa.me/55' + LS.dig(lider.whatsapp) + '?text=' + encodeURIComponent(texto);
    const email = 'mailto:' + lider.email + '?subject=' + encodeURIComponent('Rede Love Sale · ' + r.id) + '&body=' + encodeURIComponent(texto);
    LS.modal({
      titulo: 'Quero falar com o líder',
      corpo: '<p class="mp">O seu líder é <b>' + esc(lider.nome) + '</b>. Como você quer falar?</p><p class="linha">' +
        '<a class="btn verde" href="' + esc(zap) + '" target="_blank" rel="noopener">WhatsApp</a>' +
        (lider.email ? '<a class="btn azul" href="' + esc(email) + '">E-mail</a>' : '') +
        '<button type="button" class="btn azul" data-act="des-u-escrever">Mensagem pelo sistema</button></p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });
  LS.acao('des-u-escrever', () => {
    const r = meu();
    const lider = API.contatoLider(r);
    LS.modal({
      titulo: 'Mensagem para o líder',
      corpo: '<div class="campo"><label for="des-msg">Mensagem para ' + esc(lider.nome) + ' <span class="ast">*</span></label>' +
        '<textarea class="inp" id="des-msg" rows="5" maxlength="' + window.ApiMensagensChat.MAX_TEXTO + '" placeholder="Escreva a mensagem"></textarea></div>',
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Enviar mensagem',
        cls: 'azul',
        fn: caixa => {
          const res = window.ApiMensagensChat.escreverPara(eu(r), { papel: 'lideres', reg: lider.id, nome: lider.nome }, caixa.querySelector('#des-msg').value);
          if (res.erro) {
            LS.toast(res.erro);
            return false;
          }
          LS.ir('todas-mensagens', () => {
            UI.abrirConversa(res.id);
            LS.toast('Mensagem enviada.');
          });
        }
      }]
    });
  });

  // ---------- meu cadastro e atualizar perfil ----------
  const podeAtualizar = (r, slug) => [ST.ANALISE, ST.ATIVO].includes(r.status) && D.ATUALIZAVEIS.includes(slug);
  const blocoCadastro = (r, e) => UI.resumoBloco({
    i: D.etapas.indexOf(e),
    total: N,
    titulo: e.titulo,
    d: r.d,
    editar: podeAtualizar(r, e.slug),
    campos: camposDe(e).filter(campo => C.visivel(campo, r.d) && campo.tipo !== 'info')
  });
  function telaVerCadastro(r) {
    return telaInterna('Meu cadastro', UI.fichaCadastro({
      codigo: r.id,
      corpo: D.etapas.map(e => blocoCadastro(r, e)).join(''),
      atalhos: D.ATALHOS,
      etapas: D.etapas,
      texto: 'Dados que você enviou. Use EDITAR para mudar endereço, serviços ou conta. Para nome, CPF, e-mail e WhatsApp, fale com o suporte.'
    }));
  }
  function telaAtualizar(r, slug) {
    const i = D.etapas.findIndex(e => e.slug === slug);
    if (i < 0 || !podeAtualizar(r, slug)) {
      const partes = D.etapas.filter(e => podeAtualizar(r, e.slug));
      const corpo = partes.length
        ? partes.map(e => blocoCadastro(r, e)).join('')
        : '<div class="aviso">Primeiro corrija o que a equipe pediu e reenvie o cadastro. Depois você pode atualizar os dados.</div>';
      return telaInterna('Atualizar perfil', UI.fichaCadastro({ codigo: r.id, corpo, texto: 'Clique em EDITAR no que mudou. Para nome, CPF, e-mail e WhatsApp, fale com o suporte.' }));
    }
    if (mem.edicao?.slug !== slug) {
      mem.edicao = { slug, d: { ...r.d, ...(slug === 'conta' ? { conta_agora: D.CONTA_SIM } : {}) }, erros: {} };
    }
    const { d, erros } = mem.edicao;
    const e = D.etapas[i];
    return telaInterna(e.titulo, UI.formEtapa({
      n: i + 1,
      total: N,
      titulo: e.titulo,
      sub: e.sub,
      nErros: Object.keys(erros).length,
      actAvancar: 'des-u-atualizar',
      avancar: 'Salvar',
      corpo: C.secoesVisiveis(e.secoes, d).map(s => C.secao(s, d, erros)).join('')
    }));
  }
  LS.acao('des-u-atualizar', () => {
    const { slug, d } = mem.edicao;
    const i = D.etapas.findIndex(e => e.slug === slug);
    mem.edicao.erros = V.etapa(i, d);
    if (Object.keys(mem.edicao.erros).length) return irParaErro();
    const res = API.acoes.atualizar(meu().id, slug, d);
    if (!res.ok) return LS.toast(res.erro);
    mem.edicao = null;
    LS.ir('ver-cadastro', () => {
      abrirSecao(i);
      LS.toast('Dados atualizados. A equipe foi avisada.');
    });
  });

  // ---------- indicar ----------
  // Antes do envio, a indicação fica no rascunho e a tela volta para o cadastro 5. Depois, a ADM é avisada na hora.
  function telaIndicar(r) {
    const lista = (r ? r.d : R.d).indicacoes || [];
    const html = '<div class="card form"><div class="form-top"><div><h2>Indicar para a rede</h2><p>Conte quem você quer indicar. A equipe Love Sale entra em contato.</p></div></div>' +
      C.secao({ titulo: 'QUEM VOCÊ INDICA', campos: D.camposIndicacao }, mem.indicacao, mem.errosIndicacao) +
      '<div class="rodape"><span></span><div class="linha"><button type="button" class="btn contorno" data-act="des-u-indicar-voltar">← Voltar</button>' +
      '<button type="button" class="btn azul" data-act="des-u-indicar">Indicar</button></div></div></div>' +
      (lista.length ? '<div class="card"><h3>Quem você já indicou</h3>' + window.DespachantesCampos.listaIndicacoes(lista) + '</div>' : '');
    return r ? telaInterna('Indicar', html) : pagina(topo('Indicar', 'Início · Cadastro · Indicar', 'cadastro'), colMain(html));
  }
  const limparIndicacao = () => Object.assign(mem, { indicacao: {}, errosIndicacao: {} });
  LS.acao('des-u-indicar-voltar', () => {
    limparIndicacao();
    if (meu()) LS.voltar();
    else irEtapa(INDICACOES);
  });
  LS.acao('des-u-indicar', () => {
    const r = meu();
    const res = r ? API.acoes.indicar(r.id, mem.indicacao) : API.acoes.novaIndicacao(mem.indicacao);
    if (!res.ok) {
      mem.errosIndicacao = res.erros || {};
      LS.toast(res.erro);
      return irParaErro();
    }
    limparIndicacao();
    LS.toast('Indicação salva. Obrigado!');
    if (r) return LS.render();
    R.d.indicacoes = [...(R.d.indicacoes || []), res.indicacao];
    irEtapa(INDICACOES);
  });

  // ---------- documentos, contrato e histórico ----------
  const situacaoContrato = r => {
    if (!r.contrato) return { txt: 'AINDA NÃO ENVIADO', cor: 'cinza', desc: 'O contrato aparece aqui depois da aprovação, quando a equipe enviar para a assinatura.' };
    if (r.contrato.status === 'assinado') return { txt: 'ASSINADO', cor: 'verde', desc: 'Assinado em ' + r.contrato.assinado + '.' };
    return { txt: 'ESPERANDO A SUA ASSINATURA', cor: 'amarelo', desc: 'Enviado em ' + r.contrato.enviado + '. Leia o texto e assine no fim da página.' };
  };
  function telaDocumentos(r) {
    const contrato = situacaoContrato(r);
    const termos = D.aceitesEnvio.filter(campo => r.d[campo.id]).map(campo => '<li>✓ ' + campo.html + '</li>').join('');
    return telaInterna('Meus documentos', '<div class="card"><h3>Contrato</h3><p class="mp">' + UI.selo(contrato.txt, contrato.cor) + ' ' + esc(contrato.desc) + '</p>' +
      '<button type="button" class="btn azul" data-act="ir" data-v="contrato">Abrir meu contrato</button></div>' +
      '<div class="card"><h3>Termos que você aceitou</h3><ul class="mp">' + termos + '</ul></div>' + UI.voltarArea());
  }
  function telaContrato(r) {
    const situacao = situacaoContrato(r);
    const oficial = LS.termos.referencia(MOD.codigo, 'contrato');
    const texto = r.contrato
      ? LS.termos.cartao({ titulo: 'Contrato e regras de trabalho', conteudo: LS.termos.conteudo(MOD.codigo, 'contrato', r.d), codigo: oficial.codigo, versao: oficial.versao })
      : '';
    const assinar = r.contrato?.status === 'enviado' ? '<p class="linha"><button type="button" class="btn verde" data-act="des-u-assinar">Assinar contrato</button></p>' : '';
    return telaInterna('Meu contrato', '<div class="card"><p class="mp">' + UI.selo(situacao.txt, situacao.cor) + ' ' + esc(situacao.desc) + '</p></div>' + texto + assinar + UI.voltarArea());
  }
  LS.acao('des-u-assinar', () => LS.confirmar({
    titulo: 'Assinar contrato',
    texto: 'Você leu o contrato e quer assinar? A assinatura digital é simulada neste protótipo.',
    sim: 'Assinar contrato',
    cls: 'verde',
    fn: () => {
      const res = API.acoes.assinarContrato(meu().id);
      LS.toast(res.ok ? 'Contrato assinado.' : res.erro);
      if (res.ok) LS.render();
    }
  }));

  // SPC, notas, anexos e consultas da ADM são internos: não aparecem no histórico da pessoa.
  const EVENTOS_PESSOA = /^(Cadastro |Falta informações|Contrato|Dados atualizados|Indicou|Lembrete|Status mudou|Enviado para o líder|Transferido)/;
  function telaAcompanhamento(r) {
    const historico = '<ul class="hist">' + r.hist.filter(h => EVENTOS_PESSOA.test(h[1])).map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>';
    return telaInterna('Histórico', statusTela(r) + '<div class="card"><h3>Tudo o que foi feito</h3><p class="mp">Protocolo <b>' + esc(r.id) + '</b> · enviado em ' +
      esc(r.criado) + '.</p>' + historico + '</div>' + UI.voltarArea(), 'acompanhamento');
  }

  // Recusado ou inativo: tela de encerramento. O kit acrescenta o botão Falar com o suporte.
  function telaEncerrado(r) {
    const recusado = r.status === ST.RECUSADO;
    const { txt, cor } = D.STATUS[r.status];
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro ' + txt.toLowerCase()), UI.espera({
      nome: LS.primeiroNome(r.d.nome_completo),
      codigo: r.id,
      alerta: true,
      etiqueta: 'CADASTRO ' + txt,
      titulo: recusado ? 'Seu cadastro não foi aprovado' : 'Seu cadastro está inativo',
      texto: recusado ? 'a equipe Love Sale analisou o seu cadastro e não pôde aprovar.' : 'a equipe Love Sale inativou o seu cadastro. Seus dados continuam guardados.',
      status: txt,
      statusCor: cor,
      avisoTitulo: 'Motivo',
      avisoTexto: (recusado ? r.recusa : r.inativo).motivo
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
    const reg = API.lista().find(x => x.d.email.toLowerCase() === email.toLowerCase());
    gravarSessao({ email, reg: reg?.id });
    if (reg) {
      LS.ir(reg.status === ST.PENDENTE ? 'correcao' : 'area');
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
    como_conheceu: 'Instagram',
    data_nascimento: '12/08/1990',
    estado_civil: 'Solteiro(a)',
    nacionalidade: 'Brasileira',
    nacionalidade_outra: 'Portuguesa',
    cep: '11060-001',
    logradouro: 'Rua Exemplo',
    numero: '100',
    estado: 'SP',
    cidade: 'Santos',
    bairro: 'Gonzaga',
    comercial_igual: 'Sim',
    cep_com: '11060-002',
    logradouro_com: 'Avenida Exemplo',
    numero_com: '200',
    estado_com: 'SP',
    cidade_com: 'Santos',
    bairro_com: 'Centro',
    servicos: [0, 1, 3].map(i => D.SERVICOS[i].nome),
    conta_agora: D.CONTA_SIM,
    banco: '001 · Banco do Brasil',
    agencia: '0001',
    numero_conta: '00000100-0',
    tipo_conta: 'Corrente',
    favorecido_nome: 'Camila Rezende Barros',
    titular_tipo: 'CPF',
    favorecido_cpf_cnpj: API.cpfTeste(552300000),
    tipo_chave_pix: 'E-mail',
    chave_pix: 'pix.teste@example.invalid',
    ind_nome: 'Paula Exemplo Ribeiro',
    ind_whatsapp: '(13) 99710-2101',
    ind_profissao: 'Corretores'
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
  // Completa os campos vazios da tela aberta. Devolve quantos preencheu.
  function completar(campos, d) {
    let n = 0;
    for (const campo of campos) {
      if (!C.visivel(campo, d) || campo.travado || campo.req === false || !C.precisaPreencher(campo, d)) continue;
      let valor = ficticios[campo.id] ?? C.valorPadrao(campo, d);
      if (campo.tipo === 'aceite') valor = true;
      if (campo.id === 'nome_completo') valor = C.completarNome(d.nome_completo, valor);
      if (campo.id === 'cpf') valor = cpfLivre();
      if (campo.id === 'whatsapp') valor = API.whatsappTeste();
      if (campo.id === 'chave_pix' && d.tipo_chave_pix !== 'E-mail') valor = PIX_TESTE[d.tipo_chave_pix];
      if (campo.id === 'favorecido_cpf_cnpj' && d.titular_tipo === 'CNPJ') valor = PIX_TESTE.CNPJ;
      d[campo.id] = valor;
      n++;
    }
    return n;
  }
  const PIX_TESTE = {
    CPF: API.cpfTeste(552300000),
    CNPJ: '11.222.333/0001-81',
    Telefone: '(13) 99710-2101',
    'Chave aleatória': '00000000-0000-4000-8000-000000000000'
  };
  function preencherTela() {
    const form = formulario();
    let campos = V.campos(R.etapa);
    if (form.slug) campos = V.campos(D.etapas.findIndex(e => e.slug === form.slug));
    if (LS.rota() === 'indicar') campos = D.camposIndicacao;
    const n = completar(campos, form.d);
    for (const id of Object.keys(form.erros)) delete form.erros[id];
    sincronizar(R.d);
    salvarR();
    LS.render();
    LS.toast(n ? 'Tela preenchida com dados fictícios. Confira e avance.' : 'Esta tela já estava preenchida.');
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
    preencherTela();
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
      return tela === 'criar-conta' || ['correcao', 'des-indicar'].includes(tela) || !!formulario().slug || tela.startsWith('cadastro-') || (tela === 'resumo' && !meu());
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
