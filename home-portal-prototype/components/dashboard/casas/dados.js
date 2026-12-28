/* Casas · especificação do módulo (documento "Cadastro de Casas / Sobrados / Sobrepostas" v2, 24/12/2026): 11 cadastros.
   Os textos seguem o documento. A ordem dos cadastros e a numeração seguida dos campos vêm dos ajustes do gestor (28/12/2026).
   Campos sem número foram pedidos nas anotações do documento ou são do próprio app (complemento). Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, m, OPCOES, NAO_SEI } = K;
  const MOD = { codigo: 'casas', nome: 'Casas', um: 'casa', plural: 'casas', fem: true, sigla: 'CAS', ns: 'ls-casas-v2' };
  const VENDA_OU_LOCACAO = 'Venda ou locação, o que acontecer primeiro';
  const VILA = 'Vila fechada';
  const CONDOMINIO = 'Condomínio fechado com garitas';
  const SOBREPOSTAS = ['Sobreposta alta', 'Sobreposta baixa'];
  const NAO_TEM_LAZER = 'Não contém lazer';
  const eh = (id, v) => d => d[id] === v;
  const sim = id => eh(id, 'Sim');
  const sobreposta = d => SOBREPOSTAS.includes(d.tipo_casa);
  const fechado = d => [VILA, CONDOMINIO].includes(d.localizacao);
  // Sem resposta no campo 59, os campos de venda e de locação ficam à mostra.
  const comVenda = d => d.finalidade !== 'Locação';
  const comLocacao = d => d.finalidade !== 'Venda';
  const comissaoEmReais = d => K.moeda((K.centavos(d.valor_venda) * K.COMISSAO) / 100);
  const custoMensal = d => K.moeda(K.centavos(d.iptu_mes) + K.centavos(d._condominio) + K.centavos(d.laudemio_valor));

  const etapas = [
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do imóvel', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 1, contato: 9, destino: 10, outros: 10, obs: 11 }, i => K.blocoProprietario({
        nome: 2, doc: 3, cel: 4, email: 5, civil: 6, conj_nome: 7, conj_cpf: 8
      })(i).map(x => (/_conj_/.test(x.id) ? { ...x, req: false } : x)), // o cônjuge não é obrigatório
      ['Bolsa', 'Compra de outro imóvel', 'Aplicações financeiras', 'Compra de imóvel de leilão mais barato', 'Comprar apto ou casa para alugar'])
    },
    {
      slug: 'inicial', nome: 'Imóvel', titulo: 'Cadastro inicial do imóvel', sub: 'Onde fica a casa / sobrado / sobreposta', obrigatoria: true,
      secoes: [sec('PARTE 1 · TIPO E LOCALIZAÇÃO', 'Digite o CEP e o endereço aparece sozinho.', [
        f('tipo', '12. Tipo de casa', 'chips', { span: 3, opcoes: ['Casa térrea', 'Sobrado', ...SOBREPOSTAS, 'Villaggio'] }),
        ...K.camposEndereco({ cep: 13, numero: 14, rua: 15, bairro: 16, cidade: 17 }),
        op('complemento', 'Complemento', 'texto', { ph: 'Ex.: casa 2', dica: 'Preencha quando houver mais de uma casa no mesmo número.' }),
        op('obs', '18. Observações gerais', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações da casa residencial', sub: 'Casa, sobrado ou sobreposta', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TIPO DA CASA E MEDIDAS', '', [
          f('tipo_casa', '19. Tipo da casa', 'chips', { span: 3, opcoes: ['Casa térrea isolada', 'Casa térrea geminada', 'Sobrado', ...SOBREPOSTAS] }),
          op('posicao', '20. Posição da sobreposta', 'chips', { span: 3, opcoes: ['Frente para a rua', 'De fundos', 'Lateral'], se: sobreposta }),
          op('residencias', '21. Quantidade de residências na sobreposta', 'chips', {
            span: 3, opcoes: ['2', '3', '4', '5', '6', '7', '8', 'Mais de 8', NAO_SEI], se: sobreposta
          }),
          f('area_construida', '22. Área construída (m²)', 'texto', { ph: '0,00', un: 'm²', valida: K.medida }),
          f('area_terreno', '23. Área do terreno (m²)', 'cp-ns', { span: 2, ph: '0,00', un: 'm²', valida: K.medida })
        ]),
        sec('PARTE 2 · CÔMODOS E GARAGEM', '', [
          f('dormitorios', '24. Dormitórios', 'chips', { span: 3, opcoes: ['1', '2', '3', '4', '5', '6 ou mais'] }),
          op('suites', '25. Quantidade de suítes (com W/C)?', 'chips', { span: 3, opcoes: ['0', '1', '2', '3', '4', '5 ou mais'] }),
          op('banheiros', '26. Quantidade de banheiros, incluindo as suítes?', 'chips', { span: 3, opcoes: ['1', '2', '3', '4', '5', '6 ou mais'] }),
          op('vagas', '27. Vagas de garagem', 'chips', { span: 3, opcoes: ['0', '1', '2', '3', '4', '5 ou mais'] }),
          op('garagem', '28. Garagem', 'chips', { span: 3, opcoes: ['Coberta', 'Descoberta', 'Não tem'] }),
          op('vaga_escritura', '29. Vaga de garagem encontra-se determinada na escritura do imóvel?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: d => d.vagas !== '0' && d.garagem !== 'Não tem'
          }),
          op('vagas_rua', '30. Vagas na rua?', 'chips', { span: 3, opcoes: ['Bastante', 'Razoável', 'Poucas', NAO_SEI] })
        ]),
        sec('PARTE 3 · ÁREA EXTERNA', '', [
          op('quintal', '31. Casa tem quintal nos fundos?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('corredor', '32. Casa tem corredor lateral?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('varanda', '33. Tem varanda / sacada no piso superior?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          op('varanda_tipo', '34. A varanda é normal ou mobiliável?', 'chips', { span: 3, opcoes: ['Normal', 'Mobiliável'], se: sim('varanda') })
        ]),
        sec('PARTE 4 · DESCRIÇÃO INTERNA DA CASA', '', [
          op('internos', '35. A casa tem internamente?', 'multi', { span: 3, opcoes: ['Sala de estar', 'Sala de jantar', 'Cozinha planejada', 'Área de serviço',
            'Lavabo', 'Escritório', 'Dependência de empregada'] }),
          op('externos', '36. A casa possui externamente?', 'multi', {
            span: 3, opcoes: ['Quintal', 'Piscina', 'Jacuzzi', 'Churrasqueira', 'Edícula', 'Outros']
          }),
          op('descricao', '37. Descreva a casa à vontade', 'area', { span: 3, linhas: 3 })
        ]),
        sec('PARTE 5 · IDADE E CONSERVAÇÃO', '', [
          op('idade', '38. Idade aproximada do imóvel', 'cp-ns', { span: 2, ph: 'Quantos anos', valida: K.inteiro }),
          op('conservacao', '39. Estado de conservação da casa', 'chips', { span: 3, opcoes: ['Nova', 'Bom estado', 'Precisa de reforma'] }),
          op('reforma', '40. Se fosse fazer uma reforma, qual seria o valor estimado (sem armários embutidos)?', 'area', { span: 3, linhas: 2 })
        ]),
        sec('PARTE 6 · OCUPAÇÃO', '', [
          f('situacao', '41. Situação atual', 'chips', { span: 3, opcoes: ['Desocupada', 'Alugada', 'Moradia do proprietário'] }),
          op('aluguel_atual', '42. Valor do aluguel mensal atual', 'texto', { span: 3, mask: 'moeda', se: eh('situacao', 'Alugada') }),
          op('carta_locatario', '43. Carta de oferecimento de venda enviada ao locatário?', 'chips', {
            span: 2, opcoes: OPCOES.simNaoNaoSei, se: eh('situacao', 'Alugada')
          }),
          op('ver_carta', '', 'cp-botao', { act: 'cp-carta-locatario', txt: '👁 Ver', se: eh('situacao', 'Alugada'), nota: 'Modelo da carta e o que diz a lei.' })
        ]),
        sec('PARTE 7 · LOCALIZAÇÃO DA CASA', '', [
          op('localizacao', '44. Localização da casa', 'chips', { span: 3, opcoes: ['Rua tranquila', VILA, CONDOMINIO, 'Frente para avenida de movimento'] }),
          op('condominio_tem', '45. Possui condomínio mensal?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: fechado }),
          op('condominio', '46. Se sim: qual o valor mensal?', 'texto', { mask: 'moeda', se: d => fechado(d) && d.condominio_tem === 'Sim' }),
          op('lazer', '47. Lazer do condomínio / vila', 'multi', {
            span: 3, exclusivo: NAO_TEM_LAZER, se: fechado,
            opcoes: [NAO_TEM_LAZER, 'Piscina', 'Churrasqueiras', 'Salão de festas', 'Parque das crianças', 'Lago', 'Outros']
          }),
          op('lazer_outros', '48. Outros itens de lazer / detalhes', 'area', { span: 3, linhas: 3, se: fechado })
        ]),
        sec('PARTE 8 · OBSERVAÇÕES', '', [op('obs', '49. Observações gerais', 'area', { span: 3, linhas: 5 })]),
        sec('PARTE 9 · MOBÍLIAS QUE FICAM NA VENDA', '', [
          op('ficam', '50. Fica na venda', 'multi', { span: 3, opcoes: ['Porteira fechada (ficam todos os móveis)', 'Armários de cozinha', 'Geladeira', 'Fogão',
            'Armários de quarto', 'Gabinete de banheiro', 'Todos os apetrechos de iluminação', 'Todos os apetrechos de encanamento'] }),
          op('retiram', '51. Vendedores irão retirar', 'area', { span: 3, linhas: 3 })
        ]),
        K.secaoDeclaracoes(10, MOD.codigo)
      ]
    },
    K.etapaChaves(52),
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do imóvel', sub: 'Condições de pagamento aceitas pelo proprietário',
      secoes: [
        K.secaoPermuta(55, 'Ex.: apartamento, terreno, loja comercial'),
        sec('PARTE 2 · VALORES', '', [
          f('finalidade', '59. Imóvel para', 'chips', { span: 3, opcoes: ['Venda', 'Locação', VENDA_OU_LOCACAO] }),
          f('aviso_locacao', '', 'cp-aviso', { span: 3, se: eh('finalidade', VENDA_OU_LOCACAO),
            txt: 'O app cria também o cadastro no setor de locação, já preenchido. O que faltar fica em amarelo. O imóvel é anunciado para venda e para ' +
              'locação.' }),
          f('valor_venda', '60. Valor de venda', 'texto', { mask: 'moeda', se: comVenda }),
          ...K.confissaoDivida(61, comVenda),
          f('valor_entrada', '63. Valor de entrada', 'texto', { mask: 'moeda', se: comVenda }),
          f('aceita_veiculo', '64. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: comVenda }),
          f('valor_veiculo', '65. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => comVenda(d) && d.aceita_veiculo === 'Sim' }),
          f('aceita_imovel', '66. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: comVenda }),
          f('valor_imovel', '67. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => comVenda(d) && d.aceita_imovel === 'Sim' })
        ]),
        // Anotação do documento ao lado do campo 67: IPTU mensal + condomínio + laudêmio, somados pelo app.
        sec('PARTE 3 · CUSTO MENSAL DO IMÓVEL', '', [
          f('iptu_mes', 'Valor do IPTU mensal', 'texto', { mask: 'moeda' }),
          f('laudemio_valor', 'Valor do laudêmio', 'texto', { mask: 'moeda' }),
          f('custo_mensal', 'IPTU mensal + condomínio + laudêmio', 'cp-calc', { calc: d => custoMensal(d) || 'Preencha os valores',
            nota: 'O condomínio vem do campo 46 (cadastro 3).' })
        ]),
        { ...sec('PARTE 4 · COMISSÃO', '', [
          f('comissao', '68. Comissão fechada com os proprietários', 'cp-calc', {
            span: 2, calc: d => K.COMISSAO + '% (fixo)' + (comissaoEmReais(d) ? ' = ' + comissaoEmReais(d) : '')
          }),
          f('bonus', '69. Existe bônus de comissão?', 'area', { span: 3, linhas: 2 }),
          K.BOTAO_COMISSAO
        ]), se: comVenda },
        { ...sec('PARTE 5 · LOCAÇÃO', '', [
          f('aluguel', '70. Aluguel pedido / mês', 'texto', { mask: 'moeda' }),
          f('garantias', '71. Garantia aceita', 'multi', { span: 3, opcoes: [...OPCOES.garantias, 'Aceito locatário forte sem garantias'] })
        ]), se: comLocacao },
        sec('PARTE 6 · OBSERVAÇÕES', '', [f('obs', '72. Observações gerais', 'area', { span: 3, linhas: 5 })])
      ]
    },
    {
      slug: 'fotos', nome: 'Foto & Vídeo', titulo: 'Fotos e vídeos do imóvel', sub: 'Mínimo de 4 fotos ou 1 vídeo · máximo de 25 fotos',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Anexar anúncio externo', 'cp-link')])]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o imóvel',
      secoes: K.secoesDividas({ imovel: 'imóvel', n: { existe: 73, tipos: 74, credor: 75, valor: 76, processo: 77, obs: 79 } })
    },
    {
      slug: 'anexos', nome: 'Anexos', titulo: 'Anexar documentos do imóvel', sub: 'Documentos e observações gerais',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '80. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '81. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do imóvel',
      secoes: [
        sec('PARTE 1 · DOCUMENTAÇÃO', '', [
          f('tipo', '82. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
          f('detalhes', '83. Detalhes', 'area', { span: 3, linhas: 2 }),
          f('matricula', '84. Nº da matrícula', 'cp-ns', { ph: 'Número da matrícula' }),
          f('cartorio', '85. Cartório de Registro (CRI)', 'cp-ns', { ph: 'Nome do cartório' }),
          f('iptu', '86. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
          f('clausula', '87. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
          f('obs', '88. Observações da documentação', 'area', { span: 3, linhas: 5 })
        ]),
        { ...sec('LOCAÇÃO', '', [f('rever_locacao', '', 'cp-botao', { span: 3, act: 'cp-rever-locacao', txt: 'Rever cadastro de locação', azul: true })]),
          se: d => !!d._vendaOuLocacao }
      ]
    },
    K.ETAPA_ANUNCIOS
  ];

  // Botão "Ver" ao lado da carta de oferecimento. Modelo redigido pelo app: falta a aprovação do gestor. O artigo 27 pede preço, forma de
  // pagamento, ônus reais e o local e horário para ver os documentos.
  function cartaLocatario(dados) {
    const { inicial: i, financeiro: v, proprietarios: p } = dados;
    const linha = '____________________';
    const endereco = [[i.rua, i.numero, i.complemento].filter(Boolean).join(', '), i.bairro, i.cidade_uf].filter(Boolean).join(' · ') || linha;
    return ['CARTA DE OFERECIMENTO DE VENDA AO LOCATÁRIO', '', 'Ao(À) locatário(a): ' + linha, 'Imóvel: ' + endereco, '',
      'Comunico que decidi vender o imóvel acima, que está alugado a você. Conforme os artigos 27 e 28 da Lei nº 8.245/1991 (Lei do Inquilinato), ' +
        'você tem preferência para comprar o imóvel, nas mesmas condições oferecidas a terceiros:', '',
      'Preço: ' + (v.valor_venda || linha), 'Forma de pagamento: ' + linha, 'Ônus reais sobre o imóvel (hipoteca, penhora e outros): ' + linha,
      'Local e horário para examinar os documentos: ' + linha, '',
      'Se tiver interesse, responda por escrito, aceitando a proposta por completo, em até 30 dias contados do recebimento desta carta. ' +
        'Sem resposta nesse prazo, o imóvel poderá ser vendido a terceiros nas mesmas condições.', '',
      'Local e data: ' + linha, 'Proprietário(a): ' + (p.p1_nome || linha), 'Assinatura: ' + linha, '',
      'Recebi em: ____/____/______', 'Assinatura do(a) locatário(a): ' + linha].join('\n');
  }
  // Texto oficial, o mesmo da tela Lei do Inquilinato.
  const leiLocatario = () => window.LeiInquilinatoTexto.filter(x => ['27', '28'].includes(x.art)).flatMap(x => x.linhas.map(l => l[1]));

  const base = K.configNova({ MOD, etapas, dividas: { total: 78 } });
  const area = r => K.m2(K.numero(r.dados.especificacoes.area_construida));
  const terreno = r => K.m2(K.numero(r.dados.especificacoes.area_terreno));
  const dorm = r => (r.dados.especificacoes.dormitorios ? r.dados.especificacoes.dormitorios + ' dorm.' : '');
  const plural = (v, um, varios) => (v ? v + ' ' + (v === '1' ? um : varios) : '');
  const comodos = ({ suites, vagas }) => [plural(suites, 'suíte', 'suítes'), plural(vagas, 'vaga', 'vagas')];
  const resumo = r => [r.dados.inicial.tipo, dorm(r), area(r)].filter(Boolean).join(' · ') || '—';
  const sabido = v => (v === NAO_SEI ? '' : v);

  window.CaptacaoDados = Object.freeze({
    ...base,
    MENSAGENS: {
      ...base.MENSAGENS,
      // Impressa no documento como COD 3, que já é outra mensagem: fica com o número 17, na sequência.
      17: m('SEU IMÓVEL ESTÁ PARA VENDA E LOCAÇÃO', K.ADM, K.AO_CORRETOR, [
        'Favor rever o cadastro de locação.',
        '1. Esse imóvel será anunciado na rede com o status de vendas bem como o status de locação.',
        '2. Se você não deseja isso, favor retornar ao campo 59 e clicar na opção correta.'
      ], ['Rever cadastro de locação'], { quando: 'Ao clicar no botão Rever cadastro de locação (cadastro 10)', assinatura: 'Att. Equipe Love Sale.' })
    },
    ORDEM_MENSAGENS: [10, 24, 8, 6, 12, 25, 13, 16, 14, 15, 17, 3, 4, 5, 21, 19, 20, 23, 22],
    CODS: { ...base.CODS, locacao: 17 },
    FOTOS: {
      ...K.MIDIA, max: 25,
      categorias: [
        { v: 'FACHADA', txt: 'Fachada', ico: '🏡' }, { v: 'IMOVEL', txt: 'Fotos do imóvel', ico: '📷' },
        { v: 'PLANILHA', txt: 'Anexar fotos em planilha', ico: '📊', planilha: true }
      ]
    },
    DOCS: {
      donos: [],
      pessoais: [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪']],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['CONDOMINIO', 'Condomínio', '🏢']]
    },
    CERTIDOES: [
      ['MATRICULA_ONUS', 'Matrícula com negativa de ônus', '📄', { validade: true }], ['IPTU', 'Negativa de débitos de IPTU', '🏛️', { validade: true }],
      ['QUITACAO', 'Quitação de condomínio', '🏢', { validade: true }], ['AGUA_LUZ', 'Débitos de água / luz', '💧', { validade: true }],
      ['LAUDEMIO', 'Certidão de laudêmio', '🌊', { validade: true }], ['RIP', 'RIP do laudêmio', '🧾', { validade: true }]
    ],
    GRADE_REDE: {
      detalhe: r => [dorm(r), ...comodos(r.dados.especificacoes), area(r)].filter(Boolean).join(' · '),
      acao: { v: 'cliente', ico: '📤', txt: 'Enviar ao cliente' }
    },
    contexto: (dados, slug) => (slug === 'financeiro' ? { _condominio: fechado(dados.especificacoes) ? dados.especificacoes.condominio || '' : '' }
      : slug === 'documentacao' ? { _vendaOuLocacao: dados.financeiro.finalidade === VENDA_OU_LOCACAO } : {}),
    // O tipo do cadastro 2 já deixa marcado o campo 19 quando a opção é a mesma.
    aoAbrir: {
      especificacoes(d, dados) {
        if (!d.tipo_casa && ['Sobrado', ...SOBREPOSTAS].includes(dados.inicial.tipo)) d.tipo_casa = dados.inicial.tipo;
      }
    },
    CARTA_LOCATARIO: cartaLocatario, LEI_LOCATARIO: leiLocatario,
    resumo, area,
    ficha(r) {
      const { inicial: i, especificacoes: e, financeiro: v } = r.dados;
      const lazer = (e.lazer || []).filter(x => x !== NAO_TEM_LAZER).join(', ');
      return [['Tipo', i.tipo], ['Bairro / cidade', [i.bairro, i.cidade_uf].filter(Boolean).join(' · ')], ['Localização', e.localizacao],
        ['Área construída', area(r)], ['Terreno', terreno(r)], ['Dormitórios', e.dormitorios], ['Suítes', e.suites], ['Banheiros', e.banheiros],
        ['Vagas', e.vagas], ['Garagem', e.garagem], ['A casa tem', (e.internos || []).join(', ')], ['Área externa', (e.externos || []).join(', ')],
        ['Conservação', e.conservacao], ['Idade aproximada', sabido(e.idade) && e.idade + ' anos'], ['Situação', e.situacao],
        ...(fechado(e) ? [['Lazer do condomínio', lazer], ['Condomínio mensal', e.condominio_tem === 'Sim' ? e.condominio : '']] : []),
        ['IPTU mensal', v.iptu_mes], ['Imóvel para', v.finalidade], ['Valor', base.valor(r)]];
    },
    TUTORIAL: [
      { titulo: 'Para que serve', itens: [
        'Cadastrar casas térreas, sobrados, sobrepostas e villaggios na Rede Love Sale.', 'Garantir 12 meses de exclusividade para o captador.'
      ] },
      { titulo: 'Como usar', itens: [
        'Faça os cadastros 1, 2 e 3, que são obrigatórios.', 'Em até 72 horas, anexe 4 fotos ou 1 vídeo no cadastro 6.',
        'Preencha o que souber nos outros cadastros e envie no cadastro 11.'
      ] },
      { titulo: 'Depois do envio', itens: [
        'A ADM aprova ou recusa. Se aprovar, o imóvel entra na rede.', 'Com o imóvel na rede, os botões de anúncio são liberados.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Sobrado', cep: '11060-001', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' },
      especificacoes: { tipo_casa: 'Sobrado', area_terreno: '250 m²', area_construida: '180 m²', dormitorios: '3', suites: '1', banheiros: '3', vagas: '2',
        garagem: 'Coberta', vagas_rua: 'Bastante', quintal: 'Sim', corredor: 'Sim', varanda: 'Sim', varanda_tipo: 'Normal',
        internos: ['Sala de estar', 'Sala de jantar', 'Cozinha planejada'], externos: ['Quintal', 'Churrasqueira'], idade: '12', conservacao: 'Bom estado',
        situacao: 'Desocupada', localizacao: 'Rua tranquila', ficam: ['Armários de cozinha'] },
      financeiro: { finalidade: 'Venda', valor_venda: 'R$ 950.000,00', valor_entrada: 'R$ 190.000,00', aceita_veiculo: 'Não', aceita_imovel: 'Não',
        iptu_mes: 'R$ 280,00' },
      dividas: { existe: 'Não' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' }
    }
  });
})();
