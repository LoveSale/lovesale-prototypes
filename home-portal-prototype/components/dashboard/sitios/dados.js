/* Sítios e Chácaras · especificação do módulo: 12 cadastros, opções, mensagens, termos e grades.
   SEM DOCUMENTO DO GESTOR: regras adaptadas de Apartamentos e campos de Terrenos e Galpões, com o que é próprio de imóvel rural
   (hectare e alqueire, água, estrada, benfeitorias, CCIR, ITR, CAR). A numeração dos campos é provisória.
   Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, OPCOES, NAO_SEI, SO_POSSE, TRANSACAO, FAIXAS } = K;
  const MOD = { codigo: 'sitios', nome: 'Sítios e Chácaras', um: 'sítio/chácara', plural: 'sítios e chácaras', sigla: 'SIT', ico: '🌾', ns: 'ls-sitios-v2' };
  const CONDOMINIO = 'Chácara em condomínio';
  const RURAL = 'Rural';
  const URBANA = 'Urbana';
  const SEM_NUMERO = 'S/N';
  const NAO_TEM = 'Não tem';
  const eh = (id, v) => d => d[id] === v;
  const sim = id => eh(id, 'Sim');
  // _condominio e _zona vêm do cadastro 2 (contexto).
  const temCondominio = d => !!d._condominio;

  // ---------- área: m², hectare ou alqueire (a medida do alqueire muda de um estado para outro) ----------
  const UNIDADES = { 'm²': 1, 'Hectare (10.000 m²)': 10000, 'Alqueire paulista (24.200 m²)': 24200, 'Alqueire mineiro (48.400 m²)': 48400 };
  const AREA = /^(\d{1,3}(?:\.\d{3})+|\d{1,8})(?:,(\d{1,4}))?$/; // até 4 casas: a matrícula rural traz o hectare assim (2,4200)
  function quantidade(v) {
    const x = AREA.exec(String(v ?? '').trim());
    return x ? +(x[1].replace(/\./g, '') + '.' + (x[2] || '0')) : NaN;
  }
  const areaValida = v => (quantidade(v) > 0 ? '' : 'Use só o número, ex.: 5.000 ou 2,4200.');
  const metros = d => quantidade(d.area_total) * (UNIDADES[d.unidade] || NaN);
  const areaM2 = d => K.m2(metros(d));
  function contaArea(d) {
    if (!areaM2(d)) return 'Depende da unidade e da área total';
    return areaM2(d) + (d.unidade === 'm²' ? '' : ' = ' + K.decimal(metros(d) / 10000) + ' ha');
  }

  // Em geral, zona rural paga ITR e zona urbana paga IPTU. Com "Não sei" os dois aparecem, sem travar o envio.
  const rural = d => d._zona === RURAL;
  const semZona = d => d._zona !== RURAL && d._zona !== URBANA;
  const naZona = (zona, id, l, tipo, extra) => [f(id, l, tipo, { ...extra, se: eh('_zona', zona) }), op(id, l, tipo, { ...extra, se: semZona })];
  const soPosse = eh('tipo', SO_POSSE);
  const menosPosse = (id, l, ph) => [f(id, l, 'texto', { ph, se: d => !soPosse(d) }), op(id, l, 'texto', { ph, se: soPosse })];

  const dividas = K.dividasComFixas({ n: 103, imovel: 'sítio/chácara', imposto: 'IPTU / ITR', temCondominio, extras: ['Multa ambiental'] });
  const COMPLEMENTO = '26. Km / lote / ponto de referência';

  const etapas = [
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do sítio/chácara', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 1, contato: 9, destino: 10, outros: 11, obs: 12 }, K.blocoProprietario({
        nome: 2, doc: 3, cel: 4, email: 5, civil: 6, conj_nome: 7, conj_cpf: 8
      }), { finalidade: { l: 'Sítio/chácara para', opcoes: K.FINALIDADES } })
    },
    {
      slug: 'inicial', nome: 'Imóvel', titulo: 'Cadastro inicial do sítio/chácara', sub: 'Onde fica o sítio/chácara', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TIPO E TRANSAÇÃO', '', [
          f('tipo', '13. Tipo de imóvel', 'chips', { span: 3, opcoes: ['Sítio', 'Chácara', CONDOMINIO] }),
          op('nome', '14. Nome da propriedade / condomínio', 'texto', { span: 3, ph: 'Ex.: Sítio Boa Vista' }),
          f('zona', '15. Zona', 'chips', { span: 3, opcoes: [RURAL, URBANA, NAO_SEI], dica: 'Em geral, zona rural paga ITR e zona urbana paga IPTU.' }),
          op('finalidade_uso', '16. Qual seria a melhor finalidade dessa propriedade?', 'multi', {
            span: 3, opcoes: ['Lazer / fim de semana', 'Moradia', 'Agricultura', 'Criação de animais', 'Eventos / pousada', 'Outra']
          }),
          f('transacao', '17. Tipo de transação', 'chips', { span: 3, opcoes: Object.values(TRANSACAO) }),
          op('faixa_venda', '18. Valor de venda (faixa)', 'select', { opcoes: FAIXAS.venda, se: eh('transacao', TRANSACAO.VENDA) }),
          op('faixa_aluguel', '19. Valor do aluguel mensal (faixa)', 'select', { opcoes: FAIXAS.aluguel, se: eh('transacao', TRANSACAO.PERMANENTE) }),
          op('faixa_diaria', '20. Valor do aluguel temporada · diária (faixa)', 'select', {
            opcoes: FAIXAS.diaria, se: eh('transacao', TRANSACAO.TEMPORADA)
          })
        ]),
        sec('PARTE 2 · LOCALIZAÇÃO', 'Digite o CEP. Se ele for geral da cidade, preencha a estrada e o bairro.', [
          ...K.camposEndereco({ cep: 21, rua: 23, bairro: 24, cidade: 25 },
            f('numero', '22. Número', 'cp-ns', { ph: 'Nº', ns: SEM_NUMERO, nsTxt: 'S/N (sem número)', span: 2 }))
            .map(x => (x.id === 'rua' ? { ...x, l: '23. Estrada / rua', ph: 'Ex.: Estrada do Rio Preto' } : x)),
          f('complemento', COMPLEMENTO, 'texto', { span: 3, ph: 'Ex.: km 4, porteira azul', se: eh('numero', SEM_NUMERO),
            dica: 'Obrigatório quando o sítio/chácara não tem número.' }),
          op('complemento', COMPLEMENTO, 'texto', { span: 3, ph: 'Ex.: lote 12 · quadra B', se: d => d.numero !== SEM_NUMERO }),
          op('como_chegar', '27. Como chegar', 'area', { span: 3, linhas: 2, ph: 'Ex.: saída 330 da rodovia, 3 km de terra à direita' }),
          op('obs', '28. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações do sítio/chácara', sub: 'Tamanho, terra, água, energia e acesso', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TAMANHO E TERRA', 'O app converte a área para m² sozinho.', [
          f('unidade', '29. Unidade de medida da área', 'chips', { span: 3, opcoes: Object.keys(UNIDADES), redesenhar: true }),
          f('area_total', '30. Área total', 'texto', { ph: 'Ex.: 2,4200', valida: areaValida }),
          f('area_m2', '31. Área total em m²', 'cp-calc', { span: 2, calc: contaArea, nota: 'O valor oficial é o da matrícula ou do levantamento topográfico.' }),
          f('topografia', '32. Topografia', 'chips', { span: 3, opcoes: ['Plana', 'Levemente inclinada', 'Ondulada', 'Montanhosa'] }),
          op('aproveitavel', '33. Área aproveitável (%)', 'cp-ns', { ph: 'Ex.: 80', un: '%', valida: K.porcento }),
          op('cercada', '34. Cercada?', 'chips', { span: 2, opcoes: ['Toda', 'Em parte', 'Não'] }),
          op('vegetacao', '35. O que existe na terra', 'multi', { span: 3, opcoes: ['Mata nativa', 'Pomar', 'Horta', 'Pasto', 'Lavoura', 'Eucalipto / pinus',
            'Gramado / jardim'] }),
          op('preservacao', '36. Existe área de preservação ou reserva legal?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei }),
          op('preservacao_pct', '37. Se sim: qual a porcentagem da área?', 'texto', { span: 3, ph: 'Ex.: 20%', un: '%', valida: K.porcento,
            se: sim('preservacao') })
        ]),
        sec('PARTE 2 · ÁGUA, ENERGIA E INTERNET', '', [
          f('agua', '38. Água', 'multi', { span: 3, exclusivo: NAO_TEM, opcoes: ['Rede pública', 'Poço artesiano', 'Poço comum', 'Nascente', 'Rio / córrego',
            'Lago / represa', NAO_TEM] }),
          f('energia', '39. Energia', 'chips', { span: 3, opcoes: ['Monofásica', 'Bifásica', 'Trifásica', NAO_TEM, NAO_SEI] }),
          op('esgoto', '40. Esgoto', 'chips', { span: 3, opcoes: ['Rede pública', 'Fossa séptica', 'Fossa comum', NAO_TEM, NAO_SEI] }),
          op('internet', '41. Internet', 'chips', { span: 3, opcoes: ['Fibra', 'Rádio / satélite', 'Só sinal de celular', NAO_TEM, NAO_SEI] })
        ]),
        sec('PARTE 3 · ACESSO', '', [
          f('estrada', '42. Estrada até a propriedade', 'chips', { span: 3, opcoes: ['Asfalto até a entrada', 'Parte em terra', 'Só estrada de terra'] }),
          op('dist_asfalto', '43. Distância do asfalto (km)', 'texto', { ph: 'Ex.: 3', un: 'km', valida: K.medida, se: d => d.estrada !== 'Asfalto até a entrada' }),
          op('dist_centro', '44. Distância do centro da cidade (km)', 'texto', { ph: 'Ex.: 12', un: 'km', valida: K.medida }),
          op('chuva', '45. Dá para chegar de carro comum quando chove?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei })
        ]),
        sec('PARTE 4 · SITUAÇÃO', '', [
          f('situacao', '46. Situação atual', 'chips', { span: 3, opcoes: ['Vago', 'Moradia do proprietário', 'Com caseiro', 'Alugado / arrendado'] }),
          op('aluguel_atual', '47. Se alugado / arrendado: valor atual e fim do contrato', 'cp-ns', {
            span: 3, ph: 'Ex.: R$ 3.500,00 · até 12/2027', se: K.alugado
          }),
          op('producao', '48. Existe produção hoje? Qual?', 'area', { span: 3, linhas: 2, ph: 'Ex.: banana e palmito, 1 hectare' }),
          op('obs', '49. Observações gerais', 'area', { span: 3, linhas: 5 })
        ]),
        K.secaoDeclaracoes(5, MOD.codigo)
      ]
    },
    K.etapaChaves(50),
    {
      slug: 'benfeitorias', nome: 'Benfeitorias', titulo: 'Benfeitorias do sítio/chácara', sub: 'Casas, construções e lazer · marque tudo o que existe',
      secoes: [
        sec('PARTE 1 · CASA PRINCIPAL', '', [
          f('casa', '53. Tem casa principal (sede)?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          f('area_construida', '54. Área construída da casa (m²)', 'texto', { ph: 'Ex.: 150,00', un: 'm²', valida: K.medida, se: sim('casa') }),
          f('dormitorios', '55. Dormitórios', 'chips', { span: 2, opcoes: OPCOES.quantidade, se: sim('casa') }),
          op('suites', '56. Suítes', 'chips', { span: 3, opcoes: ['0', '1', '2', '3 ou mais'], se: sim('casa') }),
          f('banheiros', '57. Banheiros (total)', 'chips', { span: 3, opcoes: OPCOES.quantidade, se: sim('casa') }),
          f('conservacao', '58. Estado de conservação da casa', 'chips', {
            span: 3, opcoes: ['Nova', 'Reformada', 'Bom estado', 'Precisa de reforma'], se: sim('casa')
          }),
          op('mobiliado', '59. Mobiliada?', 'chips', { span: 3, opcoes: ['Não', 'Semimobiliada', 'Mobiliada completa'], se: sim('casa') })
        ]),
        sec('PARTE 2 · OUTRAS CONSTRUÇÕES', '', [
          op('caseiro', '60. Tem casa de caseiro?', 'chips', { opcoes: OPCOES.simNao }),
          op('outras_casas', '61. Outras casas / chalés (qtd.)', 'texto', { ph: 'Ex.: 2', valida: K.inteiro }),
          op('construcoes', '62. Construções e estrutura', 'multi', { span: 3, opcoes: ['Galpão / barracão', 'Curral', 'Baias / estábulo', 'Galinheiro',
            'Chiqueiro', 'Estufa', 'Depósito de ferramentas', 'Garagem coberta', 'Caixa-d’água / cisterna', 'Energia solar', 'Gerador', 'Irrigação'] })
        ]),
        sec('PARTE 3 · LAZER', '', [op('lazer', '63. Lazer', 'multi', {
          span: 3, opcoes: ['Piscina', 'Churrasqueira', 'Fogão / forno a lenha', 'Espaço gourmet', 'Salão de festas', 'Campo de futebol', 'Quadra',
            'Lago para pesca', 'Playground', 'Sauna', 'Redário / quiosque', 'Trilha']
        })]),
        { ...sec('PARTE 4 · CONDOMÍNIO', 'Só para chácara em condomínio.', [
          op('condominio_tem', '64. O que o condomínio oferece', 'multi', {
            span: 3, exclusivo: NAO_SEI, opcoes: ['Portaria 24 horas', 'Portaria remota', 'Vigilância / rondas', 'Câmeras (CFTV)', 'Piscina',
              'Salão de festas', 'Quadra', 'Playground', 'Lago', 'Área verde', NAO_SEI]
          }),
          op('temporada', '65. Aceita locação por temporada (Airbnb)?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei })
        ]), se: temCondominio },
        sec('PARTE 5 · O QUE FICA NA VENDA', '', [
          op('porteira', '66. Vende de porteira fechada (com móveis, máquinas e animais)?', 'chips', { span: 3, opcoes: ['Sim', 'Não', 'A combinar'] }),
          op('porteira_itens', '67. O que está incluído?', 'area', { span: 3, linhas: 2, ph: 'Ex.: móveis da casa, trator e 10 cabeças de gado',
            se: d => ['Sim', 'A combinar'].includes(d.porteira) }),
          op('obs', '68. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do sítio/chácara', sub: 'Valores e condições de pagamento aceitas pelo proprietário',
      secoes: K.secoesFinanceiro({
        n: 69, imovel: 'Sítio/chácara', exemploPermuta: 'Ex.: apartamento, casa, terreno', temCondominio,
        imposto: n => [
          op('iptu_mes', n + '. Valor do IPTU mensal', 'texto', { mask: 'moeda', se: d => !rural(d) }),
          op('itr_ano', n + '. Valor do ITR por ano', 'texto', { mask: 'moeda', se: rural })
        ],
        noCusto: d => (rural(d) ? 0 : K.centavos(d.iptu_mes)) + (temCondominio(d) ? K.centavos(d.condominio) : 0),
        custoTxt: 'aluguel + IPTU e condomínio, se houver'
      })
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do sítio/chácara',
      secoes: [
        sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no cadastro 10.', [
          f('tipo', '92. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
          ...menosPosse('matricula', '93. Nº da matrícula', 'Ex.: 6.959'),
          ...menosPosse('cartorio', '94. Cartório de Registro (CRI)', 'Ex.: CRI de Itanhaém'),
          ...naZona(URBANA, 'iptu', '95. Inscrição do IPTU', 'cp-ns', { ph: 'Nº do carnê' })
        ]),
        { ...sec('PARTE 2 · DOCUMENTOS RURAIS', 'Se não souber, marque "Não sei": o cadastro não trava.', [
          ...naZona(RURAL, 'ccir', '96. CCIR · código do imóvel no INCRA', 'cp-ns', { ph: 'Ex.: 000.000.000.000-0' }),
          ...naZona(RURAL, 'cib', '97. ITR · nº do CIB / NIRF (Receita Federal)', 'cp-ns', { ph: 'Ex.: 0.000.000-0' }),
          ...naZona(RURAL, 'car', '98. Tem CAR (Cadastro Ambiental Rural)?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('geo', '99. Tem georreferenciamento?', 'chips', { span: 3, opcoes: ['Sim, certificado no INCRA', 'Sim, sem certificação', 'Não', NAO_SEI] })
        ]), se: d => d._zona !== URBANA },
        sec('PARTE 5 · DETALHES', '', [
          op('averbada', '100. As construções estão averbadas na matrícula?', 'chips', { span: 3, opcoes: ['Sim', 'Não', 'Em parte', NAO_SEI] }),
          op('clausula', '101. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
          op('obs', '102. Observações da documentação', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'fotos', nome: 'Foto & Vídeo', titulo: 'Fotos e vídeos do sítio/chácara', sub: 'Mínimo de 4 fotos ou 1 vídeo · máximo de 25 fotos',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Link do anúncio externo', 'cp-link')])]
    },
    { slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o sítio/chácara', secoes: dividas.secoes },
    {
      slug: 'anexos', nome: 'Anexos', titulo: 'Anexar documentos do sítio/chácara',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '115. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '116. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    K.ETAPA_ANUNCIOS
  ];

  const base = K.configNova({ MOD, etapas, dividas });
  const { valor } = base;
  const emCondominio = dados => dados.inicial.tipo === CONDOMINIO;
  const soCondominio = { se: emCondominio };
  const soRural = { se: dados => dados.inicial.zona !== URBANA };
  const soUrbana = { se: dados => dados.inicial.zona !== RURAL };
  const area = r => areaM2(r.dados.especificacoes);
  const sede = ({ casa, dormitorios }) => (casa === 'Sim' ? 'Casa' + (dormitorios ? ' com ' + dormitorios + ' dorm.' : '') : casa === 'Não' ? 'Sem casa' : '');
  const agua = r => (r.dados.especificacoes.agua || []).join(', ');
  const resumo = r => [r.dados.inicial.tipo, area(r)].filter(Boolean).join(' · ') || '—';
  const sabido = v => (v === NAO_SEI ? '' : v);

  window.CaptacaoDados = Object.freeze({
    ...base,
    MENSAGENS: window.LS.mensagensPadrao.catalogar('sitios', base.MENSAGENS),
    COMPARA_DOCUMENTO: true, // como em Terrenos: imóvel sem número também é comparado pela matrícula e pelo IPTU
    FOTOS: {
      ...K.MIDIA, max: 25,
      categorias: [
        { v: 'ENTRADA', txt: 'Entrada / porteira', ico: '🚜' }, { v: 'IMOVEL', txt: 'Casa e benfeitorias', ico: '📷' },
        { v: 'TERRA', txt: 'Terra, água e vista', ico: '🌳' }, { v: 'PLANILHA', txt: 'Anexar fotos em planilha', ico: '📊', planilha: true }
      ]
    },
    DOCS: {
      donos: [],
      pessoais: [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍']],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'],
        ['IPTU', 'IPTU', '🏛️', soUrbana], ['CCIR', 'CCIR (INCRA)', '🌾', soRural], ['ITR', 'Declaração e recibo do ITR', '🏛️', soRural],
        ['CAR', 'Recibo do CAR', '🌱', soRural], ['GEO', 'Planta e memorial descritivo / georreferenciamento', '📐'],
        ['BOLETO', 'Boleto do condomínio', '🏢', soCondominio], ['CONVENCAO', 'Convenção e regimento do condomínio', '📑', soCondominio],
        ['ONUS', 'Certidão de ônus', '⚖️'], ['DIVIDAS', 'Comprovantes das dívidas', '💳']]
    },
    CERTIDOES: [['CERTIDOES', 'Certidões do imóvel', '📎'], ['NEGATIVA_ITR', 'Certidão negativa do ITR', '📎', soRural],
      ['QUITACAO', 'Declaração de quitação do condomínio', '📎', soCondominio]],
    GRADE_REDE: {
      detalhe: r => [area(r), sede(r.dados.benfeitorias), agua(r)].filter(Boolean).join(' · '),
      acao: { v: 'cliente', ico: '📤', txt: 'Enviar ao cliente' }
    },
    contexto: dados => ({ _condominio: emCondominio(dados), _zona: dados.inicial.zona }),
    resumo, area,
    ficha(r) {
      const { inicial: i, especificacoes: e, benfeitorias: b, financeiro: v } = r.dados;
      const doCondominio = emCondominio(r.dados) ? [['Condomínio mensal', v.condominio]] : [];
      const imposto = i.zona === RURAL ? ['ITR por ano', v.itr_ano] : ['IPTU mensal', v.iptu_mes];
      return [['Tipo', i.tipo], ['Zona', sabido(i.zona)], ['Bairro / cidade', [i.bairro, i.cidade_uf].filter(Boolean).join(' · ')],
        ['Finalidade', (i.finalidade_uso || []).join(', ')], ['Área total', areaM2(e) && contaArea(e)], ['Topografia', e.topografia], ['Água', agua(r)],
        ['Energia', sabido(e.energia)], ['Estrada', e.estrada], ['Casa principal', sede(b)], ['Casa de caseiro', b.caseiro],
        ['Construções', (b.construcoes || []).join(', ')], ['Lazer', (b.lazer || []).join(', ')], ...doCondominio, imposto, ['Valor', valor(r)]];
    },
    TUTORIAL: [
      { titulo: 'Para que serve', itens: [
        'Cadastrar sítios, chácaras e chácaras em condomínio na Rede Love Sale.',
        'Garantir 12 meses de exclusividade para o captador.', 'Deixar o sítio/chácara pronto para anúncio, venda e locação.'
      ] },
      { titulo: 'Como usar', itens: [
        'Faça os cadastros 1, 2 e 3, que são obrigatórios.', 'Em até 72 horas, anexe 4 fotos ou 1 vídeo no cadastro 8.',
        'Preencha o que souber nos outros cadastros e envie no cadastro 12.'
      ] },
      { titulo: 'Como informar a área', itens: [
        'Escolha a unidade que está na matrícula e digite o número. O app mostra o valor em m² e em hectares.',
        'O alqueire muda de um estado para outro: o paulista tem 24.200 m² e o mineiro tem 48.400 m².'
      ] },
      { titulo: 'Zona rural ou urbana', itens: [
        'Zona rural: o cadastro pede CCIR, ITR e CAR. Zona urbana: pede o IPTU.', 'Se não souber, marque "Não sei": o cadastro não trava.'
      ] },
      { titulo: 'Depois do envio', itens: [
        'A ADM aprova ou recusa. Se aprovar, o imóvel entra na rede.', 'Com o imóvel na rede, os botões de anúncio são liberados.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    // Endereços das captações de exemplo: [CEP, estrada, bairro, cidade]
    LUGARES: [['11740-000', 'Estrada do Rio Preto', 'Rio Preto', 'Itanhaém / SP'], ['11750-000', 'Estrada do Bananal', 'Bananal', 'Peruíbe / SP'],
      ['18150-000', 'Estrada da Cachoeira', 'Cachoeira', 'Ibiúna / SP'], ['11730-000', 'Estrada da Represa', 'Represa', 'Mongaguá / SP']],
    exemplo: {
      inicial: { tipo: 'Sítio', nome: 'Sítio Boa Vista', zona: RURAL, finalidade_uso: ['Lazer / fim de semana', 'Agricultura'], transacao: TRANSACAO.VENDA,
        faixa_venda: FAIXAS.venda[10], cep: '11740-000', rua: 'Estrada do Rio Preto', bairro: 'Rio Preto', cidade_uf: 'Itanhaém / SP',
        complemento: 'km 4' },
      especificacoes: { unidade: 'Alqueire paulista (24.200 m²)', area_total: '2', topografia: 'Levemente inclinada', vegetacao: ['Mata nativa', 'Pomar'],
        agua: ['Poço artesiano', 'Nascente'], energia: 'Bifásica', estrada: 'Parte em terra', situacao: 'Com caseiro' },
      benfeitorias: { casa: 'Sim', area_construida: '160 m²', dormitorios: '3', suites: '1', banheiros: '2', conservacao: 'Bom estado', caseiro: 'Sim',
        construcoes: ['Galpão / barracão', 'Galinheiro'], lazer: ['Piscina', 'Churrasqueira'] },
      financeiro: { finalidade: 'Venda', valor_venda: 'R$ 680.000,00', condominio: 'R$ 400,00', iptu_mes: 'R$ 90,00', itr_ano: 'R$ 120,00',
        aceita_veiculo: 'Não', aceita_imovel: 'Não' },
      documentacao: { tipo: 'Escritura registrada', cartorio: 'CRI de Itanhaém', ccir: '000.000.000.000-0', cib: '0.000.000-0', car: 'Sim' },
      dividas: { existe: 'Não' }
    }
  });
})();
