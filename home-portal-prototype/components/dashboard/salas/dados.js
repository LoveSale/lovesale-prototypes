/* Salas Comerciais · especificação do módulo: 12 cadastros, opções, mensagens, termos e grades.
   SEM DOCUMENTO DO GESTOR: campos e regras adaptados de Apartamentos (prédio, condomínio, valores), Lojas Comerciais (uso) e Galpões (AVCB).
   A numeração dos campos é provisória. Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, OPCOES, NAO_SEI, FAIXAS, MENSAL } = K;
  const MOD = { codigo: 'salas', nome: 'Salas Comerciais', um: 'sala comercial', plural: 'salas comerciais', fem: true, sigla: 'SAL', ico: '💼', ns: 'ls-salas-v2' };
  const NAO_TEM = 'Não tem';
  const temVenda = d => /^Venda/.test(d.transacao || '');
  const temLocacao = d => /loca/i.test(d.transacao || '');
  const comVaga = d => d.vagas !== '0';

  const dividas = K.dividasComFixas({ n: 97, imovel: 'sala comercial', fem: true });

  const etapas = [
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono da sala comercial', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 1, contato: 9, destino: 10, outros: 11, obs: 12 }, K.blocoProprietario({
        nome: 2, doc: 3, cel: 4, email: 5, civil: 6, conj_nome: 7, conj_cpf: 8
      }), { finalidade: { l: 'Sala comercial para', opcoes: K.FINALIDADES } })
    },
    {
      slug: 'inicial', nome: 'Imóvel', titulo: 'Cadastro inicial da sala comercial', sub: 'Onde fica a sala comercial', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TIPO E TRANSAÇÃO', '', [
          f('tipo', '13. Tipo de sala', 'chips', { span: 3, opcoes: ['Sala', 'Conjunto de salas', 'Andar inteiro / laje corporativa'] }),
          op('finalidade_uso', '14. Qual seria a melhor finalidade dessa sala?', 'multi', {
            span: 3, opcoes: ['Escritório', 'Consultório / clínica', 'Estética / beleza', 'Cursos / treinamento', 'Coworking', 'Outra']
          }),
          f('edificio', '15. Nome do edifício / centro comercial', 'texto', { span: 3, ph: 'Ex.: Edifício Empresarial Atlântico' }),
          f('transacao', '16. Tipo de transação', 'chips', { span: 3, opcoes: ['Venda', 'Locação', 'Venda e locação'] }),
          op('faixa_venda', '17. Valor de venda (faixa)', 'select', { opcoes: FAIXAS.venda, se: temVenda }),
          op('faixa_iptu', '18. Valor do IPTU mensal (faixa)', 'select', { opcoes: MENSAL }),
          op('faixa_condominio', '19. Valor do condomínio mensal (faixa)', 'select', { opcoes: MENSAL }),
          op('faixa_aluguel', '20. Valor do aluguel mensal (faixa)', 'select', { opcoes: FAIXAS.aluguel, se: temLocacao })
        ]),
        sec('PARTE 2 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
          ...K.camposEndereco({ cep: 21, numero: 22, rua: 23, bairro: 24, cidade: 25 }),
          f('complemento', '26. Nº da sala / conjunto / bloco', 'texto', { ph: 'Ex.: sala 1204 · bloco A' }),
          f('andar', '27. Andar', 'texto', { ph: 'Ex.: 12º andar' }),
          op('obs', '28. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações da sala comercial', sub: 'Tamanho, estrutura e estado da sala', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · ÁREA E DIVISÃO', '', [
          f('area_util', '29. Área útil interna (m²)', 'texto', { ph: 'Ex.: 45,00', un: 'm²', valida: K.medida }),
          op('area_total', '30. Área total (m²)', 'texto', { ph: 'Ex.: 70,00', un: 'm²', valida: K.medida }),
          op('pe_direito', '31. Pé-direito (m)', 'texto', { ph: 'Ex.: 2,80', un: 'metros', valida: K.medida }),
          f('ambientes', '32. Ambientes internos', 'chips', { span: 3, opcoes: OPCOES.quantidade }),
          op('divisao', '33. A sala tem', 'multi', { span: 3, opcoes: ['Vão livre', 'Divisórias', 'Recepção', 'Sala de reunião', 'Copa / cozinha',
            'Depósito / arquivo', 'Varanda / sacada'] }),
          f('banheiros', '34. Banheiros privativos', 'chips', { span: 3, opcoes: ['Nenhum (usa os do andar)', '1', '2', '3 ou mais'] })
        ]),
        sec('PARTE 2 · GARAGEM', '', [
          f('vagas', '35. Vagas de garagem', 'chips', { span: 3, opcoes: ['0', '1', '2', '3 ou mais'] }),
          op('tipo_vaga', '36. Tipo de vaga', 'multi', { span: 3, opcoes: ['Coberta', 'Descoberta', 'Demarcada', 'Livre / rotativa'], se: comVaga }),
          op('vaga_escriturada', '37. Vaga da garagem escriturada (com matrícula própria)?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: comVaga
          })
        ]),
        sec('PARTE 3 · ESTRUTURA DA SALA', '', [
          op('piso', '38. Piso', 'chips', { span: 3, opcoes: ['Cerâmica / porcelanato', 'Vinílico / laminado', 'Carpete', 'Piso elevado', 'Sem piso'] }),
          op('forro', '39. Forro', 'chips', { span: 3, opcoes: ['Gesso', 'Forro modular', 'Laje aparente', NAO_TEM] }),
          f('ar', '40. Ar-condicionado', 'chips', {
            span: 3, opcoes: [NAO_TEM, 'Só infraestrutura', 'Aparelho instalado', 'Central do prédio', NAO_SEI]
          }),
          op('energia', '41. Energia', 'chips', { span: 3, opcoes: ['Monofásica', 'Bifásica', 'Trifásica', NAO_SEI] }),
          op('rede', '42. Internet e rede', 'multi', {
            span: 3, exclusivo: NAO_SEI, opcoes: ['Fibra óptica no prédio', 'Cabeamento de rede na sala', 'Telefonia', NAO_SEI]
          }),
          op('hidraulica', '43. Tem ponto de água dentro da sala (pia, cadeira de dentista)?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei })
        ]),
        sec('PARTE 4 · POSIÇÃO E ESTADO', '', [
          op('frente_fundos', '44. Frente ou fundos do prédio', 'chips', { span: 3, opcoes: ['Frente', 'Fundos', 'Lateral'] }),
          f('conservacao', '45. Estado de conservação', 'chips', { span: 3, opcoes: ['Nova', 'Reformada', 'Bom estado', 'Precisa de reforma'] }),
          f('mobiliado', '46. Mobiliada?', 'chips', { span: 3, opcoes: ['Não', 'Semimobiliada', 'Mobiliada completa'] }),
          op('ano', '47. Ano de construção', 'cp-ns', { ph: 'Ex.: 2012', valida: K.inteiro }),
          op('andares', '48. Andares do prédio', 'cp-ns', { ph: 'Ex.: 15', valida: K.inteiro }),
          op('por_andar', '49. Salas por andar', 'cp-ns', { ph: 'Ex.: 8', valida: K.inteiro }),
          op('elevadores', '50. Elevadores (qtd.)', 'texto', { ph: 'Ex.: 3', valida: K.inteiro }),
          f('situacao', '51. Situação atual', 'chips', { span: 3, opcoes: ['Vaga', 'Alugada', 'Uso do proprietário'] }),
          op('aluguel_atual', '52. Se alugada: aluguel atual e fim do contrato', 'cp-ns', {
            span: 3, ph: 'Ex.: R$ 2.500,00 · até 12/2027', se: K.alugado
          }),
          op('obs', '53. Observações gerais', 'area', { span: 3, linhas: 5 })
        ]),
        K.secaoDeclaracoes(5, MOD.codigo)
      ]
    },
    K.etapaChaves(54),
    {
      slug: 'facilidades', nome: 'Facilidades', titulo: 'Facilidades do edifício', sub: 'O que o prédio oferece · marque tudo o que existe',
      secoes: [
        sec('PARTE 1 · ESPAÇOS COMUNS', '', [op('espacos', '57. Espaços comuns do edifício', 'multi', {
          span: 3, opcoes: ['Recepção', 'Sala de reunião', 'Auditório', 'Coworking', 'Lanchonete / café', 'Restaurante', 'Banheiros no andar',
            'Vestiário', 'Terraço / área externa', 'Lojas no térreo']
        })]),
        sec('PARTE 2 · SEGURANÇA', '', [
          op('seguranca', '58. Segurança do edifício', 'multi', {
            span: 3, exclusivo: NAO_SEI, opcoes: ['Portaria 24 horas', 'Portaria em horário comercial', 'Portaria remota', 'Catraca / controle de acesso',
              'Câmeras (CFTV)', 'Vigilância / rondas', 'Acesso por biometria / TAG', 'Brigada de incêndio', NAO_SEI]
          }),
          op('avcb', '59. AVCB do prédio (Bombeiros)', 'chips', { span: 3, opcoes: ['Válido', 'Vencido', NAO_TEM, NAO_SEI] })
        ]),
        sec('PARTE 3 · SERVIÇOS E CONVENIÊNCIA', '', [op('servicos', '60. Serviços do edifício', 'multi', {
          span: 3, exclusivo: NAO_SEI, opcoes: ['Elevador social', 'Elevador de serviço', 'Gerador', 'Estacionamento rotativo', 'Vagas para visitantes',
            'Manobrista', 'Bicicletário', 'Carregador de carro elétrico', 'Limpeza das áreas comuns', 'Zelador', 'Energia solar',
            'Acessibilidade (rampas)', NAO_SEI]
        })]),
        sec('PARTE 4 · REGRAS DO EDIFÍCIO', '', [
          f('horario', '61. Horário de acesso', 'chips', { span: 3, opcoes: ['24 horas, todos os dias', 'Só horário comercial', 'Com restrições', NAO_SEI] }),
          op('saude', '62. Aceita consultório ou clínica?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('proibidas', '63. Existe atividade proibida pela convenção? Qual?', 'area', { span: 3, linhas: 2 }),
          op('obs', '64. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro da sala comercial', sub: 'Valores e condições de pagamento aceitas pelo proprietário',
      secoes: K.secoesFinanceiro({ n: 65, imovel: 'Sala comercial', exemploPermuta: 'Ex.: apartamento, casa, loja comercial' })
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal da sala comercial',
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no cadastro 10.', [
        f('tipo', '88. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        op('laudemio', '89. Possui laudêmio no imóvel?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
        op('habitese', '90. O prédio tem Habite-se?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
        op('detalhes', '91. Detalhes', 'area', { span: 3, linhas: 2 }),
        f('matricula', '92. Nº da matrícula', 'cp-ns', { ph: 'Ex.: 6.959' }),
        f('cartorio', '93. Cartório de Registro (CRI)', 'cp-ns', { ph: 'Ex.: 2º CRI de Santos' }),
        f('iptu', '94. Inscrição do IPTU', 'cp-ns', { ph: 'Nº do carnê' }),
        op('clausula', '95. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs', '96. Observações da documentação', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'fotos', nome: 'Foto & Vídeo', titulo: 'Fotos e vídeos da sala comercial',
      sub: 'Mínimo de 4 fotos ou 1 vídeo · máximo de 25 fotos',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Link do anúncio externo', 'cp-link')])]
    },
    { slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre a sala comercial', secoes: dividas.secoes },
    {
      slug: 'anexos', nome: 'Anexos', titulo: 'Anexar documentos da sala comercial',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '109. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '110. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    K.ETAPA_ANUNCIOS
  ];

  const base = K.configNova({ MOD, etapas, dividas });
  const { valor } = base;
  const area = r => K.m2(K.numero(r.dados.especificacoes.area_util));
  const vagas = ({ vagas: v }) => (v ? v + (v === '1' ? ' vaga' : ' vagas') : '');
  const ambientes = ({ ambientes: v }) => (v ? v + (v === '1' ? ' ambiente' : ' ambientes') : '');
  const resumo = r => [r.dados.inicial.tipo, area(r)].filter(Boolean).join(' · ') || '—';
  const sabidos = lista => (lista || []).filter(x => x !== NAO_SEI).join(', ');

  window.CaptacaoDados = Object.freeze({
    ...base,
    MENSAGENS: window.LS.mensagensPadrao.catalogar('salas', base.MENSAGENS),
    REAPROVEITA: { slug: 'facilidades', campos: ['espacos', 'seguranca', 'avcb', 'servicos', 'horario', 'saude', 'proibidas'] },
    FOTOS: {
      ...K.MIDIA, max: 25,
      categorias: [
        { v: 'FACHADA', txt: 'Fachada do prédio', ico: '🏢' }, { v: 'IMOVEL', txt: 'Fotos da sala', ico: '📷' },
        { v: 'COMUNS', txt: 'Fotos das áreas comuns', ico: '🛎️' }, { v: 'PLANILHA', txt: 'Anexar fotos em planilha', ico: '📊', planilha: true }
      ]
    },
    DOCS: {
      donos: [],
      pessoais: [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍']],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['BOLETO', 'Boleto do condomínio', '🏢'], ['CONVENCAO', 'Convenção e regimento do condomínio', '📑'], ['ONUS', 'Certidão de ônus', '⚖️'],
        ['DIVIDAS', 'Comprovantes das dívidas', '💳'], ['AVCB', 'AVCB (Bombeiros)', '🔥'], ['HABITESE', 'Habite-se', '🏠'],
        ['PLANTA', 'Planta da sala', '📐']]
    },
    CERTIDOES: [['CERTIDOES', 'Certidões do imóvel', '📎'], ['QUITACAO', 'Declaração de quitação do condomínio', '📎']],
    GRADE_REDE: {
      detalhe: r => [area(r), ambientes(r.dados.especificacoes), vagas(r.dados.especificacoes)].filter(Boolean).join(' · '),
      acao: { v: 'cliente', ico: '📤', txt: 'Enviar ao cliente' }
    },
    resumo, area,
    ficha(r) {
      const { inicial: i, especificacoes: e, facilidades: x, financeiro: v } = r.dados;
      return [['Tipo', i.tipo], ['Edifício', i.edificio], ['Bairro / cidade', [i.bairro, i.cidade_uf].filter(Boolean).join(' · ')],
        ['Finalidade', (i.finalidade_uso || []).join(', ')], ['Área útil', area(r)], ['Ambientes', e.ambientes], ['Banheiros', e.banheiros],
        ['Vagas', e.vagas], ['Ar-condicionado', e.ar === NAO_SEI ? '' : e.ar], ['Espaços comuns', sabidos(x.espacos)], ['Segurança', sabidos(x.seguranca)],
        ['Horário de acesso', x.horario === NAO_SEI ? '' : x.horario], ['Condomínio', v.condominio], ['IPTU mensal', v.iptu_mes], ['Valor', valor(r)]];
    },
    TUTORIAL: [
      { titulo: 'Para que serve', itens: [
        'Cadastrar salas comerciais, conjuntos e andares inteiros na Rede Love Sale.',
        'Garantir 12 meses de exclusividade para o captador.', 'Deixar a sala comercial pronta para anúncio, venda e locação.'
      ] },
      { titulo: 'Como usar', itens: [
        'Faça os cadastros 1, 2 e 3, que são obrigatórios.', 'Em até 72 horas, anexe 4 fotos ou 1 vídeo no cadastro 8.',
        'Preencha o que souber nos outros cadastros e envie no cadastro 12.'
      ] },
      { titulo: 'Depois do envio', itens: [
        'A ADM aprova ou recusa. Se aprovar, o imóvel entra na rede.', 'Com o imóvel na rede, os botões de anúncio são liberados.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Sala', finalidade_uso: ['Escritório', 'Consultório / clínica'], edificio: 'Edifício Empresarial Atlântico', transacao: 'Venda',
        faixa_venda: FAIXAS.venda[6], cep: '11060-001', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP',
        complemento: 'sala 1204', andar: '12º andar' },
      especificacoes: { area_util: '45 m²', ambientes: '2', divisao: ['Recepção', 'Copa / cozinha'], banheiros: '1', vagas: '1', ar: 'Aparelho instalado',
        conservacao: 'Bom estado', mobiliado: 'Não', situacao: 'Vaga' },
      facilidades: { espacos: ['Recepção', 'Auditório'], seguranca: ['Portaria 24 horas', 'Catraca / controle de acesso'], avcb: 'Válido',
        servicos: ['Elevador social'], horario: '24 horas, todos os dias' },
      financeiro: { finalidade: 'Venda', valor_venda: 'R$ 380.000,00', condominio: 'R$ 750,00', iptu_mes: 'R$ 180,00', aceita_veiculo: 'Não',
        aceita_imovel: 'Não' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' },
      dividas: { existe: 'Não' }
    }
  });
})();
