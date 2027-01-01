/* Love Sale · Design Kit · telas do usuário (ls-cadastro.js)
   Peças prontas para o cadastro de qualquer módulo: cabeçalho, menu da conta, convite, criar conta, entrar,
   progresso, formulário da etapa, barra de status, resumo, Tela de Correção Focada, cartão de agradecimento/espera, Meus dados e Mensagens.
   Cada função devolve HTML com as classes aprovadas. O módulo só passa textos e dados. */
(() => {
  'use strict';
  const LS = window.LS,
    esc = LS.esc,
    I = LS.icones;
  const UI = (LS.ui = LS.ui || {});

  // Selo de status: cor por significado (amarelo = aguardando, azul = em andamento, verde = ok, vermelho = problema, cinza = inativo).
  UI.selo = (txt, cor = 'amarelo') => '<span class="selo s-' + cor + '">' + esc(txt) + '</span>';

  // Selo que explica o estado (01/01/2027): a explicação abre no mouse, no clique e no teclado, em vez de ficar escrita embaixo.
  UI.seloDica = (txt, cor, dica) => '<button type="button" class="selo selo-dica s-' + cor + '" data-dica="' + esc(dica) + '" aria-description="' + esc(dica) + '">' + esc(txt) + '</button>';

  // ---------- botão e célula da grade padrão (usuário e ADM) ----------
  // motivo preenchido = botão cinza que explica por que está bloqueado (decisão 3).
  // aviso = mantém o botão com aparência normal, mas o clique continua explicando o bloqueio.
  // feito = ação já concluída no fluxo, em um azul mais fraco que o botão principal (Abrir).
  // destaque preenchido = PRÓXIMA AÇÃO de quem está vendo: botão pisca em amarelo e, ao passar o mouse, explica o que fazer.
  UI.iconeZap =
    '<svg class="ls-icone-zap" viewBox="0 0 24 24" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="12"/><path d="M6.5 17.5l.8-2.6A6 6 0 1 1 9.1 17l-2.6.5z"/>' +
    '<path class="ls-zap-telefone" d="M9.6 8.8c-.6.3-.9 1-.5 1.9.7 1.8 2.2 3.3 4.1 4 .8.3 1.5 0 1.8-.6l.2-.6-1.7-.9-.7.8a6 6 0 0 1-2.2-2.2l.6-.7-.8-1.7z"/></svg>';
  // ---------- botões da grade ADM já clicados (16/12/2026) ----------
  // Na ADM, o azul suave (.gb.feito) não segue mais a etapa do fluxo: o botão fica azul depois do
  // primeiro clique do gestor e assim continua. Guardado neste navegador por ação e registro.
  // Fora da ADM (gradeCliques desligado), vale o `feito` que o módulo passar.
  const chaveCliques = 'ls-adm-cliques-v1';
  let cliquesLigados = false;
  const lerCliques = () => {
    try {
      const valor = JSON.parse(localStorage.getItem(chaveCliques));
      return valor && typeof valor === 'object' ? valor : {};
    } catch (e) {
      return {};
    }
  };
  // valor (data-v): botões com a mesma ação no mesmo registro (ex.: Movimentos de Compradores) marcam só o que foi clicado.
  const chaveClique = (act, id, valor = '') => [act, id, valor].filter(Boolean).join('|');
  const registrarClique = (act, id, valor) => {
    if (!act || !id) return;
    const cliques = lerCliques();
    if (cliques[chaveClique(act, id, valor)]) return;
    cliques[chaveClique(act, id, valor)] = Date.now();
    try {
      localStorage.setItem(chaveCliques, JSON.stringify(cliques));
    } catch (e) {
      /* armazenamento cheio: o botão só não fica marcado depois de recarregar */
    }
  };
  LS.gradeCliques = Object.freeze({
    ativo: () => cliquesLigados,
    foi: (act, id, valor) => Boolean(lerCliques()[chaveClique(act, id, valor)]),
    ligar() {
      if (cliquesLigados) return;
      cliquesLigados = true;
      // Captura: registra antes da ação redesenhar a tela. Abrir (prim), Mais... e botão bloqueado não contam.
      document.addEventListener(
        'click',
        ev => {
          const botao = ev.target.closest?.('button.gb[data-act][data-id]');
          if (!botao || botao.classList.contains('prim') || botao.classList.contains('mais')) return;
          if (botao.dataset.act === 'g-bloq' || !botao.dataset.id) return;
          const { act, id, v = '' } = botao.dataset;
          registrarClique(act, id, v);
          // Abrir (prim) e Mais... têm cor fixa, mesmo que usem a mesma ação e o mesmo registro.
          document.querySelectorAll('button.gb[data-act][data-id]:not(.prim, .mais)').forEach(outro => {
            if (outro.dataset.act === act && outro.dataset.id === id && (outro.dataset.v || '') === v) outro.classList.add('feito');
          });
        },
        true
      );
    }
  });

  // valor = data-v do botão. resto = fica sempre na linha e abre as ações que não couberem (no lugar do "Mais..." do kit).
  UI.gb = ({ ico, txt, act, id = '', prim = false, motivo = '', destaque = '', aviso = false, feito = false, valor = '', resto = false }) => {
    const extras = (valor ? ' data-v="' + esc(valor) + '"' : '') + (resto ? ' data-resto' : '');
    const icone = txt === 'Zap' ? UI.iconeZap : ico;
    const marcado = !prim && (cliquesLigados ? LS.gradeCliques.foi(act, id, valor) : feito);
    const base = 'gb' + (prim ? ' prim' : '') + (marcado ? ' feito' : '');
    const conteudo = '<span aria-hidden="true">' + icone + '</span>' + esc(txt);
    if (motivo)
      return (
        '<button class="' +
        base +
        (aviso ? '' : ' off') +
        '" data-act="g-bloq" ' +
        'data-acao="' +
        esc(act) +
        '" data-id="' +
        esc(id) +
        '" data-motivo="' +
        esc(motivo) +
        '" aria-disabled="true"' + extras + '>' +
        conteudo +
        '</button>'
      );
    const classes = base + (destaque ? ' proxima' : '');
    const dica = destaque ? ' data-dica="' + esc(destaque) + '" aria-description="' + esc(destaque) + '"' : '';
    return '<button class="' + classes + '" data-act="' + act + '" data-id="' + esc(id) + '"' + extras + dica + '>' + conteudo + '</button>';
  };
  // Grade única da ADM (decisão de 09/12/2026, válida para todos os módulos): sem pulso e sem cinza.
  // - feito: na ADM é ignorado; o azul suave vem do primeiro clique do gestor (LS.gradeCliques, tokens --ls-azul-clicado*).
  // - motivo: '…' → aparência normal; o clique abre "Ação bloqueada" com o motivo (aviso sempre ligado).
  // - destaque é ignorado: nenhum botão da grade única pisca.
  UI.gbGrade = ({ destaque, aviso, ...resto }) => UI.gb({ ...resto, aviso: true });
  UI.cel = (b, small = '') => '<td><b>' + b + '</b>' + (small ? '<small>' + small + '</small>' : '') + '</td>';

  // Lista separada por vírgula com dois itens por linha (coluna Bairros dos grids).
  UI.pares = lista => {
    const itens = String(lista ?? '').split(', ').filter(Boolean);
    const linhas = itens.flatMap((_, i) => (i % 2 ? [] : [itens.slice(i, i + 2).join(', ') + (i + 2 < itens.length ? ',' : '')]));
    return '<span class="g-pares">' + linhas.map(l => '<span>' + esc(l) + '</span>').join(' ') + '</span>';
  };

  // Código e nome na mesma célula do GRID (ADM, líder e corretor).
  UI.codNome = ({ cod, nome, detalhe = '' }) =>
    '<td><b><span class="nm">' +
    esc(nome) +
    '</span></b>' +
    '<small><span class="cod">' +
    esc(cod) +
    '</span>' +
    '</small>' +
    (detalhe ? '<small>' + detalhe + '</small>' : '') +
    '</td>';

  // ---------- GRID padrão Love Sale (24/12/2026: saiu da ADM para o kit) ----------
  // ADM: ADM.grade, dentro da moldura. Área do usuário (ex.: Compradores do líder e do corretor): LS.ui.grade, num cartão.
  // Busca sempre no topo; botão "+ Convidar" só nos módulos por convite (decisão 9).
  const gradeMiolo = ({
    // titulo: só quando diz algo que a barra do alto ainda não mostra (29/12/2026).
    titulo = '',
    desc = 'Tudo que espera uma ação da ADM. A linha mais nova fica no topo.',
    busca = '',
    buscaPh = 'Buscar por nome ou código',
    convidar = '',
    convidarAct = 'g-convidar',
    acaoExtra = '',
    // acaoDireita: botão no canto direito da linha das ferramentas (ex.: Enviar Comunicado a todos).
    acaoDireita = '',
    filtro = '',
    abas = [],
    navegacao = '',
    gpadT,
    colunas,
    linhas,
    vazio = 'Nenhum cadastro nesta aba.',
    rodape = '',
    dica = 'Botão indisponível: clique para ver o motivo.',
    // buscaAbaixo: a busca sai da direita e fica em linha própria, entre o título e as abas (Advogados, 16/12/2026).
    buscaAbaixo = false,
    // filtroBusca: botão de filtro na mesma linha, depois da busca (com buscaAbaixo). Ex.: LS.ui.menuBotao (01/01/2027).
    filtroBusca = '',
    // sugestoes: [{ v, txt, cod, det }] que completam a busca enquanto a pessoa digita. O clique chama sugestaoAct com data-v.
    sugestoes = [],
    sugestaoAct = '',
    // semBusca: grid de uma linha só (ex.: Meu grid do despachante), sem o campo de busca.
    semBusca = false,
    // semAcoes: tabela só de leitura (ex.: relatório), sem a coluna de botões no fim.
    semAcoes = false
  }) => {
    const campoBusca =
      '<label class="g-busca"><span>🔎</span><input data-gbusca="1" value="' +
      esc(busca) +
      '" placeholder="' +
      esc(buscaPh) +
      '" aria-label="' +
      esc(buscaPh) +
      '"></label>';
    const listaSugestoes = sugestoes.length
      ? '<div class="g-sugestoes" role="group" aria-label="Sugestões da busca">' + sugestoes.map(s =>
        '<button type="button" data-act="' + esc(sugestaoAct) + '" data-v="' + esc(s.v) + '"><span><b>' + esc(s.txt) + '</b> · ' + esc(s.cod) + '</span>' +
        (s.det ? '<small>' + esc(s.det) + '</small>' : '') + '</button>').join('') + '</div>'
      : '';
    const texto = [desc, dica].filter(Boolean).join(' ');
    // Sem título e sem descrição, a busca e os botões começam à esquerda, no lugar deles.
    const cabeca = (titulo ? '<h2 class="g-titulo">' + esc(titulo) + '</h2>' : '') + (texto ? '<div class="g-desc">' + esc(texto) + '</div>' : '');
    return '<div class="g-topo">' + (cabeca ? '<div>' + cabeca + '</div>' : '') +
    '<div class="g-ferramentas' + (acaoDireita ? ' g-ferramentas-toda' : '') + '">' +
    filtro +
    (buscaAbaixo || semBusca ? '' : campoBusca) +
    acaoExtra +
    (convidar ? '<button class="btn verm g-convidar" data-act="' + convidarAct + '">+ ' + esc(convidar) + '</button>' : '') +
    (acaoDireita ? '<div class="g-direita">' + acaoDireita + '</div>' : '') +
    '</div></div>' +
    (buscaAbaixo ? '<div class="g-busca-linha"><div class="g-busca-caixa">' + campoBusca + listaSugestoes + '</div>' + filtroBusca + '</div>' : '') +
    (navegacao ||
      (abas.length
        ? '<div class="abas">' +
          abas
            .map(a => '<button class="' + (a.on ? 'on' : '') + '" data-act="aba" data-v="' + a.v + '">' + esc(a.txt) + ' <span>' + a.n + '</span></button>')
            .join('') +
          '</div>'
        : '')) +
    '<div class="gpad"><div class="gpad-t">GRID PADRÃO LOVE SALE · ' +
    esc(gpadT) +
    '</div><table class="gadv"><thead><tr>' +
    colunas.map((c, i) => '<th' + (!semAcoes && i === colunas.length - 1 ? ' class="acoes"' : '') + '>' + esc(c) + '</th>').join('') +
    '</tr></thead><tbody>' +
    (linhas.length
      ? linhas.map(tr => tr.replace('<td class="acoes">', '<td class="acoes"><div class="g-acoes">').replace(/<\/td><\/tr>\s*$/, '</div></td></tr>')).join('')
      : '<tr><td colspan="' + colunas.length + '"><div class="tc-vazio"><b>' + esc(vazio) + '</b></div></td></tr>') +
    '</tbody></table>' +
    rodape +
    '</div>';
  };
  UI.gradeMiolo = gradeMiolo;
  UI.grade = opcoes => '<section class="card g-cartao' + (opcoes.semBusca ? ' g-uma-linha' : '') + '" aria-label="' + esc(opcoes.titulo || opcoes.gpadT) + '">' + gradeMiolo(opcoes) + '</section>';
  // A busca redesenha só a grade, sem perder o foco do campo.
  UI.ligarBusca = fn =>
    document.addEventListener('input', ev => {
      if (ev.target.dataset && ev.target.dataset.gbusca) fn(ev.target.value);
    });

  // Sugestões da busca: aparecem com o cursor na busca. Setas andam, Enter escolhe (direto do campo, se só houver uma) e Esc fecha.
  document.addEventListener('mousedown', ev => {
    if (ev.target.closest?.('.g-sugestoes')) ev.preventDefault(); // a busca não perde o cursor antes do clique
  });
  document.addEventListener('keydown', ev => {
    const caixa = ev.target.closest?.('.g-busca-caixa');
    const lista = caixa?.querySelector('.g-sugestoes:not([hidden])');
    if (!lista || ev.isComposing) return;
    const campo = caixa.querySelector('[data-gbusca]');
    const botoes = [...lista.children];
    const onde = botoes.indexOf(ev.target);
    if (ev.key === 'Escape') {
      campo.focus();
      lista.hidden = true;
    } else if (ev.key === 'ArrowDown') (botoes[onde + 1] || botoes[0]).focus();
    else if (ev.key === 'ArrowUp') (botoes[onde - 1] || (onde ? botoes.at(-1) : campo)).focus();
    else if (ev.key === 'Enter' && ev.target === campo && botoes.length === 1) botoes[0].click();
    else return;
    ev.preventDefault();
  });

  // ---------- FICHA do cadastro (24/12/2026: saiu da ADM para o kit) ----------
  // ADM: ADM.ficha, dentro da moldura, com Ver docs. Área do usuário (ex.: Compradores do líder e do corretor): LS.ui.ficha, num cartão.
  // Sem histórico na página e com os dados à mostra (29/12/2026): o registro continua gravado no cadastro (r.hist).
  // O botão 📂 Abrir da grade leva sempre para esta página, nunca para um pop-up. As ações da linha aparecem também aqui.
  // Ficha só com blocos `avulsa` (ex.: quem ainda está preenchendo): os passos do progresso não são clicáveis.
  UI.tag = (txt, tipo = 'ok') => '<span class="fc-tag ' + tipo + '">' + esc(txt) + '</span>';
  // Termos do resumo do cadastro (22/12/2026) na ficha: aceites: { campos, d }. Quem se cadastrou antes deles aparece como "Não informado".
  const blocoAceites = ({ campos, d }) => ({
    avulsa: 'RESUMO DO CADASTRO',
    titulo: 'Termos e autorizações',
    secoes: [{
      t: 'O QUE A PESSOA AUTORIZOU',
      campos: campos.filter(f => LS.campos.visivel(f, d)).map(f => ({
        l: f.l,
        largo: true,
        v: LS.campos.travado(f, d) || d[f.id] ? 'Sim ✓' : Object.hasOwn(d, f.id) ? 'Não' : '<span class="fc-opcional">Não informado</span>'
      }))
    }]
  });
  UI.fichaMiolo = ({ nome, linha, selo, acoes = '', conferir = null, prog, etapas: etapasCadastro, aceites = null }) => {
    const etapas = aceites ? [...etapasCadastro, blocoAceites(aceites)] : etapasCadastro;
    // Bloco `avulsa` (ex.: roteamento) não é etapa do cadastro: fica sem número e fora da barra de progresso.
    const total = etapas.filter(e => !e.avulsa).length;
    let numero = 0;
    const cabecalho = e => {
      if (e.avulsa) return '<section class="fc-etapa"><div class="fc-et-top"><div><small>' + esc(e.avulsa) + '</small><h3>' + esc(e.titulo) + '</h3></div>';
      numero += 1;
      return (
        '<section class="fc-etapa" id="fc-et-' +
        (numero - 1) +
        '"><div class="fc-et-top"><div><small>ETAPA ' +
        numero +
        ' DE ' +
        total +
        '</small><h3>' +
        numero +
        ' · ' +
        esc(e.titulo) +
        '</h3></div>'
      );
    };
    return (
      '<div class="fc-resumo"><span class="av fc-av">' +
      esc(LS.iniciais(nome)) +
      '</span><div class="fc-res-txt"><h2>' +
      esc(nome) +
      '</h2><div>' +
      esc(linha) +
      '</div></div><div class="fc-res-st">' +
      selo +
      '</div></div>' +
      (acoes ? '<div class="fc-acoes"><span>Ações:</span>' + acoes + '</div>' : '') +
      (conferir
        ? '<div class="fc-conf fc-conf-top"><span>' +
          esc(conferir.txt) +
          '</span><button class="btn azul" data-act="' +
          conferir.act +
          '" data-id="' +
          esc(conferir.id) +
          '">📑 ' +
          esc(conferir.botao || 'Conferir documentos') +
          '</button></div>'
        : '') +
      // Sem prog: ficha que não tem etapas (ex.: Minha Equipe, na ADM).
      (prog ? '<div class="fc-prog"><div class="fc-prog-t"><b>' +
      prog.passos.length +
      ' etapas do cadastro</b><span>' +
      prog.pct +
      '% do cadastro preenchido</span></div><div class="fc-barra"><i style="width:' +
      prog.pct +
      '%"></i></div>' +
      '<div class="fc-passos" style="grid-template-columns:repeat(' +
      prog.passos.length +
      ',1fr)">' +
      prog.passos
        .map(
          (p, i) =>
            (total ? '<button class="fc-passo ' + p.estado + '" data-act="ficha-ir" data-v="' + i + '">' : '<div class="fc-passo ' + p.estado + '">') +
            '<span>' +
            (p.estado === 'ok' ? '✓' : p.estado === 'bloq' ? '🔒' : i + 1) +
            '</span><small>' +
            esc(p.nome) +
            '</small>' + (total ? '</button>' : '</div>')
        )
        .join('') +
      '</div>' +
      '<div class="fc-leg"><span class="ok">✓ Completa</span><span class="falta">Falta preencher ou corrigir</span>' +
      (prog.legendaBloq ? '<span class="bloq">' + esc(prog.legendaBloq) + '</span>' : '') +
      '</div></div>' : '') +
      etapas
        .map(
          e =>
            cabecalho(e) +
            (e.tag || '') +
            '</div>' +
            (e.restrito
              ? '<div class="fc-sec"><div class="aviso">' + esc(e.restrito) + '</div></div>'
              : e.secoes
                  .map(
                    s =>
                      '<div class="fc-sec"><div class="fc-sec-t">' +
                      esc(s.t) +
                      '</div><div class="fc-campos">' +
                      s.campos
                        .map(c => '<div class="fc-campo ' + (c.largo ? 'largo' : '') + '"><small>' + esc(c.l) + '</small><div>' + c.v + '</div></div>')
                        .join('') +
                      '</div></div>'
                  )
                  .join('')) +
            (e.extra || '') +
            '</section>'
        )
        .join('')
    );
  };
  UI.ficha = opcoes => '<section class="card fc-cartao">' + UI.fichaMiolo(opcoes) + '</section>';
  LS.acao('ficha-ir', el => document.getElementById('fc-et-' + el.dataset.v)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  // ---------- botões ao lado da ficha (01/01/2027) ----------
  // Coluna de botões à esquerda e o conteúdo à direita. itens: [{ act, v, balao, txt, obra, motivo, feito, on }]; id vai em data-id e v em data-v.
  // Botão que só muda de tela: act 'ir', v com a rota e balao com a chave do texto.
  // O "?" mostra o balão do botão (lib/baloes-textos.js, pela ação). obra: etiqueta EM CONSTRUÇÃO. motivo: o clique explica por que não dá.
  UI.botoesLado = ({ titulo, itens, id = '' }) =>
    '<nav class="lado-botoes" aria-label="' + esc(titulo) + '">' + itens.map(b => ({ balao: b.act, ...b })).map(b =>
      '<div class="lado-item"><button type="button" class="lado-bt' + (b.on ? ' on' : '') + '" data-id="' + esc(id) + '" data-balao="' + esc(b.balao) + '" ' + (b.v ? 'data-v="' + esc(b.v) + '" ' : '') +
      (b.motivo ? 'data-act="g-bloq" data-acao="' + esc(b.act) + '" data-motivo="' + esc(b.motivo) + '"' : 'data-act="' + esc(b.act) + '"') +
      (b.on ? ' aria-current="page"' : '') + '><span class="lado-txt">' + esc(b.txt) + (b.feito ? ' <span aria-label="já feito">✓</span>' : '') +
      (b.obra ? '<small class="lado-obra">EM CONSTRUÇÃO</small>' : '') + '</span></button>' +
      '<button type="button" class="lado-ajuda" data-act="lado-ajuda" data-balao="' + esc(b.balao) + '" aria-label="' + esc('Como funciona: ' + b.txt) + '">?</button></div>').join('') +
    '</nav>';
  UI.paginaLado = ({ botoes, conteudo }) => '<div class="lado-pagina">' + botoes + '<div class="lado-conteudo">' + conteudo + '</div></div>';
  // No toque não existe passar o mouse: o clique no "?" mostra o mesmo texto do balão.
  LS.acao('lado-ajuda', el => LS.toast(LS.baloes?.texto(el.dataset.balao) || 'Este botão ainda não tem explicação.'));

  // ---------- botão com menu suspenso (24/12/2026) ----------
  // Para escolher UMA opção de uma lista comprida, no lugar de muitas abas. opcoes: [[valor, texto, quantidade]]; a primeira é "todos".
  // Cada opção chama a ação `act` com data-v. Escolher, clicar fora ou apertar Esc fecha a lista.
  UI.menuBotao = ({ id, act, ico = '', txt, opcoes, atual = opcoes[0][0] }) => {
    const escolhida = opcoes.find(([v]) => v === atual) || opcoes[0];
    const filtrando = escolhida !== opcoes[0];
    return '<details class="menu-bt" id="' + esc(id) + '"><summary class="btn contorno menu-bt-abrir' + (filtrando ? ' on' : '') + '" data-balao="' + esc(id) + '" aria-label="' + esc(txt + ': ' + escolhida[1]) + '">' +
      (ico ? '<span aria-hidden="true">' + ico + '</span>' : '') + '<span class="menu-bt-txt">' + esc(filtrando ? escolhida[1] : txt) + '</span><span class="menu-bt-seta" aria-hidden="true">▾</span></summary>' +
      '<div class="menu-bt-lista" role="group" aria-label="' + esc(txt) + '">' +
      opcoes.map(([v, nome, n]) =>
        '<button type="button" data-act="' + esc(act) + '" data-v="' + esc(v) + '" aria-pressed="' + (v === escolhida[0]) + '"><span>' + esc(nome) + '</span>' +
        (n === undefined ? '' : '<span class="cnt">' + n + '</span>') + '</button>').join('') +
      '</div></details>';
  };
  // ---------- botão Filtro: menu suspenso com categorias de marcar (01/01/2027) ----------
  // grupos: [{ id, nome, marcados: [valores], opcoes: [[valor, quantidade]] }]. Cada categoria abre a sua lista; uma aberta por vez.
  // Dá para marcar várias: dentro da categoria vale qualquer uma; entre categorias, todas. Nada marcado = todos.
  // Passe todas as opções que existem: a que não tem ninguém aparece mais clara. Grupo sem opção não aparece.
  // Cada caixa chama a ação `act` com data-g e data-v (liga ou desliga); sem data-g, limpa tudo. O menu só fecha fora dele ou com Esc.
  UI.filtroBotao = ({ id, act, txt = 'Filtro', grupos, vazio = 'Esta lista ainda não tem o que filtrar.' }) => {
    const usados = grupos.filter(g => g.opcoes.length);
    const ligados = usados.reduce((n, g) => n + g.marcados.length, 0);
    const atual = document.getElementById(id);
    const aberta = atual?.querySelector('.filtro-grupo[open]')?.dataset.grupo;
    const numero = n => (n ? '<span class="filtro-n" aria-hidden="true">' + n + '</span>' : '');
    const seta = '<span class="menu-bt-seta" aria-hidden="true">▾</span>';
    const opcao = (g, [v, n]) =>
      '<label class="filtro-opcao' + (n ? '' : ' zero') + '"><input type="checkbox" data-act="' + esc(act) + '" data-g="' + esc(g.id) + '" data-v="' + esc(v) + '" data-opcao="' + esc(g.id + ':' + v) + '"' +
      (g.marcados.includes(v) ? ' checked' : '') + '><span>' + esc(v) + '</span><span class="cnt">' + n + '</span></label>';
    const categoria = g =>
      '<details class="filtro-grupo" name="' + esc(id) + '-grupo" data-grupo="' + esc(g.id) + '"' + (g.id === aberta ? ' open' : '') + '>' +
      '<summary><span class="filtro-nome">' + esc(g.nome) + '</span>' + numero(g.marcados.length) + seta + '</summary>' +
      '<div class="filtro-opcoes" role="group" aria-label="' + esc(g.nome) + '">' + g.opcoes.map(o => opcao(g, o)).join('') + '</div></details>';
    return '<details class="menu-bt filtro-bt" id="' + esc(id) + '" data-enter="nao"' + (atual?.open ? ' open' : '') + '>' +
      '<summary class="btn contorno menu-bt-abrir' + (ligados ? ' on' : '') + '" data-balao="' + esc(id) + '" aria-label="' + esc(txt + (ligados ? ': ' + ligados + (ligados === 1 ? ' marcado' : ' marcados') : '')) + '">' +
      LS.icones.filtro + '<span class="menu-bt-txt">' + esc(txt) + '</span>' + numero(ligados) + seta + '</summary><div class="filtro-painel">' +
      (usados.map(categoria).join('') || '<p class="mp">' + esc(vazio) + '</p>') +
      (ligados ? '<button type="button" class="btn contorno mini" data-act="' + esc(act) + '" data-g="" data-v="" data-opcao="limpar">Limpar filtros</button>' : '') +
      '</div></details>';
  };
  // Compara pelo id: a escolha redesenha a tela e troca o elemento que recebeu o clique.
  const fecharMenusBotao = fica => document.querySelectorAll('.menu-bt[open]').forEach(m => {
    if (m.id !== fica?.id) m.open = false;
  });
  document.addEventListener('click', ev => {
    const menu = ev.target.closest?.('.menu-bt');
    const opcao = ev.target.closest?.('.menu-bt-lista button');
    fecharMenusBotao(opcao ? null : menu);
    // Depois da escolha a tela pode redesenhar: o cursor do teclado volta para o botão.
    if (opcao) document.getElementById(menu.id)?.querySelector('summary').focus();
    const filtro = ev.target.closest?.('.filtro-painel [data-opcao]');
    if (!filtro || filtro.isConnected) return;
    const novo = document.getElementById(menu.id);
    ([...(novo?.querySelectorAll('[data-opcao]') || [])].find(b => b.dataset.opcao === filtro.dataset.opcao) || novo?.querySelector('summary'))?.focus();
  });
  document.addEventListener('keydown', ev => {
    const aberto = ev.key === 'Escape' && document.querySelector('.menu-bt[open]');
    if (!aberto) return;
    aberto.open = false;
    aberto.querySelector('summary').focus();
  });

  // ---------- senha master da ADM (24/12/2026) ----------
  // Mesmo cartão da entrada de Mensagens ADM Interno. A tela confere a senha na ação `act`; Enter no campo faz o mesmo.
  // bloqueadoPor: minutos que faltam no bloqueio (0 = liberado). valor: só na prévia, com o PIN de demonstração.
  UI.senhaMaster = ({ id = 'senha-master', act, texto, botao = 'Entrar no módulo', valor = '', erro = '', restantes = 3, bloqueadoPor = 0 }) => {
    const campo =
      '<label class="senha-master-rot" for="' + esc(id) + '">Senha master <span class="ast">*</span></label>' +
      '<div class="senha-master-campo"><input class="inp" id="' + esc(id) + '" data-senha-master="1" type="password" inputmode="numeric" autocomplete="off" maxlength="6" value="' + esc(valor) + '">' +
      '<button type="button" data-act="senha-master-ver" data-id="' + esc(id) + '" aria-label="Mostrar senha">👁️</button></div>' +
      '<small>PIN de 6 dígitos' + (valor ? ' · na prévia, o PIN de demonstração já vem preenchido: é só clicar no botão abaixo' : '') + '</small>' +
      (erro ? '<div class="erro-geral" role="alert">' + esc(erro) + '</div>' : '') +
      '<button type="button" class="btn azul grande" data-act="' + esc(act) + '">' + esc(botao) + '</button>';
    const bloqueio = '<div class="erro-geral" role="alert">Acesso bloqueado depois de 3 erros. Tente de novo em ' + bloqueadoPor +
      ' minuto(s). A ADM principal foi avisada (simulação).</div>';
    return (
      '<section class="senha-master" aria-label="Senha master"><div class="senha-master-ico" aria-hidden="true">🔐</div><h2>SENHA MASTER</h2>' +
      '<p>' + esc(texto) + '</p>' +
      (bloqueadoPor ? bloqueio : campo) +
      '<p class="senha-master-pe">Tentativas restantes: <b>' + (bloqueadoPor ? 0 : restantes) + '</b> - após 3 erros o acesso fica bloqueado por 15 minutos e a ADM principal é avisada.<br>' +
      'Sem uso por 15 minutos, o módulo pede a senha de novo.</p></section>'
    );
  };
  // Senha errada: o cartão treme.
  UI.senhaMasterTremer = () => {
    const cartao = document.querySelector('.senha-master');
    cartao?.classList.add('treme');
    setTimeout(() => cartao?.classList.remove('treme'), 500);
  };
  LS.acao('senha-master-ver', el => {
    const campo = document.getElementById(el.dataset.id);
    const ver = campo.type === 'password';
    campo.type = ver ? 'text' : 'password';
    el.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha');
    campo.focus();
  });
  document.addEventListener('input', ev => {
    if (ev.target.dataset?.senhaMaster) ev.target.value = LS.dig(ev.target.value).slice(0, 6);
  });

  // ---------- termos dos cadastros: "· VER TERMO" e catálogo no Controle de Termos (16/12/2026) ----------
  // Cada cadastro registra os seus termos (LS.termos.registrar) e monta o aceite com LS.termos.rotulo: o texto fica sem
  // link e o link vai só em "VER TERMO". Os termos registrados entram na fila CHAVE_TERMOS_FILA; o módulo Controle de
  // Termos (app/adm/termos, de outro programador) junta a fila ao abrir e cada termo vira um registro editável lá.
  // Termo editado no Controle de Termos (versão 2 em diante): o VER TERMO mostra o texto editado. Sem edição, abre a
  // janela original do cadastro (com os dados da pessoa preenchidos).
  const CHAVE_TERMOS_DB = 'lovesale_previa_termos_dados_v1';
  const CHAVE_TERMOS_FILA = 'lovesale_termos_entrada_v1';
  const termosRegistrados = new Map();
  const DESTINO_TERMO = {
    advogados: ['Advogado'],
    administradoras: ['Administradora'],
    correspondentes: ['Correspondente'],
    corretores: ['Corretor captador', 'Corretor de venda'],
    fotografos: ['Fotógrafo'],
    investidores: ['Investidor'],
    lideres: ['Líder de vendas'],
    locatarios: ['Locatário'],
    compradores: ['Comprador'],
    escreventes: ['Escrevente'],
    despachantes: ['Despachante']
  };
  const lerJsonTermos = (chave, padrao) => {
    try {
      const valor = JSON.parse(localStorage.getItem(chave));
      return valor ?? padrao;
    } catch (e) {
      return padrao;
    }
  };
  // HTML do texto original → texto simples (um parágrafo por linha), no formato do Controle de Termos.
  const textoSimples = html => {
    const caixa = document.createElement('div');
    caixa.innerHTML = String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|tr|section)>/gi, '\n');
    return caixa.textContent.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  };
  const origemTermo = (modulo, chave) => 'cadastro:' + modulo + ':' + chave;
  // Registro do termo no Controle de Termos (null enquanto o módulo não juntou a fila).
  const termoCatalogado = origem => {
    const banco = lerJsonTermos(CHAVE_TERMOS_DB, null);
    return Object.values(banco?.termos || {}).find(t => t?.origem === origem) || null;
  };
  // Catálogo-base compartilhado (lib/termos-cadastros.js): códigos e textos oficiais dos 8 cadastros.
  const termoBase = origem => (Array.isArray(window.TERMOS_CADASTROS) ? window.TERMOS_CADASTROS : []).find(t => t && t.origem === origem) || null;
  // Registro oficial do termo: o que está no Controle de Termos prevalece; sem banco local, usa o catálogo-base.
  const registroTermo = origem => {
    const salvo = termoCatalogado(origem);
    if (salvo) return salvo;
    const base = termoBase(origem);
    if (!base) return null;
    return {
      cod: base.codigo || '',
      origem: base.origem,
      sintetico: true,
      versoes: [
        {
          versao: 1,
          dados: {
            modulo: base.modulo || 'Cadastros',
            titulo: base.titulo || 'Termo',
            feito_por: base.feito_por || 'Equipe Love Sale',
            destinatarios: Array.isArray(base.destinatarios) ? base.destinatarios : [],
            conteudo: base.conteudo || '',
            protocolo: base.protocolo || ''
          }
        }
      ]
    };
  };
  let catalogoAgendado = false;
  function enviarCatalogo() {
    catalogoAgendado = false;
    const fila = lerJsonTermos(CHAVE_TERMOS_FILA, []);
    const atual = Array.isArray(fila) ? fila : [];
    let mudou = false;
    for (const t of termosRegistrados.values()) {
      const origem = origemTermo(t.modulo, t.chave);
      if (atual.some(x => x?.origem === origem)) continue;
      // Compradores fica fora de lib/modulos.js: o nome sai do código.
      const nomeModulo = LS.modulos?.obter(t.modulo)?.nome || t.modulo.charAt(0).toUpperCase() + t.modulo.slice(1);
      let original = '';
      try {
        original = typeof t.texto === 'function' ? t.texto() : t.texto;
      } catch (e) {
        original = '';
      }
      // Texto ainda indisponível nesta página (ex.: arquivo de termos que só a tela do cadastro carrega): fica para depois.
      const conteudo = textoSimples(original);
      if (!conteudo) continue;
      atual.push({
        origem,
        modulo: 'Cadastros',
        titulo: nomeModulo + ' · ' + t.titulo,
        feito_por: 'Equipe Love Sale',
        destinatarios: DESTINO_TERMO[t.modulo] || ['ADM interna'],
        conteudo
      });
      mudou = true;
    }
    if (!mudou) return;
    try {
      localStorage.setItem(CHAVE_TERMOS_FILA, JSON.stringify(atual));
    } catch (e) {
      /* armazenamento cheio: o catálogo é enviado na próxima abertura */
    }
  }
  // Texto do Controle de Termos em HTML: escapado, **negrito** e uma linha por parágrafo.
  const conteudoTermoHTML = texto =>
    '<div class="termo ls-termo-catalogo">' +
    String(texto || '')
      .split('\n')
      .map(linha => '<p>' + esc(linha).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '</p>')
      .join('') +
    '</div>';
  // Dados da tela aberta, por cadastro (LS.termos.dados): os campos [chave] do termo saem preenchidos no VER TERMO,
  // como no formulário (ex.: [razao_social] e [cnpj] em Administradoras · 17/12/2026). Sem valor, o campo fica como está.
  const provedoresDados = new Map();
  const preencherCampos = (texto, modulo, dados = null) => {
    let valores = {};
    if (dados && typeof dados === 'object') valores = dados;
    else {
      try {
        valores = provedoresDados.get(modulo)?.() || {};
      } catch (e) {
        valores = {};
      }
    }
    return String(texto || '').replace(/\[([A-Za-z0-9_]+)\]/g, (trecho, chave) => {
      const valor = valores[chave];
      return valor != null && String(valor).trim() ? String(valor) : trecho;
    });
  };
  // Cartão padrão dos termos (mesmo visual da prévia do Controle de Termos e da imagem aprovada).
  // Att: Equipe Love Sale fica no corpo, acima da logo; abaixo da logo só entra o protocolo, quando o termo tiver.
  const paragrafosCartaoTermo = texto => {
    const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
    while (linhas.length && !linhas[linhas.length - 1].trim()) linhas.pop();
    return linhas
      .map(linha => {
        const t = linha.trim();
        if (!t) return '<p class="v4-vazio" aria-hidden="true"></p>';
        const formatada = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        const comRotulo = !t.includes('**')
          ? formatada.replace(/^([A-ZÀ-Ú][^.:;\n]{2,36}:)(\s+.+)$/, '<b>$1</b>$2')
          : formatada;
        return '<p>' + comRotulo + '</p>';
      })
      .join('');
  };
  const cartaoTermoHTML = ({ titulo, conteudo, codigo = '', versao = '', protocolo = '', fechar = false }) => {
    const codTxt = codigo ? 'COD ' + esc(codigo) + (versao !== '' && versao != null ? ' · V' + esc(versao) : '') : '';
    const card =
      '<article class="v4-card"' +
      (fechar ? ' role="dialog" aria-modal="true" aria-label="' + esc(titulo || 'Termo') + '"' : ' aria-label="Termo no padrão visual Love Sale"') +
      '>' +
      '<h4 class="v4-tit">' + esc(titulo || 'Termo') + '</h4><span class="v4-sep" aria-hidden="true"></span>' +
      '<div class="v4-corpo">' + paragrafosCartaoTermo(conteudo) + '</div>' +
      '<p class="v4-att">Att: Equipe Love Sale</p>' +
      '<div class="v4-logo"><img src="' + LS.asset('logo-h.png') + '" alt="Love Sale"><span>Rede de negócios imobiliários</span></div>' +
      (protocolo ? '<p class="v4-protocolo">' + esc(protocolo) + '</p>' : '') +
      '<div class="v4-pe"><span>CONTROLE DE TERMOS</span><span>' + codTxt + '</span></div>' +
      (fechar ? LS.botaoFechar({ cls: 'v4-x' }) : '') +
      '</article>';
    return fechar ? card : '<div class="ls-termo-moldura">' + card + '</div>';
  };
  function abrirTermo(modulo, chave) {
    const origem = origemTermo(modulo, chave);
    const registro = registroTermo(origem);
    const reserva = termosRegistrados.get(origem);
    const dados = registro?.versoes?.[registro.versoes.length - 1]?.dados;
    let titulo = dados?.titulo || reserva?.titulo || 'Termo';
    let conteudo = dados?.conteudo;
    if (conteudo == null || !String(conteudo).trim()) {
      const original = typeof reserva?.texto === 'function' ? reserva.texto() : reserva?.texto;
      conteudo = textoSimples(original);
      if (!String(conteudo).trim()) return false;
    }
    titulo = preencherCampos(titulo, modulo);
    const protocolo = dados?.protocolo || registro?.protocolo || '';
    const versao = registro?.versoes?.length ? registro.versoes[registro.versoes.length - 1].versao : '';
    const m = document.getElementById('modal');
    if (!m) return false;
    const topo = document.querySelector('.topo-fixo, .topo');
    const limiteTopo = topo?.getBoundingClientRect().bottom;
    const cartao = LS.modal({
      classe: 'ls-termo-modal',
      semMoldura: true,
      corpo: cartaoTermoHTML({
        titulo,
        conteudo: preencherCampos(conteudo, modulo),
        codigo: registro?.cod || '',
        versao,
        protocolo: preencherCampos(protocolo, modulo),
        fechar: true
      })
    });
    if (limiteTopo > 0) cartao.style.setProperty('--ls-termo-topo', limiteTopo + 'px');
    cartao.addEventListener('keydown', ev => {
      if (ev.key === 'Tab') ev.preventDefault();
    });
    return true;
  }
  // Mantém a chamada antiga (registro do Controle de Termos + reserva do cadastro) usando o cartão padrão.
  function abrirTermoCatalogo(registro, reserva) {
    const origem = registro?.origem || (reserva ? origemTermo(reserva.modulo, reserva.chave) : '');
    const partes = origem.split(':');
    const modulo = partes[1] || reserva?.modulo;
    const chave = partes[2] || reserva?.chave;
    if (modulo && chave) return abrirTermo(modulo, chave);
    return false;
  }
  LS.termos = Object.freeze({
    // modulo: código do cadastro (lib/modulos.js) · chave: nome curto do termo · texto: HTML ou texto, ou função que o devolve.
    registrar(modulo, chave, { titulo, texto }) {
      termosRegistrados.set(origemTermo(modulo, chave), { modulo, chave, titulo, texto });
      if (catalogoAgendado) return;
      catalogoAgendado = true;
      setTimeout(enviarCatalogo, 0);
    },
    // Aceite sem link no texto: "Li e aceito o Termo X · VER TERMO". act/v: ação original do cadastro, quando houver.
    rotulo(texto, modulo, chave, { act = 'ls-ver-termo', v = '' } = {}) {
      return (
        esc(texto) +
        ' · <button type="button" class="link ls-ver-termo" data-act="' +
        esc(act) +
        '"' +
        (v ? ' data-v="' + esc(v) + '"' : '') +
        ' data-termo="' +
        esc(modulo + ':' + chave) +
        '">VER TERMO</button>'
      );
    },
    // fn() devolve os dados da tela aberta do cadastro (ex.: { razao_social, cnpj }).
    dados(modulo, fn) {
      provedoresDados.set(modulo, fn);
    },
    abrir: (modulo, chave) => abrirTermo(modulo, chave),
    cartao: cartaoTermoHTML,
    // Texto oficial do termo (Controle de Termos ou catálogo-base) com os campos [chave] preenchidos.
    conteudo(modulo, chave, dados = null) {
      const origem = origemTermo(modulo, chave);
      const registro = registroTermo(origem);
      const reserva = termosRegistrados.get(origem);
      const dadosRegistro = registro?.versoes?.[registro.versoes.length - 1]?.dados;
      let texto = dadosRegistro?.conteudo;
      if (texto == null || !String(texto).trim()) {
        const original = typeof reserva?.texto === 'function' ? reserva.texto() : reserva?.texto;
        texto = textoSimples(original);
      }
      return preencherCampos(texto, modulo, dados);
    },
    editado: (modulo, chave) => (registroTermo(origemTermo(modulo, chave))?.versoes?.length || 0) > 1,
    catalogado: (modulo, chave) => registroTermo(origemTermo(modulo, chave)),
    // Código e versão oficiais do termo no catálogo (ex.: { codigo: '0013', versao: 2, rotulo: 'COD 0013 · V2' }).
    referencia(modulo, chave) {
      const registro = registroTermo(origemTermo(modulo, chave));
      if (!registro) return { codigo: '', versao: '', rotulo: '' };
      const codigo = String(registro.cod || '').trim();
      const versoes = Array.isArray(registro.versoes) ? registro.versoes : [];
      const versao = versoes.length ? versoes[versoes.length - 1].versao : '';
      const rotulo = codigo && versao !== '' && versao != null
        ? 'COD ' + codigo + ' · V' + versao
        : codigo ? 'COD ' + codigo : versao !== '' && versao != null ? 'V' + versao : '';
      return { codigo, versao, rotulo };
    },
    enviarCatalogo
  });

  // ---------- Cadastro básico unificado (18/12/2026) ----------
  // A primeira etapa é igual em todas as roles de cadastro de pessoas: nome, CPF, WhatsApp, e-mail travado,
  // como conheceu (com lista suspensa dos corretores ATIVOS), observações em 2 linhas, aceite LGPD e aceite de WhatsApp.
  // ids: troca o id de um campo para manter os dados antigos do módulo (ex.: { whatsapp: 'celular' } em Advogados).
  const INDICADO_CORRETOR = 'Indicado pelo corretor';
  const ORIGENS_BASICO = ['Instagram', 'Facebook', 'Google', INDICADO_CORRETOR, 'Outro'];
  // Amostra fictícia usada só quando a base de Corretores ainda não foi aberta neste navegador.
  const CORRETORES_AMOSTRA = [
    'Mariana Lopes · Santos',
    'Carlos Henrique Dias · São Vicente',
    'Patrícia Moura · Guarujá',
    'Rafael Nunes · Praia Grande',
    'Juliana Freitas · Santos',
    'Eduardo Ramos · Cubatão'
  ];
  const IDS_BASICO = {
    nome: 'nome_completo',
    cpf: 'cpf',
    whatsapp: 'whatsapp',
    email: 'email',
    origem: 'origem',
    corretor: 'corretor_indicacao',
    observacoes: 'observacoes_basico',
    lgpd: 'aceite_lgpd',
    aceiteWhatsapp: 'aceite_whatsapp'
  };
  const TEXTO_LGPD_BASICO = [
    'POLÍTICA DE PRIVACIDADE (LGPD) · REDE LOVE SALE',
    'A Rede Love Sale trata os dados informados neste cadastro somente para analisar, aprovar e manter a sua participação na rede.',
    'Os dados não são vendidos nem repassados a terceiros fora da rede. O acesso fica restrito às pessoas que cuidam do seu cadastro.',
    'Você pode pedir a correção ou a exclusão dos seus dados a qualquer momento pelo suporte da Rede Love Sale.'
  ].join('\n\n');
  const nomeCorretor = r => {
    const nome = String(r?.d?.nome_completo || r?.d?.nome || '').trim();
    const cidade = String(r?.d?.cidade || '').trim();
    return nome ? nome + (cidade ? ' · ' + cidade : '') : '';
  };
  const corretoresAtivos = () => {
    let lista = null,
      semBase = false;
    try {
      lista = window.ApiCorretores?.ativos?.() || null;
    } catch (e) {
      lista = null;
    }
    if (!lista) {
      const salvos = LS.store('ls-corretores-v1').ler('cadastros', null);
      semBase = !Array.isArray(salvos);
      lista = semBase ? [] : salvos.filter(r => r.status === 'ativo');
    }
    const nomes = [...new Set(lista.map(nomeCorretor).filter(Boolean))];
    // A amostra só entra quando a base de Corretores ainda não existe neste navegador. Base sem ATIVOS: lista vazia.
    return (semBase ? CORRETORES_AMOSTRA.slice() : nomes).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  };
  const secoesBasico = ({ modulo, ids = {}, lgpd = 'lgpd', act = 'ls-ver-termo' } = {}) => {
    const id = { ...IDS_BASICO, ...ids };
    if (!termosRegistrados.has(origemTermo(modulo, lgpd)))
      LS.termos.registrar(modulo, lgpd, { titulo: 'Política de Privacidade (LGPD)', texto: TEXTO_LGPD_BASICO });
    // Cadastros antigos guardam outra resposta (ex.: "Redes sociais"): ela continua como opção para não invalidar o registro.
    const comoConheceu = LS.convite.campos({ id: id.origem, opcoes: ORIGENS_BASICO, req: true, modulo, semOpcaoConvite: true }).map(campo =>
      campo.tipo === 'chips' && campo.id === id.origem
        ? { ...campo, opcoesDe: d => (d[id.origem] && !campo.opcoes.includes(d[id.origem]) ? [...campo.opcoes, d[id.origem]] : campo.opcoes) }
        : campo
    );
    const rotuloLgpd = 'Li e aceito a Política de Privacidade (LGPD)';
    return [
      {
        titulo: 'PARTE 1 · SEUS DADOS',
        campos: [
          { id: id.nome, l: 'Nome completo', tipo: 'texto', span: 2 },
          { id: id.cpf, l: 'CPF', tipo: 'texto', mask: 'cpf' },
          { id: id.whatsapp, l: 'WhatsApp com DDD', tipo: 'texto', mask: 'tel' },
          { id: id.email, l: 'E-mail', tipo: 'email', travado: true, semQuebra: true, span: 2 }
        ]
      },
      {
        titulo: 'PARTE 2 · COMO CONHECEU A REDE LOVE SALE',
        campos: [
          ...comoConheceu,
          {
            id: id.corretor,
            l: 'Corretor que indicou',
            tipo: 'select',
            busca: 'Digite o nome ou a cidade do corretor',
            span: 2,
            largura: '70%',
            opcoesDe: d => [...new Set([...corretoresAtivos(), ...(d[id.corretor] ? [d[id.corretor]] : [])])],
            se: d => !d.origem_ref && d[id.origem] === INDICADO_CORRETOR
          },
          { id: id.observacoes, l: 'Observações', tipo: 'area', linhas: 2, req: false, span: 3, ph: 'Opcional' }
        ]
      },
      {
        titulo: 'PARTE 3 · TERMOS',
        campos: [
          { id: id.lgpd, l: rotuloLgpd, tipo: 'aceite', span: 3, html: LS.termos.rotulo(rotuloLgpd, modulo, lgpd, { act }) },
          { id: id.aceiteWhatsapp, l: 'Aceito receber no meu WhatsApp os avisos e as atualizações da Rede Love Sale.', tipo: 'aceite', span: 3 }
        ]
      }
    ];
  };
  // ---------- dados bancários padrão (modelo de Corretores · todas as roles, 18/12/2026) ----------
  // ids: nomes dos campos no módulo (ex.: { conta: 'numero_conta' }). req: false deixa a etapa opcional (o Pix já é opcional).
  // cpf: campo do cadastro que preenche o documento do titular. O favorecido abre vazio (22/12/2026) e a pessoa escreve o nome;
  // só com travarFavorecido ele vem do cadastro (campo `nome`).
  // travarDocumento: conta só no CPF/CNPJ do cadastro (regra do módulo). travarFavorecido: nome do favorecido fixo também.
  // documentoLivre: o documento abre vazio (não copia o CPF do cadastro) e o campo vira CPF ou CNPJ conforme a escolha.
  const BANCOS_COMPE = Object.freeze([
    '001 · Banco do Brasil',
    '104 · Caixa Econômica Federal',
    '341 · Itaú Unibanco',
    '237 · Bradesco',
    '033 · Santander',
    '260 · Nubank',
    '077 · Banco Inter',
    '336 · C6 Bank',
    '756 · Sicoob',
    '748 · Sicredi'
  ]);
  const IDS_BANCARIOS = Object.freeze({
    banco: 'banco',
    agencia: 'agencia',
    conta: 'conta',
    tipoConta: 'tipo_conta',
    favorecido: 'favorecido',
    titularTipo: 'titular_tipo',
    documento: 'cpf_cnpj_titular',
    pix: 'pix'
  });
  LS.bancarios = Object.freeze({
    BANCOS: BANCOS_COMPE,
    IDS: IDS_BANCARIOS,
    campos: ({ ids = {}, req = true, nome = 'nome_completo', cpf = 'cpf', travarDocumento = false, travarFavorecido = false, documentoLivre = false } = {}) => {
      const id = { ...IDS_BANCARIOS, ...ids };
      const opcional = req ? {} : { req: false };
      const fixo = travarDocumento ? { travado: true } : {};
      const fixoNome = travarFavorecido ? { travado: true } : {};
      return [
        {
          id: id.banco,
          l: 'Banco (código COMPE)',
          tipo: 'select',
          span: 2,
          opcoes: BANCOS_COMPE.slice(),
          opcoesDe: d => (d[id.banco] && !BANCOS_COMPE.includes(d[id.banco]) ? [...BANCOS_COMPE, d[id.banco]] : BANCOS_COMPE.slice()),
          ...opcional
        },
        { id: id.agencia, l: 'Agência', tipo: 'texto', mask: 'num', ph: '0000', ...opcional },
        { id: id.conta, l: 'Conta com dígito', tipo: 'texto', ph: '00000000-0', ...opcional },
        { id: id.tipoConta, l: 'Tipo de conta', tipo: 'chips', opcoes: ['Poupança', 'Corrente'], ...opcional },
        { id: id.favorecido, l: 'Nome do favorecido', tipo: 'texto', span: 2, ...opcional, ...fixoNome, ...(travarFavorecido ? { valorPadrao: d => d[nome] } : {}) },
        { id: id.titularTipo, l: 'Documento do titular', tipo: 'chips', opcoes: ['CPF', 'CNPJ'], valorPadrao: d => (!documentoLivre && LS.dig(d[cpf]).length > 11 ? 'CNPJ' : 'CPF'), ...opcional, ...fixo },
        {
          id: id.documento,
          l: 'CPF ou CNPJ do titular',
          tipo: 'texto',
          mask: d => (d[id.titularTipo] === 'CNPJ' ? 'cnpj' : 'cpf'),
          ...(documentoLivre ? { lDe: d => (d[id.titularTipo] === 'CNPJ' ? 'CNPJ' : 'CPF') + ' do titular' } : { valorPadrao: d => d[cpf] }),
          ...opcional,
          ...fixo
        },
        { id: id.pix, l: 'Chave Pix', tipo: 'texto', req: false, span: 2, ph: 'CPF, e-mail, celular ou chave aleatória' }
      ];
    },
    // Conta opcional no cadastro (28/12/2026): quem envia sem ela cadastra depois, uma vez. Tela e aviso: UI.contaDepois.
    // secoes: as da etapa bancária. ids: os mesmos de campos(). exigir: false aceita salvar uma parte e completar depois.
    depoisDoEnvio: (secoes, ids = {}, { exigir = true } = {}) => {
      const id = { ...IDS_BANCARIOS, ...ids };
      const obrigatorio = campo => (exigir && campo.tipo !== 'info' && campo.id !== id.pix ? { ...campo, req: true } : campo);
      const prontas = secoes.map(s => ({ ...s, campos: s.campos.map(obrigatorio) }));
      const campos = prontas.flatMap(s => s.campos);
      const completa = d => ['banco', 'agencia', 'conta', 'tipoConta', 'favorecido', 'documento'].every(k => !LS.vazio(d[id[k]]));
      return Object.freeze({
        ids: id,
        secoes: prontas,
        campos,
        completa,
        // Motivo para não cadastrar agora; vazio libera. aberto: o status do cadastro permite.
        bloqueio: (d, aberto) => {
          if (completa(d)) return 'A conta já está cadastrada. Para mudar, fale com o suporte.';
          return aberto ? '' : 'A conta não pode ser cadastrada agora.';
        },
        // Só os campos da conta entram no cadastro enviado.
        copiar: (de, para) => {
          for (const campo of campos) if (campo.tipo !== 'info') para[campo.id] = de[campo.id] ?? '';
        }
      });
    }
  });
  LS.cadastroBasico = Object.freeze({
    INDICADO_CORRETOR,
    ORIGENS: ORIGENS_BASICO,
    IDS: Object.freeze({ ...IDS_BASICO }),
    corretoresAtivos,
    secoes: secoesBasico,
    // Etapa pronta: { slug: 'basico', nome: 'Básico', titulo, sub, secoes }. extra: codigo, aviso… do módulo.
    etapa: (opcoes = {}, extra = {}) => ({
      slug: 'basico',
      nome: 'Básico',
      titulo: 'Cadastro básico Love Sale',
      sub: 'Preencha seus dados para cadastrar-se na rede.',
      ...extra,
      secoes: secoesBasico(opcoes)
    }),
    // ids dos campos do básico no módulo (para tirar repetições das outras etapas e montar a ficha).
    ids: (ids = {}) => Object.values({ ...IDS_BASICO, ...ids }).concat('origem_outro', 'indicador_codigo'),
    // Fim do Cadastro Básico (todas as roles · 18/12/2026): mensagem padrão › coração do fundador › depois().
    // Aparece uma vez por rascunho (R.boasVindasBasico). coracao: { titulo, texto, codigo } próprio do módulo (opcional).
    boasVindas: ({ R, salvar = () => {}, papel = '', coracao, depois }) => {
      if (R.boasVindasBasico) return depois();
      R.boasVindasBasico = true;
      salvar();
      const primeiro = String(R.d?.[IDS_BASICO.nome] || R.d?.nome || '').trim().split(/\s+/)[0];
      const m = LS.mensagensPadrao.usar('basico-recebido', { saudacao: primeiro ? 'Olá, ' + primeiro + '! ' : '', de_quem: papel ? ' de ' + papel : '' });
      UI.mensagemCadastro({ ...m, depois: () => UI.coracao({ ...LS.mensagensPadrao.usar('coracao'), ...(coracao || {}), depois }) });
    },
    // Registro enviado antes do básico unificado: tira os aceites que a pessoa nunca viu (sem aceite retroativo).
    semAceiteRetroativo: (campos, d = {}) =>
      campos.filter(f => !['aceite_lgpd', 'aceite_whatsapp'].includes(f.id) || Object.hasOwn(d, f.id))
  });
  // VER TERMO: todo termo abre no cartão padrão com o texto oficial do Controle de Termos (ou do catálogo-base).
  document.addEventListener(
    'click',
    ev => {
      const botao = ev.target.closest?.('[data-termo]');
      if (!botao) return;
      const [modulo, chave] = botao.dataset.termo.split(':');
      if (!abrirTermo(modulo, chave)) return;
      ev.preventDefault();
      ev.stopPropagation();
    },
    true
  );

  // ---------- termos do resumo (22/12/2026, todos os cadastros) ----------
  // Ficam no fim do resumo, logo acima de ENVIAR CADASTRO: LGPD e consulta SPC/Serasa (obrigatórios) e oportunidades (opcional).
  // O que a pessoa já aceitou em outra etapa vem só pré-marcado: ela pode desmarcar (22/12/2026). Obrigatório desmarcado não envia.
  // O que ela nunca viu abre desmarcado.
  // campos({ modulo, spc: { id, marcado, chave, l }, lgpd, extras }) → lista de campos `aceite` (o módulo valida com LS.campos.validar).
  //   lgpd: { id, chave } · marcado: d => bool, quando a autorização está dentro de outro campo de uma etapa anterior
  //   daEtapa: true quando o campo do SPC é de uma etapa anterior · extras: aceites próprios do módulo.
  const TEXTO_SPC = [
    'AUTORIZAÇÃO DE CONSULTA AO SPC E À SERASA',
    'Autorizo a Rede Love Sale a consultar o meu nome e o meu CPF nos órgãos de proteção ao crédito (SPC e Serasa) para verificar se existem restrições bancárias.',
    'A consulta é usada somente para analisar este cadastro e os negócios que eu fizer na rede. O resultado fica restrito às pessoas que cuidam da análise.',
    'Posso retirar esta autorização a qualquer momento pelo suporte da Rede Love Sale.',
    'Texto a confirmar pelo jurídico da rede.'
  ].join('\n\n');
  const TEXTO_OPORTUNIDADES = [
    'AUTORIZAÇÃO PARA RECEBER OPORTUNIDADES DE IMÓVEIS',
    'Autorizo a Rede Love Sale a enviar oportunidades de imóveis para o meu WhatsApp e o meu e-mail.',
    'Esta autorização é opcional, não muda a análise do cadastro e pode ser cancelada a qualquer momento pelo suporte da Rede Love Sale.',
    'Texto a confirmar pelo jurídico da rede.'
  ].join('\n\n');
  LS.aceitesResumo = Object.freeze({
    campos: ({ modulo, lgpd = {}, spc = {}, oportunidades = {}, extras = [], act = 'ls-ver-termo' }) => {
      const termo = (chave, titulo, texto) => {
        if (!termosRegistrados.has(origemTermo(modulo, chave))) LS.termos.registrar(modulo, chave, { titulo, texto });
        return l => LS.termos.rotulo(l, modulo, chave, { act });
      };
      const idLgpd = lgpd.id || IDS_BASICO.lgpd;
      const lLgpd = 'Li e aceito a Política de Privacidade (LGPD)';
      const lSpc = spc.l || 'Autorizo a consulta do meu CPF no SPC e na Serasa para verificar restrições bancárias';
      const lOport = 'Autorizo o envio de oportunidades de imóveis pelo WhatsApp e pelo e-mail (opcional)';
      const idSpc = spc.id || 'autoriza_consulta_spc';
      const jaDado = spc.marcado || (spc.daEtapa ? d => !!d[idSpc] : null);
      const lista = [
        { id: idLgpd, l: lLgpd, tipo: 'aceite', span: 3,
          html: termo(lgpd.chave || 'lgpd', 'Política de Privacidade (LGPD)', TEXTO_LGPD_BASICO)(lLgpd) },
        { id: idSpc, l: lSpc, tipo: 'aceite', span: 3, ...(jaDado ? { preMarcado: jaDado } : {}),
          html: termo(spc.chave || 'spc', 'Autorização de consulta ao SPC e à Serasa', TEXTO_SPC)(lSpc) },
        ...extras,
        { id: oportunidades.id || 'autoriza_oportunidades', l: lOport, tipo: 'aceite', span: 3, req: false,
          html: termo(oportunidades.chave || 'oportunidades', 'Autorização para receber oportunidades de imóveis', TEXTO_OPORTUNIDADES)(lOport) }
      ];
      // noResumo: desmarcar aqui não invalida a etapa em que o termo foi aceito (a pessoa continua no resumo).
      return lista.map(f => ({ ...f, noResumo: true }));
    },
    // Na hora do envio: vale o que está na tela. O termo pré-marcado e não mexido entra como aceito; o opcional fica Sim ou Não.
    gravar: (lista, { desmarcados_resumo, ...d } = {}) => ({
      ...d,
      ...Object.fromEntries(lista.filter(f => LS.campos.visivel(f, d)).map(f => [f.id, LS.campos.aceito(f, d)]))
    })
  });

  // ---------- cabeçalho do usuário ----------
  // O link "← Voltar" fica em uma linha própria abaixo do cabeçalho, alinhado à logo.
  // O conjunto (cabeçalho + Voltar) é fixo no topo da janela para o Voltar não sumir ao rolar.
  // `voltar`: endereço do link (padrão: Home). Use '' para esconder a linha.
  // `tutorial`: false esconde o coração do Tutorial do módulo nas telas públicas (Login, Sobre Nós etc.).
  UI.topo = ({ titulo, trilha = '', conta = '', nav = '', voltar, rotuloVoltar, tutorial = true, atras = false }) => {
    // Sem `voltar`, o link é o Voltar do portal: uma tela por vez, até a Home (LS.voltar).
    // `atras`: o módulo trata o clique com history.back() (volta à tela de origem).
    const automatico = voltar === undefined;
    if (automatico) voltar = LS.raiz + 'index.html';
    const linhaVoltar = voltar
      ? '<div class="topo-voltar-linha"><a class="topo-voltar"' + (automatico ? ' data-voltar-auto' : '') + (atras ? ' data-voltar-atras' : '') + ' href="' +
        esc(voltar) +
        '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14"/></svg>' +
        esc(rotuloVoltar || (!automatico && new URL(voltar, location.href).href === LS.raiz + 'index.html' ? 'Voltar para home' : 'Voltar')) + '</a></div>'
      : '';
    return (
      '<div class="topo-fixo">' +
      '<header class="topo"><div class="faixa"></div><div class="topo-in"><a class="topo-marca" href="' +
      esc(LS.raiz + 'index.html') +
      '"><img src="' +
      LS.asset('logo-h.png') +
      '" alt="Love Sale – Rede de Negócios Imobiliários · ir para a Home" class="logo"></a><div class="sep"></div>' +
      '<div class="tit"><h1>' +
      esc(titulo) +
      '</h1><div class="trilha">' +
      esc(trilha) +
      '</div></div>' +
      nav +
      conta +
      (tutorial
        ? '<div class="sobre"><button class="heart" data-act="tutorial" aria-label="Tutorial do módulo">' +
          I.coracao +
          '</button><small>Tutorial do módulo</small></div>'
        : '') +
      '</div></header>' +
      linhaVoltar +
      '</div>'
    );
  };
  // Com `voltar`, o topo usa o destino do link, com o rótulo Voltar ou com o rótulo do módulo.

  // ---------- botão Voltar do topo (26/12/2026): tela anterior, uma por vez, até a Home ----------
  // Ex.: Home → Área de trabalho → Minhas Mensagens → uma conversa. Cada clique desfaz um passo.
  // O caminho fica em sessionStorage (vale para a aba). Repetir uma tela corta o caminho nela; a Área de trabalho recomeça o
  // caminho, então dela o Voltar sempre leva à Home.
  // LS.voltarDentro: a tela que abre algo sem mudar de endereço (ex.: conversa) acrescenta uma função; true = já voltou um passo.
  const HOME = LS.raiz + 'index.html';
  const CHAVE_CAMINHO = 'ls-voltar-v1';
  const ENTRADA = /^(inicio|convite|convidado|criar-conta|entrar|login)$/;
  // Telas que, abertas direto, voltam para a Home e não para a Área de trabalho.
  const SEM_AREA = /^(|cadastro.*|perfil.*|resumo.*|correcao|corrigir|encerrado|recusado|bloqueado|area|nao-encontrado)$/;
  // LS.telasDePassagem: funções rota => true para tela que é só uma mensagem com botão de seguir; o Voltar nunca para nela.
  // LS.concluirTelas(rota => true): chame ao salvar ou enviar, antes do LS.ir; o Voltar não abre de novo o formulário concluído.
  LS.voltarDentro = [];
  LS.telasDePassagem = [];
  let saiuDe = null;
  const lerCaminho = () => {
    try {
      return JSON.parse(sessionStorage.getItem(CHAVE_CAMINHO)) || [];
    } catch (e) {
      return [];
    }
  };
  const gravarCaminho = caminho => {
    try {
      sessionStorage.setItem(CHAVE_CAMINHO, JSON.stringify(caminho.slice(-30)));
    } catch (e) {
      // Sem sessionStorage, o Voltar leva à Área de trabalho ou à Home.
    }
  };
  const telaAtual = () => ({
    url: location.href,
    pagina: location.pathname + (LS.app ? '' : location.search),
    rota: LS.rota(),
    tela: LS.app?.tela?.()?.id || '',
    passagem: LS.telasDePassagem.some(fn => fn(LS.rota()))
  });
  LS.concluirTelas = concluida => gravarCaminho(lerCaminho().filter(t => t.pagina !== telaAtual().pagina || !concluida(t.rota)));
  const naHome = () => location.pathname.replace(/index\.html$/, '') === new URL(LS.raiz, location.href).pathname;
  // Tela aberta direto (link, menu da Home): quem está logado passa pela Área de trabalho antes da Home.
  function areaDaConta() {
    const { rota, tela } = telaAtual();
    const ns = LS.app?.modulo?.ns;
    const sessao = ns ? LS.store(ns).ler('sessao', {}) || {} : {};
    if (!(sessao.email || sessao.id) || SEM_AREA.test(tela) || ENTRADA.test(tela)) return '';
    const base = location.href.split('#')[0];
    if (LS.app.modulo.codigo !== 'compradores') return base + '#/area';
    return rota.startsWith('c/' + sessao.id + '/') ? base + '#/c/' + sessao.id + '/area' : '';
  }
  const destinoVoltar = () => lerCaminho().at(-2)?.url || areaDaConta() || HOME;
  function registrarTela() {
    if (naHome()) return gravarCaminho([]);
    if (document.querySelector('#app .mensagem-cadastro')) return;
    const aqui = telaAtual();
    const antes = lerCaminho();
    // A tela anterior não existe mais e abriu esta de novo (ex.: correção já enviada): volta mais um passo.
    const parado = saiuDe && saiuDe.tela && saiuDe.pagina === aqui.pagina && saiuDe.tela === aqui.tela;
    saiuDe = null;
    let caminho = antes.filter(t => !t.passagem).filter(t => t.pagina !== aqui.pagina || ENTRADA.test(aqui.tela) || !ENTRADA.test(t.tela));
    const repetida = caminho.findIndex(t => t.pagina === aqui.pagina && t.rota === aqui.rota);
    const ultima = caminho.at(-1);
    if (document.querySelector('#app .area-trabalho-pessoal')) caminho = [];
    else if (repetida >= 0) caminho = caminho.slice(0, repetida);
    else if (ultima?.pagina === aqui.pagina && aqui.tela && ultima.tela === aqui.tela) caminho.pop();
    gravarCaminho([...caminho, aqui]);
    document.querySelectorAll('.topo-voltar[data-voltar-auto]').forEach(a => {
      a.href = destinoVoltar();
    });
    if (parado) setTimeout(LS.voltar, 0);
  }
  LS.voltar = () => {
    if (LS.voltarDentro.some(fn => fn())) return;
    const destino = destinoVoltar();
    saiuDe = telaAtual();
    gravarCaminho(lerCaminho().slice(0, -1));
    const [pagina, rota] = destino.split('#');
    if (LS.app && pagina === location.href.split('#')[0]) LS.ir(rota || '');
    else location.href = destino;
  };
  window.addEventListener('ls:render', registrarTela);
  document.addEventListener('DOMContentLoaded', () => {
    if (!LS.app) registrarTela();
  });
  document.addEventListener('click', ev => {
    const link = ev.target.closest?.('.topo-voltar[data-voltar-auto], .topo-voltar[data-voltar-atras]');
    if (!link || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    ev.preventDefault();
    if (link.hasAttribute('data-voltar-atras')) {
      document.querySelector('main [data-act="lj-voltar-final"]')?.click();
      return;
    }
    LS.voltar();
  });
  UI.navUsuario = itens =>
    itens.length
      ? '<nav class="unav">' +
        itens.map(i => '<button data-act="' + i.act + '"' + (i.extra || '') + ' class="' + (i.on ? 'on' : '') + '">' + esc(i.txt) + '</button>').join('') +
        '</nav>'
      : '';

  // ---------- menu da conta (avatar, nome, sino, Meu cadastro, Mensagens, Sair) ----------
  UI.menuConta = ({ nome, papel, avisos = 0, itens = [] }) => {
    const ini = esc(LS.iniciais(nome));
    const item = ({ act, extra = '', icone = 'pessoa', rotulo, aviso = '', num = 0, on = false, sair = false }) =>
      '<button type="button" class="um-item' +
      (sair ? ' um-sair' : '') +
      (aviso ? ' tem' : '') +
      (on ? ' on' : '') +
      '" data-act="' +
      act +
      '" ' +
      extra +
      ' role="menuitem">' +
      (I[icone] || I.pessoa) +
      '<span class="um-rot">' +
      esc(rotulo) +
      '</span>' +
      (num ? '<span class="um-num">' + num + '</span>' : aviso ? '<span class="um-ponto"></span>' : '') +
      (aviso ? '<span class="um-dica" role="tooltip">' + esc(aviso) + '</span>' : '') +
      '</button>';
    return (
      '<div class="usu um"><button type="button" class="um-btn" data-act="um-abrir" aria-haspopup="true" aria-expanded="false" title="' +
      (avisos ? 'Você tem ' + avisos + (avisos === 1 ? ' aviso' : ' avisos') : 'Menu da conta') +
      '"><span class="av um-av">' +
      ini +
      (avisos ? '<span class="um-sino" aria-label="Novos avisos">' + I.sino + '</span>' : '') +
      '</span><span class="um-nome"><b>' +
      esc(nome) +
      '</b><small>' +
      esc(papel) +
      '</small></span><span class="um-seta">' +
      I.seta +
      '</span></button>' +
      '<div class="um-menu" role="menu"><div class="um-topo"><span class="av">' +
      ini +
      '</span><div><b>' +
      esc(nome) +
      '</b><small>' +
      esc(papel) +
      '</small></div></div>' +
      itens.map(item).join('') +
      '<div class="um-div"></div>' +
      item({ act: 'sair', icone: 'sair', rotulo: 'Sair da conta', sair: true }) +
      '</div></div>'
    );
  };
  // destino: rota da tela de mensagens da role. Com Minhas Mensagens liberada, passe 'todas-mensagens'
  // (21/12/2026: o item leva para #/todas-mensagens, não para o endereço antigo #/mensagens).
  UI.itemNotificacoes = (num, rota, destino = 'mensagens') => ({
    act: 'ir',
    extra: 'data-v="' + destino + '"',
    icone: 'balao',
    rotulo: 'Mensagens / Notificações',
    num,
    on: rota === destino
  });
  UI.menuAcompanhamento = ({ nome, papel, naoLidas, rota, acompanhamento = 'acompanhar', area = false, mensagens = 'mensagens' }) =>
    UI.menuConta({
      nome,
      papel,
      avisos: naoLidas,
      itens: [
        ...(area ? [{ act: 'ir', extra: 'data-v="area"', icone: 'pessoa', rotulo: 'Área de trabalho', on: rota === 'area' }] : []),
        { act: 'ir', extra: 'data-v="' + acompanhamento + '"', icone: 'ficha', rotulo: 'Acompanhar cadastro', on: rota === acompanhamento },
        UI.itemNotificacoes(naoLidas, rota, mensagens)
      ]
    });
  const fecharMenus = () =>
    document.querySelectorAll('.um.aberto').forEach(m => {
      m.classList.remove('aberto');
      m.querySelector('.um-btn')?.setAttribute('aria-expanded', 'false');
    });
  LS.acao('um-abrir', el => {
    const m = el.closest('.um');
    const abrir = !m.classList.contains('aberto');
    fecharMenus();
    if (abrir) {
      m.classList.add('aberto');
      el.setAttribute('aria-expanded', 'true');
    }
  });
  document.addEventListener('click', ev => {
    if (!ev.target.closest('.um')) fecharMenus();
  });

  // ---------- convite (boas-vindas) ----------
  UI.boasVindas = ({ tag, titulo = 'Obrigado por aceitar o convite!', texto, botao = 'CRIAR CONTA', act = 'bv-criar', entrar = '' }) =>
    '<main class="bv"><section class="bv-card"><div class="bv-coracao">' +
    I.coracao +
    '</div><div class="conv-tag">' +
    esc(tag) +
    '</div><h1>' +
    esc(titulo) +
    '</h1><p class="bv-txt">' +
    texto +
    '</p>' +
    '<button class="btn verm bv-criar" data-act="' +
    act +
    '">' +
    esc(botao) +
    '</button>' +
    (entrar ? '<p class="bv-entrar">' + entrar + ' <button class="link" data-act="entrar">entrar</button>.</p>' : '') +
    '</section></main>';

  // ---------- criar conta (e-mail, senha, repetir senha) ----------
  // O botão lateral "Preencher essa parte" é o único atalho de preenchimento (regra de 04/12/2026).
  UI.criarConta = ({
    tag = 'CONVITE DA EQUIPE LOVE SALE',
    titulo = 'Crie sua conta na Rede Love Sale',
    texto,
    aviso = ['Cadastro somente por convite', 'Este link é pessoal e vale uma única vez.'],
    erros = {},
    email = ''
  }) => {
    const campo = (id, rotulo, tipo, auto, ph = '', v = '') =>
      '<label class="campo' +
      (erros[id] ? ' tem-erro' : '') +
      '"><div class="rot">' +
      rotulo +
      ' <span class="ast">*</span></div><input id="' +
      id +
      '" class="inp ' +
      (v ? 'ok' : 'vazio') +
      '" type="' +
      tipo +
      '" autocomplete="' +
      auto +
      '" placeholder="' +
      esc(ph) +
      '" value="' +
      esc(v) +
      '">' +
      (erros[id] ? '<div class="erro">' + esc(erros[id]) + '</div>' : '') +
      '</label>';
    return (
      '<main class="site estreito"><div class="card auth"><div class="conv-tag">' +
      esc(tag) +
      '</div><h1>' +
      esc(titulo) +
      '</h1><p class="mp">' +
      texto +
      '</p>' +
      campo('c_email', 'E-mail', 'email', 'username', LS.exemplos.email, email) +
      campo('c_senha', 'Crie sua senha', 'password', 'new-password', 'mínimo 8 caracteres') +
      campo('c_senha2', 'Repita a senha', 'password', 'new-password') +
      '<button class="btn verm grande w100" data-act="aceitar-convite">Criar meu login</button><p class="mp centro">Já tem login? <button class="link" data-act="entrar">Entrar</button></p></div></main>'
    );
  };
  UI.entrar = ({ texto = 'Entre com o e-mail e a senha que você criou.', erro = '', voltar = '' }) => {
    const tag = voltar ? 'form' : 'div';
    const obrigatorio = voltar ? ' required' : '';
    const botao = voltar ? 'type="submit"' : 'type="button" data-act="login"';
    const rodape = voltar
      ? '<a class="link" href="' + esc(voltar) + '">Voltar para a Home</a>'
      : 'Ainda não tem conta? <button type="button" class="link" data-act="bv-criar">Criar conta</button>';
    const esqueci = voltar ? '' : '<p class="mp centro"><button type="button" class="link" data-act="esqueci-senha">Esqueci minha senha</button></p>';
    return `<main class="site estreito"><${tag} class="card auth">
      <div class="conv-tag">REDE LOVE SALE</div>
      <h1>Entrar</h1>
      <p class="mp">${esc(texto)}</p>
      <label class="campo"><div class="rot">E-mail <span class="ast">*</span></div>
        <input id="l_email" class="inp vazio" type="email" autocomplete="username" placeholder="${LS.exemplos.email}"${obrigatorio}>
      </label>
      <label class="campo${erro ? ' tem-erro' : ''}"><div class="rot">Senha <span class="ast">*</span></div>
        <input id="l_senha" class="inp vazio" type="password" autocomplete="current-password" aria-describedby="l_erro"${obrigatorio}>
        <span id="l_erro" class="erro" role="alert">${esc(erro)}</span>
      </label>
      <button class="btn verm grande w100" ${botao}>Entrar</button>
      ${esqueci}
      <p class="mp centro">${rodape}</p>
    </${tag}></main>`;
  };
  // Volta para a tela que pediu o login (?depois=...). Só destinos desta lista: o endereço nunca vem do link.
  const DEPOIS_DE_ENTRAR = {
    indicar: 'app/dashboard/administradoras/index.html#/indicar',
    diretorio: 'app/dashboard/administradoras/index.html#/diretorio'
  };
  UI.depoisDeEntrar = () => {
    const chave = new URLSearchParams(location.search).get('depois') || '';
    return Object.hasOwn(DEPOIS_DE_ENTRAR, chave) ? LS.raiz + DEPOIS_DE_ENTRAR[chave] : '';
  };
  // "Esqueci minha senha" do login dos cadastros (22/12/2026): recuperação simulada, igual à do login do portal.
  // Nenhum e-mail sai do protótipo, e a resposta é a mesma quando o e-mail não tem conta (não revela quem está cadastrado).
  LS.acao('esqueci-senha', () => {
    const digitado = document.getElementById('l_email')?.value.trim() || '';
    LS.modal({
      titulo: 'Recuperar senha',
      corpo: '<p class="mp">Informe seu e-mail para receber instruções de redefinição de senha.</p>' +
        '<label class="campo"><div class="rot">E-mail <span class="ast">*</span></div>' +
        '<input id="rec_email" class="inp" type="email" autocomplete="email" placeholder="' + LS.exemplos.email + '" value="' + esc(digitado) + '" aria-describedby="rec_erro">' +
        '<span id="rec_erro" class="erro" role="alert"></span></label>',
      botoes: [
        {
          txt: 'Enviar instruções',
          cls: 'verm',
          fn: caixa => {
            const campo = caixa.querySelector('#rec_email');
            if (!LS.valido.email(campo.value.trim())) {
              caixa.querySelector('#rec_erro').textContent = 'Informe um e-mail válido.';
              campo.focus();
              return false;
            }
            const enviada = LS.popup('senha-enviada');
            LS.modal({
              ...enviada,
              corpo: '<p class="lp-sucesso" role="status">' + enviada.texto + '</p>' +
                (window.LS_PROTOTIPO ? '<p class="mp">Simulação do protótipo: nenhum e-mail é enviado de verdade.</p>' : '')
            });
            return false;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });

  // ---------- login do portal (tela do Diego, 12/12/2026; 2 passos desde 14/12/2026) ----------
  // tela: 'entrar' | 'recuperar'. passo (só quando tela:'entrar'): 'email' | 'senha'.
  // texto: frase abaixo de Entrar (passo 'email'). email: e-mail já capturado no passo 1 (mostrado no passo 'senha').
  // mensagem: aviso verde no topo. enviado: recuperar já enviado.
  // Passo 1 só pede e-mail (pergunta 1 do Sistema de Senhas): captura o contato antes de pedir senha.
  // Passo 2 mostra a frase fixa da pergunta 2 e pede a senha. Passkey/2FA/link mágico (pergunta 7) são só
  // demonstração: usam data-act="passo-bloq" (ação já existente do kit) e não abrem nenhum fluxo real.
  // O botão do Google é desenhado pelo próprio Google dentro de #lp-google (app/login/login.js).
  UI.loginPortal = ({ tela = 'entrar', passo = 'email', email = '', texto = 'Acesse sua conta Love Sale.', mensagem = '', enviado = false } = {}) => {
    const campo = (rotulo, id, tipo, extra = '') =>
      `<label class="campo"><div class="rot">${esc(rotulo)}</div>
        <input id="${id}" class="inp vazio" type="${tipo}"${extra}>
      </label>`;
    const link = (txt, ir) => `<button type="button" class="link" data-act="lp-ir" data-v="${ir}">${esc(txt)}</button>`;
    // "Cadastre-se" abre o mesmo menu de tipos de cadastro da Home (LS.escolherCadastro).
    const linkCadastro = '<button type="button" class="link" data-act="escolher-cadastro" aria-haspopup="dialog">' +
      'Ainda não tem uma conta? Cadastre-se</button>';
    const aviso = mensagem ? `<p class="lp-sucesso" role="status">${esc(mensagem)}</p>` : '';
    const opcaoDemo = (txt, msg) =>
      `<button type="button" class="btn contorno grande w100" data-act="passo-bloq" data-msg="${esc(msg)}">${esc(txt)}</button>`;
    let miolo = '';

    if (tela === 'recuperar') {
      miolo = `<h1>Recuperar senha</h1>` + (enviado
        ? `<p class="lp-sucesso" role="status">Enviamos instruções de redefinição para o e-mail informado.</p>`
        : `<p class="mp">Informe seu e-mail para receber instruções de redefinição de senha.</p>
          <form id="lp-form" class="lp-form" data-tela="recuperar">
            ${campo('E-mail', 'lp_email', 'email', ' required autocomplete="email" placeholder="' + LS.exemplos.email + '"')}
            <button class="btn verm grande w100" type="submit">Enviar instruções</button>
          </form>`) +
        `<div class="lp-links">${link('Voltar para o login', 'entrar')}</div>`;
    } else if (passo === 'senha') {
      miolo = `<h1>Coloque sua senha e conheça todo o sistema</h1>
        <p class="mp">${esc(email)}</p>
        ${aviso}
        <form id="lp-form" class="lp-form" data-tela="entrar-senha">
          <label class="campo"><div class="rot">Senha</div>
            <input id="lp_senha" class="inp vazio" type="password" required autocomplete="current-password" aria-describedby="lp_erro">
            <span id="lp_erro" class="erro" role="alert"></span>
          </label>
          <button class="btn verm grande w100" type="submit">Entrar</button>
        </form>
        <div class="lp-links">
          ${link('Esqueci minha senha', 'recuperar')}
          ${link('Trocar e-mail', 'trocar-email')}
        </div>`;
    } else {
      miolo = `<h1>Entrar</h1>
        <p class="mp">${esc(texto)}</p>
        ${aviso}
        <form id="lp-form" class="lp-form" data-tela="entrar-email">
          ${campo('E-mail', 'lp_email2', 'email', ' required autocomplete="username" placeholder="' + LS.exemplos.email + '"')}
          <button class="btn verm grande w100" type="submit">Continuar</button>
        </form>
        <div class="lp-divisor"><span>ou</span></div>
        <div id="lp-google" class="lp-google"></div>
        ${opcaoDemo('Entrar com uma passkey', 'Passkey é só demonstração: precisa de um servidor de autenticação real (WebAuthn).')}
        ${opcaoDemo('Receber link mágico por e-mail', 'Link mágico é só demonstração: precisa de um servidor para gerar e enviar o link.')}
        <div class="lp-links">${linkCadastro}</div>`;
    }

    return `<main class="site estreito"><section class="card auth lp-card">
      <img class="lp-logo" src="${LS.asset('love-sale-logo.png')}" alt="Love Sale">
      ${miolo}
    </section></main>`;
  };

  // ---------- menu "Escolha seu cadastro" (Home e Login) ----------
  // Abre o pop-up com os tipos de cadastro do catálogo (lib/modulos.js). Os links partem da raiz do portal.
  // UI.cadastrosHome devolve só a lista (a amostra da Home no Design Kit usa a mesma função).
  UI.cadastrosHome = () => {
    const modulo = codigo => LS.modulos.lista.find(m => m.codigo === codigo);
    // ?novo=1: o cadastro abre do começo (LS.iniciarEntrada). O clique encerra a conta aberta neste navegador (ver abaixo).
    const link = (rotulo, caminho) => '<a class="btn contorno" data-cadastro-novo href="' + esc(LS.raiz + caminho + '?novo=1') + '">' + esc(rotulo) + '</a>';
    // "Quero alugar imóvel" ainda não tem tela: o botão fica na lista, sem destino.
    const semDestino = rotulo => '<button class="btn contorno" type="button">' + esc(rotulo) + '</button>';
    // Compradores (job v11, 20/12/2026): fora do catálogo; abre o login rápido pelo WhatsApp do cadastro do comprador.
    const comprador = '<a class="btn contorno" href="' + esc(LS.raiz + 'app/dashboard/compradores/index.html#/') + '">Quero comprar imóvel</a>';
    const itens = [
      comprador,
      semDestino('Quero alugar imóvel'),
      link('Sou corretor', modulo('corretores').caminho),
      link('Sou corretor líder de vendas', modulo('lideres').caminho)
    ];
    const jaListados = new Set(['corretores', 'lideres']);
    LS.modulos.lista
      .filter(item => !jaListados.has(item.codigo))
      .forEach(({ caminho, nome }) => itens.push(link(nome, caminho)));
    return '<nav class="home-cadastros" aria-label="Cadastros da rede">' + itens.join('') + '</nav>';
  };
  LS.escolherCadastro = () => LS.modal({ titulo: 'Escolha seu cadastro', corpo: UI.cadastrosHome() });
  // Uma conta por navegador (17/12/2026): escolher um cadastro encerra a conta aberta (ex.: o gestor logado na ADM
  // que vai testar um cadastro) antes de abrir o cadastro novo.
  document.addEventListener('click', ev => {
    if (ev.target.closest?.('a[data-cadastro-novo]')) LS.contaUnica?.sairDeTudo();
  }, true);

  // ---------- progresso do cadastro ----------
  // etapas: [{ nome, estado: 'ok' | 'atual' | '' | 'bloq', msg, contar }]; contar: false fica fora do "faltam".
  // semBarra: true deixa só as bolinhas (consulta). act: ação do clique, no lugar de 'etapa'. legenda: false esconde a legenda. O total exibido é sempre o número de etapas (decisão 23).
  UI.progresso = ({ etapas, atual, pct, legendaBloqueio = '', legendaAtual = 'preenchendo agora', legenda = true, semBarra = false, act = 'etapa' }) => {
    const n = etapas.length,
      faltam = etapas.filter((e, i) => e.estado !== 'ok' && e.contar !== false && i !== atual).length;
    const passo = (e, i) =>
      e.estado === 'bloq'
        ? '<button class="passo bloq" data-act="passo-bloq" data-msg="' +
          esc(e.msg || 'Esta etapa ainda não está liberada.') +
          '" aria-disabled="true"><span class="bola">🔒</span><span>' +
          esc(e.nome) +
          '</span></button>'
        : '<button class="passo ' +
          (e.estado || '') +
          '" data-act="' + esc(act) + '" data-i="' +
          i +
          '"><span class="bola">' +
          (e.estado === 'ok' ? '✓' : i + 1) +
          '</span><span>' +
          esc(e.nome) +
          '</span></button>';
    return (
      '<div class="card passos-card">' + (semBarra ? '' : '<div class="prog"><b>Etapa ' +
      (atual + 1) +
      ' de ' +
      n +
      '</b><span>' +
      (faltam ? 'faltam ' + faltam + (faltam === 1 ? ' etapa' : ' etapas') + ' · ' : '') +
      pct +
      '% preenchido</span></div><div class="barra"><i style="width:' +
      pct +
      '%"></i></div>') +
      '<div class="passos-l" style="grid-template-columns: repeat(' +
      n +
      ', minmax(0,1fr))">' +
      etapas.map(passo).join('') +
      '</div>' +
      (!legenda ? '' : '<div class="passos-leg" aria-label="Legenda do progresso"><span class="l-ok">✓ preenchido</span><span class="l-atual">' +
      esc(legendaAtual) + '</span><span class="l-vazio">ainda não preenchido</span>' +
      (legendaBloqueio ? '<span class="l-bloq">🔒 ' + esc(legendaBloqueio) + '</span>' : '') +
      '</div>') + '</div>'
    );
  };

  // ---------- barra "Status do seu cadastro" (todos os módulos, depois do primeiro envio) ----------
  // Cadastro já aprovado (verde) não mostra a barra (26/12/2026): fica só o aviso, quando houver algo a dizer.
  UI.statusbox = (txt, cor, aviso = '') => {
    const caixa = aviso ? '<div class="aviso">' + esc(aviso) + '</div>' : '';
    if (cor === 'verde') return caixa;
    return '<div class="statusbox"><span>Status do seu cadastro:</span> ' + UI.selo(txt, cor) + caixa + '</div>';
  };

  // ---------- formulário da etapa ----------
  // Título: "n · Nome" (decisão 21). Descrição curta no imperativo, sem prefixo (decisão 18).
  UI.formEtapa = ({ n, total, titulo, sub, corpo, nErros = 0, voltar = true, avancar = 'Salvar e continuar →', actAvancar = 'avancar' }) =>
    '<div class="card form"><div class="form-top"><div><h2>' +
    n +
    ' · ' +
    esc(titulo) +
    '</h2>' +
    (sub ? '<p>' + esc(sub) + '</p>' : '') +
    '</div><span class="pill">Etapa ' +
    n +
    ' de ' +
    total +
    '</span></div>' +
    (nErros ? '<div class="erro-geral">Faltam ' + nErros + (nErros === 1 ? ' item' : ' itens') + ' nesta etapa. Veja os campos em vermelho.</div>' : '') +
    corpo +
    '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha">' +
    (voltar ? '<button class="btn contorno" data-act="voltar-etapa">← Voltar</button>' : '') +
    '<button class="btn verm" data-act="' +
    actAvancar +
    '">' +
    esc(avancar) +
    '</button></div></div></div>';

  // ---------- resumo (um único estilo de bloco: .rs-bloco — decisão 5) ----------
  UI.valor = (f, v, d = {}) => {
    // campo opcional vazio não é erro: aparece em cinza como "Não informado"
    const vazio = f.req === false ? '<span class="fc-opcional">Não informado</span>' : '<span class="fc-vazio">Não preenchido</span>';
    const t = LS.campos && LS.campos.tipos[f.tipo];
    if (t && t.valor) return t.valor(f, v, d);
    // Código de quem indicou: o nome do convidante só aparece na visão interna da ADM (LS.adm), nunca na tela pública.
    if (f.id === 'indicador_codigo' && v && LS.adm && LS.roles) {
      const x = LS.roles.resolver(v);
      return esc(v) + (x ? ' · ' + esc(x.nome) : ' · <span class="fc-opcional">código não encontrado</span>');
    }
    if (f.tipo === 'upload') return v ? '📄 ' + esc(v) : vazio;
    if (f.tipo === 'aceite') return v ? '✓ Aceito' : vazio;
    if (Array.isArray(v))
      return v.length
        ? f.todas && f.opcoes && v.length === f.opcoes.length
          ? esc(f.todas)
          : f.tipo === 'checks' && f.todos && v.length === f.opcoes.length
            ? '✓ Tudo aceito'
            : esc(v.join(', '))
        : vazio;
    if (f.rotulo && v) return esc(f.rotulo(v));
    if (v == null || v === '') return vazio;
    return esc(f.mostrar ? f.mostrar(v) : String(v));
  };
  // blocos: [{ i, total, titulo, campos, d, ok, pedido, editar }]
  UI.resumoBloco = ({ i, total, titulo, campos, d, ok = true, pedido = false, editar = true, rotuloEtapa = 'ETAPA' }) =>
    '<section id="rs-bloco-' + i + '" class="rs-bloco ' +
    (ok ? '' : 'falta') +
    ' ' +
    (pedido ? 'pedido' : '') +
    '"><div class="rs-top"><div><small>' +
    rotuloEtapa +
    ' ' +
    (i + 1) +
    ' DE ' +
    total +
    '</small><h3>' +
    esc(titulo) +
    '</h3></div>' +
    '<div class="rs-tags">' +
    (pedido ? '<span class="fc-tag erro">A equipe pediu correção</span>' : '') +
    (ok ? '<span class="fc-tag ok">Completo ✓</span>' : '<span class="fc-tag erro">Incompleto</span>') +
    (editar ? '<button class="btn azul rs-editar" data-act="rs-editar" data-i="' + i + '">✏️ EDITAR</button>' : '') +
    '</div></div>' +
    '<div class="rs-grade">' +
    campos
      .filter(f => f.resumo !== false)
      .map(
        f =>
          '<div class="rs-l ' +
          ((f.span || 1) >= 3 || f.tipo === 'aceite' ? 'largo' : '') +
          '"><small>' +
          esc(LS.campos.rotulo(f, d)) +
          '</small><b>' +
          UI.valor(f, d[f.id], d) +
          '</b></div>'
      )
      .join('') +
    '</div></section>';

  // Resumo do cadastro (22/12/2026, todos os cadastros): título centralizado, sem subtítulo, sem balão e sem botão no topo.
  // Os termos (LS.aceitesResumo.campos) e o botão ENVIAR CADASTRO ficam no fim da página.
  UI.resumoTitulo = (titulo = 'Confira seus dados e envie seu cadastro abaixo') =>
    '<div class="rs-titulo"><h2>' + esc(titulo) + '</h2></div>';
  // act: ação do botão · bloqueio: atributos quando ainda não pode enviar · antes: HTML acima do botão.
  UI.resumoEnvio = ({ aceites = [], d = {}, erros = {}, act, botao = 'ENVIAR CADASTRO', bloqueio = '', antes = '' }) =>
    (aceites.length ? LS.campos.secao({ titulo: 'TERMOS E AUTORIZAÇÕES', campos: aceites }, d, erros) : '') +
    '<div class="rs-fim">' + antes +
    '<button type="button" class="btn verm grande rs-enviar" data-act="' + esc(act) + '"' + bloqueio + '>' + esc(botao) + '</button></div>';
  // Nomes antigos (balão com o coração 3D e botão no topo, retirados em 22/12/2026): não desenham nada, para não quebrar outros módulos.
  UI.guiaResumo = UI.guiaScroll = UI.concluirTopo = () => '';

  // ---------- Tela de Correção Focada (ajuste pedido ou documento reprovado pela ADM) ----------
  // Só desenha e confere a tela; a regra de reenvio continua em lib/api/<modulo>.js. O módulo registra cf-etapa e cf-reenviar e monta:
  // { codigo, status, motivo, d (rascunho), original (dados enviados), total, salvas: [i],
  //   docs: [{ campo, motivo }], etapas: [{ i, titulo, ok }], extra (HTML), extraPendencia }
  const copiar = v => JSON.parse(JSON.stringify(v));
  // Começa a rodada pelos dados enviados, sem os arquivos recusados. Na mesma rodada, mantém o que a pessoa já corrigiu.
  UI.prepararCorrecao = (R, r, rodada, limpar = []) => {
    const chave = r.id + ' · ' + rodada;
    if (R.correcao === chave) return false;
    Object.assign(R, { correcao: chave, reg: r.id, d: copiar(r.d), erros: {}, salvas: [] });
    for (const id of limpar) {
      delete R.d[id];
      if (R.d.anexos) delete R.d.anexos[id];
      LS.campos.esquecerArquivo(id);
    }
    return true;
  };
  UI.marcarCorrecao = (R, i) => {
    R.salvas = [...new Set([...(R.salvas || []), i])];
  };
  // Documento corrigido = anexado de novo (outro arquivo ou outra versão do mesmo nome).
  const versao = (d, id) => JSON.stringify([d[id] || '', d.anexos?.[id] || '']);
  const docCorrigido = (cfg, doc) => !LS.vazio(cfg.d[doc.campo.id]) && versao(cfg.d, doc.campo.id) !== versao(cfg.original, doc.campo.id);
  // Pendências que seguram o botão Reenviar cadastro (lista vazia = liberado).
  UI.correcaoPendencias = cfg => {
    const { docs = [], etapas = [], salvas = [] } = cfg;
    const faltam = docs.filter(doc => !docCorrigido(cfg, doc)).map(doc => 'Anexe de novo: ' + doc.campo.l + '.');
    const incompletas = etapas.filter(e => !e.ok);
    faltam.push(...incompletas.map(e => 'Complete a etapa ' + (e.i + 1) + ' · ' + e.titulo + '.'));
    if (etapas.length && !docs.length && !salvas.length && !incompletas.length) faltam.push('Abra a etapa que precisa de correção e salve.');
    if (cfg.extraPendencia) faltam.push(cfg.extraPendencia);
    return faltam;
  };
  UI.correcaoFocada = cfg => {
    const { codigo, status = 'CORREÇÃO SOLICITADA', motivo, d, docs = [], etapas = [], salvas = [], total = 1, extra = '' } = cfg;
    const pendencias = UI.correcaoPendencias(cfg);
    const docHTML = doc => {
      const ok = docCorrigido(cfg, doc);
      const antes = cfg.original[doc.campo.id];
      return (
        '<div class="cf-doc' +
        (ok ? ' ok' : '') +
        '"><div class="cf-doc-motivo"><b>' +
        (ok ? '✓ Novo arquivo anexado' : 'Motivo da recusa') +
        ':</b> ' +
        esc(ok ? 'pronto para reenviar.' : doc.motivo) +
        (!ok && typeof antes === 'string' && antes ? '<small>Arquivo recusado: ' + esc(antes) + '</small>' : '') +
        '</div>' +
        LS.campos.html({ ...doc.campo, se: null, span: 3, req: true }, d) +
        '</div>'
      );
    };
    const etapaHTML = e =>
      '<section class="rs-bloco' +
      (e.ok ? '' : ' falta') +
      '"><div class="rs-top"><div><small>ETAPA ' +
      (e.i + 1) +
      ' DE ' +
      total +
      '</small>' +
      '<h3>' +
      esc(e.titulo) +
      '</h3></div><div class="rs-tags">' +
      (!e.ok ? '<span class="fc-tag erro">Incompleta</span>' : salvas.includes(e.i) ? '<span class="fc-tag ok">Revisada ✓</span>' : '') +
      '<button type="button" class="btn azul rs-editar" data-act="cf-etapa" data-i="' +
      e.i +
      '">✏️ CORRIGIR</button></div></div></section>';
    const secao = (titulo, sub, corpo) =>
      '<section class="secao"><div class="sec-t">' + titulo + '</div>' + corpo + '</section>';
    const partes = [
      docs.length ? ['DOCUMENTOS PARA REENVIAR', 'Anexe de novo somente os documentos abaixo.', docs.map(docHTML).join('')] : null,
      etapas.length ? ['ETAPAS PARA CORRIGIR', 'Abra a etapa, corrija e salve.', '<div class="cf-etapas">' + etapas.map(etapaHTML).join('') + '</div>'] : null
    ].filter(Boolean);
    return (
      '<section class="cf-banner" role="alert">' +
      I.alerta +
      '<div><small>CORREÇÃO SOLICITADA PELA EQUIPE LOVE SALE</small>' +
      '<h2>Corrija seu cadastro e reenvie</h2><p><b>Motivo:</b> ' +
      esc(motivo) +
      '</p></div></section>' +
      '<div class="card form cf"><div class="form-top"><div>' +
      UI.selo(status, 'vermelho') +
      '</div><span class="pill">' +
      esc(codigo) +
      '</span></div>' +
      partes.map(([titulo, sub, corpo], i) => secao('PARTE ' + (i + 1) + ' · ' + titulo, sub, corpo)).join('') +
      extra +
      '<div class="rodape"><div class="cf-pendencias" aria-live="polite">' +
      (pendencias.length ? pendencias.map(p => '<span>' + esc(p) + '</span>').join('') : '<span class="salvo">✓ Tudo pronto para reenviar</span>') +
      '<button type="button" class="link cf-resumo" data-act="ir" data-v="resumo">Ver resumo completo</button></div>' +
      '<button type="button" class="btn verm grande" data-act="cf-reenviar"' +
      (pendencias.length ? ' disabled title="' + esc(pendencias[0]) + '"' : '') +
      '>Reenviar cadastro</button></div></div>'
    );
  };
  // Resumo completo durante a correção: só consulta, com a volta para a tela focada.
  UI.correcaoResumo = ({ codigo, blocos }) =>
    '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2><p>Confira as respostas. ' +
    'Para corrigir, volte à correção.</p></div><span class="pill">' +
    esc(codigo) +
    '</span></div><div>' +
    blocos +
    '</div>' +
    '<div class="rodape"><button type="button" class="btn azul" data-act="ir" data-v="correcao">← Voltar à correção</button></div></div>';
  // "Preencher essa parte" do protótipo: novo arquivo fictício nos documentos ainda não corrigidos.
  UI.correcaoPreencher = cfg => {
    const docs = (cfg.docs || []).filter(doc => doc.campo.tipo === 'upload' && !docCorrigido(cfg, doc));
    for (const { campo } of docs) {
      cfg.d[campo.id] = 'REENVIO-' + (cfg.original[campo.id] || campo.id + '.png');
      (cfg.d.anexos ||= {})[campo.id] = 'exemplo';
    }
    LS.toast(docs.length ? 'Novo arquivo fictício anexado. Confira e reenvie.' : 'Nenhum documento para preencher. Abra a etapa a corrigir.');
  };

  // ---------- cartão de agradecimento / espera (mesmo cartão em todos os módulos) ----------
  // alerta: true = tela de encerramento (recusado, inativo, bloqueado, vencido); ganha o botão do suporte (22/12/2026).
  UI.botaoSuporte = () => '<a class="btn azul" href="' + esc(LS.raiz + 'app/suporte/index.html') + '">🛟 Falar com o suporte</a>';
  UI.espera = ({
    nome,
    codigo,
    etiqueta = 'CADASTRO ENVIADO COM SUCESSO',
    titulo = 'Obrigado pelo seu cadastro!',
    texto = 'recebemos seu cadastro com sucesso. Nossa equipe Love Sale vai conferir as informações enviadas.',
    status = 'AGUARDANDO APROVAÇÃO',
    statusCor = 'amarelo',
    avisoTitulo = 'Acompanhe sua aprovação',
    avisoTexto = 'Você será notificado assim que a equipe concluir a análise. Você pode voltar mais tarde usando seu e-mail e senha.',
    acoesHTML = '',
    alerta = false,
    sair = true
  }) =>
    '<main class="bv"><section class="bv-card espera-cadastro" aria-labelledby="espera-titulo"><div class="espera-icone' +
    (alerta ? ' alerta' : '') +
    '">' +
    (alerta ? I.alerta : I.certo) +
    '</div>' +
    '<div class="conv-tag">' +
    esc(etiqueta) +
    '</div><h1 id="espera-titulo">' +
    esc(titulo) +
    '</h1><p class="bv-txt">' +
    (nome ? '<b>' + esc(nome) + '</b>, ' : '') +
    esc(texto) +
    '</p>' +
    (codigo
      ? '<div class="espera-protocolo"><div><small>Seu protocolo</small><b>' +
        esc(codigo) +
        '</b></div><span class="espera-status ' +
        esc(statusCor) +
        '">' +
        esc(status) +
        '</span></div>'
      : '') +
    '<div class="espera-aviso">' +
    I.aviso +
    '<div><b>' +
    esc(avisoTitulo) +
    '</b><br>' +
    esc(avisoTexto) +
    '</div></div>' +
    (acoesHTML || alerta ? '<div class="espera-acoes">' + (alerta ? UI.botaoSuporte() : '') + acoesHTML + '</div>' : '') +
    (sair ? '<p class="espera-sair"><button class="link" data-act="sair">Sair da conta</button></p>' : '') +
    '</section></main>';

  let avisoCadastroDispensado = false;
  window.addEventListener('hashchange', () => {
    avisoCadastroDispensado = false;
  }, true);
  LS.acao('dispensar-aviso-cadastro', el => {
    avisoCadastroDispensado = true;
    el.closest('.aviso-cadastro').hidden = true;
  });
  UI.cadastroEmAnalise = ({ codigo, texto, titulo = 'Cadastro em verificação' }) =>
    '<div class="aviso aviso-cadastro" role="status"' +
    (avisoCadastroDispensado ? ' hidden' : '') +
    '><div><strong>' + esc(titulo) + '</strong><p>Protocolo <b>' + esc(codigo) + '</b>. ' + esc(texto) + '</p></div>' +
    '<button type="button" class="x" data-act="dispensar-aviso-cadastro" aria-label="Fechar aviso">✕</button></div>';

  // ---------- conta bancária depois do envio (28/12/2026) ----------
  // Aviso no mesmo desenho de UI.cadastroEmAnalise. Não tem ✕: some sozinho quando a conta é salva.
  UI.avisoContaBancaria = () =>
    '<div class="aviso aviso-cadastro" role="status"><div><strong>Dados bancários</strong>' +
    '<p>Você pode adicionar as suas informações bancárias clicando ' +
    '<button type="button" class="link" data-act="ir" data-v="conta-bancaria">AQUI</button></p></div></div>';
  // Aviso, tela #/conta-bancaria e botão Salvar, iguais em todas as roles em que a conta é opcional. Uma chamada por página.
  // meu: () => cadastro da sessão. conta: LS.bancarios.depoisDoEnvio(...). bloqueio: r => motivo, ou vazio para liberar.
  // inicio: r => campos que já abrem preenchidos. validar: d => erros. salvar: (id, d) => { ok, erro }.
  UI.contaDepois = ({ meu, conta, bloqueio, validar, salvar, inicio = () => ({}), sub = 'Confira antes de salvar. Depois, a conta só muda pelo Suporte.',
    feito = () => 'Conta bancária cadastrada.' }) => {
    const C = LS.campos;
    const { ids, secoes, campos } = conta;
    let form = null;
    const pendente = r => !!r && !bloqueio(r);
    const aberta = () => LS.rota() === 'conta-bancaria' && pendente(meu());
    const formulario = () => {
      const r = meu();
      if (form?.reg !== r.id) form = { reg: r.id, d: { ...JSON.parse(JSON.stringify(r.d)), ...inicio(r) }, erros: {} };
      return form;
    };
    LS.acao('conta-salvar', () => {
      if (!aberta()) return LS.ir('area');
      const f = formulario();
      f.erros = validar(f.d);
      if (Object.keys(f.erros).length) {
        LS.render();
        document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
        return;
      }
      const res = salvar(f.reg, f.d);
      if (!res.ok) return LS.toast(res.erro);
      form = null;
      LS.ir('area', () => LS.toast(feito(res)));
    });
    return Object.freeze({
      aberta,
      aviso: r => (pendente(r) ? UI.avisoContaBancaria() : ''),
      // No C.ligar do módulo: dados(R.d) no lugar de R.d, e mudou(...) na primeira linha do que roda a cada mudança.
      dados: d => (aberta() ? formulario().d : d),
      mudou: (id, redesenhar, preenchidos = []) => {
        if (!aberta()) return false;
        const { d, erros } = formulario();
        for (const campo of [id, ...preenchidos]) delete erros[campo];
        // Trocou entre CPF e CNPJ: o número do outro documento não serve mais.
        if (id === ids.titularTipo && (LS.dig(d[ids.documento]).length > 11) !== (d[id] === 'CNPJ')) d[ids.documento] = '';
        if (redesenhar) LS.render();
        return true;
      },
      tela: r => {
        const { d, erros } = formulario();
        const faltam = Object.keys(erros).length;
        return '<div class="card form"><div class="form-top"><div><h2>Conta bancária</h2><p>' + esc(sub) + '</p></div><span class="pill">' + esc(r.id) + '</span></div>' +
          (faltam ? '<div class="erro-geral">' + (faltam === 1 ? 'Falta 1 item.' : 'Faltam ' + faltam + ' itens.') + ' Veja os campos em vermelho.</div>' : '') +
          C.secoesVisiveis(secoes, d).map(s => C.secao(s, d, erros)).join('') +
          '<div class="rodape"><button type="button" class="btn contorno" data-act="ir" data-v="area">Voltar</button>' +
          '<button type="button" class="btn azul" data-act="conta-salvar">Salvar conta bancária</button></div></div>';
      },
      // Botão Preencher do portal: dados fictícios só no que está vazio.
      preencher: () => {
        const f = formulario();
        const { d } = f;
        const cnpj = d[ids.titularTipo] === 'CNPJ';
        const exemplos = {
          [ids.banco]: BANCOS_COMPE[0],
          [ids.agencia]: '0001',
          [ids.conta]: '00000100-0',
          [ids.tipoConta]: 'Corrente',
          [ids.favorecido]: d.nome_completo,
          [ids.documento]: cnpj ? '11.222.333/0001-81' : d.cpf || d.cpf_cnpj,
          tipo_chave_pix: 'E-mail',
          [ids.pix]: 'pix.teste@example.invalid'
        };
        for (const campo of campos) {
          if (campo.tipo === 'info' || !C.visivel(campo, d) || C.travado(campo, d) || !C.precisaPreencher(campo, d)) continue;
          d[campo.id] = exemplos[campo.id] ?? C.valorPadrao(campo, d);
        }
        f.erros = {};
        LS.render();
        LS.toast('Conta preenchida com dados fictícios. Confira e salve.');
      }
    });
  };

  let mensagemCadastro;
  UI.paginaMensagemCadastro = ({ conteudo, ...opcoes }) =>
    '<main class="bv mensagem-cadastro">' + (conteudo || LS.mensagemHTML({ ...opcoes, tela: true })) + '</main>';
  UI.telaMensagemCadastro = () => {
    if (mensagemCadastro?.rota !== LS.rota()) mensagemCadastro = null;
    return mensagemCadastro && UI.paginaMensagemCadastro(mensagemCadastro);
  };
  UI.mensagemCadastro = ({ botao = 'Continuar', ...opcoes }) => {
    LS.fecharModal();
    mensagemCadastro = { ...opcoes, botao, rota: LS.rota() };
    LS.render();
    window.scrollTo(0, 0);
    document.querySelector('.mensagem-cadastro button')?.focus({ preventScroll: true });
  };
  UI.continuarMensagemCadastro = acao => {
    if (!mensagemCadastro) return false;
    const depois = acao || mensagemCadastro.depois;
    mensagemCadastro = null;
    if (depois) depois();
    else LS.render();
    return true;
  };

  // mensagem: id no catálogo, como 'cadastro-enviado' (o texto é o da ADM). valores: campos automáticos da mensagem. codigo: protocolo da pessoa.
  UI.confirmacaoCadastro = ({ mensagem, valores, codigo, etiqueta }) =>
    UI.mensagemCadastro({
      ...LS.mensagensPadrao.usar(mensagem, valores),
      destaque: etiqueta + ' · Protocolo ' + codigo,
      botao: 'Continuar para a área de trabalho'
    });

  const avisosEtapaLidos = new Set();
  LS.acao('continuar-aviso-etapa', el => {
    avisosEtapaLidos.add(el.dataset.v);
    LS.render();
  });
  UI.avisoEtapaCadastro = (aviso, conta, etapa) => {
    // Na área de trabalho o aviso não aparece: ele só abre a etapa do cadastro (22/12/2026).
    if (!aviso || LS.rota() === 'area') return '';
    const chave = conta + '/' + etapa;
    if (avisosEtapaLidos.has(chave)) return '';
    return UI.paginaMensagemCadastro({
      ...aviso,
      botao: false,
      acoesHTML: '<button class="lsm-carta-btn" data-act="continuar-aviso-etapa" data-v="' + esc(chave) + '">Continuar</button>'
    });
  };

  UI.abrirAreaCadastro = ({ nome, codigo, basico = false, avisoTexto }) =>
    LS.ir('area', () => UI.confirmacaoCadastro({
      mensagem: basico ? 'basico-enviado' : 'cadastro-enviado',
      valores: { nome: LS.primeiroNome(nome), proximos_passos: avisoTexto },
      codigo,
      etiqueta: basico ? 'CADASTRO BÁSICO ENVIADO' : 'CADASTRO ENVIADO'
    }));

  // Atualiza o acompanhamento somente se o cadastro da sessão ou seu contador mudou.
  UI.atualizarEspera = ({ st, meu, mensagens, depois, naArea = false }) => {
    let anterior;
    let agendado;
    const estado = () => {
      const seletor = naArea ? '#app .espera-cadastro, #app .area-trabalho-pessoal' : '#app .espera-cadastro';
      if (!document.querySelector(seletor)) return;
      const r = meu();
      if (!r) return;
      const naoLidas = mensagens(r).filter(m => !m.lida).length;
      return JSON.stringify([r, naoLidas], (chave, valor) => (chave === 'hist' ? undefined : valor));
    };
    const sincronizar = () => {
      if (anterior === undefined || anterior === estado()) return;
      LS.render();
      depois?.();
    };
    window.addEventListener('ls:render', () => {
      anterior = estado();
    });
    window.addEventListener('pageshow', ev => {
      if (ev.persisted) sincronizar();
    });
    st.aoAlterarEmOutraAba(['cadastros', 'mensagens'], () => {
      if (anterior === undefined) return;
      clearTimeout(agendado);
      // A ação da ADM grava o registro e as mensagens em chaves separadas.
      agendado = setTimeout(sincronizar, 0);
    });
  };

  // ---------- mensagens (linha do tempo) — usuário e ADM ----------
  const CORES_TAG = { CADASTRO: 'var(--ls-azul)', EQUIPE: 'var(--ls-apoio-roxo-medio-1)', AVISOS: 'var(--ls-vermelho)', CONTRATO: 'var(--ls-verde)', FINANCEIRO: 'var(--ls-apoio-laranja-escuro-3)' };
  // linkCadastro(codigo) → endereço da ficha (ex.: '#/advogados/ficha/ADV-0015') ou '' se o código não existe.
  // Usado na visão da ADM: todo código de cadastro citado na mensagem vira link, e a mensagem ganha "Abrir cadastro".
  const CODIGO_CAD = /\b([A-Z]{2,4}-\d{4})\b/g;
  UI.mensagens = ({
    categorias,
    ativa = 'TODAS',
    itens,
    vazioTitulo = 'Nenhuma mensagem ainda.',
    vazioTexto = '',
    abas = '',
    linkCadastro = null,
    formatar = false
  }) => {
    const textoHTML = t => (formatar ? UI.formatar(t) : esc(t).replace(/\n/g, '<br>'));
    const ligar = html =>
      linkCadastro
        ? html.replace(CODIGO_CAD, c => {
            const u = linkCadastro(c);
            return u ? '<a class="tl-link" href="' + esc(u) + '" title="Abrir o cadastro ' + c + '">' + c + '</a>' : c;
          })
        : html;
    const abrir = m => {
      const u = linkCadastro && m.reg ? linkCadastro(m.reg) : '';
      return u ? '<a class="btn contorno tl-abrir" href="' + esc(u) + '">Abrir cadastro ' + esc(m.reg) + ' →</a>' : '';
    };
    const lista = itens.filter(m => ativa === 'TODAS' || m.tag === ativa);
    const nl = itens.filter(m => !m.lida).length;
    const cat = c => {
      const n = c === 'TODAS' ? itens.length : itens.filter(m => m.tag === c).length;
      return (
        '<button data-act="msg-cat" data-v="' + esc(c) + '" class="tl-cat-b ' + (c === ativa ? 'on' : '') + '">' + esc(c) + '<span>' + n + '</span></button>'
      );
    };
    const item = m =>
      '<div class="tl-item"><div class="tl-ico">' +
      I.coracao +
      '</div><div class="tl-card ' +
      (m.lida ? '' : 'nova') +
      '"><div class="tl-tag"><span style="background:' +
      (CORES_TAG[m.tag] || 'var(--ls-azul)') +
      '">' +
      esc(m.tag) +
      '</span><b>' +
      esc(LS.mensagensPadrao.exibir(m.modulo || LS.app?.modulo?.codigo, m.cod, m.titulo)) +
      '</b></div><h5>' +
      ligar(formatar ? UI.formatar(m.titulo) : esc(m.titulo)) +
      '</h5><p>' +
      ligar(textoHTML(m.texto)) +
      '</p>' +
      abrir(m) +
      '<div class="tl-pe"><span>' +
      esc(m.quando) +
      (m.para ? ' · para ' + esc(m.para) : '') +
      '</span>' +
      (m.lida ? '<span class="ld">✓✓ LIDA</span>' : '<span class="nl">● NÃO LIDA</span>') +
      '</div></div></div>';
    // "← Voltar" fica na coluna das categorias, logo abaixo da lista (padrão do kit)
    return (
      '<div class="tl"><aside class="tl-cat"><h4>CATEGORIAS</h4>' +
      ['TODAS', ...categorias].map(cat).join('') +
      '<footer class="tl-voltar"><button class="btn contorno" data-act="voltar">← Voltar</button></footer></aside><section class="tl-main">' +
      abas +
      '<div class="tl-topo"><div class="naolidas">Não lidas <span>' +
      nl +
      '</span></div></div>' +
      (lista.length ? lista.map(item).join('') : '<div class="tc-vazio"><b>' + esc(vazioTitulo) + '</b><span>' + esc(vazioTexto) + '</span></div>') +
      '</section></div>'
    );
  };

  // ---------- texto com *negrito* (mensagens editáveis usam esse formato) ----------
  UI.formatar = t =>
    esc(t)
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*([^*]+)\*/g, '<b>$1</b>')
      .replace(/\n/g, '<br>');

  // ---------- mensagem do fundador no coração (depois da aprovação) ----------
  // linhas: cada linha do texto vira um parágrafo. depois(): o que acontece em "Continuar".
  // O desenho ocupa a caixa inteira (viewBox justo). O pontilhado é o mesmo contorno, menor e no mesmo centro.
  const CONTORNO_CORACAO =
    'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  const CORACAO =
    '<svg viewBox="1.7 2.7 20.6 19" preserveAspectRatio="none" aria-hidden="true"><path class="cor-borda" d="' +
    CONTORNO_CORACAO +
    '"/><path class="cor-pontos" transform="translate(1.2 1.12) scale(.9)" d="' +
    CONTORNO_CORACAO +
    '"/></svg>';
  UI.coracaoHTML = ({ titulo, texto, codigo, assinatura = 'Armando Ferrari Neto', cargo = 'FUNDADOR', inerte = false }) =>
    '<div class="cor-box"><img class="cor-logo" src="' +
    LS.asset('logo-q.png') +
    '" alt="Love Sale"><div class="cor-area">' +
    CORACAO +
    '<div class="cor-txt"><div class="cor-tit">' +
    UI.formatar(titulo) +
    '</div><div class="cor-traco"></div>' +
    String(texto || '')
      .split('\n')
      .filter(l => l.trim())
      .map(l => '<div class="cor-l">' + UI.formatar(l) + '</div>')
      .join('') +
    '<div class="cor-ass">Att.,<br><b>' +
    esc(assinatura) +
    '</b><br><b class="cor-cargo">' +
    esc(cargo) +
    '</b></div></div></div>' +
    '<div class="cor-pe"><button class="btn verm grande"' +
    (inerte ? ' tabindex="-1"' : ' data-act="cor-continuar"') +
    '>Continuar →</button><div class="cor-cod">Código da mensagem: <b>' +
    esc(LS.mensagensPadrao.exibir(LS.app?.modulo?.codigo, codigo)) +
    '</b></div></div></div>';
  UI.coracao = opts => UI.mensagemCadastro({ conteudo: UI.coracaoHTML(opts), depois: opts.depois });
  LS.acao('cor-continuar', () => UI.continuarMensagemCadastro());
  // escolha logo depois do coração: cada opção é um botão grande
  UI.escolhaHTML = ({ opcoes, codigo, inerte = false }) =>
    '<div class="lsmsg escolha"><img src="' +
    LS.asset('logo-q.png') +
    '" alt="Love Sale"><div class="esc-ops">' +
    opcoes
      .map(
        (t, i) =>
          '<button type="button" class="esc-op"' +
          (inerte ? ' tabindex="-1"' : ' data-act="esc-op" data-i="' + i + '"') +
          '><span></span><b>' +
          UI.formatar(t) +
          '</b></button>'
      )
      .join('') +
    '</div><div class="lsm-cod">Código da mensagem: <b>' +
    esc(LS.mensagensPadrao.exibir(LS.app?.modulo?.codigo, codigo)) +
    '</b></div><div class="lsm-rede">' +
    I.coracao +
    ' Rede de Negócios Imobiliários</div><div class="lsm-bar"></div></div>';
  UI.escolha = opts => UI.mensagemCadastro({ conteudo: UI.escolhaHTML(opts), escolher: opts.fn });
  LS.acao('esc-op', el => {
    const escolher = mensagemCadastro?.escolher;
    if (escolher) UI.continuarMensagemCadastro(() => escolher(+el.dataset.i));
  });

  // Área de trabalho ÚNICA (19/12/2026): a mesma de todas as roles, no cadastro básico e na Home (app/area-trabalho/).
  // "Minha rotina" vale para qualquer usuário com conta; os atalhos próprios de cada role entram na frente dela.
  const ROTINA = [
    ['Agenda pessoal', '📅', ''],
    ['CONTAS', '💳', 'app/dashboard/contas/index.html'],
    ['Indicações', '🤝', ''],
    ['Reunião', '👥', '']
  ];
  UI.rotinaCards = () =>
    ROTINA.map(([titulo, emoji, destino]) => {
      const miolo = '<span class="area-card-emoji" aria-hidden="true">' + emoji + '</span><strong>' + esc(titulo) + '</strong><small>Abrir</small>';
      return destino
        ? '<a class="qcard area-card" href="' + esc(LS.raiz + destino) + '">' + miolo + '</a>'
        : '<button type="button" class="qcard area-card" data-act="area-em-breve" data-item="' + esc(titulo) + '">' + miolo + '</button>';
    }).join('');
  LS.acao('area-em-breve', el => LS.toast('Em breve: ' + (el.dataset.item || 'atalho') + '.'));
  // Entradas do módulo de visitas: um card por destino, por cargo, dentro de "Minha rotina", sem pop-up.
  // O cargo NÃO vai na URL: vem da conta logada ("Quem sou eu").
  LS.visitasPapel = () => {
    if (typeof location !== 'undefined' && /dashboard-adm/.test(location.pathname)) return 'adm';
    const papel = LS.contasDemo?.atual?.()?.papel?.codigo || LS.contasDemo?.atual?.()?.papel || '';
    if (papel === 'adm' || LS.auth?.atual?.()) return 'adm';
    if (papel) return papel;
    // Páginas das roles não carregam contas-demo: lê a sessão direto (mesmas chaves de Quem sou eu).
    const ler = chave => { try { return JSON.parse(localStorage.getItem(chave) || 'null'); } catch (_) { return null; } };
    if (ler('ls-homepage-sessao-v2')) return 'adm';
    if (ler('ls-corretores-v1:sessao')?.reg) return 'corretores';
    if (ler('ls-lideres-v1:sessao')?.reg) return 'lideres';
    if (ler('ls-proprietarios-v1:sessao')?.reg) return 'proprietario';
    if (ler('ls-compradores-v1:sessao')?.id) return 'compradores';
    return '';
  };
  LS.visitasBotoes = ({ cls = 'btn contorno', cards = false } = {}) => {
    const base = LS.raiz + 'app/dashboard/visitas/index.html';
    const papel = LS.visitasPapel();
    const itens = [
      { txt: '＋ Nova Visitação', emoji: '＋', href: base, cls: 'btn azul' },
      { txt: '📋 Minhas Visitações', emoji: '📋', href: base + '#/meus-pedidos', cls }
    ];
    // Grid "Visitações" para ADM, Líder, Proprietário e Corretor.
    if (['adm', 'lideres', 'lider', 'proprietario', 'corretores'].includes(papel)) {
      itens.push({ txt: '🗂 Visitações', emoji: '🗂', href: base + '#/pedidos', cls });
    }
    return itens.map(b => cards
      ? '<a class="qcard area-card" href="' + esc(b.href) + '">' +
        '<span class="area-card-emoji" aria-hidden="true">' + b.emoji + '</span>' +
        '<strong>' + esc(b.txt.replace(/^[^\s]+\s/, '')) + '</strong><small>Abrir</small></a>'
      : '<a class="' + b.cls + '" href="' + esc(b.href) + '">' + b.txt + '</a>'
    ).join('');
  };
  // Visitas de imóveis tem seção própria na área de trabalho (equivalente aos setores da ADM),
  // com um único conjunto de botões direto por cargo, sem duplicar na rotina nem abrir pop-up.
  UI.areaVisitas = () =>
    '<section class="area-secao" aria-labelledby="area-visitas"><h2 class="area-secao-titulo" id="area-visitas">Visitas de imóveis</h2>' +
    '<div class="area-grade">' + LS.visitasBotoes({ cards: true }) + '</div></section>';
  // Cartão "Meus suportes" da rotina: abre os pedidos de suporte da pessoa logada (rota meus-suportes de cada role).
  UI.cartaoMeusSuportes = (papel, id, prefixo = '') => [prefixo + 'meus-suportes', 'Meus suportes', '🛟', window.ApiSuporteArea?.naoLidas(papel, id) || 0, { fim: true }];
  // extras: cartões a mais na rotina, ex.: [['todas-mensagens', 'MINHAS MENSAGENS', '📨', 4]] (Minhas Mensagens, 17/12/2026).
  // antes: os mesmos cartões, mas no começo da rotina. O 4º item (opcional) é o contador do sino no canto superior direito.
  UI.cartoesSuporte = (papel, id, prefixo = '') => [
    UI.cartaoMeusSuportes(papel, id, prefixo),
    [prefixo + 'suporte', 'SUPORTE', '🛟', window.ApiSuporteArea?.naoLidas(papel, id) || 0, { fim: true }]
  ];
  // Seção de botões grandes: [rota, título, emoji, sino, { act, sub, fim }]. Usada na área de trabalho e nas telas divididas por botões (Equipe do líder).
  const cartaoArea = ([rota, titulo, emoji, sino, { act = 'ir', sub = 'Abrir' } = {}]) =>
    '<button type="button" class="qcard area-card" data-act="' + esc(act) + '" data-v="' + esc(rota) + '">' +
    (sino > 0 ? '<span class="area-card-sino" aria-label="' + sino + (sino === 1 ? ' não lida' : ' não lidas') + '"><span aria-hidden="true">🔔</span> ' + sino + '</span>' : '') +
    '<span class="area-card-emoji" aria-hidden="true">' + emoji + '</span><strong>' + esc(titulo) + '</strong><small>' + esc(sub) + '</small></button>';
  UI.areaSecao = ({ id, titulo, itens }) => (itens.length
    ? '<section class="area-secao" aria-labelledby="' + esc(id) + '"><h2 class="area-secao-titulo" id="' + esc(id) + '">' + esc(titulo) + '</h2><div class="area-grade">' +
      itens.map(cartaoArea).join('') + '</div></section>'
    : '');
  // Clientes e negócios (29/12/2026): primeira seção da área de Corretores e Líderes. negocios: chaves de NEGOCIOS, na ordem dos cartões.
  // Compradores e Locatários reúnem os botões de cada um. Só do líder: Equipe, com Distribuir cliente dentro (components/dashboard/minha-equipe), e Meus investidores. sinosNegocios: { chave: pendências }. O app da role chama UI.telaNegocio(rota, negocios) antes das próprias rotas.
  const NEGOCIOS = {
    compradores: ['Compradores', '🛍️'],
    locatarios: ['Locatários', '🗝️'],
    equipe: ['Equipe', '👥'],
    investidores: ['Meus investidores', '💼']
  };
  const PREFIXO_NEGOCIO = 'area-';
  // Nela, Minhas Mensagens é o primeiro cartão (31/12/2026); nas outras roles, continua em Minha rotina.
  const ehMensagens = item => /(^|[/])todas-mensagens$/.test(item[0]);
  const secaoNegocios = (chaves, sinos, mensagens) => UI.areaSecao({ id: 'area-negocios', titulo: 'Clientes e negócios', itens: chaves.length ? [...mensagens, ...chaves.map(k => [PREFIXO_NEGOCIO + k, ...NEGOCIOS[k], sinos[k]])] : [] });
  // Devolve { id, titulo, html } da tela do cartão (Compradores: UI.areaCompradores; Locatários: UI.areaLocatarios), ou null quando a rota não é de um deles.
  UI.telaNegocio = (rota, chaves) => {
    const k = chaves.find(x => rota === PREFIXO_NEGOCIO + x);
    if (!k) return null;
    const [titulo] = NEGOCIOS[k];
    if (k === 'compradores') return { id: rota, titulo, html: '<main class="site area-conteudo">' + UI.areaCompradores() + '</main>' };
    if (k === 'locatarios') return { id: rota, titulo, html: '<main class="site area-conteudo">' + UI.areaLocatarios() + '</main>' };
    return { id: rota, titulo, html: '<main class="conteudo"><div class="card form"><h2>' + esc(titulo) + '</h2><p class="mp">Esta tela ainda está em preparação.</p></div></main>' };
  };
  // Locatários (01/01/2027): enviar o link pelo zap e o grid Novo locatário (os do corretor; os da equipe, no líder).
  UI.areaLocatarios = () => {
    const codigo = /[/]dashboard[/]([a-z0-9]+)[/]/.exec(location.pathname)?.[1] || '';
    const pagina = LS.raiz + 'app/dashboard/locatarios/index.html#/' + (codigo === 'lideres' ? 'lider' : 'meus');
    const card = (href, emoji, titulo, sub) =>
      '<a class="qcard area-card" href="' + esc(href) + '"><span class="area-card-emoji" aria-hidden="true">' + emoji + '</span><strong>' + esc(titulo) + '</strong><small>' + esc(sub) + '</small></a>';
    return '<section class="area-secao" aria-labelledby="area-locatarios"><h2 class="area-secao-titulo" id="area-locatarios">Locatários</h2><div class="area-grade">' +
      card(pagina + '/enviar-link', '🔗', 'Enviar link', 'Pedido de locação pelo zap') +
      card(pagina, '🗝️', 'Novo locatário', 'Lista, ficha e atendimento') + '</div></section>';
  };
  // Minha Casa, Minha Vida (29/12/2026): último cartão da "Minha rotina" de todo cadastro. ?de= diz para qual área a página volta.
  UI.cartaoMinhaCasa = () => {
    const codigo = /[/]dashboard[/]([a-z0-9]+)[/]/.exec(location.pathname)?.[1];
    if (!codigo) return '';
    const comprador = codigo === 'compradores' && /^c[/](CMP-\d+)[/]/.exec(LS.rota())?.[1];
    return '<a class="qcard area-card" href="' + esc(LS.raiz + 'app/minha-casa-minha-vida/index.html?de=' + codigo + (comprador ? ':' + comprador : '')) +
      '"><span class="area-card-emoji" aria-hidden="true">🏠</span><strong>MINHA CASA, MINHA VIDA</strong><small>Abrir</small></a>';
  };
  // 5º item (opcional): { act } troca a ação do clique; { fim: true } leva o cartão para a seção própria no fim da página (Suporte).
  // Cadastro ainda não aprovado (rota acompanhar/acompanhamento): o cartão vira "Ver cadastro" e abre a ficha (#/ver-cadastro).
  UI.areaTrabalho = ({ usuario, cargo, aviso = '', conteudo = '', cadastro = 'acompanhar', rotulo = 'Acompanhar cadastro', extras = [], antes = [], mensagens = true, negocios = [], sinosNegocios = {} }) => {
    const verFicha = ['acompanhar', 'acompanhamento'].includes(cadastro);
    const atalhos = [
      ...antes,
      ...(cadastro ? [[verFicha ? 'ver-cadastro' : cadastro, verFicha ? 'Ver cadastro' : rotulo, '📋']] : []),
      ...(mensagens ? [['mensagens', 'Minhas mensagens', '💬']] : []),
      ...extras
    ];
    const noFim = atalhos.filter(item => item[4]?.fim);
    const noInicio = negocios.length ? atalhos.filter(ehMensagens) : [];
    const cards = atalhos.filter(item => !item[4]?.fim && !noInicio.includes(item)).map(cartaoArea).join('');
    const suporte = UI.areaSecao({ id: 'area-suporte', titulo: 'Suporte', itens: noFim });
    // Captação de imóveis é atalho de corretores e líderes de venda apenas.
    const captacao = /[/]dashboard[/](corretores|lideres)[/]/.test(location.pathname)
      ? '<section class="area-secao" aria-labelledby="area-captacao"><h2 class="area-secao-titulo" id="area-captacao">Captação de imóveis</h2><div class="area-grade">' +
        '<a class="qcard area-card" href="' + esc(LS.raiz + 'app/dashboard/lojas/index.html') + '"><span class="area-card-emoji" aria-hidden="true">🏘️</span><strong>Minhas captações</strong><small>Ver o que captei</small></a></div></section>'
      : '';
    return '<main class="site area-conteudo area-trabalho-pessoal">' +
      '<section class="area-hero" aria-labelledby="area-titulo"><p class="kicker">' + esc(cargo) + '</p>' +
      '<h1 id="area-titulo">Área de trabalho</h1><p>Olá, ' + esc(usuario) + '.</p></section>' +
      aviso +
      secaoNegocios(negocios, sinosNegocios, noInicio) +
      captacao +
      '<section class="area-secao" aria-labelledby="area-rotina"><h2 class="area-secao-titulo" id="area-rotina">Minha rotina</h2>' +
      '<div class="area-grade rotina">' + cards + UI.rotinaCards() + UI.cartaoMinhaCasa() + '</div></section>' +
      UI.areaVisitas() +
      (negocios.includes('compradores') ? '' : UI.areaCompradores()) +
      conteudo +
      suporte + '</main>';
  };
  // Compradores (job v11, 20/12/2026): "Convidar comprador" e "Quero lembrar" na área de trabalho de todas as roles.
  // Corretores e Líderes têm o cartão Compradores em Clientes e negócios: neles, os botões ficam dentro dele (29/12/2026);
  // o primeiro é o "Grid de compradores" (os dele, no corretor; os da equipe, no líder). O convite leva o código de quem convidou (?por=modulo:REG).
  UI.areaCompradores = () => {
    const codigo = /[/]dashboard[/]([a-z0-9]+)[/]/.exec(location.pathname)?.[1] || '';
    const modulo = LS.modulos?.obter(codigo);
    if (!modulo) return '';
    const reg = (LS.store(modulo.ns).ler('sessao', {}) || {}).reg || '';
    const pagina = LS.raiz + 'app/dashboard/compradores/index.html#/';
    const card = (href, emoji, titulo, sub) =>
      '<a class="qcard area-card" href="' + esc(href) + '"><span class="area-card-emoji" aria-hidden="true">' + emoji + '</span><strong>' +
      esc(titulo) + '</strong><small>' + esc(sub) + '</small></a>';
    const por = reg ? '?por=' + encodeURIComponent(codigo + ':' + reg) : '';
    const cards = [
      card(pagina + 'link' + por, '🔗', 'Convidar comprador', 'Enviar o link pelo zap'),
      card(pagina + 'lembrar' + por, '⏰', 'Quero lembrar', 'Data para iniciar com o comprador')
    ];
    const grid = { corretores: 'meus', lideres: 'lider' }[codigo];
    if (grid) cards.unshift(card(pagina + grid, '👥', 'Grid de compradores', 'Lista, zap, imóveis compatíveis...'));
    return '<section class="area-secao" aria-labelledby="area-compradores"><h2 class="area-secao-titulo" id="area-compradores">Compradores</h2>' +
      '<div class="area-grade">' + cards.join('') + '</div></section>';
  };

  // Quem criou a conta mas ainda não enviou o cadastro (só o Básico feito) também tem Área de trabalho, com Minha rotina e o
  // atalho "Continuar cadastro" (19/12/2026). O LS.render chama esta função; devolve '' quando não é o caso.
  const TELAS_PROPRIAS = /correc|corrigir|recus|acompanhar|enviado|ver-cadastro|mensagens|meus-dados|resumo|perfil-enviado/;
  UI.areaDoBasico = (app, html, rota) => {
    if (rota !== 'area' || html.includes('area-trabalho-pessoal') || !html.includes('class="card form"')) return '';
    const modulo = app.modulo;
    if (!modulo?.ns || TELAS_PROPRIAS.test(app.tela?.().id || '')) return '';
    const sessao = LS.store(modulo.ns).ler('sessao', {}) || {};
    if (!sessao.email) return '';
    const SINGULAR = { corretores: 'Corretor', administradoras: 'Administradora de imóveis', escreventes: 'Escrevente de cartório', despachantes: 'Despachante imobiliário' };
    const papel = LS.contaCadastro?.papeis?.[modulo.codigo] || SINGULAR[modulo.codigo] || modulo.nome;
    const nome = LS.contaCadastro?.atual?.()?.nome || sessao.email;
    app._tela = { id: 'area', nome: 'Área de trabalho' };
    const andamento = LS.preenchimento?.atual?.(modulo.codigo);
    const naoLidas = andamento ? window.ApiTodasMensagens?.naoLidas(modulo.codigo, andamento.id) || 0 : 0;
    return (
      '<div class="principal cheia">' +
      UI.topo({
        titulo: 'Área de trabalho · ' + papel,
        trilha: 'Início · Área de trabalho',
        conta: UI.menuConta({ nome, papel, avisos: naoLidas, itens: [
          { act: 'ir', extra: 'data-v="cadastro"', icone: 'ficha', rotulo: 'Continuar cadastro' },
          ...(andamento && window.ApiTodasMensagens ? [UI.itemNotificacoes(naoLidas, rota, 'todas-mensagens')] : [])
        ] })
      }) +
      UI.areaTrabalho({
        usuario: nome,
        cargo: papel,
        cadastro: 'cadastro',
        rotulo: 'Continuar cadastro',
        mensagens: false,
        extras: andamento || sessao.reg ? UI.cartoesSuporte(modulo.codigo, andamento?.id || sessao.reg) : [],
        aviso: '<div class="card form"><button type="button" class="btn azul" data-act="ir" data-v="cadastro">Continuar meu cadastro</button></div>'
      }) +
      '</div>'
    );
  };

  // ---------- Ver cadastro: a ficha do próprio cadastro, só para consulta (17/12/2026) ----------
  // blocos: [{ titulo, campos }] ou as etapas do módulo (secoes → campos; seções de sugestão ficam de fora).
  UI.blocosFicha = (etapas, d) =>
    etapas
      .map((e, i) =>
        UI.resumoBloco({
          i,
          total: etapas.length,
          titulo: e.titulo,
          d,
          editar: false,
          campos: (e.campos || e.secoes.filter(sec => !sec.sugestao).flatMap(sec => sec.campos)).filter(f => LS.campos.visivel(f, d) && f.tipo !== 'info')
        })
      )
      .join('');
  // Volta para a área de trabalho no fim de Meus dados e de Ver cadastro (22/12/2026).
  UI.voltarArea = () => '<p class="linha"><button type="button" class="btn contorno" data-act="ir" data-v="area">← Área de trabalho</button></p>';
  // atalhos (26/12/2026, todas as roles): D.ATALHOS do módulo. { ico, txt, secao: slug da etapa } desce até o bloco;
  // { ico, txt, v } abre a rota; { ico, txt, act } chama a ação do módulo. Etapa que não está em `corpo` fica sem atalho.
  UI.atalhosFicha = ({ atalhos, etapas = [], corpo }) => {
    const botao = a => {
      const i = etapas.findIndex(e => e.slug === a.secao);
      if (a.secao && !corpo.includes('id="rs-bloco-' + i + '"')) return '';
      const acao = a.secao ? 'data-act="ficha-secao" data-v="' + i : a.v ? 'data-act="ir" data-v="' + esc(a.v) : 'data-act="' + esc(a.act);
      return '<button type="button" class="gb" ' + acao + '"><span aria-hidden="true">' + a.ico + '</span>' + esc(a.txt) + '</button>';
    };
    const botoes = atalhos.map(botao).join('');
    return botoes && '<nav class="fc-acoes" aria-label="Atalhos do cadastro"><span>Atalhos:</span>' + botoes + '</nav>';
  };
  LS.acao('ficha-secao', el => document.getElementById('rs-bloco-' + el.dataset.v)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  UI.fichaCadastro = ({ codigo, corpo, titulo = 'Meu cadastro', texto = 'Dados que você enviou, só para consulta. Para alterar, fale com o suporte.', atalhos = [], etapas = [] }) =>
    '<div class="card form ficha-cadastro"><div class="form-top"><div><h2>' + esc(titulo) + '</h2><p>' + esc(texto) + '</p></div><span class="pill">' + esc(codigo) + '</span></div>' + UI.atalhosFicha({ atalhos, etapas, corpo }) + corpo + '</div>' + UI.voltarArea();

  // ---------- links de convite (?ref=CODIGO) de quem pode convidar (ROLES-E-INTEGRACOES §3.3) ----------
  // Mostra só os módulos que o código pode convidar. O link leva apenas o código, nunca o nome de quem convida.
  // bloqueios (opcional): { <módulo>: 'motivo' } para o convite que a pessoa não pode mandar agora; o clique em Copiar explica.
  UI.linksConvite = (codigo, { titulo = 'MEUS LINKS DE CONVITE', bloqueios = {} } = {}) => {
    const c = LS.convite.normalizar(codigo);
    const mods = LS.modulos.lista.filter(m => LS.roles.podeConvidar(c, m.codigo));
    if (!c || !mods.length) return '';
    return (
      '<div class="gpad"><div class="gpad-t">' +
      esc(titulo) +
      ' · CÓDIGO ' +
      esc(c) +
      '</div><div class="tabwrap"><table class="gadv"><thead><tr>' +
      '<th>Cadastro</th><th>Link de convite</th><th>Ações</th></tr></thead><tbody>' +
      mods
        .map(m => {
          const link = LS.convite.link(c, m.codigo);
          return (
            '<tr>' +
            UI.cel('<span class="nm">' + esc(m.nome) + '</span>', 'quem abrir já chega com o seu código') +
            '<td><small class="quebra-tudo">' +
            esc(link) +
            '</small></td><td class="acoes">' +
            UI.gb({ ico: '🔗', txt: 'Copiar', act: 'copiar-link', id: link, aviso: true, motivo: bloqueios[m.codigo] || '' }) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>'
    );
  };
  LS.acao('copiar-link', el => {
    const link = el.dataset.id || '';
    const ok = () => LS.toast('Link copiado. Envie pelo WhatsApp ou e-mail.');
    try {
      navigator.clipboard.writeText(link).then(ok, () => LS.modal({ titulo: 'Link de convite', corpo: '<p class="mp">' + esc(link) + '</p>' }));
    } catch (e) {
      LS.modal({ titulo: 'Link de convite', corpo: '<p class="mp">' + esc(link) + '</p>' });
    }
  });

  // ---------- tutorial do módulo (mesmo pop-up em todos os módulos) ----------
  // O texto pode ser editado por qualquer perfil: o que for salvo fica no navegador e vale para os próximos acessos.
  let tutorialAtual = null;
  const tutorialChave = () => 'ls-tutorial-v1:' + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
  const tutorialSalvo = (chave, padrao) => {
    try {
      const salvo = JSON.parse(localStorage.getItem(chave));
      return Array.isArray(salvo) && salvo.length ? salvo : padrao;
    } catch (e) {
      return padrao;
    }
  };
  const tutorialTexto = secoes => secoes.map(s => s.titulo + '\n' + (s.itens || []).map(t => '- ' + t).join('\n')).join('\n\n');
  const tutorialSecoes = texto =>
    String(texto || '')
      .split(/\n\s*\n/)
      .map(bloco => {
        const linhas = bloco
          .split('\n')
          .map(l => l.trim())
          .filter(Boolean);
        if (!linhas.length) return null;
        const titulo = linhas.find(l => !l.startsWith('-')) || '';
        const itens = linhas.filter(l => l.startsWith('-')).map(l => l.replace(/^-\s*/, ''));
        return titulo ? { titulo, itens } : null;
      })
      .filter(Boolean);

  function desenharTutorial(modo = 'ver', rascunho = '') {
    const { titulo, subtitulo, abas = [], ativa = 0, secoes } = tutorialAtual;
    const m = document.getElementById('modal');
    m.className = 'modal-tut';
    const corpo =
      modo === 'editar'
        ? '<div class="tut-cx"><p class="mp">Uma seção por bloco: o título na primeira linha e cada item em uma linha começando com "-".</p>' +
          '<textarea id="tut-texto" aria-label="Conteúdo do tutorial">' +
          esc(rascunho) +
          '</textarea></div>'
        : '<div class="tut-corpo">' +
          secoes
            .map(
              (s, i) =>
                '<section><h3>' +
                (i + 1) +
                ') ' +
                esc(s.titulo) +
                '</h3><ul>' +
                (s.itens || []).map(t => '<li>' + esc(t) + '</li>').join('') +
                '</ul></section>'
            )
            .join('') +
          '</div>';
    const botoes =
      modo === 'editar'
        ? '<button class="btn contorno grande" data-act="tut-cancelar">Cancelar</button><button class="btn azul grande" data-act="tut-salvar">Salvar</button>'
        : '<button class="tut-editar" data-act="tut-editar">Editar texto</button><button class="btn azul grande" data-act="mfechar">Entendi, fechar</button>';
    m.innerHTML =
      '<div class="mfundo" data-act="mfechar"></div><div class="tut" role="dialog" aria-label="' + esc(titulo + ' · ' + subtitulo) + '"><div class="tut-top"><img src="' +
      LS.asset('logo-h.png') +
      '" alt="Love Sale – Rede de Negócios Imobiliários"><div class="tut-tit"><b>' + esc(titulo) + '</b><small>' +
      esc(subtitulo) +
      '</small></div>' + LS.botaoFechar({ cls: 'tut-x' }) + '</div>' +
      (abas.length
        ? '<div class="tc-abas tc-abas-tut" role="tablist">' +
          abas
            .map((a, i) => '<button role="tab" class="' + (i === ativa ? 'on' : '') + '" data-act="tut-aba" data-i="' + i + '">' + esc(a) + '</button>')
            .join('') +
          '</div>'
        : '') +
      corpo +
      '<div class="tut-bts">' +
      botoes +
      '</div><div class="tut-pe">' +
      I.coracao +
      ' Rede Love Sale · tratando você com respeito e carinho</div></div>';
    m.hidden = false;
    if (modo === 'editar') document.getElementById('tut-texto').focus();
  }

  UI.tutorial = args => {
    // chave: guarda o texto editado de um tutorial quando a página tem mais de um (módulos da ADM).
    // Sem chave, vale o tutorial da tela aberta (lib/kit/ls-tutoriais.js); nas telas do cadastro, o do módulo.
    const daTela = args.chave ? null : UI.tutorialDaTela?.();
    tutorialAtual = { titulo: 'TUTORIAL DO MÓDULO', chave: tutorialChave(), ...args, ...daTela };
    tutorialAtual.secoes = tutorialSalvo(tutorialAtual.chave, tutorialAtual.secoes);
    desenharTutorial('ver');
  };
  // Abas do tutorial (variante do Design Kit): o clique marca a aba escolhida.
  LS.acao('tut-aba', el => {
    tutorialAtual.ativa = Number(el.dataset.i) || 0;
    desenharTutorial('ver');
  });
  LS.acao('tut-editar', () => desenharTutorial('editar', tutorialTexto(tutorialAtual.secoes)));
  LS.acao('tut-cancelar', () => desenharTutorial('ver'));
  LS.acao('tut-salvar', () => {
    const campo = document.getElementById('tut-texto');
    const secoes = tutorialSecoes(campo.value);
    if (!secoes.length) return LS.toast('Escreva pelo menos um título de seção.');
    try {
      localStorage.setItem(tutorialAtual.chave, JSON.stringify(secoes));
    } catch (e) {
      return LS.toast('Não foi possível salvar neste navegador.');
    }
    tutorialAtual.secoes = secoes;
    desenharTutorial('ver');
    LS.toast('Tutorial salvo.');
  });
})();
