/* Minha Casa, Minha Vida: tela das 10 perguntas (#/) e as respostas (#/pergunta-1 a #/pergunta-10). Só leitura. */
(() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const esc = LS.esc;
  const Texto = window.MinhaCasaTexto;
  const NOME = 'Minha Casa, Minha Vida';

  const svg = desenho => '<svg viewBox="0 0 24 24" aria-hidden="true">' + desenho + '</svg>';
  const ICONES = {
    pessoa: LS.icones.pessoa,
    dinheiro: LS.icones.dinheiro,
    documento: LS.icones.documento,
    certo: LS.icones.certo,
    alerta: LS.icones.alerta,
    lampada: svg('<path d="M9 17h6M10 21h4"/><path d="M9 17c0-2.5-3-3.8-3-8a6 6 0 0 1 12 0c0 4.2-3 5.5-3 8"/>'),
    casa: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
    relogio: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    direita: svg('<path d="M5 12h14m-6-6 6 6-6 6"/>'),
    mais: svg('<path d="M12 5v14M5 12h14"/>'),
    erro: svg('<path d="m6 6 12 12M18 6 6 18"/>')
  };

  const negrito = texto => esc(texto).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const icone = (nome, classe = '') => '<span class="mcmv-icone ' + classe + '" aria-hidden="true">' + ICONES[nome] + '</span>';

  // ---------- tabelas ----------
  // Os role mantêm a leitura de tabela no celular, onde cada linha vira um cartão.
  const CELULA = {
    juros: [texto => '<b>' + esc(texto) + '</b>', texto => '<b class="mcmv-cotista">' + esc(texto) + '</b>',
      texto => '<b class="mcmv-nao-cotista">' + esc(texto) + '</b>'],
    exemplo: [texto => '<b>' + esc(texto) + '</b>', esc, texto => '<span class="tag">' + esc(texto) + '</span>'],
    renda: [texto => '<b>' + esc(texto) + '</b>', esc, esc]
  };
  const linhaFonte = ([fonte, informa, endereco, naoOficial]) => [
    '<b>' + esc(fonte) + '</b>' + (naoOficial ? ' <span class="selo s-cinza">não oficial</span>' : ''),
    esc(informa),
    '<a class="btn contorno mcmv-abrir" data-balao="abrir-fonte" href="' + esc(endereco) + '" target="_blank" rel="noopener noreferrer"' +
      ' aria-label="Abrir ' + esc(fonte + ': ' + informa) + ' (abre em outra aba)">Abrir</a>'
  ];
  function tabela({ variante, colunas, linhas }) {
    const celulas = variante === 'fontes' ? linhaFonte : linha => linha.map((texto, i) => CELULA[variante][i](texto));
    const corpo = linhas.map(linha => '<tr role="row">' + celulas(linha).map((html, i) =>
      '<td role="cell" data-coluna="' + esc(colunas[i]) + '"><div>' + html + '</div></td>').join('') + '</tr>').join('');
    return '<div class="mcmv-tabela ' + variante + '"><table role="table"><thead role="rowgroup"><tr role="row">' +
      colunas.map(coluna => '<th role="columnheader" scope="col">' + esc(coluna) + '</th>').join('') +
      '</tr></thead><tbody role="rowgroup">' + corpo + '</tbody></table></div>';
  }

  // ---------- blocos das respostas ----------
  const BLOCOS = {
    texto: ({ texto }) => '<p class="mcmv-texto">' + negrito(texto) + '</p>',
    aviso: ({ texto, tom, grande, icone: nome }) => '<div class="aviso mcmv-aviso' + (tom === 'amarelo' ? '' : ' azulbox') + (grande ? ' grande' : '') + '">' +
      icone(nome, nome) + '<p>' + negrito(texto) + '</p></div>',
    comparar: ({ itens }) => '<ul class="mcmv-comparar">' + itens.map(([nome, hoje, depois]) =>
      '<li><b class="mcmv-comparar-nome">' + esc(nome) + '</b>' +
      '<span class="mcmv-valor"><small>Hoje</small> <b>' + esc(hoje) + '</b></span>' + icone('direita') +
      '<span class="mcmv-valor depois"><small>2027</small> <b>' + esc(depois) + '</b></span></li>').join('') + '</ul>',
    faixas: ({ itens }) => '<div class="mcmv-faixas">' + itens.map(faixa =>
      '<section class="mcmv-faixa"><h3>' + esc(faixa.nome) + '</h3><dl>' +
      '<div><dt>Renda da família por mês</dt><dd class="mcmv-renda">' + esc(faixa.renda) + '</dd></div>' +
      '<div><dt>Imóvel de até</dt><dd>' + esc(faixa.imovel) + '</dd></div>' +
      '<div class="mcmv-subsidio"><dt>Subsídio</dt><dd><span class="selo ' + (faixa.subsidio === 'Não' ? 's-cinza' : 's-verde') + '">' +
      esc(faixa.subsidio) + '</span></dd></div></dl></section>').join('') + '</div>',
    tabela,
    cartoes: ({ itens }) => '<div class="mcmv-cartoes">' + itens.map(([nome, titulo, texto]) =>
      '<section class="mcmv-cartao">' + icone(nome) + '<div><h3>' + esc(titulo) + '</h3><p>' + esc(texto) + '</p></div></section>').join('') + '</div>',
    passos: ({ itens }) => '<ol class="mcmv-passos">' + itens.map((texto, i) =>
      '<li><span class="mcmv-numero" aria-hidden="true">' + (i + 1) + '</span><p>' + esc(texto) + '</p></li>').join('') + '</ol>',
    lista: ({ icone: nome, itens }) => '<ul class="mcmv-lista">' + itens.map(texto =>
      '<li>' + icone(nome, nome) + '<p>' + negrito(texto) + '</p></li>').join('') + '</ul>',
    secao: ({ titulo, blocos }) => '<section class="mcmv-secao"><h3>' + esc(titulo) + '</h3>' + desenhar(blocos) + '</section>'
  };
  const desenhar = blocos => blocos.map(bloco => BLOCOS[bloco.tipo](bloco)).join('');

  // ---------- telas ----------
  // Número da pergunta aberta; 0 = tela das perguntas (vale também para endereço que não existe).
  function perguntaAberta() {
    const numero = Number(/^pergunta-(\d+)$/.exec(LS.rota())?.[1]);
    return Texto.perguntas[numero - 1] ? numero : 0;
  }
  const area = () => window.ApiMinhaCasa.voltarPara(location.search);
  const saida = () => '<a class="btn contorno" data-balao="voltar-area" href="' + esc(area()) + '">Voltar para minha área de serviço</a>';

  const telaPerguntas = () =>
    '<h2 class="mcmv-titulo" tabindex="-1">' + esc(Texto.titulo) + '</h2><p class="mcmv-mensagem">' + esc(Texto.mensagem) + '</p>' +
    '<div class="mcmv-perguntas">' + Texto.perguntas.map(({ titulo }, i) =>
      '<button type="button" class="mcmv-pergunta" data-act="ir" data-v="pergunta-' + (i + 1) + '">' +
      '<span class="mcmv-numero">' + (i + 1) + '</span> <span>' + esc(titulo) + '</span></button>').join('') + '</div>' +
    '<div class="mcmv-saida">' + saida() + '</div>';

  const telaResposta = numero => {
    const { titulo, blocos } = Texto.perguntas[numero - 1];
    return '<h2 class="mcmv-faixa-titulo" tabindex="-1"><span class="mcmv-numero">' + numero + '</span> <span>' + esc(titulo) + '</span></h2>' +
      desenhar(blocos) +
      '<div class="mcmv-saida"><button type="button" class="btn contorno" data-act="mcmv-perguntas">Voltar às perguntas</button>' + saida() + '</div>';
  };

  LS.app = {
    tela: () => {
      const numero = perguntaAberta();
      return numero ? { id: 'pergunta-' + numero, nome: NOME + ' · Pergunta ' + numero } : { id: 'perguntas', nome: NOME };
    },
    render: () => {
      const numero = perguntaAberta();
      return '<div class="principal cheia">' +
        UI.topo({ titulo: Texto.titulo, trilha: NOME + (numero ? ' › Pergunta ' + numero : ''), voltar: numero ? '#/' : area() }) +
        '<main class="site mcmv"><article class="card mcmv-folha">' + (numero ? telaResposta(numero) : telaPerguntas()) + '</article></main></div>';
    }
  };

  // ---------- ações ----------
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('mcmv-perguntas', () => LS.ir(''));
  LS.acao('tutorial', () => {
    const numero = perguntaAberta();
    const sair = 'Use Voltar às perguntas para escolher outra ou Voltar para minha área de serviço para sair.';
    const inicio = numero ? (numero === Texto.perguntas.length ? 'Clique em Abrir para ver a fonte em outra aba. ' : 'Leia a resposta nesta tela. ')
      : 'Escolha uma das ' + Texto.perguntas.length + ' perguntas para ler a resposta. ';
    UI.tutorial({
      subtitulo: NOME,
      chave: 'ls-tutorial-minha-casa-' + (numero || 'perguntas'),
      secoes: [{ titulo: 'Como usar', itens: [inicio + sair] }]
    });
  });

  LS.render();
  // Ao trocar de tela, o teclado e o leitor de tela começam pelo título da tela nova.
  window.addEventListener('hashchange', () => document.querySelector('.mcmv h2')?.focus({ preventScroll: true }));
})();
