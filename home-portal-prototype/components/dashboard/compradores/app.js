/* Compradores (job v11) · telas do comprador e dos grids do líder e do corretor, só com peças do Design Kit.
   Rotas:
     #/                      Login rápido pelo WhatsApp (?por=modulo:REG quando veio do convite)
     #/link?por=modulo:REG   CONVIDAR COMPRADOR (área de trabalho de todas as roles): imagem 1080 × 1080 com o nome de quem convida
     #/lembrar?por=modulo:REG QUERO LEMBRAR (Tela 0, área de trabalho de todas as roles): lembretes de quem convida
     #/c/<CMP-0000>/<tela>   MEU CADASTRO em 4 etapas (21/12/2026), com as mensagens padrão entre elas:
                             basico (etapa 1) · pedido (1.1) · detalhar (1.4) · vender (1.5) · imovel (etapa 2) · escolha (2.1)
                             · financeiro (etapa 3, opcional) · troca (3.1) · permuta (etapa 4, opcional) · conferir (resumo e envio)
                             Só o resumo do pedido: resumo (1.2) · enviado (1.3)
     #/c/<CMP-0000>/area     Área de trabalho do comprador: Meus favoritos · Falar com meu corretor (também no menu da conta)
     #/meus · #/lider        Tela 4 · grid do corretor e do líder logados (o da ADM fica em Cadastros › Compradores, #/compradores)
   Regras em lib/api/compradores.js. Dados fictícios. */
(() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const D = window.CompradoresDados;
  const API = window.ApiCompradores;
  const G = window.CompradoresGrade;
  const MOD = { codigo: D.MODULO, nome: D.NOME, sigla: D.SIGLA };
  const AREA = LS.raiz + 'app/area-trabalho/index.html';

  // ---------- formulário aberto ----------
  let F = null; // { id, slug, d, erros }
  const clone = o => JSON.parse(JSON.stringify(o || {}));
  function abrirForm(r, slug) {
    if (!F || F.id !== r.id || F.slug !== slug) F = { id: r.id, slug, d: clone(r.d), erros: {} };
    F.d.whatsapp = r.whatsapp;
    C.definir(D.camposDe(slug));
    return F;
  }
  C.ligar(
    () => F?.d || null,
    (id, redesenhar) => {
      if (!F) return;
      if (id) delete F.erros[id];
      // Área mínima "Não sei": a resposta fica no próprio campo da área.
      if (id === 'area_nao_sei') F.d.area_minima = F.d.area_nao_sei || '';
      if (F.id && D.FORMULARIOS[F.slug]) API.acoes.rascunho(F.id, F.slug, F.d);
      if (redesenhar) LS.render();
    }
  );

  // Quem convidou (?por=modulo:REG): vem do botão Convidar comprador da área de trabalho.
  const porDoLink = () => new URLSearchParams(location.hash.split('?')[1] || '').get('por') || '';

  // ---------- peças ----------
  const pagina = (topo, miolo) => '<div class="principal cheia">' + topo + '<main class="conteudo"><div class="col-main">' + miolo + '</div></main></div>';
  // Menu da conta do comprador (nome dele no topo): área de trabalho, cadastro, favoritos, corretor e sair.
  // Minhas Mensagens e Suporte (kit). Só o próprio comprador abre: a equipe que completa o cadastro não vê as mensagens dele (LGPD).
  const TM = UI.mensagensDaRole({ papel: 'compradores', nome: r => API.nome(r), prefixo: r => 'c/' + r.id + '/' });
  const ehDono = r => API.sessao()?.id === r.id;
  function contaComprador(r) {
    if (!r) return '';
    const naoLidas = ehDono(r) ? TM.naoLidas(r) : 0;
    const ir = (tela, icone, rotulo) => ({ act: 'ir', extra: 'data-v="c/' + esc(r.id) + '/' + tela + '"', icone, rotulo });
    return UI.menuConta({
      nome: API.nome(r),
      papel: 'Comprador',
      avisos: naoLidas,
      itens: [
        ir('area', 'ficha', 'Área de trabalho'),
        ir(telaCadastro(r), 'pessoa', 'Meu cadastro'),
        ...(ehDono(r) ? [UI.itemNotificacoes(naoLidas, LS.rota(), 'c/' + r.id + '/todas-mensagens')] : []),
        ir('favoritos', 'certo', 'Meus favoritos'),
        ir('corretor', 'balao', 'Falar com meu corretor')
      ]
    });
  }
  // Meu cadastro: a etapa que falta ou, depois do envio, o resumo só para consulta.
  const telaCadastro = r => (API.concluido(r) ? 'conferir' : API.proximaTela(r));
  const topoCadastro = (trilha, r = null, titulo = 'Cadastro do comprador') =>
    UI.topo({ titulo, trilha: 'Início › Compradores › ' + trilha, conta: contaComprador(r) });
  const botao = (txt, act, { cls = 'contorno', v = '', id = '' } = {}) =>
    '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' +
    (v ? ' data-v="' + esc(v) + '"' : '') +
    (id ? ' data-id="' + esc(id) + '"' : '') +
    '>' + txt + '</button>';
  // Página do cadastro: aviso da visão da equipe, barra das etapas e o conteúdo, como nos outros cadastros.
  function casca(r, trilha, conteudo, passo = -1) {
    const equipe = API.sessao()?.id !== r.id
      ? '<div class="aviso azulbox" role="note">Visão da equipe: você está completando o cadastro de <b>' + esc(API.nome(r)) + '</b> (' +
        esc(r.id) + ') pelo telefone.</div>'
      : '';
    // Menu da conta só para o próprio comprador; a equipe completando pelo telefone não vê a conta dele.
    return '<div class="principal cheia">' + topoCadastro(trilha, equipe ? null : r) +
      '<main class="conteudo"><div class="col-main conteudo-centro">' + equipe + (passo < 0 ? '' : progresso(r, passo)) + conteudo + '</div></main></div>';
  }
  // Barra padrão das etapas. A etapa pulada fica sem ✓, mas não conta como falta.
  function progresso(r, atual) {
    const resolvidas = D.PASSOS.filter(p => API.resolvida(r, p.slug)).length;
    return UI.progresso({
      etapas: D.PASSOS.map((p, i) => ({
        nome: p.nome,
        estado: i === atual && atual < D.PASSOS.length ? 'atual' : r.salvas?.[p.slug] ? 'ok' : API.liberada(r, p.slug) ? '' : 'bloq',
        contar: !API.pulada(r, p.slug),
        msg: 'Conclua as etapas anteriores.'
      })),
      atual: Math.min(atual, D.PASSOS.length - 1),
      pct: API.concluido(r) ? 100 : Math.min(99, Math.round((resolvidas / D.PASSOS.length) * 99))
    });
  }
  const opcoesPular = (slug, txt) =>
    '<button type="button" class="link" data-act="cmp-pular" data-v="' + slug + '">' + esc(txt) + '</button>';
  function telaForm(r, slug, { topo = '' } = {}) {
    const f = abrirForm(r, slug);
    const form = D.FORMULARIOS[slug];
    const i = D.PASSOS.findIndex(p => p.slug === slug);
    const ultima = API.concluido(r) || D.PASSOS.every(p => p.slug === slug || API.resolvida(r, p.slug));
    return casca(r, form.nome, UI.formEtapa({
      n: i + 1,
      total: D.PASSOS.length,
      titulo: slug === 'basico' ? form.titulo : form.nome,
      sub: slug === 'basico' ? form.sub : '',
      nErros: Object.keys(f.erros).length,
      voltar: i > 0,
      avancar: ultima ? 'Salvar e ver resumo' : 'Salvar e continuar →',
      actAvancar: 'cmp-continuar',
      corpo: topo + C.secoesVisiveis(form.secoes, f.d).map(s => C.secao(s, f.d, f.erros)).join('') +
        (D.PASSOS[i].opcional && !r.salvas?.[slug]
          ? '<p class="aviso">Prefere deixar para depois? ' + opcoesPular(slug, 'Pular esta etapa') + '</p>'
          : '')
    }), i);
  }
  // Mensagem padrão em tela cheia, entre as etapas. opcoes: rádios dentro da carta. extra: links abaixo do botão.
  function carta(cod, { opcoes = null, marcada = '', act, extra = '' } = {}) {
    const m = D.MENSAGENS[cod];
    const radios = opcoes
      ? '<div class="lider-lista">' +
        opcoes
          .map(([v, txt]) =>
            '<label class="opt lider-op"><input type="radio" name="cmp-op" value="' + esc(v) + '"' + (v === marcada ? ' checked' : '') + '>' +
            '<span><b>' + esc(txt) + '</b></span></label>')
          .join('') +
        '</div>'
      : '';
    return UI.paginaMensagemCadastro({
      titulo: m.titulo,
      texto: m.texto,
      botao: '',
      rodape: D.RODAPE(cod),
      acoesHTML: radios + '<button type="button" class="lsm-carta-btn" data-act="' + act + '">👉 ' + esc(m.botao) + '</button>' +
        (extra ? '<p class="lsm-carta-link">' + extra + '</p>' : '')
    });
  }

  // ---------- Login rápido ([TELA-PUB-02]) ----------
  let login = { login_nome: '', login_whatsapp: '' };
  const CAMPO_LOGIN = { id: 'login_whatsapp', l: 'Seu WhatsApp com DDD', tipo: 'texto', mask: 'tel', span: 1 };
  const CAMPOS_LOGIN = [{ id: 'login_nome', l: 'Seu nome completo', tipo: 'texto', span: 2, novaLinha: true }, { ...CAMPO_LOGIN, novaLinha: true }];
  function telaLogin() {
    F = { id: '', slug: 'login', d: login, erros: F?.slug === 'login' ? F.erros : {} };
    C.definir(CAMPOS_LOGIN);
    const por = API.convidante(porDoLink());
    const conteudo =
      '<main class="bv"><div class="card form cmp-login">' +
      '<div class="form-top"><div><h2>Vamos encontrar seu imóvel?</h2><p>Login rápido pelo WhatsApp: ele vira o seu acesso e já abre o cadastro.</p></div></div>' +
      (por ? '<div class="aviso azulbox">Enviado por <b>' + esc(por.nome) + '</b> · ' + esc(por.papel) + ' Love Sale</div>' : '') +
      C.secao({ titulo: 'LOGIN RÁPIDO', fluxo: true, campos: CAMPOS_LOGIN }, login, F.erros) +
      '<div class="rodape"><span class="salvo">O mesmo WhatsApp abre sempre o mesmo cadastro.</span><div class="linha">' +
      botao('CONTINUAR ➜', 'cmp-login', { cls: 'verm' }) + '</div></div></div></main>';
    // Cartão no centro da tela, como o convite dos outros cadastros (.bv).
    return '<div class="principal cheia">' +
      UI.topo({ titulo: 'Compradores', trilha: 'Rede Love Sale · login rápido do comprador' }) + conteudo + '</div>';
  }
  LS.acao('cmp-login', () => {
    const ret = API.acoes.loginRapido(login.login_whatsapp, { por: porDoLink(), nome: login.login_nome });
    if (!ret.ok) {
      F.erros = ret.erros || { login_whatsapp: ret.erro };
      return LS.render();
    }
    login = { login_nome: '', login_whatsapp: '' };
    F = null;
    LS.toast(ret.novo ? 'Cadastro aberto. Ele já está no grid da ADM.' : 'Bem-vindo de volta! Abrimos o seu cadastro.');
    LS.ir('c/' + ret.r.id + '/' + API.proximaTela(ret.r));
  });
  // ---------- CONVIDAR COMPRADOR (área de trabalho de todas as roles · imagem 1080 × 1080) ----------
  let envio = { link_whatsapp: '' };
  const CAMPO_LINK = { id: 'link_whatsapp', l: 'WhatsApp do comprador', tipo: 'texto', mask: 'tel', span: 1 };
  const assinatura = quem => (quem ? 'Enviado por ' + quem.nome + ' · ' + quem.papel + ' Love Sale' : 'Enviado pela Rede Love Sale');
  // Volta para a área de trabalho de quem convidou (a mesma do botão Convidar comprador).
  function telaLink() {
    const quem = API.convidante(porDoLink());
    F = { id: '', slug: 'link', d: envio, erros: F?.slug === 'link' ? F.erros : {} };
    C.definir([CAMPO_LINK]);
    const link = API.linkCadastro(porDoLink());
    const conteudo =
      '<div class="card form"><div class="form-top"><div><h2>Convidar comprador</h2><p>Envia ao WhatsApp do comprador o link do cadastro com a imagem abaixo ' +
      '(1080 × 1080 px, quadrada, abre inteira no zap). CONTINUAR abre o login rápido e, em seguida, o cadastro básico.</p></div></div>' +
      '<div class="cmp-link"><canvas class="cmp-imagem" width="1080" height="1080" data-assinatura="' + esc(assinatura(quem)) + '" role="img" ' +
      'aria-label="Imagem do convite: logo Love Sale, Vamos encontrar seu imóvel?, botão CONTINUAR e ' + esc(assinatura(quem)) + '"></canvas>' +
      '<div>' +
      C.secao({ titulo: 'ENVIAR PELO ZAP', campos: [{ ...CAMPO_LINK, span: 3 }] }, envio, F.erros) +
      '<p class="mp">' +
      (quem ? 'Quem convida: <b>' + esc(quem.nome) + '</b> (' + esc(quem.id) + ' · ' + esc(quem.papel) + ')' : 'Entre na sua conta para o convite levar o seu nome.') +
      '</p>' +
      '<p class="mp quebra-tudo"><small>' + esc(link) + '</small></p>' +
      '<p class="cmp-acoes-ficha">' + botao('📲 Enviar pelo zap', 'cmp-link-zap', { cls: 'verm' }) + botao('⬇ Baixar imagem', 'cmp-link-baixar') +
      botao('Copiar link', 'cmp-copiar', { v: link }) + botao('Abrir como comprador', 'cmp-link-abrir') + '</p>' +
      '</div></div></div>';
    const topo = UI.topo({
      titulo: 'Convidar comprador',
      trilha: 'Início › Área de trabalho › Convidar comprador',
      voltar: quem ? undefined : AREA
    });
    return pagina(topo, conteudo);
  }
  // ---------- QUERO LEMBRAR (Tela 0 · botão da área de trabalho das roles) ----------
  let lembrete = {};
  function telaLembrar() {
    const quem = API.convidante(porDoLink());
    const form = D.FORMULARIOS.lembrar;
    F = { id: '', slug: 'lembrar', d: lembrete, erros: F?.slug === 'lembrar' && !F.id ? F.erros : {} };
    C.definir(D.camposDe('lembrar'));
    const nErros = Object.keys(F.erros).length;
    const meus = quem ? API.meusLembretes(porDoLink()).slice().reverse() : [];
    const lista = meus.length
      ? '<div class="tabwrap"><table class="gadv"><thead><tr><th>Comprador</th><th>Iniciar em</th><th>Observações</th></tr></thead><tbody>' +
        meus.map(x => '<tr>' + UI.cel(esc(x.nome)) + UI.cel(esc(x.data)) + '<td>' + esc(x.obs || '—') + '</td></tr>').join('') +
        '</tbody></table></div>'
      : '<p class="mp">Nenhum lembrete ainda.</p>';
    const conteudo =
      '<div class="card form"><div class="form-top"><div><h2>' + esc(form.titulo) + '</h2><p>' + esc(form.sub) + '</p></div></div>' +
      (quem ? '' : '<div class="aviso azulbox" role="note">Entre na sua conta para salvar os seus lembretes.</div>') +
      (nErros ? '<div class="erro-geral">Faltam ' + nErros + (nErros === 1 ? ' item' : ' itens') + '. Veja os campos em vermelho.</div>' : '') +
      C.secoesVisiveis(form.secoes, F.d).map(sec => C.secao(sec, F.d, F.erros)).join('') +
      '<div class="rodape"><span></span><div class="linha">' + botao('💾 SALVAR', 'cmp-lembrar-salvar', { cls: 'verm' }) + '</div></div></div>' +
      '<section class="card"><h3>Meus lembretes</h3>' + lista + '</section>';
    const topo = UI.topo({
      titulo: 'Quero lembrar',
      trilha: 'Início › Área de trabalho › Quero lembrar',
      voltar: quem ? undefined : AREA
    });
    return pagina(topo, conteudo);
  }
  LS.acao('cmp-lembrar-salvar', () => {
    const ret = API.acoes.lembrar(porDoLink(), lembrete);
    if (!ret.ok) {
      F.erros = ret.erros || {};
      LS.render();
      return LS.toast(ret.erro);
    }
    lembrete = {};
    F = null;
    LS.render();
    LS.toast('Lembrete salvo para ' + ret.item.data + '.');
  });

  // Desenha a imagem do zap no canvas (logo, frase, botão CONTINUAR e o corretor). Cores do kit (LS.cor).
  function desenharImagem() {
    const cv = document.querySelector('canvas.cmp-imagem');
    if (!cv || /jsdom/i.test(navigator.userAgent)) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const cor = t => LS.cor('--ls-' + t);
    const fonte = getComputedStyle(document.body).fontFamily || 'Poppins, sans-serif';
    g.fillStyle = cor('branco');
    g.fillRect(0, 0, 1080, 1080);
    const faixa = g.createLinearGradient(0, 0, 1080, 0);
    faixa.addColorStop(0, cor('azul'));
    faixa.addColorStop(1, cor('vermelho'));
    g.fillStyle = faixa;
    g.fillRect(0, 0, 1080, 28);
    g.fillRect(0, 1052, 1080, 28);
    g.textAlign = 'center';
    g.fillStyle = cor('azul-escuro');
    g.font = '800 84px ' + fonte;
    g.fillText('Vamos encontrar', 540, 560);
    g.fillText('seu imóvel?', 540, 660);
    g.fillStyle = cor('vermelho');
    g.beginPath();
    g.roundRect(340, 730, 400, 110, 55);
    g.fill();
    g.fillStyle = cor('branco');
    g.font = '800 48px ' + fonte;
    g.fillText('CONTINUAR ➜', 540, 802);
    g.fillStyle = cor('texto-suave');
    g.font = '500 34px ' + fonte;
    g.fillText(cv.dataset.assinatura, 540, 940);
    const logo = new Image();
    logo.onload = () => {
      const w = 640;
      const h = (logo.height / logo.width) * w;
      g.drawImage(logo, 540 - w / 2, 120, w, h);
    };
    logo.src = LS.asset('logo-h.png');
  }
  window.addEventListener('ls:render', desenharImagem);
  LS.acao('cmp-link-zap', () => {
    const quem = API.convidante(porDoLink());
    if (!LS.valido.tel(envio.link_whatsapp)) {
      F.erros = { link_whatsapp: 'Informe o WhatsApp do comprador com DDD.' };
      return LS.render();
    }
    const texto = API.textoLink(quem, API.linkCadastro(porDoLink()));
    LS.modal({
      titulo: 'Enviar link pelo zap',
      corpo: '<div class="aviso azulbox">' + esc(texto) + '</div><p class="mp">Junto com a mensagem, anexe a imagem (botão Baixar imagem).</p>' +
        '<p class="mp"><a class="btn verde" href="' + esc(API.linkZap(envio.link_whatsapp, texto)) + '" target="_blank" rel="noopener">💬 Abrir o WhatsApp</a></p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });
  LS.acao('cmp-link-baixar', () => {
    const cv = document.querySelector('canvas.cmp-imagem');
    if (!cv?.toBlob) return LS.toast('Este navegador não gera a imagem.');
    cv.toBlob(blob => {
      if (!blob) return LS.toast('Não foi possível gerar a imagem.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'love-sale-link-comprador-1080.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }, 'image/png');
  });
  LS.acao('cmp-link-abrir', () => {
    API.acoes.sair();
    LS.ir(porDoLink() ? '?por=' + encodeURIComponent(porDoLink()) : '');
  });
  LS.acao('cmp-copiar', el => {
    try {
      navigator.clipboard.writeText(el.dataset.v);
      LS.toast('Link copiado.');
    } catch (e) {
      LS.toast(el.dataset.v);
    }
  });
  // "Sair da conta" do menu da conta (peça do kit): encerra a sessão do comprador neste navegador.
  LS.acao('sair', () => {
    API.acoes.sair();
    F = null;
    LS.irHome();
  });

  // ---------- Tela 1.1 a 1.5 e 2.1 ----------
  const valorOp = () => document.querySelector('input[name="cmp-op"]:checked')?.value || '';
  // Depois da etapa 1: só um resumo do pedido ou o pedido completo (segue para a etapa 2).
  const telaPedido = r => carta('P1.1', { opcoes: [['resumo', D.OP_RESUMO], ['completo', D.OP_COMPLETO]], marcada: r.caminho || '', act: 'cmp-p11' });
  LS.acao('cmp-p11', () => {
    const v = valorOp();
    if (!v) return LS.toast('Escolha uma opção.');
    const r = atual();
    const ret = API.acoes.escolherCaminho(r.id, v);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.ir('c/' + r.id + '/' + (v === 'resumo' ? 'resumo' : 'detalhar'));
  });
  function telaResumo(r) {
    const f = abrirForm(r, 'resumo');
    return casca(r, 'Resumo pedido de compra',
      '<div class="card form"><div class="form-top"><div><h2>Resumo do pedido de compra</h2><p>Escreva do seu jeito e envie ao seu corretor.</p></div></div>' +
      D.FORMULARIOS.resumo.secoes.map(s => C.secao(s, f.d, f.erros)).join('') +
      '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha">' +
      botao('← Voltar', 'ir', { v: 'c/' + r.id + '/pedido' }) +
      botao('📲 ENVIAR AO MEU CORRETOR', 'cmp-enviar-resumo', { cls: 'verm' }) + '</div></div></div>');
  }
  LS.acao('cmp-enviar-resumo', () => {
    const ret = API.acoes.enviarResumo(F.id, F.d.resumo_texto, F.d.cidade_compra);
    if (!ret.ok) {
      F.erros = ret.erros || {};
      return LS.render();
    }
    LS.concluirTelas(rota => rota === 'c/' + F.id + '/resumo');
    LS.ir('c/' + F.id + '/enviado');
  });
  const telaEnviado = () => carta('P1.3', { act: 'cmp-p13' });
  // Mensagens padrão antes das etapas: o Voltar pula.
  LS.telasDePassagem.push(rota => /^c\/[^/]+\/(enviado|detalhar|vender)$/.test(rota));
  // O resumo não encerra o cadastro: o OK segue para a etapa 2. Quem quiser parar volta depois pela área de trabalho.
  LS.acao('cmp-p13', () => LS.ir('c/' + atual().id + '/' + API.proximaTela(atual())));
  const telaDetalhar = r =>
    carta('P1.4', {
      act: 'cmp-p14',
      extra: '<button type="button" class="link" data-act="cmp-vender">Preciso vender meu imóvel primeiro</button>' +
        (r.resumo ? '<br><br><button type="button" class="link" data-act="ir" data-v="c/' + esc(r.id) + '/area">Continuar o cadastro depois</button>' : '')
    });
  LS.acao('cmp-p14', () => LS.ir('c/' + atual().id + '/imovel'));
  LS.acao('cmp-vender', () => {
    const r = atual();
    const ret = API.acoes.precisaVender(r.id);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.ir('c/' + r.id + '/vender');
  });
  const telaVender = () => carta('P1.5', { act: 'cmp-p14' });
  // Antes da etapa 3: preencher o perfil financeiro, pular ou pedir a análise de crédito.
  const telaEscolha = () =>
    carta('P2.1', {
      act: 'cmp-p21',
      extra: opcoesPular('financeiro', D.MENSAGENS['P2.1'].pular) + '<br><br>' +
        '<button type="button" class="link" data-act="cmp-analise-credito">' + esc(D.MENSAGENS['P2.1'].analise) + '</button>'
    });
  LS.acao('cmp-p21', () => {
    const r = atual();
    const ret = API.acoes.escolherFinanceiro(r.id, 'perfil');
    if (!ret.ok) return LS.toast(ret.erro);
    LS.ir('c/' + r.id + '/financeiro');
  });
  LS.acao('cmp-analise-credito', () => {
    const ret = API.acoes.escolherFinanceiro(atual().id, 'analise');
    if (!ret.ok) return LS.toast(ret.erro);
    LS.ir('c/' + ret.r.id + '/' + API.proximaTela(ret.r), abrirAnaliseCredito);
  });
  // Antes da etapa 4: cadastrar o imóvel da troca ou pular.
  const telaTroca = () => carta('P3.1', { act: 'cmp-p31', extra: opcoesPular('permuta', D.MENSAGENS['P3.1'].pular) });
  LS.acao('cmp-p31', () => {
    const ret = API.acoes.querPermuta(atual().id);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.ir('c/' + ret.r.id + '/permuta');
  });
  // Pular: vale na mensagem e dentro da etapa. Segue para a próxima mensagem ou para o resumo.
  LS.acao('cmp-pular', el => {
    const ret = API.acoes.pularEtapa(atual().id, el.dataset.v);
    if (!ret.ok) return LS.toast(ret.erro);
    F = null;
    LS.ir('c/' + ret.r.id + '/' + telaCadastro(ret.r));
  });
  // O módulo de análise de crédito ainda não existe no portal: a prévia avisa e registra o movimento "Quer simulação".
  function abrirAnaliseCredito() {
    LS.modal({
      ...LS.popup('comprador-analise'),
      botoes: [{ txt: 'Ok, entendi', cls: 'azul' }]
    });
  }

  // ---------- CONTINUAR (salva e abre o próximo) ----------
  LS.acao('cmp-continuar', () => {
    if (!F || !D.FORMULARIOS[F.slug]) return;
    const ret = API.acoes.salvar(F.id, F.slug, F.d);
    if (!ret.ok) {
      F.erros = ret.erros || {};
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return LS.toast(ret.erro);
    }
    const slug = F.slug;
    const r = ret.r;
    F = null;
    LS.toast(D.FORMULARIOS[slug].nome + ' salvo. Ele já está no grid da ADM.');
    const analise = slug === 'financeiro' && r.d.simulacao_agora === D.SIMULACAO_SIM;
    LS.ir('c/' + r.id + '/' + telaCadastro(r), analise ? abrirAnaliseCredito : undefined);
  });
  // Barra das etapas, ← Voltar e EDITAR do resumo. A etapa opcional ainda sem resposta abre pela mensagem dela.
  const MENSAGEM_ANTES = { imovel: 'pedido', financeiro: 'escolha', permuta: 'troca' };
  function irEtapa(i, editar = false) {
    const r = atual();
    const passo = D.PASSOS[i];
    if (!r || !passo) return;
    const aberta = editar || i === 0 || API.resolvida(r, passo.slug) || API.proximaTela(r) === passo.slug;
    LS.ir('c/' + r.id + '/' + (aberta ? passo.slug : MENSAGEM_ANTES[passo.slug]));
  }
  LS.acao('etapa', el => irEtapa(+el.dataset.i));
  LS.acao('voltar-etapa', () => irEtapa(D.PASSOS.findIndex(p => p.slug === F?.slug) - 1));
  LS.acao('rs-editar', el => irEtapa(+el.dataset.i, true));

  // ---------- Resumo do cadastro (padrão dos outros cadastros: EDITAR em cada etapa e ENVIAR em cima e embaixo) ----------
  // Cadastro já enviado antes do aceite de WhatsApp: a pergunta que a pessoa nunca viu não aparece como falta.
  const CADA_ACEITE = { aceite_lgpd: '', aceite_whatsapp: '' };
  const NAO_INFORMADO = { id: 'nao_informado', l: 'Situação', tipo: 'texto', span: 3 };
  function telaConferir(r) {
    const enviado = API.concluido(r);
    const travado = API.travado(r);
    const falta = API.etapaPendente(r);
    const bloqueio = falta ? ' disabled title="Confira a etapa ' + esc(falta.nome) + '"' : '';
    const blocos = D.PASSOS.map((p, i) => {
      const salva = !!r.salvas?.[p.slug];
      return UI.resumoBloco({
        i,
        total: D.PASSOS.length,
        titulo: (i ? D.FORMULARIOS[p.slug].nome : D.FORMULARIOS.basico.titulo) + (p.opcional ? ' (opcional)' : ''),
        // Na etapa é uma pergunta por linha; no resumo, as 3 colunas dos outros cadastros (só texto longo ocupa a linha).
        campos: salva ? LS.cadastroBasico.semAceiteRetroativo(D.camposDe(p.slug), enviado ? r.d : CADA_ACEITE).filter(f => !f.auxiliar && C.visivel(f, r.d)).map(f => ({ ...f, span: f.tipo === 'area' ? 3 : 1 })) : [NAO_INFORMADO],
        d: salva ? r.d : { nao_informado: travado ? 'Não informado no envio.' : 'Não informado agora. Clique em EDITAR se quiser preencher.' },
        editar: !travado,
        ok: salva ? enviado || !Object.keys(API.validar(r, p.slug, r.d)).length : !!p.opcional
      });
    }).join('');
    const form = enviado ? null : abrirForm(r, 'conferir');
    return casca(r, 'Resumo do cadastro',
      '<div class="card form">' +
      (enviado
        ? '<div class="form-top"><div><h2>Resumo do cadastro</h2>' +
          (travado ? '<p>Dados que você enviou, só para consulta. Para alterar, fale com o suporte.</p>' : '') + '</div><span class="pill">' + esc(r.id) + '</span></div>'
        : UI.resumoTitulo()) +
      (enviado ? UI.atalhosFicha({ atalhos: D.ATALHOS, etapas: D.PASSOS, corpo: blocos }) : '') +
      blocos +
      (enviado
        ? '<div class="rs-fim">' + botao('← Área de trabalho', 'ir', { v: 'c/' + r.id + '/area' }) + '</div>'
        : UI.resumoEnvio({ aceites: D.camposDe('conferir'), d: form.d, erros: form.erros, act: 'cmp-concluir', bloqueio })) +
      '</div>', D.PASSOS.length);
  }
  LS.acao('cmp-concluir', () => {
    const form = abrirForm(atual(), 'conferir');
    form.erros = LS.campos.validar(D.camposDe('conferir'), form.d);
    if (Object.keys(form.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    const ret = API.acoes.concluir(form.id, form.d);
    if (!ret.ok) return LS.toast(ret.erro);
    const r = ret.r;
    LS.ir('c/' + r.id + '/area', () => UI.confirmacaoCadastro({
      mensagem: D.AVISOS.enviado.codigo,
      valores: { nome: LS.primeiroNome(API.nome(r)), canal: r.d.atendimento || 'WhatsApp' },
      codigo: r.id,
      etiqueta: 'CADASTRO ENVIADO'
    }));
  });

  // ---------- Perfil financeiro: valor máximo da compra no topo ----------
  function telaFinanceiro(r) {
    const max = API.valorMaximo(r);
    const topo = '<div class="aviso azulbox"><b>VALOR MÁXIMO DA COMPRA</b> (do cadastro do imóvel desejado): ' +
      (max ? 'até <b>' + esc(max) + '</b>' : 'preencha o imóvel desejado') + '</div>';
    return telaForm(r, 'financeiro', { topo });
  }

  // ---------- Área de trabalho do comprador (Meus favoritos e Falar com meu corretor; os mesmos atalhos do menu da conta) ----------
  const paginaComprador = (r, trilha, titulo, miolo) =>
    pagina(topoCadastro(trilha, r, titulo), '<p class="cmp-acoes-ficha">' + botao('← Área de trabalho', 'ir', { v: 'c/' + r.id + '/area' }) + '</p>' + miolo);
  function telaArea(r) {
    const completo = API.concluido(r);
    const topo = UI.topo({ titulo: 'Área de trabalho · Comprador', trilha: 'Início › Compradores › Área de trabalho', conta: contaComprador(r) });
    return '<div class="principal cheia">' + topo +
      UI.areaTrabalho({
        usuario: API.nome(r),
        cargo: 'Comprador',
        cadastro: 'c/' + r.id + '/' + telaCadastro(r),
        rotulo: completo ? 'Meu cadastro' : 'Continuar meu cadastro',
        mensagens: false,
        antes: [...(ehDono(r) ? TM.cartoes(r) : []), ['c/' + r.id + '/favoritos', 'Meus favoritos', '⭐'], ['c/' + r.id + '/corretor', 'Falar com meu corretor', '💬']]
      }) + '</div>';
  }

  // ---------- Meus favoritos (imóveis recebidos no zap: abrir, favoritar, quero visita, quero simulação) ----------
  function telaFavoritos(r) {
    const recebidos = (r.recebidos || []).map(API.imovel).filter(Boolean);
    const fav = new Set(r.favoritos || []);
    recebidos.sort((a, b) => fav.has(b.id) - fav.has(a.id));
    const linhas = recebidos.map(i =>
      '<tr>' + UI.cel(esc(i.titulo), esc(i.id + ' · ' + i.cidade)) + UI.cel(esc(i.valor)) +
      '<td>' + (fav.has(i.id) ? UI.selo('Favorito', 'amarelo') : '') + '</td>' +
      '<td class="acoes"><div class="g-acoes">' +
      UI.gb({ ico: '📂', txt: 'Abrir', act: 'cmp-im-abrir', id: i.id, prim: true }) +
      UI.gb({ ico: '⭐', txt: fav.has(i.id) ? 'Tirar favorito' : 'Favoritar', act: 'cmp-im-favoritar', id: i.id }) +
      UI.gb({ ico: '📅', txt: 'Quero visita', act: 'cmp-im-visita', id: i.id }) +
      UI.gb({ ico: '🧮', txt: 'Quero simulação primeiro', act: 'cmp-im-simulacao', id: i.id }) +
      '</div></td></tr>'
    );
    return paginaComprador(r, 'Meus favoritos', 'Meus favoritos',
      '<div class="card"><div class="form-top"><div><h2>Meus favoritos</h2><p>Os imóveis da rede que o seu corretor enviou pelo WhatsApp. ' +
      'Cada escolha sua avisa o seu corretor.</p></div><span class="pill">' + fav.size + ' favorito(s)</span></div>' +
      '<div class="gpad"><div class="tabwrap"><table class="gadv"><thead><tr>' +
      '<th>Imóvel</th><th>Valor</th><th>Situação</th><th class="acoes">Ações</th></tr></thead><tbody>' +
      (linhas.length ? linhas.join('') : '<tr><td colspan="4"><div class="tc-vazio"><b>O seu corretor ainda não enviou imóveis.</b><br>' +
        'Com o cadastro completo, o sistema separa os imóveis disponíveis e envia cada novo imóvel captado.</div></td></tr>') +
      '</tbody></table></div></div></div>');
  }
  const movimento = (tipo, ok) => el => {
    const r = atual();
    const ret = API.acoes.movimento(r.id, tipo, el.dataset.id);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.toast(tipo === 'favoritou' && ret.favorito === false ? 'Tirado dos favoritos.' : ok);
    LS.render();
  };
  LS.acao('cmp-im-favoritar', movimento('favoritou', 'Favoritado. O seu corretor foi avisado.'));
  LS.acao('cmp-im-visita', el => {
    movimento('visita', 'Pedido de visita enviado ao seu corretor.')(el);
    location.href = LS.raiz + 'app/dashboard/visitas/index.html';
  });
  LS.acao('cmp-im-simulacao', el => {
    movimento('simulacao', 'Pedido de simulação enviado ao seu corretor.')(el);
    abrirAnaliseCredito();
  });
  LS.acao('cmp-im-abrir', el => {
    const i = API.imovel(el.dataset.id);
    if (!i) return LS.toast('Este imóvel não está mais na rede.');
    LS.modal({
      titulo: i.titulo,
      corpo: '<p class="mp"><b>Código:</b> ' + esc(i.id) + '</p><p class="mp"><b>Cidade:</b> ' + esc(i.cidade) + '</p><p class="mp"><b>Tipo:</b> ' + esc(i.tipo) +
        '</p><p class="mp"><b>Valor:</b> ' + esc(i.valor) + '</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  // ---------- Falar com meu corretor ----------
  function telaCorretor(r) {
    const c = r.corretor;
    const l = r.lider;
    return paginaComprador(r, 'Falar com meu corretor', 'Falar com meu corretor',
      '<div class="card"><div class="form-top"><div><h2>Falar com meu corretor</h2><p>O seu corretor Love Sale fala com você pelo ' +
      esc(r.d?.atendimento || 'WhatsApp') + (r.d?.horario ? ', no horário ' + esc(r.d.horario.toLowerCase()) : '') + '.</p></div></div>' +
      (c ? '<p class="mp">Seu corretor: <b>' + esc(c.nome) + '</b> (' + esc(c.id) + ')</p>'
        : '<div class="aviso azulbox">A Rede Love Sale está escolhendo o seu corretor' + (l ? ' com o líder ' + esc(l.nome) : '') +
          '. Ele fala com você em breve.</div>') +
      '<p class="cmp-acoes-ficha"><a class="btn azul" href="' + esc(LS.raiz + 'app/suporte/index.html') + '">🛟 Suporte Love Sale</a></p></div>');
  }

  // ---------- grids do corretor e do líder (Tela 4) ----------
  // Abre na área de trabalho do corretor (Meus compradores) e do líder (Compradores da equipe), com a conta logada no cadastro.
  // ficha: código do comprador aberto pelo 📂 Abrir (#/lider/ficha/CMP-0000 e #/meus/ficha/CMP-0000).
  // imoveis: { daFicha } nos Imóveis compatíveis (#/lider/imoveis/CMP-0000 e #/meus/imoveis/CMP-0000).
  function telaGrade(papel, ficha = '', imoveis = null) {
    const p = papel === 'lider' ? API.liderLogado() : API.corretorLogado();
    const modulo = LS.modulos.obter(papel === 'lider' ? 'lideres' : 'corretores');
    const area = LS.raiz + modulo.caminho + '#/area';
    const rotulo = papel === 'lider' ? 'líder de vendas' : 'corretor de vendas';
    const titulo = papel === 'lider' ? 'Compradores da equipe' : 'Meus compradores';
    const topo = UI.topo({
      titulo: imoveis ? 'Imóveis compatíveis' : ficha ? 'Ficha do comprador' : titulo,
      trilha: 'Início › Área de trabalho › ' + (ficha ? titulo + ' › ' + ficha : p ? p.nome + ' · ' + rotulo : rotulo),
      voltar: ficha ? '#/' + (papel === 'lider' ? 'lider' : 'meus') + (imoveis?.daFicha ? '/ficha/' + ficha : '') : undefined,
      rotuloVoltar: imoveis?.daFicha ? 'Ficha' : ficha ? titulo : undefined
    });
    if (!p) {
      return pagina(topo, '<div class="card"><div class="aviso azulbox" role="note">Entre na sua conta de ' + rotulo + ' para ver os seus compradores.</div>' +
        '<p class="cmp-acoes-ficha"><a class="btn azul" href="' + esc(area) + '">Ir para a área de trabalho</a></p></div>');
    }
    const perfil = { papel, id: p.id, nome: p.nome };
    if (!ficha) return pagina(topo, G.tela({ perfil }));
    return pagina(topo, (imoveis ? G.telaImoveis({ perfil, id: ficha }) : G.telaFicha({ perfil, id: ficha })) ||
      '<div class="card"><div class="errbox" role="alert">Não existe comprador com o código ' + esc(ficha) + ' entre os seus.</div></div>');
  }
  LS.acao('cmp-spc', G.verSpc);
  UI.ligarBusca(texto => {
    if (['lider', 'meus'].includes(LS.rota().split('/')[0])) G.buscar(texto);
  });

  // ---------- roteador ----------
  const atual = () => API.obter(LS.rota().split('/')[1]);
  const TELAS = {
    basico: r => telaForm(r, 'basico'),
    pedido: telaPedido,
    resumo: telaResumo,
    enviado: telaEnviado,
    detalhar: telaDetalhar,
    vender: telaVender,
    imovel: r => telaForm(r, 'imovel'),
    escolha: telaEscolha,
    financeiro: telaFinanceiro,
    troca: telaTroca,
    permuta: r => telaForm(r, 'permuta'),
    conferir: telaConferir,
    favoritos: telaFavoritos,
    corretor: telaCorretor,
    area: telaArea
  };
  const NOMES = {
    pedido: 'Prezado comprador',
    enviado: 'Resumo enviado',
    detalhar: 'Vamos detalhar o seu pedido',
    vender: 'Vamos ajudar na sua venda',
    escolha: 'Perfil financeiro',
    troca: 'Deseja fazer permuta?',
    conferir: 'Resumo do cadastro',
    area: 'Área de trabalho',
    favoritos: 'Meus favoritos',
    corretor: 'Falar com meu corretor'
  };
  function rotear(rota) {
    const p = rota.split('/');
    if (p[0] !== 'c' && !['', 'link', 'lembrar'].includes(p[0])) F = null;
    if (['meus', 'lider'].includes(p[0])) {
      const papel = p[0] === 'lider' ? 'lider' : 'corretor';
      if (p[1] === 'ficha') return [p[0] + '-ficha', 'Ficha do comprador · ' + (p[2] || ''), telaGrade(papel, p[2] || '?')];
      if (p[1] === 'imoveis') return [p[0] + '-imoveis', 'Imóveis compatíveis · ' + (p[2] || ''), telaGrade(papel, p[2] || '?', { daFicha: p[3] === 'ficha' })];
      return [p[0], papel === 'lider' ? 'Compradores da equipe' : 'Meus compradores', telaGrade(papel)];
    }
    if (p[0] === 'link') return ['link', 'Convidar comprador', telaLink()];
    if (p[0] === 'lembrar') return ['lembrar', 'Quero lembrar', telaLembrar()];
    if (p[0] === 'c') {
      const r = API.obter(p[1]);
      if (!r) {
        return ['nao-encontrado', 'Comprador não encontrado', pagina(topoCadastro('Cadastro'),
          '<div class="card"><div class="errbox">Comprador ' + esc(p[1] || '') + ' não encontrado neste navegador.</div><p class="cmp-acoes-ficha">' +
          botao('← Login rápido', 'ir', { v: '' }) + '</p></div>')];
      }
      const tm = ehDono(r) && TM.tela(p[2], r);
      if (tm) {
        F = null;
        const topo = UI.topo({ titulo: tm.titulo, trilha: tm.trilha, conta: contaComprador(r) });
        return [tm.id, tm.titulo + ' · ' + r.id, '<div class="principal cheia">' + topo + tm.html + '</div>'];
      }
      // Endereço de uma etapa que ainda não abriu (ou do resumo antes da hora): vai para a que falta.
      const passo = D.PASSOS.some(x => x.slug === p[2]);
      const fechada = (passo && !API.liberada(r, p[2])) || (p[2] === 'conferir' && !API.concluido(r) && API.proximaTela(r) !== 'conferir');
      // Cadastro enviado: as etapas e as mensagens entre elas não abrem mais para a pessoa; vai para o resumo.
      const preencher = passo || ['pedido', 'resumo', 'escolha', 'troca'].includes(p[2]);
      const aberta = TELAS[p[2]] && !fechada ? p[2] : API.proximaTela(r);
      const tela = preencher && API.travado(r) ? 'conferir' : aberta;
      if (F && (F.id !== r.id || F.slug !== tela)) F = null;
      const nome = D.FORMULARIOS[tela]?.nome || NOMES[tela] || 'Cadastro';
      return ['cadastro-' + tela, nome + ' · ' + r.id, TELAS[tela](r)];
    }
    return ['login', 'Login rápido do comprador', telaLogin()];
  }
  LS.acao('ir', el => LS.ir(el.dataset.v || ''));
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: MOD.nome + ' · primeira página do módulo', secoes: D.TUTORIAL }));

  // ---------- "Preencher essa parte" (dados fictícios) ----------
  const whatsappLivre = () => {
    let n = Date.now() % 9000 + 1000;
    while (API.porWhatsapp('1390001' + String(n).padStart(4, '0'))) n = n >= 9999 ? 1000 : n + 1;
    return '(13) 90001-' + n;
  };
  function preencher() {
    if (!F) return LS.toast('Abra um cadastro para preencher.');
    const n = String(Date.now() % 900 + 100);
    const valores = {
      // Número que ainda não existe: um repetido abriria o cadastro de outra pessoa, já terminado.
      login: { login_nome: 'Cláudia Ferraz Monteiro', login_whatsapp: whatsappLivre() },
      link: { link_whatsapp: '(13) 90000-' + n.padStart(4, '0') },
      lembrar: {
        lembrar_nome: 'Cláudia Ferraz Monteiro',
        lembrar_data: new Date(Date.now() + 3 * 86400000).toLocaleDateString('pt-BR'),
        lembrar_obs: 'Quer começar depois das férias.'
      },
      basico: {
        nome_completo: 'Cláudia Ferraz Monteiro',
        email: 'claudia.ferraz@example.invalid',
        cpf: LS.cpfTeste(+n * 13),
        origem: 'Instagram',
        corretor_indicacao: LS.cadastroBasico.corretoresAtivos()[0],
        aceite_lgpd: true,
        aceite_whatsapp: true
      },
      resumo: { cidade_compra: 'Santos', resumo_texto: 'Apartamento de 2 dormitórios em Santos, perto da praia, até R$ 600 mil, para mudar em até 6 meses.' },
      imovel: {
        tipo_imovel: ['Apartamento', 'Casa'],
        finalidade: 'Morar',
        nao_pode_faltar: 'Varanda e vaga coberta.',
        cidades_interesse: 'Santos, São Vicente',
        bairros: 'Gonzaga, Embaré',
        valor_de: 'R$ 400.000,00',
        valor_ate: 'R$ 600.000,00',
        dormitorios: '2',
        banheiros: '2',
        vagas: '1',
        area_minima: '60',
        andar: 'Do 4º ao 7º andar',
        elevador: 'Sim',
        lazer: ['Piscina'],
        estado: 'Usado',
        animais: 'Sim',
        animais_obs: 'Um cachorro de porte pequeno.',
        perto_de: ['Praia'],
        praia_distancia: '2 quadras mar',
        prazo: 'Até 6 meses',
        ja_viu: 'Não',
        horario: 'Tarde',
        atendimento: 'WhatsApp'
      },
      financeiro: {
        forma_pagamento: 'Financiamento',
        renda: 'R$ 12.000,00',
        tipo_trabalho: 'CLT',
        entrada: 'R$ 100.000,00',
        fgts: 'R$ 20.000,00',
        bem_troca: 'Não',
        simulacao_agora: 'Depois',
        aceite_declaracao: true
      },
      conferir: { aceite_lgpd: true, autoriza_consulta_spc: true },
      permuta: { permuta_tipo: 'Apartamento', permuta_cidade: 'São Vicente', permuta_bairro: 'Itararé', permuta_valor: 'R$ 280.000,00', permuta_quitado: 'Sim' }
    }[F.slug] || {};
    const formCampos = (D.FORMULARIOS[F.slug]?.secoes || []).flatMap(s => s.campos);
    for (const [k, v] of Object.entries(valores)) {
      const f = formCampos.find(c => c.id === k);
      const precisa = f ? LS.campos.precisaPreencher(f, F.d) : LS.vazio(F.d[k]);
      if (!precisa) continue;
      F.d[k] = k === 'nome_completo' ? LS.campos.completarNome(F.d[k], v) : v;
    }
    F.erros = {};
    if (F.id && D.FORMULARIOS[F.slug]) API.acoes.rascunho(F.id, F.slug, F.d);
    LS.render();
    LS.toast('Dados fictícios preenchidos. Confira e continue.');
  }

  LS.app = {
    modulo: MOD,
    _tela: null,
    render(rota) {
      const [id, nome, html] = rotear(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela;
    },
    podePreencher: () => !!F,
    // Etapas, mensagens entre elas e resumo antes do envio (prototipo/prototipo.js esconde o Quem sou eu).
    emCadastro: () => {
      const [c, id, tela] = LS.rota().split('/');
      const r = c === 'c' && !['area', 'favoritos', 'corretor', 'mensagens', 'todas-mensagens', 'suporte', 'meus-suportes'].includes(tela) ? API.obter(id) : null;
      return !!r && !API.concluido(r);
    },
    podeReiniciar: () => true,
    preencher,
    reiniciar() {
      API.acoes.recomecar();
      F = null;
      LS.ir('');
      LS.toast('Prévia reiniciada com os compradores de exemplo.');
    }
  };
  // O botão flutuante do protótipo fala em "voltar ao convite"; aqui ele recomeça a prévia do módulo.
  LS.acao('pt-reiniciar', () => LS.confirmar({
    titulo: 'Recomeçar a prévia',
    texto: 'Os compradores cadastrados neste navegador serão apagados e os de exemplo voltam.',
    sim: 'Recomeçar',
    fn: () => LS.app.reiniciar()
  }), { substituir: true });
  // Outra aba gravou (ex.: a ADM enviou ao líder): redesenha com a base nova.
  API.st.aoAlterarEmOutraAba(['cadastros'], () => LS.render());
  LS.render();
})();
