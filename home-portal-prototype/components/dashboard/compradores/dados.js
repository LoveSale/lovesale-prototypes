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
  // A pessoa pode escolher mais de um tipo (22/12/2026). O andar só aparece quando um deles é apartamento.
  const COM_ANDAR = 'Apartamento';
  const NAO_SEI = 'Não sei';
  const DISTANCIAS_PRAIA = ['Vista mar', 'Vista lateral mar', '1 quadra mar', '2 quadras mar', '3 quadras mar', '4 quadras mar'];
  // Valor de compra: mini tabela com as colunas Valor mínimo e Valor máximo. valor_de desenha as duas; valor_ate só valida.
  const centavos = v => Number(LS.dig(v) || 0);
  const entradaValor = (id, rotulo, d, erros) =>
    '<td><input class="inp ' + (erros[id] ? 'err' : LS.vazio(d[id]) ? 'vazio' : 'ok') + '" data-f="' + id + '" type="text" inputmode="numeric" autocomplete="off" ' +
    'aria-label="' + rotulo + '" placeholder="R$ 0,00" value="' + LS.esc(d[id] || '') + '"></td>';
  const erroValor = {
    valor_de: d => (centavos(d.valor_de) ? '' : 'Preencha o valor mínimo.'),
    valor_ate: d => (!centavos(d.valor_ate) ? 'Preencha o valor máximo.' : centavos(d.valor_ate) < centavos(d.valor_de) ? 'O valor máximo precisa ser maior que o valor mínimo.' : '')
  };
  LS.campos.tipos['cmp-faixa-valor'] = {
    html: (f, d, erros = {}) => {
      const falta = [erros.valor_de, erros.valor_ate].filter(Boolean);
      return '<div class="campo' + (falta.length ? ' tem-erro' : '') + ' campo-cheio"><div class="rot">Valor de compra estimado&nbsp;<span class="ast">*</span></div>' +
        '<div class="esc-wrap"><table class="esc-tab cmp-faixa"><thead><tr><th>Valor mínimo</th><th>Valor máximo</th></tr></thead><tbody><tr>' +
        entradaValor('valor_de', 'Valor mínimo', d, erros) + entradaValor('valor_ate', 'Valor máximo', d, erros) + '</tr></tbody></table></div>' +
        falta.map(t => '<div class="erro">' + LS.esc(t) + '</div>').join('') + '</div>';
    },
    validar: (f, d) => erroValor.valor_de(d)
  };
  LS.campos.tipos['cmp-faixa-ate'] = { html: () => '', validar: (f, d) => erroValor.valor_ate(d) };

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

  // ---------- Etapa 1 · Cadastro básico unificado (igual ao das outras roles · 21/12/2026) ----------
  // Aqui o login é pelo WhatsApp: ele vem travado, e o e-mail é digitado. Sem ?ref=, não há origem travada nem código de convite.
  // Cidade, horário e forma de atendimento ficam na etapa Imóvel desejado (a cidade também no resumo do pedido).
  const TRAVADO = { whatsapp: true, email: false };
  const basico = {
    ...LS.cadastroBasico.etapa({ modulo: MODULO }),
    nome: 'Cadastro básico'
  };
  basico.secoes = basico.secoes.map(sec => ({
    ...sec,
    campos: sec.campos
      .filter(f => f.id !== 'indicador_codigo' && !(f.id === 'origem' && f.travado))
      .map(f => (f.id in TRAVADO ? { ...f, travado: TRAVADO[f.id] } : f))
  }));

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
          { id: 'tipo_imovel', l: 'Tipo de imóvel (pode escolher mais de um)', tipo: 'multi', opcoes: TIPOS_IMOVEL, span: 3 },
          {
            id: 'finalidade',
            l: 'Para que vai comprar?',
            tipo: 'chips',
            opcoes: ['Morar', 'Alugar mensal', 'Alugar final de semana', 'Reformar e vender', 'Outro'],
            span: 3
          },
          { id: 'nao_pode_faltar', l: 'O que não pode faltar no imóvel', tipo: 'area', linhas: 4, span: 3, ph: '4 linhas livres...' },
          { id: 'cidades_interesse', l: 'Cidades de interesse (até 3)', tipo: 'texto', lista: true, item: 'cidade', max: 3, opcoesDe: () => LS.lugares.cidadesRede(), span: 3 },
          { id: 'bairros', l: 'Bairros preferidos (até 3 bairros)', tipo: 'texto', lista: true, item: 'bairro', max: 3, livre: true, opcoesDe: d => LS.lugares.bairros(d.cidades_interesse), span: 3, req: false },
          { id: 'valor_de', l: 'Valor mínimo', tipo: 'cmp-faixa-valor', mask: 'moeda', span: 1 },
          { id: 'valor_ate', l: 'Valor máximo', tipo: 'cmp-faixa-ate', mask: 'moeda', span: 1 },
          { id: 'dormitorios', l: 'Dormitórios', tipo: 'chips', opcoes: ['Sala living', '1', '2', '3', '4 ou mais'], span: 3, inline: true, larguras: [2, 1] },
          { id: 'dormitorios_obs', l: 'Observação', tipo: 'texto', req: false, ph: 'Ex.: 5 dormitórios, 2 suítes', se: d => d.dormitorios === '4 ou mais' },
          { id: 'banheiros', l: 'Banheiros incluindo suítes', tipo: 'chips', opcoes: ['0', '1', '2', '3 ou mais'], span: 3 },
          { id: 'vagas', l: 'Vagas de garagem', tipo: 'chips', opcoes: ['0', '1', '2', '3 ou mais'], span: 3 },
          { id: 'area_minima', l: 'Área mínima interna do imóvel (m²)', tipo: 'texto', mask: 'num', span: 1, req: false, travado: d => d.area_nao_sei === NAO_SEI },
          { id: 'area_nao_sei', l: 'Não sabe a área?', tipo: 'chips', opcoes: [NAO_SEI], req: false, auxiliar: true },
          {
            id: 'andar',
            l: 'Andar (apartamento)',
            tipo: 'chips',
            opcoes: ['Somente térreo', 'Do 1º ao 3º andar', 'Do 4º ao 7º andar', 'Do 8º ao 10º andar', '11º andar ou acima'],
            span: 3,
            se: d => (d.tipo_imovel || []).includes(COM_ANDAR)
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
          { id: 'estado', l: 'Estado do imóvel', tipo: 'chips', opcoes: ['Usado', 'Novo', 'Na planta', 'Para reformar', 'Indiferente'], span: 3 },
          { id: 'animais', l: 'Precisa aceitar animais?', tipo: 'chips', opcoes: ['Sim', 'Não'], span: 3 },
          { id: 'animais_obs', l: 'Observação', tipo: 'texto', req: false, ph: 'Descreva o pet e o tamanho aproximado', se: d => d.animais === 'Sim' },
          {
            id: 'perto_de',
            l: 'Perto de',
            tipo: 'multi',
            opcoes: ['Indiferente', 'Praia', 'Escola', 'Transporte', 'Comércio', 'Hospital'],
            exclusivo: 'Indiferente',
            inline: true,
            larguras: [2, 1],
            span: 3
          },
          { id: 'praia_distancia', l: 'Praia: qual a distância?', tipo: 'select', opcoes: DISTANCIAS_PRAIA, se: d => (d.perto_de || []).includes('Praia') },
          { id: 'prazo', l: 'Prazo para comprar', tipo: 'chips', opcoes: ['Imediato', '1 mês', 'Até 3 meses', 'Até 6 meses', 'Até 1 ano'], span: 3 },
          { id: 'ja_viu', l: 'Já viu algum imóvel que gostou?', tipo: 'chips', opcoes: ['Não', 'Sim'], span: 1, inline: true },
          { id: 'ja_viu_obs', l: 'Descreva um pouco esse imóvel', tipo: 'texto', span: 2, se: d => d.ja_viu === 'Sim' },
          { id: 'horario', l: 'Melhor horário para contato', tipo: 'chips', opcoes: ['Manhã', 'Tarde', 'Noite', 'Qualquer horário'], span: 3 },
          { id: 'atendimento', l: 'Prefere ser atendido por', tipo: 'chips', opcoes: ['WhatsApp', 'Ligação', 'E-mail'], span: 3 }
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
          { id: 'permuta_cidade', l: 'Cidade', tipo: 'select', opcoesDe: () => LS.lugares.cidadesRede(), span: 2 },
          { id: 'permuta_bairro', l: 'Bairro', tipo: 'select', livre: true, opcoesDe: d => LS.lugares.bairros(d.permuta_cidade), span: 1 },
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
          { id: 'cidade_compra', l: 'Cidade onde deseja comprar', tipo: 'select', opcoesDe: () => LS.lugares.cidadesRede(), span: 3 },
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

  // Respiro (20/12/2026): cada cadastro em partes, uma pergunta por linha (span 3).
  // Só ficam lado a lado as respostas que andam juntas (valor mínimo/máximo, observação da escolha, quem indicou, renda e explicação, veículo).
  // grupos: [título, [[id, span], ...]]; a numeração PARTE n acompanha só as partes visíveis (LS.campos.secoesVisiveis).
  function dividir(form, grupos) {
    const campos = form.secoes.flatMap(sec => sec.campos);
    form.secoes = grupos.map(([titulo, itens]) => ({
      titulo: 'PARTE 1 · ' + titulo,
      campos: itens.map(([id, span]) => ({ ...campos.find(f => f.id === id), span }))
    }));
  }
  dividir(imovel, [
    ['O IMÓVEL', [['tipo_imovel', 3], ['finalidade', 3], ['nao_pode_faltar', 3]]],
    ['ONDE E QUANTO', [['cidades_interesse', 3], ['bairros', 3], ['valor_de', 1], ['valor_ate', 1]]],
    ['TAMANHO', [['dormitorios', 3], ['dormitorios_obs', 1], ['banheiros', 3], ['vagas', 3], ['area_minima', 1], ['area_nao_sei', 2], ['andar', 3], ['elevador', 3]]],
    ['O QUE MAIS IMPORTA', [['lazer', 3], ['estado', 3], ['animais', 1], ['animais_obs', 2], ['perto_de', 3], ['praia_distancia', 1]]],
    ['PRAZO', [['prazo', 3], ['ja_viu', 1], ['ja_viu_obs', 2]]],
    ['COMO PREFERE SER ATENDIDO', [['horario', 3], ['atendimento', 3]]]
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
  // Resumo do cadastro: termos acima de ENVIAR CADASTRO (22/12/2026). O que já foi aceito vem marcado.
  const conferir = {
    slug: 'conferir',
    nome: 'Resumo do cadastro',
    secoes: [{ titulo: 'TERMOS E AUTORIZAÇÕES', campos: LS.aceitesResumo.campos({ modulo: MODULO }) }]
  };
  const FORMULARIOS = { lembrar, basico, imovel, financeiro, permuta, resumo, conferir };
  const camposDe = slug => FORMULARIOS[slug].secoes.flatMap(s => s.campos);

  // ---------- etapas do cadastro do comprador (padrão dos outros cadastros · 21/12/2026) ----------
  // Básico › mensagem do resumo do pedido › Imóvel desejado › mensagem do perfil financeiro › Perfil financeiro (dá para pular)
  // › mensagem da permuta › Permuta (dá para pular) › Resumo do cadastro.
  const PASSOS = [
    { slug: 'basico', nome: 'Básico' },
    { slug: 'imovel', nome: 'Imóvel desejado' },
    { slug: 'financeiro', nome: 'Perfil financeiro', opcional: true },
    { slug: 'permuta', nome: 'Permuta', opcional: true }
  ];

  // ---------- etapa do grid ----------
  const ETAPAS = {
    LOGIN: 'Só login',
    BASICO: 'Básico',
    IMOVEL: 'Básico + imóvel',
    COMPLETO: 'Cadastro completo'
  };

  // ---------- mensagens (Template Canônico da Mensagem Padrão · M – COMPRADORES) ----------
  // Como enviar: zap, e-mail ou área de trabalho. De: Rede Love ADM · Para: comprador.
  // O número vem de Tecnologia › Mensagens ADM Interno, onde a mensagem se cadastra sozinha.
  const RODAPE = tela => ({ esquerda: 'M – COMPRADORES', direita: tela + ' · CÓD ' + LS.mensagensPadrao.exibir('compradores', tela) });
  const OP_RESUMO = 'Quero somente passar um resumo do pedido de compra que estou fazendo.';
  const OP_COMPLETO = 'Quero fazer meu pedido de imóvel completo.';
  // Avisos que chegam em MINHAS MENSAGENS (22/12/2026). P1.3 e P1.5 usam o texto oficial de MENSAGENS.
  // Textos aprovados em 22/12/2026. Colchetes: dados do comprador.
  const AVISOS = LS.mensagensPadrao.catalogar('compradores', {
    concluido: { para: 'Comprador', quando: 'Quando o comprador envia o cadastro.', titulo: 'Parabéns! Cadastro concluído', texto: '[nome], recebemos o seu cadastro de comprador na Rede Love Sale.\nO sistema separa os imóveis do seu perfil e o seu corretor fala com você.' },
    analise: { para: 'Comprador', quando: 'Quando a equipe usa o botão Análise / crédito.', titulo: 'Análise de crédito', texto: '[nome], o seu corretor vai falar com você sobre a análise de crédito.' },
    imoveis: { para: 'Comprador', quando: 'Quando a equipe envia imóveis compatíveis.', titulo: 'Imóveis do seu perfil', texto: '[nome], separamos [total] para a sua análise.\nVeja os imóveis na sua área de trabalho.' },
    lider: { para: 'Líder', quando: 'Quando a ADM envia o comprador a um líder.', titulo: 'Novo comprador para a sua equipe', texto: 'A ADM enviou para você o comprador [nome] ([codigo]).\nEscolha o corretor da sua equipe que vai atender.' },
    corretor: { para: 'Corretor', quando: 'Quando o líder envia o comprador a um corretor.', titulo: 'Novo comprador para você atender', texto: 'Seu líder enviou para você o comprador [nome] ([codigo]).\nAbra a ficha dele no grid de compradores e faça o primeiro contato.' },
    'corretor-cancelado': { para: 'Corretor', quando: 'Quando o envio do comprador é cancelado e o corretor já tinha lido o aviso.', titulo: 'Envio de comprador cancelado', texto: 'O envio do comprador [nome] ([codigo]) para você foi cancelado.\nEle saiu da sua área de trabalho e do seu grid de compradores.' },
    'pedido-zap': { para: 'Comprador', quando: 'No WhatsApp, quando a equipe usa o botão Enviar pedido comprador.', titulo: 'Pedido do comprador', texto: 'Olá, [nome]! Aqui é [quem].\nPara encontrarmos o seu imóvel, preencha o formulário do seu pedido de compra: [link]\nEntre com este mesmo WhatsApp. O que você preencher fica salvo e dá para continuar depois.' },
    // Mensagem da tela, ao enviar o cadastro.
    enviado: { para: 'Comprador', quando: 'Na tela, ao enviar o cadastro.', titulo: 'Parabéns! Cadastro concluído', texto: '[nome], recebemos o seu cadastro de comprador na Rede Love Sale.\n\nPróximos passos. O sistema separa os imóveis do seu perfil e o seu corretor fala com você pelo [canal].' },
    spc: { para: 'Correspondente', quando: 'Quando a ADM encaminha a consulta de SPC.', titulo: 'Nova consulta de SPC para você', texto: 'A ADM enviou para você a consulta de SPC do comprador [nome] ([codigo]).\nPedido [pedido]: responda em até 24 horas.' }
  });
  const MENSAGENS = LS.mensagensPadrao.catalogar('compradores', {
    'P1.1': { para: 'Comprador', quando: 'Na tela, depois do cadastro básico.', titulo: 'PREZADO COMPRADOR!', texto: 'Como você prefere seguir?', opcoes: [OP_RESUMO, OP_COMPLETO], botao: 'CONTINUAR' },
    'P1.3': {
      para: 'Comprador',
      quando: 'Quando o comprador envia só o resumo do pedido.',
      titulo: 'RESUMO ENVIADO!',
      texto: 'Seu resumo de compra foi enviado ao seu corretor.\nAguarde o contato de retorno no seu WhatsApp.',
      botao: 'OK'
    },
    'P1.4': {
      para: 'Comprador',
      quando: 'Na tela, antes da etapa Imóvel desejado.',
      titulo: 'VAMOS DETALHAR O SEU PEDIDO',
      texto:
        '1. Pedimos que você coloque os detalhes do seu pedido de compra nos próximos cadastros.\n' +
        '2. Com esse cadastro completo, o sistema vai separar os imóveis que já estão disponíveis para você.\n' +
        'Cada novo imóvel captado será enviado para sua análise.',
      botao: 'CONTINUAR'
    },
    'P1.5': {
      para: 'Comprador',
      quando: 'Quando o comprador precisa vender um imóvel antes.',
      titulo: 'VAMOS AJUDAR NA SUA VENDA!',
      texto: 'Como você está vendendo um imóvel, nosso corretor irá ajudar você nessa venda.\nAguarde o seu contato, mas pode continuar o seu cadastro.',
      botao: 'CONTINUAR MEU CADASTRO'
    },
    'P2.1': {
      para: 'Comprador',
      quando: 'Na tela, antes do perfil financeiro.',
      titulo: 'PERFIL FINANCEIRO',
      texto: 'Quer enviar o seu perfil financeiro agora?\nEle facilita a busca do seu imóvel e mostra como você pretende pagar.',
      botao: 'SIM, QUERO PREENCHER',
      pular: 'Não, pular esta etapa',
      analise: 'Prefiro fazer minha análise de crédito junto aos bancos'
    },
    'P3.1': {
      para: 'Comprador',
      quando: 'Na tela, antes da permuta.',
      titulo: 'DESEJA FAZER PERMUTA?',
      texto: 'Você tem um imóvel para dar na troca pelo imóvel que procura?\nSe tiver, cadastre os dados dele na próxima etapa.',
      botao: 'SIM, QUERO FAZER PERMUTA',
      pular: 'Não, pular esta etapa'
    }
  });

  // ---------- movimentos do comprador (botões automáticos com contorno amarelo no grid) ----------
  const MOVIMENTOS = {
    favoritou: { ico: '⭐', txt: 'Favoritou', balao: 'O comprador favoritou imóveis enviados. Abra para ver quais.' },
    visita: { ico: '📅', txt: 'Quer visita', balao: 'O comprador pediu visita a um imóvel. Siga no módulo de visitas.' },
    simulacao: { ico: '🧮', txt: 'Quer simulação', balao: 'O comprador quer fazer a simulação / análise de crédito primeiro.' },
    vender: { ico: '🏷', txt: 'Precisa vender imóvel', balao: 'O comprador precisa vender um imóvel antes de comprar.' },
    resumo: { ico: '📝', txt: 'Resumo do pedido', balao: 'O comprador enviou um resumo do pedido. Abra para ler.' }
  };

  // ---------- ações do grid (mesmas para ADM, líder e corretor; no SPC a ADM consulta e o líder e o corretor veem o retorno; texto do balão "como funciona") ----------
  const ACOES = [
    { act: 'cmp-abrir', ico: '📂', txt: 'Abrir', balao: 'Abre a ficha do comprador em uma página: atendimento e cadastros.' },
    { act: 'cmp-zap', ico: '💬', txt: 'Zap', balao: 'Abre o WhatsApp do comprador com uma mensagem pronta da Love Sale.' },
    { act: 'cmp-imoveis', ico: '🏠', txt: 'Imóveis compatíveis', balao: 'Busca na rede os imóveis da cidade e dos bairros do pedido, com preço de 15% a menos até 15% a mais.' },
    {
      act: 'cmp-analise',
      ico: '🔍',
      txt: 'Análise / crédito',
      balao: 'Envia ao comprador o cadastro da análise de crédito (módulo de compradores · análise de crédito financeira).'
    },
    { act: 'cmp-spc', ico: '📄', txt: 'SPC', balao: 'A ADM consulta o SPC ou encaminha a um correspondente. O líder e o corretor veem o retorno: sem restrições, com restrições ou em consulta.' },
    { act: 'cmp-resumo-contato', ico: '📝', txt: 'Resumo do contato', balao: 'Guarda o que foi conversado. Dá para escrever um novo resumo e editar um já salvo.' }
  ];

  // Pedido do comprador (29/12/2026): fica logo depois de Enviar ao líder, no grid e na ficha.
  const PEDIDO = { act: 'cmp-pedido', ico: '📨', txt: 'Enviar pedido comprador' };

  // ---------- imóveis da rede ----------
  // Imóveis compatíveis (29/12/2026): vêm dos cadastros de imóveis deste navegador. pagina: pasta em app/dashboard.
  const FONTES_IMOVEIS = [
    { ns: 'ls-apartamentos-v1', pagina: 'apartamentos', tipo: 'Apartamento' },
    { ns: 'ls-casas-v2', pagina: 'casas', tipo: 'Casa' },
    { ns: 'ls-terrenos-v2', pagina: 'terrenos', tipo: 'Terreno' },
    { ns: 'ls-galpoes-v1', pagina: 'galpoes', tipo: 'Galpão' },
    { ns: 'ls-salas-v2', pagina: 'salas', tipo: 'Sala comercial' },
    { ns: 'ls-sitios-v2', pagina: 'sitios', tipo: 'Sítio ou chácara' },
    { ns: 'ls-lojas-v1', pagina: 'lojas', tipo: 'Loja' }
  ];
  // Enquanto um cadastro de imóvel ainda não foi aberto neste navegador, a base dele está vazia: valem os exemplos aprovados dele, com os mesmos códigos.
  // Colunas: id, bairro, cidade, valor de venda, dormitórios, tipo de loja. O teste confere com os exemplos de cada módulo.
  const EXEMPLOS_IMOVEIS = {
    apartamentos: [['APT-0004', 'Aparecida', 'Santos', 'R$ 850.000,00', '3'], ['APT-0002', 'Gonzaga', 'Santos', 'R$ 850.000,00', '3']],
    casas: [['CAS-0004', 'Aparecida', 'Santos', 'R$ 950.000,00', '3'], ['CAS-0002', 'Gonzaga', 'Santos', 'R$ 950.000,00', '3']],
    terrenos: [['T-0004', 'Aparecida', 'Santos', 'R$ 450.000,00'], ['T-0002', 'Gonzaga', 'Santos', 'R$ 450.000,00']],
    galpoes: [['GLP-0004', 'Aparecida', 'Santos', 'R$ 2.900.000,00'], ['GLP-0002', 'Gonzaga', 'Santos', 'R$ 2.900.000,00']],
    salas: [['SAL-0004', 'Aparecida', 'Santos', 'R$ 380.000,00'], ['SAL-0002', 'Gonzaga', 'Santos', 'R$ 380.000,00']],
    sitios: [['SIT-0004', 'Represa', 'Mongaguá', 'R$ 680.000,00', '3'], ['SIT-0002', 'Rio Preto', 'Itanhaém', 'R$ 680.000,00', '3']],
    lojas: [['LJ-0101', 'Gonzaga', 'Santos', 'R$ 1.200.000,00', '', 'Loja de rua'], ['LJ-0095', 'Aparecida', 'Santos', 'R$ 650.000,00', '', 'Loja de shopping']]
  };
  // Nome do tipo no cadastro de imóvel → opções equivalentes do pedido do comprador (as outras têm o mesmo nome).
  const TIPO_NO_PEDIDO = { 'Casa': ['Casa', 'Sobrado', 'Casas sobrepostas'], 'Loja de shopping': ['Loja em shopping'], 'Galpão': ['Galpão comercial / industrial'] };
  // Imóveis de exemplo já enviados aos compradores fictícios (Meus favoritos e movimentos).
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
        'O comprador faz o login rápido pelo WhatsApp e segue 4 etapas: básico, imóvel desejado, perfil financeiro e permuta. As duas últimas podem ser puladas.',
        'No fim, o resumo mostra tudo para conferir, editar e enviar.',
        'A ADM envia o comprador ao líder de vendas da cidade (botão LÍDER); o líder envia a um liderado (botão LIDERADOS).',
        'Cada movimento do comprador (favoritou, quer visita, quer simulação, precisa vender, resumo do pedido) cria um botão novo no grid.',
        'Cada corretor vê só os compradores dele (LGPD).'
      ]
    },
    { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
  ];

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '🏠', txt: 'Imóvel desejado', secao: 'imovel' },
    { ico: '💰', txt: 'Perfil financeiro', secao: 'financeiro' },
    { ico: '🔄', txt: 'Minha permuta', secao: 'permuta' }
  ]);
  window.CompradoresDados = Object.freeze({
    MODULO,
    SIGLA: 'CMP',
    NOME: 'Compradores',
    ORIGENS: LS.cadastroBasico.ORIGENS,
    TIPOS_IMOVEL,
    NAO_SEI,
    BEM_VEICULO,
    BEM_IMOVEL,
    SIMULACAO_SIM,
    CADASTROS,
    FORMULARIOS,
    camposDe,
    ETAPAS,
    MENSAGENS,
    AVISOS,
    RODAPE,
    OP_RESUMO,
    OP_COMPLETO,
    PASSOS,
    ATALHOS,
    MOVIMENTOS,
    ACOES,
    IMOVEIS,
    FONTES_IMOVEIS,
    EXEMPLOS_IMOVEIS,
    TIPO_NO_PEDIDO,
    PEDIDO,
    TUTORIAL,
    TEXTO_LGPD,
    TEXTO_DECLARACAO
  });
})();
