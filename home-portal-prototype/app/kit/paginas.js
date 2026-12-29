/* Design Kit · mapa das páginas e regras do design (22/12/2026).
   Só o que é DESIGN mora aqui. Guias, documentos e planilhas ficam em guias-armando.js.
   Peça nova: crie a seção em index.html (sec('id', ...)) e ponha o id em `secoes` da página certa. O teste
   tests/paginas-kit.test.cjs falha se uma seção ficar sem página.
   Regra nova: uma frase em `regras`. A página "Regras do design" junta todas, com botão de copiar, prontas para o AGENTS.md. */
window.PaginasKit = (() => {
  'use strict';

  const PAGINAS = [
    {
      id: 'fundamentos',
      ico: '🎨',
      nome: 'Cores, letras e medidas',
      desc: 'A base de tudo: cores, Poppins, cantos, sombras e larguras de tela.',
      secoes: [['cores', 'Cores'], ['tipografia', 'Tipografia'], ['raios', 'Cantos (raios)'], ['sombras', 'Sombras'], ['breakpoints', 'Larguras de tela']],
      regras: [
        'Cor, letra, canto e sombra saem dos tokens `--ls-*` de `styles/kit/tokens.css`. Nunca escreva o código da cor.',
        'A fonte é Poppins (`--ls-fonte`), com os pesos 400, 500, 600, 700 e 800.',
        'Token novo só se acrescenta. Nunca renomeie token nem classe do kit.'
      ]
    },
    {
      id: 'marca',
      ico: '❤️',
      nome: 'Marca, cabeçalho e Home',
      desc: 'Topo das telas, faixa azul e vermelha, Home institucional, logos e imagens.',
      secoes: [['cabecalho', 'Cabeçalho e faixa'], ['home', 'Home'], ['media-kit', 'Logos e imagens']],
      regras: [
        'Toda tela usa `LS.ui.topo`, com o link ← Voltar e o coração do tutorial. O Voltar vai para a tela anterior, uma por vez, até a Home; não passe `voltar`.',
        'O Voltar nunca reabre formulário já salvo nem mensagem padrão: use `LS.concluirTelas` ao salvar e `LS.telasDePassagem` para a mensagem aberta como tela.',
        'O tutorial explica a tela aberta. Tela nova da área de trabalho ganha o texto dela em `lib/kit/ls-tutoriais.js`; sem texto, abre em branco.',
        'Imagem fica em `public/assets/` e entra por `LS.asset`. Nunca em base64.'
      ]
    },
    {
      id: 'botoes-avisos',
      ico: '🔘',
      nome: 'Botões, selos e avisos',
      desc: 'Os botões e suas cores, os selos de situação e os avisos na tela.',
      secoes: [['botoes', 'Botões'], ['menu-botao', 'Botão com menu'], ['utilitarios', 'Botões utilitários'], ['selos', 'Selos'], ['status', 'Status e avisos']],
      guias: ['usar-utilitarios', 'baloes', 'testes', 'contas-demo'],
      regras: [
        'Vermelho é a ação principal do usuário; azul, ação da ADM; verde, aprovar ou concluir; contorno, sair ou ação secundária.',
        'Se o cargo nunca pode usar o botão, não mostre. Se pode, mas ainda não é a hora, mostre e explique o motivo no clique.',
        'Os botões utilitários (Preencher, Reiniciar, Quem sou eu, Testes e Editar balões) são obrigatórios em todo módulo e são sempre os da pasta `prototipo/`. Nunca faça outro parecido.',
        'O Quem sou eu fica sempre visível, em todas as telas. Nunca esconda nem cubra.'
      ]
    },
    {
      id: 'pop-ups',
      ico: '🪟',
      nome: 'Pop-ups, cartas e avisos rápidos',
      desc: 'O pop-up único, onde fica cada botão, o [X], as cartas e as confirmações.',
      secoes: [['popups', 'Pop-up padrão'], ['popups-tipos', 'Todos os pop-ups'], ['cartas', 'Cartas e mensagens']],
      guias: ['mensagens-padrao', 'mensagem-topicos', 'termos'],
      regras: [
        'Todo pop-up usa `LS.modal`. Nunca use `<dialog>`, `alert` ou `confirm`, nem monte a caixa à mão.',
        'Pop-up com dois botões ou mais: sair (Cancelar, Fechar, Voltar) fica à ESQUERDA; confirmar (Enviar, Aprovar, Salvar, Continuar) fica à DIREITA. O `LS.modal` já separa sozinho.',
        'O botão de sair é sempre branco com contorno azul (`contorno`). Vermelho, azul e verde são só para confirmar.',
        'O [X] é sempre o de `LS.botaoFechar`: quadrado de 36 px, cinza claro, no canto de cima à direita.',
        'Ação que não se desfaz pede confirmação com `LS.confirmar`.'
      ]
    },
    {
      id: 'login-entrada',
      ico: '🔑',
      nome: 'Login e entrada',
      desc: 'Tela de login do portal, boas-vindas, criação da conta e senha master da ADM.',
      secoes: [['login-portal', 'Login do portal'], ['entrada', 'Boas-vindas, criar conta e entrar'], ['senha-master', 'Senha master da ADM']],
      guias: ['login-padrao', 'codigo-inicio'],
      regras: ['O login é um só: `LS.ui.loginPortal`. A entrada dos cadastros usa `LS.ui.boasVindas` e `LS.ui.criarConta`.',
        'Área protegida da ADM pede a senha com `LS.ui.senhaMaster`. Não desenhe outro cartão de senha.']
    },
    {
      id: 'formularios',
      ico: '📝',
      nome: 'Formulários e etapas',
      desc: 'Campos, escolhas, erros, progresso das etapas e campos especiais.',
      secoes: [['form', 'Formulário da etapa'], ['campos-22-12', 'Opções dos campos'], ['progresso', 'Progresso do cadastro'], ['pecas-modulos', 'Campos e tabelas especiais']],
      guias: ['cadastro-basico', 'cidades-bairros'],
      regras: [
        'Campo se declara em dados e o kit desenha (`LS.campos`). Erro é contorno vermelho e uma frase curta embaixo.',
        'Cidade e bairro são lista com busca, com várias escolhas.',
        'A pessoa faz o cadastro completo de uma vez.'
      ]
    },
    {
      id: 'resumo-correcao',
      ico: '✅',
      nome: 'Resumo, correção e situação',
      desc: 'O fim do cadastro: conferir, enviar, corrigir e acompanhar.',
      secoes: [['resumo-cadastro', 'Resumo e envio'], ['resumo', 'Blocos do resumo'], ['correcao', 'Correção focada'], ['correcao-fluxo', 'Peças da correção'], ['espera', 'Situação do cadastro']],
      guias: ['conclusao-cadastro', 'ver-cadastro', 'termos'],
      regras: [
        'O resumo abre com o título "Confira seus dados e envie seu cadastro abaixo", sem subtítulo nem botão no topo.',
        'Os termos ficam no fim do resumo. O que já foi aceito vem marcado, mas pode ser desmarcado.'
      ]
    },
    {
      id: 'area-trabalho',
      ico: '💬',
      nome: 'Área de trabalho e mensagens',
      desc: 'A área da pessoa, o menu da conta, o chat e o suporte.',
      secoes: [['area', 'Área de trabalho e menu'], ['chat-contatos', 'Chat: contatos'], ['chat-consultas', 'Chat: consultas'], ['chat-conversa', 'Chat: conversa'],
        ['chat-cores', 'Chat: cores'], ['suporte-tela', 'Suporte']],
      guias: ['mensagens-chat', 'todas-mensagens', 'suporte-area'],
      regras: [
        'A área de trabalho é igual em todas as roles (`LS.ui.areaTrabalho`), com o botão MINHAS MENSAGENS.',
        'As mensagens usam o chat de `UI.mensagensDaRole`. A ADM só lê e não vê conversa entre duas pessoas.'
      ]
    },
    {
      id: 'grid-adm',
      ico: '🗂️',
      nome: 'ADM e GRID',
      desc: 'Quadros, GRID com Mais..., ficha e as outras peças da ADM.',
      secoes: [['grade-unica', 'GRID único'], ['mais-acoes', 'Botão Mais...'], ['adm', 'Quadros da ADM'], ['links-adm', 'Links embaixo da logo'], ['menu-modulo', 'Menu do módulo'], ['pecas-adm', 'Ficha e outras peças']],
      guias: ['grade', 'menu-adm', 'regras-botoes'],
      regras: [
        'Quadro (botão grande) da ADM sai de `ADM.quadros` e tem sempre 136 × 120 px, com ícone de 64 px, igual aos botões de Captar Imóvel. Não crie outro tamanho.',
        'GRID na área do usuário (ex.: Compradores do líder e do corretor) usa `LS.ui.grade`: mesmos campos e mesmo desenho do `ADM.grade`.',
        'GRID na área do usuário fica sempre em tela cheia; com `LS.ui.grade` já é automático. O título não se repete: se a barra do alto já mostra o nome da tela, não passe `titulo`.',
        'O botão da grade que mostra o cadastro é `📂 Abrir` e leva para a ficha em página própria (`ADM.ficha` ou `LS.ui.ficha`), nunca para um pop-up. A ficha repete os botões da linha.',
        'GRID da ADM usa `ADM.grade` e `ADM.gbGrade`, sem pulso e sem cinza. O que não cabe na linha vai sozinho para Mais...',
        'O azul suave mostra o botão que o gestor já clicou. Abrir e Mais... têm cor fixa e nunca mudam.',
        'Regra de negócio fica em `lib/api/<módulo>.js`. A tela só desenha.'
      ]
    }
  ];

  const REGRAS_GERAIS = [
    'Antes de criar qualquer tela, procure a peça no Design Kit (`app/kit/index.html`). Se ela existe, use; não faça outra parecida.',
    'O documento ou PDF do Armando diz O QUE a tela tem: campos, textos, ordem e regras. O Design Kit diz COMO ela é. Se o desenho do PDF for diferente, siga o Design Kit.',
    'No início, faça só as telas de computador (1280, 1440 e 1920 px). Versão de celular só quando o Armando pedir.',
    'O visual muda no kit (`styles/kit/` e `lib/kit/`), nunca dentro de um módulo. Mudar uma peça do kit muda as telas de todos: avise antes o responsável pelo Design Kit.',
    'Peça de design que vai ser reusada precisa estar no Design Kit antes de ser entregue.',
    'Textos em português do Brasil, curtos e diretos. Dados de exemplo são sempre fictícios.'
  ];

  const paginaDa = secao => PAGINAS.find(p => p.secoes.some(([id]) => id === secao));
  // Texto pronto para colar no AGENTS.md.
  const regrasMarkdown = () => ['## Design Love Sale', '', ...REGRAS_GERAIS.map(r => '- ' + r),
    ...PAGINAS.flatMap(p => ['', '### ' + p.nome + ' (`app/kit/index.html?secao=' + p.id + '`)', '', ...p.regras.map(r => '- ' + r)])].join('\n');

  return Object.freeze({ lista: PAGINAS, REGRAS_GERAIS, paginaDa, regrasMarkdown, obter: id => PAGINAS.find(p => p.id === id) });
})();
