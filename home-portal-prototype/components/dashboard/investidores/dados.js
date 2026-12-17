/* Investidores de Leilão · especificação do cadastro v3 mesclada (docs/modulos/investidores.md).
   Só descreve o módulo: 5 etapas (bancários opcional por último), status das grades da ADM, mensagens (Cód. 1 a 20) e tutorial.
   O desenho vem do kit. As regras ficam em lib/api/investidores.js. */
window.InvestidoresDados = (() => {
  'use strict';
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const etapa = (slug, nome, secoes) => ({
    slug,
    nome,
    titulo: 'Cadastro ' + nome.toLowerCase(),
    secoes: secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }))
  });
  const cidades = [
    'Santos – SP',
    'São Vicente – SP',
    'Guarujá – SP',
    'Praia Grande – SP',
    'Bertioga – SP',
    'São Paulo – SP',
    'Cubatão – SP',
    'São Sebastião – SP'
  ];
  const QUALQUER_INVESTIMENTO = 'Qualquer cidade aonde leilão seja lucrativo.';
  const QUALQUER_COMPRA = 'Qualquer cidade';
  const listarCidades = texto => String(texto || '').split(/[,;\n]+/).map(cidade => cidade.trim()).filter(Boolean);
  const cidadesSugeridas = d => {
    const selecao = d.cidades_investimento || [];
    const outras = selecao.includes('Outras') ? listarCidades(d.cidades_outra) : [];
    return [...new Set([...selecao.filter(cidade => cidades.includes(cidade)), ...outras])];
  };
  const opcoesCompra = d => [...new Set([QUALQUER_COMPRA, ...cidades, ...cidadesSugeridas(d),
    ...(Array.isArray(d.cidades_compra) ? d.cidades_compra.filter(cidade => typeof cidade === 'string' && cidade.trim()) : [])
  ])];
  const compraEmQualquerCidade = d => (d.cidades_compra || []).includes(QUALQUER_COMPRA);
  const cidadesCompra = d => compraEmQualquerCidade(d) ? [] :
    [...new Set([...(d.cidades_compra || []), ...listarCidades(d.cidades_compra_outras)])];
  const regioesCompra = d => compraEmQualquerCidade(d) ? [QUALQUER_COMPRA] : cidadesCompra(d);
  // amostra do protótipo; no sistema real vem da tabela de bancos
  const BANCOS = ['Banco do Brasil', 'Caixa Econômica Federal', 'Itaú', 'Bradesco', 'Santander', 'Nubank', 'Inter', 'C6 Bank', 'Sicoob', 'Sicredi'];
  const formas = [
    'À vista com meus recursos',
    'À vista com dinheiro e FGTS',
    'Financiado com dinheiro de entrada e financiamento bancário',
    'Considera a compra com até 3 parceiros'
  ];
  const faixas = (min, max, passo) => Array.from({ length: (max - min) / passo + 1 }, (_, i) => 'R$ ' + ((min + i * passo) * 1000).toLocaleString('pt-BR'));
  // v3 mesclada (docs/modulos/investidores.md §2): 1 Básico (sem endereço) · 2 Atividade · 3 Busca · 4 Financeiro ·
  // 5 Dados bancários OPCIONAL por último (Cód. 2 pergunta se quer preencher agora ou pular).
  const PARCEIROS = formas[3],
    FINANCIADO = formas[2];
  const precisaAnaliseCredito = d => (d.formas_compra || []).includes(FINANCIADO) && d.credito_aprovado === 'Não';
  const EXPERIENCIAS = ['Já comprei imóvel para investir', 'Será o meu 1º investimento'];
  // Regra da Caixa: FGTS só para Moradia. Aviso sem apagar o valor escolhido (Alerta 2 do doc do módulo).
  const semMoradia = d => !(d.finalidades || []).some(f => f === 'Moradia' || f === 'Morar e depois colocar à venda');
  const BANCARIOS_DEPOIS = 'Você pode finalizar agora e informar seus dados bancários depois, quando for necessário.';
  const etapas = [
    etapa('basico', 'Básico', [
      sec('IDENTIFICAÇÃO E CONTATO', 'Preencha como está no seu documento.', [
        F('nome_completo', 'Nome completo', 'texto', { span: 2 }),
        F('cpf', 'CPF', 'texto', { mask: 'cpf' }),
        F('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
        F('whatsapp', 'WhatsApp com DDD', 'texto', { mask: 'tel' }),
        F('email', 'E-mail', 'email', {
          travado: true,
          semQuebra: true,
          span: d => (String(d.email || '').length > 70 ? 3 : String(d.email || '').length > 28 ? 2 : 1)
        }),
        // só serve na hora de digitar: não aparece no resumo, em Meus dados nem na ficha
        F('email_confirmacao', 'Confirmar e-mail', 'email', { resumo: false }),
        // origem + indicador_codigo: por ?ref= o código vem travado (só o código); direto pelo site é opcional.
        ...LS.convite.campos({ id: 'origem', opcoes: ['Instagram', 'Facebook', 'Google', 'Outro'], modulo: 'investidores' })
      ])
    ]),
    etapa('atividade', 'Atividade', [
      sec('ATIVIDADE ATUAL', 'Informe o que você faz hoje.', [
        F('trabalho_atual', 'Trabalho atual?'),
        F('tempo_servico', 'Tempo de serviço?'),
        F('ocupacao_atual', 'Ocupação atual?')
      ]),
      sec('ONDE QUER INVESTIR', 'Escolha de 1 a 3 cidades ou marque todas.', [
        F('cidades_investimento', 'Em quais cidades quer investir?', 'multi', {
          opcoes: [QUALQUER_INVESTIMENTO, ...cidades, 'Outras'],
          max: 3,
          todas: 'Todas',
          opcoesTodas: cidades,
          span: 3
        }),
        F('cidades_outra', 'Quais outras cidades?', 'texto', {
          span: 3,
          dica: 'Separe os nomes por vírgulas.',
          se: d => (d.cidades_investimento || []).includes('Outras')
        })
      ])
    ]),
    etapa('busca', 'Busca de imóvel', [
      sec('PERFIL DE BUSCA', '', [
        F('tipos_imovel', 'Qual o tipo de imóvel busca comprar?', 'multi', { opcoes: ['Casa', 'Apartamento', 'Terreno', 'Comercial', 'Outro'], span: 3 }),
        F('tipo_outro', 'Qual outro tipo?', 'texto', { se: d => (d.tipos_imovel || []).includes('Outro') }),
        // Vem preenchido com as cidades da Etapa 2 (Alerta 1: campo duplicado no PDF); pode ajustar.
        F('cidades_compra', 'Onde quer comprar?', 'multi', {
          req: false,
          opcoesDe: opcoesCompra,
          todas: 'Todas da lista',
          opcoesTodas: cidades,
          exclusivo: QUALQUER_COMPRA,
          span: 3
        }),
        F('cidades_compra_outras', 'Adicionar outras cidades de compra', 'texto', {
          req: false,
          span: 3,
          dica: 'Se quiser, escreva a cidade e a UF, como Recife – PE. Separe as cidades por vírgulas.',
          se: d => !compraEmQualquerCidade(d)
        })
      ]),
      sec('FINALIDADE', '', [
        F('finalidades', 'Qual finalidade da compra?', 'multi', {
          opcoes: ['Moradia', 'Morar e depois colocar à venda', 'Airbnb', 'Comprar, pintar e revender com lucro', 'Aluguel permanente'],
          span: 3
        }),
        F('imovel_outro_corretor', 'Você já viu algum imóvel interessante com outro corretor?', 'area', {
          req: false,
          span: 3,
          linhas: 5,
          ph: 'Opcional. Conte qual imóvel, onde e o valor.'
        })
      ])
    ]),
    etapa('financeiro', 'Financeiro', [
      sec('FORMA DE COMPRA', '', [
        F('formas_compra', 'Como pretende comprar?', 'multi', { opcoes: formas, span: 3 }),
        F('credito_aprovado', 'Já tem crédito aprovado no banco?', 'bool', { span: 3, se: d => (d.formas_compra || []).includes(FINANCIADO) }),
        F('valor_dinheiro', 'Valor em dinheiro disponível', 'select', { opcoes: faixas(50, 1000, 10).concat('Acima de R$ 1.000.000') }),
        F('valor_fgts', 'Valor de FGTS disponível', 'select', { opcoes: ['Não disponho de FGTS', ...faixas(5, 300, 5)], req: false }),
        F('aviso_fgts', '', 'info', {
          span: 3,
          texto: 'Regra da Caixa: o FGTS só pode ser usado na compra para moradia. Para Airbnb, revenda ou aluguel, o FGTS não entra na compra.',
          resumo: false,
          se: d => !!d.valor_fgts && d.valor_fgts !== 'Não disponho de FGTS' && semMoradia(d)
        })
      ]),
      sec('EXPERIÊNCIA E IMÓVEIS', '', [
        F('experiencia', 'Experiência com investimento em imóveis', 'chips', { opcoes: EXPERIENCIAS, span: 3 }),
        F('imovel_para_venda', 'Tem algum imóvel para colocar à venda?', 'bool', { span: 2 }),
        F('vender_antes', 'Precisa vender algum imóvel antes da compra?', 'bool', { span: 2 }),
        F('info_leiloes', 'Tem interesse em novidades sobre imóveis de leilão?', 'bool', {
          span: 3,
          dica: 'As oportunidades podem ter descontos de até 50% sobre o valor de mercado.'
        })
      ])
    ]),
    etapa('bancarios', 'Bancários', [
      sec('DADOS BANCÁRIOS (OPCIONAL)', BANCARIOS_DEPOIS, [
        F('aviso_lgpd_bancarios', '', 'info', {
          span: 3,
          resumo: false,
          html: '<div class="aviso"><b>Proteção dos seus dados bancários (LGPD)</b><br>O preenchimento é opcional. ' +
            'Seus dados bancários são tratados conforme a Lei nº 13.709/2018, com acesso restrito e registrado, e não são repassados ' +
            'para propaganda de terceiros. Você pode pedir a correção ou a exclusão a qualquer momento.</div>'
        }),
        F('banco', 'Banco', 'select', { opcoes: BANCOS }),
        F('agencia', 'Agência', 'texto', { mask: 'num', ph: '0000' }),
        F('conta', 'Conta com dígito', 'texto', { ph: '00000-0' }),
        F('tipo_conta', 'Tipo de conta', 'chips', { opcoes: ['Corrente', 'Poupança'] }),
        F('pix', 'Chave PIX'),
        F('favorecido', 'Favorecido da conta'),
        F('cpf_cnpj_favorecido', 'CPF do favorecido', 'texto', { mask: 'cpf', travado: true })
      ])
    ])
  ];
  // Índice da etapa opcional (bancários) e decisão tomada no Cód. 2: 'pular' | 'preencher'.
  const OPCIONAL = etapas.length - 1;
  LS.termos.registrar('investidores', 'lgpd', {
    titulo: 'Termo de tratamento dos dados pessoais (LGPD)',
    texto: () => window.InvestidoresTermo?.html?.({}) || ''
  });
  const aceites = [
    F('aceite_lgpd', 'Li e concordo com o tratamento dos meus dados pessoais pela Rede Love Sale.', 'aceite', {
      span: 3,
      // Padrão "· VER TERMO" (16/12/2026); o texto (termo.js) é catalogado no Controle de Termos pelo kit.
      html: LS.termos.rotulo('Li e concordo com o tratamento dos meus dados pessoais pela Rede Love Sale', 'investidores', 'lgpd', { act: 'ler-termo' })
    }),
    F('autorizou_consulta', 'Autorizo o envio do meu nome e CPF ao correspondente bancário para análise de crédito.', 'aceite', {
      req: false,
      span: 3,
      se: precisaAnaliseCredito
    }),
    F('autoriza_oportunidades', 'Autorizo receber oportunidades de imóveis pelo WhatsApp e e-mail.', 'aceite', { req: false, span: 3 })
  ];
  const status = (txt, cor) => ({ txt, cor });
  const STATUS = {
    novo: status('NOVO', 'amarelo'),
    atendimento: status('EM ATENDIMENTO', 'azul'),
    aguardando: status('AGUARDANDO IMÓVEL', 'cinza'),
    compra: status('COMPRA REALIZADA', 'verde'),
    inativo: status('INATIVO', 'cinza')
  };
  // Explicação do status mostrada à ADM ao clicar no selo.
  const STATUS_ADM = {
    novo: 'O investidor aguarda o início do atendimento em até 24 horas.',
    atendimento: 'O responsável está atendendo o investidor.',
    aguardando: 'O investidor aguarda um novo imóvel compatível com o interesse dele.',
    compra: 'A compra do imóvel foi registrada pelo responsável.',
    inativo: 'A ADM desativou o cadastro. Ele pode ser reaberto pela ficha.'
  };
  const FIN = {
    simulacao: status('AGUARDANDO SIMULAÇÃO', 'amarelo'),
    analise: status('EM ANÁLISE NO BANCO', 'azul'),
    aprovado: status('CRÉDITO APROVADO', 'verde'),
    negado: status('CRÉDITO NEGADO', 'vermelho')
  };
  const CAP = {
    contato: status('AGUARDANDO CONTATO', 'amarelo'),
    visita: status('VISITA AGENDADA', 'azul'),
    captado: status('IMÓVEL CAPTADO', 'verde'),
    nao_captado: status('NÃO CAPTADO', 'vermelho')
  };
  const M = (n, para, titulo, texto, tag = 'CADASTRO') => ({ id: 'Cód. ' + n, para, titulo, texto, tag });
  // Cód. 1 a 5 = COD 1 a COD 5 da v3. Cód. 6 a 20 = avisos de fluxo das versões anteriores (renumerados, textos preservados).
  // "Responsável" = Corretor (CRT), Líder (LID) ou Rede Love Sale (Armando), conforme o roteamento por indicador_codigo.
  const MENSAGENS = [
    M(
      1,
      'Investidor',
      'Seja bem-vindo à Rede Love Sale',
      'Olá! Seja bem-vindo à Rede Love Sale. Para encontrarmos o imóvel certo para o seu investimento, complete o cadastro em 5 etapas. ' +
        'Toque em INICIAR CADASTRO.'
    ),
    M(
      2,
      'Investidor',
      'Dados bancários opcionais',
      'O cadastro bancário não será necessário nesse momento. ' + BANCARIOS_DEPOIS
    ),
    M(
      3,
      'Investidor',
      'Compra com até 3 parceiros',
      'Na compra com parceiros, até 3 investidores da rede dividem o valor do imóvel e o lucro na mesma proporção. ' +
        'Tudo fica registrado em contrato, com o apoio do seu responsável na Rede Love Sale.'
    ),
    M(4, 'Investidor', 'PARABÉNS ❤️', 'PARABÉNS, [nome_investidor]! ❤️ Seu cadastro de investidor está 100% concluído. Protocolo: [cod_investidor].'),
    M(
      5,
      'Investidor',
      'Perfil confirmado · contato em até 24 h',
      '[nome_investidor], seu perfil de investidor foi confirmado. ' +
        'Um especialista da Rede Love Sale vai falar com você pelo WhatsApp em até 24 horas.'
    ),
    M(
      6,
      'Investidor',
      'Continue seu cadastro',
      '[nome_investidor], seu cadastro está na etapa [etapa_atual] de 5. Faltam [etapas_faltantes] cadastros. Continue de onde parou.'
    ),
    M(
      7,
      'ADM interna',
      'Novo investidor',
      'Novo investidor: [nome_investidor] ([cod_investidor]). Busca: [tipo_imovel] em [cidades_compra]. Finalidade: [finalidade]. ' +
        'Compra: [forma_compra]. Responsável: [responsavel] · [origem_roteamento].'
    ),
    M(
      8,
      'Investidor',
      'Seu especialista',
      '[nome_investidor], [nome_corretor] será seu especialista em investimento na Rede Love Sale. O contato será pelo WhatsApp [whatsapp_corretor].',
      'AVISOS'
    ),
    M(
      9,
      'Responsável',
      'Novo investidor para atender',
      '[nome_corretor], você recebeu [nome_investidor] ([cod_investidor]). Busca: [tipo_imovel] em [cidades_compra]. ' +
        'Valor disponível: [valor_dinheiro]. FGTS: [valor_fgts]. Inicie o atendimento em até 24 horas.',
      'AVISOS'
    ),
    M(
      10,
      'ADM Financiamentos',
      'Novo pedido de pré-análise de crédito',
      '[nome_investidor] ([cod_investidor]) ainda não tem crédito aprovado. Entrada: [valor_dinheiro]. FGTS: [valor_fgts]. ' +
        'Imóvel: [tipo_imovel] em [cidades_compra]. [situacao_credito]',
      'FINANCIAMENTO'
    ),
    M(
      11,
      'Investidor',
      'Pré-análise em andamento',
      '[nome_investidor], recebemos seu interesse em comprar com financiamento. ' +
        'O correspondente bancário da rede vai fazer a pré-análise e falar com você.',
      'FINANCIAMENTO'
    ),
    M(
      12,
      'Investidor',
      'Crédito aprovado',
      'Boa notícia, [nome_investidor]! Seu crédito foi aprovado no valor de [valor_aprovado]. Vamos buscar o imóvel ideal dentro desse valor.',
      'FINANCIAMENTO'
    ),
    M(
      13,
      'Investidor',
      'Crédito negado',
      '[nome_investidor], o banco não aprovou o crédito nesta análise. Nosso time vai verificar outras opções e falará com você.',
      'FINANCIAMENTO'
    ),
    M(
      14,
      'ADM Novos Imóveis',
      'Nova captação',
      '[nome_investidor] ([cod_investidor]) tem imóvel para vender ([motivo_captacao]). Captador: [captador]. ' +
        'Entre em contato para captar o imóvel.',
      'CAPTAÇÃO'
    ),
    M(
      15,
      'Investidor',
      'Contato da captação',
      '[nome_investidor], vamos ajudar você a vender seu imóvel. [captador] vai falar com você e agendar uma visita.',
      'CAPTAÇÃO'
    ),
    M(
      16,
      'Investidor',
      'Imóvel compatível',
      '[nome_investidor], encontramos uma oportunidade no seu perfil: [tipo_imovel] em [cidade_imovel]. Valor: [valor_imovel].',
      'AVISOS'
    ),
    M(
      17,
      'Responsável',
      'Oportunidade para seu investidor',
      '[nome_corretor], entrou um imóvel compatível com [nome_investidor]: [cod_imovel], [tipo_imovel], [valor_imovel]. Agende a visita.',
      'AVISOS'
    ),
    M(
      18,
      'Investidor',
      'Compra realizada',
      'PARABÉNS, [nome_investidor]! Sua compra do imóvel [cod_imovel] foi concluída. Obrigado por investir com a Rede Love Sale.',
      'AVISOS'
    ),
    {
      ...M(19, 'Investidor', 'Atualização de perfil', '[nome_investidor], seu perfil mudou? Atualize valor disponível, cidades e finalidade.', 'AVISOS'),
      sugestao: true
    },
    M(
      20,
      'ADM interna',
      'Investidor sem atendimento em 24 h',
      '[nome_investidor] ([cod_investidor]) está há mais de 24 horas sem início de atendimento. Responsável: [responsavel]. ' +
        'Verifique e realoque se precisar.',
      'AVISOS'
    )
  ];
  // Rede Love Sale: responsável de quem chega sem indicação (ou com indicador que não pode atender).
  const REDE = { tipo: 'ADM', id: 'ADM', nome: 'Rede Love Sale · Armando Ferrari Neto', whatsapp: '' };
  const tipoResponsavel = x => (x?.tipo === 'LID' ? 'Líder' : x?.tipo === 'CRT' ? 'Corretor' : 'Rede Love Sale');
  // Pendentes: a ADM define quem atende. Cadastrados: a ADM acompanha o trabalho do responsável.
  const ESTACOES_PENDENTES = [{ v: 'novo', txt: 'Novos 24h', guia: 'Defina o responsável ou atenda pela Rede.', adm: true }];
  const ESTACOES_CADASTRADOS = [
    { v: 'atendimento', txt: 'Em atendimento', guia: 'Acompanhe os imóveis ofertados.' },
    { v: 'aguardando', txt: 'Aguardando imóvel', guia: 'Acompanhe a busca por um imóvel.' },
    { v: 'compra', txt: 'Compra realizada', guia: 'Consulte as compras concluídas.' }
  ];
  const FILTRO_ATRASADOS = { v: 'atrasado', txt: 'Passou de 24h', guia: 'Realoque o responsável.', ico: '⏰', adm: true };
  const INTERESSES = {
    leiloes: { txt: 'Mais informações de leilões', se: d => d.info_leiloes === 'Sim' },
    outro_corretor: { txt: 'Já viu imóvel com outro corretor', se: d => !!String(d.imovel_outro_corretor || '').trim() },
    parceiros: { txt: 'Compra com até 3 parceiros', se: d => (d.formas_compra || []).includes(PARCEIROS) }
  };
  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Cadastrar o perfil de investimento e identificar imóveis compatíveis.'] },
    { titulo: 'Vantagens', itens: ['Receber atendimento de um corretor especialista.'] },
    {
      titulo: 'Regras em resumo',
      itens: [
        'Complete as 4 etapas obrigatórias; os dados bancários (etapa 5) são opcionais e podem ficar para depois.',
        'Quem indicou você (código) passa a ser o seu responsável; sem indicação, a Rede Love Sale atende ou encaminha a um especialista.',
        'Crédito ainda não aprovado vai para a pré-análise do correspondente bancário, só com a sua autorização.'
      ]
    }
  ];
  return {
    BANCOS, etapas, aceites, cidades, formas, PARCEIROS, FINANCIADO, EXPERIENCIAS, OPCIONAL, REDE, INTERESSES,
    QUALQUER_COMPRA, cidadesSugeridas, opcoesCompra, compraEmQualquerCidade, cidadesCompra, regioesCompra, precisaAnaliseCredito,
    ESTACOES_PENDENTES, ESTACOES_CADASTRADOS, tipoResponsavel, FILTRO_ATRASADOS, STATUS, STATUS_ADM, FIN, CAP, MENSAGENS, TUTORIAL
  };
})();
