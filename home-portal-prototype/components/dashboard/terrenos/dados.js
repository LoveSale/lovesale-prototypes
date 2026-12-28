/* Terrenos · especificação do módulo (documento "Cadastro de Terrenos" v2, 24/12/2026): 10 cadastros, mensagens, termos, ações e grades.
   Os textos seguem o documento. A ordem dos cadastros e a numeração seguida dos campos vêm dos ajustes do gestor (28/12/2026). Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, m, OPCOES, NAO_SEI, SO_POSSE, INVENTARIO, numero } = K;
  const CODIGO = 'terrenos';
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

  // Aviso fixo na tela do cadastro 5: no documento novo, substitui a mensagem que abria antes dele.
  const AVISO_POTENCIAL = 'Atenção, corretor! As informações deste cadastro não serão interpretadas como oficiais. Elas serão usadas somente para uma ' +
    'ideia inicial do potencial do terreno. As informações finais e definitivas serão fornecidas por documentos e órgãos competentes. ' +
    'Att. Equipe Love Sale.';

  const etapas = [
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Proprietários', sub: 'Quem é dono do terreno', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 1, contato: 9, destino: 10, outros: 11, obs: 12 }, K.blocoProprietario({
        doc: 2, nome: 3, cel: 4, email: 5, civil: 6, conj_nome: 7, conj_cpf: 8
      }, true))
    },
    {
      slug: 'inicial', nome: 'Imóvel', titulo: 'Cadastro inicial do terreno', sub: 'Onde fica e qual o tamanho do terreno', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
          f('tipo', '13. Tipo de terreno', 'chips', { span: 3, opcoes: ['Residencial', 'Comercial', 'Misto', CONDOMINIO] }),
          ...K.camposEndereco({ cep: 14, rua: 16, bairro: 17, cidade: 18 },
            f('numero', '15. Número', 'cp-ns', { ph: 'Nº', ns: SEM_NUMERO, nsTxt: 'S/N (sem número)', span: 2 })),
          f('complemento', '19. Lote / quadra / complemento', 'texto', { span: 3, ph: 'Ex.: Lote 12 · Quadra B', se: d => d.numero === SEM_NUMERO,
            dica: 'Obrigatório quando o terreno não tem número.' }),
          op('complemento', '19. Lote / quadra / complemento', 'texto', { span: 3, ph: 'Ex.: Lote 12 · Quadra B', se: d => d.numero !== SEM_NUMERO })
        ]),
        sec('PARTE 2 · TAMANHO', 'O app calcula o m² sozinho.', [
          f('regular', '20. Terreno é regular?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          f('irregular', '21. Terreno é irregular?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          ...K.camposMedidas({ frente: 22, profundidade: 23, total: 24, fundos: 25, lat_dir: 26, lat_esq: 27, aprox: 28 }, 'Profundidade'),
          f('topografia', '29. Topografia', 'chips', { span: 3, opcoes: ['Plano', 'Aclive', 'Declive'] }),
          f('posicao', '30. Terreno', 'chips', { span: 3, opcoes: ['Esquina', 'Meio de quadra'] }),
          op('obs', '31. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Documentação', sub: 'Situação legal do terreno', obrigatoria: true,
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no final dos cadastros.', [
        f('tipo', '32. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        f('inventariante', '33. Nome do inventariante', 'texto', { span: 2, ph: 'Nome completo', se: d => d.tipo === INVENTARIO }),
        f('inventariante_cel', '34. Contato do inventariante', 'texto', { mask: 'tel', se: d => d.tipo === INVENTARIO }),
        op('detalhes', '35. Detalhes', 'area', { span: 3, linhas: 2, se: d => d.tipo === INVENTARIO }),
        f('matricula', '36. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959', se: d => d.tipo !== SO_POSSE }),
        f('cartorio', '37. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos', se: d => d.tipo !== SO_POSSE }),
        op('matricula', '36. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959', se: d => d.tipo === SO_POSSE }),
        op('cartorio', '37. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos', se: d => d.tipo === SO_POSSE }),
        f('iptu', '38. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
        op('loteamento', '39. O lote é de loteamento registrado?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
        op('loteamento_registro', '40. Se sim: nº do registro do loteamento', 'texto', { ph: 'Nº do registro', se: sim('loteamento') }),
        op('clausula', '41. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs_doc', '42. Observações da documentação', 'area', { span: 3, linhas: 5 }),
        op('obs', '43. Observações gerais', 'area', { span: 3, linhas: 5 })
      ]), K.secaoDeclaracoes(2, CODIGO)]
    },
    K.etapaChaves(44),
    {
      slug: 'potencial', nome: 'Potencial', titulo: 'Potencial de construção', sub: 'O que pode ser construído no terreno',
      secoes: [
        sec('PARTE 1 · ZONEAMENTO E ÁREA', '', [
          f('aviso', '', 'cp-aviso', { span: 3, txt: AVISO_POTENCIAL }),
          op('zoneamento', '47. Qual o tipo de zoneamento atual?', 'cp-ns', { ph: 'Ex.: ZM-2' }),
          f('uso', '48. Uso permitido', 'multi', { span: 3, opcoes: ['Residencial', 'Comercial', 'Misto', NAO_SEI], exclusivo: NAO_SEI }),
          op('coeficiente', '49. Coeficiente de aproveitamento', 'cp-ns', { ph: 'Ex.: 2,0', valida: K.medida }),
          op('ocupacao', '50. Taxa de ocupação (%)', 'cp-ns', { span: 3, ph: 'Ex.: 70', un: '%', valida: K.porcento }),
          op('andares', '51. Altura / nº de andares máximo', 'cp-ns', { ph: 'Ex.: 4 andares' }),
          op('recuo', '52. Recuo frontal (m)', 'cp-ns', { ph: 'Ex.: 4,00', un: 'metros', valida: K.medida }),
          f('construivel', '53. Área construível estimada', 'cp-calc', {
            span: 3, calc: contaConstruivel, nota: 'Valor estimado: não substitui a consulta à prefeitura.'
          }),
          f('projeto', '54. Tem projeto aprovado na prefeitura?', 'chips', { span: 3, opcoes: ['Não', 'Sim', 'Em aprovação'] })
        ]),
        sec('PARTE 2 · INFRAESTRUTURA E RESTRIÇÕES', '', [
          op('infra', '55. Infraestrutura na rua', 'multi', { span: 3, opcoes: ['Água', 'Esgoto', 'Energia', 'Asfalto', 'Gás'] }),
          op('preservacao', '56. Existe área de preservação no terreno?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
          op('preservacao_pct', '57. Se sim: qual a porcentagem de área para preservação nesse local?', 'texto', {
            span: 3, ph: 'Ex.: 20%', un: '%', valida: K.porcento, se: sim('preservacao')
          }),
          op('faixa', '58. Existe faixa onde não se pode construir (rio, rodovia, linha de energia)?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
          op('arvores', '59. Existem árvores no lote?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('sondagem', '60. Já possui sondagem do solo feita por empresa idônea?', 'chips', {
            span: 3, opcoes: OPCOES.naoSimNaoSei, dica: 'Se sim: anexar o laudo no cadastro 9.'
          }),
          op('obs', '61. Observações gerais', 'area', { span: 3, linhas: 5 })
        ]),
        sec('PARTE 3 · TERMOS', '', [
          f('termo_dono', 'Informações do proprietário', 'aceite', {
            span: 3, html: 'Confirmo que as informações dadas foram realizadas pelo proprietário do imóvel.'
          }),
          f('termo_aprovacao', 'Aprovação do engenheiro e da prefeitura', 'aceite', {
            span: 3, html: 'Todas as informações dadas nesse cadastro estão sujeitas à aprovação de engenheiro responsável e da prefeitura aonde se encontra ' +
              'o terreno.'
          })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do terreno', sub: 'Condições de pagamento aceitas pelo proprietário',
      secoes: [
        K.secaoPermuta(62, 'Ex.: apartamento, casa, sala comercial'),
        sec('PARTE 2 · VALORES', '', [
          f('valor_venda', '66. Valor de venda pedido', 'texto', { mask: 'moeda' }),
          ...K.confissaoDivida(67),
          op('valor_entrada', '69. Valor de entrada', 'texto', { mask: 'moeda' }),
          op('preco_m2', '', 'cp-botao', { act: 'cp-obra', txt: '🚧 PREÇO POR M² DA REGIÃO', nota: 'em construção' }),
          f('quitado', '70. O terreno está quitado?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          op('saldo', '71. Valor do saldo devedor aproximado', 'texto', { mask: 'moeda', se: d => d.quitado === 'Não' }),
          op('prestacao', '72. Valor da prestação mensal do financiamento', 'texto', { mask: 'moeda', se: d => d.quitado === 'Não' }),
          op('banco', '73. Banco que detém o financiamento', 'chips', {
            span: 3, opcoes: ['Caixa', 'Bradesco', 'Itaú', 'Santander', 'Outro'], se: d => d.quitado === 'Não'
          })
        ]),
        sec('PARTE 3 · OUTRAS FORMAS DE PAGAMENTO', '', [
          f('aceita_veiculo', '74. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('valor_veiculo', '75. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: sim('aceita_veiculo') }),
          f('aceita_imovel', '76. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('valor_imovel', '77. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: sim('aceita_imovel') }),
          f('troca_area', '78. Estuda troca de área em imóvel construído?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          op('troca_pct', '79. Se sim: qual % na troca?', 'select', {
            opcoes: Array.from({ length: 10 }, (_, i) => (i + 1) * 10 + '%'), busca: false, se: sim('troca_area')
          }),
          op('troca_unidades', '80. Se sim: aceita quais unidades?', 'multi', {
            span: 2, opcoes: ['Unidades prontas', 'Unidades na planta'], se: sim('troca_area')
          })
        ]),
        sec('PARTE 4 · COMISSÃO', '', [
          f('comissao', '81. Comissão fechada com os proprietários', 'cp-calc', { span: 3, calc: () => K.COMISSAO + '% (fixo)' }),
          op('bonus', '82. Existe bônus de comissão autorizado pelo proprietário? Qual?', 'chips', { span: 2, opcoes: ['Não', '7%', '8%', '9%', '10%'],
            dica: 'O bônus substitui os 6%.' }),
          f('comissao_valor', '83. Comissão em reais', 'cp-calc', {
            calc: d => (comissaoEmReais(d) ? comissaoEmReais(d) + ' (' + comissao(d) + '%)' : 'Depende do valor de venda')
          }),
          K.BOTAO_COMISSAO,
          op('obs_comissao', '84. Observações sobre a comissão', 'area', { span: 3, linhas: 3 }),
          op('obs', '85. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o terreno',
      secoes: K.secoesDividas({
        imovel: 'terreno', n: { existe: 86, tipos: 87, credor: 88, valor: 89, processo: 90, obs: 92 },
        nota: '"Não sei" cria uma pendência: pedir a certidão.',
        tipos: d => OPCOES.tiposDivida.filter(t => t !== 'Condomínio atrasado' || d._condominio)
      })
    },
    {
      slug: 'fotos', nome: 'Foto & Vídeo', titulo: 'Fotos e vídeos do terreno', sub: 'Mínimo de 4 fotos ou 1 vídeo · máximo de 15 fotos',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '93. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'anexos', nome: 'Anexos', titulo: 'Anexar documentos do terreno',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '94. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    K.ETAPA_ANUNCIOS
  ];

  const TERMOS = {
    3: { titulo: 'Consulta SPC e Serasa', quem: 'Proprietário',
      texto: 'Autorizo a consulta do meu CPF no SPC e na Serasa, somente para a negociação deste terreno.' },
    5: { titulo: 'Envio a construtores', quem: K.AO_CORRETOR,
      texto: 'Declaro que os contatos das planilhas são meus e podem receber ofertas de terrenos.' },
    ...K.TERMOS_EQUIPE
  };

  const CORRETOR = 'Corretor';
  const DONO = 'Proprietário';
  const MENSAGENS = {
    1: m('Antes de iniciar o cadastro', K.ADM, CORRETOR, [
      'Olá, [nome do corretor]!',
      'Você vai cadastrar um terreno em 10 passos. Tenha em mãos a matrícula, o carnê do IPTU e os dados dos proprietários.',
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
    ], ['CONFERIR MEDIDAS', 'ESTÁ CERTO · CONTINUAR PARA O CADASTRO 3'], { quando: 'Ao salvar o cadastro 2' }),
    5: m('Atenção com a documentação', K.ADM, CORRETOR, [
      'Este terreno está como [tipo de documentação].', 'A venda pode exigir etapas a mais. Fale com o jurídico antes de receber proposta.'
    ], ['ENTENDI'], { quando: 'Ao salvar o cadastro 3 com só posse ou inventário em aberto' }),
    6: m('Terreno com dívidas', K.ADM, CORRETOR, [
      'As dívidas informadas somam [total das dívidas].',
      'Combine com os proprietários como serão pagas e anexe os comprovantes no Cadastro 9.'
    ], ['ENTENDI'], { quando: 'Ao salvar o cadastro 7 com dívidas' }),
    7: m('Cadastro enviado', K.ADM, CORRETOR, [
      'Parabéns, [nome do corretor]!', 'Cadastro enviado com sucesso.', 'O terreno [código do terreno] está em análise na ADM.'
    ], ['ENTENDI'], { quando: 'Ao ENVIAR CADASTRO DO TERRENO' }),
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
    13: m('Exclusividade encerrada', K.ADM, CORRETOR, [
      'O prazo de 12 meses de exclusividade do terreno [código do terreno] terminou.',
      'Pelas regras da rede, a exclusividade foi encerrada e o terreno pode ser captado por outro corretor.'
    ], ['ENTENDI'], { quando: 'Quando terminam os 12 meses de exclusividade' }),
    14: m('Terreno vendido', K.ADM, 'Corretor e rede', ['O terreno [código do terreno] foi vendido.', 'Todos os anúncios devem ser retirados.'],
      ['ENTENDI'], { quando: 'Quando o terreno é marcado como vendido' })
  };
  Object.values(MENSAGENS).forEach(x => { x.assinatura = 'Att. Equipe Love Sale.'; });
  // COD 16 a 20: documento novo. COD 21 a 23: não têm texto no documento (sugeridas).
  const NOVAS = K.mensagensNovas({ um: 'terreno', nome: 'terreno', antes: { informacoes: '5, 6 e 7', midia: 8, documentos: 9, comissao: 6 },
    bonus: ['O bônus de 7% a 10% só vale com a autorização do proprietário.', 'A comissão em reais é calculada sobre o valor de venda.'] });
  Object.assign(MENSAGENS, { 16: NOVAS.parabens, 17: NOVAS.informacoes, 18: NOVAS.midia, 19: NOVAS.documentos, 20: NOVAS.comissao, 21: NOVAS.prazo,
    22: NOVAS.vencido, 23: NOVAS.recusado }, K.mensagensDeLojas());

  const cidadeBairro = d => [String(d.cidade_uf || '').split(' / ')[0], d.bairro].filter(Boolean).join(' / ') || '—';
  const troca = d => (d.troca_area === 'Sim' ? 'Sim' + (d.troca_pct ? ', ' + d.troca_pct : '') : 'Não');
  // zoneamento "Não sei" aparece como não informado para quem está de fora
  const zona = d => (d.zoneamento && d.zoneamento !== NAO_SEI ? d.zoneamento : 'não informado');
  const area = r => K.metragem(r.dados.inicial);
  const valor = r => K.moeda(K.centavos(r.dados.financeiro.valor_venda)) || K.A_COMBINAR;

  window.CaptacaoDados = Object.freeze({
    MOD: { codigo: CODIGO, nome: 'Terrenos', um: 'terreno', plural: 'terrenos', sigla: 'T', ico: '🌳', ns: 'ls-terrenos-v2' },
    etapas: K.etapasNovas(etapas), ...K.REGRAS_NOVAS, TERMOS, MENSAGENS: window.LS.mensagensPadrao.catalogar(CODIGO, MENSAGENS),
    ORDEM_MENSAGENS: [1, 24, 2, 4, 5, 16, 25, 17, 20, 6, 18, 19, 21, 22, 3, 7, 23, 9, 10, 11, 14, 13],
    // Mensagem de cada momento. 0 = o documento não tem mensagem para esse momento.
    CODS: { inicio: 1, duplicado: 2, pendencias: 3, enviado: 7, exclusividade: 16, prazo: 21, vencido: 22, documento: 0, spc: 9,
      pedidoSpc: 10, recusado: 23, encerrada: 13, vendido: 14, construtor: 11, comissao: 20, equipe: 25 },
    ANTES: { proprietarios: 24, potencial: 17, financeiro: 17, dividas: 17, fotos: 18, anexos: 19 },
    AO_SALVAR: {
      inicial: () => 4,
      documentacao: d => ([SO_POSSE, INVENTARIO].includes(d.tipo) ? 5 : 0),
      dividas: (d, total) => (total > 0 ? 6 : 0)
    },
    EXCLUSIVO_COM: ['inicial', 'proprietarios', 'documentacao'],
    LINK_PROPRIETARIO: true, // igual a Lojas Comerciais; o documento de Terrenos não fala do link
    COMPARA_DOCUMENTO: true, // terreno repetido também por matrícula e IPTU: lote muitas vezes não tem número
    FOTOS: {
      ...K.MIDIA, max: 15, camera: true,
      categorias: [
        { v: 'FRENTE', txt: 'Frente', ico: '🌳' }, { v: 'FUNDOS', txt: 'Fundos', ico: '🌿' },
        { v: 'LATERAL', txt: 'Lateral', ico: '📐' }, { v: 'RUA', txt: 'Rua', ico: '🛣️' },
        { v: 'OUTRAS', txt: 'Outras fotos', ico: '📷' }
      ]
    },
    NUMERO_TOTAL: 91,
    DOCS: {
      donos: [['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍', { validade: true }],
        ['NEGATIVAS', 'Certidões negativas', '✅', { validade: true }]],
      pessoais: [],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['CONDOMINIO', 'Condomínio', '🏢'], ['ONUS', 'Certidão de ônus', '⚖️', { validade: true }], ['PROJETO', 'Projeto / uso do solo', '📐'],
        ['DIVIDAS', 'Comprovantes das dívidas', '💳'], ['SONDAGEM', 'Laudo de sondagem', '🧪']]
    },
    CERTIDOES: null,
    ACOES: K.acoesNovas('SPC', 'CONTRATO', 'CONSTRUTORES', 'INSTAGRAM', 'FACEBOOK', 'GRUPO_ZAP'),
    GRADES: K.gradesNovas({ nome: 'Terrenos', plural: 'terrenos', extras: [
      { id: 'construtores', aba: 'Construtores', titulo: 'ENVIOS PARA CONSTRUTORES', origem: 'Botão Construtores',
        destino: 'Área do corretor · área do construtor (a definir)' },
      { id: 'repetidas', aba: 'Captação repetida', titulo: 'TENTATIVAS DE CAPTAÇÃO REPETIDA', origem: 'Verificação de endereço do cadastro 2',
        destino: 'ADM interna · setor a definir' }
    ] }),
    GRADE_REDE: {
      detalhe: r => [K.m2(area(r)), zona(r.dados.potencial)].filter(x => x && x !== '—').join(' · '),
      acao: { v: 'proposta', ico: '📝', txt: 'Proposta' }
    },
    contexto: (dados, slug) => (slug === 'potencial' ? { _metragem: K.metragem(dados.inicial) }
      : slug === 'dividas' ? { _condominio: dados.inicial.tipo === CONDOMINIO } : {}),
    // Terreno não quitado: o saldo devedor já abre no cadastro 7 como financiamento, sem somar duas vezes.
    aoAbrir: {
      dividas(d, dados) {
        const fin = dados.financeiro;
        if (d.existe || fin.quitado !== 'Não') return;
        Object.assign(d, { existe: 'Sim', tipos: [FINANCIAMENTO], n: 1, d1_tipo: FINANCIAMENTO });
        if (fin.banco && fin.banco !== 'Outro') d.d1_credor = fin.banco;
        if (fin.saldo) d.d1_valor = fin.saldo;
      }
    },
    pendencias: () => [],
    resumo: r => [r.dados.inicial.tipo, K.m2(area(r))].filter(Boolean).join(' · ') || '—',
    valor, area: r => K.m2(area(r)),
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
    VALORES_EXEMPLO: { 'tipo de documentação': 'Só posse', motivo: 'O endereço não confere com a matrícula.' }, // prévia das COD 5 e 23
    TUTORIAL: [
      { titulo: 'O que separar antes de visitar o terreno', itens: ['Matrícula, carnê do IPTU, dados dos proprietários e o celular para as fotos.'] },
      { titulo: 'Como medir terreno regular e irregular', itens: [
        'Regular: frente × profundidade. Irregular: média da frente e dos fundos × média das laterais.',
        'Exemplo: frente 10, fundos 12, laterais 30 e 28 → 11 × 29 = 319 m² (aproximado). O valor oficial é o da matrícula.'
      ] },
      { titulo: 'Como cadastrar mais de um proprietário', itens: ['No cadastro 1, escolha a quantidade ou use ADICIONAR OUTRO PROPRIETÁRIO.'] },
      { titulo: 'Onde achar a matrícula e a inscrição do IPTU', itens: ['Matrícula: no Cartório de Registro de Imóveis (CRI). IPTU: no carnê da prefeitura.'] },
      { titulo: 'Como descobrir o zoneamento', itens: ['Na prefeitura da cidade. Se não souber, marque "Não sei": o cadastro não trava.'] },
      { titulo: 'Como enviar aos construtores e anunciar', itens: [
        'Envie o cadastro. Depois que a ADM aprovar, os botões de construtores e anúncios são liberados.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Residencial', cep: '11060-001', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP', regular: 'Não', irregular: 'Sim',
        frente: '10 metros', fundos: '12 metros', lat_dir: '30 metros', lat_esq: '28 metros', topografia: 'Plano', posicao: 'Meio de quadra' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' },
      potencial: {
        termo_dono: true, termo_aprovacao: true, zoneamento: 'ZM-2', uso: ['Residencial', 'Comercial'], coeficiente: '2,0', ocupacao: '70%', projeto: 'Não', infra: ['Água', 'Energia']
      },
      financeiro: { valor_venda: 'R$ 450.000,00', valor_entrada: 'R$ 90.000,00', quitado: 'Sim', aceita_veiculo: 'Não', aceita_imovel: 'Não',
        troca_area: 'Sim', troca_pct: '30%', bonus: 'Não' },
      dividas: { existe: 'Não' }
    }
  });
})();
