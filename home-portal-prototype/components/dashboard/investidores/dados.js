/* Investidores de Leilão · especificação do cadastro v3 mesclada (docs/modulos/investidores.md).
   Só descreve o módulo: 5 etapas (bancários opcional por último), status das grades da ADM, mensagens (Cód. 1 a 21) e tutorial.
   O desenho vem do kit. As regras ficam em lib/api/investidores.js. */
window.InvestidoresDados = (() => {
  'use strict';
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const etapa = (slug, nome, secoes) => ({
    slug,
    nome,
    titulo: 'Cadastro ' + nome.toLowerCase(),
    secoes: secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }))
  });
  // Principais cidades: a opção "Todas" marca estas. A lista do campo traz também todas as outras do Brasil.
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
    return [...new Set([...selecao.filter(cidade => ![QUALQUER_INVESTIMENTO, 'Outras'].includes(cidade)), ...outras])];
  };
  const todasCidades = [...new Set([...cidades, ...LS.lugares.cidadesUF()])];
  const opcoesCompra = d => [...new Set([QUALQUER_COMPRA, ...cidadesSugeridas(d), ...todasCidades,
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
    'Financiado com dinheiro de entrada e financiamento bancário'
  ];
  const faixas = (min, max, passo) => Array.from({ length: (max - min) / passo + 1 }, (_, i) => 'R$ ' + ((min + i * passo) * 1000).toLocaleString('pt-BR'));
  // v3 mesclada (docs/modulos/investidores.md §2): 1 Básico (sem endereço) · 2 Atividade · 3 Busca · 4 Financeiro ·
  // 5 Dados bancários OPCIONAL por último (Cód. 2 pergunta se quer preencher agora ou pular).
  // PARCEIROS: opção antiga da forma de compra. Desde 22/12/2026 é a pergunta `parceiros`; o texto só serve para migrar os registros.
  const PARCEIROS = 'Considera a compra com até 3 parceiros',
    FINANCIADO = formas[2];
  const PARCERIA = Object.freeze({ SIM: 'Sim', INFO: 'Sim, mas quero mais informações', SOZINHO: 'Quero comprar sozinho' });
  const precisaAnaliseCredito = d => (d.formas_compra || []).includes(FINANCIADO) && d.credito_aprovado === 'Não';
  const EXPERIENCIAS = ['Já comprei imóvel para investir', 'Será o meu 1º investimento'];
  const IDS_CONTA = { documento: 'cpf_cnpj_favorecido' };
  const BANCARIOS_DEPOIS = 'Você pode finalizar agora e informar seus dados bancários depois, quando for necessário.';
  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles. A data de nascimento segue em Atividade.
    LS.cadastroBasico.etapa({ modulo: 'investidores', act: 'ler-termo' }),
    etapa('atividade', 'Atividade', [
      sec('DADOS PESSOAIS', '', [
        F('estado_civil', 'Estado civil', 'select', { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'] }),
        F('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
        F('nacionalidade', 'Nacionalidade', 'select', { opcoes: ['Brasileira', 'Estrangeira'], inline: true, larguras: [1, 1], largura: '341px' }),
        F('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' })
      ], { identidade: true }),
      sec('ATIVIDADE ATUAL', 'Informe o que você faz hoje.', [
        F('trabalho_atual', 'Trabalho atual?'),
        F('tempo_servico', 'Tempo de serviço?')
      ]),
      sec('ONDE QUER INVESTIR', 'Escolha de 1 a 3 cidades ou marque todas.', [
        F('cidades_investimento', 'Em quais cidades quer investir?', 'multi', {
          lista: true,
          item: 'cidade',
          opcoes: [QUALQUER_INVESTIMENTO, ...todasCidades],
          max: 3,
          todas: 'Todas',
          opcoesTodas: cidades,
          span: 3
        }),
        // Só em cadastro antigo que marcou "Outras": hoje qualquer cidade é achada na própria lista.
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
          lista: true,
          item: 'cidade',
          opcoesDe: opcoesCompra,
          exclusivo: QUALQUER_COMPRA,
          span: 3
        }),
        // Só em cadastro antigo que escreveu cidades à parte.
        F('cidades_compra_outras', 'Adicionar outras cidades de compra', 'texto', {
          req: false,
          span: 3,
          dica: 'Se quiser, escreva a cidade e a UF, como Recife – PE. Separe as cidades por vírgulas.',
          se: d => !LS.vazio(d.cidades_compra_outras) && !compraEmQualquerCidade(d)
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
        F('parceiros', 'Considera a compra com até 3 parceiros?', 'chips', { opcoes: Object.values(PARCERIA), span: 3 }),
        F('credito_aprovado', 'Já tem crédito aprovado no banco?', 'bool', { span: 3, se: d => (d.formas_compra || []).includes(FINANCIADO) }),
        F('valor_dinheiro', 'Valor em dinheiro disponível', 'select', { opcoes: faixas(50, 1000, 10).concat('Acima de R$ 1.000.000') }),
        F('valor_fgts', 'Valor de FGTS disponível', 'select', { opcoes: ['Não disponho de FGTS', ...faixas(5, 300, 5)], req: false })
      ]),
      // A pergunta é o próprio título da seção (22/12/2026).
      sec('EXPERIÊNCIA COM INVESTIMENTO EM IMÓVEIS', '', [
        F('experiencia', 'Experiência com investimento em imóveis', 'multi', { opcoes: EXPERIENCIAS, span: 3, semRotulo: true })
      ]),
      sec('IMÓVEIS E OPORTUNIDADES', '', [
        F('imovel_para_venda', 'Tem algum imóvel para colocar à venda em qualquer cidade do estado de São Paulo?', 'bool', { span: 3 }),
        F('vender_antes', 'Precisa vender algum imóvel antes da compra?', 'bool', { span: 2 }),
        F('info_leiloes', 'Você tem interesse em receber os novos imóveis que se encontram dentro do seu perfil financeiro?', 'bool', {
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
        // Modelo padrão de dados bancários (kit). A conta pode ser no CPF ou no CNPJ que a pessoa informar (21/12/2026).
        // Nenhum campo é obrigatório (22/12/2026): o que for escrito só passa pela conferência do formato.
        ...LS.bancarios.campos({ ids: IDS_CONTA, documentoLivre: true, req: false })
      ])
    ])
  ];
  // Índice da etapa opcional (bancários) e decisão tomada no Cód. 2: 'pular' | 'preencher'.
  const OPCIONAL = etapas.length - 1;
  // Conta deixada para depois do envio (28/12/2026).
  const CONTA = LS.bancarios.depoisDoEnvio(etapas[OPCIONAL].secoes.map(s => ({ ...s, titulo: 'DADOS BANCÁRIOS', info: '' })), IDS_CONTA);
  LS.termos.registrar('investidores', 'lgpd', {
    titulo: 'Termo de tratamento dos dados pessoais (LGPD)',
    texto: () => window.InvestidoresTermo?.html?.({}) || ''
  });
  // Termos do fim do resumo (padrão do kit, 22/12/2026). O aceite LGPD vem marcado do cadastro básico.
  const aceites = LS.aceitesResumo.campos({ modulo: 'investidores', extras: [
    F('autorizou_consulta', 'Autorizo o envio do meu nome e CPF ao correspondente bancário para análise de crédito.', 'aceite', {
      req: false,
      span: 3,
      se: precisaAnaliseCredito
    })
  ] });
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
  const MENSAGENS = LS.mensagensPadrao.catalogar('investidores', [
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
      'Vamos explicar como funcionam as parcerias. Na compra com parceiros, até 3 investidores da rede dividem o valor do imóvel e o lucro na mesma proporção. ' +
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
    ),
    // Aparece na tela ao marcar "Sim" no interesse em novos imóveis (22/12/2026).
    M(
      21,
      'Investidor',
      'Novos imóveis do seu perfil',
      'Iremos enviar para você os novos imóveis que se encontram dentro do seu perfil financeiro.\n\n' +
        'Para receber também pelo WhatsApp e pelo e-mail, marque a autorização de oportunidades de imóveis no fim do cadastro.',
      'AVISOS'
    )
  ]);
  // Mensagens que só aparecem na tela do cadastro.
  LS.mensagensPadrao.catalogar('investidores', [
    { id: 'tem-imovel', para: 'Investidor', quando: 'Na tela, ao dizer que tem imóvel para vender.', titulo: 'Contato da captação',
      texto: 'Após o envio do cadastro, o corretor responsável pela captação entrará em contato para ajudar você a vender seu imóvel.' },
    { id: 'vender-antes', para: 'Investidor', quando: 'Na tela, ao dizer que precisa vender antes de comprar.', titulo: 'Contato da captação',
      texto: 'Em breve iremos entrar em contato com você para conhecer o imóvel que precisa vender, combinar uma visita e ajudar na venda antes da sua nova compra.\n\n' +
        'Para isso, é só concluir e enviar o seu cadastro.' },
    { id: 'analise-credito', para: 'Investidor', quando: 'Na tela, antes de pedir a análise de crédito.', titulo: 'Solicitar análise de crédito',
      texto: 'Ao autorizar, você permite que a Rede Love Sale envie seu nome e CPF ao correspondente bancário para análise de crédito.' },
    { id: 'cadastro-enviado', para: 'Investidor', quando: 'Na tela, ao enviar o cadastro.', titulo: 'PARABÉNS ❤️',
      texto: '[nome], todo o cadastro de investidor foi concluído com sucesso.\n\n[situacao]. [proximos_passos]' }
  ]);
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
    leiloes: { txt: 'Quer receber novos imóveis do perfil', se: d => d.info_leiloes === 'Sim' },
    outro_corretor: { txt: 'Já viu imóvel com outro corretor', se: d => !!String(d.imovel_outro_corretor || '').trim() },
    parceiros: { txt: 'Compra com até 3 parceiros', se: d => [PARCERIA.SIM, PARCERIA.INFO].includes(d.parceiros) },
    parceiros_info: { txt: 'Quer mais informações sobre parceiros', se: d => d.parceiros === PARCERIA.INFO },
    vender: { txt: 'Tem imóvel para vender', se: d => d.vender_antes === 'Sim' || d.imovel_para_venda === 'Sim' }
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
  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '💼', txt: 'Minha atividade', secao: 'atividade' },
    { ico: '🔎', txt: 'Busca de imóvel', secao: 'busca' },
    { ico: '💰', txt: 'Perfil financeiro', secao: 'financeiro' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'bancarios' },
    { ico: '🧭', txt: 'Minha etapa', v: 'acompanhar' }
  ]);
  return {
    BANCOS, ATALHOS, etapas, aceites, cidades, formas, PARCEIROS, PARCERIA, FINANCIADO, EXPERIENCIAS, OPCIONAL, CONTA, REDE, INTERESSES,
    QUALQUER_COMPRA, cidadesSugeridas, opcoesCompra, compraEmQualquerCidade, cidadesCompra, regioesCompra, precisaAnaliseCredito,
    ESTACOES_PENDENTES, ESTACOES_CADASTRADOS, tipoResponsavel, FILTRO_ATRASADOS, STATUS, STATUS_ADM, FIN, CAP, MENSAGENS, TUTORIAL
  };
})();
