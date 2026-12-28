/* Captação de imóveis · telas de todos os tipos de imóvel menos Lojas, no mesmo desenho de Lojas Comerciais e só com peças do Design Kit
   (LS.ui, LS.campos, cartas de mensagem, grade padrão). O conteúdo de cada tipo vem de window.CaptacaoDados; as regras, de window.ApiCaptacao.
   Rotas: #/ (Minhas captações; para o proprietário, Meus imóveis à venda) ·
   #/nova · #/imovel/<código>/<cadastro|final> · #/ver/<código> (ficha da rede) · #/confirmacao/<id>
          #/proprietario/<token> · #/mensagens · #/adm/<n> · #/adm/mensagens */
(() => {
  'use strict';

  const LS = window.LS;
  const K = window.CaptacaoComum;
  const D = window.CaptacaoDados;
  const V = window.ValidacaoCaptacao;
  const API = window.ApiCaptacao;
  const VIDEOS = window.CaptacaoVideos;
  const UI = LS.ui;
  const C = LS.campos;
  const { esc } = LS;
  const { st } = API;
  const { MOD, CODS } = D;
  const UM = MOD.um.toUpperCase();
  const Um = MOD.um[0].toUpperCase() + MOD.um.slice(1);
  const G = K.genero(MOD.fem);
  const DO_UM = (G.do + ' ' + MOD.um).toUpperCase();
  const N = D.etapas.length;
  const ULTIMA = D.etapas[N - 1].slug;
  const PRIMEIRA = D.etapas[0].slug;
  const ETAPA = Object.fromEntries(D.etapas.map((e, i) => [e.slug, { ...e, i }]));
  // Regras novas: o líder consulta o imóvel da equipe sem os dados do proprietário.
  const COM_DONO = ['proprietarios', 'anexos', 'certidoes'];
  const semDono = r => D.REGRAS_NOVAS && API.daEquipe(EU, r);
  const rota = (codigo, tela) => 'imovel/' + codigo + '/' + tela;

  // ---------- estado da tela ----------
  const mem = { editando: '', cep: '', cepBuscado: '', msgCat: 'TODAS', carta: [], pagina: [],
    fotoProblemas: [], avisado: '', queroIsso: false, enviado: '', dono: {} };
  let F = null; // cadastro aberto: { chave, codigo, slug, d, erros, ctx, continua }
  const rascunhos = () => st.ler('rascunhos', {});
  const temRascunho = chave => Object.hasOwn(rascunhos(), chave);
  const SEM_ESPACO = 'Não foi possível salvar neste navegador (espaço cheio). Remova algumas fotos e tente de novo.';
  const avisar = (gravou, txt) => LS.toast(gravou ? txt : SEM_ESPACO);
  function gravarRascunho() {
    if (!F || F.ctx.leitura) return;
    const r = rascunhos();
    r[F.chave] = limpar(F.d);
    if (!st.gravar('rascunhos', r)) LS.toast('O navegador está sem espaço: remova algumas fotos antes de continuar.');
  }
  function apagarRascunho(chave) {
    const r = rascunhos();
    if (!Object.hasOwn(r, chave)) return;
    delete r[chave];
    st.gravar('rascunhos', r);
  }
  // A finalidade é a mesma no cadastro 1 e no Financeiro: o rascunho do outro cadastro acompanha a resposta salva agora.
  function finalidadeNoRascunho(codigo, slug, d) {
    const v = d[API.COM_FINALIDADE[slug]];
    if (!v) return;
    const r = rascunhos();
    for (const [outro, id] of Object.entries(API.COM_FINALIDADE)) {
      if (outro !== slug && r[codigo + ':' + outro]) r[codigo + ':' + outro][id] = v;
    }
    st.gravar('rascunhos', r);
  }
  // Chaves com "_" na frente são só da tela (contexto de outro cadastro, botão VER): nunca são gravadas.
  const limpar = d => Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith('_')));
  const mudouForm = () => {
    gravarRascunho();
    LS.render();
  };

  function abrirForm(r, slug, ctx = {}) {
    const chave = (ctx.token ? 'proprietario:' + ctx.token : r.id) + ':' + slug;
    if (!F || F.chave !== chave) {
      const salvo = ctx.leitura ? null : rascunhos()[chave];
      F = { chave, codigo: r.id, slug, d: structuredClone(salvo || r.dados[slug] || API.vazioEtapa(slug)), erros: {}, ctx, abriu: true,
        continua: !ctx.leitura && (!!salvo || API.salva(r, slug)) };
      Object.assign(mem, { cep: '', cepBuscado: '', avisado: '', fotoProblemas: [] });
      if (!salvo && !API.salva(r, slug)) D.aoAbrir[slug]?.(F.d, mem.dono[ctx.token] ? { ...r.dados, proprietarios: mem.dono[ctx.token] } : r.dados);
      if (!F.d.finalidade && slug === 'proprietarios' && r.dados.financeiro.finalidade) F.d.finalidade = r.dados.financeiro.finalidade;
      if (slug === 'proprietarios' && !(+F.d.n)) Object.assign(F.d, { n: 1, qtd: '1', contato: 'p1' });
    }
    Object.assign(F.d, D.contexto(r.dados, slug));
    C.definir(V.campos(slug, F.d));
    return F;
  }
  C.ligar(() => F && F.d, (id, redesenhar) => {
    if (!F) return;
    if (id) delete F.erros[id];
    const outra = aoMudar(id);
    gravarRascunho();
    if (redesenhar || outra) LS.render();
    else atualizarCalculos();
  });
  // Campos 🔒 e total das dívidas: só o texto muda, para quem está digitando não perder o foco.
  function atualizarCalculos() {
    const campos = V.campos(F.slug, F.d);
    document.querySelectorAll('[data-cp-calc]').forEach(el => {
      const f = campos.find(x => x.id === el.dataset.cpCalc);
      if (f) el.textContent = V.textoCalc(f, F.d);
    });
    const caixa = document.getElementById('cp-total-dividas');
    if (caixa) caixa.innerHTML = totalDividasHTML(API.obter(F.codigo));
  }

  // ---------- reações às respostas (blocos que se repetem, CEP, imóvel repetido) ----------
  const CAMPOS_DONO = ['uid', 'nome', 'doc', 'cel', 'email', 'civil', 'conj_nome', 'conj_cpf'];
  const CAMPOS_DIVIDA = ['tipo', 'credor', 'valor', 'processo'];
  const ler = (d, letra, campos) =>
    Array.from({ length: +d.n || 0 }, (_, k) => Object.fromEntries(campos.map(c => [c, d[letra + (k + 1) + '_' + c]])));
  function escrever(d, letra, campos, lista) {
    Object.keys(d).filter(k => new RegExp('^' + letra + '\\d+_').test(k)).forEach(k => delete d[k]);
    lista.forEach((item, k) => campos.forEach(c => {
      if (item[c] !== undefined && item[c] !== '') d[letra + (k + 1) + '_' + c] = item[c];
    }));
    d.n = lista.length;
  }
  // Cada proprietário leva a própria identificação (uid): documentos, certidões e aceites seguem a pessoa, não a posição.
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
  const fixas = D.DIVIDAS_FIXAS || {};
  function sincronizarDividas(d) {
    const tipos = (d.tipos || []).filter(t => !fixas[t]);
    const mantidas = ler(d, 'd', CAMPOS_DIVIDA).filter(x => !x.tipo || tipos.includes(x.tipo));
    tipos.filter(t => !mantidas.some(x => x.tipo === t)).forEach(tipo => mantidas.push({ tipo }));
    escrever(d, 'd', CAMPOS_DIVIDA, mantidas);
  }
  const tiposDasDividas = d => [...(d.tipos || []).filter(t => fixas[t]), ...new Set(ler(d, 'd', CAMPOS_DIVIDA).map(x => x.tipo).filter(Boolean))];
  function aoMudar(id) {
    if (!id) return false;
    const d = F.d;
    if (F.slug === 'inicial' && id === 'cep') buscarCep();
    if (F.slug === 'proprietarios' && id === 'qtd') return ajustarDonos(d), true;
    if (F.slug === 'dividas') {
      if (id === 'tipos') sincronizarDividas(d);
      if (/^d\d+_tipo$/.test(id)) d.tipos = tiposDasDividas(d);
      return id === 'tipos' || id === 'existe';
    }
    return false;
  }
  function redesenharComFoco() {
    const el = document.activeElement;
    const id = el?.dataset?.f;
    const pos = id ? el.selectionStart : null;
    setTimeout(() => {
      el?.blur?.();
      LS.render();
      const novo = id && document.querySelector('input[data-f="' + id + '"]');
      novo?.focus();
      if (pos !== null) novo?.setSelectionRange?.(novo.value.length, novo.value.length);
    });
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
  // Captação com os dados da tela no lugar dos salvos, para comparar antes de salvar.
  const comTela = r => ({ ...r.dados, [F.slug]: F.d });
  function avisarRepetido(r, repetir = false) {
    const dup = API.duplicada(r, comTela(r));
    if (!dup) return false;
    if (F.ctx.token) return true; // o proprietário lê o aviso na tela; a mensagem é do corretor
    API.acoes.registrarTentativa(r, dup);
    if (!repetir && mem.avisado === dup.r.id) return true;
    mem.avisado = dup.r.id;
    carta(CODS.duplicado, dup.r, [['ENTENDI']]);
    return true;
  }
  // Ao sair do campo: unidade automática, CPF conferido na hora e imóvel repetido na rede.
  document.addEventListener('change', ev => {
    const id = ev.target.dataset?.f;
    if (!F || !id || F.ctx.leitura) return;
    const f = V.campos(F.slug, F.d).find(x => x.id === id);
    if (f?.un && ev.target.value.trim()) {
      F.d[id] = ev.target.value = K.comUnidade(ev.target.value, f.un);
      gravarRascunho();
      atualizarCalculos();
    }
    const valor = String(F.d[id] || '');
    if (F.slug === 'proprietarios' && /_(doc|cpf)$/.test(id) && valor && K.documento(valor)) documentoErrado(id);
    if (F.slug === 'inicial' && ['cep', 'numero', 'complemento'].includes(id) || F.slug === 'documentacao' && D.COMPARA_DOCUMENTO) {
      conferirRepetido();
    }
  });
  // Mostra (ou tira) o aviso da tela e abre a mensagem, depois que o campo terminou de ser gravado.
  function conferirRepetido() {
    const alvo = F;
    const dup = API.duplicada(API.obter(F.codigo), comTela(API.obter(F.codigo)));
    if (!dup) mem.avisado = '';
    if (!dup && !document.querySelector('#cp-repetido')) return;
    redesenharComFoco();
    if (dup) setTimeout(() => F === alvo && avisarRepetido(API.obter(F.codigo)));
  }
  function documentoErrado(id) {
    F.erros[id] = K.documento(F.d[id]);
    const alvo = F;
    setTimeout(() => {
      if (F !== alvo) return;
      LS.render();
      const focar = () => document.querySelector('[data-f="' + id + '"]')?.focus();
      if (CODS.documento) carta(CODS.documento, API.obter(F.codigo), [['CORRIGIR CPF', () => setTimeout(focar)]]);
    });
  }
  LS.acao('cp-ns', el => {
    if (!F) return;
    const { f, v } = el.dataset;
    F.d[f] = F.d[f] === v ? '' : v;
    delete F.erros[f];
    mudouForm();
  });
  LS.acao('cp-ver', () => {
    if (!F) return;
    F.d._ver = !F.d._ver;
    LS.render();
  });
  // Mensagens que abrem por um botão dentro do cadastro.
  const cartaDe = (cod, fn) => carta(cod, API.obter(F.codigo), [[D.MENSAGENS[cod].botoes[0], fn]]);
  LS.acao('cp-comissao', () => F && cartaDe(CODS.comissao));
  LS.acao('cp-rever-locacao', () => {
    if (!F) return;
    const { codigo } = F;
    cartaDe(CODS.locacao, () => LS.ir(rota(codigo, 'financeiro')));
  });
  // Botão "Ver" da carta de oferecimento: o texto pronto para o locatário e o que diz a lei (Casas).
  LS.acao('cp-carta-locatario', () => {
    const r = F && API.obter(F.codigo);
    if (!r) return;
    const lei = D.LEI_LOCATARIO().map(l => '<p class="mp">' + esc(l) + '</p>').join('');
    LS.modal({
      titulo: 'Carta de oferecimento ao locatário', largo: true,
      corpo: '<p class="mp">Modelo para o proprietário enviar ao locatário antes de vender para outra pessoa. Revise e complete antes de enviar.</p>' +
        '<label class="campo"><div class="rot">Carta</div><textarea class="inp ok" rows="16" data-cp-anuncio>' + esc(D.CARTA_LOCATARIO(comTela(r))) +
        '</textarea></label><h4 class="kicker">O QUE DIZ A LEI</h4>' + lei + '<p class="dica"><a href="' + LS.raiz +
        'app/lei-inquilinato/index.html#art-27" target="_blank" rel="noopener noreferrer">Ver a Lei do Inquilinato completa</a></p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }, { txt: 'Copiar carta', cls: 'azul', fn: copiarAnuncio }]
    });
  });
  LS.acao('cp-obra', () => LS.toast('🚧 Em construção.'));
  LS.acao('cp-anuncio-ver', () => {
    const url = V.urlAnuncio(F?.d.link_anuncio);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
    else LS.toast('Cole um link válido para abrir, ex.: https://site.com.br/anuncio.');
  });

  // ---------- textos e cartas (mensagem padrão do kit) ----------
  // [campo] preenchido pelo app (negrito), ~~alerta~~ em vermelho e ^^destaque^^ em azul.
  const texto = (t, v = {}) => esc(t).replace(/\[([^\]]+)\]/g, (x, k) => (v[k] ? '<b>' + esc(v[k]) +
    '</b>' : x)).replace(/~~(.+?)~~/g, '<span class="lj-alerta">$1</span>')
    .replace(/\^\^(.+?)\^\^/g, '<b class="lj-azul">$1</b>');
  // botoes: [[texto, fn(respostas), secundario, exige os termos obrigatórios (o clique diz o que falta)]]
  function cartaHTML(cod, valores, { botoes = [], extra = '', fechar = false, inerte = false, act = 'cp-carta' } = {}) {
    const m = D.MENSAGENS[cod];
    const bt = (b, i) => '<button type="button" class="lsm-carta-btn' + (b[2] ? ' lj-sec' : '') + '"' +
      (inerte ? ' tabindex="-1"' : ' data-act="' + act + '" data-i="' + i + '"') + (b[3] ? ' data-trava' : '') + '>👉 ' + esc(b[0]) + '</button>';
    return '<div class="lsmsg lsm-carta" role="' + (inerte ? 'figure' : 'dialog') + '" aria-label="' + esc(m.titulo) + '">' +
      (fechar ? '<button type="button" class="lsm-x" data-act="mfechar" aria-label="Fechar">✕</button>' : '') +
      '<div class="lsm-carta-conteudo"><div class="lsm-carta-tit">' + texto(m.titulo, valores) + '</div><span class="lsm-carta-traco" aria-hidden="true"></span>' +
      m.linhas.map(l => '<p class="lsm-carta-p">' + texto(l, valores) + '</p>').join('') +
      (extra ? '<div class="lj-carta-extra">' + extra + '</div>' : '') + botoes.map(bt).join('') +
      '<div class="lsm-carta-att">' + esc(m.assinatura || 'Att: Equipe Love Sale') + '</div>' +
      '<img class="lsm-carta-logo" src="' + LS.asset('logo-h.png') + '" alt="Love Sale – Rede de Negócios Imobiliários"></div>' +
      '<div class="lsm-carta-pe"><span>MÓDULO ' + esc(MOD.nome.toUpperCase()) + '</span><span class="lsm-cod">CÓD <b>' + String(cod).padStart(4, '0') +
      '</b></span></div></div>';
  }
  function carta(cod, r, botoes, { extra = '' } = {}) {
    mem.carta = botoes.map(b => b[1]);
    const m = document.getElementById('modal');
    m.className = '';
    m.innerHTML = '<div class="mfundo" data-act="mfechar"></div>' + cartaHTML(cod, API.valoresMensagem(r), { botoes, extra, fechar: true });
    m.hidden = false;
    setTimeout(() => m.querySelector('.lsm-carta-btn')?.focus(), 30);
  }
  LS.acao('cp-carta', el => {
    if (faltaNaCarta(el)) return;
    const fn = mem.carta[+el.dataset.i];
    const opcao = el.closest('.lsm-carta').querySelector('input[type=radio]:checked')?.value;
    LS.fecharModal();
    fn?.(opcao);
  });
  LS.acao('cp-carta-pagina', el => {
    if (!faltaNaCarta(el)) mem.pagina[+el.dataset.i]?.();
  });
  // Botão com data-trava: só segue com uma opção escolhida (se houver opções) e os termos marcados. Fica sempre ativo e, no clique, mostra o que falta.
  function faltaNaCarta(bt) {
    if (!('trava' in bt.dataset)) return false;
    const caixa = bt.closest('.lsm-carta');
    const opcoes = [...caixa.querySelectorAll('input[type=radio]')];
    const termos = [...caixa.querySelectorAll('input[data-obrig]')].filter(c => !c.checked);
    const semOpcao = opcoes.length > 0 && !opcoes.some(o => o.checked);
    caixa.querySelector('.lj-carta-falta')?.remove();
    if (!semOpcao && !termos.length) return false;
    const falta = [semOpcao && 'escolha uma opção', termos.length && (termos.length > 1 ? 'marque os ' + termos.length + ' termos' : 'marque o termo que falta')];
    bt.insertAdjacentHTML('beforebegin', '<div class="errbox lj-carta-falta" role="alert">Para continuar, ' + falta.filter(Boolean).join(' e ') + '.</div>');
    (semOpcao ? opcoes[0] : termos[0]).focus();
    return true;
  }
  document.addEventListener('change', ev => ev.target.closest?.('.lsm-carta')?.querySelector('.lj-carta-falta')?.remove());
  const termoTexto = (n, r) => {
    const v = API.valoresMensagem(r);
    return texto(D.TERMOS[n].texto, v);
  };
  const termoCaixa = (n, r = null, numero = true) => '<label class="lj-termo"><input type="checkbox" name="termo' + n + '" data-obrig><span>' +
    (numero ? '<b>Termo ' + n + ' · </b>' : '') + termoTexto(n, r) + '</span></label>';
  // Ao terminar o cadastro 3: o imóvel fica um período só com a equipe ou vai para toda a rede (mesma mensagem de Lojas).
  function escolherEquipe(r, depois) {
    const extra = '<div class="lj-pilulas" role="radiogroup" aria-label="Prazo só com a minha equipe">' +
      K.DIAS_EQUIPE.map(n => '<label class="lj-pilula"><input type="radio" name="cp_equipe" value="' + n + '"> ' + n + ' dias</label>').join('') + '</div>' +
      '<label class="lj-opcao"><input type="radio" name="cp_equipe" value="REDE">' +
      '<span>Quero enviar agora mesmo <b class="lj-azul">para toda a rede</b> poder vender.</span></label>' +
      Object.keys(K.TERMOS_EQUIPE).map(n => termoCaixa(n, r, false)).join('') +
      '<p class="dica">Escolha uma opção e marque os dois termos para confirmar.</p>';
    carta(CODS.equipe, r, [[D.MENSAGENS[CODS.equipe].botoes[0], opcao => {
      const feito = API.acoes.escolherEquipe(r.id, opcao === 'REDE' ? { tipo: 'REDE' } : { tipo: 'EQUIPE', dias: +opcao });
      if (!feito) return LS.toast(SEM_ESPACO);
      LS.render();
      LS.toast(opcao === 'REDE' ? 'O imóvel vai para toda a rede depois da aprovação da ADM.' : 'O imóvel fica só com a sua equipe por ' + opcao + ' dias.');
      depois(feito);
    }, false, true]], { extra });
  }
  LS.acao('cp-equipe', el => {
    const r = API.obter(el.dataset.id);
    if (r && API.podeEditar(EU, r) && API.podeEscolherEquipe(r)) escolherEquipe(r, () => {});
  });

  // ---------- cabeçalhos e moldura ----------
  // Conta deste navegador (Login ou "Quem sou eu"), relida a cada tela. null = visitante.
  let EU = LS.captacao.conta();
  const minha = m => {
    const r = m.para === 'corretor' && API.obter(m.reg);
    return !!r && API.ehDele(EU, r);
  };
  const daRede = m => m.para === 'rede';
  const minhasMensagens = () => API.mensagens().filter(m => minha(m) || (daRede(m) && !API.ehDele(EU, API.obter(m.reg) || {})));
  const TOPO_ADM = { voltar: LS.raiz + 'dashboard-adm/index.html#/setor/clientes-e-negocios', rotuloVoltar: 'Dashboard ADM · Clientes e negócios' };
  const VOLTAR_AREA = { voltar: LS.raiz + 'app/area-trabalho/index.html', rotuloVoltar: 'Área de trabalho' };
  // Última lista aberta nesta aba ('' = Minhas captações, 'adm/N' = grade da ADM). As telas internas voltam para ela.
  const CHAVE_ORIGEM = 'lovesale_' + MOD.codigo + '_origem';
  let origem = null;
  try { origem = sessionStorage.getItem(CHAVE_ORIGEM); } catch { /* sem armazenamento: vale só enquanto a página estiver aberta */ }
  const marcarOrigem = r => {
    origem = r;
    try { sessionStorage.setItem(CHAVE_ORIGEM, r); } catch { /* idem */ }
  };
  const listaDeVolta = () => (!EU?.adm ? '' : origem?.startsWith('adm/') ? origem : 'adm/1');
  // Entrou pela Home › Captar Imóvel: as telas do cadastro voltam para a Home, e não para Minhas captações.
  const pelaHome = () => !EU?.adm && LS.captacao.entrada() === 'home';
  const sair = () => (pelaHome() ? location.assign(LS.captacao.HOME) : LS.ir(listaDeVolta()));
  const voltaLista = () => {
    if (pelaHome()) return { voltar: LS.captacao.HOME };
    const r = listaDeVolta();
    return { voltar: '#/' + r, rotuloVoltar: r ? 'ADM · ' + D.GRADES[r.split('/')[1] - 1].aba : 'Minhas captações' };
  };
  // Telas do proprietário: só quem veio de uma lista (simulação) vê o Voltar; quem abre pelo link do zap, não.
  const voltaSimulacao = () => (origem === null || !(EU?.adm || LS.captacao.ehCaptador(EU)) ? { voltar: '' } : voltaLista());
  LS.acao('cp-voltar', sair);
  function menuConta(ativa) {
    if (!EU) return '';
    if (EU.adm) return UI.menuConta({ nome: EU.nome, papel: EU.papel, itens: [{ act: 'ir', extra: 'data-v="adm/1"', icone: 'cadastrados',
      rotulo: 'Captações da rede' }] });
    if (!LS.captacao.ehCaptador(EU)) return UI.menuConta({ nome: EU.nome, papel: EU.rotulo || EU.papel });
    const naoLidas = minhasMensagens().filter(m => !m.lida).length;
    return UI.menuConta({
      nome: EU.nome, papel: EU.rotulo, avisos: naoLidas,
      itens: [{ act: 'ir', extra: 'data-v=""', icone: 'ficha', rotulo: 'Minhas captações', on: ativa === 'inicio' }, UI.itemNotificacoes(naoLidas, ativa)]
    });
  }
  const topoCorretor = (titulo, trilha, ativa = '', volta = voltaLista()) => UI.topo({ titulo, trilha, conta: menuConta(ativa), ...volta });
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  const colLarga = html => '<main class="conteudo lj-captacoes"><div class="col-main">' + html + '</div></main>';
  const botao = (txt, act, { cls = 'contorno', v = '', id = '' } = {}) => '<button type="button" class="btn ' + cls + '" data-act="' + act + '"' +
    (v !== '' ? ' data-v="' + esc(v) + '"' : '') + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + txt + '</button>';
  const selo = (txt, cor) => UI.selo(esc(txt), cor);

  // Relógio das 72 horas e, com o imóvel na rede, o fim da exclusividade.
  function textoPrazo(r) {
    const s = API.situacaoPrazo(r);
    if (r.vendidoEm) return ['Vendido em ' + API.quando(r.vendidoEm), false];
    if (s === 'LIBERADO') return ['Exclusividade encerrada', true];
    const ate = API.exclusivaAte(r);
    if (ate) return ['Exclusividade até ' + dia(ate), false];
    if (r.perdeuEm) return ['Sem exclusividade: 72 horas sem 4 fotos ou 1 vídeo', true];
    if (s === 'CONCLUIDO') return [D.REGRAS_NOVAS ? '4 fotos ou 1 vídeo ✓' : 'concluído', false];
    if (s === 'SEM_PRAZO') return ['72 h começam ao concluir os cadastros ' + (D.REGRAS_NOVAS ? '1, 2 e 3' : '1 e 2'), false];
    if (s === 'VENCIDO') return ['⏰ Prazo de 72 h vencido', true];
    const horas = API.horasRestantes(r);
    return ['⏱ faltam ' + horas + ' h', horas <= Math.max(...D.HORAS_AVISO)];
  }
  const COR = { EM_CADASTRO: 'azul', ANALISE: 'amarelo', SO_EQUIPE: 'amarelo', NA_REDE: 'verde', RECUSADO: 'vermelho', LIBERADA: 'cinza', VENDIDO: 'cinza' };
  const seloSituacao = r => selo(API.situacao(r).txt, COR[API.situacao(r).tipo]);
  const prazoHTML = r => {
    const [txt, alerta] = textoPrazo(r);
    return txt && '<span class="lj-prazo' + (alerta ? ' alerta' : '') + '">' + esc(txt) + '</span>';
  };
  function situacao(r) {
    return '<div class="card lj-situacao"><b>' + esc(r.id) + '</b>' + seloSituacao(r) + (API.exclusiva(r) ? selo('EXCLUSIVO', 'verde') : '') +
      '<span>' + API.percentual(r) + '% do cadastro</span>' + prazoHTML(r) +
      (API.podeEditar(EU, r) && API.podeEscolherEquipe(r) ? botao('Escolher equipe ou rede', 'cp-equipe', { cls: 'azul mini', id: r.id }) : '') + '</div>';
  }
  // O cartão de situação aparece só na tela final: nos formulários ele não entra.
  // O tipo do imóvel fica no cabeçalho, que não sai da tela ao rolar, e na faixa acima das etapas (pedido de 28/12/2026).
  const faixaTipo = r => '<div class="lj-tipo-imovel"><span>Tipo do imóvel</span><b>' + MOD.ico + ' ' + esc(MOD.nome) + '</b><span>' + esc(r.id) + '</span></div>';
  const casca = (r, titulo, trilha, miolo) => pagina(topoCorretor(MOD.nome.toUpperCase() + ' · ' + titulo, MOD.nome + ' · ' + r.id + ' · ' + trilha),
    colMain(faixaTipo(r) + miolo));

  // ---------- grades ----------
  const cel = UI.cel;
  const gb = UI.gbGrade;
  function grade({ id, titulo, origem: de = '', destino = '', colunas, linhas, vazio = 'Nada por aqui ainda.' }) {
    // Mesmo desenho da grade de Lojas Comerciais: cartão com título, origem e destino, busca na largura toda e a tabela do kit.
    return '<section class="card" data-cp-grade="' + id + '"><h3>' + esc(titulo) + '</h3>' +
      (de ? '<p class="mp">Origem: ' + esc(de) + ' · Destino: ' + esc(destino) + '</p>' : '') +
      '<label class="g-busca"><span>🔎</span><input data-cp-busca="' + id + '" placeholder="Buscar por código, nome ou situação" ' +
      'aria-label="Buscar em ' + esc(titulo) + '"></label>' +
      '<div class="gpad">' + (de ? '<div class="gpad-t">GRID PADRÃO LOVE SALE · ' + esc(titulo) + '</div>' : '') +
      '<div class="tabwrap"><table class="gadv"><thead><tr>' +
      [...colunas, 'Ações'].map((c, i) => '<th' + (i === colunas.length ? ' class="acoes"' : '') + '>' + esc(c) + '</th>').join('') +
      '</tr></thead><tbody>' + (linhas.length ? linhas.join('')
        : '<tr><td colspan="' + (colunas.length + 1) + '"><div class="tc-vazio"><b>' + esc(vazio) + '</b></div></td></tr>') +
      '</tbody></table></div></div></section>';
  }
  const linha = (cels, acoes, urgente = false) => '<tr' + (urgente ? ' class="lj-urgente"' : '') + '>' + cels.map(c => (c.startsWith('<td') ? c : cel(c))).join('') +
    '<td class="acoes"><div class="g-acoes">' + acoes.join('') + '</div></td></tr>';
  // Uma página tem várias grades: cada busca filtra só as linhas da própria grade.
  document.addEventListener('input', ev => {
    const caixa = ev.target.dataset?.cpBusca && ev.target.closest('[data-cp-grade]');
    if (!caixa) return;
    const q = ev.target.value.trim().toLowerCase();
    caixa.querySelectorAll('.gadv tbody tr').forEach(tr => {
      tr.hidden = !!q && !tr.textContent.toLowerCase().includes(q);
    });
  });
  const abrirBt = r => gb({ ico: '📂', txt: 'Abrir', act: 'cp-abrir', id: r.id, prim: true });
  const seloPedido = p => '<td>' + selo(p.situacao === 'CONCLUIDO' ? p.resultado : 'Aguardando', p.situacao === 'CONCLUIDO' ? 'verde' : 'amarelo') + '</td>';
  const dia = v => esc(API.quando(v).split(',')[0]);
  // A grade da ADM só pinta o botão depois do clique (LS.gradeCliques). Aqui a cor mostra a resposta gravada: aprovado ou recusado.
  const gbFeito = ({ feito, ...b }) => (feito ? gb(b).replace('class="gb', 'class="gb feito') : gb(b));
  const falarBt = r => gb({ ico: '💬', txt: 'Quero falar', act: 'cp-falar', id: r.id });
  const acaoBt = (r, a) => gb({ ico: a.ico, txt: a.curto || a.txt, act: 'cp-acao', id: r.id, valor: a.v, motivo: API.motivoAcao(r, a.v),
    feito: r.pedidos.some(p => p.tipo === a.v) });
  // Grade das captações, igual à de Lojas Comerciais: as mesmas colunas para o corretor, o líder e a ADM.
  const COLUNAS = ['Cód.', 'Tipo', 'Cidade', 'Bairro', 'Endereço', 'Proprietário', 'Status', 'Cadastro', 'Líder', 'Corretor'];
  const donosVisiveis = r => (semDono(r) ? 'Reservado' : API.proprietarios(r).map(p => p.nome).join(', ') || '—');
  const statusCel = r => '<td>' + seloSituacao(r) + (API.exclusiva(r) ? selo('EXCLUSIVO', 'verde') : '') + '<small>' +
    (r.recusadoEm ? esc('Motivo: ' + r.motivoRecusa) : prazoHTML(r)) + '</small></td>';
  const linhaCaptacao = (r, acoes) => {
    const i = r.dados.inicial;
    return linha([esc(r.id), '<span class="lj-tipo">' + esc(i.tipo || Um) + '</span>', esc(i.cidade_uf || '—'), esc(i.bairro || '—'),
      esc(API.ruaNumero(i) || '—'), esc(donosVisiveis(r)), statusCel(r), API.percentual(r) + '%', esc(API.nomeLider(r)), esc(r.captador)], acoes,
    API.situacaoPrazo(r) === 'VENCIDO');
  };
  // Só a ADM vê: aprova na própria linha. Recusar, com o motivo, fica na aba Pendentes.
  const aprovarBt = r => gbFeito({ ico: r.aprovadoEm ? '✔' : '👍', txt: r.aprovadoEm ? 'Aprovado' : 'Aprovar', act: 'cp-aprovar', id: r.id,
    motivo: API.motivoAprovacao(r), feito: !!r.aprovadoEm });
  // Quem só consulta (líder na captação da equipe, corretor ainda não ativo) vê apenas o Abrir.
  const acoesImovel = r => (!API.podeEditar(EU, r) ? [abrirBt(r)] : [
    abrirBt(r),
    ...(EU?.adm ? [aprovarBt(r)] : []),
    gb({ ico: '✏️', txt: 'Editar', act: 'cp-editar', id: r.id }),
    ...D.ACOES.map(a => acaoBt(r, a)),
    gb({ ico: '➕', txt: 'Ações', act: 'cp-mais', id: r.id, resto: true })
  ]);
  const linhaCaptador = r => linhaCaptacao(r, acoesImovel(r));
  const linhaLider = r => linhaCaptacao(r, [abrirBt(r), falarBt(r),
    gb({ ico: '⏰', txt: 'Avisar o prazo', act: 'cp-avisar', id: r.id, motivo: API.motivoAviso(r) })]);
  const codTipo = (r, mais = '') => cel(esc(r.id), esc([r.dados.inicial.tipo || Um, mais].filter(Boolean).join(' · ')));
  // ADM: as três abas da aprovação têm as mesmas colunas e os mesmos botões.
  const APROVACAO = {
    colunas: ['Cód. · tipo', 'Endereço', 'Valor', 'Captador', 'Situação'],
    linha: ({ r }) => linha([codTipo(r), esc(API.enderecoCompleto(r.dados.inicial) || '—'), esc(D.valor(r)), esc(r.captador), statusCel(r)], [
      abrirBt(r), { ...API.ACAO.SPC, curto: 'Pedir SPC' }, falarBt(r),
      gbFeito({ ico: '👍', txt: 'Quero aprovar', act: 'cp-aprovar', id: r.id, motivo: API.motivoAprovacao(r), feito: !!r.aprovadoEm }),
      gbFeito({ ico: '✖', txt: 'Recusar', act: 'cp-recusar', id: r.id, motivo: API.motivoAprovacao(r), feito: !!r.recusadoEm }),
      gbFeito({ ico: '✔', txt: 'Aprovado', act: 'cp-aprovado', id: r.id, feito: !!r.aprovadoEm, motivo: r.aprovadoEm ? 'Aprovado em ' + API.quando(r.aprovadoEm) + '.'
        : r.recusadoEm ? 'Este cadastro foi recusado.' : 'Fica marcado depois de Quero aprovar.' })
    ].map(b => (typeof b === 'string' ? b : acaoBt(r, b))))
  };
  const DESENHO = {
    pendentes: APROVACAO,
    cadastrados: APROVACAO,
    recusados: APROVACAO,
    captacoes: { colunas: COLUNAS, linha: ({ r }) => linhaCaptador(r) },
    cadastro: { colunas: COLUNAS, linha: ({ r }) => linhaCaptador(r) },
    rede: {
      colunas: ['Cód. · tipo', 'Bairro', 'Valor', 'Status', 'Captador'],
      linha: ({ r }) => linha([codTipo(r, D.GRADE_REDE.detalhe(r)), cel(esc(r.dados.inicial.bairro || '—'), esc(r.dados.inicial.cidade_uf || '')),
        esc(D.valor(r)), '<td>' + seloSituacao(r) + '</td>', esc(r.captador)],
        [gb({ ico: '📂', txt: 'Abrir', act: 'cp-ver-ficha', id: r.id, prim: true }), gb({ ico: D.GRADE_REDE.acao.ico, txt: D.GRADE_REDE.acao.txt,
          act: 'cp-' + D.GRADE_REDE.acao.v, id: r.id, motivo: D.GRADE_REDE.acao.v === 'proposta' && API.ehDele(EU, r)
            ? 'A captação é sua: a proposta vem de outro corretor.' : '' })])
    },
    spc: {
      colunas: CODS.spc ? [Um, 'Proprietário', 'CPF', 'Pedido em', 'Aceite', 'Status']
        : [Um, 'Proprietário', 'CPF', 'Pedido em', 'Situação'],
      linha: ({ r, p }) => linha([esc(r.id), esc(p.proprietario), esc(p.doc), dia(p.pedidoEm), ...(CODS.spc ? [esc(p.aceite)] : []),
        seloPedido(p)], [abrirBt(r),
        gb({ ico: '📎', txt: CODS.spc ? 'Responder' : 'Anexar resultado', act: 'cp-resultado', id: r.id + '|' + p.id,
          motivo: p.situacao === 'CONCLUIDO' ? 'Resultado já registrado.' : '' })])
    },
    contratos: {
      colunas: [Um, 'Assinantes', 'Assinado', 'Vence em'],
      linha: ({ r, p }) => linha([esc(r.id), String(p.assinantes), p.assinados + ' de ' + p.assinantes, 'A definir'], [abrirBt(r),
        gb({ ico: '🖋', txt: 'Assinatura', act: 'cp-assinatura', id: r.id + '|' + p.id, motivo: p.situacao === 'CONCLUIDO' ? 'Todos já assinaram.' : '' }),
        gb({ ico: '↻', txt: 'Reenviar', act: 'cp-reenviar', id: r.id, motivo: p.situacao === 'CONCLUIDO' ? 'Todos já assinaram.' : '' })])
    },
    vencidos: {
      colunas: ['Código', Um, 'Captador', 'Venceu em', 'Cadastro'],
      linha: ({ r }) => linha([esc(r.id), esc(D.resumo(r)), esc(r.captador), esc(API.quando(API.prazoFim(r))), API.percentual(r) + '%'],
        [abrirBt(r), gb({ ico: '🔓', txt: 'Liberar para a rede', act: 'cp-liberar', id: r.id,
          motivo: r.perdeuEm ? 'A exclusividade já terminou: outro corretor pode captar ' + G.este.toLowerCase() + ' ' + MOD.um + '.' : '' })])
    },
    construtores: {
      colunas: [Um, 'Construtor', 'Enviado em', 'Abriu', 'Interesse'],
      linha: ({ r, e }) => linha([esc(r.id), esc(e.construtor), dia(e.em), e.abriu ? 'Sim' : 'Não', esc(e.interesse || '—')],
        [gb({ ico: '💬', txt: 'Responder', act: 'cp-construtor', id: r.id + '|' + e.id, motivo: e.interesse ? 'O construtor já respondeu.' : '' })])
    },
    repetidas: {
      colunas: ['Data', 'Corretor', Um, 'Captador atual', 'Igual por'],
      linha: ({ t }) => linha([dia(t.em), esc(t.corretor), esc(t.codigo), esc(t.captador), esc(t.por)], [gb({ ico: '🔎', txt: 'Analisar', act: 'cp-abrir',
        id: t.codigo, prim: true })])
    }
  };
  function gradeHTML(g, filtro = () => true, titulo = g.titulo) {
    const { colunas, linha: desenhar } = DESENHO[g.id];
    return grade({ ...g, titulo, colunas, linhas: API.grades[g.id]().filter(filtro).map(desenhar) });
  }
  const resumoPendencias = r => {
    const p = API.pendencias(r);
    return p.length ? p.slice(0, 2).map(x => x.txt).join(', ') + (p.length > 2 ? ' e mais ' + (p.length - 2) : '') : 'Nenhuma';
  };

  // ---------- início do módulo (corretor e líder) ----------
  const GRADE = Object.fromEntries(D.GRADES.map(g => [g.id, g]));
  const AVISO_INATIVO = () => (EU.captar ? '' : '<div class="aviso azulbox" role="status">Seu cadastro de ' + esc(EU.papel.toLowerCase()) +
    ' ainda não está ativo na rede: você pode consultar, mas não captar nem alterar.</div>');
  const gradeCaptacoes = (id, titulo, linhas, vazio) => grade({ id, titulo, colunas: COLUNAS, linhas, vazio });
  function telaInicio() {
    const minhas = x => API.ehDele(EU, x.r);
    // Líder: nas regras novas, a linha da equipe aparece quando os cadastros obrigatórios ficam prontos.
    const equipe = EU.tipo === 'lider' && API.grades[D.REGRAS_NOVAS ? 'equipe' : 'captacoes']().filter(x => API.daEquipe(EU, x.r));
    return pagina(topoCorretor('Minhas captações', 'Área de trabalho · Captação de imóveis', 'inicio', VOLTAR_AREA), colLarga(AVISO_INATIVO() +
      gradeCaptacoes('minhas', 'Minhas captações', API.grades.captacoes().filter(minhas).map(x => linhaCaptador(x.r)), 'Você ainda não captou nenhum imóvel.') +
      (equipe ? gradeCaptacoes('equipe', 'Captações da minha equipe · só consulta', equipe.map(x => linhaLider(x.r)),
        'Sua equipe ainda não captou nenhum imóvel.') : '') +
      (GRADE.construtores ? gradeHTML(GRADE.construtores, minhas) : '') + gradeHTML(GRADE.rede)));
  }
  function iniciarCaptacao() {
    const r = EU?.captar && API.acoes.criar({ id: EU.id, nome: EU.nome });
    if (!r) return LS.toast('Não foi possível criar a captação neste navegador.');
    LS.ir(rota(r.id, PRIMEIRA));
  }
  // Botão "Ver regras" das mensagens. voltar: reabre a mensagem de onde a pessoa veio.
  const verRegras = voltar => setTimeout(() => LS.modal({
    titulo: 'Regras da captação', corpo: K.REGRAS_CAPTACAO.map((x, i) => '<p class="mp">' + (i + 1) + '. ' + esc(x) + '</p>').join(''),
    botoes: [{ txt: 'Entendi', cls: 'verm', fn: () => voltar && setTimeout(voltar) }]
  }));
  // Entrada pela Home › Captar Imóvel: a mensagem de início abre na página e a captação só é criada no botão.
  function telaNova() {
    const regras = D.MENSAGENS[CODS.inicio].botoes[1];
    const botoes = [[D.MENSAGENS[CODS.inicio].botoes[0], iniciarCaptacao, false, !!D.TERMO_INICIO], ...(regras ? [[regras, () => verRegras(), true]] : []),
      ['Agora não', () => { location.href = LS.captacao.escolha(); }, true]];
    mem.pagina = botoes.map(b => b[1]);
    return pagina(topoCorretor('Nova captação', 'Captar Imóvel · ' + MOD.nome, '', { voltar: LS.captacao.escolha(), rotuloVoltar: 'Captar Imóvel' }),
      colMain('<div class="lj-carta-pagina">' + cartaHTML(CODS.inicio, { ...API.valoresMensagem(null), 'nome do corretor': EU.nome },
        { botoes, act: 'cp-carta-pagina', extra: D.TERMO_INICIO ? termoCaixa(D.TERMO_INICIO) : '' }) + '</div>'));
  }
  // Regras novas: primeiro o que segura o envio (cadastros 1 a 3 e fotos ou vídeo). Depois, o primeiro incompleto; com tudo pronto, o 1.
  const proximo = r => (D.REGRAS_NOVAS && API.pendencias(r)[0]?.slug) || D.etapas.find(e => !API.completa(r, e.slug))?.slug || PRIMEIRA;
  LS.acao('cp-abrir', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    LS.ir(rota(r.id, r.finalizadoEm || !API.podeEditar(EU, r) ? 'final' : proximo(r)));
  });
  LS.acao('cp-editar', el => LS.ir(rota(el.dataset.id, PRIMEIRA)));
  LS.acao('cp-ir', el => LS.ir(rota(el.dataset.id, el.dataset.v)));
  LS.acao('cp-excluir', el => confirmar('Excluir captação', 'Excluir ' + el.dataset.id + ' e tudo o que foi preenchido? Não dá para desfazer.', () => {
    D.etapas.forEach(e => apagarRascunho(el.dataset.id + ':' + e.slug));
    return API.acoes.excluir(el.dataset.id);
  }));

  // ---------- cadastro (etapa) ----------
  const travado = (r, slug) => !ETAPA[slug].obrigatoria && API.completa(r, slug) && mem.editando !== F.chave && !temRascunho(F.chave);
  const estados = (r, atual) => D.etapas.map((e, i) => ({
    nome: e.nome + (e.obrigatoria ? ' *' : ''),
    // Em construção: fica fora da conta e só ganha o ✓ com alguma opção marcada.
    contar: !e.construcao,
    estado: i === atual ? 'atual' : (e.construcao ? !!r.dados[e.slug]?.canais?.length : API.completa(r, e.slug)) ? 'ok' : API.acessivel(r, e.slug) ? '' : 'bloq',
    msg: 'Termine os cadastros obrigatórios (*) anteriores para abrir este.'
  }));
  const rotuloContinuar = (r, slug) => (slug !== ULTIMA ? 'CONTINUAR PARA O CADASTRO ' + (ETAPA[slug].i + 2)
    : r.finalizadoEm ? 'VER TELA FINAL' : 'ENVIAR CADASTRO ' + DO_UM);
  const secoesHTML = lista => C.secoesVisiveis(lista, F.d).map(s => C.secao(s, F.d, F.erros)).join('');
  function corpoEtapa(r, slug) {
    const secoes = V.secoes(slug, F.d);
    const alerta = D.ALERTA?.[slug] && slug !== 'dividas' ? D.ALERTA[slug](F.d, r.dados) : '';
    const corpo = { inicial: corpoInicial, proprietarios: corpoProprietarios, dividas: corpoDividas, fotos: corpoFotos, anexos: corpoAnexos,
      certidoes: corpoCertidoes }[slug];
    return (alerta ? '<div class="errbox" role="alert">⚠️ ' + esc(alerta) + '</div>' : '') + reaproveitar(r, slug) + (corpo ? corpo(r, secoes) : secoesHTML(secoes));
  }
  function corpoInicial(r, secoes) {
    const d = F.d;
    const msgCep = {
      buscando: 'Buscando o endereço…', ok: 'Endereço encontrado. Confira abaixo.', nao: 'CEP não encontrado. Preencha o endereço manualmente.',
      geral: 'Este CEP é geral da cidade e não traz a rua. Preencha rua e bairro manualmente.',
      erro: 'Não foi possível consultar o CEP agora. Preencha o endereço manualmente.'
    }[mem.cep];
    const dup = API.duplicada(r, comTela(r));
    const end = API.enderecoCompleto(d);
    return secoesHTML(secoes.map(s => ({ ...s, campos: s.campos.map(f => (f.id === 'cep' && msgCep ? { ...f, dica: msgCep } : f)) }))) +
      (dup && F.ctx.token ? '<div class="errbox" id="cp-repetido" role="alert">Este endereço já está cadastrado em nossa rede. Fale com o seu corretor, ' +
        esc(r.captador) + '.</div>' : dup ? '<div class="errbox" id="cp-repetido" role="alert">' + Um + ' já em nossa rede: <b>' + esc(dup.r.id) +
        '</b> (captador ' +
        esc(dup.r.captador) + '). Não é possível continuar com este endereço. Fale com a Rede Love ADM se achar que é um engano.</div>' : '') +
      // Mesma linha do pino de Lojas Comerciais.
      (end && d.rua ? '<p class="dica lj-pino">📍 Confira o pino do imóvel: <a href="https://www.google.com/maps/search/?api=1&amp;query=' +
        encodeURIComponent(end) + '" target="_blank" rel="noopener noreferrer">ver ' + esc(end) + ' no mapa</a></p>' : '');
  }
  function reaproveitar(r, slug) {
    const outro = !F.ctx.leitura && D.REAPROVEITA?.slug === slug && API.mesmoPredio(r);
    return outro ? '<div class="aviso azulbox">' + G.outro + ' ' + MOD.um + ' deste condomínio já está na rede (' + esc(outro.id) + '). ' +
      botao('♻️ Usar as mesmas facilidades', 'cp-reaproveitar', { cls: 'azul mini', id: outro.id }) + '</div>' : '';
  }
  LS.acao('cp-reaproveitar', el => {
    const de = API.obter(el.dataset.id)?.dados[D.REAPROVEITA.slug];
    if (!de || !F) return;
    D.REAPROVEITA.campos.forEach(c => { if (!V.vazio(de[c])) F.d[c] = structuredClone(de[c]); });
    mudouForm();
    LS.toast('Facilidades copiadas. Confira antes de salvar.');
  });

  // Proprietários
  function corpoProprietarios(r, secoes) {
    const d = F.d;
    let html = linkDoDono(r);
    C.secoesVisiveis(secoes, d).forEach(s => {
      html += C.secao(s, d, F.erros);
      const n = +(/^PROPRIETÁRIO (\d+)$/.exec(s.titulo)?.[1] || 0);
      if (!n) return;
      const bts = [n > 1 && botao('Copiar e-mail e celular do proprietário 1', 'cp-copiar-contato', { cls: 'contorno mini', v: n }),
        +d.n > 1 && botao('Remover proprietário ' + n, 'cp-rem-dono', { cls: 'contorno mini', v: n })].filter(Boolean);
      if (bts.length) html += '<div class="lj-linha-bt">' + bts.join('') + '</div>';
      if (n === +d.n) html += '<div class="lj-linha-bt">' + botao('➕ ADICIONAR OUTRO PROPRIETÁRIO', 'cp-add-dono', { cls: 'azul' }) + '</div>';
    });
    return html;
  }
  LS.acao('cp-add-dono', () => {
    escrever(F.d, 'p', CAMPOS_DONO, [...lerDonos(F.d), novoDono()]);
    F.d.qtd = qtdDe(F.d.n);
    mudouForm();
    document.querySelector('[data-f^="p' + F.d.n + '_"]')?.focus();
  });
  LS.acao('cp-rem-dono', el => {
    const i = +el.dataset.v;
    const d = F.d;
    escrever(d, 'p', CAMPOS_DONO, lerDonos(d).filter((_, k) => k !== i - 1));
    d.qtd = qtdDe(d.n);
    const atual = +String(d.contato || '').slice(1);
    d.contato = atual === i || !atual ? 'p1' : atual > i ? 'p' + (atual - 1) : d.contato;
    F.erros = {};
    mudouForm();
  });
  LS.acao('cp-copiar-contato', el => {
    const p = 'p' + el.dataset.v + '_';
    ['cel', 'email'].forEach(c => {
      if (F.d['p1_' + c]) F.d[p + c] = F.d['p1_' + c];
      delete F.erros[p + c];
    });
    mudouForm();
  });
  // Link opcional para o próprio proprietário preencher os dados dele. O botão fica só no cadastro 1,
  // e o link abre os cadastros 1 e 2 (pedido de 28/12/2026).
  const ETAPAS_LINK = ['proprietarios', 'inicial'];
  const linkDoDono = r => (D.LINK_PROPRIETARIO && !F.ctx.token && !F.ctx.leitura ? linkProprietario(r) : '');
  const linkVale = r => r.link && API.agora() < new Date(r.link.expiraEm).getTime();
  const urlLink = r => location.href.split('#')[0] + '#/proprietario/' + r.link.token;
  function linkProprietario(r) {
    if (r.link?.preenchido) {
      return '<div class="okbox">O proprietário preencheu os cadastros 1 e 2 pelo link ✓' +
        (ETAPAS_LINK.every(x => API.salva(r, x)) ? '' : ' Confira e salve os dois.') + '</div>';
    }
    return '<div class="aviso azulbox lj-link-dono">' + (linkVale(r) ? 'Link válido até ' + esc(API.quando(r.link.expiraEm)) +
      '. Cole no WhatsApp do proprietário.' + (API.salva(r, 'proprietarios') ? '' : ' Enquanto espera, você pode seguir com os outros cadastros.') +
      '<label class="campo lj-link"><div class="rot">Link do proprietário</div><input class="inp ok" readonly value="' + esc(urlLink(r)) + '"></label>'
      : 'Prefere que o proprietário preencha? Pelo link, ele preenche os cadastros 1 e 2.') + '<div class="lj-linha-bt">' +
      botao('📋 Copiar link para o proprietário', 'cp-link-copiar', { cls: 'azul mini' }) +
      (linkVale(r) ? botao('Abrir como proprietário (simulação)', 'cp-link-abrir', { cls: 'contorno mini' }) : '') + '</div></div>';
  }
  LS.acao('cp-link-copiar', () => {
    let r = API.obter(F.codigo);
    if (!linkVale(r)) r = API.acoes.gerarLink(r.id);
    if (!r) return LS.toast(SEM_ESPACO);
    copiar(urlLink(r), 'Link copiado. Cole no WhatsApp do proprietário.');
    LS.render();
  });
  // Link enviado e nenhum dado digitado: segue sem cobrar os campos. O cadastro fica pendente até o proprietário responder.
  const esperaDono = r => F.slug === 'proprietarios' && linkVale(r) && !r.link.preenchido && !API.salva(r, 'proprietarios') &&
    !lerDonos(F.d).some(({ uid, ...x }) => Object.values(x).some(Boolean));
  LS.acao('cp-link-abrir', () => LS.ir('proprietario/' + API.obter(F.codigo).link.token));
  function copiar(txt, aviso) {
    const falha = () => LS.toast('Não foi possível copiar. Selecione o texto e copie manualmente.');
    try {
      navigator.clipboard.writeText(txt).then(() => LS.toast(aviso), falha);
    } catch {
      falha();
    }
  }
  function telaProprietario(token) {
    const r = API.lista().find(l => l.link?.token === token);
    const topo = UI.topo({ titulo: 'Cadastro do seu imóvel', trilha: 'Rede Love Sale · link enviado pelo seu corretor', ...voltaSimulacao(), tutorial: false });
    const so = html => (F = null, pagina(topo, colMain('<div class="card">' + html + '</div>')));
    if (!r) return so('<div class="errbox">Link inválido ou substituído por um mais novo. Peça ao seu corretor um novo link.</div>');
    if (r.link.preenchido) return so('<div class="okbox">Obrigado! Seus dados foram enviados ao corretor ' + esc(r.captador) + '.</div>');
    if (!linkVale(r)) return so('<div class="errbox">Este link venceu (vale ' + K.DIAS_LINK + ' dias). Peça ao corretor ' + esc(r.captador) +
      ' um novo link.</div>');
    const fase = mem.dono[token] ? 1 : 0;
    const slug = ETAPAS_LINK[fase];
    const e = ETAPA[slug];
    abrirForm(r, slug, { token });
    return pagina(topo, colMain('<p class="dica">Simulação: esta é a tela que o proprietário vê ao abrir o link recebido por WhatsApp.</p>' +
      UI.progresso({
        etapas: ETAPAS_LINK.map((x, i) => ({ nome: ETAPA[x].nome, estado: i === fase ? 'atual' : i < fase ? 'ok' : '' })),
        atual: fase, pct: Math.round((fase / ETAPAS_LINK.length) * 100), legenda: false
      }) +
      UI.formEtapa({ n: fase + 1, total: ETAPAS_LINK.length, titulo: e.titulo, sub: e.sub, nErros: Object.keys(F.erros).length, voltar: fase > 0,
        avancar: fase ? 'ENVIAR MEUS DADOS AO CORRETOR →' : 'CONTINUAR PARA O CADASTRO 2 →', actAvancar: 'cp-prop-salvar', corpo: corpoEtapa(r, slug) })));
  }
  // O proprietário passa pelos dois cadastros, e o corretor só recebe os dados quando ele envia o último.
  LS.acao('cp-prop-salvar', () => {
    if (!F?.ctx.token || temErros()) return;
    const { codigo, slug, ctx: { token } } = F;
    if (slug === 'proprietarios') {
      gravarRascunho();
      mem.dono[token] = limpar(F.d);
    } else {
      if (API.duplicada(API.obter(codigo), comTela(API.obter(codigo)))) {
        LS.render();
        return document.getElementById('cp-repetido')?.scrollIntoView({ block: 'center' });
      }
      if (!API.acoes.concluirLink(codigo, { proprietarios: mem.dono[token], inicial: limpar(F.d) })) return LS.toast(SEM_ESPACO);
      ETAPAS_LINK.forEach(x => {
        apagarRascunho('proprietario:' + token + ':' + x);
        apagarRascunho(codigo + ':' + x);
      });
      delete mem.dono[token];
    }
    F = null;
    LS.render();
    window.scrollTo(0, 0);
  });

  // Fotos: número embaixo, coração LS no canto, a primeira é a capa. Ordem por arrastar ou pelas setas.
  const categoria = v => D.FOTOS.categorias.find(c => c.v === v) || D.FOTOS.categorias[0];
  const ehImagem = f => f.cat !== 'PLANILHA';
  // Uma linha por tipo de foto, com os botões do campo de anexo do kit (Anexar e Fotografar).
  const linhaFotos = fotos => c => {
    const qtd = fotos.filter(f => f.cat === c.v).length;
    const nome = c.planilha ? 'planilha' : 'foto';
    return '<div class="fot-doc-item"><div class="fot-doc-info"><b>' + c.ico + ' ' + esc(c.txt) + (c.obrig ? ' <span class="ast">*</span>' : '') +
      '</b><small>' + (qtd ? qtd + ' ' + nome + (qtd > 1 ? 's' : '') : 'Nenhuma ' + nome) + '</small></div><div class="fot-doc-acoes">' +
      '<span class="fot-doc-status' + (qtd ? '' : ' pendente') + '">' + (qtd ? '✓ Anexado' : 'Pendente') + '</span>' +
      botao('📎 Anexar', 'cp-foto-cat', { cls: 'azul mini', v: c.v }) + '<input type="file" hidden multiple data-cp-foto="' + c.v + '" accept="' +
      (c.planilha ? '.xlsx,.xls,.csv,.pdf' : '.jpg,.jpeg,.png,.webp') + '">' +
      (c.planilha ? '' : botao('📷 Fotografar', 'cp-foto-camera', { cls: 'contorno mini', v: c.v }) +
        '<input type="file" hidden data-cp-foto="' + c.v + '" accept="image/*" capture="environment">') + '</div></div>';
  };
  function corpoFotos(r, secoes) {
    const fotos = F.d.fotos || [];
    const imagens = fotos.filter(ehImagem).length;
    const comAlerta = fotos.filter(f => f.alertas?.length).length;
    const { min, max, ouVideo } = D.FOTOS;
    let n = 0;
    const item = (f, i) => {
      if (ehImagem(f)) n++;
      return '<div class="pf-galeria-item lj-foto" draggable="true" data-cp-foto-id="' + esc(f.id) + '">' +
        (ehImagem(f) ? '<div class="pf-thumb"><img src="' + esc(f.url) + '" alt="Foto ' + n + ': ' + esc(f.nome) +
          '" draggable="false"><span class="lj-foto-num">' + n +
          '</span><span class="lj-foto-ls" aria-hidden="true">♡LS</span></div>' : '<div class="lj-planilha" aria-hidden="true">📊</div>') +
        '<div class="lj-foto-info"><b>' + (n === 1 && ehImagem(f) ? 'CAPA · ' : '') + esc(categoria(f.cat).txt) + '</b><span>' + esc(f.nome) + '</span>' +
        (f.alertas || []).map(a => '<span class="alerta">⚠️ ' + esc(a) + '</span>').join('') +
        '<div class="lj-foto-acoes"><button type="button" data-act="cp-foto-mover" data-v="-1" data-id="' + esc(f.id) + '" aria-label="Mover para trás"' +
        (i ? '' : ' disabled') + '>↑</button><button type="button" data-act="cp-foto-mover" data-v="1" data-id="' + esc(f.id) + '" aria-label="Mover para frente"' +
        (i < fotos.length - 1 ? '' : ' disabled') + '>↓</button><button type="button" data-act="cp-foto-remover" data-id="' + esc(f.id) +
          '">Remover</button></div></div></div>';
    };
    const faltam = D.FOTOS.categorias.filter(c => c.obrig && !fotos.some(f => f.cat === c.v)).map(c => c.txt.toLowerCase());
    return '<section class="secao"><div class="sec-t">PARTE 1 · FOTO & VÍDEO</div><div class="sec-sub" role="status">' + imagens + ' de ' + max + ' fotos · mínimo ' +
      min + (ouVideo ? ' fotos ou 1 vídeo' : '') +
      '</div><div class="fot-doc-lista">' + D.FOTOS.categorias.map(linhaFotos(fotos)).join('') + '</div>' +
      (mem.fotoProblemas.length ? '<div class="errbox" role="alert">' + mem.fotoProblemas.map(esc).join('<br>') + '</div>' : '') +
      (faltam.length ? '<div class="aviso">Falta a foto obrigatória: ' + esc(faltam.join(', ')) + '.</div>' : '') +
      (comAlerta ? '<div class="aviso" role="status">⚠️ ' + comAlerta + ' foto(s) podem estar escuras ou tremidas. Confira antes de salvar.</div>' : '') +
      (fotos.length ? '<p class="dica">Arraste as fotos para mudar a ordem. A primeira é a capa do anúncio.</p><div class="pf-box"><div class="pf-galeria">' +
        fotos.map(item).join('') + '</div></div>' : '<p class="dica">Nenhuma foto anexada ainda.</p>') + '</section>' + VIDEOS.secao(F.d) + secoesHTML(secoes);
  }
  VIDEOS.ligar({ dados: () => (F?.slug === 'fotos' ? F.d : null), mudou: mudouForm });
  LS.acao('cp-foto-cat', el => document.querySelector('input[data-cp-foto="' + el.dataset.v + '"]:not([capture])')?.click());
  LS.acao('cp-foto-camera', el => document.querySelector('input[data-cp-foto="' + el.dataset.v + '"][capture]')?.click());
  LS.acao('cp-foto-remover', el => {
    F.d.fotos = F.d.fotos.filter(f => f.id !== el.dataset.id);
    mudouForm();
  });
  function moverFoto(id, para) {
    const lista = [...(F.d.fotos || [])];
    const de = lista.findIndex(f => f.id === id);
    if (de < 0 || para < 0 || para >= lista.length || de === para) return;
    lista.splice(para, 0, lista.splice(de, 1)[0]);
    F.d.fotos = lista;
    mudouForm();
  }
  LS.acao('cp-foto-mover', el => moverFoto(el.dataset.id, F.d.fotos.findIndex(f => f.id === el.dataset.id) + +el.dataset.v));
  let arrastada = '';
  const cartaoFoto = ev => (F?.slug === 'fotos' && !document.querySelector('.lj-trava') ? ev.target.closest?.('[data-cp-foto-id]') : null);
  const semAlvo = () => document.querySelectorAll('.cp-alvo').forEach(x => x.classList.remove('cp-alvo'));
  document.addEventListener('dragstart', ev => {
    arrastada = cartaoFoto(ev)?.dataset.cpFotoId || '';
    if (arrastada) ev.dataTransfer?.setData('text/plain', arrastada);
  });
  document.addEventListener('dragover', ev => {
    const alvo = arrastada && cartaoFoto(ev);
    if (!alvo) return;
    ev.preventDefault();
    semAlvo();
    alvo.classList.add('cp-alvo');
  });
  document.addEventListener('drop', ev => {
    const alvo = arrastada && cartaoFoto(ev);
    if (!alvo) return;
    ev.preventDefault();
    moverFoto(arrastada, F.d.fotos.findIndex(f => f.id === alvo.dataset.cpFotoId));
  });
  document.addEventListener('dragend', () => {
    arrastada = '';
    semAlvo();
  });
  const LADO_FOTO = 480; // até 30 fotos precisam caber no armazenamento do navegador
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
      return { url: cv.toDataURL('image/jpeg', 0.5), alertas: conferirFoto(ctx.getImageData(0, 0, w, h).data, w, h) };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // Mesma conferência de Lojas: brilho médio (escura) e variação das bordas (tremida).
  function conferirFoto(px, w, h) {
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
    return [soma / cinza.length < 55 && 'Foto escura', t && s2 / t - (s / t) ** 2 < 60 && 'Foto pode estar tremida'].filter(Boolean);
  }
  const nomeLimpo = file => String(file.name).replace(/[^\p{L}\p{N}.\- ]/gu, '_').slice(0, 120);
  document.addEventListener('change', async ev => {
    const cat = ev.target.dataset?.cpFoto;
    if (!cat || !F) return;
    const arquivos = [...ev.target.files];
    ev.target.value = '';
    const atual = F;
    const planilha = categoria(cat).planilha;
    const usadas = () => atual.d.fotos.filter(f => ehImagem(f) !== !!planilha).length;
    const max = planilha ? 20 : D.FOTOS.max;
    const problemas = [];
    for (const file of arquivos) {
      const nome = nomeLimpo(file);
      if (usadas() >= max) {
        problemas.push('No máximo ' + max + (planilha ? ' planilhas' : ' fotos') + '. Remova uma para trocar.');
        break;
      }
      const nova = { id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6), cat, nome, url: '', alertas: [] };
      if (planilha) {
        if (file.size > 5 * 1024 * 1024) problemas.push(nome + ': arquivo maior que 5 MB.');
        else atual.d.fotos = [...atual.d.fotos, nova];
        continue;
      }
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
        problemas.push(nome + ': use JPG, PNG ou WEBP de até 10 MB.');
        continue;
      }
      try {
        const lida = await processarFoto(file);
        atual.d.fotos = [...atual.d.fotos, { ...nova, ...lida }];
      } catch {
        problemas.push(nome + ': não foi possível ler a imagem.');
      }
    }
    if (F !== atual) return;
    mem.fotoProblemas = problemas;
    mudouForm();
  });

  // Dívidas
  function totalDividasHTML(r) {
    const total = API.totalDividas(F.d);
    const alerta = D.ALERTA?.dividas?.(F.d, r.dados, total);
    return '<p class="lj-total-txt">' + D.NUMERO_TOTAL + '. Total das dívidas: <b>🔒 ' +
      (K.moeda(total) || 'R$ 0,00') +
      '</b> (soma das dívidas informadas)</p>' +
      (alerta ? '<div class="errbox" role="alert">⚠️ ' + esc(alerta) + '</div>' : '');
  }
  function corpoDividas(r, secoes) {
    const d = F.d;
    let html = '';
    C.secoesVisiveis(secoes, d).forEach(s => {
      // depois da última dívida: a soma. Cada tipo marcado em "Se sim: quais?" abre o próprio bloco.
      if (/OBSERVAÇÕES/.test(s.titulo) && d.existe === 'Sim') {
        html += '<div id="cp-total-dividas" class="lj-total" aria-live="polite">' + totalDividasHTML(r) + '</div>';
      }
      html += C.secao(s, d, F.erros);
      const n = /^DÍVIDA (\d+)/.exec(s.titulo)?.[1];
      if (n) html += '<div class="lj-linha-bt">' + botao('Remover dívida ' + n, 'cp-rem-divida', { cls: 'contorno mini', v: n }) + '</div>';
    });
    return html;
  }
  LS.acao('cp-rem-divida', el => {
    escrever(F.d, 'd', CAMPOS_DIVIDA, ler(F.d, 'd', CAMPOS_DIVIDA).filter((_, k) => k !== +el.dataset.v - 1));
    F.d.tipos = tiposDasDividas(F.d);
    F.erros = {};
    mudouForm();
  });

  // Documentos e certidões (botão verde = anexado). Prévia: só o nome, o tamanho, a data e a validade ficam salvos.
  function avisoValidade(a) {
    if (!LS.valido.data(a.validade)) return '';
    const [dd, mm, aaaa] = a.validade.split('/').map(Number);
    const dias = Math.ceil((new Date(aaaa, mm - 1, dd).getTime() - API.agora()) / 86400000);
    return dias < 0 ? 'Vencida' : dias <= 10 ? 'Vence em ' + dias + ' dia(s)' : '';
  }
  function listaDocs(itens, prefixo = '') {
    const mapa = F.d.anexos || {};
    return '<div class="fot-doc-lista">' + itens.map(([k, txt, ico, extra = {}]) => {
      const chave = prefixo + k;
      const arquivos = mapa[chave] || [];
      const id = chave + '|' + txt;
      return '<div class="fot-doc-item"><div class="fot-doc-info"><b>' + ico + ' ' + esc(txt) + '</b>' +
        (arquivos.length ? '' : '<small>Nenhum arquivo</small>') +
        arquivos.map((a, i) => {
        const alerta = extra.validade && avisoValidade(a);
        return '<div class="cp-arquivo"><small>' + esc(a.nome) + ' · ' + Math.max(1, Math.round(a.tamanho / 1024)) + ' KB · ' + esc(API.quando(a.em)) + '</small>' +
          (extra.validade ? '<input class="inp" inputmode="numeric" placeholder="Validade dd/mm/aaaa" aria-label="Validade de ' + esc(a.nome) +
            '" data-cp-validade="' +
            esc(chave) + '|' + i + '" value="' + esc(a.validade || '') + '">' : '') + (alerta ? '<small class="alerta">⚠️ ' + alerta + '</small>' : '') +
          botao('Remover', 'cp-anexo-remover', { cls: 'contorno mini', id: chave + '|' + i }) + '</div>';
      }).join('') + '</div><div class="fot-doc-acoes"><span class="fot-doc-status' + (arquivos.length ? '' : ' pendente') + '">' +
        (arquivos.length ? '✓ Anexado' : 'Pendente') +
        '</span>' + botao('📎 Anexar', 'cp-anexar', { cls: 'azul mini', id }) +
        botao('📷 Fotografar', 'cp-fotografar', { cls: 'contorno mini', id }) + '</div></div>';
    }).join('') + '</div>';
  }
  function parteDocs(titulo, grupos) {
    const mapa = F.d.anexos || {};
    const todos = grupos.flatMap(g => g.itens.map(([k]) => (g.prefixo || '') + k));
    const faltam = grupos.flatMap(g => g.itens.filter(([k]) => !mapa[(g.prefixo || '') + k]?.length));
    // Um grupo só: diz quais faltam. Com um grupo por pessoa, só a contagem (igual a Lojas).
    const quais = grupos.length === 1 ? ': ' + faltam.map(x => x[1]).join(', ') : '';
    return !todos.length ? '' : '<section class="secao"><div class="sec-t">' + titulo + '</div><div class="sec-sub" role="status">' +
      (faltam.length ? 'Faltam ' + faltam.length + ' de ' + todos.length + quais + '.' : 'Tudo anexado ✓') + '</div>' + grupos.map(g => (g.nome ? '<h4 class="kicker">' + esc(g.nome) + '</h4>' : '') + listaDocs(g.itens, g.prefixo)).join('') + '</section>';
  }
  function corpoAnexos(r, secoes) {
    const { donos, pessoais } = D.DOCS;
    return parteDocs('PARTE 1 · DOCUMENTOS DOS PROPRIETÁRIOS', donos.length ? API.proprietarios(r).map((p, i) => ({
        nome: 'Proprietário ' + (i + 1) + ': ' + p.nome, prefixo: p.uid + ':', itens: donos.filter(x => !x[3]?.casado || p.casado)
      })) : [{ itens: pessoais }]) + parteDocs('PARTE 2 · DOCUMENTOS DO IMÓVEL', [{ itens: API.doImovel(r, D.DOCS.imovel) }]) + secoesHTML(secoes);
  }
  const corpoCertidoes = (r, secoes) =>
    parteDocs('PARTE 1 · CERTIDÕES PESSOAIS DOS PROPRIETÁRIOS', API.pessoas(r).map(p => ({
      nome: p.papel + ': ' + p.nome, prefixo: p.id + ':', itens: D.CERTIDOES_PESSOAIS || [['PESSOAIS', 'Certidões pessoais', '📎']]
    }))) + parteDocs('PARTE 2 · CERTIDÕES DO IMÓVEL', [{ itens: API.doImovel(r, D.CERTIDOES) }]) + secoesHTML(secoes);
  const anexar = camera => el => {
    const [chave, txt] = el.dataset.id.split('|');
    const alvo = F;
    C.anexar({
      nome: txt, camera,
      fn: file => {
        if (F !== alvo) return;
        F.d.anexos = { ...F.d.anexos, [chave]: [...(F.d.anexos?.[chave] || []), { nome: nomeLimpo(file), tamanho: file.size, em: API.iso() }] };
        gravarRascunho();
        setTimeout(LS.render);
      }
    });
  };
  LS.acao('cp-anexar', anexar(false));
  LS.acao('cp-fotografar', anexar(true));
  LS.acao('cp-anexo-remover', el => {
    const [chave, i] = el.dataset.id.split('|');
    F.d.anexos = { ...F.d.anexos, [chave]: F.d.anexos[chave].filter((_, k) => k !== +i) };
    mudouForm();
  });
  document.addEventListener('input', ev => {
    if (ev.target.dataset?.cpValidade) ev.target.value = LS.mascara('data', ev.target.value);
  });
  document.addEventListener('change', ev => {
    const [chave, i] = (ev.target.dataset?.cpValidade || '').split('|');
    if (!chave || !F) return;
    if (ev.target.value && !LS.valido.data(ev.target.value)) return LS.toast('Data inválida. Use dd/mm/aaaa.');
    F.d.anexos = { ...F.d.anexos, [chave]: F.d.anexos[chave].map((a, k) => (k === +i ? { ...a, validade: ev.target.value } : a)) };
    mudouForm();
  });

  // ---------- tela do cadastro ----------
  function telaEtapa(r, slug) {
    const e = ETAPA[slug];
    const trilha = 'Cadastro ' + (e.i + 1) + ' de ' + N;
    const progresso = UI.progresso({ etapas: estados(r, e.i), atual: e.i, pct: API.percentual(r), legenda: false });
    if (!API.acessivel(r, slug)) {
      F = null;
      return casca(r, e.titulo, trilha, progresso + '<div class="card"><div class="aviso">Termine os cadastros obrigatórios anteriores para abrir este.</div>' +
        '<div class="lj-linha-bt">' + botao('Voltar ao cadastro 1', 'cp-ir', { cls: 'azul', v: PRIMEIRA, id: r.id }) + '</div></div>');
    }
    if (semDono(r) && COM_DONO.includes(slug)) {
      F = null;
      return casca(r, e.titulo, trilha, progresso + '<div class="card"><div class="aviso azulbox" role="status">Os dados do proprietário ficam só com o ' +
        'captador e a ADM.</div><div class="lj-linha-bt">' + botao('Ver o próximo cadastro', 'cp-proximo', { cls: 'azul', v: slug, id: r.id }) + '</div></div>');
    }
    const leitura = !API.podeEditar(EU, r);
    abrirForm(r, slug, leitura ? { leitura } : {});
    const bloq = leitura || travado(r, slug);
    const corpo = '<div class="cp-corpo' + (F.continua && !bloq ? ' cp-abertos' : '') + '">' + corpoEtapa(r, slug) + '</div>';
    const faixa = leitura ? '<div class="aviso azulbox" role="status">Só consulta: captação de ' + esc(r.captador) +
      '. Quem altera é o captador, com o cadastro ativo, ou a ' +
      'ADM.</div>' : bloq ? '<div class="aviso azulbox">Este cadastro já foi salvo. Para mudar, pressione EDITAR. ' +
      botao('✏️ EDITAR', 'cp-editar-etapa', { cls: 'azul mini' }) + '</div>' : '';
    return casca(r, e.titulo, trilha, progresso + faixa + UI.formEtapa({
      n: e.i + 1, total: N, titulo: e.titulo, sub: e.sub, nErros: Object.keys(F.erros).length, voltar: true,
      avancar: (bloq ? '' : 'SALVAR · ') + (leitura && slug === ULTIMA ? 'VER TELA FINAL' : rotuloContinuar(r, slug)) +
        ' →', actAvancar: bloq ? 'cp-seguir' : 'cp-salvar',
      corpo: bloq ? '<fieldset class="lj-trava" disabled>' + corpo + '</fieldset>' : corpo
    }));
  }
  // Mensagem que abre junto com o cadastro (fotos; potencial de construção), só para quem vai preencher.
  window.addEventListener('ls:render', () => {
    if (!F?.abriu) return;
    F.abriu = false;
    const cod = D.ANTES[F.slug];
    // A dos proprietários sai de cena depois que o cadastro foi salvo e não vai para quem abre pelo link.
    if (F.ctx.token || (F.slug === 'proprietarios' && API.salva(API.obter(F.codigo), F.slug))) return;
    if (cod && !F.ctx.leitura) carta(cod, API.obter(F.codigo), [[D.MENSAGENS[cod].botoes[0]]]);
  });
  const imovelAtual = () => {
    const m = /^imovel\/([^/]+)/.exec(LS.rota());
    return m ? API.obter(m[1]) : null;
  };
  LS.acao('cp-editar-etapa', () => {
    if (!F || F.ctx.leitura) return;
    mem.editando = F.chave;
    LS.render();
    setTimeout(() => document.querySelector('.card.form input:not([type=file]), .card.form textarea')?.focus());
  });
  LS.acao('etapa', el => {
    const r = imovelAtual();
    if (r) LS.ir(rota(r.id, D.etapas[+el.dataset.i].slug));
  });
  LS.acao('voltar-etapa', () => {
    if (F?.ctx.token) {
      delete mem.dono[F.ctx.token];
      F = null;
      LS.render();
      return window.scrollTo(0, 0);
    }
    const r = imovelAtual();
    const i = F ? ETAPA[F.slug].i : 0;
    if (!r || !i) return sair();
    LS.ir(rota(r.id, D.etapas[i - 1].slug));
  });
  function temErros() {
    F.erros = V.etapa(F.slug, F.d);
    const ids = Object.keys(F.erros);
    if (!ids.length) return false;
    LS.render();
    setTimeout(() => document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    const doc = ids.find(id => F.slug === 'proprietarios' && /_(doc|cpf)$/.test(id) && F.d[id] && K.documento(F.d[id]));
    if (doc) documentoErrado(doc);
    return true;
  }
  LS.acao('cp-proximo', el => LS.ir(rota(el.dataset.id, D.etapas[ETAPA[el.dataset.v].i + 1]?.slug || 'final')));
  LS.acao('cp-seguir', () => {
    const r = imovelAtual();
    if (r && F) seguinte(r, F.slug);
  });
  LS.acao('cp-salvar', () => {
    const r = imovelAtual();
    if (!r || !F || !API.podeEditar(EU, r)) return;
    if (esperaDono(r)) {
      const { finalidade } = F.d;
      if (finalidade && !API.acoes.definirFinalidade(r.id, finalidade)) return LS.toast(SEM_ESPACO);
      finalidadeNoRascunho(r.id, F.slug, F.d);
      return seguinte(r, F.slug);
    }
    if (temErros()) return;
    if ((ETAPA[F.slug].obrigatoria || F.slug === 'documentacao') && avisarRepetido(r, true)) return;
    const { slug, chave } = F;
    const d = limpar(F.d);
    const total = slug === 'dividas' ? API.totalDividas(d) : 0;
    apagarRascunho(chave); // as fotos não cabem duas vezes no navegador: o rascunho sai antes de salvar
    const { r: salvo, ganhou } = API.acoes.salvar(r.id, slug, d, EU.adm ? K.ADM : EU.nome);
    if (!salvo) {
      gravarRascunho();
      LS.toast(SEM_ESPACO);
      return;
    }
    finalidadeNoRascunho(r.id, slug, d);
    Object.assign(mem, { editando: '', fotoProblemas: [] });
    F = null;
    LS.render(); // se a mensagem for fechada no ✕, a tela atrás já mostra o cadastro salvo
    if (F) F.abriu = false;
    // Pode haver duas mensagens: a do cadastro (AO_SALVAR) e a da exclusividade, que começa com os cadastros obrigatórios prontos.
    const cods = [(!ganhou || D.REGRAS_NOVAS) && D.AO_SALVAR[slug]?.(d, total), ganhou && CODS.exclusividade].filter(Boolean);
    const abrir = i => {
      const cod = cods[i];
      if (!cod) return API.podeEscolherEquipe(salvo) ? escolherEquipe(salvo, x => seguinte(x, slug)) : seguinte(salvo, slug);
      const [b1, b2] = D.MENSAGENS[cod].botoes;
      const seguir = () => setTimeout(() => abrir(i + 1));
      if (cod === CODS.exclusividade) return carta(cod, salvo, [[b1, seguir], ...(b2 ? [[b2, () => verRegras(() => abrir(i)), true]] : [])]);
      carta(cod, salvo, b2 ? [[b1, () => document.querySelector('[data-f="frente"]')?.focus(), true], [b2, seguir]] : [[b1, seguir]]);
    };
    abrir(0);
  });
  function seguinte(r, slug) {
    const prox = D.etapas[ETAPA[slug].i + 1]?.slug;
    if (prox) return API.acessivel(r, prox) ? LS.ir(rota(r.id, prox)) : LS.toast('O captador ainda não chegou neste cadastro.');
    if (r.finalizadoEm || !API.podeEditar(EU, r)) return LS.ir(rota(r.id, 'final'));
    enviar(r.id);
  }

  // ---------- ENVIAR CADASTRO: pendências em vermelho ou tela final ----------
  const pendenciasHTML = pend => '<div class="errbox cp-pendencias" role="alert"><b>Faltam ' + pend.length + ' informação(ões):</b><ul>' +
    pend.map(p => '<li>' + esc('Cadastro ' + (ETAPA[p.slug].i + 1) + ' · ' + p.txt.replace(/^Cadastro \d+ · /, '')) + '</li>').join('') + '</ul></div>';
  function enviar(codigo) {
    const r = API.obter(codigo);
    const pend = API.pendencias(r);
    if (r.liberadaEm) return LS.toast('A exclusividade ' + G.deste + ' ' + MOD.um + ' foi encerrada. Fale com a Rede Love ADM.');
    if (pend.length) {
      const completar = () => LS.ir(rota(codigo, pend[0].slug));
      if (CODS.pendencias) return carta(CODS.pendencias, r, [[D.MENSAGENS[CODS.pendencias].botoes[0], completar]]);
      return LS.modal({ titulo: 'Cadastro com pendências', corpo: '<p class="mp">Complete o que falta para enviar o cadastro ' + G.do + ' ' +
        MOD.um + ' ' + esc(codigo) +
        '.</p>' +
        pendenciasHTML(pend), botoes: [{ txt: 'Fechar', cls: 'contorno' }, { txt: 'Completar agora', cls: 'verm', fn: completar }] });
    }
    const enviado = API.acoes.finalizar(codigo);
    if (!enviado) return LS.toast(SEM_ESPACO);
    LS.ir(rota(codigo, 'final'), () => carta(CODS.enviado, enviado, [[D.MENSAGENS[CODS.enviado].botoes[0], () => {
      if (D.REGRAS_NOVAS) return;
      mem.queroIsso = true;
      LS.render();
      document.getElementById('cp-acessos')?.scrollIntoView({ block: 'center' });
    }]]));
  }
  LS.acao('cp-enviar', el => enviar(el.dataset.id));

  // ---------- tela final e ações do imóvel ----------
  const acoesHTML = (r, lista = D.ACOES) => '<div class="lj-acessos" id="cp-acessos">' + lista.map(a => {
    const motivo = API.motivoAcao(r, a.v);
    // Bloqueada: mesma aparência; o clique explica o motivo (g-bloq do kit).
    const acao = motivo ? 'g-bloq" data-acao="cp-acao" data-motivo="' + esc(motivo) : 'cp-acao';
    return '<button type="button" class="btn contorno" data-act="' + acao + '" data-v="' + a.v + '" data-id="' + esc(r.id) + '"><span>' + a.ico +
      ' ' + esc(a.txt.toUpperCase()) + '</span></button>';
  }).join('') + '</div>';
  const item = (rot, val) => '<div class="rs-l"><small>' + esc(rot) + '</small><b>' + esc(val) + '</b></div>';
  const fichaHTML = r => '<div class="rs-grade">' + D.ficha(r).filter(([, v]) => v).map(([rot, v]) => item(rot, v)).join('') + '</div>';
  // Depois do envio: aprovação da ADM e venda.
  const FRASE = {
    ANALISE: r => '<div class="aviso">Em análise na ADM desde ' + esc(API.quando(r.finalizadoEm)) + '.</div>',
    RECUSADO: r => '<div class="errbox">Recusado pela ADM em ' + esc(API.quando(r.recusadoEm)) + '. Motivo: ' + esc(r.motivoRecusa) + '</div>',
    NA_REDE: r => '<div class="okbox">Aprovad' + G.o + ' pela ADM em ' + esc(API.quando(r.aprovadoEm)) + ' ✓</div>'
  };
  function andamentoHTML(r) {
    // O período só com a equipe não para o andamento: a ADM continua aprovando e o captador pode marcar a venda.
    const soEquipe = API.situacao(r).tipo === 'SO_EQUIPE';
    const tipo = !soEquipe ? API.situacao(r).tipo : API.aprovada(r) ? 'NA_REDE' : r.finalizadoEm ? 'ANALISE' : '';
    const edita = API.podeEditar(EU, r);
    const spc = r.confirmacoes.filter(c => c.tipo === 'SPC' && !c.resposta);
    const simular = c => botao('📱 Responder como ' + esc(c.nome) + ' (simulação)', 'cp-responder', { cls: 'contorno mini', id: c.id });
    const frase = (FRASE[tipo]?.(r) || '') + (soEquipe ? '<div class="aviso azulbox">Só com a equipe até ' + esc(API.quando(API.situacao(r).termina)) +
      '. Depois, vai para toda a rede.</div>' : '');
    if (!frase) return '';
    const bts = !edita ? [] : [
      ...(tipo === 'ANALISE' && EU.adm ? [botao('✖ RECUSAR', 'cp-recusar', { id: r.id }), botao('👍 QUERO APROVAR', 'cp-aprovar', { cls: 'verm', id: r.id })] : []),
      ...(tipo === 'NA_REDE' && CODS.vendido ? [botao('🏁 MARCAR COMO ' + G.vendido.toUpperCase(), 'cp-vendido', { id: r.id })] : []),
      ...spc.map(simular)];
    return '<section class="card">' + frase + (bts.length ? '<div class="lj-linha-bt">' + bts.join('') + '</div>' : '') + '</section>';
  }
  function telaFinal(r) {
    const pend = API.pendencias(r);
    const docs = semDono(r) ? [] : API.documentosFaltando(r); // a lista traz o nome dos proprietários
    const edita = API.podeEditar(EU, r);
    const abertos = !D.QUERO_ISSO || mem.queroIsso;
    const acessos = !r.finalizadoEm || !edita ? '' : '<section class="card"><h3>BOTÕES DE ACESSO ' + DO_UM + '</h3>' +
      (D.QUERO_ISSO ? '<div class="lj-linha-bt"><button type="button" class="btn verm grande" data-act="cp-quero" aria-expanded="' + abertos +
        '">QUERO ISSO!</button></div>' : '') +
      (abertos ? acoesHTML(r) : '') + '</section>';
    const pedidos = r.pedidos.length ? '<h4 class="kicker">PEDIDOS DESTE IMÓVEL</h4><ul class="hist">' + r.pedidos.map(p => '<li><b>' +
      esc(API.ACAO[p.tipo].txt) + '</b>' +
      (p.proprietario ? ' · ' + esc(p.proprietario) : '') + ' · ' + esc(API.quando(p.pedidoEm)) + ' · ' +
        esc(p.situacao === 'CONCLUIDO' ? p.resultado : 'Aguardando') +
      '</li>').join('') + '</ul>' : '';
    return casca(r, Um + ' ' + r.id, 'Tela final',
      situacao(r) + '<div class="card form"><div class="form-top"><div><h2>' + UM + ' ' + esc(r.id) + '</h2><p>' +
      esc(API.enderecoCompleto(r.dados.inicial) || 'Em cadastro') +
      '</p></div><span class="pill">Tela final</span></div>' + fichaHTML(r) + (pend.length ? pendenciasHTML(pend) : '') +
      (docs.length ? '<div class="aviso">Documentos ainda não anexados: ' + esc(docs.join(', ')) + '.</div>' : '') +
      '<div class="rodape"><span></span><div class="linha">' + botao('← Voltar', 'cp-voltar') +
      botao(!edita ? 'VER CADASTRO' : pend.length ? 'CONTINUAR CADASTRO' : 'REVER CADASTRO', 'cp-ir', { v: proximo(r), id: r.id,
        cls: r.finalizadoEm || pend.length ? 'verm' : 'contorno' }) +
      (edita && !r.finalizadoEm && !pend.length ? botao('ENVIAR CADASTRO ' + DO_UM, 'cp-enviar', { cls: 'verm', id: r.id }) : '') + '</div></div></div>' +
      andamentoHTML(r) + acessos + (semDono(r) ? '' : '<section class="card">' + pedidos + '<h4 class="kicker">HISTÓRICO</h4><ul class="hist">' +
        r.historico.slice(-8).reverse().map(h =>
        '<li><b>' + esc(API.quando(h.em)) + '</b> · ' + esc(h.por) + ': ' + esc(h.texto) + '</li>').join('') + '</ul></section>'));
  }
  LS.acao('cp-quero', () => {
    mem.queroIsso = !mem.queroIsso;
    LS.render();
  });
  LS.acao('cp-mais', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    // Igual a Lojas: a janela traz só o que não coube na linha.
    const naLinha = [...(el.closest('.g-acoes')?.querySelectorAll('.gb[data-v]') || [])].map(b => b.dataset.v);
    const faltam = D.ACOES.filter(a => !naLinha.includes(a.v));
    LS.modal({ titulo: 'BOTÕES DE ACESSO ' + DO_UM + ' · ' + r.id, classe: 'lj-modal-acoes', botoes: [{ txt: '✖ Fechar', cls: 'contorno' }],
      corpo: (faltam.length ? acoesHTML(r, faltam) : '<p class="mp">Todas as ações já estão na linha.</p>') +
        (r.finalizadoEm ? '' : '<div class="lj-linha-bt">' + botao('🗑️ Excluir captação', 'cp-excluir', { cls: 'contorno mini', id: r.id }) + '</div>') });
  });
  LS.acao('cp-acao', el => {
    const { v, id: codigo } = el.dataset;
    const r = API.obter(codigo);
    LS.fecharModal();
    if (!r || API.motivoAcao(r, v)) return;
    if (v === 'CONSTRUTORES') return modalConstrutores(r);
    if (v === 'SPC' && CODS.spc) {
      return confirmar('Consulta SPC e Serasa', 'Enviar a mensagem COD ' + CODS.spc +
        ' ao zap de cada proprietário? O pedido vai ao correspondente bancário depois do aceite.', () => {
        const feito = API.acoes.pedirAceiteSpc(codigo);
        if (feito) LS.ir(rota(codigo, 'final'), () => LS.toast('Simulação: mensagem enviada. Responda como proprietário na tela final.'));
        return feito;
      });
    }
    modalPedido(r, API.ACAO[v]);
  });
  // Texto do anúncio: só dados públicos do imóvel, sem proprietário nem número do endereço.
  const textoAnuncio = r => [Um + ' ' + r.id +
    ' · Rede Love Sale', ...D.ficha(r).filter(([, v]) => v && v !== '—').map(([rot, v]) => rot + ': ' + v),
    ...(V.urlAnuncio(r.dados.fotos.link_anuncio) ? ['Anúncio: ' + r.dados.fotos.link_anuncio] : [])].join('\n');
  const caixaAnuncio = r => '<label class="campo"><div class="rot">Texto pronto para revisar</div><textarea class="inp ok" rows="10" data-cp-anuncio>' +
    esc(textoAnuncio(r)) +
    '</textarea></label>';
  const copiarAnuncio = caixa => (copiar(caixa.querySelector('[data-cp-anuncio]').value, 'Texto copiado.'), false);
  function modalPedido(r, a) {
    const termo = a.termo && !API.termoAceito(r, a.termo) ? a.termo : 0;
    LS.modal({
      titulo: a.ico + ' ' + a.txt, largo: !!a.anuncio,
      corpo: '<p class="mp">' + esc(a.destino) + '</p>' + (a.anuncio ? caixaAnuncio(r) : '') +
        (termo ? '<p class="dica">Antes de enviar, o proprietário precisa aceitar o termo ' +
        termo + ' (na versão real, por mensagem de zap clicável). Nesta prévia, marque abaixo para simular o aceite.</p>' + termoCaixa(termo, r) : ''),
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, ...(a.anuncio ? [{ txt: 'Copiar texto', cls: 'azul', fn: copiarAnuncio }] : []), {
        txt: 'Confirmar pedido', cls: 'verm',
        fn: caixa => {
          if (termo && !caixa.querySelector('input[name="termo' + termo + '"]').checked) return LS.toast('Marque o termo ' + termo + ' para confirmar.'), false;
          avisar(API.acoes.pedir(r.id, a.v), 'Pedido registrado. Acompanhe na tela final.');
          LS.render();
        }
      }]
    });
  }
  // Construtores: até 3 planilhas. O CSV já traz os nomes (primeira coluna); as outras planilhas serão lidas pelo sistema real.
  function modalConstrutores(r) {
    LS.modal({
      titulo: '🏗️ Enviar para meus construtores', largo: true,
      corpo: '<label class="campo"><div class="rot">Planilhas de construtores (até 3 · .csv, .xlsx ou .xls)</div>' +
        '<input type="file" class="inp" multiple accept=".csv,.xlsx,.xls" ' +
        'data-cp-planilhas></label>' + termoCaixa(5, r) + '<p class="dica">Mensagem que cada construtor recebe (COD ' + CODS.construtor +
          '):</p><div class="lj-carta-pagina">' +
        cartaHTML(CODS.construtor, { ...API.valoresMensagem(r), 'nome do construtor': 'Construtora X' },
          { botoes: D.MENSAGENS[CODS.construtor].botoes.map(b => [b]), inerte: true }) + '</div>',
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Enviar aos construtores', cls: 'verm',
        fn: caixa => {
          const arquivos = [...caixa.querySelector('[data-cp-planilhas]').files];
          if (!arquivos.length || arquivos.length > 3) return LS.toast('Anexe de 1 a 3 planilhas.'), false;
          if (arquivos.some(a => !/\.(csv|xlsx?)$/i.test(a.name) || a.size > 5 * 1024 * 1024)) {
            LS.toast('Use planilhas .csv, .xlsx ou .xls de até 5 MB.');
            return false;
          }
          if (!caixa.querySelector('input[name="termo5"]').checked) return LS.toast('Marque o termo 5 para enviar.'), false;
          void enviarPlanilhas(r.id, arquivos);
        }
      }]
    });
  }
  async function enviarPlanilhas(codigo, arquivos) {
    const nomes = (await Promise.all(arquivos.map(async a => {
      if (!/\.csv$/i.test(a.name)) return ['Contatos de ' + nomeLimpo(a)];
      const linhas = (await a.text()).split(/\r?\n/).map(l => l.split(/[;,\t]/)[0].replace(/"/g, '').trim()).filter(Boolean);
      return linhas.filter((l, i) => i || !/^(nome|construtor|empresa|contato)/i.test(l)).slice(0, 50).map(l => l.slice(0, 80));
    }))).flat();
    if (!nomes.length) return LS.toast('As planilhas não têm nenhum contato.');
    const r = API.acoes.enviarConstrutores(codigo, nomes, arquivos.map(nomeLimpo));
    avisar(r, 'Simulação: mensagem enviada a ' + nomes.length + ' contato(s). Acompanhe no grid de construtores.');
    LS.render();
  }
  // Aprovação da ADM (todos os tipos de imóvel).
  LS.acao('cp-aprovar', el => confirmar('Aprovar o cadastro', 'Aprovar ' + el.dataset.id + '? O imóvel entra na rede e os anúncios são liberados.',
    () => API.acoes.aprovar(el.dataset.id)));
  LS.acao('cp-recusar', el => LS.modal({
    titulo: 'Recusar o cadastro · ' + el.dataset.id,
    corpo: '<p class="mp">O cadastro vai para Recusados e o captador recebe o motivo. Não dá para desfazer.</p>' +
      '<label class="campo"><div class="rot">Motivo <span class="ast">*</span></div>' +
      '<textarea class="inp" rows="3" maxlength="400" data-cp-motivo></textarea></label>',
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
      txt: 'Recusar', cls: 'verm',
      fn: caixa => {
        const motivo = caixa.querySelector('[data-cp-motivo]').value.trim();
        if (!motivo) return LS.toast('Escreva o motivo da recusa.'), false;
        avisar(API.acoes.recusar(el.dataset.id, motivo), 'Cadastro recusado. O captador foi avisado (simulação).');
        LS.render();
      }
    }]
  }));
  LS.acao('cp-avisar', el => {
    avisar(API.acoes.avisarPrazo(el.dataset.id, EU.nome), 'Aviso enviado ao captador (simulação).');
    LS.render();
  });
  LS.acao('cp-falar', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    const tel = API.telefoneCaptador(r);
    const txt = 'Olá, ' + LS.primeiroNome(r.captador) + '! Quero falar sobre ' + G.o + ' ' + MOD.um + ' ' + r.id + '.';
    LS.modal({
      titulo: 'Quero falar · ' + r.captador, botoes: [{ txt: 'Fechar', cls: 'contorno' }],
      corpo: '<div class="zap-card"><div class="zap-top"><span class="fc-av">' + esc(LS.iniciais(r.captador)) + '</span><div><b>' + esc(r.captador) +
        '</b><small>Corretor captador · ' + esc(r.id) + '</small></div></div><div class="zap-linhas"><div><span>📱 WhatsApp</span><b>' + esc(tel) +
        '</b></div></div><a class="btn zap-bt" href="https://wa.me/55' + LS.dig(tel) + '?text=' + encodeURIComponent(txt) +
        '" target="_blank" rel="noopener">💬 Conversar no WhatsApp</a></div>'
    });
  });
  LS.acao('cp-vendido', el => confirmar('Marcar como ' + G.vendido, 'Marcar ' + el.dataset.id +
    ' como ' + G.vendido + '? O imóvel sai da rede e todos os anúncios devem ser retirados.', () => {
    const r = API.acoes.vender(el.dataset.id);
    if (r) setTimeout(() => carta(CODS.vendido, r, [[D.MENSAGENS[CODS.vendido].botoes[0]]]));
    return r;
  }));
  LS.acao('cp-responder', el => LS.ir('confirmacao/' + el.dataset.id));

  // ---------- mensagem que o proprietário recebe no zap (consulta de SPC e Serasa) ----------
  function telaConfirmacao(id) {
    const r = API.lista().find(l => l.confirmacoes.some(c => c.id === id && c.tipo === 'SPC'));
    const c = r?.confirmacoes.find(x => x.id === id);
    const topo = UI.topo({ titulo: 'Consulta SPC e Serasa', trilha: 'Mensagem de zap da Rede Love Sale',
      ...voltaSimulacao(), tutorial: false });
    if (!c) return pagina(topo, colMain('<div class="card"><div class="errbox">Mensagem não encontrada.</div></div>'));
    if (c.resposta) {
      return pagina(topo, colMain('<div class="card"><div class="okbox"><b>Resposta enviada ✓</b><br>' +
        (c.resposta === 'SIM' ? 'Você autorizou.' : 'Você não autorizou.') +
        '<br>Obrigado, ' + esc(c.nome) + '. A Rede Love Sale recebeu sua resposta.</div></div>'));
    }
    const responder = resposta => () => {
      avisar(API.acoes.responder(r.id, id, resposta), 'Resposta registrada.');
      LS.render();
    };
    const botoes = [[D.MENSAGENS[c.cod].botoes[0], responder('SIM'), false, true], ['NÃO AUTORIZO', responder('NAO'), true]];
    mem.pagina = botoes.map(b => b[1]);
    return pagina(topo, colMain('<p class="dica">Simulação: esta é a mensagem que chega no WhatsApp de ' + esc(c.nome) + '.</p><div class="lj-carta-pagina">' +
      cartaHTML(c.cod, { ...API.valoresMensagem(r), 'nome do proprietário': c.nome }, { botoes, act: 'cp-carta-pagina',
        extra: termoCaixa(3, r) }) + '</div>'));
  }

  // ---------- ficha da rede (sem dados do proprietário), proposta e envio ao cliente ----------
  function telaFicha(r) {
    const { acao } = D.GRADE_REDE;
    const fotos = r.dados.fotos.fotos.filter(ehImagem);
    const videos = r.dados.fotos.videos || [];
    return pagina(topoCorretor(Um + ' ' + r.id, MOD.nome + ' · Rede Love Sale'), colMain(
      '<div class="card form"><div class="form-top"><div><h2>' + UM + ' ' + esc(r.id) + '</h2><p>Captador: ' + esc(r.captador) +
        '</p></div><span class="pill">' + esc(API.situacao(r).txt) + '</span></div>' +
      fichaHTML(r) + (fotos.length ? '<div class="pf-box"><div class="pf-galeria">' +
        fotos.map((f, i) => '<div class="pf-galeria-item lj-foto"><div class="pf-thumb"><img src="' + esc(f.url) +
        '" alt="Foto ' + (i + 1) + ' ' + G.do + ' ' + MOD.um + '"><span class="lj-foto-num">' + (i + 1) +
          '</span><span class="lj-foto-ls" aria-hidden="true">♡LS</span></div></div>').join('') + '</div></div>' : '') +
      (videos.length ? VIDEOS.galeria(videos, false) : '') +
      '<div class="rodape"><span></span><div class="linha">' + botao('← Voltar', 'cp-voltar') +
      (acao.v === 'proposta' && API.ehDele(EU, r) ? ''
        : botao(acao.ico + ' ' + esc(acao.txt.toUpperCase()), 'cp-' + acao.v, { cls: 'verm', id: r.id })) + '</div></div></div>'));
  }
  LS.acao('cp-ver-ficha', el => LS.ir('ver/' + el.dataset.id));
  LS.acao('cp-cliente', el => {
    const r = API.obter(el.dataset.id);
    if (r) LS.modal({ titulo: '📤 Enviar ao cliente · ' + r.id, largo: true,
      corpo: '<p class="mp">Copie o texto e cole na conversa com o cliente. Os dados do proprietário não aparecem.</p>' +
      caixaAnuncio(r), botoes: [{ txt: 'Fechar', cls: 'contorno' }, { txt: 'Copiar texto', cls: 'verm', fn: copiarAnuncio }] });
  });
  LS.acao('cp-proposta', el => {
    const r = API.obter(el.dataset.id);
    if (!r) return;
    LS.modal({
      titulo: '📝 Proposta · ' + r.id,
      corpo: '<p class="mp">Valor pedido: <b>' + esc(D.valor(r)) + '</b>. A proposta chega nas mensagens do captador, ' + esc(r.captador) + '.</p>' +
        '<label class="campo"><div class="rot">Valor da proposta <span class="ast">*</span></div>' +
        '<input class="inp" inputmode="numeric" placeholder="R$ 0,00" data-cp-proposta></label>' +
        '<label class="campo"><div class="rot">Condições</div><textarea class="inp" rows="3" data-cp-condicoes></textarea></label>',
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Enviar proposta', cls: 'verm',
        fn: caixa => {
          const valor = caixa.querySelector('[data-cp-proposta]').value;
          if (!K.centavos(valor)) return LS.toast('Informe o valor da proposta.'), false;
          avisar(API.acoes.propor(r.id, { valor, condicoes: caixa.querySelector('[data-cp-condicoes]').value.trim() }, EU.nome),
            'Proposta enviada ao captador (simulação).');
        }
      }]
    });
  });
  document.addEventListener('input', ev => {
    if (ev.target.matches?.('[data-cp-proposta]')) ev.target.value = LS.mascara('moeda', ev.target.value);
  });

  // ---------- mensagens do corretor ----------
  function telaMensagens() {
    const itens = minhasMensagens();
    if (itens.some(m => !m.lida)) API.marcarLidas(m => itens.some(x => x.id === m.id));
    return pagina(topoCorretor('Minhas mensagens', MOD.nome + ' · Mensagens', 'mensagens'), '<main class="conteudo">' + UI.mensagens({
      categorias: ['AVISOS'], ativa: mem.msgCat, itens, vazioTexto: 'Os avisos do módulo aparecem aqui.'
    }) + '</main>');
  }
  LS.acao('msg-cat', el => {
    mem.msgCat = el.dataset.v;
    LS.render();
  });
  LS.acao('voltar', () => LS.ir(''));

  // ---------- ADM interna: grades, mensagens padrão e relógio da prévia ----------
  const topoAdm = (trilha, volta = TOPO_ADM) => UI.topo({ titulo: 'ADM interna · Captação de imóveis', trilha, conta: menuConta(''), ...volta });
  function telaAdm(n) {
    const horas = Math.round(API.deslocamento() / 3600000);
    return pagina(topoAdm('Rede Love ADM · Clientes e negócios · Captação de imóveis'), colLarga('<div class="lj-ferramentas">' +
      botao('✉️ Mensagens padrão (' + D.ORDEM_MENSAGENS.length + ')', 'ir', { v: 'adm/mensagens' }) + '</div>' +
      '<div class="abas" role="tablist" aria-label="Grades do módulo">' + D.GRADES.map((g, i) => '<button type="button" role="tab" aria-selected="' + (n === i +
        1) + '" class="' +
        (n === i + 1 ? 'on' : '') + '" data-act="ir" data-v="adm/' + (i + 1) + '">' + (i + 1) + ' · ' + esc(g.aba) + ' <span>' + API.grades[g.id]().length +
          '</span></button>').join('') +
      '</div>' + gradeHTML(D.GRADES[n - 1]) + '<section class="card"><h3>Ferramentas da prévia</h3><p class="mp">Relógio da prévia: <b>' +
        esc(API.quando(API.iso())) + '</b>' +
      (horas > 0 ? ' (adiantado ' + horas + ' h)' : '') + '. Avance o relógio para testar os prazos e os avisos sem esperar.</p><div class="lj-ferramentas">' +
      [24, 48, 72, ...(D.MESES_EXCLUSIVIDADE ? [366 * 24] : [])].map(h => botao('⏩ +' + (h > 72 ? '12 meses' : h + ' h'), 'cp-relogio', { v: h })).join('') +
      botao('↺ Recomeçar prévia', 'cp-recomecar', { cls: 'verm' }) + '</div></section>'));
  }
  // Na prévia, os campos que o cadastro de exemplo não tem recebem um valor de exemplo.
  const valoresExemplo = r => ({
    ...API.valoresMensagem(r), 'nome do construtor': 'Construtora X', 'lista de pendências': 'Foto: frente do terreno, Nº da matrícula',
    'total das dívidas': 'R$ 12.500,00', ...D.VALORES_EXEMPLO
  });
  function telaAdmMensagens() {
    const modelo = API.grades.rede()[0]?.r || API.grades.captacoes().find(x => x.r.finalizadoEm)?.r;
    return pagina(topoAdm('Rede Love ADM · ' + MOD.nome + ' · Mensagens padrão', voltaLista()),
      '<main class="conteudo"><div class="col-main"><div class="aviso azulbox">Prévia das ' +
      D.ORDEM_MENSAGENS.length +
        ' mensagens padrão do módulo, na ordem em que aparecem. Os campos são preenchidos pelo app com um cadastro de exemplo. As marcadas como sugeridas ' +
      'aguardam o gestor.</div><div class="lj-ferramentas">' + botao('← Voltar às grades', 'cp-voltar') + '</div><div class="lj-previas">' +
        D.ORDEM_MENSAGENS.map(cod => {
      const m = D.MENSAGENS[cod];
      return '<div><div class="lj-previa-meta"><b>COD ' + cod + '</b>' + (m.sugerida ? ' · ' + selo('sugerida', 'amarelo') : '') + ' · ' + esc(m.quando) +
        '<br>De: ' + esc(m.de) +
        ' → Para: ' + esc(m.para) + '</div>' + cartaHTML(cod, valoresExemplo(modelo), { botoes: m.botoes.map((b, i) => [b, null, i > 0]), inerte: true }) +
          '</div>';
    }).join('') + '</div></div></main>');
  }
  const confirmar = (titulo, txt, fn) => LS.confirmar({ titulo, texto: esc(txt), sim: 'Confirmar', fn: () => { if (!fn()) LS.toast(SEM_ESPACO); LS.render(); } });
  LS.acao('cp-liberar', el => confirmar('Liberar para a rede', 'Liberar a exclusividade de ' + el.dataset.id +
    '? Outro corretor poderá cadastrar este imóvel.', () => API.acoes.liberar(el.dataset.id)));
  const doPedido = (resultado, txt) => el => {
    const [codigo, pedido] = el.dataset.id.split('|');
    avisar(API.acoes.concluirPedido(codigo, pedido, resultado), txt);
    LS.render();
  };
  LS.acao('cp-resultado', doPedido('Nada consta (simulado)', 'Resultado registrado: nada consta (simulado).'));
  LS.acao('cp-assinatura', doPedido('Assinado (simulado)', 'Assinatura registrada (simulação).'));
  LS.acao('cp-reenviar', el => {
    avisar(API.acoes.reenviarContrato(el.dataset.id), 'Contrato reenviado (simulação).');
    LS.render();
  });
  LS.acao('cp-construtor', el => {
    const [codigo, envio] = el.dataset.id.split('|');
    avisar(API.acoes.responderConstrutor(codigo, envio), 'Resposta do construtor registrada: quer visita (simulação).');
    LS.render();
  });
  LS.acao('cp-relogio', el => {
    API.acoes.adiantarRelogio(+el.dataset.v);
    LS.toast('Relógio adiantado.');
    LS.render();
  });
  LS.acao('cp-recomecar', () => LS.confirmar({
    titulo: 'Recomeçar a prévia', texto: 'Tudo o que foi cadastrado no módulo ' + MOD.nome +
      ' neste navegador será apagado e os dados de exemplo voltam.', sim: 'Recomeçar',
    fn: () => {
      API.acoes.recomecar();
      F = null;
      Object.assign(mem, { editando: '', cep: '', cepBuscado: '', fotoProblemas: [], avisado: '', queroIsso: false });
      LS.ir(listaDeVolta());
      LS.toast('Prévia reiniciada com os dados de exemplo.');
    }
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
  const semAcesso = (titulo, cartao) => (F = null, ['sem-acesso', titulo, pagina(UI.topo({ titulo: MOD.nome, trilha: 'Captação de imóveis', conta: menuConta(''),
    voltar: LS.raiz + 'index.html', rotuloVoltar: 'Início' }), colMain(cartao))]);
  // Devolve a tela de bloqueio ou null. O proprietário entra pelo link do zap, sem conta.
  function bloqueio(p) {
    if (['proprietario', 'confirmacao'].includes(p[0]) || (EU?.adm && p[0] !== 'nova')) return null;
    if (!LS.captacao.ehCaptador(EU) || (p[0] === 'nova' && !EU.captar)) return semAcesso('Acesso à captação', LS.captacao.bloqueio(EU));
    const minhas = ['Minhas captações', '#/'];
    if (p[0] === 'adm') {
      return semAcesso('Acesso da ADM', LS.captacao.cartao({ titulo: 'Grades só para a ADM', acao: minhas,
        texto: 'Você está como ' + EU.papel + '. As grades com as captações de toda a rede são da ADM Love Sale.' }));
    }
    const r = ['imovel', 'ver'].includes(p[0]) && API.obter(p[1]);
    if (r && !(API.podeVer(EU, r) || (p[0] === 'ver' && API.naRede(r)))) {
      return semAcesso('Captação de outro corretor', LS.captacao.cartao({ titulo: 'Captação de outro corretor', acao: minhas,
        texto: 'O imóvel ' + r.id + ' foi captado por outra pessoa. Só o captador, o líder dele e a ADM abrem este cadastro.' }));
    }
    return null;
  }
  function rotear(caminho) {
    EU = LS.captacao.conta();
    API.acoes.verificarPrazos();
    const p = caminho.split('/');
    const barrado = bloqueio(p);
    if (barrado) return barrado;
    if (EU?.adm && ['', 'mensagens'].includes(p[0])) p.splice(0, p.length, 'adm', '1'); // a ADM não capta: a lista dela é a grade
    if (!['imovel', 'proprietario'].includes(p[0])) {
      F = null;
      mem.editando = '';
    }
    if (p[0] === 'imovel' || p[0] === 'ver') {
      const r = API.obter(p[1]);
      if (!r) {
        F = null;
        return ['nao-encontrada', 'Captação não encontrada', pagina(topoCorretor(MOD.nome, MOD.nome), colMain('<div class="card"><div class="errbox">Captação ' +
          esc(p[1] || '') +
          ' não encontrada neste navegador.</div><div class="lj-linha-bt">' + botao('← Voltar', 'cp-voltar') + '</div></div>'))];
      }
      if (p[0] === 'ver') return ['ver', 'Ficha · ' + r.id, telaFicha(r)];
      const tela = ETAPA[p[2]] ? p[2] : 'final';
      if (F && (F.codigo !== r.id || F.slug !== tela)) mem.editando = '';
      if (tela !== 'final') return ['cadastro-' + tela, 'Cadastro ' + (ETAPA[tela].i + 1) + ' · ' + r.id, telaEtapa(r, tela)];
      F = null;
      if (mem.enviado !== r.id) Object.assign(mem, { enviado: r.id, queroIsso: false });
      return ['final', 'Tela final · ' + r.id, telaFinal(r)];
    }
    if (p[0] === 'proprietario') return ['proprietario', 'Link do proprietário', telaProprietario(p[1])];
    if (p[0] === 'confirmacao') return ['confirmacao', 'Mensagem do proprietário', telaConfirmacao(p[1])];
    if (p[0] === 'mensagens') return ['mensagens', 'Mensagens', telaMensagens()];
    if (p[0] === 'adm' && p[1] === 'mensagens') return ['adm-mensagens', 'Mensagens padrão', telaAdmMensagens()];
    if (p[0] === 'adm') {
      const n = Math.min(D.GRADES.length, Math.max(1, +p[1] || 1));
      marcarOrigem('adm/' + n);
      return ['adm-' + n, 'ADM · Grid ' + n, telaAdm(n)];
    }
    marcarOrigem('');
    if (p[0] === 'nova') return ['nova', 'Nova captação', telaNova()];
    LS.captacao.marcarEntrada(MOD.codigo);
    return ['inicio', 'Minhas captações', telaInicio()];
  }

  // Botão "Preencher essa parte" do protótipo: dados fictícios do tipo.
  function preencher() {
    if (!F || F.ctx.leitura) return LS.toast('Abra um cadastro para preencher.');
    const r = API.obter(F.codigo);
    const tentar = n => {
      const d = structuredClone(F.d);
      return { d, mudou: LS.captacao.completar(d, API.exemplo(F.slug, n), x => V.campos(F.slug, x)) };
    };
    // Pula o número que cairia num imóvel da rede: o exemplo não pode esbarrar no aviso de captação repetida.
    let n = 100 + (Date.now() % 800);
    let novo = tentar(n);
    for (let i = 0; i < 50 && r && API.duplicada(r, { ...r.dados, [F.slug]: novo.d }); i++) novo = tentar(++n);
    if (!novo.mudou) return LS.toast('Esta parte já está preenchida.');
    F.d = novo.d;
    F.erros = {};
    mudouForm();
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
    podeReiniciar: () => (!!F && !F.ctx.leitura) || (!!EU?.captar && !/^(proprietario|confirmacao)\b/.test(LS.rota())),
    podePreencher: () => !!F && !F.ctx.leitura,
    preencher,
    reiniciar() {
      const aberto = F;
      if (aberto) apagarRascunho(aberto.chave);
      F = null;
      mem.editando = '';
      // Quem preenche pelo link não tem convite: o cadastro só volta ao que estava salvo.
      if (!EU?.captar || aberto?.ctx.token) {
        LS.render();
        return LS.toast('Cadastro reiniciado.');
      }
      LS.ir('nova');
      if (aberto) LS.toast('Cadastro reiniciado. A captação ' + aberto.codigo + ' continua em Minhas captações.');
    }
  };
  // Trocou de conta em outra aba: o que estava aberto pode não ser desta conta.
  LS.captacao.observar(() => {
    F = null;
    LS.fecharModal();
    LS.render();
  });
  LS.render();
})();
