/* Compradores (job v11, 20/12/2026) · dados do módulo: campos das telas do comprador, mensagens, botões do grid e tutorial.
   Do primeiro contato (login rápido pelo WhatsApp) até o pedido de visita. Cada cadastro salvo já cai no grid da ADM
   (NOVOS COMPRADORES), que envia ao líder de vendas da cidade; o líder envia ao corretor.
   Fase 1: só na ADM. A área de serviço de quem indica compradores entra depois do OK do gestor.
   Regras em lib/api/compradores.js; validações em lib/validation/compradores.js. Dados fictícios. */
(() => {
  'use strict';

  const LS = window.LS;
  const MODULO = 'compradores';

  // ---------- opções (texto do Armando no job v11) ----------
  const INDICACAO_REDE = 'Indicação de alguém da rede';
  const INDICACAO_FORA = 'Indicação de fora da rede';
  const ORIGENS = ['Instagram', 'Facebook', 'TikTok', INDICACAO_REDE, INDICACAO_FORA, 'Google', 'Outro'];
  const ehIndicacao = d => d.origem === INDICACAO_REDE || d.origem === INDICACAO_FORA;
  const TIPOS_IMOVEL = [
    'Apartamento',
    'Casa',
    'Sobrado',
    'Casas sobrepostas',
    'Kitnet / Studio / Living',
    'Loja em shopping',
    'Loja de rua',
    'Terreno',
    'Galpão comercial / industrial'
  ];
  const COM_ANDAR = ['Apartamento', 'Kitnet / Studio / Living'];

  // ---------- termos (catalogados em lib/termos-cadastros.js · Controle de Termos) ----------
  const TEXTO_LGPD =
    'AUTORIZAÇÃO DE USO DE DADOS (LGPD)\n\n' +
    'Autorizo a Rede Love Sale a usar os meus dados só para me atender na compra do imóvel: contato pelo WhatsApp, e-mail ou ligação, ' +
    'busca de imóveis compatíveis e envio ao corretor e ao líder de vendas que vão me atender.\n\n' +
    'Cada corretor vê só os compradores dele. Posso pedir acesso, correção ou exclusão dos meus dados a qualquer momento ' +
    '(Lei 13.709/2018).\n\nTexto a confirmar pelo jurídico da rede. Texto fictício para demonstração da prévia.';
  const TEXTO_DECLARACAO =
    'DECLARAÇÃO\n\nDeclaro que as informações do meu perfil financeiro são verdadeiras e que vou avisar o meu corretor se alguma delas mudar.\n\n' +
    'Texto fictício para demonstração da prévia.';
  LS.termos.registrar(MODULO, 'lgpd', { titulo: 'Autorização de uso de dados (LGPD)', texto: TEXTO_LGPD });
  LS.termos.registrar(MODULO, 'declaracao', { titulo: 'Declaração do perfil financeiro', texto: TEXTO_DECLARACAO });
  const ROTULO_LGPD = 'Autorizo a Love Sale a usar meus dados para me atender (LGPD)';
  const ROTULO_DECLARACAO = 'Declaro que as informações são verdadeiras';

  // ---------- Tela 0 · Quero lembrar ----------
  const lembrar = {
    slug: 'lembrar',
    nome: 'Quero lembrar',
    titulo: 'Quero lembrar',
    sub: 'Escolha a data para iniciar os trabalhos com este comprador.',
    secoes: [
      {
        titulo: 'DATA PARA INICIAR',
        campos: [
          { id: 'lembrar_nome', l: 'Nome do comprador', tipo: 'texto', span: 2 },
          { id: 'lembrar_data', l: 'Iniciar trabalhos com esse comprador em', tipo: 'texto', mask: 'data', span: 1 },
          { id: 'lembrar_obs', l: 'Observações', tipo: 'area', linhas: 5, span: 3, req: false, ph: '5 linhas livres...' }
        ]
      }
    ]
  };

  // ---------- Tela 1 · Cadastro básico (10 campos) ----------
  const basico = {
    slug: 'basico',
    nome: 'Cadastro básico',
    titulo: 'Cadastro básico · quem é você',
    sub: 'Comece pelo cadastro básico. CONTINUAR salva e abre a próxima etapa.',
    secoes: [
      {
        titulo: 'QUEM É VOCÊ',
        campos: [
          { id: 'nome_completo', l: 'Nome completo', tipo: 'texto', span: 2 },
          {
            id: 'whatsapp',
            l: 'WhatsApp com DDD (é o seu login)',
            tipo: 'texto',
            mask: 'tel',
            span: 1,
            travado: true,
            dica: 'Automático · vem do login rápido.'
          },
          { id: 'email', l: 'E-mail', tipo: 'email', span: 2 },
          { id: 'cpf', l: 'CPF', tipo: 'texto', mask: 'cpf', span: 1, req: false, dica: 'Opcional agora.' },
          { id: 'cidade_compra', l: 'Cidade onde deseja comprar', tipo: 'texto', span: 2 },
          { id: 'origem', l: 'Como conheceu a Love Sale?', tipo: 'chips', opcoes: ORIGENS, span: 3 },
          { id: 'indicou_nome', l: 'Quem indicou? (nome)', tipo: 'texto', span: 2, se: ehIndicacao },
          { id: 'indicou_whatsapp', l: 'WhatsApp de quem indicou', tipo: 'texto', mask: 'tel', span: 1, se: ehIndicacao },
          { id: 'horario', l: 'Melhor horário para contato', tipo: 'chips', opcoes: ['Manhã', 'Tarde', 'Noite', 'Qualquer horário'], span: 3 },
          { id: 'atendimento', l: 'Prefere ser atendido por', tipo: 'chips', opcoes: ['WhatsApp', 'Ligação', 'E-mail'], span: 3 },
          {
            id: 'aceite_lgpd',
            l: ROTULO_LGPD,
            tipo: 'aceite',
            span: 3,
            html: LS.termos.rotulo(ROTULO_LGPD, MODULO, 'lgpd')
          }
        ]
      }
    ]
  };

  // ---------- Tela 2 · Imóvel desejado (18 campos) ----------
  const imovel = {
    slug: 'imovel',
    nome: 'Imóvel desejado',
    titulo: 'Cadastro do imóvel desejado',
    sub: 'CONTINUAR salva e abre a próxima etapa. Também abre pelo botão à esquerda.',
    secoes: [
      {
        titulo: 'O QUE VOCÊ PROCURA',
        campos: [
          { id: 'tipo_imovel', l: 'Tipo de imóvel', tipo: 'chips', opcoes: TIPOS_IMOVEL, span: 3 },
          {
            id: 'finalidade',
            l: 'Para que vai comprar?',
            tipo: 'chips',
            opcoes: ['Morar', 'Alugar mensal', 'Alugar final de semana', 'Reformar e vender', 'Outro'],
            span: 3
          },
          { id: 'nao_pode_faltar', l: 'O que não pode faltar no imóvel', tipo: 'area', linhas: 4, span: 3, ph: '4 linhas livres...' },
          { id: 'cidades_interesse', l: 'Cidades de interesse (até 3)', tipo: 'texto', span: 2, ph: 'Ex.: Santos, São Vicente', dica: 'Separe por vírgula.' },
          { id: 'bairros', l: 'Bairros preferidos (até 3 bairros)', tipo: 'texto', span: 2, req: false, ph: 'Ex.: Gonzaga, Embaré', dica: 'Separe por vírgula.' },
          { id: 'valor_de', l: 'Qual o valor de compra estimado? De', tipo: 'texto', mask: 'moeda', span: 1 },
          { id: 'valor_ate', l: 'Até', tipo: 'texto', mask: 'moeda', span: 1 },
          { id: 'dormitorios', l: 'Dormitórios', tipo: 'chips', opcoes: ['Sala living', '1', '2', '3', '4 ou mais'], span: 3 },
          { id: 'banheiros', l: 'Banheiros incluindo suítes', tipo: 'chips', opcoes: ['0', '1', '2', '3 ou mais'], span: 3 },
          { id: 'vagas', l: 'Vagas de garagem', tipo: 'chips', opcoes: ['0', '1', '2', '3 ou mais'], span: 3 },
          { id: 'area_minima', l: 'Área mínima interna do imóvel (m²)', tipo: 'texto', mask: 'num', span: 1, req: false },
          {
            id: 'andar',
            l: 'Andar (apartamento)',
            tipo: 'chips',
            opcoes: ['Somente térreo', 'Do 1º ao 3º andar', 'Do 4º ao 7º andar', 'Do 8º ao 10º andar', '11º andar ou acima'],
            span: 3,
            se: d => COM_ANDAR.includes(d.tipo_imovel)
          },
          { id: 'elevador', l: 'Precisa de elevador?', tipo: 'chips', opcoes: ['Sim', 'Não', 'Indiferente'], span: 3 },
          {
            id: 'lazer',
            l: 'Lazer desejado',
            tipo: 'multi',
            opcoes: ['Indiferente para mim', 'Piscina', 'Academia', 'Churrasqueira', 'Playground', 'Salão de festas', 'Quadra de esportes'],
            exclusivo: 'Indiferente para mim',
            span: 3
          },
          { id: 'estado', l: 'Estado do imóvel', tipo: 'chips', opcoes: ['Novo', 'Usado', 'Na planta', 'Para reformar', 'Indiferente'], span: 3 },
          { id: 'animais', l: 'Precisa aceitar animais?', tipo: 'chips', opcoes: ['Sim', 'Não'], span: 3 },
          {
            id: 'perto_de',
            l: 'Perto de',
            tipo: 'multi',
            opcoes: ['Indiferente', 'Praia', 'Escola', 'Transporte', 'Comércio', 'Hospital'],
            exclusivo: 'Indiferente',
            span: 3
          },
          { id: 'prazo', l: 'Prazo para comprar', tipo: 'chips', opcoes: ['Imediato', 'Até 3 meses', 'Até 6 meses', 'Até 1 ano'], span: 3 },
          { id: 'ja_viu', l: 'Já viu algum imóvel que gostou?', tipo: 'chips', opcoes: ['Não', 'Sim'], span: 1, inline: true },
          { id: 'ja_viu_obs', l: 'Qual? (1 linha)', tipo: 'texto', span: 2, se: d => d.ja_viu === 'Sim' }
        ]
      }
    ]
  };

  // ---------- Tela 3 · Perfil financeiro (8 campos) ----------
  const BEM_VEICULO = 'Veículo';
  const BEM_IMOVEL = 'Imóvel';
  const SIMULACAO_SIM = 'Sim';
  const financeiro = {
    slug: 'financeiro',
    nome: 'Perfil financeiro',
    titulo: 'Cadastro do perfil financeiro',
    sub: 'Como você vai pagar. CONTINUAR salva tudo.',
    secoes: [
      {
        titulo: 'COMO VAI PAGAR',
        campos: [
          {
            id: 'forma_pagamento',
            l: 'Forma de pagamento',
            tipo: 'chips',
            opcoes: ['À vista', 'Financiamento', 'Consórcio', 'Permuta', 'Love Repasse', 'Ainda não sei'],
            span: 3
          },
          { id: 'renda', l: 'Renda bruta mensal da família', tipo: 'texto', mask: 'moeda', span: 1 },
          { id: 'renda_obs', l: 'Quer explicar? (1 linha)', tipo: 'texto', span: 2, req: false },
          {
            id: 'tipo_trabalho',
            l: 'Tipo de trabalho',
            tipo: 'chips',
            opcoes: ['CLT', 'Servidor público', 'Autônomo / empresário', 'Aposentado', 'Outro'],
            span: 3
          },
          { id: 'entrada', l: 'Valor disponível para entrada', tipo: 'texto', mask: 'moeda', span: 1, dica: 'R$ 0,00 se não tem.' },
          { id: 'fgts', l: 'Saldo de FGTS', tipo: 'texto', mask: 'moeda', span: 1, dica: 'R$ 0,00 se não tem.' },
          {
            id: 'bem_troca',
            l: 'Tem imóvel ou veículo para dar como parte do pagamento?',
            tipo: 'chips',
            opcoes: ['Não', BEM_IMOVEL, BEM_VEICULO, 'Outro'],
            span: 3
          },
          { id: 'veiculo_valor', l: 'Valor do veículo', tipo: 'texto', mask: 'moeda', span: 1, se: d => d.bem_troca === BEM_VEICULO },
          { id: 'veiculo_obs', l: 'Observação (1 linha)', tipo: 'texto', span: 2, req: false, se: d => d.bem_troca === BEM_VEICULO },
          { id: 'imovel_qual', l: 'Qual imóvel', tipo: 'texto', span: 2, se: d => d.bem_troca === BEM_IMOVEL },
          { id: 'imovel_obs', l: 'Observações (2 linhas)', tipo: 'area', linhas: 2, span: 3, req: false, se: d => d.bem_troca === BEM_IMOVEL },
          {
            id: 'simulacao_agora',
            l: 'Quer fazer a simulação / análise de crédito agora?',
            tipo: 'chips',
            opcoes: [SIMULACAO_SIM, 'Depois'],
            span: 3,
            dica: 'Sim abre o módulo de análise de crédito.'
          },
          {
            id: 'aceite_declaracao',
            l: ROTULO_DECLARACAO,
            tipo: 'aceite',
            span: 3,
            html: LS.termos.rotulo(ROTULO_DECLARACAO, MODULO, 'declaracao')
          }
        ]
      }
    ]
  };

  // ---------- Quero fazer permuta (campos a definir pelo gestor: "????" no job v11) ----------
  const permuta = {
    slug: 'permuta',
    nome: 'Quero fazer permuta',
    titulo: 'Quero fazer permuta',
    sub: 'Cadastre o imóvel que você quer dar na troca. Campos provisórios: o gestor ainda vai definir a lista final.',
    secoes: [
      {
        titulo: 'IMÓVEL PARA DAR NA TROCA',
        campos: [
          { id: 'permuta_tipo', l: 'Tipo do imóvel', tipo: 'chips', opcoes: TIPOS_IMOVEL, span: 3 },
          { id: 'permuta_cidade', l: 'Cidade', tipo: 'texto', span: 2 },
          { id: 'permuta_bairro', l: 'Bairro', tipo: 'texto', span: 2 },
          { id: 'permuta_valor', l: 'Quanto acha que vale', tipo: 'texto', mask: 'moeda', span: 1 },
          { id: 'permuta_quitado', l: 'Está quitado?', tipo: 'chips', opcoes: ['Sim', 'Não'], span: 3 },
          { id: 'permuta_obs', l: 'Observações', tipo: 'area', linhas: 3, span: 3, req: false }
        ]
      }
    ]
  };

  // ---------- Tela 1.2 · Resumo do pedido de compra ----------
  const resumo = {
    slug: 'resumo',
    nome: 'Resumo do pedido de compra',
    secoes: [
      {
        titulo: 'RESUMO DO PEDIDO DE COMPRA',
        campos: [
          {
            id: 'resumo_texto',
            l: 'Escreva livremente o que você procura: tipo de imóvel, cidade, bairro, valor, prazo...',
            tipo: 'area',
            linhas: 10,
            span: 3,
            ph: '10 linhas livres para escrever...'
          }
        ]
      }
    ]
  };

  // Respiro (Roberto, 20/12/2026): cada cadastro em partes, uma pergunta por linha (span 3).
  // Só ficam lado a lado as respostas que andam juntas (valor de/até, quem indicou, renda e explicação, veículo).
  // grupos: [título, [[id, span], ...]]; a numeração PARTE n acompanha só as partes visíveis (LS.campos.secoesVisiveis).
  function dividir(form, grupos) {
    const campos = form.secoes.flatMap(sec => sec.campos);
    form.secoes = grupos.map(([titulo, itens]) => ({
      titulo: 'PARTE 1 · ' + titulo,
      campos: itens.map(([id, span]) => ({ ...campos.find(f => f.id === id), span }))
    }));
  }
  dividir(basico, [
    ['QUEM É VOCÊ', [['nome_completo', 3], ['whatsapp', 3], ['email', 3], ['cpf', 3]]],
    ['ONDE QUER COMPRAR', [['cidade_compra', 3]]],
    ['COMO CONHECEU A LOVE SALE', [['origem', 3], ['indicou_nome', 2], ['indicou_whatsapp', 1]]],
    ['COMO PREFERE SER ATENDIDO', [['horario', 3], ['atendimento', 3]]],
    ['AUTORIZAÇÃO', [['aceite_lgpd', 3]]]
  ]);
  dividir(imovel, [
    ['O IMÓVEL', [['tipo_imovel', 3], ['finalidade', 3], ['nao_pode_faltar', 3]]],
    ['ONDE E QUANTO', [['cidades_interesse', 3], ['bairros', 3], ['valor_de', 1], ['valor_ate', 1]]],
    ['TAMANHO', [['dormitorios', 3], ['banheiros', 3], ['vagas', 3], ['area_minima', 3], ['andar', 3], ['elevador', 3]]],
    ['O QUE MAIS IMPORTA', [['lazer', 3], ['estado', 3], ['animais', 3], ['perto_de', 3]]],
    ['PRAZO', [['prazo', 3], ['ja_viu', 1], ['ja_viu_obs', 2]]]
  ]);
  dividir(financeiro, [
    ['PAGAMENTO E RENDA', [['forma_pagamento', 3], ['renda', 1], ['renda_obs', 2], ['tipo_trabalho', 3]]],
    ['ENTRADA, FGTS E BENS', [['entrada', 3], ['fgts', 3], ['bem_troca', 3], ['veiculo_valor', 1], ['veiculo_obs', 2], ['imovel_qual', 3], ['imovel_obs', 3]]],
    ['ANÁLISE DE CRÉDITO E DECLARAÇÃO', [['simulacao_agora', 3], ['aceite_declaracao', 3]]]
  ]);
  dividir(lembrar, [['DATA PARA INICIAR', [['lembrar_nome', 3], ['lembrar_data', 3], ['lembrar_obs', 3]]]]);
  dividir(permuta, [
    ['IMÓVEL PARA DAR NA TROCA', [['permuta_tipo', 3], ['permuta_cidade', 3], ['permuta_bairro', 3]]],
    ['VALOR', [['permuta_valor', 3], ['permuta_quitado', 3], ['permuta_obs', 3]]]
  ]);

  // Os 3 cadastros que contam para a etapa do grid, na ordem do CONTINUAR (básico → imóvel desejado → perfil financeiro).
  const CADASTROS = [basico, imovel, financeiro];
  const FORMULARIOS = { lembrar, basico, imovel, financeiro, permuta, resumo };
  const camposDe = slug => FORMULARIOS[slug].secoes.flatMap(s => s.campos);

  // ---------- etapa do grid ----------
  const ETAPAS = {
    LOGIN: 'Só login',
    BASICO: 'Básico',
    IMOVEL: 'Básico + imóvel',
    COMPLETO: 'Cadastro completo'
  };

  // ---------- mensagens (Template Canônico da Mensagem Padrão · M – COMPRADORES) ----------
  // Os códigos (COD ____) são gerados no Controle de Mensagens da ADM ([TELA-ADM-04]); até lá, o rodapé fica em branco.
  const RODAPE = tela => ({ esquerda: 'M – COMPRADORES', direita: tela + ' · COD ____' });
  const COMO_ENVIAR = 'Como enviar: a) Zap · b) E-mail · c) Área de trabalho.';
  const DE_PARA = nome => 'De: Rede Love ADM · Para: Comprador – ' + (nome || '[Nome]');
  const OP_RESUMO = 'Quero somente passar um resumo do pedido de compra que estou fazendo.';
  const OP_COMPLETO = 'Quero fazer meu pedido de imóvel completo.';
  const OP_PERFIL = 'Quero enviar meu perfil financeiro para facilitar a busca do meu imóvel.';
  const OP_ANALISE = 'Prefiro fazer minha análise financeira e saber se terei impedimento de crédito junto aos bancos.';
  const MENSAGENS = {
    'P1.1': { titulo: 'PREZADO COMPRADOR!', texto: 'Como você prefere seguir?', opcoes: [OP_RESUMO, OP_COMPLETO], botao: 'CONTINUAR' },
    'P1.3': {
      titulo: 'RESUMO ENVIADO!',
      texto: 'Seu resumo de compra foi enviado ao seu corretor.\nAguarde o contato de retorno no seu WhatsApp.',
      botao: 'OK'
    },
    'P1.4': {
      titulo: 'VAMOS DETALHAR O SEU PEDIDO',
      texto:
        '1. Pedimos que você coloque os detalhes do seu pedido de compra nos próximos cadastros.\n' +
        '2. Com esse cadastro completo, o sistema vai separar os imóveis que já estão disponíveis para você.\n' +
        'Cada novo imóvel captado será enviado para sua análise.',
      botao: 'CONTINUAR'
    },
    'P1.5': {
      titulo: 'VAMOS AJUDAR NA SUA VENDA!',
      texto: 'Como você está vendendo um imóvel, nosso corretor irá ajudar você nessa venda.\nAguarde o seu contato, mas pode continuar o seu cadastro.',
      botao: 'CONTINUAR MEU CADASTRO'
    },
    'P2.1': { titulo: 'PREZADO COMPRADOR, PEDIMOS QUE SELECIONE:', texto: '', opcoes: [OP_PERFIL, OP_ANALISE], botao: 'CONTINUAR' }
  };

  // ---------- botões à esquerda do cadastro (MEU CADASTRO) ----------
  // Convidar comprador e Quero lembrar ficam na área de trabalho de todas as roles; Meus favoritos e Falar com meu corretor,
  // na área de trabalho e no menu da conta do comprador (Roberto, 20/12/2026).
  const MENU = [
    { v: 'basico', ico: '👤', titulo: 'Cadastro básico', sub: 'quem é você' },
    { v: 'resumo', ico: '📝', titulo: 'Resumo pedido de compra', sub: 'escreva do seu jeito' },
    { v: 'imovel', ico: '🏠', titulo: 'Imóvel desejado', sub: 'o que você procura' },
    { v: 'financeiro', ico: '💰', titulo: 'Perfil financeiro', sub: 'como vai pagar' },
    { v: 'permuta', ico: '🔁', titulo: 'Quero fazer permuta', sub: 'imóvel para dar na troca' }
  ];

  // ---------- movimentos do comprador (botões automáticos com contorno amarelo no grid) ----------
  const MOVIMENTOS = {
    favoritou: { ico: '⭐', txt: 'Favoritou', balao: 'O comprador favoritou imóveis enviados. Abra para ver quais.' },
    visita: { ico: '📅', txt: 'Quer visita', balao: 'O comprador pediu visita a um imóvel. Siga no módulo de visitas.' },
    simulacao: { ico: '🧮', txt: 'Quer simulação', balao: 'O comprador quer fazer a simulação / análise de crédito primeiro.' },
    vender: { ico: '🏷', txt: 'Precisa vender imóvel', balao: 'O comprador precisa vender um imóvel antes de comprar.' },
    resumo: { ico: '📝', txt: 'Resumo do pedido', balao: 'O comprador enviou um resumo do pedido. Abra para ler.' }
  };

  // ---------- ações do grid (mesmas para ADM, líder e corretor; texto do balão "como funciona") ----------
  const ACOES = [
    { act: 'cmp-abrir', ico: '👁', txt: 'Abrir', balao: 'Abre os 3 cadastros do comprador.' },
    { act: 'cmp-zap', ico: '💬', txt: 'Zap', balao: 'Abre o WhatsApp do comprador com uma mensagem pronta da Love Sale.' },
    {
      act: 'cmp-analise',
      ico: '🔍',
      txt: 'Análise / crédito',
      balao: 'Envia ao comprador o cadastro da análise de crédito (módulo de compradores · análise de crédito financeira).'
    },
    { act: 'cmp-spc', ico: '📄', txt: 'SPC p/ corresp.', balao: 'Envia os dados para o correspondente bancário consultar o SPC.' },
    { act: 'cmp-contato', ico: '☑', txt: 'Já fiz contato', balao: 'Marca que o corretor falou com o comprador (dia e hora).' },
    { act: 'cmp-resumo-contato', ico: '📝', txt: 'Resumo do contato', balao: 'Campo para escrever o que foi conversado.' },
    { act: 'cmp-imoveis', ico: '🏠', txt: 'Imóveis compatíveis', balao: 'Manda pelo WhatsApp os imóveis da rede que combinam com o cadastro do comprador.' }
  ];

  // ---------- imóveis da rede (fictícios) para o envio de imóveis compatíveis ----------
  const IMOVEIS = [
    { id: 'IM-2101', titulo: 'Apartamento 2 dormitórios · Gonzaga', cidade: 'Santos', tipo: 'Apartamento', valor: 'R$ 640.000,00' },
    { id: 'IM-2102', titulo: 'Apartamento 3 dormitórios · Embaré', cidade: 'Santos', tipo: 'Apartamento', valor: 'R$ 890.000,00' },
    { id: 'IM-2103', titulo: 'Casa 3 dormitórios · Boqueirão', cidade: 'Santos', tipo: 'Casa', valor: 'R$ 1.150.000,00' },
    { id: 'IM-2104', titulo: 'Sobrado 2 dormitórios · Itararé', cidade: 'São Vicente', tipo: 'Sobrado', valor: 'R$ 520.000,00' },
    { id: 'IM-2105', titulo: 'Apartamento 1 dormitório · Centro', cidade: 'São Vicente', tipo: 'Apartamento', valor: 'R$ 310.000,00' },
    { id: 'IM-2106', titulo: 'Kitnet mobiliada · Boqueirão', cidade: 'Praia Grande', tipo: 'Kitnet / Studio / Living', valor: 'R$ 235.000,00' },
    { id: 'IM-2107', titulo: 'Casa 2 dormitórios · Ocian', cidade: 'Praia Grande', tipo: 'Casa', valor: 'R$ 455.000,00' },
    { id: 'IM-2108', titulo: 'Apartamento 3 dormitórios · Pitangueiras', cidade: 'Guarujá', tipo: 'Apartamento', valor: 'R$ 780.000,00' }
  ];

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Captar os compradores que chegam pelas redes sociais e por indicação, do primeiro contato até o pedido de visita.',
        'Cada cadastro salvo já cai no grid NOVOS COMPRADORES da ADM.'
      ]
    },
    {
      titulo: 'Como funciona',
      itens: [
        'O comprador faz o login rápido pelo WhatsApp e preenche o cadastro básico, o imóvel desejado e o perfil financeiro.',
        'A ADM envia o comprador ao líder de vendas da cidade (botão LÍDER); o líder envia a um liderado (botão LIDERADOS).',
        'Cada movimento do comprador (favoritou, quer visita, quer simulação, precisa vender, resumo do pedido) cria um botão novo no grid.',
        'Cada corretor vê só os compradores dele (LGPD).'
      ]
    },
    { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
  ];

  window.CompradoresDados = Object.freeze({
    MODULO,
    SIGLA: 'CMP',
    NOME: 'Compradores',
    ORIGENS,
    INDICACAO_REDE,
    INDICACAO_FORA,
    ehIndicacao,
    TIPOS_IMOVEL,
    BEM_VEICULO,
    BEM_IMOVEL,
    SIMULACAO_SIM,
    CADASTROS,
    FORMULARIOS,
    camposDe,
    ETAPAS,
    MENSAGENS,
    RODAPE,
    COMO_ENVIAR,
    DE_PARA,
    OP_RESUMO,
    OP_COMPLETO,
    OP_PERFIL,
    OP_ANALISE,
    MENU,
    MOVIMENTOS,
    ACOES,
    IMOVEIS,
    TUTORIAL,
    TEXTO_LGPD,
    TEXTO_DECLARACAO
  });
})();
