/* Lojas Comerciais · telas, montadas só com peças do Design Kit (LS.ui, LS.campos, cartas de mensagem e grade padrão).
   Quem usa: o corretor captador (capta lojas em 11 cadastros), o vendedor (link dos cadastros 1-2-3), o proprietário
   (confirmação COD 15 pelo zap) e a ADM interna (11 grades). As regras ficam em lib/api/lojas.js.
   Rotas: #/ (Minhas captações) · #/nova · #/imovel/<LJ-0000>/<cadastro|final|locacao> · #/vendedor/<token> · #/confirmacao/<id> · #/mensagens
          #/adm/<1 a 14> · #/adm/mensagens */
(() => {
  'use strict';

  const LS = window.LS;
  const D = window.LojasDados;
  const V = window.ValidacaoLojas;
  const API = window.ApiLojas;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const st = API.st;
  const MOD = { codigo: 'lojas', nome: 'Lojas Comerciais', sigla: 'LJ' };
  const VIDEOS = window.CaptacaoVideos;
  LS.termos.registrar('lojas', 'lgpd', { titulo: D.TERMOS[11].titulo, texto: D.TERMOS[11].texto });
  const N = D.etapas.length;
  const ULTIMA = D.etapas[N - 1].slug; // ao salvar este cadastro, o imóvel é enviado
  const ETAPA = Object.fromEntries(D.etapas.map((e, i) => [e.slug, { ...e, i }]));
  const PRIMEIRA = D.etapas[0].slug;
  const VENDEDOR_ETAPAS = ['proprietarios', 'inicial', 'especificacoes'];
  const OBRA = ['video', 'm2', 'preco_area', 'certidoes_rede'];
  const rota = (codigo, tela) => 'imovel/' + codigo + '/' + tela;

  // ---------- estado da tela ----------
  const mem = { editando: '', cep: '', cepBuscado: '', msgCat: 'TODAS', vendedor: {}, carta: [], pagina: [] };
  let F = null; // cadastro aberto: { chave, codigo, slug, d, erros, ctx }
  const clone = o => JSON.parse(JSON.stringify(o));
  const rascunhos = () => st.ler('rascunhos', {});
  const temRascunho = chave => Object.hasOwn(rascunhos(), chave);
  function gravarRascunho() {
    if (!F) return;
    const r = rascunhos();
    r[F.chave] = F.d;
    if (!st.gravar('rascunhos', r)) LS.toast('O navegador está sem espaço: remova algumas fotos antes de continuar.');
  }
  function apagarRascunho(chave) {
    const r = rascunhos();
    if (!Object.hasOwn(r, chave)) return;
    delete r[chave];
    st.gravar('rascunhos', r);
  }
  // A finalidade é a mesma no cadastro 1 e no Financeiro: o rascunho do outro cadastro acompanha a resposta salva agora.
  function finalidadeNoRascunho(codigo, slug, finalidade) {
    const outro = { proprietarios: 'financeiro', financeiro: 'proprietarios' }[slug];
    const r = rascunhos();
    const chave = codigo + ':' + outro;
    if (!outro || !finalidade || !Object.hasOwn(r, chave)) return;
    r[chave].finalidade = finalidade;
    st.gravar('rascunhos', r);
  }
  const SEM_ESPACO = 'Não foi possível salvar neste navegador (espaço cheio). Remova algumas fotos e tente de novo.';
  const avisar = (gravou, txt) => LS.toast(gravou ? txt : SEM_ESPACO);
  const limpar = d => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('_')));

  // Tipo de loja marcado no cadastro 2, mesmo antes de salvar: o cadastro 3 mostra só a parte de rua ou só a de shopping.
  function tipoMarcado(loja, ctx) {
    const rascunho = ctx.leitura || ctx.vendedor ? null : rascunhos()[loja.id + ':inicial'];
    return (rascunho || loja.dados.inicial).tipo_loja || '';
  }
  function abrirForm(loja, slug, ctx = {}) {
    const chave = (ctx.vendedor ? 'vendedor:' + ctx.token : loja.id) + ':' + slug;
    if (!F || F.chave !== chave) {
      const salvo = ctx.leitura ? null : rascunhos()[chave];
      F = { chave, codigo: loja.id, slug, d: salvo ? clone(salvo) : clone(loja.dados[slug] || API.vazioEtapa(slug)), erros: {}, ctx };
      mem.cep = '';
      mem.cepBuscado = '';
      if (slug === 'proprietarios') {
        if (!F.d.finalidade && loja.dados.financeiro.finalidade) F.d.finalidade = loja.dados.financeiro.finalidade;
        F.d.por_link = D.POR_LINK.NAO; // o formulário abre sempre pronto para preencher
        if (!(+F.d.n)) Object.assign(F.d, { n: 1, qtd: '1', contato: 'p1' });
      }
    }
    F.d._tipo_loja = tipoMarcado(loja, F.ctx);
    C.definir(V.campos(slug, F.d, F.ctx));
    return F;
  }
  C.ligar(() => F && F.d, (id, redesenhar) => {
    if (!F) return;
    if (id) delete F.erros[id];
    const outra = aoMudar(id);
    gravarRascunho();
    if (redesenhar || outra) LS.render();
  });

  // ---------- reações às respostas (blocos que se repetem, CEP) ----------
  const CAMPOS_DONO = ['uid', 'nome', 'doc', 'cel', 'email', 'civil'];
  const CAMPOS_DIVIDA = ['tipo', 'credor', 'valor'];
  const ler = (d, letra, campos) =>
    Array.from({ length: +d.n || 0 }, (_, k) => Object.fromEntries(campos.map(c => [c, d[letra + (k + 1) + '_' + c]])));
  function escrever(d, letra, campos, lista) {
    Object.keys(d).filter(k => new RegExp('^' + letra + '\\d+_').test(k)).forEach(k => delete d[k]);
    lista.forEach((item, k) => campos.forEach(c => {
      if (item[c] !== undefined && item[c] !== '') d[letra + (k + 1) + '_' + c] = item[c];
    }));
    d.n = lista.length;
  }
  // Cada proprietário leva a própria identificação (uid): a resposta da COD 15 e as certidões seguem a pessoa, não a posição.
  const lerDonos = d => ler(d, 'p', CAMPOS_DONO).map((x, k) => ({ ...x, uid: x.uid || 'p' + (k + 1) }));
  const novoDono = () => ({ uid: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) });
  const qtdDe = n => (n >= 4 ? '4 ou mais' : String(n));
  function ajustarDonos(d) {
    const lista = lerDonos(d);
    const alvo = d.qtd === '4 ou mais' ? Math.max(4, lista.length) : +d.qtd || 1;
    while (lista.length < alvo) lista.push(novoDono());
    escrever(d, 'p', CAMPOS_DONO, lista.slice(0, alvo));
    if (+String(d.contato || '').slice(1) > d.n || !d.contato) d.contato = 'p1';
  }
  function removerDono(d, i) {
    const lista = lerDonos(d).filter((_, k) => k !== i - 1);
    escrever(d, 'p', CAMPOS_DONO, lista);
    d.qtd = qtdDe(d.n);
    const atual = +String(d.contato || '').slice(1);
    d.contato = atual === i || !atual ? 'p1' : atual > i ? 'p' + (atual - 1) : d.contato;
  }
  function sincronizarDividas(d) {
    const tipos = d.tipos || [];
    const mantidas = ler(d, 'd', CAMPOS_DIVIDA).filter(x => tipos.includes(x.tipo));
    tipos.filter(t => !mantidas.some(x => x.tipo === t)).forEach(tipo => mantidas.push({ tipo }));
    escrever(d, 'd', CAMPOS_DIVIDA, mantidas);
  }
  function aoMudar(id) {
    if (!id || !F) return false;
    const d = F.d;
    if (F.slug === 'inicial' && id === 'cep') buscarCep();
    if (F.slug === 'especificacoes' && id === 'vagas') mostrarTipoGaragem();
    if (F.slug === 'financeiro' && id === 'valor_venda') {
      const comissao = document.getElementById('lj-comissao'); // só o valor: redesenhar aqui tiraria o foco a cada tecla
      if (comissao) comissao.textContent = V.textoComissao(d);
    }
    if (F.slug === 'proprietarios') {
      if (id === 'qtd') ajustarDonos(d);
      return id === 'qtd';
    }
    if (F.slug === 'dividas') {
      if (id === 'tipos') sincronizarDividas(d);
      if (/^d\d+_tipo$/.test(id)) d.tipos = [...new Set(ler(d, 'd', CAMPOS_DIVIDA).map(x => x.tipo).filter(Boolean))];
      if (/_valor$/.test(id)) atualizarTotalDividas(); // só o total: redesenhar a tela aqui tiraria o foco a cada tecla
      return id === 'tipos' || id === 'existe';
    }
    return false;
  }
  // Entra ou sai logo depois do campo das vagas, sem redesenhar a tela: quem está digitando não perde o foco.
  function mostrarTipoGaragem() {
    const ids = ['tipo_garagem', 'vaga_escritura'];
    const naTela = ids.map(id => document.querySelector('[data-f="' + id + '"]')?.closest('.campo')).filter(Boolean);
    if (!D.temVaga(F.d)) return naTela.forEach(x => x.remove());
    if (naTela.length) return;
    const campos = V.campos(F.slug, F.d, F.ctx).filter(f => ids.includes(f.id));
    document.querySelector('[data-f="vagas"]')?.closest('.campo').insertAdjacentHTML('afterend', campos.map(f => C.html(f, F.d, F.erros)).join(''));
  }
  function buscarCep() {
    const cep = LS.dig(F.d.cep);
    if (cep.length !== 8) mem.cepBuscado = '';
    if (cep.length !== 8 || mem.cepBuscado === cep || typeof fetch !== 'function') return;
    mem.cepBuscado = cep;
    mem.cep = 'buscando';
    const alvo = F;
    // Sai do campo antes de redesenhar: trocar a tela com o campo em edição dispara outro redesenho no meio deste e dá erro.
    const redesenhar = destino => {
      const foco = document.activeElement?.dataset?.f;
      document.activeElement?.blur?.();
      LS.render();
      document.querySelector('[data-f="' + (foco === 'cep' || !foco ? destino : foco) + '"]')?.focus();
    };
    fetch('https://viacep.com.br/ws/' + cep + '/json/')
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        if (F !== alvo) return;
        if (!j || j.erro) mem.cep = 'nao';
        else {
          Object.assign(F.d, { rua: j.logradouro || F.d.rua || '', bairro: j.bairro || F.d.bairro || '', cidade_uf: j.localidade + ' / ' + j.uf });
          mem.cep = j.logradouro ? 'ok' : 'geral';
          gravarRascunho();
        }
        redesenhar(mem.cep === 'geral' ? 'rua' : 'numero');
      })
      .catch(() => {
        if (F !== alvo) return;
        mem.cep = 'erro';
        redesenhar('rua');
        mem.cepBuscado = ''; // falhou: digitar o mesmo CEP de novo consulta outra vez
      });
  }

  // Cadastro 3: ao sair do campo, "3" vira "3 metros" e "80" vira "80 m²".
  const MEDIDAS = { frente: D.metros, pe_direito: D.metros, area_priv: D.metrosQuadrados, area_mezanino: D.metrosQuadrados };
  document.addEventListener('change', ev => {
    const id = ev.target.dataset?.f;
    if (F?.slug !== 'especificacoes' || !Object.hasOwn(MEDIDAS, id)) return;
    F.d[id] = ev.target.value = MEDIDAS[id](ev.target.value);
    gravarRascunho();
  });
  // Antes do campo do bônus, a COD 17 explica a comissão de 6%: uma vez a cada abertura do cadastro financeiro.
  document.addEventListener('focusin', ev => {
    if (ev.target.dataset?.f !== 'bonus' || F?.slug !== 'financeiro' || F.viuComissao) return;
    const alvo = F;
    ev.target.blur();
    carta(17, API.obter(F.codigo), [['CONTINUAR', () => {
      alvo.viuComissao = true;
      document.querySelector('[data-f="bonus"]')?.focus();
    }]], { fechar: false });
  });
  LS.acao('lj-ver-comissoes', () => {
    if (!F) return;
    F.viuComissao = true; // já leu pelo botão: não abre de novo ao entrar no campo
    carta(17, API.obter(F.codigo), [['CONTINUAR']]);
  });
  // Cadastro 1: link do anúncio externo
  LS.acao('lj-anuncio', () => {
    F.d._link_aberto = true;
    LS.render();
    document.getElementById('lj-link-anuncio')?.focus();
  });
  LS.acao('lj-anuncio-ver', () => {
    const url = V.urlAnuncio(F.d.link_anuncio);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else LS.toast('Cole um link válido para abrir, ex.: https://site.com.br/anuncio.');
  });
  LS.acao('lj-anuncio-tirar', () => {
    delete F.d.link_anuncio;
    delete F.d._link_aberto;
    delete F.erros.link_anuncio;
    gravarRascunho();
    LS.render();
  });

  // ---------- textos e cartas (mensagem padrão do kit) ----------
  // [campo] preenchido pelo app (negrito), ~~alerta~~ em vermelho, ^^destaque^^ em azul e __sublinhado__.
  const texto = (t, v = {}) =>
    esc(t)
      .replace(/\[([^\]]+)\]/g, (x, k) => (v[k] ? '<b>' + esc(v[k]) + '</b>' : x))
      .replace(/~~(.+?)~~/g, '<span class="lj-alerta">$1</span>')
      .replace(/\^\^(.+?)\^\^/g, '<b class="lj-azul">$1</b>').replace(/\*([^*]+)\*/g, '<b>$1</b>')
      .replace(/__(.+?)__/g, '<u>$1</u>');
  // botoes: [[texto, fn(respostas), secundario, exige as escolhas obrigatórias (o clique diz o que falta)]]
  function cartaHTML(cod, valores, { botoes = [], extra = '', fechar = false, inerte = false, act = 'lj-carta' } = {}) {
    const m = D.MENSAGENS[cod];
    const botao = (b, i) =>
      '<button type="button" class="lsm-carta-btn' + (b[2] ? ' lj-sec' : '') + '"' +
      (inerte ? ' tabindex="-1"' : ' data-act="' + act + '" data-i="' + i + '"') + (b[3] ? ' data-trava' : '') + '>👉 ' + esc(b[0]) + '</button>';
    return (
      '<div class="lsmsg lsm-carta" data-cod="' + cod + '" role="' + (inerte ? 'figure' : 'dialog') + '" aria-label="' + esc(m.titulo) + '">' +
      (fechar ? '<button type="button" class="lsm-x" data-act="mfechar" aria-label="Fechar">✕</button>' : '') +
      '<div class="lsm-carta-conteudo"><div class="lsm-carta-tit">' + texto(m.titulo, valores) +
      '</div><span class="lsm-carta-traco" aria-hidden="true"></span>' +
      m.linhas.map(l => '<p class="lsm-carta-p">' + texto(l, valores) + '</p>').join('') +
      (extra ? '<div class="lj-carta-extra">' + extra + '</div>' : '') +
      botoes.map(botao).join('') +
      '<div class="lsm-carta-att">' + texto(m.assinatura || 'Att: Equipe Love Sale', valores) + '</div>' +
      '<img class="lsm-carta-logo" src="' + LS.asset('logo-h.png') + '" alt="Love Sale – Rede de Negócios Imobiliários"></div>' +
      '<div class="lsm-carta-pe"><span>MÓDULO LOJAS COMERCIAIS</span><span class="lsm-cod">CÓD <b>' + m.codigo +
      '</b></span></div></div>'
    );
  }
  function carta(cod, loja, botoes, { extra = '', fechar = true } = {}) {
    mem.carta = botoes.map(b => b[1]);
    const m = document.getElementById('modal');
    m.className = '';
    m.innerHTML = '<div class="mfundo"' + (fechar ? ' data-act="mfechar"' : '') + '></div>' +
      cartaHTML(cod, API.valoresMensagem(loja), { botoes, extra, fechar });
    m.hidden = false;
    setTimeout(() => m.querySelector('.lsm-carta-btn:not([disabled]), .lsm-carta input')?.focus(), 30);
  }
  const respostas = caixa => ({
    opcao: caixa?.querySelector('input[type=radio]:checked')?.value || '',
    marcados: [...(caixa?.querySelectorAll('input[type=checkbox]:checked') || [])].map(i => i.name)
  });
  LS.acao('lj-carta', el => {
    if (faltaNaCarta(el)) return;
    const fn = mem.carta[+el.dataset.i];
    const r = respostas(el.closest('.lsm-carta'));
    LS.fecharModal();
    if (fn) fn(r);
  });
  LS.acao('lj-carta-pagina', el => {
    if (faltaNaCarta(el)) return;
    const fn = mem.pagina[+el.dataset.i];
    if (fn) fn(respostas(el.closest('.lsm-carta')));
  });
  // Botão com data-trava: só segue com uma opção escolhida (se houver opções) e todos os termos obrigatórios marcados.
  // Fica sempre ativo e, no clique, mostra o que falta: desligado, parecia que a mensagem não tinha botão de continuar.
  function faltaNaCarta(bt) {
    if (!('trava' in bt.dataset)) return false;
    const caixa = bt.closest('.lsm-carta');
    const radios = [...caixa.querySelectorAll('input[type=radio]')];
    const termos = [...caixa.querySelectorAll('input[data-obrig]')].filter(c => !c.checked);
    const semOpcao = radios.length > 0 && !radios.some(r => r.checked);
    caixa.querySelector('.lj-carta-falta')?.remove();
    if (!semOpcao && !termos.length) return false;
    const falta = [semOpcao && 'escolha uma opção', termos.length && (termos.length > 1 ? 'marque os ' + termos.length + ' termos' : 'marque o termo que falta')];
    bt.insertAdjacentHTML('beforebegin', '<div class="errbox lj-carta-falta" role="alert">Para continuar, ' + falta.filter(Boolean).join(' e ') + '.</div>');
    (semOpcao ? radios[0] : termos[0]).focus();
    return true;
  }
  document.addEventListener('change', ev => ev.target.closest?.('.lsm-carta')?.querySelector('.lj-carta-falta')?.remove());
  const termoCaixa = (n, { numero = true, obrig = true, valores = {} } = {}) =>
    '<label class="lj-termo"><input type="checkbox" name="termo' + n + '"' + (obrig ? ' data-obrig' : '') + '><span>' +
    (numero ? '<b>Termo ' + n + ' · </b>' : '') + texto(D.TERMOS[n].texto, valores) + '</span></label>';

  // ---------- cabeçalhos e moldura ----------
  // Conta deste navegador (Login ou "Quem sou eu"), relida a cada tela. null = visitante.
  let EU = LS.captacao.conta();
  const minha = m => {
    const loja = m.para === 'corretor' && API.obter(m.reg);
    return !!loja && API.ehDele(EU, loja);
  };
  const msgsCorretor = () => API.mensagens().filter(minha);
  // Cada visão volta para o próprio acesso: nova captação → Captar Imóvel; corretor → Área de trabalho; ADM → Clientes e negócios.
  const TOPO_ADM = { voltar: LS.raiz + 'dashboard-adm/index.html#/setor/clientes-e-negocios', rotuloVoltar: 'Dashboard ADM · Clientes e negócios' };
  const VOLTAR_AREA = { voltar: LS.raiz + 'app/area-trabalho/index.html', rotuloVoltar: 'Área de trabalho' };
  // Última lista aberta nesta aba ('' = Minhas captações, 'adm/N' = grade da ADM). As telas internas voltam para ela.
  const CHAVE_ORIGEM = 'lovesale_lojas_origem';
  let origem = null;
  try { origem = sessionStorage.getItem(CHAVE_ORIGEM); } catch { /* sem armazenamento: vale só enquanto a página estiver aberta */ }
  const marcarOrigem = r => {
    origem = r;
    try { sessionStorage.setItem(CHAVE_ORIGEM, r); } catch { /* idem */ }
  };
  // A lista lembrada pode ser de outra conta: a ADM só volta para as grades e o corretor, para as captações dele.
  const listaDeVolta = () => (!EU?.adm ? '' : origem?.startsWith('adm/') ? origem : 'adm/1');
  // Entrou pela Home › Captar Imóvel: as telas do cadastro voltam para a Home, e não para Minhas captações.
  const pelaHome = () => !EU?.adm && LS.captacao.entrada() === 'home';
  const sair = () => (pelaHome() ? location.assign(LS.captacao.HOME) : LS.ir(listaDeVolta()));
  const voltaLista = () => {
    if (pelaHome()) return { voltar: LS.captacao.HOME };
    const r = listaDeVolta();
    return { voltar: '#/' + r, rotuloVoltar: r ? 'ADM · ' + ABAS[r.split('/')[1] - 1] : 'Minhas captações' };
  };
  // Telas do vendedor e do proprietário: só quem veio de uma lista (simulação) vê o Voltar; quem abre pelo link do zap, não.
  const voltaSimulacao = () => (origem === null || !(EU?.adm || LS.captacao.ehCaptador(EU)) ? { voltar: '' } : voltaLista());
  // Tela final: o Voltar (topo e cartão) leva de volta à tela de onde a pessoa veio.
  // Quando não há página anterior nesta aba, mantém o destino padrão da lista.
  const VOLTAR_ATRAS = { voltar: '#', rotuloVoltar: 'Voltar', atras: true };
  const voltarAtras = () => {
    if (history.length > 1) return history.back();
    sair();
  };
  LS.acao('lj-voltar-final', voltarAtras);
  LS.acao('lj-voltar', sair);
  function menuConta(ativa) {
    if (!EU) return '';
    if (EU.adm) {
      return UI.menuConta({
        nome: EU.nome,
        papel: EU.papel,
        itens: [{ act: 'ir', extra: 'data-v="adm/1"', icone: 'cadastrados', rotulo: 'Captações da rede' }]
      });
    }
    if (!LS.captacao.ehCaptador(EU)) return UI.menuConta({ nome: EU.nome, papel: EU.rotulo || EU.papel });
    const naoLidas = msgsCorretor().filter(m => !m.lida).length;
    return UI.menuConta({
      nome: EU.nome,
      papel: EU.rotulo,
      avisos: naoLidas,
      itens: [
        { act: 'ir', extra: 'data-v=""', icone: 'ficha', rotulo: 'Minhas captações', on: ativa === 'inicio' },
        UI.itemNotificacoes(naoLidas, ativa)
      ]
    });
  }
  const topoCorretor = (titulo, trilha, ativa = '', volta = voltaLista()) => UI.topo({ titulo, trilha, conta: menuConta(ativa), ...volta });
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  const botao = (txt, act, { cls = 'contorno', v = '', id = '', extra = '' } = {}) =>
    '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' + (v !== '' ? ' data-v="' + esc(v) + '"' : '') +
    (id ? ' data-id="' + esc(id) + '"' : '') + extra + '>' + txt + '</button>';

  // Situação do imóvel (código, rede, %, prazo de 72 h, travas)
  function textoPrazo(loja) {
    const s = API.situacaoPrazo(loja);
    if (s === 'COMPLETO') return ['Cadastro 100% completo ✓', false];
    if (s === 'LIBERADO') return ['Exclusividade liberada pela ADM', true];
    if (s === 'SEM_PRAZO') return ['Prazo de 72 h começa ao terminar o cadastro 3', false];
    if (s === 'VENCIDO') return ['⏰ Prazo de 72 h vencido: outro corretor pode pegar a exclusividade', true];
    return ['⏱ Faltam ' + API.horasRestantes(loja) + ' h para completar 100% do cadastro', API.precisaAvisoPrazo(loja)];
  }
  const corRede = { ANALISE: 'amarelo', RECUSADO: 'vermelho', EM_CADASTRO: 'azul', SO_EQUIPE: 'amarelo', NA_REDE: 'verde', LIBERADA: 'cinza' };
  function situacao(loja) {
    const rede = API.situacaoRede(loja);
    const [prazo, alerta] = textoPrazo(loja);
    const faltam = API.pendenciasObrigatorias(loja);
    return (
      '<div class="card lj-situacao"><b>' + esc(loja.id) + '</b>' + UI.selo(rede.txt, corRede[rede.tipo]) +
      '<span>' + API.percentual(loja) + '% do cadastro</span><span class="lj-prazo' + (alerta ? ' alerta' : '') + '"' +
      (alerta ? ' role="alert"' : '') + '>' + esc(prazo) + '</span>' +
      (faltam.length ? '<span>Faltam (obrigatórios *): ' + faltam.map(s => 'cadastro ' + (ETAPA[s].i + 1)).join(', ') + '</span>' : '') +
      (loja.recusadoEm ? '<div class="errbox" role="alert">Motivo da recusa: ' + esc(loja.motivoRecusa) + '</div>' : '') +
      (loja.exclusividadeTravada ? UI.selo('EXCLUSIVIDADE TRAVADA', 'vermelho') : '') +
      (API.podeDefinirExclusividade(loja) && API.podeEditar(EU, loja) ? '<button type="button" class="link" data-act="lj-cod5">Definir exclusividade</button>' : '') +
      (loja.exclusividadeTravada
        ? '<div class="errbox" role="alert">Um proprietário respondeu "Não sou proprietário" na confirmação por zap (' + D.COD(15) + '). ' +
          'A exclusividade está travada até a Rede Love ADM verificar e destravar.</div>'
        : '') +
      '</div>'
    );
  }
  function cascaImovel(loja, titulo, trilha, miolo, { comSituacao = true, volta = null } = {}) {
    // O tipo do imóvel fica no cabeçalho, que não sai da tela ao rolar.
    return pagina(topoCorretor(MOD.nome.toUpperCase() + ' · ' + titulo, trilha, '', volta || voltaLista()), colMain((comSituacao ? situacao(loja) : '') + miolo));
  }

  // ---------- início do módulo (corretor) ----------
  function proximaTela(loja) {
    const pendente = API.pendenciasObrigatorias(loja)[0] || (!loja.finalizadoEm && D.etapas.find(e => !API.salva(loja, e.slug))?.slug);
    return rota(loja.id, pendente || 'final');
  }
  // Primeiro cadastro ainda sem resposta; com tudo preenchido, o 1.
  const formulario = loja => rota(loja.id, D.etapas.find(e => !e.construcao && !API.preenchida(loja, e.slug))?.slug || PRIMEIRA);
  const cel = UI.cel;
  const gb = UI.gbGrade;
  // Sem origem, a grade mostra só o título (sem a linha Origem · Destino e sem a faixa GRID PADRÃO).
  function grade({ id, titulo, origem = '', destino = '', colunas, linhas, vazio = 'Nada por aqui ainda.' }) {
    return (
      '<section class="card"><h3>' + esc(titulo) + '</h3>' +
      (origem ? '<p class="mp">Origem: ' + esc(origem) + ' · Destino: ' + esc(destino) + '</p>' : '') +
      '<label class="g-busca"><span>🔎</span><input data-lj-busca="' + id + '" placeholder="Buscar por código, nome ou situação" ' +
      'aria-label="Buscar em ' + esc(titulo) + '"></label>' +
      '<div class="gpad">' + (origem ? '<div class="gpad-t">GRID PADRÃO LOVE SALE · ' + esc(titulo) + '</div>' : '') +
      '<div class="tabwrap"><table class="gadv" data-lj-grade="' +
      id + '"><thead><tr>' + colunas.map((c, i) => '<th' + (i === colunas.length - 1 ? ' class="acoes"' : '') + '>' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' +
      (linhas.length ? linhas.join('') : '<tr><td colspan="' + colunas.length + '"><div class="tc-vazio"><b>' + esc(vazio) + '</b></div></td></tr>') +
      '</tbody></table></div></div></section>'
    );
  }
  const linha = (cels, acoes, urgente = false) =>
    '<tr' + (urgente ? ' class="lj-urgente"' : '') + '>' + cels.join('') + '<td class="acoes"><div class="g-acoes">' + acoes.join('') + '</div></td></tr>';
  document.addEventListener('input', ev => {
    const id = ev.target.dataset?.ljBusca;
    if (!id) return;
    const q = ev.target.value.trim().toLowerCase();
    document.querySelectorAll('table[data-lj-grade="' + id + '"] tbody tr').forEach(tr => {
      tr.hidden = !!q && !tr.textContent.toLowerCase().includes(q);
    });
  });
  const SO_DEPOIS_DE_ENVIAR = 'Libera depois de FINALIZAR CADASTRO.';
  // '' = a ação pode ser usada; senão, o motivo do bloqueio.
  const motivoFinal = (tipo, { enviado, aprovado, recusado }) => (!['final', 'anuncio'].includes(tipo) ? '' : !enviado ? SO_DEPOIS_DE_ENVIAR
    : recusado ? 'A ADM recusou este cadastro.' : tipo === 'anuncio' && !aprovado ? 'Libera quando a ADM aprovar o cadastro.' : '');
  const abrirBt = codigo => gb({ ico: '📂', txt: 'Abrir', act: 'lj-abrir', id: codigo, prim: true });
  const selo = (txt, cor) => UI.selo(txt, cor);

  // Os mesmos botões da janela de ações, com texto curto: a grade mostra os que couberem e o "Ações" abre todos.
  // Estes vêm primeiro, para aparecerem na linha também nas telas menores.
  const PRIMEIRO = ['exclusiva', 'SPC'];
  const ordem = ({ valor }) => (PRIMEIRO.includes(valor) ? PRIMEIRO.indexOf(valor) : PRIMEIRO.length);
  const ACOES_IMOVEL = D.MAIS_INFO.flatMap(g => g.botoes).map(([valor, txt, curto, tipo]) => ({ valor, ico: txt.split(' ')[0], txt: curto, tipo }))
    .sort((a, b) => ordem(a) - ordem(b));
  // Na ADM, "Venda exclusiva" abre o módulo Contratos Digitáveis; para o corretor continua a mensagem COD 6.
  const actImovel = valor => (valor === 'exclusiva' && EU?.adm ? 'lj-contratos' : 'lj-mi');
  LS.acao('lj-contratos', () => {
    LS.fecharModal();
    window.open(LS.raiz + 'app/adm/contratos/index.html', '_blank', 'noopener');
  });
  // Quem só consulta (líder na captação da equipe, corretor ainda não ativo) vê apenas o Abrir.
  const acoesImovel = l => !API.podeEditar(EU, l) ? [abrirBt(l.codigo)] : [
    abrirBt(l.codigo),
    // Só a ADM vê: aprova na própria linha. Recusar, com o motivo, fica na aba Pendentes.
    ...(EU?.adm ? [gb({ ico: l.aprovado ? '✔' : '👍', txt: l.aprovado ? 'Aprovado' : 'Aprovar', act: 'lj-aprovar', id: l.codigo, motivo: l.bloqueio })] : []),
    gb({ ico: '✏️', txt: 'Editar', act: 'lj-editar', id: l.codigo }),
    ...ACOES_IMOVEL.map(({ tipo, ...b }) => gb({ ...b, act: actImovel(b.valor), id: l.codigo, motivo: motivoFinal(tipo, l) })),
    gb({ ico: '➕', txt: 'Ações', act: 'lj-mais', id: l.codigo, resto: true })
  ];
  // Mesma grade para o corretor (só as dele), o líder (as dele e as da equipe) e a ADM (todas).
  function gradeCaptacoes({ id, titulo, filtro, vazio }) {
    const linhas = API.grades.captacoes(filtro).map(l => linha([
      cel(esc(l.codigo)), cel('<span class="lj-tipo">' + esc(l.tipo) + '</span>'), cel(esc(l.cidade)),
      cel(esc(l.bairro)), cel(esc(l.endereco)), cel(esc(l.proprietario)),
      '<td>' + (l.travada ? selo('TRAVADA', 'vermelho') : selo(l.status, l.status === 'Na rede' ? 'verde' : l.recusado ? 'vermelho' :
        l.status === 'Em cadastro' ? 'azul' :
        'amarelo')) + (l.querComprar ? '<span class="lj-oportunidade">🏠 Quer comprar outro imóvel</span>' : '') + '</td>',
      cel(l.pct + '%'), cel(esc(l.lider)), cel(esc(l.captador))
    ], acoesImovel(l), l.travada));
    return grade({
      id, titulo,
      colunas: ['Cód.', 'Tipo', 'Cidade', 'Bairro', 'Endereço', 'Proprietário', 'Status', 'Cadastro', 'Líder', 'Corretor', 'Ações'],
      linhas, vazio
    });
  }
  function gradeLinks(captador) {
    const cor = s => (s.startsWith('Cadastros') ? 'verde' : s === 'Link vencido' ? 'vermelho' : 'amarelo');
    return grade({
      id: captador ? 'links' : 'g9', titulo: 'GRID 9 · LINKS ENVIADOS AO VENDEDOR', origem: 'Botão 📲 QUERO ENVIAR LINK PARA VENDEDOR PREENCHER!',
      destino: 'Área de trabalho do corretor captador', colunas: ['Cód.', 'Vendedor', 'Enviado em', 'Situação', 'Ações'],
      linhas: API.grades.links(captador).map(l => linha(
        [cel(esc(l.codigo)), cel(esc(l.vendedor)), cel(esc(API.quando(l.enviado))), '<td>' + selo(l.situacao, cor(l.situacao)) + '</td>'],
        [abrirBt(l.codigo), gb({ ico: '👤', txt: 'Abrir como vendedor', act: 'lj-vendedor', id: l.token })]
      )),
      vazio: 'Nenhum link enviado ainda.'
    });
  }
  const telaInicio = () => pagina(topoCorretor('Minhas captações', 'Área de trabalho · Captação de imóveis', 'inicio', VOLTAR_AREA),
    '<main class="conteudo lj-captacoes"><div class="col-main">' +
    (EU.captar
      ? ''
      : '<div class="aviso azulbox" role="status">Seu cadastro de ' + esc(EU.papel.toLowerCase()) +
      ' ainda não está ativo na rede: você pode consultar, mas não captar nem alterar.</div>') +
    gradeCaptacoes({ id: 'minhas', titulo: 'Minhas captações', filtro: l => API.ehDele(EU, l), vazio: 'Você ainda não captou nenhum imóvel.' }) +
    (EU.tipo === 'lider' ? gradeCaptacoes({ id: 'equipe', titulo: 'Captações da minha equipe · só consulta', filtro: l => API.daEquipe(EU, l),
      vazio: 'Sua equipe ainda não captou nenhum imóvel.' }) : '') + '</div></main>');
  function iniciarCaptacao() {
    const loja = EU?.captar && API.acoes.criar({ id: EU.id, nome: EU.nome });
    if (!loja) return LS.toast('Não foi possível criar a captação neste navegador.');
    LS.ir(rota(loja.id, PRIMEIRA), () => carta(14, loja, [[D.MENSAGENS[14].botoes[0], () => {}]]));
  }
  // Entrada pela Home › Captar Imóvel › Lojas comerciais: a COD 1 abre na página e a captação só é criada no "Entendi".
  function telaNova() {
    const botoes = [['ENTENDI · INICIAR CADASTRO', iniciarCaptacao], ['Agora não', () => { location.href = LS.captacao.escolha(); }, true]];
    mem.pagina = botoes.map(b => b[1]);
    return pagina(topoCorretor('Nova captação', 'Captar Imóvel · Lojas comerciais', '', { voltar: LS.captacao.escolha(), rotuloVoltar: 'Captar Imóvel' }),
      colMain('<div class="lj-carta-pagina">' +
        cartaHTML(1, { ...API.valoresMensagem(null), 'nome do corretor': EU.nome }, { botoes, act: 'lj-carta-pagina' }) + '</div>'));
  }
  LS.acao('lj-abrir', el => {
    const loja = API.obter(el.dataset.id);
    if (loja) LS.ir(formulario(loja));
  });
  LS.acao('lj-editar', el => LS.ir(rota(el.dataset.id, PRIMEIRA)));
  LS.acao('lj-vendedor', el => LS.ir('vendedor/' + el.dataset.id));

  // ---------- cadastro (etapa) do corretor ----------
  const travado = (loja, slug) => !ETAPA[slug].obrigatoria && API.preenchida(loja, slug) && mem.editando !== F.chave && !temRascunho(F.chave);
  const estados = (loja, atual) =>
    D.etapas.map((e, i) => ({
      nome: e.nome + (e.obrigatoria ? ' *' : ''),
      contar: !e.construcao,
      estado: i === atual ? 'atual' : API.preenchida(loja, e.slug) ? 'ok' : API.acessivel(loja, e.slug) ? '' : 'bloq',
      msg: 'Termine os cadastros obrigatórios (*) anteriores para abrir este.'
    }));
  function rotuloContinuar(loja, slug) {
    if (slug === ULTIMA) return loja.finalizadoEm ? 'VER TELA FINAL' : 'FINALIZAR CADASTRO';
    return 'CONTINUAR PARA O CADASTRO ' + (ETAPA[slug].i + 2);
  }
  const faixaEditar = () => '<div class="aviso azulbox">Este cadastro já foi salvo. Para mudar, pressione EDITAR. ' +
    botao('✏️ EDITAR', 'lj-editar-etapa', { cls: 'azul mini' }) + '</div>';
  const faixaLeitura = loja => '<div class="aviso azulbox" role="status">Só consulta: captação de ' + esc(loja.captador) +
    '. Quem altera é o captador, com o cadastro ativo, ou a ADM.</div>';
  function secoesHTML(lista) {
    return C.secoesVisiveis(lista, F.d).map(s => C.secao(s, F.d, F.erros)).join('');
  }
  function corpoEtapa(loja, slug) {
    const d = F.d;
    const secoes = V.secoes(slug, d, F.ctx);
    if (slug === 'inicial') {
      const msgCep = {
        '': '', buscando: 'Buscando o endereço…',
        ok: 'Endereço encontrado. Confira abaixo.', nao: 'CEP não encontrado. Preencha o endereço manualmente.',
        geral: 'Este CEP é geral da cidade e não traz a rua. Preencha rua e bairro manualmente.',
        erro: 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'
      }[mem.cep];
      const dup = API.duplicada(d.cep, d.numero, loja.id, d.complemento);
      const end = API.enderecoCompleto(d);
      // o resultado da busca aparece logo abaixo do CEP
      const comAviso = secoes.map(s => ({ ...s, campos: s.campos.map(f => (f.id === 'cep' && msgCep ? { ...f, dica: msgCep } : f)) }));
      return secoesHTML(comAviso) +
        (dup ? '<div class="errbox" role="alert">Imóvel já cadastrado na rede: <b>' + esc(dup.id) + '</b> (captador ' + esc(dup.captador) +
          ') tem o mesmo CEP e número. Não é possível continuar com este endereço — fale com a Rede Love ADM se achar que é um engano.</div>' : '') +
        (end && d.rua ? '<p class="dica lj-pino">📍 Confira o pino do imóvel: <a href="https://www.google.com/maps/search/?api=1&amp;query=' +
          encodeURIComponent(end) + '" target="_blank" rel="noopener noreferrer">ver ' + esc(end) + ' no mapa</a></p>' : '');
    }
    if (slug === 'proprietarios') return corpoProprietarios(loja, secoes);
    if (slug === 'fotos') return corpoFotos();
    if (slug === 'dividas') return corpoDividas(loja, secoes);
    if (slug === 'anexos') return corpoAnexos(secoes);
    if (slug === 'certidoes') return corpoCertidoes(loja, secoes);
    return secoesHTML(secoes);
  }
  function corpoProprietarios(loja, secoes) {
    const d = F.d;
    let html = linkDoDono(loja);
    C.secoesVisiveis(secoes, d).forEach(s => {
      html += C.secao(s, d, F.erros);
      const m = /^PROPRIETÁRIO (\d+)$/.exec(s.titulo);
      if (m && +d.n > 1) html += '<div class="lj-linha-bt">' + botao('Remover proprietário ' + m[1], 'lj-rem-dono', { cls: 'contorno mini', v:
        m[1] }) + '</div>';
      if (m && +m[1] === +d.n) html += '<div class="lj-linha-bt">' + botao('➕ ADICIONAR OUTRO PROPRIETÁRIO', 'lj-add-dono', { cls: 'azul' }) + '</div>';
    });
    return html;
  }
  // Link opcional: o corretor preenche o formulário ou manda para o proprietário e segue com os campos em branco.
  const linkEnviado = loja => loja.linkVendedor?.situacao === 'ENVIADO' && !API.linkExpirado(loja);
  // O botão fica só no cadastro 1 (pedido de 28/12/2026).
  const linkDoDono = loja => (F.ctx.vendedor || F.ctx.leitura ? '' : linkProprietario(loja));
  function linkProprietario(loja) {
    if (loja.linkVendedor?.situacao === 'PREENCHIDO') return '<div class="okbox">O proprietário já preencheu os cadastros 1 - 2 - 3 pelo link ✓</div>';
    const enviado = linkEnviado(loja);
    return '<div class="aviso azulbox lj-link-dono">' + (enviado
      ? 'Link com o nome de <b>' + esc(loja.captador) + '</b>. Cole no WhatsApp do proprietário: o que ele preencher nos cadastros 1 - 2 - 3 volta ' +
        'para cá.' + (API.salva(loja, 'proprietarios') ? '' : ' Enquanto espera, você pode deixar os campos em branco e continuar.') +
        campoLink(loja.linkVendedor)
      : 'Prefere que o proprietário preencha? Copie o link e mande para ele pelo WhatsApp.') +
      '<div class="lj-linha-bt">' + botao('📋 Copiar link para o proprietário', 'lj-link-copiar', { cls: 'azul mini', id: loja.id }) +
      (enviado ? botao('Abrir como vendedor (simulação)', 'lj-vendedor', { cls: 'contorno mini', id: loja.linkVendedor.token }) : '') + '</div></div>';
  }
  // Link enviado e nenhum dado digitado: salva como "o proprietário preenche", sem cobrar os campos.
  const esperaProprietario = loja => F.slug === 'proprietarios' && linkEnviado(loja) && !API.salva(loja, 'proprietarios') &&
    !lerDonos(F.d).some(({ uid, ...x }) => Object.values(x).some(Boolean));
  // Sem limite de pessoas: cada proprietário novo ganha um bloco na própria página.
  LS.acao('lj-add-dono', () => {
    escrever(F.d, 'p', CAMPOS_DONO, [...lerDonos(F.d), novoDono()]);
    F.d.qtd = qtdDe(F.d.n);
    gravarRascunho();
    LS.render();
    document.querySelector('[data-f="p' + F.d.n + '_nome"]')?.focus();
  });
  LS.acao('lj-rem-dono', el => {
    removerDono(F.d, +el.dataset.v);
    F.erros = {};
    gravarRascunho();
    LS.render();
  });

  // Fotos (fachadas sempre primeiro; número embaixo e coração LS no canto)
  const categoriaFoto = v => D.CATEGORIAS_FOTO.find(c => c.v === v) || D.CATEGORIAS_FOTO.find(c => c.v === 'IMOVEL'); // ANUNCIO saiu em 16/12/2026
  const ordenarFotos = fotos => [...fotos.filter(f => f.cat === 'FACHADA'), ...fotos.filter(f => f.cat !== 'FACHADA')];
  // Uma linha por tipo de foto, com os botões do campo de anexo do kit (Anexar e Fotografar).
  function linhaFotos(c, qtd) {
    const planilha = c.v === 'PLANILHA';
    return '<div class="fot-doc-item"><div class="fot-doc-info"><b>' + c.ico + ' ' + esc(c.txt) + '</b><small>' +
      (!planilha ? qtd + ' de ' + c.max + ' fotos'
        : qtd ? qtd + ' planilha' + (qtd > 1 ? 's' : '') : 'Nenhuma planilha') + '</small></div><div class="fot-doc-acoes"><span class="fot-doc-status' + (qtd ? '' : ' pendente') + '">' +
      (qtd ? '✓ Anexado' : 'Pendente') + '</span>' + botao('📎 Anexar', 'lj-foto-cat', { cls: 'azul mini', v: c.v }) +
      '<input type="file" hidden multiple data-lj-foto="' + c.v + '" accept="' + (planilha ? '.xlsx,.xls,.csv,.pdf' : '.jpg,.jpeg,.png,.webp') + '">' +
      (planilha ? '' : botao('📷 Fotografar', 'lj-foto-camera', { cls: 'contorno mini', v: c.v }) +
        '<input type="file" hidden data-lj-foto="' + c.v + '" accept="image/*" capture="environment">') + '</div></div>';
  }
  function corpoFotos() {
    const fotos = F.d.fotos || [];
    const comAlerta = fotos.filter(f => (f.alertas || []).length).length;
    let n = 0;
    const item = (f, i) => {
      const imagem = f.cat !== 'PLANILHA';
      if (imagem) n++;
      const cat = categoriaFoto(f.cat);
      const parada = vizinha => !vizinha || (vizinha.cat === 'FACHADA') !== (f.cat === 'FACHADA');
      return '<div class="pf-galeria-item lj-foto">' +
        (imagem ? '<div class="pf-thumb"><img src="' + esc(f.url) + '" alt="Foto ' + n + ': ' + esc(f.nome) + '"><span class="lj-foto-num">' + n +
          '</span><span class="lj-foto-ls" aria-hidden="true">♡LS</span></div>' : '<div class="lj-planilha" aria-hidden="true">📊</div>') +
        '<div class="lj-foto-info"><b>' + esc(cat.txt) + '</b><span>' + esc(f.nome) + '</span>' +
        (f.alertas || []).map(a => '<span class="alerta">⚠️ ' + esc(a) + '</span>').join('') +
        '<div class="lj-foto-acoes"><button type="button" data-act="lj-foto-mover" data-v="-1" data-id="' + f.id + '" aria-label="Mover para trás"' +
        (parada(fotos[i - 1]) ? ' disabled' : '') + '>↑</button><button type="button" data-act="lj-foto-mover" data-v="1" data-id="' + f.id +
        '" aria-label="Mover para frente"' + (parada(fotos[i + 1]) ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" data-act="lj-foto-remover" data-id="' + f.id + '">Remover</button></div></div></div>';
    };
    const quantas = c => fotos.filter(f => categoriaFoto(f.cat) === c).length;
    return '<section class="secao"><div class="sec-t">PARTE 1 · BOTÕES</div><div class="fot-doc-lista">' +
      D.CATEGORIAS_FOTO.map(c => linhaFotos(c, quantas(c))).join('') + '</div>' +
      (mem.fotoProblemas?.length ? '<div class="errbox" role="alert">' + mem.fotoProblemas.map(esc).join('<br>') + '</div>' : '') +
      (fotos.length && !fotos.some(f => f.cat === 'FACHADA') ? '<div class="aviso">Falta a foto da fachada, que sempre é a primeira dos anúncios.</div>' : '') +
      (comAlerta ? '<div class="aviso" role="status">⚠️ ' + comAlerta + ' foto(s) podem estar escuras ou tremidas. Confira antes de salvar.</div>' : '') +
      (fotos.length ? '<div class="pf-box"><div class="pf-galeria">' + fotos.map(item).join('') + '</div></div>' :
        '<p class="dica">Nenhuma foto anexada ainda.</p>') + '</section>' + VIDEOS.secao(F.d);
  }
  VIDEOS.ligar({
    dados: () => (F?.slug === 'fotos' ? F.d : null),
    mudou() {
      gravarRascunho();
      LS.render();
    }
  });
  LS.acao('lj-foto-cat', el => document.querySelector('input[data-lj-foto="' + el.dataset.v + '"]:not([capture])')?.click());
  LS.acao('lj-foto-camera', el => document.querySelector('input[data-lj-foto="' + el.dataset.v + '"][capture]')?.click());
  LS.acao('lj-foto-remover', el => {
    F.d.fotos = (F.d.fotos || []).filter(f => f.id !== el.dataset.id);
    gravarRascunho();
    LS.render();
  });
  LS.acao('lj-foto-mover', el => {
    const lista = [...(F.d.fotos || [])];
    const de = lista.findIndex(f => f.id === el.dataset.id);
    const para = de + +el.dataset.v;
    if (de < 0 || para < 0 || para >= lista.length) return;
    lista.splice(para, 0, lista.splice(de, 1)[0]);
    F.d.fotos = ordenarFotos(lista);
    gravarRascunho();
    LS.render();
  });
  const LADO_FOTO = 600; // 20 fotos + 3 fachadas precisam caber no armazenamento do navegador
  async function processarFoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, erro) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = erro;
        i.src = url;
      });
      const escala = Math.min(1, LADO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * escala));
      const h = Math.max(1, Math.round(img.naturalHeight * escala));
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const px = ctx.getImageData(0, 0, w, h).data;
      const cinza = new Float32Array(w * h);
      let soma = 0;
      for (let p = 0, i = 0; p < cinza.length; p++, i += 4) {
        cinza[p] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        soma += cinza[p];
      }
      let s = 0;
      let s2 = 0;
      let t = 0;
      for (let y = 1; y < h - 1; y += 2) {
        for (let x = 1; x < w - 1; x += 2) {
          const i = y * w + x;
          const l = cinza[i - w] + cinza[i + w] + cinza[i - 1] + cinza[i + 1] - 4 * cinza[i];
          s += l;
          s2 += l * l;
          t++;
        }
      }
      const alertas = [];
      if (soma / cinza.length < 55) alertas.push('Foto escura');
      if (t && s2 / t - (s / t) ** 2 < 60) alertas.push('Foto pode estar tremida');
      return { url: cv.toDataURL('image/jpeg', 0.6), alertas };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  document.addEventListener('change', async ev => {
    const cat = ev.target.dataset?.ljFoto;
    if (!cat || !F) return;
    const arquivos = [...ev.target.files];
    ev.target.value = '';
    const atual = F;
    const fotos = atual.d.fotos || [];
    const { txt, max } = categoriaFoto(cat);
    const espaco = Math.max(0, max - fotos.filter(f => categoriaFoto(f.cat).v === cat).length);
    const novas = [];
    const problemas = [];
    for (const file of arquivos.slice(0, espaco)) {
      const nome = String(file.name).replace(/[^\p{L}\p{N}.\- ]/gu, '_').slice(0, 120);
      if (cat === 'PLANILHA') {
        if (file.size > 5 * 1024 * 1024) problemas.push(nome + ': arquivo maior que 5 MB.');
        else novas.push({ id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6), cat, nome, url: '', alertas: [] });
        continue;
      }
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
        problemas.push(nome + ': use JPG, PNG ou WEBP de até 10 MB.');
        continue;
      }
      try {
        const r = await processarFoto(file);
        novas.push({ id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6), cat, nome, url: r.url, alertas: r.alertas });
      } catch (e) {
        problemas.push(nome + ': não foi possível ler a imagem.');
      }
    }
    if (arquivos.length > espaco) problemas.push(txt + ': no máximo ' + max + '. Remova uma para trocar.');
    if (F !== atual) return;
    F.d.fotos = ordenarFotos([...fotos, ...novas]);
    mem.fotoProblemas = problemas;
    gravarRascunho();
    LS.render();
  });

  // Dívidas
  function totalDividasHTML(loja) {
    const total = API.totalDividas(F.d);
    const entrada = API.centavos(loja.dados.financeiro.valor_entrada);
    return '<p class="lj-total-txt">Total das dívidas: <b>🔒 ' + (total ? API.moeda(total) : 'R$ 0,00') +
      '</b> (soma das dívidas informadas)</p>' +
      (entrada > 0 && total > entrada ? '<div class="aviso" role="status">⚠️ O total das dívidas passa do valor de entrada informado no cadastro ' +
        D.cad('financeiro') + ' (' +
        API.moeda(entrada) + ').</div>' : '');
  }
  function atualizarTotalDividas() {
    const caixa = document.getElementById('lj-total-dividas');
    const loja = API.obter(F.codigo);
    if (caixa && loja) caixa.innerHTML = totalDividasHTML(loja);
  }
  function corpoDividas(loja, secoes) {
    const d = F.d;
    let html = '';
    C.secoesVisiveis(secoes, d).forEach(s => {
      // a soma fica logo depois da última dívida
      if (/OBSERVAÇÕES/.test(s.titulo) && d.existe === 'Sim' && +d.n) {
        html += '<div id="lj-total-dividas" class="lj-total" aria-live="polite">' + totalDividasHTML(loja) + '</div>';
      }
      html += C.secao(s, d, F.erros);
      const m = /^DÍVIDA (\d+)/.exec(s.titulo);
      if (m) html += '<div class="lj-linha-bt">' + botao('Remover dívida ' + m[1], 'lj-rem-divida', { cls: 'contorno mini', v: m[1] }) + '</div>';
    });
    return html;
  }
  LS.acao('lj-rem-divida', el => {
    const lista = ler(F.d, 'd', CAMPOS_DIVIDA).filter((_, k) => k !== +el.dataset.v - 1);
    escrever(F.d, 'd', CAMPOS_DIVIDA, lista);
    F.d.tipos = (F.d.tipos || []).filter(t => lista.some(x => x.tipo === t));
    F.erros = {};
    gravarRascunho();
    LS.render();
  });

  // Anexos e certidões · documentos (botão verde = anexado). Prévia: só o nome, o tamanho e a data ficam salvos.
  function listaDocs(grupo, itens, mapa, { prefixo = '' } = {}) {
    return '<div class="fot-doc-lista">' + itens.map(([k, txt, ico]) => {
      const chave = prefixo + k;
      const a = mapa[chave];
      return '<div class="fot-doc-item"><div class="fot-doc-info"><b>' + ico + ' ' + esc(txt) + '</b><small>' +
        (a ? esc(a.nome) + ' · ' + Math.max(1, Math.round(a.tamanho / 1024)) + ' KB · incluído em ' + esc(API.quando(a.em)) : 'Nenhum arquivo') +
        '</small></div><div class="fot-doc-acoes">' +
        '<span class="fot-doc-status' + (a ? '' : ' pendente') + '">' + (a ? '✓ Anexado' : 'Pendente') + '</span>' +
        (a ? botao('Remover', 'lj-anexo-remover', { cls: 'contorno mini', id: grupo + '|' + chave }) : '') +
        botao('📎 Anexar', 'lj-anexar', { cls: 'azul mini', id: grupo + '|' + chave + '|' + txt }) +
        botao('📷 Fotografar', 'lj-fotografar', { cls: 'contorno mini', id: grupo + '|' + chave + '|' + txt }) + '</div></div>';
    }).join('') + '</div>';
  }
  function corpoAnexos(secoes) {
    const mapa = F.d.anexos || {};
    const parte = (titulo, itens) => {
      const faltam = itens.filter(([k]) => !mapa[k]);
      return '<section class="secao"><div class="sec-t">' + titulo + '</div><div class="sec-sub" role="status">' +
        (faltam.length ? 'Faltam ' + faltam.length + ' de ' + itens.length + ': ' + faltam.map(x => x[1]).join(', ') + '.'
          : 'Todos os documentos foram anexados ✓') + '</div>' + listaDocs('anexos', itens, mapa) + '</section>';
    };
    return parte('PARTE 1 · DOCUMENTOS DO PROPRIETÁRIO', D.DOCUMENTOS_PROPRIETARIO) +
      parte('PARTE 2 · DOCUMENTOS DO IMÓVEL', D.DOCUMENTOS_IMOVEL) + secoesHTML(secoes);
  }
  function corpoCertidoes(loja, secoes) {
    const d = F.d;
    const pessoas = API.pessoasCertidoes(loja.dados.proprietarios);
    const total = pessoas.length * D.CERTIDOES_PESSOAIS.length;
    const feitas = pessoas.reduce((s, p) => s + D.CERTIDOES_PESSOAIS.filter(([k]) => d.pessoais?.[p.id + ':' + k]).length, 0);
    const imovel = D.CERTIDOES_IMOVEL.filter(([k]) => d.imovel?.[k]).length;
    const situacaoDe = (anexadas, todas, sufixo) => (anexadas === todas
      ? 'Todas as certidões foram anexadas ✓'
      : 'Faltam ' + (todas - anexadas) + ' de ' + todas + sufixo);
    return '<section class="secao"><div class="sec-t">PARTE 1 · CERTIDÕES PESSOAIS DOS PROPRIETÁRIOS</div>' +
      '<div class="sec-sub" role="status">' + (total ? situacaoDe(feitas, total, ' certidões pessoais.')
        : 'Cadastre os proprietários no cadastro 1 para ver as certidões pessoais.') + '</div>' +
      pessoas.map(p => '<h4 class="kicker">' + esc(p.papel) + ': ' + esc(p.nome) + '</h4>' +
        listaDocs('pessoais', D.CERTIDOES_PESSOAIS, d.pessoais || {}, { prefixo: p.id + ':' })).join('') + '</section>' +
      '<section class="secao"><div class="sec-t">PARTE 2 · CERTIDÕES DO IMÓVEL</div>' +
      '<div class="sec-sub" role="status">' + situacaoDe(imovel, D.CERTIDOES_IMOVEL.length, '.') + '</div>' +
      listaDocs('imovel', D.CERTIDOES_IMOVEL, d.imovel || {}) + '</section>' +
      secoesHTML(secoes);
  }
  const anexar = camera => el => {
    const [grupo, chave, txt] = el.dataset.id.split('|');
    const alvo = F;
    C.anexar({
      nome: txt, camera,
      fn: file => {
        if (F !== alvo) return;
        F.d[grupo] = { ...(F.d[grupo] || {}), [chave]: { nome: file.name, tamanho: file.size, em: API.iso() } };
        gravarRascunho();
        setTimeout(LS.render);
      }
    });
  };
  LS.acao('lj-anexar', anexar(false));
  LS.acao('lj-fotografar', anexar(true));
  LS.acao('lj-anexo-remover', el => {
    const [grupo, chave] = el.dataset.id.split('|');
    const mapa = { ...(F.d[grupo] || {}) };
    delete mapa[chave];
    F.d[grupo] = mapa;
    gravarRascunho();
    LS.render();
  });

  // No cadastro 3, o subtítulo diz qual tipo de loja está sendo preenchido.
  const subtitulo = e => (e.slug === 'especificacoes' && F.d._tipo_loja) || e.sub;
  function telaEtapa(loja, slug) {
    const e = ETAPA[slug];
    const trilha = 'Lojas comerciais · ' + loja.id + ' · Cadastro ' + (e.i + 1) + ' de ' + N;
    if (!API.acessivel(loja, slug)) {
      F = null;
      return cascaImovel(loja, e.titulo, trilha, UI.progresso({ etapas: estados(loja, e.i), atual: e.i, pct: API.percentual(loja), legenda: false }) +
        '<div class="card"><div class="aviso">Termine os cadastros obrigatórios anteriores para abrir este.</div><div class="lj-linha-bt">' +
        botao('Voltar ao cadastro 1', 'ir', { cls: 'azul', v: rota(loja.id, PRIMEIRA) }) + '</div></div>');
    }
    const leitura = !API.podeEditar(EU, loja);
    abrirForm(loja, slug, leitura ? { leitura } : {});
    const bloq = leitura || travado(loja, slug);
    const corpo = corpoEtapa(loja, slug);
    return cascaImovel(loja, e.titulo, trilha,
      UI.progresso({ etapas: estados(loja, e.i), atual: e.i, pct: API.percentual(loja), legenda: false }) +
      (leitura ? faixaLeitura(loja) : bloq ? faixaEditar() : '') +
      UI.formEtapa({
        n: e.i + 1,
        total: N,
        titulo: e.titulo,
        sub: subtitulo(e),
        nErros: Object.keys(F.erros).length,
        voltar: true,
        avancar: (bloq ? '' : 'SALVAR · ') + (leitura && slug === ULTIMA ? 'VER TELA FINAL' : rotuloContinuar(loja, slug)) + ' →',
        actAvancar: bloq ? 'lj-seguir' : 'lj-salvar',
        corpo: (bloq ? '<fieldset class="lj-trava" disabled>' + corpo + '</fieldset>' : corpo)
      }), { comSituacao: slug !== PRIMEIRA || API.situacaoPrazo(loja) !== 'SEM_PRAZO' || loja.exclusividadeTravada });
  }
  const lojaAtual = () => {
    const m = /^imovel\/([^/]+)/.exec(LS.rota());
    return m ? API.obter(m[1]) : null;
  };
  LS.acao('lj-editar-etapa', () => {
    if (!F || F.ctx.leitura) return;
    mem.editando = F.chave;
    LS.render();
    setTimeout(() => document.querySelector('.card.form input:not([type=file]), .card.form textarea')?.focus());
  });
  LS.acao('etapa', el => {
    const vend = /^vendedor\/(.+)$/.exec(LS.rota());
    if (vend) {
      const fase = mem.vendedor[vend[1]];
      if (typeof fase === 'number' && +el.dataset.i < fase) {
        mem.vendedor[vend[1]] = +el.dataset.i;
        F = null;
        LS.render();
      }
      return;
    }
    const loja = lojaAtual();
    if (loja) LS.ir(rota(loja.id, D.etapas[+el.dataset.i].slug));
  });
  LS.acao('voltar-etapa', () => {
    const vend = /^vendedor\/(.+)$/.exec(LS.rota());
    if (vend) {
      mem.vendedor[vend[1]] = Math.max(0, mem.vendedor[vend[1]] - 1);
      F = null;
      LS.render();
      return;
    }
    const loja = lojaAtual();
    const i = loja && F ? ETAPA[F.slug].i : 0;
    if (!i) return sair();
    LS.ir(rota(loja.id, D.etapas[i - 1].slug));
  });
  const rolarErro = () => setTimeout(() => document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  LS.acao('lj-seguir', () => {
    const loja = lojaAtual();
    if (loja && F) seguir(F.slug, loja, false);
  });
  LS.acao('lj-salvar', () => {
    const loja = lojaAtual();
    if (!loja || !F || !API.podeEditar(EU, loja)) return;
    const espera = esperaProprietario(loja);
    F.erros = espera ? {} : V.etapa(F.slug, F.d, F.ctx, { duplicada: (cep, n, compl) => API.duplicada(cep, n, loja.id, compl) });
    if (Object.keys(F.erros).length) {
      LS.render();
      rolarErro();
      return;
    }
    const { slug, chave } = F;
    const tipo = F.d._tipo_loja;
    const d = espera ? { finalidade: F.d.finalidade || '', destino: F.d.destino || [], obs: F.d.obs || '', n: 0, por_link: D.POR_LINK.SIM } : limpar(F.d);
    apagarRascunho(chave); // as fotos não cabem duas vezes no navegador: o rascunho sai antes de salvar
    const r = API.acoes.salvar(loja.id, slug, d, EU.adm ? D.ADM : EU.nome);
    if (!r.loja) {
      gravarRascunho();
      LS.toast(SEM_ESPACO);
      return;
    }
    // o cadastro 3 foi salvo com o tipo trocado no 2 e ainda não salvo lá: grava o tipo junto, para os dois combinarem
    if (slug === 'especificacoes' && tipo && tipo !== r.loja.dados.inicial.tipo_loja) {
      r.loja = API.acoes.guardar(loja.id, 'inicial', { ...r.loja.dados.inicial, tipo_loja: tipo }) || r.loja;
    }
    finalidadeNoRascunho(loja.id, slug, d.finalidade);
    mem.editando = '';
    mem.fotoProblemas = [];
    F = null;
    LS.render(); // se a mensagem for fechada no ✕, a tela atrás já mostra o cadastro salvo
    seguir(slug, r.loja, true, r.novasConfirmacoes);
  });
  function seguir(slug, loja, salvou, novas = 0) {
    const c = loja.id;
    const prox = D.etapas[ETAPA[slug].i + 1]?.slug;
    const ir = s => {
      if (API.acessivel(loja, s)) return LS.ir(rota(c, s));
      // só acontece com o cadastro dos proprietários no link do vendedor: os próximos abrem quando ele terminar
      if (!API.podeEditar(EU, loja)) return LS.toast('O captador ainda não chegou neste cadastro.');
      LS.ir(listaDeVolta(), () => LS.toast('Cadastros salvos. Os próximos abrem quando o vendedor preencher o link (você recebe a ' + D.COD(11) + ').'));
    };
    const semExclusividade = API.podeDefinirExclusividade(loja); // cadastros 1, 2 e 3 salvos, falta a COD 5
    if (!salvou) {
      return prox ? ir(prox) : concluir(loja);
    }
    switch (slug) {
      case 'proprietarios':
      case 'inicial':
        if (novas) LS.toast('Simulação: mensagem ' + D.COD(15) + ' enviada ao zap de ' + novas + ' proprietário(s). Responda pela ADM (grid 11).');
        if (slug === 'proprietarios') return ir('inicial');
        // com o link do vendedor, o cadastro 3 pode já estar salvo: nesse caso falta só a exclusividade
        return carta(2, loja, [semExclusividade
          ? ['ENTENDI · DEFINIR EXCLUSIVIDADE', () => cod5(loja)]
          : ['ENTENDI · CONTINUAR PARA O CADASTRO 3', () => ir('especificacoes')]]);
      case 'especificacoes':
        return semExclusividade ? cod5(loja) : ir(prox);
      case 'chaves':
        if (semExclusividade) return cod5(loja);
        return carta(7, loja, [['ENTENDI · PREENCHER CADASTRO FINANCEIRO', () => ir('financeiro')]]);
      case 'fotos':
        return carta(8, loja, [['CONTINUAR', () => ir('dividas')]]);
      case 'dividas':
        return carta(4, loja, [
          ['CONTINUAR PARA O CADASTRO ' + D.cad('anexos'), () => ir('anexos')],
          ['FAZER DEPOIS · FINALIZAR AGORA', () => concluir(loja), true]
        ]);
      default:
        return prox ? ir(prox) : concluir(loja);
    }
  }
  const concluir = loja => (loja.finalizadoEm || !API.podeEditar(EU, loja) ? LS.ir(rota(loja.id, 'final')) : finalizar(loja.id));
  function finalizar(codigo) {
    const loja = API.acoes.finalizar(codigo);
    if (!loja) return LS.toast('Não foi possível enviar o cadastro neste navegador.');
    LS.ir(rota(codigo, 'final'), () => carta(13, loja, [['CONCLUIR', () => LS.ir(listaDeVolta())]]));
  }

  // ---------- COD 5, COD 6 e os pop-ups das ações do imóvel ----------
  function cod5(loja) {
    const extra = '<div class="lj-pilulas" role="radiogroup" aria-label="Prazo só com a minha equipe">' +
      D.DIAS_EQUIPE.map(n => '<label class="lj-pilula"><input type="radio" name="lj_cod5" value="' + n + '"> ' + n + ' dias</label>').join('') + '</div>' +
      '<label class="lj-opcao"><input type="radio" name="lj_cod5" value="REDE">' +
        '<span>Quero enviar agora mesmo <b class="lj-azul">para toda a rede</b> poder vender.</span></label>' +
      termoCaixa(1, { numero: false }) + termoCaixa(2, { numero: false }) +
      '<p class="dica">Escolha uma opção e marque os dois termos para confirmar.</p>';
    carta(5, loja, [['CONFIRMAR E CONTINUAR', r => {
      const escolha = r.opcao === 'REDE' ? { tipo: 'REDE', dias: 0 } : { tipo: 'EQUIPE', dias: +r.opcao };
      const depois = API.acoes.confirmarExclusividade(loja.id, escolha);
      if (!depois) return LS.toast(SEM_ESPACO);
      LS.render();
      if (!depois.exclusividade) return LS.toast('A exclusividade deste imóvel está travada ou foi liberada pela ADM.');
      LS.toast('Exclusividade confirmada. Faltam ' + API.horasRestantes(depois) + ' h para completar 100% do cadastro.');
      const destino = proximaTela(depois);
      const etapa = ETAPA[destino.split('/').pop()];
      carta(16, depois, [['ENTENDI · ' + (etapa ? 'CONTINUAR PARA O CADASTRO ' + (etapa.i + 1) : 'VER TELA FINAL'), () => LS.ir(destino)]]);
    }, false, true]], { extra });
  }
  LS.acao('lj-cod5', () => {
    const loja = lojaAtual();
    if (loja && API.podeDefinirExclusividade(loja)) cod5(loja);
  });
  // naLinha: ações que já aparecem na linha da grade e por isso não se repetem aqui.
  function abrirMaisInfo(codigo, naLinha = []) {
    const loja = API.obter(codigo);
    if (!loja) return;
    const estado = { enviado: !!loja.finalizadoEm, aprovado: !!loja.aprovadoEm, recusado: !!loja.recusadoEm };
    const grupos = D.MAIS_INFO.map(g => ({ ...g, botoes: g.botoes.filter(([v]) => !naLinha.includes(v)) })).filter(g => g.botoes.length);
    const corpo = (grupos.length ? '' : '<p class="mp">Todas as ações já estão na linha.</p>') +
      grupos.map(g => '<section class="lj-grupo"><h4>' + esc(g.titulo) + '</h4><div class="lj-acessos">' +
      g.botoes.map(([v, txt, , tipo]) => {
        const trava = motivoFinal(tipo, estado);
        // Bloqueada: mesma aparência; o clique explica o motivo (g-bloq do kit).
        const acao = trava ? 'g-bloq" data-acao="' + actImovel(v) + '" data-motivo="' + trava : actImovel(v);
        return '<button type="button" class="btn contorno' + (tipo === 'obra' ? ' obra' : '') + '" data-act="' + acao + '" data-v="' + v + '" data-id="' +
          esc(codigo) + '"><span>' + esc(txt.toUpperCase()) + '</span>' +
          (tipo === 'obra' ? '<small>em construção</small>' : '') + '</button>';
      }).join('') + '</div></section>').join('');
    LS.modal({ titulo: 'MAIS INFORMAÇÕES · ' + codigo + ' · P12', corpo, classe: 'lj-modal-acoes', botoes: [{ txt: '✖ Fechar', cls: 'contorno' }] });
  }
  LS.acao('lj-mais', el => abrirMaisInfo(el.dataset.id, [...(el.closest('.g-acoes')?.querySelectorAll('.gb[data-v]') || [])].map(b => b.dataset.v)));
  LS.acao('lj-mi', el => {
    const { v: acao, id: codigo } = el.dataset;
    LS.fecharModal();
    const loja = API.obter(codigo);
    if (!loja) return;
    if (OBRA.includes(acao)) return LS.toast('🚧 Em construção.');
    if (acao === 'credito') return LS.toast('💳 Análise de crédito do comprador: destino a definir pelo gestor (???).');
    if (acao === 'link') return modalLink(codigo);
    if (acao === 'matricula') return modalMatricula(loja);
    if (acao === 'exclusiva') {
      const aceito = API.termoAceito(loja, 3);
      return carta(6, loja, [['ENTENDI', r => {
        if (!aceito && r.marcados.includes('termo3')) {
          avisar(API.acoes.aceitarTermo(codigo, 3), 'Termo 3 aceito.');
        }
      }]], { extra: aceito ? '<div class="okbox">Termo 3 já aceito para este imóvel ✓</div>' : termoCaixa(3, { obrig: false }) });
    }
    if (acao === 'lista') {
      return carta(10, loja, [['ENTENDI', () => {
        avisar(API.acoes.registrarListaDocumentos(codigo), 'Simulação: lista de documentações enviada ao vendedor.');
        LS.render();
      }]]);
    }
    if (D.PEDIDOS[acao]) modalPedido(loja, acao);
  });
  const urlLink = link => location.href.split('#')[0] + '#/vendedor/' + link.token;
  const campoLink = link => '<label class="campo lj-link"><div class="rot">Link do vendedor · vale até ' + esc(API.quando(link.expiraEm)) +
    '</div><input class="inp ok" readonly value="' + esc(urlLink(link)) + '"></label>';
  // Devolve a captação com um link que ainda vale; cria outro se não houver ou se venceu.
  function comLink(codigo) {
    const loja = API.obter(codigo);
    const link = loja?.linkVendedor;
    if (link && (link.situacao === 'PREENCHIDO' || !API.linkExpirado(loja))) return loja;
    const nova = API.acoes.enviarLink(codigo);
    if (!nova) LS.toast(SEM_ESPACO);
    return nova;
  }
  function copiarLink(codigo) {
    const loja = comLink(codigo);
    if (loja) copiar(urlLink(loja.linkVendedor), 'Link copiado com o nome de ' + loja.captador + '.');
  }
  LS.acao('lj-link-copiar', el => {
    copiarLink(el.dataset.id);
    LS.render();
  });
  function modalLink(codigo) {
    const loja = comLink(codigo);
    if (!loja) return;
    const link = loja.linkVendedor;
    const preenchido = link.situacao === 'PREENCHIDO';
    LS.modal({
      titulo: '📲 Link para o vendedor preencher',
      corpo: '<p class="mp">Link dos cadastros 1 - 2 - 3 com o nome de <b>' + esc(loja.captador) + '</b>. O que o vendedor preencher volta para este ' +
        'cadastro e você recebe a mensagem ' + D.COD(11) + '.</p>' +
        (preenchido ? '<div class="okbox">O vendedor já preencheu os cadastros 1 - 2 - 3.</div>' : '') + campoLink(link),
      botoes: [
        { txt: 'Copiar link', cls: 'azul', fn: () => { copiarLink(codigo); return false; } },
        { txt: 'Abrir como vendedor (simulação)', cls: 'contorno', fn: () => LS.ir('vendedor/' + link.token) },
        ...(preenchido ? [] : [{
          txt: 'Gerar novo link (7 dias)', cls: 'contorno', fn: () => {
            if (!API.acoes.enviarLink(codigo)) return LS.toast(SEM_ESPACO);
            setTimeout(() => modalLink(codigo));
          }
        }]),
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  }
  function copiar(txt, aviso) {
    const ok = () => LS.toast(aviso);
    const falha = () => LS.toast('Não foi possível copiar. Selecione o link e copie manualmente.');
    try {
      navigator.clipboard.writeText(txt).then(ok, falha);
    } catch (e) {
      falha();
    }
  }
  function modalPedido(loja, tipo) {
    const p = D.PEDIDOS[tipo];
    LS.modal({
      titulo: p.txt,
      corpo: '<p class="mp">' + esc(p.destino) + '</p>' +
        (p.termo ? '<p class="dica">Antes de enviar, o proprietário precisa aceitar o termo ' + p.termo + ' (na versão real, por mensagem de zap ' +
          'clicável). Nesta prévia, marque abaixo para simular o aceite.</p>' + termoCaixa(p.termo, { obrig: false }) : ''),
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Confirmar pedido',
          cls: 'verm',
          fn: caixa => {
            if (p.termo && !caixa.querySelector('input[name="termo' + p.termo + '"]').checked) {
              LS.toast('Marque o termo ' + p.termo + ' para confirmar.');
              return false;
            }
            avisar(API.acoes.pedir(loja.id, tipo), 'Pedido registrado. Acompanhe na ADM interna.');
            LS.render();
          }
        }
      ]
    });
  }
  function modalMatricula(loja) {
    const m = loja.dados.anexos.anexos?.MATRICULA;
    const { documentacao: d5, dividas: d8 } = loja.dados;
    const item = (rot, val) => '<div class="rs-l largo"><small>' + esc(rot) + '</small><b>' + esc(val) + '</b></div>';
    const donos = API.proprietarios(loja.dados.proprietarios);
    LS.modal({
      titulo: '📄 Analisar matrícula (somente leitura)',
      corpo: !m ? '<div class="aviso">Anexe a matrícula no cadastro ' + D.cad('anexos') + ' para a IA analisar.</div>'
        : '<div class="aviso">RESULTADO SIMULADO: na versão com backend a IA lê o arquivo "' + esc(m.nome) + '" e responde estes 5 pontos.</div>' +
          '<div class="rs-grade">' + item('M² de construção (matrícula)', '???') + item('Cadastro de prefeitura', d5.iptu || '???') +
          item('Últimos proprietários', donos.length ? donos.map(p => p.nome + ' (' + (LS.mascarar('doc', p.doc) || '—') + ')').join('; ') : '???') +
          item('Cláusulas proibitivas de venda', d5.clausula || 'Nenhuma encontrada (exemplo)') +
          item('Financiamento em aberto', d8.existe === 'Sim' && (d8.tipos || []).includes('Financiamento / hipoteca')
            ? 'Consta financiamento / hipoteca (cadastro ' + D.cad('dividas') + ')' : 'Não encontrado (exemplo)') + '</div>'
    });
  }

  // ---------- tela final (P11) e espelho de locação ----------
  // O campo das vagas é livre: só número vira "2 vagas"; texto aparece como foi escrito.
  function textoVagas(v) {
    const t = String(v || '').trim();
    if (!t || +t === 0) return '';
    return ' · ' + (/^\d+$/.test(t) ? +t + (+t === 1 ? ' vaga' : ' vagas') : 'vagas: ' + t);
  }
  function telaFinal(loja) {
    const fin = API.finalidade(loja);
    const d6 = loja.dados.financeiro;
    const e3 = loja.dados.especificacoes;
    const rede = API.situacaoRede(loja);
    const status = rede.txt + (loja.exclusividadeTravada ? ' · exclusividade travada'
      : loja.liberadaEm ? (rede.tipo === 'LIBERADA' ? ' pela ADM' : ' · exclusividade liberada pela ADM')
      : loja.exclusividade ? ' · exclusividade de ' + loja.captador : ' · sem exclusividade ainda');
    const area = e3.area_priv ? D.metrosQuadrados(e3.area_priv) + textoVagas(e3.vagas) + (D.temVaga(e3) && e3.tipo_garagem
      ? ' (' + e3.tipo_garagem + ')' : '') : '—';
    const item = (rot, val) => '<div class="rs-l"><small>' + esc(rot) + '</small><b>' + esc(val) + '</b></div>';
        const sub = [loja.dados.inicial.tipo_loja, API.enderecoCompleto(loja.dados.inicial)].filter(Boolean).join(' · ') || 'Em cadastro';
    const pedidos = loja.pedidos.length
      ? '<h4 class="kicker">PEDIDOS DESTE IMÓVEL</h4><ul class="hist">' + loja.pedidos.map(p => '<li><b>' + esc(D.PEDIDOS[p.tipo].txt) + '</b> · ' +
        esc(API.quando(p.pedidoEm)) + ' · ' + esc(p.situacao === 'CONCLUIDO' ? p.resultado : 'Aguardando') + '</li>').join('') + '</ul>' : '';
    return cascaImovel(loja, 'Loja ' + loja.id, 'Lojas comerciais · ' + loja.id + ' · Tela final',
      '<div class="card form"><div class="form-top"><div><h2>LOJA ' + esc(loja.id) + '</h2><p>' + esc(sub) +
        '</p></div><span class="pill">P11 · Tela final</span></div>' +
      '<div class="rs-grade">' + item('Cadastro', API.percentual(loja) + '% · ' + (loja.finalizadoEm ? 'enviado' : 'em andamento')) + item('Status', status) +
      (D.temVenda({ finalidade: fin || D.FIN.VENDA }) ? item('Valor de venda', API.moeda(API.centavos(d6.valor_venda))) : '') +
      (D.temLocacao({ finalidade: fin }) ? item('Aluguel pedido', API.moeda(API.centavos(d6.aluguel))) : '') + item('Área', area) + '</div>' +
      '<div class="rodape"><button type="button" class="link" data-act="lj-sobre">SOBRE O MÓDULO · NOTAS E CORREÇÃO</button><div class="linha">' +
      botao('← Voltar', 'lj-voltar-final') +
      botao(!API.podeEditar(EU, loja) ? 'VER CADASTRO' : API.completo(loja) ? 'REVER CADASTRO' : 'CONTINUAR CADASTRO', 'ir', { cls: 'verm', v: formulario(loja) }) +
      '</div></div></div>' +
      '<section class="card">' + pedidos + '<h4 class="kicker">HISTÓRICO</h4><ul class="hist">' +
      loja.historico.slice(-8).reverse().map(h => '<li><b>' + esc(API.quando(h.em)) + '</b> · ' + esc(h.por) + ': ' + esc(h.texto) + '</li>').join('') +
      '</ul></section>', { volta: VOLTAR_ATRAS });
  }
  LS.acao('lj-sobre', () => LS.toast('Sobre o módulo · notas e correção: destino a definir pelo gestor (???).'));
  function telaLocacao(loja) {
    if (!API.espelhoLocacaoAtivo(loja)) {
      return cascaImovel(loja, 'Cadastro de locação', 'Lojas comerciais · ' + loja.id + ' · Locação', '<div class="card"><div class="aviso">' +
        'Este imóvel não está como "Venda ou locação" (campo 54). O cadastro de locação só é criado quando essa opção é escolhida no cadastro ' +
        D.cad('financeiro') + '.' +
        '</div><div class="lj-linha-bt">' + botao('Abrir cadastro ' + D.cad('financeiro'), 'ir', { cls: 'azul', v: rota(loja.id, 'financeiro') }) + '</div></div>');
    }
    const campos = API.espelhoLocacao(loja);
    const faltando = campos.filter(c => c.faltando).length;
    return cascaImovel(loja, 'Cadastro de locação', 'Lojas comerciais · ' + loja.id + ' · espelho do cadastro de venda',
      '<div class="card form"><div class="form-top"><div><h2>CADASTRO DE LOCAÇÃO</h2><p>' + esc(loja.id) + ' · espelho do cadastro de venda</p></div>' +
      '<span class="pill">Locação</span></div><div class="aviso">Cadastro de locação criado pelo app com o que já foi informado na venda. ' + faltando +
      ' campo(s) destacado(s) ainda faltam. O imóvel é anunciado na rede com status de venda e de locação. (Prévia: o setor de locação completo entra ' +
      'numa próxima etapa.)</div><div class="esc-wrap"><table class="esc-tab"><thead><tr><th>Campo</th><th>Valor</th><th>Onde ' +
        'completar</th></tr></thead><tbody>' +
      campos.map(c => '<tr' + (c.faltando ? ' class="lj-falta"' : '') + '><td><b>' + esc(c.rotulo) + '</b></td><td>' + esc(c.valor) + '</td><td>' +
        (c.faltando && c.slug ? botao('Cadastro ' + (ETAPA[c.slug].i + 1), 'ir', { cls: 'link', v: rota(loja.id, c.slug) })
          : c.faltando ? 'Pendente de decisão do gestor' : '✓') + '</td></tr>').join('') +
      '</tbody></table></div><div class="rodape"><span></span><div class="linha">' + botao('← Voltar', 'lj-voltar') + '</div></div></div>');
  }

  // ---------- link do vendedor (COD 9 + cadastros 1-2-3) ----------
  function telaVendedor(token) {
    const loja = API.lista().find(l => l.linkVendedor?.token === token);
    const topo = UI.topo({ titulo: 'Cadastro do seu imóvel', trilha: 'Rede Love Sale · link enviado pelo seu corretor', ...voltaSimulacao(), tutorial: false });
    const so = html => pagina(topo, colMain(html));
    if (!loja) return so('<div class="card"><div class="errbox">Link inválido ou substituído por um mais novo. Peça ao seu corretor um novo link.</div></div>');
    const fase = mem.vendedor[token] ?? 'cod9';
    if (fase === 'fim') {
      return so('<div class="card"><div class="okbox">Obrigado! Seus cadastros foram enviados ao corretor ' + esc(loja.captador) +
        '. Ele já recebeu o aviso (mensagem ' + D.COD(11) + ') e vai continuar o cadastro do imóvel.</div></div>');
    }
    if (loja.linkVendedor.situacao === 'PREENCHIDO') {
      return so('<div class="card"><div class="okbox">Este link já foi preenchido. Obrigado! Qualquer ajuste, fale com o corretor ' +
        esc(loja.captador) + '.</div></div>');
    }
    if (API.linkExpirado(loja)) {
      return so('<div class="card"><div class="errbox">Este link venceu (vale 7 dias). Peça ao corretor ' + esc(loja.captador) + ' um novo link.</div></div>');
    }
    if (fase === 'cod9') {
      F = null;
      mem.pagina = [() => {
        mem.vendedor[token] = 0;
        LS.render();
        window.scrollTo(0, 0);
      }];
      const v = API.valoresMensagem(loja);
      return so('<p class="dica">Simulação: esta é a tela que o vendedor vê ao abrir o link recebido por WhatsApp.</p><div class="lj-carta-pagina">' +
        cartaHTML(9, v, { botoes: [['INICIAR CADASTRO', null, false, true]], act: 'lj-carta-pagina', extra: termoCaixa(5, { valores: v }) + termoCaixa(7) }) +
        '</div>');
    }
    const slug = VENDEDOR_ETAPAS[fase];
    const e = ETAPA[slug];
    abrirForm(loja, slug, { vendedor: true, token });
    const ultimo = fase === VENDEDOR_ETAPAS.length - 1;
    return pagina(UI.topo({ titulo: 'Cadastro do seu imóvel', trilha: 'Link do corretor ' + loja.captador, ...voltaSimulacao(), tutorial: false }),
      colMain(UI.progresso({
        etapas: VENDEDOR_ETAPAS.map((s, i) => ({ nome: ETAPA[s].nome, estado: i === fase ? 'atual' : i < fase ? 'ok' : '' })),
        atual: fase,
        pct: Math.round((fase / 3) * 100),
        legenda: false
      }) + UI.formEtapa({
        n: fase + 1,
        total: 3,
        titulo: e.titulo,
        sub: subtitulo(e),
        nErros: Object.keys(F.erros).length,
        voltar: fase > 0,
        avancar: ultimo ? 'ENVIAR MEUS CADASTROS AO CORRETOR →' : 'SALVAR · CONTINUAR PARA O CADASTRO ' + (fase + 2) + ' →',
        actAvancar: 'lj-vend-salvar',
        corpo: corpoEtapa(loja, slug)
      })));
  }
  LS.acao('lj-vend-salvar', () => {
    const m = /^vendedor\/(.+)$/.exec(LS.rota());
    const loja = m && API.lista().find(l => l.linkVendedor?.token === m[1]);
    if (!loja || !F) return;
    F.erros = V.etapa(F.slug, F.d, F.ctx, { duplicada: (cep, n, compl) => API.duplicada(cep, n, loja.id, compl) });
    if (Object.keys(F.erros).length) {
      LS.render();
      rolarErro();
      return;
    }
    const fase = mem.vendedor[m[1]];
    const { slug, chave } = F;
    apagarRascunho(chave);
    if (!API.acoes.salvar(loja.id, slug, limpar(F.d), API.nomeVendedor(loja) || 'Proprietário').loja ||
      (fase === VENDEDOR_ETAPAS.length - 1 && !API.acoes.concluirLink(loja.id))) {
      gravarRascunho();
      return LS.toast('Não foi possível salvar neste navegador.');
    }
    apagarRascunho(loja.id + ':' + slug);
    mem.vendedor[m[1]] = fase === VENDEDOR_ETAPAS.length - 1 ? 'fim' : fase + 1;
    F = null;
    LS.render();
    window.scrollTo(0, 0);
  });

  // ---------- confirmação do proprietário pelo zap (COD 15) ----------
  function telaConfirmacao(id) {
    const loja = API.lista().find(l => l.confirmacoes.some(c => c.id === id));
    const c = loja?.confirmacoes.find(x => x.id === id);
    const topo = UI.topo({ titulo: 'Confirmação de venda', trilha: 'Mensagem de zap da Rede Love Sale', ...voltaSimulacao(), tutorial: false });
    if (!c) return pagina(topo, colMain('<div class="card"><div class="errbox">Mensagem não encontrada.</div></div>'));
    if (c.resposta) {
      return pagina(topo, colMain('<div class="card"><div class="okbox"><b>Resposta enviada ✓</b><br>' + esc(D.RESPOSTAS_COD15[c.resposta]) +
        '<br>Obrigado, ' + esc(c.proprietarioNome) + '. A Rede Love Sale recebeu sua resposta.</div>' + (EU?.adm ? '<div class="lj-linha-bt">' +
        botao('Voltar à ADM (grid 11)', 'ir', { v: 'adm/11' }) + '</div>' : '') + '</div>'));
    }
    mem.pagina = [r => {
      avisar(API.acoes.responderConfirmacao(loja.id, id, r.opcao), r.opcao === 'NAO_PROPRIETARIO'
        ? 'Resposta registrada. A exclusividade foi travada e o alerta URGENTE apareceu no grid 11 da ADM.'
        : 'Resposta registrada no grid 11 da ADM.');
      LS.render();
    }];
    const extra = Object.entries(D.RESPOSTAS_COD15).map(([v, txt]) => '<label class="lj-opcao"><input type="radio" name="lj_cod15" value="' + v + '"> ' +
      esc(txt) + '</label>').join('');
    return pagina(topo, colMain('<p class="dica">Simulação: esta é a mensagem que chega no WhatsApp de ' + esc(c.proprietarioNome) +
      ' depois dos cadastros 1 e 2.</p><div class="lj-carta-pagina">' +
      cartaHTML(15, API.valoresMensagem(loja), { botoes: [['ENVIAR MINHA RESPOSTA', null, false, true]], act: 'lj-carta-pagina', extra }) + '</div>'));
  }

  // ---------- mensagens do corretor ----------
  function telaMensagens() {
    const itens = msgsCorretor();
    if (itens.some(m => !m.lida)) API.marcarLidas(minha);
    return pagina(topoCorretor('Minhas mensagens', 'Lojas comerciais · Mensagens', 'mensagens'), '<main class="conteudo">' + UI.mensagens({
      categorias: ['AVISOS'],
      ativa: mem.msgCat,
      itens,
      vazioTexto: 'Os avisos do módulo (' + [11, 12, 13].map(D.COD).join(', ') + ' e as oportunidades de negócio) aparecem aqui.'
    }) + '</main>');
  }
  LS.acao('msg-cat', el => {
    mem.msgCat = el.dataset.v;
    LS.render();
  });
  LS.acao('voltar', () => LS.ir(''));

  // ---------- ADM interna: 14 grades, mensagens padrão e relógio da prévia ----------
  const ABAS = ['Captações', 'Prazo 72 h', 'Só equipe', 'Lojas na rede', 'Locação', 'SPC e Serasa', 'Contratos', 'Documentos', 'Links vendedor',
    'Anúncios', 'Confirmações dos proprietários', 'Pendentes', 'Cadastrados', 'Recusados'];
  const corPrazo = { NO_PRAZO: 'azul', VENCIDO: 'vermelho', COMPLETO: 'verde', LIBERADO: 'cinza', SEM_PRAZO: 'cinza' };
  // Aprovação da ADM: o que foi enviado, por situação. As três abas têm as mesmas colunas e os mesmos botões.
  function gradeAprovacao(n) {
    const [lista, origem, destino] = [['pendentes', 'Botão FINALIZAR CADASTRO', 'Aprovação da ADM'], ['cadastrados', 'Botão Quero aprovar', 'Rede Love Sale'],
      ['recusados', 'Botão Recusar', 'Fim do cadastro']][n - 12];
    return grade({ id: 'g' + n, titulo: 'GRID ' + n + ' · CADASTRO DE LOJAS · ' + ABAS[n - 1].toUpperCase(), origem, destino,
      colunas: ['Cód. · tipo', 'Endereço', 'Valor', 'Captador', 'Situação', 'Ações'],
      linhas: API.grades[lista]().map(l => linha([cel(esc(l.codigo), esc(l.tipo)), cel(esc(l.endereco)), cel(esc(l.valor)), cel(esc(l.captador)),
        '<td>' + selo(l.status, l.recusado ? 'vermelho' : l.aprovado ? 'verde' : 'amarelo') + (l.motivo ? '<small>Motivo: ' + esc(l.motivo) + '</small>' : '') +
        '</td>'], [
        abrirBt(l.codigo),
        gb({ ico: '🔎', txt: 'Pedir SPC', act: 'lj-mi', valor: 'SPC', id: l.codigo, motivo: motivoFinal('final', { ...l, enviado: true }) }),
        gb({ ico: '💬', txt: 'Quero falar', act: 'lj-captador', id: l.captador }),
        gb({ ico: '👍', txt: 'Quero aprovar', act: 'lj-aprovar', id: l.codigo, motivo: l.bloqueio, feito: l.aprovado }),
        gb({ ico: '✖', txt: 'Recusar', act: 'lj-recusar', id: l.codigo, motivo: l.bloqueio, feito: l.recusado }),
        gb({ ico: '✔', txt: 'Aprovado', act: 'lj-aprovado', id: l.codigo, feito: l.aprovado,
          motivo: l.aprovado ? 'Este cadastro já foi aprovado.' : l.recusado ? 'Este cadastro foi recusado.' : 'Fica marcado depois de Quero aprovar.' })
      ])) });
  }
  LS.acao('lj-aprovar', el => confirmar('imovel-aprovar', { codigo: el.dataset.id },
    () => API.acoes.aprovar(el.dataset.id)));
  LS.acao('lj-recusar', el => LS.modal({
    titulo: 'Recusar o cadastro · ' + el.dataset.id,
    corpo: '<p class="mp">O cadastro vai para Recusados e o captador recebe o motivo. Não dá para desfazer.</p>' +
      '<label class="campo"><div class="rot">Motivo <span class="ast">*</span></div>' +
      '<textarea class="inp" rows="3" maxlength="400" data-lj-motivo></textarea></label>',
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
      txt: 'Recusar', cls: 'verm',
      fn: caixa => {
        const motivo = caixa.querySelector('[data-lj-motivo]').value.trim();
        if (!motivo) return LS.toast('Escreva o motivo da recusa.'), false;
        avisar(API.acoes.recusar(el.dataset.id, motivo), 'Cadastro recusado. O captador foi avisado (simulação).');
        LS.render();
      }
    }]
  }));
  function gradeAdm(n) {
    const G = API.grades;
    const t = (codigo, x) => codigo + '|' + x;
    switch (n) {
      case 1:
        return gradeCaptacoes({ id: 'g1', titulo: 'Captações', vazio: 'Nenhuma captação ainda.' });
      case 2:
        return grade({ id: 'g2', titulo: 'GRID 2 · EXCLUSIVIDADE – PRAZO DE 72 HORAS', origem: 'Fim dos cadastros 1 - 2 - 3 (regra das 72 horas)',
          destino: 'Rede Love ADM · área de trabalho do corretor captador', colunas: ['Cód.', 'Captador', 'Início', 'Vence em', 'Cadastro',
            'Situação', 'Ações'],
          linhas: G.prazo().map(l => linha([cel(esc(l.codigo)), cel(esc(l.captador)), cel(esc(API.quando(l.inicio))), cel(esc(API.quando(l.vence))),
            cel(l.pct + '%'), '<td>' + selo(API.ROTULO_PRAZO[l.situacao], corPrazo[l.situacao]) + '</td>'], [
            abrirBt(l.codigo),
            gb({ ico: '⏰', txt: 'Avisar', act: 'lj-avisar', id: l.codigo, motivo: l.situacao === 'NO_PRAZO' ? '' : 'Só para captação no prazo de 72 h.' }),
            gb({ ico: '🔓', txt: 'Liberar', act: 'lj-liberar', id: l.codigo, motivo: l.situacao === 'VENCIDO' ? '' : 'Só depois que o prazo de 72 h vencer.' })
          ], l.situacao === 'VENCIDO')) });
      case 3:
        return grade({ id: 'g3', titulo: 'GRID 3 · IMÓVEIS SÓ DA EQUIPE', origem: 'Mensagem ' + D.COD(5) + ' (equipe por 5 / 10 / 15 / 30 / 45 dias)',
          destino: 'Área de trabalho da equipe do captador · ???', colunas: ['Cód.', 'Captador', 'Prazo', 'Termina em', 'Ações'],
          linhas: G.soEquipe().map(l => linha([cel(esc(l.codigo)), cel(esc(l.captador)), cel(l.dias + ' dias'), cel(esc(API.quando(l.termina)))],
            [abrirBt(l.codigo), gb({ ico: '➜', txt: 'Enviar à rede', act: 'lj-rede', id: l.codigo })])) });
      case 4:
        return grade({ id: 'g4', titulo: 'GRID 4 · LOJAS NA REDE', origem: 'Mensagem ' + D.COD(5) + ' (enviar agora para toda a rede) ou fim do prazo da equipe',
          destino: 'Área de trabalho de todos os usuários da rede (sem dados do proprietário)',
          colunas: ['Cód. · tipo', 'Bairro', 'Valor', 'Status', 'Captador', 'Ações'],
          linhas: G.naRede().map(l => linha([cel(esc(l.codigo), esc(l.tipo)), cel(esc(l.bairro)), cel(esc(l.valor)), cel(esc(l.status)), cel(esc(l.captador))],
            [abrirBt(l.codigo), gb({ ico: '💬', txt: 'Captador', act: 'lj-captador', id: l.captador })])) });
      case 5:
        return grade({ id: 'g5', titulo: 'GRID 5 · LOCAÇÃO – LOJAS (VENDA OU LOCAÇÃO)',
          origem: 'Cadastro ' + D.cad('financeiro') + ' · campo 54 = "Venda ou locação, o que acontecer primeiro"',
          destino: 'Setor de locação · área de trabalho do corretor captador',
          colunas: ['Cód.', 'Aluguel pedido', 'Campos faltando', 'Status', 'Ações'],
          linhas: G.locacao().map(l => linha([cel(esc(l.codigo)), cel(esc(l.aluguel)), cel(l.faltando + ' pendente(s)'), cel('Venda e locação')],
            [abrirBt(l.codigo), gb({ ico: '🔁', txt: 'Rever', act: 'lj-g-locacao', id: l.codigo })])) });
      case 6:
        return grade({ id: 'g6', titulo: 'GRID 6 · SPC E SERASA DOS PROPRIETÁRIOS', origem: 'Tela final · botão SPC E SERASA DOS PROPRIETÁRIOS',
          destino: 'Correspondente bancário', colunas: ['Cód.', 'Proprietário', 'CPF', 'Pedido por', 'Data', 'Resultado', 'Ações'],
          linhas: G.spc().map(l => linha([cel(esc(l.codigo)), cel(esc(l.proprietario)), cel(esc(l.documento)), cel(esc(l.pedidoPor)),
            cel(esc(API.quando(l.data))), cel(esc(l.resultado))], [
            abrirBt(l.codigo),
            gb({ ico: '✎', txt: 'Resultado', act: 'lj-concluir', id: t(l.codigo, l.pedidoId) + '|Nada consta (simulado)',
              motivo: l.resultado === 'Aguardando' ? '' : 'Resultado já registrado.' })
          ])) });
      case 7:
        return grade({ id: 'g7', titulo: 'GRID 7 · CONTRATOS DE EXCLUSIVIDADE', origem: 'Tela final · botão CONTRATO DE EXCLUSIVIDADE',
          destino: 'Setor de contratos · ???', colunas: ['Cód.', 'Proprietário', 'Captador', 'Situação', 'Ações'],
          linhas: G.contratos().map(l => linha([cel(esc(l.codigo)), cel(esc(l.proprietario)), cel(esc(l.captador)), cel(esc(l.situacao))], [
            abrirBt(l.codigo),
            gb({ ico: '🖋', txt: 'Assinatura', act: 'lj-concluir', id: t(l.codigo, l.pedidoId) + '|Assinado (simulado)',
              motivo: l.situacao === 'Aguardando assinatura' ? '' : 'Assinatura já registrada.' })
          ])) });
      case 8:
        return grade({ id: 'g8', titulo: 'GRID 8 · DOCUMENTOS E CERTIDÕES',
          origem: 'Cadastros ' + D.cad('anexos') + ' e ' + D.cad('certidoes') + ' (botão verde = anexado)',
          destino: 'Área de trabalho do corretor captador · ???', colunas: ['Cód.', 'Documento', 'Proprietário', 'Situação', 'Ações'],
          linhas: G.documentos().map(l => linha([cel(esc(l.codigo)), cel(esc(l.documento)), cel(esc(l.pessoa)),
            '<td>' + selo(l.ok ? 'Anexado' : 'Pendente', l.ok ? 'verde' : 'amarelo') + '</td>'],
          [gb({ ico: '📎', txt: 'Anexar', act: 'lj-g-anexar', id: t(l.codigo, l.slug) })])) });
      case 9:
        return gradeLinks(null);
      case 10:
        return grade({ id: 'g10', titulo: 'GRID 10 · PEDIDOS DE ANÚNCIO',
          origem: 'Tela final · botões de anúncio (Instagram, Facebook, grupo de zap, ZAP–VivaReal–OLX, Chaves na Mão)', destino: '???',
          colunas: ['Cód.', 'Canal', 'Pedido por', 'Data', 'Situação', 'Ações'],
          linhas: G.anuncios().map(l => linha([cel(esc(l.codigo)), cel(esc(l.canal)), cel(esc(l.pedidoPor)), cel(esc(API.quando(l.data))),
            '<td>' + selo(l.situacao, l.situacao === 'Publicado' ? 'verde' : 'amarelo') + '</td>'], [
            abrirBt(l.codigo),
            gb({ ico: '✔', txt: 'Publicado', act: 'lj-concluir', id: t(l.codigo, l.pedidoId) + '|Publicado', motivo: l.situacao === 'Publicado' ?
              'Já publicado.' : '' })
          ])) });
      default:
        return grade({ id: 'g11', titulo: 'GRID 11 · CONFIRMAÇÃO DOS PROPRIETÁRIOS',
          origem: 'Respostas dos proprietários à mensagem ' + D.COD(15) + ' (zap) · "Não sou proprietário" entra com URGENTE',
          destino: 'Rede Love ADM · corretor captador · líder de vendas',
          colunas: ['Alerta', 'Cód.', 'Proprietário', 'Enviado em', 'Resposta', 'Captador', 'Ações'],
          linhas: G.confirmacoes().map(l => linha([
            '<td>' + (l.urgente ? selo('URGENTE', 'vermelho') : l.reenviar ? selo('+48 h sem resposta', 'amarelo') : '—') + '</td>',
            cel(esc(l.codigo)), cel(esc(l.proprietario)), cel(esc(API.quando(l.enviado))), cel(esc(l.resposta)), cel(esc(l.captador))
          ], [
            abrirBt(l.codigo),
            ...(l.respondida ? [] : [gb({ ico: '📱', txt: 'Responder como proprietário', act: 'lj-responder', id: l.id })]),
            gb({ ico: '↻', txt: 'Reenviar', act: 'lj-reenviar', id: t(l.codigo, l.id), motivo: l.respondida ? 'O proprietário já respondeu.' : '' }),
            ...(l.urgente && l.travada ? [gb({ ico: '🔓', txt: 'Destravar', act: 'lj-destravar', id: l.codigo })] : [])
          ], l.urgente)) });
      case 12:
      case 13:
      case 14:
        return gradeAprovacao(n);
    }
  }
  function contagem(n) {
    const G = API.grades;
    return [G.captacoes(), G.prazo(), G.soEquipe(), G.naRede(), G.locacao(), G.spc(), G.contratos(), G.documentos(), G.links(), G.anuncios(),
      G.confirmacoes(), G.pendentes(), G.cadastrados(), G.recusados()][n - 1].length;
  }
  function topoAdm(trilha, volta = TOPO_ADM) {
    return UI.topo({
      titulo: 'ADM interna · Captação de imóveis',
      trilha,
      conta: menuConta(''),
      ...volta
    });
  }
  function telaAdm(n) {
    const urgentes = API.grades.confirmacoes().filter(l => l.urgente && l.travada).length;
    const compradores = API.grades.captacoes().filter(l => l.querComprar);
    const horas = Math.round(API.deslocamento() / 3600000);
    return pagina(topoAdm('Rede Love ADM · Clientes e negócios · Captação de imóveis'), '<main class="conteudo lj-captacoes"><div class="col-main">' +
      (urgentes ? '<div class="errbox" role="alert">' + selo('URGENTE', 'vermelho') + ' ' + urgentes + ' captação(ões) com resposta "Não sou ' +
        'proprietário" e exclusividade travada. Veja o grid 11.</div>' : '') +
      (compradores.length ? '<div class="aviso azulbox" role="status">🏠 <b>Nova oportunidade de negócio:</b> o proprietário quer comprar outro imóvel com ' +
        'o dinheiro da venda. ' + compradores.map(l => esc(l.codigo) + ' (' + esc(l.proprietario) + ', corretor ' + esc(l.captador) + ')').join(' · ') +
        '.</div>' : '') +
      '<div class="lj-ferramentas">' + botao('✉️ Mensagens padrão (18)', 'ir', { v: 'adm/mensagens' }) + '</div>' +
      '<div class="abas" role="tablist" aria-label="Grades do módulo">' + ABAS.map((txt, i) => '<button type="button" role="tab" aria-selected="' +
        (n === i + 1) + '" class="' + (n === i + 1 ? 'on' : '') + '" data-act="ir" data-v="adm/' + (i + 1) + '">' + (i + 1) + ' · ' + esc(txt) +
        ' <span>' + contagem(i + 1) + '</span></button>').join('') + '</div>' +
      gradeAdm(n) +
      '<section class="card"><h3>Ferramentas da prévia</h3><p class="mp">Relógio da prévia: <b>' + esc(API.quando(API.iso())) + '</b>' +
      (horas > 0 ? ' (adiantado ' + horas + ' h)' : '') + '. Avance o relógio para testar o prazo de 72 h, o aviso ' + D.COD(12) + ' e o reenvio da ' + D.COD(15) + ' em 48 h ' +
      'sem esperar.</p><div class="lj-ferramentas">' + [24, 48, 72].map(h => botao('⏩ +' + h + ' h', 'lj-relogio', { v: h })).join('') +
      botao('↺ Recomeçar prévia', 'lj-recomecar', { cls: 'verm' }) + '</div></section></div></main>');
  }
  function telaAdmMensagens() {
    const valores = { 'nome do corretor': D.CORRETOR, 'código do imóvel': 'LJ-0101', 'endereço completo do imóvel':
      'Av. Ana Costa, 210 · Gonzaga · Santos / SP',
      horas: '72', 'venda / locação': 'venda', 'nome do proprietário': 'Marta Santos (fictícia)', motivo: 'O endereço não confere com a matrícula.' };
    return pagina(topoAdm('Rede Love ADM · Lojas comerciais · Mensagens padrão', voltaLista()), '<main class="conteudo"><div class="col-main">' +
      '<div class="aviso azulbox">Prévia das 18 mensagens padrão do módulo, na ordem em que aparecem. Os campos entre colchetes são preenchidos pelo app. ' +
      'As marcadas como sugeridas foram propostas pela equipe e aguardam o gestor.</div><div class="lj-ferramentas">' +
      botao('← Voltar às grades', 'lj-voltar') + '</div><div class="lj-previas">' +
      D.ORDEM_MENSAGENS.map(cod => {
        const m = D.MENSAGENS[cod];
        return '<div><div class="lj-previa-meta"><b>CÓD ' + m.codigo + '</b>' + (m.sugerida ? ' · ' + selo('sugerida', 'amarelo') : '') + ' · ' + esc(m.quando) +
          '<br>De: ' + esc(m.de) + ' → Para: ' + esc(m.para) + '</div>' +
          cartaHTML(cod, valores, { botoes: m.botoes.map((b, i) => [b, null, i > 0]), inerte: true }) + '</div>';
      }).join('') + '</div></div></main>');
  }
  const confirmar = (id, valores, fn) => LS.confirmar({ ...LS.popup(id, valores), fn: () => { if (!fn()) LS.toast(SEM_ESPACO); LS.render(); } });
  LS.acao('lj-avisar', el => {
    avisar(API.acoes.avisarPrazo(el.dataset.id), D.COD(12) + ' enviada ao captador (simulação).');
    LS.render();
  });
  LS.acao('lj-liberar', el => confirmar('imovel-liberar', { codigo: el.dataset.id },
    () => API.acoes.liberar(el.dataset.id)));
  LS.acao('lj-rede', el => {
    avisar(API.acoes.enviarParaRede(el.dataset.id), 'Imóvel enviado à rede.');
    LS.render();
  });
  LS.acao('lj-captador', el => LS.toast('Conversa com o captador ' + el.dataset.id + ': entra com o backend.'));
  LS.acao('lj-g-locacao', el => LS.ir(rota(el.dataset.id, 'locacao')));
  LS.acao('lj-g-anexar', el => {
    const [codigo, slug] = el.dataset.id.split('|');
    LS.ir(rota(codigo, slug));
  });
  LS.acao('lj-concluir', el => {
    const [codigo, pedido, resultado] = el.dataset.id.split('|');
    avisar(API.acoes.concluirPedido(codigo, pedido, resultado), 'Registrado: ' + resultado + '.');
    LS.render();
  });
  LS.acao('lj-responder', el => LS.ir('confirmacao/' + el.dataset.id));
  LS.acao('lj-reenviar', el => {
    const [codigo, id] = el.dataset.id.split('|');
    avisar(API.acoes.reenviarConfirmacao(codigo, id), D.COD(15) + ' reenviada (simulação).');
    LS.render();
  });
  LS.acao('lj-destravar', el => confirmar('imovel-destravar', { codigo: el.dataset.id },
    () => API.acoes.destravar(el.dataset.id)));
  LS.acao('lj-relogio', el => {
    API.acoes.adiantarRelogio(+el.dataset.v);
    LS.toast('Relógio adiantado ' + el.dataset.v + ' h.');
    LS.render();
  });
  LS.acao('lj-recomecar', () => LS.confirmar({
    titulo: 'Recomeçar a prévia',
    texto: 'Tudo o que foi cadastrado no módulo Lojas Comerciais neste navegador será apagado e os dados de exemplo voltam.',
    sim: 'Recomeçar',
    fn: recomecarTudo
  }));

  // ---------- ações gerais, tutorial e roteador ----------
  LS.acao('ir', el => LS.ir(el.dataset.v || ''));
  LS.acao('sair', () => {
    if (EU?.adm) LS.auth.sair();
    else LS.contaCadastro.sair();
    LS.irHome();
  });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: MOD.nome + ' · primeira página do módulo', secoes: D.TUTORIAL }));

  // Tela que a conta não pode abrir: explica o motivo e leva para a tela certa dela.
  const semAcesso = (titulo, cartao) => (F = null, ['sem-acesso', titulo, pagina(UI.topo({ titulo: 'Lojas Comerciais', trilha: 'Captação de imóveis',
    conta: menuConta(''), voltar: LS.raiz + 'index.html', rotuloVoltar: 'Início' }), colMain(cartao))]);
  // Devolve a tela de bloqueio ou null. O vendedor e o proprietário entram pelo link do zap, sem conta.
  function bloqueio(p) {
    if (p[0] === 'vendedor' || p[0] === 'confirmacao' || EU?.adm && p[0] !== 'nova') return null;
    if (!LS.captacao.ehCaptador(EU) || (p[0] === 'nova' && !EU.captar)) return semAcesso('Acesso à captação', LS.captacao.bloqueio(EU));
    const minhas = ['Minhas captações', '#/'];
    if (p[0] === 'adm') {
      return semAcesso('Acesso da ADM', LS.captacao.cartao('grades-so-adm', { papel: EU.papel }, { acao: minhas }));
    }
    const loja = p[0] === 'imovel' && API.obter(p[1]);
    if (loja && !API.podeVer(EU, loja)) {
      return semAcesso('Captação de outro corretor', LS.captacao.cartao('captacao-de-outro', { codigo: loja.id }, { acao: minhas }));
    }
    return null;
  }

  function rotear(r) {
    EU = LS.captacao.conta();
    const p = r.split('/');
    const barrado = bloqueio(p);
    if (barrado) return barrado;
    if (EU?.adm && ['', 'mensagens'].includes(p[0])) p.splice(0, p.length, 'adm', '1'); // a ADM não capta: a lista dela é a grade
    if (p[0] !== 'imovel' && p[0] !== 'vendedor') {
      F = null;
      mem.editando = '';
    }
    if (p[0] === 'imovel') {
      const loja = API.obter(p[1]);
      if (!loja) {
        return ['nao-encontrada', 'Captação não encontrada', pagina(topoCorretor('Lojas Comerciais', 'Lojas comerciais'),
          colMain('<div class="card"><div class="errbox">' +
          'Captação ' + esc(p[1] || '') + ' não encontrada neste navegador.</div><div class="lj-linha-bt">' + botao('← Voltar', 'lj-voltar') +
          '</div></div>'))];
      }
      const tela = p[2] || proximaTela(loja).split('/')[2];
      if (F && F.codigo !== loja.id) F = null;
      if (F && F.slug !== tela) mem.editando = '';
      if (tela === 'final') return F = null, ['final', 'Tela final · ' + loja.id, telaFinal(loja)];
      if (tela === 'locacao') return F = null, ['locacao', 'Locação · ' + loja.id, telaLocacao(loja)];
      if (ETAPA[tela]) return ['cadastro-' + tela, 'Cadastro ' + (ETAPA[tela].i + 1) + ' · ' + loja.id, telaEtapa(loja, tela)];
    }
    if (p[0] === 'vendedor') return ['vendedor', 'Link do vendedor', telaVendedor(p[1])];
    if (p[0] === 'confirmacao') return ['confirmacao', 'Confirmação do proprietário', telaConfirmacao(p[1])];
    if (p[0] === 'mensagens') return ['mensagens', 'Mensagens', telaMensagens()];
    if (p[0] === 'adm' && p[1] === 'mensagens') return ['adm-mensagens', 'Mensagens padrão', telaAdmMensagens()];
    if (p[0] === 'adm') {
      const n = Math.min(ABAS.length, Math.max(1, +p[1] || 1));
      marcarOrigem('adm/' + n);
      return ['adm-' + n, 'ADM · Grid ' + n, telaAdm(n)];
    }
    marcarOrigem('');
    if (p[0] === 'nova') return ['nova', 'Nova captação', telaNova()];
    LS.captacao.marcarEntrada('lojas');
    return ['inicio', 'Minhas captações', telaInicio()];
  }

  // ---------- dados fictícios para "Preencher essa parte" ----------
  function preencher() {
    if (!F || F.ctx.leitura) return LS.toast('Abra um cadastro para preencher.');
    const n = String(100 + (Date.now() % 800));
    const shopping = F.d._tipo_loja === D.SHOPPING;
    const valores = {
      inicial: { tipo_loja: D.RUA, cep: '11060-001', numero: n, rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' },
      proprietarios: {
        finalidade: D.FIN.VENDA, por_link: D.POR_LINK.NAO, qtd: '1', n: 1, p1_nome: 'Roberto Faria (fictício)', p1_doc: LS.cpfTeste(+n * 7), p1_cel: '(13) 90000-0101',
        p1_email: 'roberto.faria@example.invalid', p1_civil: 'Solteiro(a)', contato: 'p1', destino: [D.COMPRA_OUTRO]
      },
      especificacoes: {
        termo10: true, termo11: true, area_priv: '72 m²', frente: '5,50 metros', situacao: 'Vaga', banheiros: '1',
        vagas: '1', tipo_garagem: 'Demarcada', vaga_escritura: 'Sim', energia: 'Trifásica',
        itens: ['Vitrine', 'Porta de enrolar'],
        ...(shopping ? { shopping: 'Praiamar Shopping', piso: 'Piso L1', luc: n, condominio: 'R$ 2.100,00' }
          : { local_rua: 'Esquina', movimento: 'Alto', estacionamento: 'Zona azul', acessibilidade: 'Rampa', ancoras: 'Supermercado e banco na mesma quadra' })
      },
      anuncios: { canais: [...D.OPCOES.anuncios] },
      chaves: { local: 'Corretor captador', detalhes: 'Visitas de segunda a sábado, das 9h às 18h.' },
      documentacao: { tipo: 'Escritura registrada', matricula: '12.345', cartorio: '1º CRI de Santos', iptu: '00.000.000.000' },
      financeiro: { finalidade: D.FIN.VENDA, valor_venda: 'R$ 850.000,00', valor_entrada: 'R$ 200.000,00', aceita_veiculo: 'Não', aceita_imovel: 'Não' },
      fotos: { fotos: [{ id: 'f-exemplo', cat: 'FACHADA', nome: 'fachada-exemplo.svg', url: C.exemploGenerico('Fachada da loja'), alertas: [] }] },
      dividas: { existe: 'Não' },
      anexos: { anexos: { MATRICULA: { nome: 'matricula-exemplo.pdf', tamanho: 120000, em: API.iso() } } },
      certidoes: { termo4: true }
    };
    const mudou = LS.captacao.completar(F.d, valores[F.slug] || {}, d => V.campos(F.slug, d, F.ctx).filter(f => C.visivel(f, d)));
    if (!mudou) return LS.toast('Esta parte já está preenchida.');
    F.erros = {};
    gravarRascunho();
    LS.render();
    LS.toast('Dados fictícios preenchidos. Confira e salve.');
  }

  LS.app = {
    modulo: MOD,
    _tela: null,
    render(r) {
      const [id, nome, html] = rotear(r);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela;
    },
    // Mesmo botão dos outros módulos (prototipo/): sai do cadastro aberto e volta ao convite para começar outra captação.
    podeReiniciar: () => (!!F && !F.ctx.leitura) || (!!EU?.captar && !/^(vendedor|confirmacao)\b/.test(LS.rota())),
    podePreencher: () => !!F && !F.ctx.leitura,
    preencher,
    reiniciar() {
      const aberto = F;
      if (aberto) apagarRascunho(aberto.chave);
      F = null;
      mem.editando = '';
      // Quem preenche pelo link não tem convite: o cadastro só volta ao que estava salvo.
      if (!EU?.captar || aberto?.ctx.vendedor) {
        LS.render();
        return LS.toast('Cadastro reiniciado.');
      }
      LS.ir('nova');
      if (aberto) LS.toast('Cadastro reiniciado. A captação ' + aberto.codigo + ' continua em Minhas captações.');
    }
  };
  function recomecarTudo() {
    API.acoes.recomecar();
    F = null;
    Object.assign(mem, { editando: '', cep: '', cepBuscado: '', vendedor: {}, fotoProblemas: [] });
    LS.ir(listaDeVolta());
    LS.toast('Prévia reiniciada com os dados de exemplo.');
  }
  // Trocou de conta em outra aba: o que estava aberto pode não ser desta conta.
  LS.captacao.observar(() => {
    F = null;
    LS.fecharModal();
    LS.render();
  });
  LS.render();
})();
