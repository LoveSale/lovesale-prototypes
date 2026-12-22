/* Terrenos · especificação do módulo (documento "Cadastro de Terrenos"): 8 cadastros, opções, mensagens COD 1 a 15, termos, ações e grades.
   Os números dos campos, os textos e a ordem seguem o documento. Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, m, OPCOES, NAO_SEI, SO_POSSE, INVENTARIO, numero } = K;
  const CONDOMINIO = 'Em condomínio';
  const FINANCIAMENTO = 'Financiamento / hipoteca';
  const SEM_NUMERO = 'S/N';
  const sim = id => d => d[id] === 'Sim';
  const comissao = d => (/^\d+%$/.test(d.bonus || '') ? parseInt(d.bonus, 10) : K.COMISSAO); // o bônus substitui os 6%
  const comissaoEmReais = d => K.moeda((K.centavos(d.valor_venda) * comissao(d)) / 100);
  // Área construível: com "Não sei" ou sem medida fica vazia, nunca zero.
  function construivel(d, area = d._metragem) {
    const total = area * numero(d.coeficiente);
    return Number.isFinite(total) && total > 0 ? K.m2(total) : '';
  }
  const contaConstruivel = d => (construivel(d) ? construivel(d) + ' (' + K.decimal(d._metragem) + ' m² × ' + K.decimal(numero(d.coeficiente)) + ')'
    : 'Depende da metragem e do coeficiente');

  const TERMO_1 = 'Declaro que os dados do terreno foram informados pelo proprietário e conferidos por mim, e que aceito as regras de captação e ' +
    'atualização da Rede Love Sale.';

  const etapas = [
    {
      slug: 'inicial', nome: 'Inicial', titulo: 'Cadastro inicial do terreno', sub: 'Onde fica e qual o tamanho do terreno', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
          f('tipo', '1. Tipo de terreno', 'chips', { span: 3, opcoes: ['Residencial', 'Comercial', 'Misto', CONDOMINIO] }),
          ...K.camposEndereco({ cep: 2, rua: 4, bairro: 5, cidade: 6 },
            f('numero', '3. Número', 'cp-ns', { ph: 'Nº', ns: SEM_NUMERO, nsTxt: 'S/N (sem número)', span: 2 })),
          f('complemento', '7. Lote / quadra / complemento', 'texto', { span: 3, ph: 'Ex.: Lote 12 · Quadra B', se: d => d.numero === SEM_NUMERO,
            dica: 'Obrigatório quando o terreno não tem número.' }),
          op('complemento', '7. Lote / quadra / complemento', 'texto', { span: 3, ph: 'Ex.: Lote 12 · Quadra B', se: d => d.numero !== SEM_NUMERO }),
          op('pino', '📍 Pino do terreno no mapa', 'texto', { span: 3, ph: 'Cole aqui o link ou as coordenadas do pino' })
        ]),
        sec('PARTE 2 · TAMANHO', 'O app calcula o m² sozinho.', [
          f('irregular', '8. Terreno é irregular?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          ...K.camposMedidas({ frente: '9 / 12', profundidade: 10, total: 11, fundos: 13, lat_dir: 14, lat_esq: 15, aprox: 16 }, 'Profundidade'),
          f('topografia', '17. Topografia', 'chips', { span: 3, opcoes: ['Plano', 'Aclive', 'Declive'] }),
          f('posicao', '18. Terreno', 'chips', { span: 3, opcoes: ['Esquina', 'Meio de quadra'] }),
          op('obs', '19. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Proprietários', sub: 'Quem é dono do terreno', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 20, contato: 30, destino: 31, outros: 32, obs: 33 }, K.blocoProprietario({
        doc: 21, nome: 22, cel: 23, email: 24, rep_nome: 25, rep_cpf: 26, civil: 27, conj_nome: 28, conj_cpf: 29
      }, true))
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Documentação', sub: 'Situação legal do terreno',
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no final dos cadastros.', [
        f('tipo', '34. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        f('inventariante', '35. Nome do inventariante', 'texto', { span: 2, ph: 'Nome completo', se: d => d.tipo === INVENTARIO }),
        f('inventariante_cel', '36. Contato do inventariante', 'texto', { mask: 'tel', se: d => d.tipo === INVENTARIO }),
        op('detalhes', '37. Detalhes', 'area', { span: 3, linhas: 2 }),
        f('matricula', '38. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959', se: d => d.tipo !== SO_POSSE }),
        f('cartorio', '39. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos', se: d => d.tipo !== SO_POSSE }),
        op('matricula', '38. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959', se: d => d.tipo === SO_POSSE }),
        op('cartorio', '39. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos', se: d => d.tipo === SO_POSSE }),
        f('iptu', '40. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
        op('loteamento', '41. O lote é de loteamento registrado?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
        op('loteamento_registro', '42. Se sim: nº do registro do loteamento', 'texto', { ph: 'Nº do registro', se: sim('loteamento') }),
        op('clausula', '43. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs_doc', '44. Observações da documentação', 'area', { span: 3, linhas: 5 }),
        op('obs', '45. Observações gerais', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'potencial', nome: 'Potencial', titulo: 'Potencial de construção', sub: 'O que pode ser construído no terreno',
      secoes: [
        sec('PARTE 1 · ZONEAMENTO E ÁREA', 'Valores para uma ideia inicial: não substituem a consulta à prefeitura.', [
          op('zoneamento', '46. Qual o tipo de zoneamento atual?', 'cp-ns', { ph: 'Ex.: ZM-2' }),
          f('uso', '47. Uso permitido', 'multi', { span: 2, opcoes: ['Residencial', 'Comercial', 'Misto', NAO_SEI], exclusivo: NAO_SEI }),
          op('coeficiente', '48. Coeficiente de aproveitamento', 'cp-ns', { ph: 'Ex.: 2,0', valida: K.medida }),
          op('ocupacao', '49. Taxa de ocupação (%)', 'cp-ns', { ph: 'Ex.: 70', un: '%', valida: K.porcento }),
          op('andares', '50. Altura / nº de andares máximo', 'cp-ns', { ph: 'Ex.: 4 andares' }),
          op('recuo', '51. Recuo frontal (m)', 'cp-ns', { ph: 'Ex.: 4,00', un: 'metros', valida: K.medida }),
          f('construivel', '52. Área construível estimada', 'cp-calc', {
            span: 2, calc: contaConstruivel, nota: 'Valor estimado: não substitui a consulta à prefeitura.'
          }),
          f('projeto', '53. Tem projeto aprovado na prefeitura?', 'chips', { span: 3, opcoes: ['Não', 'Sim', 'Em aprovação'] })
        ]),
        sec('PARTE 2 · INFRAESTRUTURA E RESTRIÇÕES', '', [
          op('infra', '54. Infraestrutura na rua', 'multi', { span: 3, opcoes: ['Água', 'Esgoto', 'Energia', 'Asfalto', 'Gás'] }),
          op('preservacao', '55. Existe área de preservação no terreno?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
          op('preservacao_pct', '56. Se sim: qual a porcentagem de área para preservação nesse local?', 'texto', {
            span: 3, ph: 'Ex.: 20%', un: '%', valida: K.porcento, se: sim('preservacao')
          }),
          op('faixa', '57. Existe faixa onde não se pode construir (rio, rodovia, linha de energia)?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
          op('arvores', '58. Existem árvores no lote?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('sondagem', '59. Já possui sondagem do solo feita por empresa idônea?', 'chips', {
            span: 3, opcoes: OPCOES.naoSimNaoSei, dica: 'Se sim: anexar o laudo no cadastro 8.'
          }),
          op('obs', '60. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do terreno', sub: 'Condições de pagamento aceitas pelo proprietário',
      secoes: [
        sec('PARTE 1 · VALORES', '', [
          f('valor_venda', '61. Valor de venda pedido', 'texto', { mask: 'moeda' }),
          op('valor_entrada', '62. Valor de entrada', 'texto', { mask: 'moeda' }),
          op('preco_m2', '', 'cp-botao', { act: 'cp-obra', txt: '🚧 PREÇO POR M² DA REGIÃO', nota: 'em construção' }),
          f('quitado', '63. O terreno está quitado?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          op('saldo', '64. Valor do saldo devedor aproximado', 'texto', { mask: 'moeda', se: d => d.quitado === 'Não' }),
          op('banco', '65. Banco que detém o financiamento', 'chips', {
            span: 2, opcoes: ['Caixa', 'Bradesco', 'Itaú', 'Santander', 'Outro'], se: d => d.quitado === 'Não'
          }),
          op('prestacao', '66. Valor da prestação mensal do financiamento', 'texto', { mask: 'moeda', se: d => d.quitado === 'Não' })
        ]),
        sec('PARTE 2 · PERMUTAS', '', [
          f('aceita_veiculo', '67. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('valor_veiculo', '68. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: sim('aceita_veiculo') }),
          f('aceita_imovel', '69. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('valor_imovel', '70. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: sim('aceita_imovel') }),
          f('troca_area', '71. Estuda troca de área em imóvel construído?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('troca_pct', '72. Se sim: qual % na troca?', 'select', {
            opcoes: Array.from({ length: 10 }, (_, i) => (i + 1) * 10 + '%'), busca: false, se: sim('troca_area')
          }),
          op('troca_unidades', '73. Se sim: aceita quais unidades?', 'multi', {
            span: 2, opcoes: ['Unidades prontas', 'Unidades na planta'], se: sim('troca_area')
          })
        ]),
        sec('PARTE 3 · COMISSÃO', '', [
          f('comissao', '74. Comissão fechada com os proprietários', 'cp-calc', { calc: () => K.COMISSAO + '% (fixo)' }),
          op('bonus', '75. Existe bônus de comissão autorizado pelo proprietário? Qual?', 'chips', { span: 2, opcoes: ['Não', '7%', '8%', '9%', '10%'],
            dica: 'O bônus substitui os 6%.' }),
          f('comissao_valor', '76. Comissão em reais', 'cp-calc', {
            calc: d => (comissaoEmReais(d) ? comissaoEmReais(d) + ' (' + comissao(d) + '%)' : 'Depende do valor de venda')
          }),
          op('obs', '77. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o terreno',
      secoes: K.secoesDividas({
        imovel: 'terreno', n: { existe: 78, tipos: 79, credor: 80, valor: 81, situacao: 82, processo: 83, obs: 85 },
        nota: '"Não sei" cria uma pendência: pedir a certidão.',
        tipos: d => OPCOES.tiposDivida.filter(t => t !== 'Condomínio atrasado' || d._condominio)
      })
    },
    {
      slug: 'fotos', nome: 'Fotos', titulo: 'Fotos e vídeos do terreno', sub: 'Mínimo de 4 e máximo de 15 fotos',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '87. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'anexos', nome: 'Documentos', titulo: 'Anexar documentos do terreno', sub: 'Documentos separados: proprietários e imóvel',
      secoes: [sec('OBSERVAÇÕES E DECLARAÇÃO', '', [
        op('obs', '88. Observações gerais', 'area', { span: 3, linhas: 5 }),
        f('termo1', 'Termo 1', 'aceite', { span: 3, html: '<b>Termo 1 · </b>' + TERMO_1 })
      ])]
    }
  ];

  const TERMOS = {
    1: { titulo: 'Responsabilidade do corretor', quem: K.AO_CORRETOR, texto: TERMO_1 },
    2: { titulo: 'Autorização de venda do proprietário', quem: 'Proprietário',
      texto: 'Autorizo o corretor e a Rede Love Sale a oferecer e anunciar meu terreno pelo valor informado, com comissão de [comissão]% sobre a ' +
        'venda, pelo prazo de [prazo].' },
    3: { titulo: 'Consulta SPC e Serasa', quem: 'Proprietário',
      texto: 'Autorizo a consulta do meu CPF no SPC e na Serasa, somente para a negociação deste terreno.' },
    4: { titulo: 'Uso de dados e documentos (LGPD)', quem: 'Proprietário',
      texto: 'Estou ciente de que meus dados e documentos serão usados para a venda do terreno e vistos apenas por quem participa da negociação.' },
    5: { titulo: 'Envio a construtores', quem: K.AO_CORRETOR,
      texto: 'Declaro que os contatos das planilhas são meus e podem receber ofertas de terrenos.' }
  };

  const CORRETOR = 'Corretor';
  const DONO = 'Proprietário';
  const MENSAGENS = {
    1: m('Antes de iniciar o cadastro', K.ADM, CORRETOR, [
      'Olá, [nome do corretor]!',
      'Você vai cadastrar um terreno em 8 passos. Tenha em mãos a matrícula, o carnê do IPTU e os dados dos proprietários.',
      'Pode parar e continuar depois: tudo fica salvo.'
    ], ['INICIAR CADASTRO'], { quando: 'Ao entrar no módulo, antes do cadastro 1' }),
    2: m('Terreno já em nossa rede', K.ADM, CORRETOR, [
      'Olá corretor! Terreno já em nossa rede.',
      'Ao colocar o endereço do novo terreno captado, foi identificado que esse terreno já se encontra na rede de maneira exclusiva.',
      'O corretor captador: [nome do captador]',
      'A exclusividade será mantida até que a venda seja concluída ou caso o captador não cumpra as regras de atualização do terreno.'
    ], ['ENTENDI'], { quando: 'Ao digitar o endereço, se o terreno já estiver na rede' }),
    3: m('Cadastro com pendências', K.ADM, CORRETOR, [
      'Faltam informações no terreno [código do terreno].', 'Pendências: [lista de pendências].', 'Complete para o terreno poder ser anunciado.'
    ], ['COMPLETAR AGORA'], { quando: 'Ao ENVIAR CADASTRO DO TERRENO com algo faltando' }),
    4: m('Confira a metragem', K.ADM, CORRETOR, [
      'A metragem digitada é [m² digitado]. Confira se é igual à da matrícula.',
      'O valor oficial é o da matrícula ou do levantamento topográfico. Confira antes de continuar.'
    ], ['CONFERIR MEDIDAS', 'ESTÁ CERTO · CONTINUAR PARA O CADASTRO 2'], { quando: 'Ao salvar o cadastro 1' }),
    5: m('Atenção com a documentação', K.ADM, CORRETOR, [
      'Este terreno está como [tipo de documentação].', 'A venda pode exigir etapas a mais. Fale com o jurídico antes de receber proposta.'
    ], ['ENTENDI'], { quando: 'Ao salvar o cadastro 3 com só posse ou inventário em aberto' }),
    6: m('Terreno com dívidas', K.ADM, CORRETOR, [
      'As dívidas informadas somam [total das dívidas].',
      'Combine com os proprietários como serão pagas e anexe os comprovantes no Cadastro 8.'
    ], ['ENTENDI'], { quando: 'Ao salvar o cadastro 6 com dívidas' }),
    7: m('Cadastro enviado', K.ADM, CORRETOR, [
      'Parabéns, [nome do corretor]!', 'O terreno [código do terreno] foi enviado com sucesso.', 'Próximo passo: a autorização de venda do proprietário.'
    ], ['PEDIR AUTORIZAÇÃO'], { quando: 'Ao ENVIAR CADASTRO DO TERRENO completo' }),
    8: m('Autorização de venda', K.ADM, DONO, [
      'Olá, [nome do proprietário]!',
      'O corretor [nome do corretor] cadastrou seu terreno em [endereço], por [valor de venda], na Rede Love Sale.',
      'Leia a autorização de venda, com a comissão de [comissão]%, e confirme se estiver de acordo.'
    ], ['LER E AUTORIZAR'], { quando: 'No botão PEDIR AUTORIZAÇÃO · vai ao zap do contato para venda' }),
    9: m('Consulta SPC e Serasa', K.ADM, DONO, [
      'Olá, [nome do proprietário]!', 'Para dar segurança à venda, pedimos sua autorização para consultar SPC e Serasa no seu CPF.',
      'A consulta só é feita depois do seu aceite.'
    ], ['LER E RESPONDER'], { quando: 'Na ação 1 · vai ao zap de cada proprietário' }),
    10: m('Novo pedido de consulta', K.ADM, 'Correspondente bancário', [
      'Há um novo pedido de SPC e Serasa do terreno [código do terreno].', 'O aceite do proprietário já está registrado.'
    ], ['ABRIR GRID'], { quando: 'Quando o proprietário aceita a consulta' }),
    11: m('Novo terreno para construir', K.ADM, 'Construtor', [
      'Olá, [nome do construtor]!',
      'Novo terreno em [bairro / cidade]: [metragem], zoneamento [zoneamento], área construível estimada [área construível].',
      'Valor: [valor de venda]. Troca por área: [sim/não e %].'
    ], ['QUERO CONHECER'], { quando: 'Na ação 3, para os contatos das planilhas' }),
    12: m('Atualize seu terreno', K.ADM, CORRETOR, [
      'O terreno [código do terreno] precisa ser atualizado até [data limite].', 'Confirme preço e disponibilidade para manter sua exclusividade.'
    ], ['ATUALIZAR AGORA'], { quando: 'Antes de vencer o prazo de atualização' }),
    13: m('Exclusividade encerrada', K.ADM, CORRETOR, [
      'O prazo de atualização do terreno [código do terreno] venceu.',
      'Pelas regras da rede, a exclusividade foi encerrada e o terreno pode ser captado por outro corretor.'
    ], ['VER REGRAS'], { quando: 'Quando o prazo de atualização vence' }),
    14: m('Terreno vendido', K.ADM, 'Corretor e rede', ['O terreno [código do terreno] foi vendido.', 'Todos os anúncios devem ser retirados.'],
      ['ENTENDI'], { quando: 'Quando o terreno é marcado como vendido' }),
    15: m('Antes de abrir o cadastro 4', K.ADM, CORRETOR, [
      'Atenção!', 'As informações do próximo cadastro não serão interpretadas como oficiais.',
      'Elas serão usadas somente para uma ideia inicial do potencial do terreno.',
      'As informações finais e definitivas serão fornecidas por documentos e órgãos competentes.'
    ], ['ENTENDI · CONTINUAR PARA O CADASTRO 4'], { quando: 'Sempre que o cadastro 4 é aberto' })
  };
  Object.values(MENSAGENS).forEach(x => { x.assinatura = 'Att. Equipe Love Sale.'; });

  const cidadeBairro = d => [String(d.cidade_uf || '').split(' / ')[0], d.bairro].filter(Boolean).join(' / ') || '—';
  const troca = d => (d.troca_area === 'Sim' ? 'Sim' + (d.troca_pct ? ', ' + d.troca_pct : '') : 'Não');
  // zoneamento "Não sei" aparece como não informado para quem está de fora
  const zona = d => (d.zoneamento && d.zoneamento !== NAO_SEI ? d.zoneamento : 'não informado');
  const area = r => K.metragem(r.dados.inicial);
  const valor = r => K.moeda(K.centavos(r.dados.financeiro.valor_venda)) || '—';

  window.CaptacaoDados = Object.freeze({
    MOD: { codigo: 'terrenos', nome: 'Terrenos', um: 'terreno', plural: 'terrenos', sigla: 'T', ns: 'ls-terrenos-v1' },
    etapas, TERMOS, MENSAGENS,
    ORDEM_MENSAGENS: [1, 2, 4, 5, 15, 6, 3, 7, 8, 9, 10, 11, 12, 13, 14],
    // Mensagem de cada momento. 0 = o documento não tem mensagem para esse momento.
    CODS: { inicio: 1, duplicado: 2, pendencias: 3, enviado: 7, exclusividade: 0, prazo: 0, vencido: 0, documento: 0, autorizacao: 8, spc: 9, atualizar: 12,
      encerrada: 13, vendido: 14, construtor: 11 },
    ANTES: { potencial: 15 },
    AO_SALVAR: {
      inicial: () => 4,
      documentacao: d => ([SO_POSSE, INVENTARIO].includes(d.tipo) ? 5 : 0),
      dividas: (d, total) => (total > 0 ? 6 : 0)
    },
    PRAZO_HORAS: 0, // Terrenos não tem a regra das 72 horas: a exclusividade depende de atualizar o cadastro
    DIAS_ATUALIZACAO: 30, // valor de teste: o gestor ainda vai definir o prazo (ponto 1 da lista do documento)
    DIAS_AVISO: 5,
    PRAZO_AUTORIZACAO: 'prazo a definir', // ponto 2 da lista do documento
    EXCLUSIVO_COM: ['inicial'],
    PRECISA_AUTORIZACAO: true,
    LINK_PROPRIETARIO: false, // sugestão ainda sem resposta do gestor no documento
    TERMO_INICIO: 0,
    COMPARA_DOCUMENTO: true, // terreno repetido também por matrícula e IPTU: lote muitas vezes não tem número
    FOTOS: {
      min: 4, max: 15, camera: true,
      categorias: [
        { v: 'FRENTE', txt: 'Frente', ico: '🌳', obrig: true }, { v: 'FUNDOS', txt: 'Fundos', ico: '🌿', obrig: true },
        { v: 'LATERAL', txt: 'Lateral', ico: '📐', obrig: true }, { v: 'RUA', txt: 'Rua', ico: '🛣️', obrig: true },
        { v: 'OUTRAS', txt: 'Outras fotos', ico: '📷' }
      ]
    },
    NUMERO_TOTAL: 84,
    DOCS: {
      donos: [['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍', { casado: true }],
        ['NEGATIVAS', 'Certidões negativas', '✅', { validade: true }]],
      pessoais: [],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['CONDOMINIO', 'Condomínio', '🏢'], ['ONUS', 'Certidão de ônus', '⚖️', { validade: true }], ['PROJETO', 'Projeto / uso do solo', '📐'],
        ['DIVIDAS', 'Comprovantes das dívidas', '💳'], ['SONDAGEM', 'Laudo de sondagem', '🧪']]
    },
    CERTIDOES: null,
    ACOES: [
      { v: 'SPC', ico: '🔎', txt: 'Quero SPC e Serasa dos proprietários', destino: 'Vai em grid para o correspondente bancário (grid 4), depois do aceite.' },
      { v: 'CONTRATO', ico: '🖋', txt: 'Quero fazer contrato de exclusividade com proprietários',
        destino: 'Abre o setor de contratos (grid 5). A assinatura digital entra com o backend.' },
      { v: 'CONSTRUTORES', ico: '🏗️', txt: 'Quero enviar para meus construtores', anuncio: true, destino: 'Anexe até 3 planilhas de construtores.' },
      { v: 'INSTAGRAM', ico: '📸', txt: 'Quero fazer anúncio Instagram', anuncio: true, destino: 'Anúncio pronto para revisar e publicar.' },
      { v: 'FACEBOOK', ico: '👍', txt: 'Quero fazer anúncio Facebook', anuncio: true, destino: 'Anúncio pronto para revisar e publicar.' },
      { v: 'GRUPO_ZAP', ico: '💬', txt: 'Quero enviar para meu grupo de zap', anuncio: true, zap: true, destino: 'Texto pronto para o seu grupo.' }
    ],
    GRADES: [
      { id: 'cadastro', aba: 'Em cadastro', titulo: 'GRID 1 · TERRENOS EM CADASTRO', origem: 'Cadastros 1 a 8 ainda não enviados',
        destino: 'Área do corretor captador' },
      { id: 'captados', aba: 'Captados', titulo: 'GRID 2 · MEUS TERRENOS CAPTADOS', origem: 'Botão ENVIAR CADASTRO DO TERRENO',
        destino: 'Área do corretor captador e da equipe (a definir)' },
      { id: 'rede', aba: 'Na rede', titulo: 'GRID 3 · TERRENOS NA REDE', origem: 'Terrenos autorizados pelo proprietário',
        destino: 'Área de todos os corretores da rede' },
      { id: 'spc', aba: 'SPC e Serasa', titulo: 'GRID 4 · PEDIDOS DE SPC E SERASA', origem: 'Botão QUERO SPC E SERASA',
        destino: 'Área do correspondente bancário' },
      { id: 'contratos', aba: 'Contratos', titulo: 'GRID 5 · CONTRATOS DE EXCLUSIVIDADE', origem: 'Botão QUERO FAZER CONTRATO DE EXCLUSIVIDADE',
        destino: 'Setor de contratos da ADM' },
      { id: 'construtores', aba: 'Construtores', titulo: 'GRID 6 · ENVIOS PARA CONSTRUTORES', origem: 'Botão QUERO ENVIAR PARA MEUS CONSTRUTORES',
        destino: 'Área do corretor · área do construtor (a definir)' },
      { id: 'repetidas', aba: 'Captação repetida', titulo: 'GRID 7 · TENTATIVAS DE CAPTAÇÃO REPETIDA', origem: 'Verificação de endereço do cadastro 1',
        destino: 'ADM interna · setor a definir' }
    ],
    GRADE_CAPTADOS: {
      colunas: ['Código', 'Bairro', 'm²', 'Valor', 'Status'], linha: r => [r.dados.inicial.bairro || '—', K.m2(area(r)) || '—', valor(r), { status: true }]
    },
    GRADE_REDE: {
      colunas: ['Código', 'Cidade / bairro', 'm²', 'Zoneamento', 'Valor'],
      linha: r => [cidadeBairro(r.dados.inicial), K.m2(area(r)) || '—', zona(r.dados.potencial), valor(r)],
      acao: { v: 'proposta', ico: '📝', txt: 'Proposta' }
    },
    contexto: (dados, slug) => (slug === 'potencial' ? { _metragem: K.metragem(dados.inicial) }
      : slug === 'dividas' ? { _condominio: dados.inicial.tipo === CONDOMINIO } : {}),
    // Terreno não quitado: o saldo devedor já abre no cadastro 6 como financiamento, sem somar duas vezes.
    aoAbrir: {
      dividas(d, dados) {
        const fin = dados.financeiro;
        if (d.existe || fin.quitado !== 'Não') return;
        Object.assign(d, { existe: 'Sim', tipos: [FINANCIAMENTO], n: 1, d1_tipo: FINANCIAMENTO });
        if (fin.banco && fin.banco !== 'Outro') d.d1_credor = fin.banco;
        if (fin.saldo) d.d1_valor = fin.saldo;
      }
    },
    // Pendências que não são campo vazio: "Não sei" nas dívidas sai quando a certidão de ônus ou as negativas são anexadas.
    pendencias({ dividas, anexos }) {
      const tem = Object.entries(anexos.anexos || {}).some(([k, v]) => v.length && /(^ONUS|:NEGATIVAS)$/.test(k));
      return dividas.existe === NAO_SEI && !tem ? [{ slug: 'anexos', txt: 'Certidão das dívidas ("Não sei" no cadastro 6)' }] : [];
    },
    resumo: r => [r.dados.inicial.tipo, K.m2(area(r))].filter(Boolean).join(' · ') || '—',
    valor,
    comissao: r => comissao(r.dados.financeiro),
    ficha(r) {
      const { inicial: i, potencial: p, financeiro: v } = r.dados;
      return [['Tipo', i.tipo], ['Cidade / bairro', cidadeBairro(i)], ['Metragem', K.m2(area(r))], ['Topografia', i.topografia], ['Posição', i.posicao],
        ['Zoneamento', zona(p)], ['Área construível estimada', construivel(p, area(r))], ['Valor de venda', valor(r)], ['Troca por área', troca(v)]];
    },
    valores: r => ({
      'código do terreno': r.id, 'm² digitado': K.m2(area(r)), 'tipo de documentação': r.dados.documentacao.tipo || '—', 'valor de venda': valor(r),
      'comissão': String(comissao(r.dados.financeiro)), 'bairro / cidade': cidadeBairro(r.dados.inicial), metragem: K.m2(area(r)) || '—',
      zoneamento: zona(r.dados.potencial), 'área construível': construivel(r.dados.potencial, area(r)) || 'não informada',
      'sim/não e %': troca(r.dados.financeiro)
    }),
    VALORES_EXEMPLO: { 'tipo de documentação': 'Só posse' }, // prévia da COD 5
    TUTORIAL: [
      { titulo: 'O que separar antes de visitar o terreno', itens: ['Matrícula, carnê do IPTU, dados dos proprietários e o celular para as fotos.'] },
      { titulo: 'Como medir terreno regular e irregular', itens: [
        'Regular: frente × profundidade. Irregular: média da frente e dos fundos × média das laterais.',
        'Exemplo: frente 10, fundos 12, laterais 30 e 28 → 11 × 29 = 319 m² (aproximado). O valor oficial é o da matrícula.'
      ] },
      { titulo: 'Como cadastrar mais de um proprietário', itens: ['No cadastro 2, escolha a quantidade ou use ADICIONAR OUTRO PROPRIETÁRIO.'] },
      { titulo: 'Onde achar a matrícula e a inscrição do IPTU', itens: ['Matrícula: no Cartório de Registro de Imóveis (CRI). IPTU: no carnê da prefeitura.'] },
      { titulo: 'Como descobrir o zoneamento', itens: ['Na prefeitura da cidade. Se não souber, marque "Não sei": o cadastro não trava.'] },
      { titulo: 'Como enviar aos construtores e anunciar', itens: [
        'Envie o cadastro e peça a autorização do proprietário (COD 8). As ações 3 a 6 liberam depois do aceite.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Residencial', cep: '11060-001', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP', irregular: 'Sim',
        frente: '10 metros', fundos: '12 metros', lat_dir: '30 metros', lat_esq: '28 metros', topografia: 'Plano', posicao: 'Meio de quadra' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' },
      potencial: { zoneamento: 'ZM-2', uso: ['Residencial', 'Comercial'], coeficiente: '2,0', ocupacao: '70%', projeto: 'Não', infra: ['Água', 'Energia'] },
      financeiro: { valor_venda: 'R$ 450.000,00', valor_entrada: 'R$ 90.000,00', quitado: 'Sim', aceita_veiculo: 'Não', aceita_imovel: 'Não',
        troca_area: 'Sim', troca_pct: '30%', bonus: 'Não' },
      dividas: { existe: 'Não' },
      anexos: { termo1: true }
    }
  });
})();
