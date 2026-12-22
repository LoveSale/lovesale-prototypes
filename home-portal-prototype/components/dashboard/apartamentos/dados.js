/* Apartamentos · especificação do módulo (documento "Cadastro de Apartamentos"): 10 cadastros, opções, mensagens COD 1 a 8, termos e grades.
   Os números dos campos, os textos e a ordem seguem o documento. Peças comuns: components/dashboard/captacao/comum.js. */
(() => {
  'use strict';

  const K = window.CaptacaoComum;
  const { f, op, sec, m, OPCOES, NAO_SEI } = K;
  const VENDA = 'Venda';
  const TEMPORADA = 'Locação temporada';
  const PERMANENTE = 'Locação permanente';
  const eh = (id, v) => d => d[id] === v;
  const sim = id => eh(id, 'Sim');
  const temVenda = d => !!d.finalidade && d.finalidade !== 'Locação';
  const temLocacao = d => ['Locação', 'Venda e locação'].includes(d.finalidade);
  const alugado = d => /^Alugado/.test(d.situacao || '');
  const parte = (v, pct) => K.moeda((K.centavos(v) * pct) / 100);
  const custoLocacao = d => (K.centavos(d.aluguel) ? K.moeda(K.centavos(d.aluguel) + K.centavos(d.iptu_mes) + K.centavos(d.condominio)) + ' por mês'
    : 'Depende do aluguel pedido');
  const MIL = 1000;
  const MENSAL = K.faixas([40, 100, 200, 300, 400, 500, 750, MIL, 1500, 2 * MIL, 3 * MIL]);
  const FAIXAS = {
    venda: K.faixas([50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1250, 1500, 1750, 2000].map(n => n * MIL)),
    aluguel: K.faixas([500, MIL, 1500, 2 * MIL, 3 * MIL, 4 * MIL, 5 * MIL, 7500, 10 * MIL, 15 * MIL, 20 * MIL, 30 * MIL, 50 * MIL, 100 * MIL], false),
    diaria: K.faixas([50, 100, 200, 300, 400, 500, 750, MIL, 1500, 2 * MIL], false)
  };
  const nsArea = (id, l, ph, extra = {}) => op(id, l, 'cp-ns', { ph, ...extra });

  const etapas = [
    {
      slug: 'inicial', nome: 'Inicial', titulo: 'Cadastro inicial do apartamento', sub: 'Onde fica o apartamento', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · TIPO E TRANSAÇÃO', '', [
          f('tipo', '1. Tipo de apartamento', 'chips', { span: 3, opcoes: ['Padrão', 'Cobertura', 'Duplex', 'Garden', 'Studio / kitnet', 'Flat'] }),
          f('edificio', '2. Nome do edifício / condomínio', 'texto', { span: 3, ph: 'Ex.: Edifício Jardim das Palmeiras' }),
          f('transacao', '3. Tipo de transação', 'chips', { span: 3, opcoes: [VENDA, TEMPORADA, PERMANENTE] }),
          op('faixa_venda', '4. Valor de venda (faixa)', 'select', { opcoes: FAIXAS.venda, se: eh('transacao', VENDA) }),
          op('faixa_iptu', '5. Valor do IPTU mensal (faixa)', 'select', { opcoes: MENSAL }),
          op('faixa_condominio', '6. Valor do condomínio mensal (faixa)', 'select', { opcoes: MENSAL }),
          op('faixa_aluguel', '7. Valor do aluguel mensal (faixa)', 'select', { opcoes: FAIXAS.aluguel, se: eh('transacao', PERMANENTE) }),
          op('faixa_diaria', '8. Valor do aluguel temporada · diária (faixa)', 'select', { opcoes: FAIXAS.diaria, se: eh('transacao', TEMPORADA) })
        ]),
        sec('PARTE 2 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
          ...K.camposEndereco({ cep: 9, numero: 10, rua: 11, bairro: 12, cidade: 13 }),
          f('complemento', '14. Nº do apartamento / bloco', 'texto', { ph: 'Ex.: apto 52 · bloco B' }),
          f('andar', '15. Andar', 'texto', { ph: 'Ex.: 5º andar' }),
          op('obs', '16. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do apartamento', obrigatoria: true,
      secoes: K.secoesProprietarios({ qtd: 17, contato: 25, destino: 26, outros: 27, obs: 28 }, K.blocoProprietario({
        nome: 18, doc: 19, cel: 20, email: 21, civil: 22, conj_nome: 23, conj_cpf: 24
      }))
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações do apartamento', sub: 'Tamanho, cômodos e estado do apartamento',
      secoes: [
        sec('PARTE 1 · ÁREAS E CÔMODOS', '', [
          f('area_util', '29. Área útil interna (m²)', 'texto', { ph: 'Ex.: 85,00', un: 'm²', valida: K.medida }),
          f('dormitorios', '30. Dormitórios', 'chips', { span: 2, opcoes: OPCOES.quantidade }),
          f('suites', '31. Suítes', 'chips', { span: 3, opcoes: ['0', '1', '2', '3 ou mais'] }),
          f('banheiros', '32. Banheiros (total)', 'chips', { span: 3, opcoes: OPCOES.quantidade }),
          op('lavabo', '33. Lavabo', 'chips', { opcoes: OPCOES.simNao }),
          f('varanda', '34. Varanda', 'chips', { span: 2, opcoes: ['Não tem', 'Simples', 'Gourmet com churrasqueira'] }),
          op('dependencia', '35. Dependência de empregada', 'chips', { span: 3, opcoes: OPCOES.simNao })
        ]),
        sec('PARTE 2 · GARAGEM', '', [
          f('vagas', '36. Vagas de garagem', 'chips', { span: 3, opcoes: ['0', '1', '2', '3 ou mais'] }),
          op('tipo_vaga', '37. Tipo de vaga', 'multi', { span: 3, opcoes: ['Coberta', 'Descoberta', 'Demarcada', 'Livre / rotativa'], se: d => d.vagas !== '0' }),
          op('vaga_escriturada', '38. Vaga da garagem escriturada (com matrícula própria)?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: d => d.vagas !== '0'
          }),
          op('deposito', '39. Depósito / hobby box privativo', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei })
        ]),
        sec('PARTE 3 · POSIÇÃO E ESTADO', '', [
          op('sol', '40. Posição do sol', 'chips', { span: 3, opcoes: ['Sol da manhã', 'Sol da tarde', NAO_SEI] }),
          op('vista', '41. Vista', 'multi', {
            span: 3, opcoes: ['Mar', 'Parcial lateral mar', 'Cidade', 'Montanha / verde', 'Interna sem vista aberta', NAO_SEI], exclusivo: NAO_SEI
          }),
          op('frente_fundos', '42. Frente ou fundos do prédio', 'chips', { span: 3, opcoes: ['Frente', 'Fundos', 'Lateral'] }),
          f('conservacao', '43. Estado de conservação', 'chips', { span: 3, opcoes: ['Novo', 'Reformado', 'Bom estado', 'Precisa de reforma'] }),
          f('mobiliado', '44. Mobiliado?', 'chips', { span: 3, opcoes: ['Não', 'Semimobiliado', 'Mobiliado completo'] }),
          op('armarios', '45. Armários planejados', 'multi', { span: 3, opcoes: ['Cozinha', 'Dormitórios', 'Banheiros', 'Área de serviço'] }),
          op('ar', '46. Ar-condicionado', 'chips', {
            span: 3, opcoes: ['Não tem', 'Só infraestrutura', 'Nos dormitórios', 'Em todo o apartamento', NAO_SEI]
          })
        ]),
        sec('PARTE 4 · PRÉDIO', '', [
          nsArea('ano', '47. Ano de construção', 'Ex.: 2012', { valida: K.inteiro }),
          nsArea('andares', '48. Andares do prédio', 'Ex.: 15', { valida: K.inteiro }),
          nsArea('por_andar', '49. Apartamentos por andar', 'Ex.: 4', { valida: K.inteiro }),
          op('elevadores', '50. Elevadores (qtd.)', 'texto', { ph: 'Ex.: 2', valida: K.inteiro }),
          f('situacao', '51. Situação atual', 'chips', {
            span: 3, opcoes: ['Vago', 'Alugado permanente', 'Alugado temporada', 'Moradia do proprietário']
          }),
          nsArea('aluguel_atual', '52. Se alugado: aluguel atual e fim do contrato', 'Ex.: R$ 3.500,00 · até 12/2027', { span: 3, se: alugado }),
          op('obs', '53. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'facilidades', nome: 'Facilidades', titulo: 'Facilidades do condomínio', sub: 'O que o prédio oferece · marque tudo o que existe',
      secoes: [
        sec('PARTE 1 · LAZER', '', [op('lazer', '54. Lazer do condomínio', 'multi', {
          span: 3, opcoes: ['Piscina adulto', 'Piscina infantil', 'Piscina aquecida', 'Sauna', 'Salão de festas', 'Espaço gourmet', 'Churrasqueira', 'Academia',
            'Brinquedoteca', 'Playground', 'Salão de jogos', 'Quadra poliesportiva', 'Quadra de tênis / beach tennis', 'Cinema', 'Espaço pet',
            'Pista de caminhada', 'Jardim / área verde', 'Spa / sala de massagem', 'Coworking']
        })]),
        sec('PARTE 2 · SEGURANÇA', '', [op('seguranca', '55. Segurança do condomínio', 'multi', {
          span: 3, exclusivo: NAO_SEI, opcoes: ['Portaria 24 horas', 'Portaria remota', 'Vigilância / rondas', 'Câmeras (CFTV)', 'Cerca elétrica',
            'Clausura na entrada', 'Acesso por biometria / TAG', NAO_SEI]
        })]),
        sec('PARTE 3 · SERVIÇOS E CONVENIÊNCIA', '', [op('servicos', '56. Serviços do condomínio', 'multi', {
          span: 3, exclusivo: NAO_SEI, opcoes: ['Elevador social', 'Elevador de serviço', 'Gerador', 'Gás encanado', 'Lavanderia coletiva', 'Bicicletário',
            'Carregador de carro elétrico', 'Vagas para visitantes', 'Mini mercado autônomo', 'Armário para entregas', 'Zelador', 'Energia solar',
            'Reúso de água', 'Acessibilidade (rampas)', NAO_SEI]
        })]),
        sec('PARTE 4 · REGRAS DO CONDOMÍNIO', '', [
          f('animais', '57. Aceita animais?', 'chips', { span: 3, opcoes: ['Sim', 'Não', 'Com restrições', NAO_SEI] }),
          op('temporada', '58. Aceita locação por temporada (Airbnb)?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
          op('obs', '59. Observações gerais', 'area', { span: 3, linhas: 5 })
        ])
      ]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do apartamento', sub: 'Valores e condições de pagamento aceitas pelo proprietário',
      secoes: [
        sec('PARTE 1 · PERMUTA', '', [
          op('permuta', '', 'cp-botao', { act: 'cp-permuta', txt: '🔁 ACEITA PERMUTA?', liga: true }),
          op('permuta_cidade', '60. Permuta · qual cidade?', 'texto', { ph: 'Ex.: Santos / SP', se: sim('permuta') }),
          op('permuta_tipo', '61. Permuta · qual tipo de imóvel?', 'texto', { ph: 'Ex.: casa, terreno, sala comercial', se: sim('permuta') }),
          op('permuta_valor', '62. Permuta · até quanto?', 'texto', { mask: 'moeda', se: sim('permuta') }),
          op('permuta_obs', '63. Observações da permuta', 'area', { span: 3, linhas: 2, se: sim('permuta') })
        ]),
        sec('PARTE 2 · VALORES', '', [
          f('finalidade', '64. Apartamento para', 'chips', { span: 3, opcoes: ['Venda', 'Locação', 'Venda e locação'] }),
          f('valor_venda', '65. Valor de venda', 'texto', { mask: 'moeda', se: temVenda }),
          f('valor_entrada', '66. Valor de entrada (20%)', 'cp-calc', { calc: d => parte(d.valor_venda, 20) || 'Depende do valor de venda', se: temVenda }),
          f('condominio', '67. Valor do condomínio (mês)', 'texto', { mask: 'moeda' }),
          op('iptu_mes', '68. Valor do IPTU mensal', 'texto', { mask: 'moeda' }),
          op('financiamento', '69. Aceita financiamento bancário?', 'chips', { span: 2, opcoes: OPCOES.simNao, se: temVenda }),
          f('aceita_veiculo', '70. Estuda carro ou moto como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei, se: temVenda }),
          op('valor_veiculo', '71. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_veiculo === 'Sim' }),
          f('aceita_imovel', '72. Estuda imóvel como parte do pagamento?', 'chips', { span: 3, opcoes: OPCOES.naoSim, se: temVenda }),
          op('valor_imovel', '73. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_imovel === 'Sim' })
        ]),
        { ...sec('PARTE 3 · COMISSÃO', '', [
          f('comissao', '74. Comissão fechada com os proprietários', 'cp-calc', {
            span: 2, ver: true, base: K.COMISSAO + '% (fixo)', calc: d => parte(d.valor_venda, K.COMISSAO) || 'informe o valor de venda'
          }),
          op('acima', '75. Proprietário permite ganhos acima de 6%?', 'chips', { span: 3, opcoes: OPCOES.simNao }),
          op('comissao_max', '76. Valor da comissão máxima', 'select', { opcoes: ['7%', '8%', '9%', '10%'], se: sim('acima') }),
          op('bonus', '77. Existe bônus de comissão?', 'area', { span: 3, linhas: 2 })
        ]), se: temVenda },
        { ...sec('PARTE 4 · LOCAÇÃO', '', [
          op('aluguel', '78. Aluguel pedido / mês', 'texto', { mask: 'moeda' }),
          op('custo', 'Custo na locação (aluguel + IPTU + condomínio)', 'cp-calc', { span: 2, calc: custoLocacao }),
          op('garantias', '79. Garantia aceita', 'multi', { span: 3, opcoes: [...OPCOES.garantias, 'Somente locatário sem garantia'] })
        ]), se: temLocacao },
        sec('OBSERVAÇÕES', '', [op('obs', '80. Observações gerais', 'area', { span: 3, linhas: 5 })])
      ]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do apartamento',
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Os documentos são anexados no cadastro 9.', [
        f('tipo', '81. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        op('laudemio', '82. Possui laudêmio no imóvel?', 'chips', { span: 3, opcoes: OPCOES.simNaoNaoSei }),
        op('detalhes', '83. Detalhes', 'area', { span: 3, linhas: 2 }),
        f('matricula', '84. Nº da matrícula', 'cp-ns', { ph: 'Ex.: 6.959' }),
        f('cartorio', '85. Cartório de Registro (CRI)', 'cp-ns', { ph: 'Ex.: 2º CRI de Santos' }),
        f('iptu', '86. Inscrição do IPTU', 'cp-ns', { ph: 'Nº do carnê' }),
        op('clausula', '87. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs', '88. Observações da documentação', 'area', { span: 3, linhas: 5 })
      ])]
    },
    {
      slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o apartamento',
      secoes: K.secoesDividas({
        imovel: 'apartamento', n: { existe: 89, tipos: 90, credor: 98, valor: 99, situacao: 100, processo: 101, obs: 103 },
        aprox: op('aprox', '91. Valor aproximado das dívidas?', 'texto', { mask: 'moeda' }),
        fixas: [
          { tipo: 'Condomínio atrasado', p: 'cond_', titulo: 'PRIMEIRO · CONDOMÍNIO EM ATRASO', l: 'Valor do condomínio em atraso', valor: 92, situacao: 93,
            processo: 94 },
          { tipo: 'IPTU atrasado', p: 'iptu_', titulo: 'DEPOIS · IPTU EM ATRASO', l: 'Valor do IPTU em atraso', valor: 95, situacao: 96, processo: 97 }
        ]
      })
    },
    {
      slug: 'fotos', nome: 'Fotos', titulo: 'Fotos e vídeos do apartamento', sub: 'Mínimo de 10 e máximo de 30 fotos · foto da fachada do prédio obrigatória',
      secoes: [sec('ANÚNCIO EXTERNO', '', [op('link_anuncio', '🌐 Link do anúncio externo', 'cp-link')])]
    },
    {
      slug: 'anexos', nome: 'Documentos', titulo: 'Anexar documentos do apartamento', sub: 'Documentos e observações gerais',
      secoes: [sec('OBSERVAÇÕES', '', [op('obs', '104. Observações gerais', 'area', { span: 3, linhas: 5 })])]
    },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda', sub: 'Certidões pessoais dos proprietários e certidões do imóvel', secoes: []
    }
  ];

  const MENSAGENS = {
    ...K.mensagens72h({ um: 'apartamento', cadFotos: 8, maisPrazo: '72 horas' }),
    8: m('Atenção! CPF/CNPJ não confere', K.EQUIPE, K.AO_CORRETOR, ['Atenção! CPF/CNPJ não confere em nosso cadastro.'], ['CORRIGIR CPF/CNPJ'],
      { quando: 'No cadastro 2, quando o CPF/CNPJ digitado não passa na conferência (dígito verificador)' })
  };

  const cidade = r => r.dados.inicial.cidade_uf || '—';
  const area = r => K.m2(K.numero(r.dados.especificacoes.area_util));
  const dorm = r => (r.dados.especificacoes.dormitorios ? r.dados.especificacoes.dormitorios + ' dorm.' : '');
  const plural = (v, um, varios) => (v ? v + ' ' + (v === '1' ? um : varios) : '');
  const comodos = ({ suites, vagas }) => [plural(suites, 'suíte', 'suítes'), plural(vagas, 'vaga', 'vagas')];
  const resumo = r => [r.dados.inicial.tipo, dorm(r), area(r)].filter(Boolean).join(' · ') || '—';
  function valor(r) {
    const v = r.dados.financeiro;
    if (temVenda(v) && K.centavos(v.valor_venda)) return K.moeda(K.centavos(v.valor_venda));
    return temLocacao(v) && K.centavos(v.aluguel) ? K.moeda(K.centavos(v.aluguel)) + ' / mês' : '—';
  }

  window.CaptacaoDados = Object.freeze({
    MOD: { codigo: 'apartamentos', nome: 'Apartamentos', um: 'apartamento', plural: 'apartamentos', sigla: 'APT', ns: 'ls-apartamentos-v1' },
    etapas, MENSAGENS,
    TERMOS: K.termos72h('apartamento'),
    ORDEM_MENSAGENS: [1, 6, 8, 2, 7, 3, 4, 5],
    CODS: { inicio: 1, duplicado: 6, pendencias: 0, enviado: 5, exclusividade: 2, prazo: 3, vencido: 4, documento: 8, autorizacao: 0, spc: 0, atualizar: 0,
      encerrada: 0, vendido: 0, construtor: 0 },
    ANTES: { fotos: 7 },
    AO_SALVAR: {},
    ALERTA: { documentacao: K.alertaDocumentacao },
    PRAZO_HORAS: 72, HORAS_AVISO: [24, 6],
    EXCLUSIVO_COM: ['inicial', 'proprietarios'],
    PRECISA_AUTORIZACAO: false,
    LINK_PROPRIETARIO: false, // sugestão ainda sem resposta do gestor no documento
    TERMO_INICIO: 2,
    COMPARA_DOCUMENTO: false,
    REAPROVEITA: { slug: 'facilidades', campos: ['lazer', 'seguranca', 'servicos', 'animais', 'temporada'] },
    QUERO_ISSO: true, // o botão QUERO ISSO! abre os botões de acesso na tela final
    DIVIDAS_FIXAS: { 'Condomínio atrasado': 'cond_', 'IPTU atrasado': 'iptu_' },
    NUMERO_TOTAL: 102, OUTRAS_DIVIDAS: 'OUTRAS DÍVIDAS',
    FOTOS: {
      min: 10, max: 30,
      categorias: [
        { v: 'FACHADA', txt: 'Fachada do prédio', ico: '🏢', obrig: true }, { v: 'IMOVEL', txt: 'Fotos do apartamento', ico: '📷' },
        { v: 'COMUNS', txt: 'Fotos das áreas comuns', ico: '🏊' }, { v: 'PLANILHA', txt: 'Anexar fotos em planilha', ico: '📊', planilha: true }
      ]
    },
    DOCS: {
      donos: [],
      pessoais: [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪'], ['CASAMENTO', 'Certidão de casamento', '💍']],
      imovel: [['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'], ['IPTU', 'IPTU', '🏛️'],
        ['BOLETO', 'Boleto do condomínio', '🏢'], ['CONVENCAO', 'Convenção e regimento do condomínio', '📑'], ['ONUS', 'Certidão de ônus', '⚖️'],
        ['DIVIDAS', 'Comprovantes das dívidas', '💳'], ['HABITESE', 'Habite-se', '🏠'], ['PLANTA', 'Planta do apartamento', '📐']]
    },
    CERTIDOES: [['CERTIDOES', 'Certidões do imóvel', '📎'], ['QUITACAO', 'Declaração de quitação do condomínio', '📎']],
    ACOES: K.acoes72h,
    GRADES: K.grades72h({ plural: 'apartamentos', etapas: etapas.length }),
    GRADE_CAPTADOS: { colunas: ['Código', 'Apartamento', 'Cidade', 'Cadastro', 'Prazo 72 h'], linha: r => [resumo(r), cidade(r), { pct: true }, { prazo: true }] },
    GRADE_REDE: {
      colunas: ['Código', 'Apartamento', 'Dorm. · suítes · vagas · área', 'Valor'],
      linha: r => [[r.dados.inicial.tipo, cidade(r)].filter(Boolean).join(' · '),
        [dorm(r), ...comodos(r.dados.especificacoes), area(r)].filter(Boolean).join(' · ') || '—', valor(r)],
      acao: { v: 'cliente', ico: '📤', txt: 'Enviar ao cliente' }
    },
    contexto: () => ({}),
    aoAbrir: {
      financeiro(d, dados) {
        const t = dados.inicial.transacao;
        if (!d.finalidade && t) d.finalidade = t === VENDA ? 'Venda' : 'Locação';
      }
    },
    pendencias: () => [],
    resumo, valor,
    comissao: () => K.COMISSAO,
    ficha(r) {
      const { inicial: i, especificacoes: e, facilidades: x, financeiro: v } = r.dados;
      return [['Tipo', i.tipo], ['Edifício', i.edificio], ['Bairro / cidade', [i.bairro, i.cidade_uf].filter(Boolean).join(' · ')], ['Área útil', area(r)],
        ['Dormitórios', e.dormitorios], ['Suítes', e.suites], ['Vagas', e.vagas], ['Varanda', e.varanda], ['Lazer', (x.lazer || []).join(', ')],
        ['Segurança', (x.seguranca || []).filter(y => y !== NAO_SEI).join(', ')], ['Aceita animais', x.animais], ['Condomínio', v.condominio],
        ['IPTU mensal', v.iptu_mes], ['Valor', valor(r)]];
    },
    valores: r => ({ codigo_imovel: r.id }),
    TUTORIAL: [
      { titulo: 'Para que serve', itens: [
        'Cadastrar apartamentos (padrão, cobertura, duplex, garden, studio e flat) na Rede Love Sale.',
        'Garantir a exclusividade do captador com os cadastros 1 e 2.', 'Deixar o apartamento pronto para anúncio, venda e locação.'
      ] },
      { titulo: 'Como usar', itens: [
        'Leia a mensagem de atenção e faça os cadastros 1 e 2 (exclusividade).',
        'Complete os cadastros 3 a 10 em até 72 horas, incluindo as facilidades do condomínio.',
        'Envie o cadastro e use os botões de acesso: SPC/Serasa, contrato de exclusividade e anúncios.'
      ] },
      { titulo: 'Regras em resumo', itens: [
        'Cadastros 1 e 2 = exclusividade na rede.', 'Após 72 horas sem 100%, outro corretor pode cadastrar o apartamento com exclusividade.',
        'Comissão fixa de 6%.', 'Os botões de anúncio aparecem só ao final dos cadastros.'
      ] },
      { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
    ],
    exemplo: {
      inicial: { tipo: 'Padrão', edificio: 'Edifício Jardim das Palmeiras', transacao: VENDA, faixa_venda: FAIXAS.venda[12], cep: '11060-001',
        rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP', complemento: 'apto 52 · bloco B', andar: '5º andar' },
      especificacoes: { area_util: '85 m²', dormitorios: '3', suites: '1', banheiros: '2', varanda: 'Simples', vagas: '1', conservacao: 'Bom estado',
        mobiliado: 'Não', situacao: 'Vago' },
      facilidades: { lazer: ['Piscina adulto', 'Academia', 'Salão de festas'], seguranca: ['Portaria 24 horas'], servicos: ['Elevador social'], animais: 'Sim' },
      financeiro: { finalidade: 'Venda', valor_venda: 'R$ 850.000,00', condominio: 'R$ 900,00', iptu_mes: 'R$ 250,00', aceita_veiculo: 'Não', aceita_imovel: 'Não' },
      documentacao: { tipo: 'Escritura registrada', cartorio: '2º CRI de Santos' },
      dividas: { existe: 'Não' }
    }
  });
})();
