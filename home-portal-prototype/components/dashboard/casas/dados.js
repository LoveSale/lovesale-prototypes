/* Casas · especificação do módulo (documento "Cadastro de Casas / Sobrados / Sobrepostas" v2, 24/12/2026): 9 cadastros, 79 campos numerados.
   Os números dos campos, os textos e a ordem seguem o documento. O cadastro da documentação é o último, como está no fluxo.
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
  // Sem resposta no campo 51, os campos de venda e de locação ficam à mostra.
  const comVenda = d => d.finalidade !== 'Locação';
  const comLocacao = d => d.finalidade !== 'Venda';
  const comissaoEmReais = d => K.moeda((K.centavos(d.valor_venda) * K.COMISSAO) / 100);
  const custoMensal = d => K.moeda(K.centavos(d.iptu_mes) + K.centavos(d._condominio) + K.centavos(d.laudemio_valor));

  const etapas = [
    {
      slug: 'inicial', nome: 'Inicial', titulo: 'Cadastro inicial do imóvel', sub: 'Onde fica a casa / sobrado / sobreposta', obrigatoria: true,
      secoes: [sec('PARTE 1 · TIPO E LOCALIZAÇÃO', 'Digite o CEP e o endereço aparece sozinho.', [
        f('tipo', '1. Tipo de casa', 'chips', { span: 3, opcoes: ['Casa térrea', 'Sobrado', ...SOBREPOSTAS, 'Villaggio'] }),
        ...K.camposEndereco({ cep: 2, numero: 3, rua: 4, bairro: 5, cidade: 6 }),
        op('complemento', 'Complemento', 'texto', { ph: 'Ex.: casa 2', dica: 'Preencha quando houver mais de uma casa no mesmo número.' }),
        op('obs', '7. Observações gerais', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do imóvel', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 8, contato: 16, destino: 17, outros: 17, obs: 18 }, i => K.blocoProprietario({
        nome: 9, doc: 10, cel: 11, email: 12, civil: 13, conj_nome: 14, conj_cpf: 15
      })(i).map(x => (/_conj_/.test(x.id) ? { ...x, req: false } : x)), // o cônjuge não é obrigatório
      ['Bolsa', 'Compra de outro imóvel', 'Aplicações financeiras', 'Compra de imóvel de leilão mais barato', 'Comprar apto ou casa para alugar'])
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
          f('area_terreno', '22. Área do terreno (m²)', 'cp-ns', { span: 2, ph: '0,00', un: 'm²', valida: K.medida }),
          f('area_construida', '23. Área construída (m²)', 'texto', { ph: '0,00', un: 'm²', valida: K.medida })
        ]),
        sec('PARTE 2 · CÔMODOS E GARAGEM', '', [
          f('dormitorios', '24. Dormitórios', 'chips', { span: 3, opcoes: ['1', '2', '3', '4', '5', '6 ou mais'] }),
          op('suites', '25. Quantidade de suítes (com W/C)?', 'chips', { span: 3, opcoes: ['0', '1', '2', '3', '4', '5 ou mais'] }),
          op('banheiros', '26. Quantidade de banheiros, incluindo as suítes?', 'chips', { span: 3, opcoes: ['1', '2', '3', '4', '5', '6 ou mais'] }),
          op('vagas', '27. Vagas de garagem', 'chips', { span: 3, opcoes: ['0', '1', '2', '3', '4', '5 ou mais'] }),
          op('garagem', '28. Garagem', 'chips', { span: 3, opcoes: ['Coberta', 'Descoberta', 'Não tem'] }),
          op('vagas_rua', '29. Vagas na rua?', 'chips', { span: 3, opcoes: ['Bastante', 'Poucas', NAO_SEI] }),
          op('continuar', '', 'cp-botao', { span: 3, act: 'cp-atencao', txt: 'Continuar', azul: true })
        ]),
        sec('PARTE 3 · ÁREA EXTERNA', '', [
          op('quintal', '30. Casa tem quintal nos fundos?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('corredor', '31. Casa tem corredor lateral?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('varanda', '32. Tem varanda / sacada no piso superior?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          op('varanda_tipo', '33. A varanda é normal ou mobiliável?', 'chips', { span: 3, opcoes: ['Normal', 'Mobiliável'], se: sim('varanda') })
        ]),
        sec('PARTE 4 · O QUE A CASA TEM', '', [
          op('internos', '34. A casa tem internamente?', 'multi', { span: 3, opcoes: ['Sala de estar', 'Sala de jantar', 'Cozinha planejada', 'Área de serviço',
            'Lavabo', 'Escritório', 'Dependência de empregada'] }),
          op('externos', '35. A casa possui externamente?', 'multi', {
            span: 3, opcoes: ['Quintal', 'Piscina', 'Jacuzzi', 'Churrasqueira', 'Edícula', 'Outros']
          }),
          op('descricao', '36. Descreva a casa à vontade', 'area', { span: 3, linhas: 3 })
        ]),
        sec('PARTE 5 · IDADE E CONSERVAÇÃO', '', [
          op('idade', '37. Idade aproximada do imóvel', 'cp-ns', { span: 2, ph: 'Quantos anos', valida: K.inteiro }),
          op('conservacao', '38. Estado de conservação da casa', 'chips', { span: 3, opcoes: ['Nova', 'Bom estado', 'Precisa de reforma'] }),
          op('reforma', '39. Se fosse fazer uma reforma, qual seria o valor estimado (sem armários embutidos)?', 'area', { span: 3, linhas: 2 })
        ]),
        sec('PARTE 6 · OCUPAÇÃO', '', [
          f('situacao', '40. Situação atual', 'chips', { span: 3, opcoes: ['Desocupada', 'Alugada', 'Moradia do proprietário'] }),
          op('aluguel_atual', '41. Valor do aluguel mensal atual', 'texto', { mask: 'moeda', se: eh('situacao', 'Alugada') }),
          op('carta_locatario', '42. Carta de oferecimento de venda enviada ao locatário?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: eh('situacao', 'Alugada')
          })
        ]),
        sec('PARTE 7 · LOCALIZAÇÃO DA CASA', '', [
          op('localizacao', '43. Localização da casa', 'chips', { span: 3, opcoes: ['Rua tranquila', VILA, CONDOMINIO, 'Frente para avenida de movimento'] }),
          op('condominio_tem', '44. Possui condomínio mensal?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: fechado }),
          op('condominio', '45. Se sim: qual o valor mensal?', 'texto', { mask: 'moeda', se: d => fechado(d) && d.condominio_tem === 'Sim' }),
          op('lazer', '46. Lazer do condomínio / vila', 'multi', {
            span: 3, exclusivo: NAO_TEM_LAZER, se: fechado,
            opcoes: [NAO_TEM_LAZER, 'Piscina', 'Churrasqueiras', 'Salão de festas', 'Parque das crianças', 'Lago', 'Outros']
          }),
          op('lazer_outros', '47. Outros itens de lazer / detalhes', 'area', { span: 3, linhas: 3, se: fechado })
        ]),
        sec('PARTE 8 · OBSERVAÇÕES', '', [op('obs', '48. Observações gerais', 'area', { span: 3, linhas: 5 })]),
        sec('PARTE 9 · MOBÍLIAS QUE FICAM NA VENDA', '', [
          op('ficam', '49. Fica na venda', 'multi', { span: 3, opcoes: ['Porteira fechada (ficam todos os móveis)', 'Armários de cozinha', 'Geladeira', 'Fogão',
            'Armários de quarto', 'Gabinete de banheiro', 'Todos os apetrechos de iluminação', 'Todos os apetrechos de encanamento'] }),
          op('retiram', '50. Vendedores irão retirar', 'area', { span: 3, linhas: 3 })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do imóvel', sub: 'Condições de pagamento aceitas pelo proprietário',
      secoes: [
        sec('PARTE 1 · VALORES', '', [
          f('finalidade', '51. Imóvel para', 'chips', { span: 3, opcoes: ['Venda', 'Locação', VENDA_OU_LOCACAO] }),
          f('aviso_locacao', '', 'cp-aviso', { span: 3, se: eh('finalidade', VENDA_OU_LOCACAO),
            txt: 'O app cria também o cadastro no setor de locação, já preenchido. O que faltar fica em amarelo. O imóvel é anunciado para venda e para ' +
              'locação.' }),
          f('valor_venda', '52. Valor de venda', 'texto', { mask: 'moeda', se: comVenda }),
          f('valor_entrada', '53. Valor de entrada', 'texto', { mask: 'moeda', se: comVenda }),
          f('aceita_veiculo', '54. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: comVenda }),
          f('valor_veiculo', '55. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => comVenda(d) && d.aceita_veiculo === 'Sim' }),
          f('aceita_imovel', '56. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: comVenda }),
          f('valor_imovel', '57. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => comVenda(d) && d.aceita_imovel === 'Sim' })
        ]),
        // Anotação do documento ao lado do campo 57: IPTU mensal + condomínio + laudêmio, somados pelo app.
        sec('PARTE 2 · CUSTO MENSAL DO IMÓVEL', '', [
          f('iptu_mes', 'Valor do IPTU mensal', 'texto', { mask: 'moeda' }),
          f('laudemio_valor', 'Valor do laudêmio', 'texto', { mask: 'moeda' }),
          f('custo_mensal', 'IPTU mensal + condomínio + laudêmio', 'cp-calc', { calc: d => custoMensal(d) || 'Preencha os valores',
            nota: 'O condomínio vem do campo 45 (cadastro 3).' })
        ]),
        { ...sec('PARTE 3 · COMISSÃO', '', [
          f('comissao', '58. Comissão fechada com os proprietários', 'cp-calc', {
            span: 2, calc: d => K.COMISSAO + '% (fixo)' + (comissaoEmReais(d) ? ' = ' + comissaoEmReais(d) : '')
          }),
          f('bonus', '59. Existe bônus de comissão?', 'area', { span: 3, linhas: 2 }),
          K.BOTAO_COMISSAO
        ]), se: comVenda },
        { ...sec('PARTE 4 · LOCAÇÃO', '', [
          f('aluguel', '60. Aluguel pedido / mês', 'texto', { mask: 'moeda' }),
          f('garantias', '61. Garantia aceita', 'multi', { span: 3, opcoes: [...OPCOES.garantias, 'Aceito locatário forte sem garantias'] })
        ]), se: comLocacao },
        sec('PARTE 5 · OBSERVAÇÕES', '', [f('obs', '62. Observações gerais', 'area', { span: 3, linhas: 5 })])
      ]
    },
    {
      slug: 'fotos', nome: 'Fotos', titulo: 'Fotos e vídeos do imóvel', sub: 'Mínimo de 4 fotos ou 1 vídeo · máximo de 25 fotos',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Anexar anúncio externo', 'cp-link')])]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o imóvel',
      secoes: K.secoesDividas({ imovel: 'imóvel', n: { existe: 63, tipos: 64, credor: 65, valor: 66, situacao: 67, processo: 68, obs: 70 } })
    },
    {
      slug: 'anexos', nome: 'Anexos', titulo: 'Anexar documentos do imóvel', sub: 'Documentos e observações gerais',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '71. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '72. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do imóvel',
      secoes: [
        sec('PARTE 1 · DOCUMENTAÇÃO', '', [
          f('tipo', '73. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
          f('detalhes', '74. Detalhes', 'area', { span: 3, linhas: 2 }),
          f('matricula', '75. Nº da matrícula', 'cp-ns', { ph: 'Número da matrícula' }),
          f('cartorio', '76. Cartório de Registro (CRI)', 'cp-ns', { ph: 'Nome do cartório' }),
          f('iptu', '77. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
          f('clausula', '78. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
          f('obs', '79. Observações da documentação', 'area', { span: 3, linhas: 5 })
        ]),
        { ...sec('LOCAÇÃO', '', [f('rever_locacao', '', 'cp-botao', { span: 3, act: 'cp-rever-locacao', txt: 'Rever cadastro de locação', azul: true })]),
          se: d => !!d._vendaOuLocacao }
      ]
    }
  ];

  const base = K.configNova({ MOD, etapas, dividas: { total: 69 } });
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
        '2. Se você não deseja isso, favor retornar ao campo 51 e clicar na opção correta.'
      ], ['Rever cadastro de locação'], { quando: 'Ao clicar no botão Rever cadastro de locação (cadastro 9)', assinatura: 'Att. Equipe Love Sale.' })
    },
    ORDEM_MENSAGENS: [10, 6, 8, 11, 12, 13, 16, 14, 15, 17, 3, 4, 5, 21, 18, 19, 20, 23, 22],
    CODS: { ...base.CODS, atencao: 11, locacao: 17 },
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
    // O tipo do cadastro 1 já deixa marcado o campo 19 quando a opção é a mesma.
    aoAbrir: {
      especificacoes(d, dados) {
        if (!d.tipo_casa && ['Sobrado', ...SOBREPOSTAS].includes(dados.inicial.tipo)) d.tipo_casa = dados.inicial.tipo;
      }
    },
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
        'Faça os cadastros 1, 2 e 3, que são obrigatórios.', 'Em até 72 horas, anexe 4 fotos ou 1 vídeo no cadastro 5.',
        'Preencha o que souber nos outros cadastros e envie no cadastro 9.'
      ] },
      { titulo: 'Depois do envio', itens: [
        'A ADM aprova ou recusa. Se aprovar, o proprietário autoriza ou não a venda.', 'Com o imóvel na rede, os botões de anúncio são liberados.'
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
