/* Compradores · Tela 4 · grid compartilhado (ADM NOVOS COMPRADORES · Líder · Corretor / Meus compradores).
   As mesmas linhas nas três visões, atualizadas na hora (mesma base). Montado só com peças do kit:
   - GRID padrão nas três visões (24/12/2026): título, busca, Filtrar, envio (ao líder ou ao liderado) e abas por etapa.
     ADM usa ADM.grade (moldura da ADM); líder e corretor usam LS.ui.grade (cartão da página). O miolo é o mesmo.
   - Movimentos do comprador: botões automáticos com contorno amarelo (LS.ui.gb destaque).
   - Ações: Abrir · Zap · Análise / crédito · SPC (a ADM consulta em dashboard-adm/compradores-adm.js; líder e corretor veem o retorno) · Já fiz contato · Resumo do contato · Imóveis compatíveis.
   - Balões "como funciona": lib/baloes-textos.js (áreas compradores e adm).
   - Ficha (📂 Abrir) em página própria: CompradoresGrade.telaFicha({ perfil, id }), com os mesmos botões da linha.
   Uso: CompradoresGrade.tela({ perfil }) na rota da página. perfil: { papel: 'adm'|'lider'|'corretor', id, nome }.
   Regras em lib/api/compradores.js (ApiCompradores). */
(() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const esc = LS.esc;
  const D = window.CompradoresDados;
  const API = window.ApiCompradores;

  // Visão aberta e filtro (só na memória: ao recarregar, o grid volta sem filtro).
  let perfilAtual = { papel: 'adm' };
  const filtros = {};
  const filtro = () => (filtros[chavePerfil(perfilAtual)] = filtros[chavePerfil(perfilAtual)] || {});
  const chavePerfil = p => p.papel + ':' + (p.id || '');
  const quem = () => (perfilAtual.papel === 'adm' ? 'ADM interna' : perfilAtual.nome || perfilAtual.id || '');
  const CORES_ETAPA = { [D.ETAPAS.LOGIN]: 'cinza', [D.ETAPAS.BASICO]: 'amarelo', [D.ETAPAS.IMOVEL]: 'azul', [D.ETAPAS.COMPLETO]: 'verde' };
  const ico = t => '<span aria-hidden="true">' + t + '</span>';
  const resultado = (ret, ok) => {
    if (!ret.ok) LS.toast(ret.erro);
    else if (ok) LS.toast(ok);
    LS.render();
    return ret.ok;
  };

  // ---------- linhas ----------
  function movimentosHtml(r) {
    const movs = API.movimentos(r);
    if (!movs.length) return '';
    return (
      '<div class="cmp-movs">' +
      movs
        .map(m => {
          const info = D.MOVIMENTOS[m.tipo];
          return UI.gb({ ico: info.ico, txt: info.txt + (m.n > 1 ? ' · ' + m.n : ''), act: 'cmp-mov', id: r.id, valor: m.tipo, destaque: info.balao });
        })
        .join('') +
      '</div>'
    );
  }
  const celMovimentos = r => '<td>' + (movimentosHtml(r) || '<small>—</small>') + '</td>';
  const acoesLinha = (r, acoes = D.ACOES) =>
    acoes.map(a =>
      UI.gbGrade({ ico: a.ico, txt: a.txt, act: a.act, id: r.id, prim: a.act === 'cmp-abrir', motivo: API.bloqueio(r, a.act, perfilAtual.papel),
        feito: API.feito(r, a.act) })
    );
  // Situação do SPC. Só a ADM vê com quem está a consulta e o número do pedido; líder e corretor veem o retorno (LGPD).
  const situacaoSpc = r =>
    perfilAtual.papel !== 'adm' ? 'SPC: ' + API.retornoSpc(r).selo
    : r.spc.status === 'aguardando' ? 'SPC: aguardando ' + r.spc.por + ' (' + r.spc.pedido + ')' : 'SPC: ' + API.RESULTADO_SPC[r.spc.resultado];
  // Corretor escolhido no básico unificado ou, nos cadastros antigos, o nome digitado.
  const quemIndicou = r => r.d?.corretor_indicacao || r.d?.indicou_nome || '';
  function linha(r) {
    const origem = API.origem(r);
    const indicou = quemIndicou(r) ? ' · indicou ' + quemIndicou(r) : '';
    const etapa = API.etapa(r);
    const resp =
      perfilAtual.papel === 'corretor'
        ? ''
        : UI.cel(esc(r.lider?.nome || 'Sem líder'), esc(r.corretor?.nome ? 'Corretor: ' + r.corretor.nome : 'Sem corretor'));
    return (
      '<tr data-cmp="' + esc(r.id) + '">' +
      UI.codNome({ cod: r.id, nome: API.nome(r), detalhe: '<span class="cmp-num">📱 ' + esc(r.whatsapp) + '</span>' + esc([API.cidade(r), origem + indicou].filter(Boolean).map(t => ' · ' + t).join('')) }) +
      '<td>' + UI.selo(etapa, CORES_ETAPA[etapa]) + '<small>' + esc(API.quando(r.criadoEm)) + '</small>' +
      (r.spc ? '<small>' + esc(situacaoSpc(r)) + '</small>' : '') + '</td>' +
      celMovimentos(r) +
      resp +
      '<td class="acoes">' + acoesLinha(r).join('') + '</td></tr>'
    );
  }

  // ---------- tela: o GRID padrão nas três visões ----------
  const VISOES = {
    adm: {
      titulo: 'Compradores',
      desc: 'Todos os compradores no mesmo grid, os mais novos no topo.',
      enviar: ['cmp-lider', '🧭 Enviar ao líder'],
      gpad: ' (ADM)',
      resp: true,
      vazio: 'Nenhum comprador ainda.'
    },
    lider: {
      titulo: 'Compradores da equipe',
      desc: 'Os compradores que a ADM enviou para você, os mais novos no topo.',
      enviar: ['cmp-liderados', '🧭 Enviar ao liderado'],
      gpad: '',
      resp: true,
      vazio: 'Nenhum comprador com você ainda.'
    },
    corretor: {
      titulo: 'Meus compradores',
      desc: 'Só os compradores que estão com você, os mais novos no topo.',
      gpad: '',
      vazio: 'Nenhum comprador com você ainda.'
    }
  };
  const avisoFiltro = ligados =>
    ligados.length
      ? '<div class="aviso azulbox" role="status">Filtro: ' + ligados.map(esc).join(' · ') + ' <button type="button" class="link" data-act="cmp-limpar">Limpar filtro</button></div>'
      : '';
  // Só a ADM: compradores sem líder há mais de 24 horas.
  function alertaSemLider() {
    const semLider = API.semLider24h();
    if (!semLider.length) return '';
    return '<div class="errbox" role="alert">⏰ ' + (semLider.length === 1 ? '1 comprador está' : semLider.length + ' compradores estão') + ' sem líder há mais de 24 horas: ' +
      semLider.map(r => esc(API.nome(r)) + ' (' + esc(r.id) + ')').join(', ') + '.</div>';
  }
  function tela({ perfil }) {
    perfilAtual = perfil;
    const v = VISOES[perfil.papel];
    const adm = perfil.papel === 'adm';
    const f = filtro();
    const base = API.grade(perfil, { ...f, etapa: '' });
    const aba = (valor, txt, n) => '<button type="button" class="' + ((f.etapa || '') === valor ? 'on' : '') + '" data-act="cmp-aba" data-v="' + esc(valor) + '">' + esc(txt) + ' <span>' + n + '</span></button>';
    const abas = [aba('', 'Todos', base.length), ...Object.values(D.ETAPAS).map(e => aba(e, e, base.filter(r => API.etapa(r) === e).length))];
    const ligados = [f.cidade, f.origem].filter(Boolean);
    const hoje = API.chegaramHoje();
    const chegaram = adm ? (hoje === 1 ? ' 1 chegou hoje.' : ' ' + hoje + ' chegaram hoje.') : '';
    return (adm ? LS.adm : UI).grade({
      titulo: v.titulo,
      desc: v.desc + chegaram,
      busca: f.busca || '',
      buscaPh: 'Buscar por nome, código ou WhatsApp',
      // Depois da busca: Filtrar e o envio (ao líder, na ADM; ao liderado, no líder).
      acaoExtra: '<button type="button" class="btn contorno btn-ico" data-act="cmp-filtrar">' + LS.icones.filtro + 'Filtrar' + (ligados.length ? ' (' + ligados.length + ')' : '') + '</button>' +
        (v.enviar ? '<button type="button" class="btn azul" data-act="' + v.enviar[0] + '">' + v.enviar[1] + '</button>' : ''),
      navegacao: '<div class="abas">' + abas.join('') + '</div>' + (adm ? alertaSemLider() : '') + avisoFiltro(ligados),
      gpadT: 'COMPRADORES · ' + (f.etapa || 'Todos').toUpperCase() + v.gpad,
      colunas: ['Código / Nome', 'Etapa', 'Movimentos', ...(v.resp ? ['Líder · Corretor'] : []), 'Ações'],
      linhas: API.grade(perfil, f).map(linha),
      vazio: API.grade(perfil).length ? 'Nenhum comprador com esses filtros.' : v.vazio
    });
  }
  LS.acao('cmp-aba', el => {
    filtro().etapa = el.dataset.v;
    LS.render();
  });

  // A busca redesenha o grid sem tirar o cursor do campo.
  function buscar(texto) {
    const pos = document.activeElement?.selectionStart;
    filtro().busca = texto;
    LS.render();
    const campo = document.querySelector('[data-gbusca]');
    campo?.focus();
    campo?.setSelectionRange(pos, pos);
  }

  const linhaInfo = (rot, val) => '<p class="mp"><b>' + esc(rot) + ':</b> ' + esc(val) + '</p>';

  // ---------- ficha (📂 Abrir): página própria nas três visões (24/12/2026) ----------
  // ADM: #/compradores/ficha/CMP-0000 · líder: #/lider/ficha/CMP-0000 · corretor: #/meus/ficha/CMP-0000.
  // Traz os mesmos botões da linha, o atendimento, os cadastros, os termos e o histórico.
  const ROTAS = { adm: 'compradores', lider: 'lider', corretor: 'meus' };
  function acoesFicha(r) {
    const enviar = { adm: ['cmp-lider-de', 'Enviar ao líder'], lider: ['cmp-liderado-de', 'Enviar ao liderado'] }[perfilAtual.papel];
    return (enviar ? UI.gb({ ico: '🧭', txt: enviar[1], act: enviar[0], id: r.id, prim: true }) : '') +
      acoesLinha(r, D.ACOES.filter(a => a.act !== 'cmp-abrir')).join('') +
      UI.gb({ ico: '✏️', txt: 'Completar pelo telefone', act: 'cmp-completar', id: r.id });
  }
  function blocoAtendimento(r) {
    const adm = perfilAtual.papel === 'adm';
    const zapIndicou = r.d?.indicou_whatsapp ? ' ' + (adm ? LS.adm.identificacaoFicha('whatsapp', r.d.indicou_whatsapp) : r.d.indicou_whatsapp) : '';
    const movs = movimentosHtml(r);
    const campos = [
      ['Origem', esc((API.origem(r) || 'Não informada') + (quemIndicou(r) ? ' · indicou ' + quemIndicou(r) + zapIndicou : ''))],
      ['Líder', esc(r.lider ? r.lider.nome + ' (' + r.lider.id + ')' : 'Sem líder')],
      ['Corretor', esc(r.corretor ? r.corretor.nome + ' (' + r.corretor.id + ')' : 'Sem corretor')],
      ['Chegou em', esc(API.quando(r.criadoEm))],
      ['Consulta', esc(r.spc ? situacaoSpc(r) : 'SPC: ainda não consultado')],
      ...(r.d?.lembrar_data ? [['Iniciar trabalhos em', esc(r.d.lembrar_data + (r.d.lembrar_obs ? ' · ' + r.d.lembrar_obs : ''))]] : []),
      ...(movs ? [['Movimentos do comprador', movs, true]] : []),
      ...(r.resumo ? [['Resumo do pedido · ' + API.quando(r.resumo.em), esc(r.resumo.texto), true]] : []),
      ...(r.resumosContato || []).map(c => ['Resumo do contato · ' + c.por + ' · ' + API.quando(c.em), esc(c.texto), true])
    ];
    return { avulsa: 'ATENDIMENTO', titulo: 'Quem cuida e o que já aconteceu', secoes: [{ t: 'ACOMPANHAMENTO', campos: campos.map(([l, v, largo]) => ({ l, v, largo })) }] };
  }
  function blocoCadastro(r, slug) {
    const { nome, secoes } = D.FORMULARIOS[slug];
    const mostrar = new Set(LS.cadastroBasico.semAceiteRetroativo(D.camposDe(slug), r.d).filter(f => !f.auxiliar && f.resumo !== false && LS.campos.visivel(f, r.d)));
    // Na ADM, CPF e contatos ficam escondidos até Mostrar dados.
    const valor = f => (perfilAtual.papel === 'adm' ? LS.adm.valorFicha(f, r.d) : UI.valor(f, r.d[f.id], r.d));
    // Etapa sem nenhuma resposta: um aviso no lugar da lista de campos vazios.
    const vazia = !r.salvas?.[slug] && ![...mostrar].some(f => !LS.vazio(r.d[f.id]));
    return {
      titulo: nome,
      restrito: vazia ? 'O comprador ainda não preencheu esta etapa.' : '',
      tag: r.salvas?.[slug] ? UI.tag('Completa ✓') : UI.tag(API.pulada(r, slug) ? 'Pulada pelo comprador' : 'Não preenchida', 'falta'),
      secoes: LS.campos.secoesVisiveis(secoes, r.d, f => mostrar.has(f)).map(s => ({
        t: s.titulo || nome.toUpperCase(),
        campos: s.campos.filter(f => mostrar.has(f)).map(f => ({ l: LS.campos.rotulo(f, r.d), v: valor(f), largo: (f.span || 1) >= 3 || f.tipo === 'aceite' }))
      }))
    };
  }
  // Devolve o HTML da ficha, ou null quando o comprador não existe ou não é desta visão (LGPD).
  function telaFicha({ perfil, id }) {
    perfilAtual = perfil;
    const r = API.obter(id);
    if (!r || !API.visivel(r, perfil)) return null;
    const adm = perfil.papel === 'adm';
    // A permuta (etapa opcional) aparece quando o comprador preencheu.
    const slugs = [...D.CADASTROS.map(c => c.slug), ...(r.salvas?.permuta ? ['permuta'] : [])];
    const etapa = API.etapa(r);
    return (adm ? LS.adm : UI).ficha({
      nome: API.nome(r),
      linha: [r.id, r.whatsapp, API.cidade(r)].filter(Boolean).join(' · '),
      selo: UI.selo(etapa, CORES_ETAPA[etapa]),
      acoes: acoesFicha(r),
      // Compradores não enviam documentos: não há Ver docs.
      ...(adm ? { consulta: { api: API, id: r.id, documentos: false } } : {}),
      prog: {
        pct: Math.round((slugs.filter(s => r.salvas?.[s]).length / slugs.length) * 100),
        passos: slugs.map(s => ({ nome: D.FORMULARIOS[s].nome, estado: r.salvas?.[s] ? 'ok' : 'falta' }))
      },
      etapas: [blocoAtendimento(r), ...slugs.map(s => blocoCadastro(r, s))],
      aceites: API.concluido(r) ? { campos: D.camposDe('conferir'), d: r.d } : null,
      historico: API.historicoVisivel(r, perfil).reverse()
    });
  }

  // ---------- escolha de líder (ADM) e de liderado (líder) ----------
  const opcao = (nome, valor, sub, marcado) =>
    '<label class="opt lider-op"><input type="radio" name="cmp-escolha" value="' + esc(valor) + '"' + (marcado ? ' checked' : '') + '><span><b>' + esc(nome) +
    '</b><small>' + esc(sub) + '</small></span></label>';
  const escolhido = caixa => caixa?.querySelector('input[name="cmp-escolha"]:checked')?.value || '';
  function escolherComprador({ titulo, guia, lista, depois }) {
    if (!lista.length) return LS.toast('Nenhum comprador para enviar agora.');
    LS.modal({
      titulo,
      corpo: '<p class="mp">' + esc(guia) + '</p><div class="lider-lista">' +
        lista.map((r, i) => opcao(API.nome(r), r.id, r.id + ' · ' + (API.cidade(r) || 'cidade não informada') + ' · ' + API.etapa(r), !i)).join('') + '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Escolher',
          cls: 'azul',
          fn: caixa => {
            const id = escolhido(caixa);
            if (!id) return LS.toast('Escolha um comprador.'), false;
            setTimeout(() => depois(id), 0);
          }
        }
      ]
    });
  }
  function escolherLider(id) {
    const r = API.obter(id);
    if (!r) return;
    const { daCidade, lista } = API.lideresDaCidade(API.cidade(r));
    const cidade = API.cidade(r) || 'cidade não informada';
    if (!lista.length) return LS.toast('Nenhum líder de vendas ativo na rede.');
    LS.modal({
      titulo: daCidade ? 'Líderes de ' + cidade : 'Líderes de vendas da rede',
      corpo:
        '<p class="mp">' +
        (daCidade ? 'Escolha o líder de vendas que vai receber ' : 'Nenhum líder atua em ' + esc(cidade) + '. Escolha um líder da rede para receber ') +
        '<b>' + esc(API.nome(r)) + '</b>.</p><div class="lider-lista">' +
        lista
          .map((l, i) => opcao(l.nome, l.id, l.id + ' · ' + (l.cidade || '—') + ' · ' + l.liderados + ' liderado(s)', r.lider ? l.id === r.lider.id : !i))
          .join('') +
        '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'ENVIAR PARA LÍDER COMPRADOR',
          cls: 'azul',
          fn: caixa => {
            const lid = escolhido(caixa);
            if (!lid) return LS.toast('Escolha um líder.'), false;
            resultado(API.acoes.enviarParaLider(r.id, lid), API.nome(r) + ' enviado ao líder.');
          }
        }
      ]
    });
  }
  function escolherLiderado(id) {
    const r = API.obter(id);
    if (!r) return;
    const lista = API.liderados(perfilAtual.id);
    if (!lista.length) return LS.toast('Você ainda não tem liderados ativos.');
    LS.modal({
      titulo: 'Meus liderados',
      corpo: '<p class="mp">Escolha o liderado que vai receber <b>' + esc(API.nome(r)) + '</b>.</p><div class="lider-lista">' +
        lista.map((c, i) => opcao(c.nome, c.id, c.id + ' · ' + (c.cidade || '—'), r.corretor ? c.id === r.corretor.id : !i)).join('') + '</div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'ENVIAR PARA LIDERADO',
          cls: 'azul',
          fn: caixa => {
            const cid = escolhido(caixa);
            if (!cid) return LS.toast('Escolha um liderado.'), false;
            resultado(API.acoes.enviarParaLiderado(r.id, cid, perfilAtual.id), API.nome(r) + ' enviado ao liderado.');
          }
        }
      ]
    });
  }

  // ---------- filtro ----------
  function abrirFiltro() {
    const op = API.opcoesFiltro(perfilAtual);
    const f = { ...filtro() };
    const grupo = (rot, chave, opcoes) =>
      '<div class="campo"><div class="rot">' + esc(rot) + '</div><div class="chips">' +
      (opcoes.length
        ? opcoes
          .map(o =>
            '<button type="button" class="chip' + (f[chave] === o ? ' on' : '') + '" data-act="cmp-f-chip" data-k="' + chave + '" data-v="' + esc(o) + '">' +
            esc(o) + '</button>')
          .join('')
        : '<small>Sem opções no grid.</small>') +
      '</div></div>';
    LS.modal({
      titulo: 'Filtrar compradores',
      corpo:
        '<div class="cmp-filtro">' +
        grupo('Cidade', 'cidade', op.cidades) +
        grupo('Origem', 'origem', op.origens) +
        '</div>',
      botoes: [
        { txt: 'Limpar', cls: 'contorno', lado: 'esquerda', fn: () => limparFiltro() },
        {
          txt: 'Filtrar',
          cls: 'azul',
          fn: caixa => {
            // A etapa (abas) e a busca ficam no próprio grid.
            const { etapa = '', busca = '' } = filtro();
            const novo = { etapa, busca };
            caixa.querySelectorAll('.chip.on[data-k]').forEach(el => (novo[el.dataset.k] = el.dataset.v));
            filtros[chavePerfil(perfilAtual)] = novo;
            LS.render();
          }
        }
      ]
    });
  }
  function limparFiltro() {
    filtros[chavePerfil(perfilAtual)] = {};
    LS.render();
  }
  LS.acao('cmp-f-chip', el => {
    const ligado = el.classList.contains('on');
    el.closest('.chips').querySelectorAll('.chip').forEach(c => c.classList.remove('on'));
    if (!ligado) el.classList.add('on');
  });

  // ---------- ações ----------
  // Só abre comprador que a visão atual pode ver (LGPD), mesmo que o botão venha de fora do grid filtrado.
  const pegar = el => {
    const r = API.obter(el.dataset.id);
    return r && API.visivel(r, perfilAtual) ? r : null;
  };
  // Botão SPC do líder e do corretor: o retorno da ADM (a página do comprador liga a ação; na ADM ela é a consulta).
  function verSpc(el) {
    const r = pegar(el);
    if (!r) return;
    const ret = API.retornoSpc(r);
    LS.modal({
      titulo: 'SPC · ' + API.nome(r),
      corpo:
        '<p class="mp">' + UI.selo(ret.selo, ret.cor) + '</p>' +
        '<p class="mp">' + esc(ret.texto) + '</p>' +
        (ret.em ? linhaInfo('Retorno da ADM em', API.quando(ret.em)) : ''),
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  }
  const VISITAS = '<p class="mp">🏠 Visitas de imóveis: ' + LS.visitasBotoes() + '</p>';
  LS.acao('cmp-limpar', limparFiltro);
  LS.acao('cmp-filtrar', abrirFiltro);
  LS.acao('cmp-lider', () =>
    escolherComprador({
      titulo: 'Enviar ao líder',
      guia: 'Escolha o comprador. Os sem líder aparecem primeiro; depois abrem os líderes da cidade onde ele quer comprar.',
      lista: API.grade(perfilAtual).sort((a, b) => !!a.lider - !!b.lider),
      depois: escolherLider
    })
  );
  LS.acao('cmp-liderados', () =>
    escolherComprador({
      titulo: 'Enviar ao liderado',
      guia: 'Escolha o comprador. Os sem corretor aparecem primeiro; depois abrem os seus liderados.',
      lista: API.grade(perfilAtual).sort((a, b) => !!a.corretor - !!b.corretor),
      depois: escolherLiderado
    })
  );
  LS.acao('cmp-lider-de', el => {
    LS.fecharModal();
    escolherLider(el.dataset.id);
  });
  LS.acao('cmp-liderado-de', el => {
    LS.fecharModal();
    escolherLiderado(el.dataset.id);
  });
  LS.acao('cmp-abrir', el => {
    const r = pegar(el);
    if (r) LS.ir(ROTAS[perfilAtual.papel] + '/ficha/' + r.id);
  });
  // O corretor (ou a ADM) preenche o cadastro com o comprador na linha.
  LS.acao('cmp-completar', el => {
    const r = pegar(el);
    if (r) location.href = LS.raiz + API.PAGINA + '#/c/' + encodeURIComponent(r.id) + '/basico';
  });
  LS.acao('cmp-zap', el => {
    const r = pegar(el);
    if (!r) return;
    const texto = API.textoZap(r, perfilAtual.papel === 'adm' ? 'a Rede Love Sale' : quem() + ', da Rede Love Sale');
    API.acoes.enviar(r.id, 'cmp-zap', quem());
    LS.render();
    LS.modal({
      titulo: 'Falar no zap · ' + API.nome(r),
      corpo:
        linhaInfo('WhatsApp', r.whatsapp) +
        '<div class="aviso azulbox">' + esc(texto) + '</div>' +
        '<p class="mp"><a class="btn verde" href="' + esc(API.linkZap(r.whatsapp, texto)) + '" target="_blank" rel="noopener">💬 Conversar no WhatsApp</a></p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });
  const ENVIADO = {
    'cmp-analise': 'Cadastro da análise de crédito enviado ao comprador (simulação). O módulo de análise de crédito entra depois.',
    'cmp-imoveis': 'Imóveis compatíveis enviados pelo WhatsApp (simulação).'
  };
  for (const act of Object.keys(ENVIADO)) {
    LS.acao(act, el => {
      const ret = API.acoes.enviar(el.dataset.id, act, quem());
      const extra = ret.ok && ret.envio?.imoveis ? ' ' + ret.envio.imoveis.length + ' imóvel(is).' : '';
      resultado(ret, ENVIADO[act] + extra);
    });
  }
  LS.acao('cmp-contato', el => resultado(API.acoes.jaFizContato(el.dataset.id, quem()), 'Contato registrado com dia e hora.'));
  LS.acao('cmp-resumo-contato', el => {
    const r = pegar(el);
    if (!r) return;
    LS.modal({
      titulo: 'Resumo do contato · ' + API.nome(r),
      corpo:
        '<label class="campo"><span class="rot">O que foi conversado</span>' +
        '<textarea class="inp" id="cmp-resumo-contato" rows="5" placeholder="Escreva o que foi conversado..."></textarea></label>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Salvar resumo',
          cls: 'azul',
          fn: caixa => resultado(API.acoes.resumoContato(r.id, caixa.querySelector('#cmp-resumo-contato').value, quem()), 'Resumo do contato salvo.') || false
        }
      ]
    });
  });
  LS.acao('cmp-mov', el => {
    const r = pegar(el);
    if (!r) return;
    const tipo = el.dataset.v;
    const info = D.MOVIMENTOS[tipo];
    const itens = (r.movimentos || []).filter(m => m.tipo === tipo).reverse();
    const detalhe = tipo === 'resumo' && r.resumo
      ? '<div class="aviso azulbox">' + esc(r.resumo.texto) + '</div>'
      : '<ul class="mp">' +
        itens.map(m => '<li>' + esc(API.quando(m.em)) + (m.imovel ? ' · ' + esc(API.imovel(m.imovel)?.titulo || m.imovel) : '') + '</li>').join('') +
        '</ul>';
    LS.modal({
      titulo: info.txt + ' · ' + API.nome(r),
      corpo: '<p class="mp">' + esc(info.balao) + '</p>' + detalhe +
        (tipo === 'visita' ? VISITAS : ''),
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  window.CompradoresGrade = Object.freeze({ tela, telaFicha, buscar, verSpc, opcao, escolhido, resultado, perfil: () => perfilAtual });
})();
