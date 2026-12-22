/* Galpões · especificação do módulo (documento "Cadastro de Galpões"): 9 cadastros, opções, mensagens COD 1 a 7, termos e grades.
   Os números dos campos, os textos e a ordem seguem o documento. Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, OPCOES, NAO_SEI } = K;
  const sim = id => d => d[id] === 'Sim';
  const temVenda = d => !!d.finalidade && d.finalidade !== 'Locação';
  const temLocacao = d => ['Locação', 'Venda e locação'].includes(d.finalidade);
  const comissaoEmReais = d => K.moeda((K.centavos(d.valor_venda) * K.COMISSAO) / 100);
  const NAO_TEM = 'Não tem';

  const etapas = [
    {
      slug: 'inicial', nome: 'Inicial', titulo: 'Cadastro inicial do galpão', sub: 'Onde fica e qual o tipo do galpão', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TIPO E FINALIDADE', '', [
          f('tipo', '1. Tipo de galpão', 'chips', { span: 3, opcoes: ['Comercial', 'Misto', 'Em condomínio', 'Industrial'] }),
          op('finalidade_uso', '2. Qual seria a melhor finalidade desse galpão?', 'multi', {
            span: 3, opcoes: ['Logística / armazenagem', 'Centro de distribuição', 'Indústria', 'Comércio atacadista', 'Oficina / serviços', 'Outra']
          })
        ]),
        sec('PARTE 2 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
          ...K.camposEndereco({ cep: 3, numero: 4, rua: 5, bairro: 6, cidade: 7 }),
          op('obs', '8. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do galpão', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 9, contato: 17, destino: 18, outros: 19, obs: 20 }, K.blocoProprietario({
        nome: 10, doc: 11, cel: 12, email: 13, civil: 14, conj_nome: 15, conj_cpf: 16
      }))
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações do galpão', sub: 'Terreno, estrutura e uso do galpão',
      secoes: [
        sec('PARTE 1 · TERRENO DO GALPÃO', 'O app calcula o m² sozinho.', [
          f('irregular', '21. Terreno do galpão é irregular?', 'chips', { span: 3, opcoes: OPCOES.naoSim }),
          ...K.camposMedidas({ frente: '22 / 25', profundidade: 23, total: 24, fundos: 26, lat_dir: 27, lat_esq: 28, aprox: 29 }, 'Fundos'),
          f('topografia', '30. Topografia do local', 'chips', { span: 3, opcoes: ['Plano', 'Aclive', 'Declive'] }),
          f('posicao', '31. Localização do galpão', 'chips', { span: 3, opcoes: ['Esquina', 'Meio de quadra'] })
        ]),
        sec('PARTE 2 · ESTRUTURA DO GALPÃO', '', [
          f('area_construida', '32. Área construída do galpão (m²)', 'texto', { ph: 'Ex.: 1.200,00', un: 'm²', valida: K.medida }),
          op('area_escritorios', '33. Área de escritórios / mezanino (m²)', 'texto', { ph: 'Ex.: 150,00', un: 'm²', valida: K.medida }),
          f('pe_direito', '34. Pé-direito livre (m)', 'texto', { ph: 'Ex.: 8,00', un: 'metros', valida: K.medida }),
          op('vao', '35. Vão livre entre pilares (m)', 'texto', { ph: 'Ex.: 20,00', un: 'metros', valida: K.medida }),
          f('piso', '36. Piso', 'chips', { span: 3, opcoes: ['Concreto industrial', 'Concreto comum', NAO_SEI] }),
          op('piso_carga', '37. Capacidade do piso (t/m²)', 'cp-ns', { ph: 'Ex.: 5', un: 't/m²', valida: K.medida })
        ]),
        sec('PARTE 3 · DOS ACESSOS AOS CAMINHÕES', '', [
          op('docas', '38. Nº de docas / carga / descarga', 'texto', { ph: 'Ex.: 4', valida: K.inteiro }),
          f('portoes', '39. Nº de portões e medida', 'texto', { span: 2, ph: 'Ex.: 2 portões de 5 × 6 m' }),
          f('carreta', '40. Acesso para carreta?', 'chips', { opcoes: OPCOES.simNao }),
          op('patio', '41. Pátio de manobra?', 'chips', { span: 2, opcoes: OPCOES.simNao })
        ]),
        sec('PARTE 4 · INFRAESTRUTURA E USO', '', [
          f('energia', '42. Energia', 'chips', { span: 3, opcoes: ['Monofásica', 'Bifásica', 'Trifásica', 'Cabine primária', NAO_SEI] }),
          op('potencia', '43. Potência disponível (kVA)', 'cp-ns', { ph: 'Ex.: 150', un: 'kVA', valida: K.medida }),
          op('cobertura', '44. Cobertura', 'chips', { span: 2, opcoes: ['Metálica', 'Fibrocimento', 'Termoacústica', 'Outra'] }),
          f('incendio', '45. Sistema de incêndio', 'multi', { span: 3, opcoes: ['Hidrantes', 'Sprinklers', 'Extintores', NAO_TEM], exclusivo: NAO_TEM }),
          f('avcb', '46. AVCB (Bombeiros)', 'chips', { span: 3, opcoes: ['Válido', 'Vencido', NAO_TEM, NAO_SEI] }),
          op('banheiros', '47. Banheiros / vestiários (qtd.)', 'texto', { ph: 'Ex.: 4', valida: K.inteiro }),
          op('vagas', '48. Vagas de estacionamento', 'texto', { ph: 'Ex.: 10', valida: K.inteiro }),
          op('rodovia', '49. Distância da rodovia (km)', 'texto', { ph: 'Ex.: 2,5', un: 'km', valida: K.medida }),
          op('porto', '50. Distância do porto (km)', 'texto', { ph: 'Ex.: 8,0', un: 'km', valida: K.medida }),
          f('situacao', '51. Situação atual', 'chips', { span: 3, opcoes: ['Vago', 'Alugado', 'Uso do proprietário'] }),
          op('aluguel_atual', '52. Se alugado: aluguel atual e fim do contrato', 'texto', {
            span: 3, ph: 'Ex.: R$ 25.000,00 · até 12/2027', se: d => d.situacao === 'Alugado'
          }),
          op('obs', '53. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do galpão',
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no cadastro 8.', [
        f('tipo', '54. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        op('detalhes', '55. Detalhes', 'area', { span: 3, linhas: 2 }),
        f('matricula', '56. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959' }),
        f('cartorio', '57. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos' }),
        f('iptu', '58. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
        op('clausula', '59. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs', '60. Observações da documentação', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do galpão', sub: 'Condições de pagamento aceitas pelo proprietário',
      secoes: [
        sec('PARTE 1 · VALORES', '', [
          f('finalidade', '61. Galpão para', 'chips', { span: 3, opcoes: ['Venda', 'Locação', 'Venda e locação'] }),
          f('valor_venda', '62. Valor de venda', 'texto', { mask: 'moeda', se: temVenda }),
          op('valor_entrada', '63. Valor de entrada', 'texto', { mask: 'moeda', se: temVenda }),
          f('aceita_veiculo', '64. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: temVenda }),
          op('valor_veiculo', '65. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && sim('aceita_veiculo')(d) }),
          f('aceita_imovel', '66. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: temVenda }),
          op('valor_imovel', '67. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && sim('aceita_imovel')(d) }),
          f('comissao', '68. Comissão fechada com os proprietários', 'cp-calc', {
            span: 2, calc: d => K.COMISSAO + '% (fixo)' + (comissaoEmReais(d) ? ' = ' + comissaoEmReais(d) : ''), se: temVenda
          }),
          op('bonus', '69. Existe bônus de comissão?', 'area', { span: 3, linhas: 2, se: temVenda })
        ]),
        { ...sec('PARTE 2 · LOCAÇÃO', '', [
          op('aluguel', '70. Aluguel pedido / mês', 'texto', { mask: 'moeda' }),
          op('garantias', '71. Garantia aceita', 'multi', { span: 2, opcoes: OPCOES.garantias })
        ]), se: temLocacao },
        sec('OBSERVAÇÕES', '', [op('obs', '72. Observações gerais', 'area', { span: 3, linhas: 5 })])
      ]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o galpão',
      secoes: K.secoesDividas({ imovel: 'galpão', n: { existe: 73, tipos: 74, credor: 75, valor: 76, situacao: 77, processo: 78, obs: 80 } })
    },
    {
      slug: 'fotos', nome: 'Fotos', titulo: 'Fotos e vídeos do galpão', sub: 'Mínimo de 10 e máximo de 30 fotos · foto da fachada obrigatória',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Link do anúncio externo', 'cp-link')])]
    },
    {
      slug: 'anexos', nome: 'Documentos', titulo: 'Anexar documentos do galpão', sub: 'Documentos e observações gerais',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '81. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel', secoes: []
    }
  ];

  const cidade = r => r.dados.inicial.cidade_uf || '—';
  const area = r => K.m2(K.numero(r.dados.especificacoes.area_construida));
  const resumo = r => [r.dados.inicial.tipo, area(r)].filter(Boolean).join(' · ') || '—';
  const docas = r => (r.dados.especificacoes.docas ? r.dados.especificacoes.docas + (r.dados.especificacoes.docas === '1' ? ' doca' : ' docas') : '');
  function valor(r) {
    const v = r.dados.financeiro;
    if (temVenda(v) && K.centavos(v.valor_venda)) return K.moeda(K.centavos(v.valor_venda));
    return temLocacao(v) && K.centavos(v.aluguel) ? K.moeda(K.centavos(v.aluguel)) + ' / mês' : '—';
  }

  window.CaptacaoDados = Object.freeze({
    MOD: { codigo: 'galpoes', nome: 'Galpões', um: 'galpão', plural: 'galpões', sigla: 'GLP', ns: 'ls-galpoes-v1' },
    etapas,
    MENSAGENS: K.mensagens72h({ um: 'galpão', cadFotos: 7, maisPrazo: '3 dias' }),
    TERMOS: K.termos72h('galpão'),
    ORDEM_MENSAGENS: [1, 6, 2, 7, 3, 4, 5],
    CODS: { inicio: 1, duplicado: 6, pendencias: 0, enviado: 5, exclusividade: 2, prazo: 3, vencido: 4, documento: 0, autorizacao: 0, spc: 0, atualizar: 0,
      encerrada: 0, vendido: 0, construtor: 0 },
    ANTES: { fotos: 7 },
    AO_SALVAR: {},
    ALERTA: {
      documentacao: K.alertaDocumentacao,
      dividas: (d, dados, total) => (total > 0 && total > K.centavos(dados.financeiro.valor_venda) * 0.2 && temVenda(dados.financeiro)
        ? 'O total das dívidas passa de 20% do valor de venda (' + (dados.financeiro.valor_venda || 'R$ 0,00') + ').' : '')
    },
    PRAZO_HORAS: 72, HORAS_AVISO: [24, 6],
    EXCLUSIVO_COM: ['inicial', 'proprietarios'],
    PRECISA_AUTORIZACAO: false,
    LINK_PROPRIETARIO: true, // aprovado pelo gestor no cadastro 2
    TERMO_INICIO: 2,
    COMPARA_DOCUMENTO: false,
    NUMERO_TOTAL: 79,
    FOTOS: {
      min: 10, max: 30,
      categorias: [
        { v: 'FACHADA', txt: 'Fachada', ico: '🏢', obrig: true }, { v: 'IMOVEL', txt: 'Fotos do galpão', ico: '📷' },
        { v: 'PLANILHA', txt: 'Anexar fotos em planilha', ico: '📊', planilha: true }
      ]
    },
    DOCS: {
      donos: [],
      pessoais: [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍']],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['CONDOMINIO', 'Condomínio', '🏢'], ['ONUS', 'Certidão de ônus', '⚖️'], ['PROJETO', 'Projeto / uso do solo', '📐'],
        ['DIVIDAS', 'Comprovantes das dívidas', '💳'], ['AVCB', 'AVCB (Bombeiros)', '🔥'], ['HABITESE', 'Habite-se', '🏠'],
        ['ALVARA', 'Alvará / licença', '📋'], ['PLANTA', 'Planta do galpão', '📐']]
    },
    CERTIDOES: [['CERTIDOES', 'Certidões do imóvel', '📎']],
    ACOES: K.acoes72h,
    GRADES: K.grades72h({ plural: 'galpões', etapas: etapas.length }),
    GRADE_CAPTADOS: { colunas: ['Código', 'Galpão', 'Cidade', 'Cadastro', 'Prazo 72 h'], linha: r => [resumo(r), cidade(r), { pct: true }, { prazo: true }] },
    GRADE_REDE: {
      colunas: ['Código', 'Galpão', 'Área · pé-direito · docas', 'Valor'],
      linha: r => [[r.dados.inicial.tipo, cidade(r)].filter(Boolean).join(' · '),
        [area(r), r.dados.especificacoes.pe_direito, docas(r)].filter(Boolean).join(' · ') || '—', valor(r)],
      acao: { v: 'cliente', ico: '📤', txt: 'Enviar ao cliente' }
    },
    contexto: () => ({}),
    aoAbrir: {},
    pendencias: () => [],
    resumo, valor,
    comissao: () => K.COMISSAO,
    ficha(r) {
      const { inicial: i, especificacoes: e } = r.dados;
      return [['Tipo', i.tipo], ['Bairro / cidade', [i.bairro, i.cidade_uf].filter(Boolean).join(' · ')], ['Finalidade', (i.finalidade_uso || []).join(', ')],
        ['Área construída', area(r)], ['Pé-direito livre', e.pe_direito], ['Docas', e.docas], ['Terreno', K.m2(K.metragem(e))], ['Portões', e.portoes],
        ['Acesso para carreta', e.carreta], ['Energia', e.energia], ['AVCB', e.avcb], ['Situação', e.situacao], ['Valor', valor(r)]];
    },
    valores: r => ({ codigo_imovel: r.id }),
    TUTORIAL: [
      { titulo: 'Para que serve', itens: [
        'Cadastrar galpões comerciais, mistos, em condomínio e industriais na Rede Love Sale.',
        'Garantir a exclusividade do captador com os cadastros 1 e 2.', 'Deixar o galpão pronto para anúncio, venda e locação.'
      ] },
      { titulo: 'Como usar', itens: [
        'Leia a mensagem de atenção e faça os cadastros 1 e 2 (exclusividade).', 'Complete os cadastros 3 a 9 em até 72 horas.',
        'Envie o cadastro e use os botões de acesso: SPC/Serasa, contrato de exclusividade e anúncios.'
      ] },
      { titulo: 'Regras em resumo', itens: [
        'Cadastros 1 e 2 = exclusividade na rede.', 'Após 72 horas sem 100%, outro corretor pode cadastrar o galpão com exclusividade.',
        'Comissão fixa de 6%.', 'Os botões de anúncio aparecem só ao final dos cadastros.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Industrial', finalidade_uso: ['Logística / armazenagem'], cep: '11095-000', rua: 'Av. Nossa Senhora de Fátima', bairro: 'Chico de Paula',
        cidade_uf: 'Santos / SP' },
      especificacoes: { irregular: 'Sim', frente: '10 metros', fundos: '12 metros', lat_dir: '30 metros', lat_esq: '28 metros', topografia: 'Plano',
        posicao: 'Esquina', area_construida: '1.200 m²', pe_direito: '8 metros', piso: 'Concreto industrial', docas: '4', portoes: '2 portões de 5 × 6 m',
        carreta: 'Sim', energia: 'Trifásica', incendio: ['Hidrantes', 'Extintores'], avcb: 'Válido', situacao: 'Vago' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' },
      financeiro: { finalidade: 'Venda', valor_venda: 'R$ 2.900.000,00', aceita_veiculo: 'Não', aceita_imovel: 'Não' },
      dividas: { existe: 'Não' }
    }
  });
})();
