/* Love Sale · Módulo Proposta Rápida · regras de negócio, cálculos, validações e dados fictícios.
   Separado das telas para servir de referência ao projeto final.
   Todos os dados são fictícios (@example.invalid) e ficam apenas no localStorage. */
(() => {
  'use strict';

  const CHAVE_DB = 'lovesale_previa_proposta_rapida_v1';
  const CHAVE_RASCUNHOS = 'lovesale_previa_proposta_rapida_rascunhos_v2';
  const CHAVE_CONTEXTO = 'lovesale_previa_proposta_rapida_contexto_v1';
  const CHAVE_PERFIL = 'lovesale_previa_proposta_rapida_perfil_v1';
  const CHAVE_CANAIS = 'lovesale_previa_proposta_rapida_canais_v1';

  const PERFIS = [
    { id: 'corretor', nome: 'Corretor Exemplo A', papel: 'Corretor de vendas' },
    { id: 'lider', nome: 'Líder Exemplo A', papel: 'Líder de vendas' },
    { id: 'adm', nome: 'Armando (ADM)', papel: 'Gestão ADM da rede' },
    { id: 'comprador', nome: 'Comprador Exemplo A', papel: 'Comprador' },
    { id: 'captador', nome: 'Captador Exemplo A', papel: 'Corretor captador' }
  ];

  const IMOVEIS = [
    {
      id: 'IMV-01',
      titulo: 'Imóvel Exemplo 1 · Santos',
      endereco: 'Av. Ana Costa, 410 · Gonzaga · Santos/SP',
      valorAnunciado: 320000,
      captador: 'Captador Exemplo A',
      lider: 'Líder Exemplo A',
      proprietario: 'Proprietário Exemplo 1',
      matricula: '104.221 · 1º RI Santos'
    },
    {
      id: 'IMV-02',
      titulo: 'Imóvel Exemplo 2 · São Vicente',
      endereco: 'Rua Frei Gaspar, 820 · Centro · São Vicente/SP',
      valorAnunciado: 270000,
      captador: 'Captador Exemplo A',
      lider: 'Líder Exemplo A',
      proprietario: 'Proprietário Exemplo 2',
      matricula: '88.109 · RI São Vicente'
    },
    {
      id: 'IMV-03',
      titulo: 'Imóvel Exemplo 3 · Santos',
      endereco: 'Rua Azevedo Sodré, 155 · Boqueirão · Santos/SP',
      valorAnunciado: 430000,
      captador: 'Captador Exemplo B',
      lider: 'Líder Exemplo B',
      proprietario: 'Proprietário Exemplo 3',
      matricula: '112.405 · 2º RI Santos'
    },
    {
      id: 'IMV-04',
      titulo: 'Imóvel Exemplo 4 · Praia Grande',
      endereco: 'Av. Presidente Costa e Silva, 900 · Boqueirão · Praia Grande/SP',
      valorAnunciado: 295000,
      captador: 'Captador Exemplo B',
      lider: 'Líder Exemplo B',
      proprietario: 'Proprietário Exemplo 4',
      matricula: '65.712 · RI Praia Grande'
    },
    {
      id: 'IMV-05',
      titulo: 'Imóvel Exemplo 5 · Guarujá',
      endereco: 'Av. Puglisi, 310 · Pitangueiras · Guarujá/SP',
      valorAnunciado: 550000,
      captador: 'Captador Exemplo A',
      lider: 'Líder Exemplo C',
      proprietario: 'Proprietário Exemplo 5',
      matricula: '77.934 · RI Guarujá'
    }
  ];

  const COMPRADORES = [
    {
      id: 'CMP-01',
      nome: 'Comprador Exemplo A',
      usuarioRede: true,
      email: 'comprador.a@example.invalid',
      zap: '(13) 90000-0101',
      cpf: '111.111.111-11'
    },
    {
      id: 'CMP-02',
      nome: 'Comprador Exemplo B',
      usuarioRede: true,
      email: 'comprador.b@example.invalid',
      zap: '(13) 90000-0102',
      cpf: '222.222.222-22'
    },
    {
      id: 'CMP-03',
      nome: 'Comprador Exemplo C',
      usuarioRede: true,
      email: 'comprador.c@example.invalid',
      zap: '(13) 90000-0103',
      cpf: '333.333.333-33'
    },
    {
      id: 'CMP-04',
      nome: 'Comprador Exemplo D',
      usuarioRede: true,
      email: 'comprador.d@example.invalid',
      zap: '(13) 90000-0104',
      cpf: '444.444.444-44'
    },
    {
      id: 'CMP-05',
      nome: 'Comprador Exemplo E',
      usuarioRede: true,
      email: 'comprador.e@example.invalid',
      zap: '(13) 90000-0105',
      cpf: '555.555.555-55'
    },
    {
      id: 'CMP-NAO-REDE',
      nome: 'Visitante sem cadastro (não é usuário da Rede)',
      usuarioRede: false,
      email: 'visitante@example.invalid',
      zap: '(13) 90000-0199',
      cpf: '999.999.999-99'
    }
  ];

  const CORRETORES = [
    'Corretor Exemplo A',
    'Corretor Exemplo B',
    'Corretor Exemplo C'
  ];

  const CAPTADORES = [
    'Captador Exemplo A',
    'Captador Exemplo B'
  ];

  const CORRESPONDENTES = [
    {
      id: 'CORR-A',
      nome: 'Correspondente Exemplo A',
      zap: '(00) 00000-0000',
      email: 'correspondente.a@example.invalid'
    },
    {
      id: 'CORR-B',
      nome: 'Correspondente Exemplo B',
      zap: '(00) 00000-0001',
      email: 'correspondente.b@example.invalid'
    },
    {
      id: 'CORR-C',
      nome: 'Correspondente Exemplo C',
      zap: '(00) 00000-0002',
      email: 'correspondente.c@example.invalid'
    }
  ];

  const MOBILIAS_PADRAO = [
    'Cozinha planejada',
    'Guarda-roupa embutido',
    'Ar-condicionado',
    'Geladeira',
    'Fogão'
  ];

  const CONSERTOS_PADRAO = [
    'Pintura das paredes',
    'Vazamento no banheiro',
    'Troca de tomadas',
    'Porta da cozinha',
    'Rejunte do piso'
  ];

  const CAMPOS_MOEDA = [
    'valorAnunciado',
    'valorProposta',
    'rendaBruta',
    'valorMaxFin',
    'parcelaAprox',
    'valorAvaliacaoBancaria',
    'valorAvaliacaoNecessario',
    'valorEngenhariaComprador',
    'valorEscritura',
    'outrasDespesas',
    'fgtsEntrada',
    'sinalCompra',
    'dinheiroEntrada',
    'valorConfissao',
    'valorVeiculos',
    'valorFinanciamentoCredito',
    'valorParcelaConfissao'
  ];

  function validarMoeda(valor) {
    if (typeof valor === 'number') {
      if (!Number.isFinite(valor) || valor < 0) {
        return { ok: false, valor: 0, erro: 'Digite um valor válido e não negativo.' };
      }
      return { ok: true, valor, vazio: false };
    }
    const bruto = String(valor ?? '').trim();
    if (!bruto) return { ok: true, valor: 0, vazio: true };
    if (bruto.includes('-')) {
      return { ok: false, valor: 0, erro: 'Valor negativo não é permitido.' };
    }
    const semPrefixo = bruto.replace(/^R\$\s*/i, '').replace(/\s+/g, '');
    if (!semPrefixo || /[^\d.,]/.test(semPrefixo)) {
      return { ok: false, valor: 0, erro: 'Digite apenas números (ex.: 300.000,00).' };
    }

    let normalizado = '';
    if (semPrefixo.includes(',')) {
      const partes = semPrefixo.split(',');
      if (partes.length !== 2 || partes[1].length > 2) {
        return { ok: false, valor: 0, erro: 'Formato inválido (use até 2 centavos, ex.: 1.500,50).' };
      }
      const inteiro = partes[0];
      const inteiroValido = /^\d+$/.test(inteiro) || /^\d{1,3}(\.\d{3})+$/.test(inteiro);
      if (!inteiroValido || !/^\d{1,2}$/.test(partes[1])) {
        return { ok: false, valor: 0, erro: 'Formato de valor inválido (ex.: 300.000,00).' };
      }
      normalizado = inteiro.replace(/\./g, '') + '.' + partes[1];
    } else if (semPrefixo.includes('.')) {
      if (/^\d{1,3}(\.\d{3})+$/.test(semPrefixo)) {
        normalizado = semPrefixo.replace(/\./g, '');
      } else if (/^\d+\.\d{1,2}$/.test(semPrefixo)) {
        normalizado = semPrefixo;
      } else {
        return { ok: false, valor: 0, erro: 'Formato de valor inválido (ex.: 300.000 ou 1.500,50).' };
      }
    } else if (/^\d+$/.test(semPrefixo)) {
      normalizado = semPrefixo;
    } else {
      return { ok: false, valor: 0, erro: 'Digite um valor numérico válido.' };
    }

    const n = Number(normalizado);
    if (!Number.isFinite(n) || n < 0) {
      return { ok: false, valor: 0, erro: 'Digite um valor válido.' };
    }
    return { ok: true, valor: n, vazio: false };
  }

  function parseMoeda(valor) {
    const res = validarMoeda(valor);
    return res.ok ? res.valor : 0;
  }

  function formatarMoeda(valor) {
    const n = parseMoeda(valor);
    return 'R$ ' + n.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function validarDataBr(texto) {
    const limpo = String(texto || '').trim();
    if (!limpo) return { ok: true, vazio: true };
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(limpo);
    if (!m) return { ok: false, erro: 'Use a data no formato DD/MM/AAAA.' };
    const dia = Number(m[1]);
    const mes = Number(m[2]);
    const ano = Number(m[3]);
    const dt = new Date(ano, mes - 1, dia);
    if (dt.getFullYear() !== ano || dt.getMonth() !== mes - 1 || dt.getDate() !== dia) {
      return { ok: false, erro: 'Data inválida.' };
    }
    return { ok: true, vazio: false };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function rascunhoVazio() {
    return {
      id: '',
      imovelId: '',
      tipoProposta: 'Financiamento bancário',
      compradorId: '',
      corretorVenda: '',
      captador: '',
      liderVendas: '',
      correspondenteId: '',
      obsParte1: '',
      valorAnunciado: '',
      valorProposta: '',
      obsValorVenda: '',
      qtdPessoasFin: '',
      rendaBruta: '',
      valorMaxFin: '',
      mesesFin: '',
      tipoFin: 'Price',
      parcelaAprox: '',
      obsFinanciamento: '',
      engenhariaPronta: 'Sim',
      valorAvaliacaoBancaria: '',
      valorAvaliacaoNecessario: '',
      valorEngenhariaComprador: '',
      obsEngenharia: '',
      valorEscritura: '',
      obsItem20: '',
      obsItem21: '',
      outrasDespesas: '',
      obsItem22: '',
      obsItem23: '',
      obsParte2: '',
      fgtsEntrada: '',
      fgtsNaoAplica: false,
      sinalCompra: '',
      sinalNaoAplica: false,
      dinheiroEntrada: '',
      possuiConfissao: 'Sim',
      valorConfissao: '',
      confissaoNaoAplica: false,
      valorVeiculos: '',
      veiculosNaoAplica: true,
      valorFinanciamentoCredito: '',
      obsItem30: '',
      obsParte3: '',
      confissaoParte4NaoAplica: false,
      qtdParcelasConfissao: '',
      parcelasConfissaoNaoAplica: false,
      correcaoJurosSimples: '1%',
      valorParcelaConfissao: '',
      obsParte4: '',
      incluirMobilias: 'Sim',
      mobiliasLista: MOBILIAS_PADRAO.map(nome => ({ nome, marcado: false })),
      incluirConsertos: 'Sim',
      consertosLista: CONSERTOS_PADRAO.map(nome => ({ nome, marcado: false })),
      obsParte5: '',
      termoPrivacidade: false,
      termoComissao: false,
      termoResponsabilidade: false,
      anexoAprovacaoNome: '',
      dataPrimeiraParcela: '',
      escrituraAvisada: false,
      somenteLeitura: false
    };
  }

  function calcularTotais(dados) {
    const aVista = dados.tipoProposta === 'À vista';
    const valorVenda = parseMoeda(dados.valorProposta);
    const escritura = parseMoeda(dados.valorEscritura);
    const outras = parseMoeda(dados.outrasDespesas);
    const totalCompra = valorVenda + escritura + outras;

    const fgts = dados.fgtsNaoAplica ? 0 : parseMoeda(dados.fgtsEntrada);
    const sinal = dados.sinalNaoAplica ? 0 : parseMoeda(dados.sinalCompra);
    const dinheiro = parseMoeda(dados.dinheiroEntrada);
    const semConfissao = dados.possuiConfissao === 'Não' || dados.confissaoNaoAplica || dados.confissaoParte4NaoAplica;
    const confissao = semConfissao ? 0 : parseMoeda(dados.valorConfissao);
    const veiculos = dados.veiculosNaoAplica ? 0 : parseMoeda(dados.valorVeiculos);
    const financ = aVista ? 0 : parseMoeda(dados.valorFinanciamentoCredito);
    const totalCreditos = fgts + sinal + dinheiro + confissao + veiculos + financ;

    return {
      aVista,
      valorVenda,
      escritura,
      outras,
      totalCompra,
      fgts,
      sinal,
      dinheiro,
      confissao,
      veiculos,
      financ,
      totalCreditos
    };
  }

  function calcularProgresso(dados) {
    const aVista = dados.tipoProposta === 'À vista';
    const p1Ok = Boolean(
      dados.imovelId &&
      dados.compradorId &&
      dados.corretorVenda &&
      parseMoeda(dados.valorProposta) > 0 &&
      (aVista || (parseMoeda(dados.valorMaxFin) > 0 && parseMoeda(dados.valorAvaliacaoBancaria) > 0))
    );
    const p2Ok = Boolean(parseMoeda(dados.valorProposta) > 0 && (parseMoeda(dados.valorEscritura) > 0 || parseMoeda(dados.outrasDespesas) > 0));
    const p3Ok = Boolean(
      (dados.sinalNaoAplica || parseMoeda(dados.sinalCompra) > 0) &&
      (aVista || parseMoeda(dados.valorFinanciamentoCredito) > 0)
    );
    const semConf = dados.possuiConfissao === 'Não' || dados.confissaoNaoAplica || dados.confissaoParte4NaoAplica;
    const p4Ok = semConf || Boolean(dados.qtdParcelasConfissao && parseMoeda(dados.valorParcelaConfissao) > 0);
    const p5Ok = Boolean(dados.termoPrivacidade && dados.termoComissao && dados.termoResponsabilidade);

    const itens = [
      Boolean(dados.imovelId),
      Boolean(dados.compradorId),
      Boolean(dados.corretorVenda),
      parseMoeda(dados.valorProposta) > 0,
      aVista ? true : parseMoeda(dados.valorMaxFin) > 0,
      aVista ? true : parseMoeda(dados.valorAvaliacaoBancaria) > 0,
      parseMoeda(dados.valorEscritura) > 0,
      dados.sinalNaoAplica || parseMoeda(dados.sinalCompra) > 0,
      aVista ? true : parseMoeda(dados.valorFinanciamentoCredito) > 0,
      Boolean(dados.termoPrivacidade && dados.termoComissao && dados.termoResponsabilidade)
    ];
    // Se nenhum campo do usuário foi preenchido ainda, retorna 0% (evita falso positivo quando À vista ou defaults).
    const algumPreenchido = Boolean(
      dados.imovelId ||
      dados.compradorId ||
      dados.corretorVenda ||
      parseMoeda(dados.valorProposta) > 0 ||
      parseMoeda(dados.valorEscritura) > 0 ||
      parseMoeda(dados.sinalCompra) > 0 ||
      parseMoeda(dados.dinheiroEntrada) > 0 ||
      dados.termoPrivacidade ||
      dados.termoComissao ||
      dados.termoResponsabilidade
    );
    const pct = algumPreenchido
      ? Math.round((itens.filter(Boolean).length / itens.length) * 100)
      : 0;
    return {
      partesOk: [p1Ok, p2Ok, p3Ok, p4Ok, p5Ok],
      pct
    };
  }

  function exemploCompleto(overrides = {}) {
    const base = {
      ...rascunhoVazio(),
      imovelId: 'IMV-01',
      tipoProposta: 'Financiamento bancário',
      compradorId: 'CMP-01',
      corretorVenda: 'Corretor Exemplo A',
      captador: 'Captador Exemplo A',
      liderVendas: 'Líder Exemplo A',
      correspondenteId: 'CORR-A',
      valorAnunciado: 'R$ 320.000,00',
      valorProposta: 'R$ 300.000,00',
      qtdPessoasFin: '2 pessoas',
      rendaBruta: 'R$ 11.000,00',
      valorMaxFin: 'R$ 240.000,00',
      mesesFin: '420 meses',
      tipoFin: 'Price',
      parcelaAprox: 'R$ 2.150,00',
      engenhariaPronta: 'Sim',
      valorAvaliacaoBancaria: 'R$ 310.000,00',
      valorAvaliacaoNecessario: 'R$ 300.000,00',
      valorEngenhariaComprador: 'R$ 3.000,00',
      valorEscritura: 'R$ 18.000,00',
      outrasDespesas: 'R$ 2.000,00',
      fgtsEntrada: 'R$ 20.000,00',
      fgtsNaoAplica: false,
      sinalCompra: 'R$ 10.000,00',
      sinalNaoAplica: false,
      dinheiroEntrada: 'R$ 20.000,00',
      possuiConfissao: 'Sim',
      valorConfissao: 'R$ 30.000,00',
      confissaoNaoAplica: false,
      valorVeiculos: '',
      veiculosNaoAplica: true,
      valorFinanciamentoCredito: 'R$ 240.000,00',
      qtdParcelasConfissao: '24 parcelas',
      correcaoJurosSimples: '1%',
      valorParcelaConfissao: 'R$ 1.250,00',
      incluirMobilias: 'Sim',
      mobiliasLista: MOBILIAS_PADRAO.map(nome => ({ nome, marcado: true })),
      incluirConsertos: 'Sim',
      consertosLista: CONSERTOS_PADRAO.map(nome => ({ nome, marcado: true })),
      termoPrivacidade: true,
      termoComissao: true,
      termoResponsabilidade: true,
      anexoAprovacaoNome: 'print-aprovacao-bancaria-exemplo.png',
      dataPrimeiraParcela: '10/02/2027'
    };
    return { ...base, ...overrides };
  }

  function sementesIniciais() {
    const p1 = {
      id: 'PROP-0001',
      status: 'aguardando_aprovacao',
      criadoEm: '29/12/2026 14:10',
      dados: exemploCompleto({ id: 'PROP-0001' }),
      aprovacoes: {
        lider: true,
        adm: true,
        comprador: true,
        corretorVenda: true,
        corretorCaptador: true
      },
      recusas: {},
      envios: {
        comprador: true,
        corretorVenda: true,
        corretorCaptador: true,
        proprietario: false
      },
      linksEnviados: [],
      motivoCancelamento: '',
      mensagens: [
        { de: 'Corretor Exemplo A', em: '29/12/2026 14:15', texto: 'Proposta enviada com print de aprovação bancária.' }
      ]
    };

    const p2 = {
      id: 'PROP-0002',
      status: 'voltou_grid',
      criadoEm: '29/12/2026 15:00',
      dados: exemploCompleto({
        id: 'PROP-0002',
        imovelId: 'IMV-02',
        compradorId: 'CMP-02',
        corretorVenda: 'Corretor Exemplo B',
        captador: 'Captador Exemplo A',
        liderVendas: 'Líder Exemplo A',
        valorAnunciado: 'R$ 270.000,00',
        valorProposta: 'R$ 250.000,00',
        valorEscritura: 'R$ 15.000,00',
        valorFinanciamentoCredito: 'R$ 200.000,00',
        valorMaxFin: 'R$ 200.000,00'
      }),
      aprovacoes: {
        lider: true,
        adm: false,
        comprador: false,
        corretorVenda: true,
        corretorCaptador: true
      },
      recusas: {
        comprador: 'Preciso ajustar o valor da entrada em dinheiro de R$ 20.000,00 para R$ 15.000,00.'
      },
      envios: { comprador: true, corretorVenda: true, corretorCaptador: true, proprietario: false },
      linksEnviados: [],
      motivoCancelamento: '',
      mensagens: []
    };

    const p3 = {
      id: 'PROP-0003',
      status: 'aguardando_aprovacao',
      criadoEm: '29/12/2026 16:20',
      dados: exemploCompleto({
        id: 'PROP-0003',
        imovelId: 'IMV-03',
        compradorId: 'CMP-03',
        corretorVenda: 'Corretor Exemplo A',
        captador: 'Captador Exemplo B',
        liderVendas: 'Líder Exemplo B',
        valorAnunciado: 'R$ 430.000,00',
        valorProposta: 'R$ 410.000,00',
        valorEscritura: 'R$ 24.600,00',
        valorFinanciamentoCredito: 'R$ 320.000,00',
        valorMaxFin: 'R$ 320.000,00'
      }),
      aprovacoes: {
        lider: false,
        adm: false,
        comprador: false,
        corretorVenda: false,
        corretorCaptador: false
      },
      recusas: {},
      envios: { comprador: false, corretorVenda: false, corretorCaptador: false, proprietario: false },
      linksEnviados: [],
      motivoCancelamento: '',
      mensagens: []
    };

    const p4 = {
      id: 'PROP-0004',
      status: 'voltou_grid',
      criadoEm: '29/12/2026 17:05',
      dados: exemploCompleto({
        id: 'PROP-0004',
        imovelId: 'IMV-04',
        compradorId: 'CMP-04',
        corretorVenda: 'Corretor Exemplo C',
        captador: 'Captador Exemplo B',
        liderVendas: 'Líder Exemplo B',
        valorAnunciado: 'R$ 295.000,00',
        valorProposta: 'R$ 280.000,00',
        valorEscritura: 'R$ 16.800,00',
        valorFinanciamentoCredito: 'R$ 220.000,00',
        valorMaxFin: 'R$ 220.000,00'
      }),
      aprovacoes: {
        lider: true,
        adm: true,
        comprador: true,
        corretorVenda: false,
        corretorCaptador: false
      },
      recusas: {
        corretorVenda: 'Falta incluir o armário da lavanderia na lista de mobílias.',
        corretorCaptador: 'O proprietário solicitou revisar o prazo da confissão de dívidas.'
      },
      envios: { comprador: true, corretorVenda: true, corretorCaptador: true, proprietario: false },
      linksEnviados: [],
      motivoCancelamento: '',
      mensagens: []
    };

    const p5 = {
      id: 'PROP-0005',
      status: 'fechada',
      criadoEm: '28/12/2026 11:30',
      dados: exemploCompleto({
        id: 'PROP-0005',
        imovelId: 'IMV-05',
        tipoProposta: 'À vista',
        compradorId: 'CMP-05',
        corretorVenda: 'Corretor Exemplo A',
        captador: 'Captador Exemplo A',
        liderVendas: 'Líder Exemplo C',
        valorAnunciado: 'R$ 550.000,00',
        valorProposta: 'R$ 520.000,00',
        valorEscritura: 'R$ 31.200,00',
        dinheiroEntrada: 'R$ 500.000,00',
        sinalCompra: 'R$ 53.200,00',
        fgtsEntrada: '',
        fgtsNaoAplica: true,
        possuiConfissao: 'Não',
        valorConfissao: '',
        confissaoNaoAplica: true,
        confissaoParte4NaoAplica: true,
        parcelasConfissaoNaoAplica: true,
        qtdParcelasConfissao: '',
        valorParcelaConfissao: '',
        valorFinanciamentoCredito: ''
      }),
      aprovacoes: {
        lider: true,
        adm: true,
        comprador: true,
        corretorVenda: true,
        corretorCaptador: true
      },
      recusas: {},
      envios: { comprador: true, corretorVenda: true, corretorCaptador: true, proprietario: true },
      linksEnviados: [{ para: ['Comprador', 'Vendedor'], canais: ['Zap'], em: '28/12/2026 16:00' }],
      motivoCancelamento: '',
      mensagens: []
    };

    return {
      sequencia: 6,
      propostas: [p1, p2, p3, p4, p5]
    };
  }

  function lerDb() {
    try {
      const bruto = localStorage.getItem(CHAVE_DB);
      if (bruto) {
        const parsed = JSON.parse(bruto);
        if (parsed && Array.isArray(parsed.propostas)) return parsed;
      }
    } catch {
      /* fallback */
    }
    const ini = sementesIniciais();
    salvarDb(ini);
    return ini;
  }

  function salvarDb(db) {
    try {
      localStorage.setItem(CHAVE_DB, JSON.stringify(db));
    } catch {
      /* sem armazenamento */
    }
    return db;
  }

  function lerMapaRascunhos() {
    try {
      const bruto = localStorage.getItem(CHAVE_RASCUNHOS);
      if (bruto) {
        const parsed = JSON.parse(bruto);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      /* vazio */
    }
    return {};
  }

  function salvarMapaRascunhos(mapa) {
    try {
      localStorage.setItem(CHAVE_RASCUNHOS, JSON.stringify(mapa));
    } catch {
      /* sem armazenamento */
    }
  }

  // Quem pode editar e reenviar uma proposta já enviada: líder, ADM (grid) e corretor de vendas (planilha).
  function motivoSemEdicao(prop) {
    const motivo = bloqueio.editar(prop);
    if (motivo) return motivo;
    if (!['lider', 'adm', 'corretor'].includes(perfilAtual())) {
      return 'O perfil ativo na prévia não pode editar esta proposta.';
    }
    return '';
  }

  function acharProposta(id) {
    return lerDb().propostas.find(p => p.id === id) || null;
  }

  // Qual rascunho está aberto. Vale por aba do navegador (sessionStorage): editar uma proposta em outra aba
  // não troca o rascunho desta. Edição que o perfil ativo não pode fazer fica guardada e volta depois.
  function contextoAtivo() {
    let alvo = 'novo';
    try {
      alvo = sessionStorage.getItem(CHAVE_CONTEXTO) || 'novo';
    } catch {
      /* sem armazenamento */
    }
    return alvo !== 'novo' && motivoSemEdicao(acharProposta(alvo)) ? 'novo' : alvo;
  }

  function definirContexto(chave) {
    const c = chave || 'novo';
    try {
      sessionStorage.setItem(CHAVE_CONTEXTO, c);
    } catch {
      /* ignora */
    }
    return c;
  }

  function lerRascunho(chave) {
    const alvo = chave || contextoAtivo();
    const mapa = lerMapaRascunhos();
    if (mapa[alvo]) {
      return { ...rascunhoVazio(), ...mapa[alvo] };
    }
    // Ler nunca grava: quem grava é salvarRascunho e iniciarEdicao.
    const prop = alvo === 'novo' ? null : acharProposta(alvo);
    if (prop) return { ...rascunhoVazio(), ...clone(prop.dados), id: prop.id };
    // Primeira abertura de nova proposta: cadastro vazio, termos desmarcados e sem print.
    return rascunhoVazio();
  }

  function salvarRascunho(dados, chave) {
    const alvo = chave || (dados?.id ? dados.id : contextoAtivo());
    const mapa = lerMapaRascunhos();
    mapa[alvo] = { ...rascunhoVazio(), ...clone(dados) };
    salvarMapaRascunhos(mapa);
    return mapa[alvo];
  }

  function limparRascunho(chave) {
    const alvo = chave || contextoAtivo();
    const mapa = lerMapaRascunhos();
    if (alvo === 'novo') mapa.novo = rascunhoVazio();
    else delete mapa[alvo];
    salvarMapaRascunhos(mapa);
  }

  function iniciarNovaProposta() {
    definirContexto('novo');
    const mapa = lerMapaRascunhos();
    mapa.novo = rascunhoVazio();
    salvarMapaRascunhos(mapa);
    return mapa.novo;
  }

  function iniciarEdicao(id) {
    const prop = acharProposta(id);
    const motivo = motivoSemEdicao(prop);
    if (motivo) return { ok: false, erro: motivo };
    definirContexto(prop.id);
    // Retoma a edição já começada, se houver, com os campos liberados.
    return { ok: true, dados: salvarRascunho({ ...lerRascunho(prop.id), somenteLeitura: false }, prop.id) };
  }

  function perfilAtual() {
    try {
      const id = localStorage.getItem(CHAVE_PERFIL);
      if (id && PERFIS.some(p => p.id === id)) return id;
    } catch {
      /* padrão */
    }
    return 'lider';
  }

  function definirPerfil(id) {
    if (!PERFIS.some(p => p.id === id)) return perfilAtual();
    try {
      localStorage.setItem(CHAVE_PERFIL, id);
    } catch {
      /* ignora */
    }
    return id;
  }

  // As ações conferem o perfil ativo na prévia; o perfil informado por quem chama não basta.
  function erroPerfilInformado(perfil) {
    return perfil && perfil !== perfilAtual() ? 'O perfil informado não é o perfil ativo na prévia.' : '';
  }

  function obterPerfilObj(id) {
    return PERFIS.find(p => p.id === (id || perfilAtual())) || PERFIS[1];
  }

  function lerCanaisMensagem(chaveMsg) {
    try {
      const mapa = JSON.parse(localStorage.getItem(CHAVE_CANAIS) || '{}');
      return Array.isArray(mapa[chaveMsg]) ? mapa[chaveMsg] : [];
    } catch {
      return [];
    }
  }

  function salvarCanaisMensagem(chaveMsg, canais) {
    try {
      const mapa = JSON.parse(localStorage.getItem(CHAVE_CANAIS) || '{}');
      mapa[chaveMsg] = Array.isArray(canais) ? canais : [];
      localStorage.setItem(CHAVE_CANAIS, JSON.stringify(mapa));
    } catch {
      /* ignora */
    }
  }

  function obterImovel(id) {
    return IMOVEIS.find(i => i.id === id) || null;
  }

  function obterComprador(id) {
    return COMPRADORES.find(c => c.id === id) || null;
  }

  function obterCorrespondente(id) {
    return CORRESPONDENTES.find(c => c.id === id) || null;
  }

  function todosAprovaram(prop) {
    const a = prop?.aprovacoes || {};
    return Boolean(a.lider && a.adm && a.comprador && a.corretorVenda && a.corretorCaptador);
  }

  function liderEAdmAprovaram(prop) {
    const a = prop?.aprovacoes || {};
    return Boolean(a.lider && a.adm);
  }

  function errosCamposMoeda(dados) {
    const erros = {};
    const aVista = dados.tipoProposta === 'À vista';
    for (const campo of CAMPOS_MOEDA) {
      if (aVista && ['rendaBruta', 'valorMaxFin', 'parcelaAprox', 'valorAvaliacaoBancaria',
        'valorAvaliacaoNecessario', 'valorEngenhariaComprador', 'valorFinanciamentoCredito'].includes(campo)) {
        continue;
      }
      const res = validarMoeda(dados[campo]);
      if (!res.ok) erros[campo] = res.erro;
    }
    return erros;
  }

  function validarCadastro(dados, exigirTermos = false) {
    const faltam = [];
    const aVista = dados.tipoProposta === 'À vista';
    const comprador = obterComprador(dados.compradorId);

    if (!dados.imovelId) faltam.push('Item 1 · Selecione o imóvel que irá receber a proposta');
    if (!dados.tipoProposta) faltam.push('Item 2 · Qual o tipo da proposta?');
    if (!dados.compradorId) {
      faltam.push('Item 3 · Quem é o comprador?');
    } else if (comprador && !comprador.usuarioRede) {
      faltam.push('Regra obrigatória · O comprador deverá ser usuário da Rede Love Sale para fazer a proposta');
    }
    if (!dados.corretorVenda) faltam.push('Item 4 · Quem é o corretor da venda?');

    const errosMoeda = errosCamposMoeda(dados);
    Object.entries(errosMoeda).forEach(([c, msg]) => {
      faltam.push('Valor inválido em ' + c + ': ' + msg);
    });

    if (exigirTermos && parseMoeda(dados.valorProposta) <= 0) {
      faltam.push('Item 9 · O valor da proposta precisa ser maior que zero para enviar');
    }

    if (!aVista) {
      if (!parseMoeda(dados.valorMaxFin)) faltam.push('Item 12 · Qual o valor máximo do financiamento?');
      if (!parseMoeda(dados.valorAvaliacaoBancaria)) faltam.push('Item 17 · Qual o valor da avaliação bancária?');
      if (!parseMoeda(dados.valorFinanciamentoCredito)) faltam.push('Item 30 · Qual o valor do financiamento bancário?');
    }

    if (!dados.sinalNaoAplica && !parseMoeda(dados.sinalCompra)) {
      faltam.push('Item 25 · Qual o valor do sinal na compra? (ou marque Não se aplica)');
    }

    if (exigirTermos) {
      if (!dados.termoPrivacidade) faltam.push('Item 38 · Aceite o termo de privacidade');
      if (!dados.termoComissao) faltam.push('Item 39 · Aceite o termo de comissão da rede');
      if (!dados.termoResponsabilidade) faltam.push('Item 40 · Aceite o termo de responsabilidade');
    }

    return faltam;
  }

  function assinaturaDados(dados) {
    const copia = { ...rascunhoVazio(), ...dados };
    delete copia.somenteLeitura;
    delete copia.escrituraAvisada;
    return JSON.stringify(copia);
  }

  const PARTE_DO_PERFIL = {
    comprador: 'comprador',
    corretor: 'corretorVenda',
    captador: 'corretorCaptador'
  };

  function propostasDaAreaServico(perfilId) {
    const pId = perfilId || perfilAtual();
    const obj = obterPerfilObj(pId);
    const lista = lerDb().propostas;
    if (pId === 'comprador') {
      return clone(lista.filter(p => obterComprador(p.dados.compradorId)?.nome === obj.nome && p.envios?.comprador));
    }
    if (pId === 'corretor') {
      return clone(lista.filter(p => p.dados.corretorVenda === obj.nome && p.envios?.corretorVenda));
    }
    if (pId === 'captador') {
      return clone(lista.filter(p => p.dados.captador === obj.nome && p.envios?.corretorCaptador));
    }
    return [];
  }

  const bloqueio = {
    editar(prop, perfil) {
      if (!prop) return 'Proposta não encontrada.';
      if (prop.status === 'cancelada') return 'Proposta cancelada é somente para consulta.';
      if (prop.status === 'fechada') return 'Proposta fechada não pode ser editada.';
      if (perfil && !['lider', 'adm'].includes(perfil)) {
        return 'Somente líder de vendas ou gestão ADM podem editar pelo grid.';
      }
      return '';
    },
    aprovar(prop, perfil) {
      if (!prop) return 'Proposta não encontrada.';
      if (prop.status === 'cancelada') return 'Proposta cancelada é somente para consulta.';
      if (prop.status === 'fechada') return 'Proposta já foi fechada.';
      if (perfil && !['lider', 'adm'].includes(perfil)) {
        return 'Somente líder de vendas ou gestão ADM podem aprovar proposta.';
      }
      return '';
    },
    cancelar(prop, perfil) {
      if (!prop) return 'Proposta não encontrada.';
      if (prop.status === 'cancelada') return 'Esta proposta já está cancelada.';
      if (perfil && !['lider', 'adm'].includes(perfil)) {
        return 'Somente líder de vendas ou gestão ADM podem cancelar proposta.';
      }
      return '';
    },
    contratual(prop) {
      if (!prop) return 'Proposta não encontrada.';
      if (prop.status === 'cancelada') return 'Proposta cancelada não pode gerar proposta contratual.';
      if (!liderEAdmAprovaram(prop)) {
        return 'Liberado somente após a aprovação do líder de vendas e da ADM.';
      }
      return '';
    },
    enviarProprietario(prop) {
      if (!prop) return 'Proposta não encontrada.';
      if (prop.status === 'cancelada') return 'Proposta cancelada é somente para consulta.';
      if (!todosAprovaram(prop)) {
        return 'Bloqueado até a aprovação de todos: comprador, corretor de vendas, corretor captador, líder de vendas e gestão ADM da rede.';
      }
      return '';
    },
    enviarLink(prop, perfil) {
      if (prop?.status === 'cancelada') {
        return 'Proposta cancelada é somente para consulta e não pode ter link enviado.';
      }
      if (perfil !== 'lider') {
        return 'Este item fica disponível somente para o líder de vendas, porque ele precisa aprovar o envio primeiro.';
      }
      if (prop && !prop.aprovacoes?.lider) {
        return 'O líder de vendas precisa aprovar a proposta antes de enviar o link.';
      }
      return '';
    }
  };

  const acoes = {
    listar() {
      return clone(lerDb().propostas);
    },
    obter(id) {
      return clone(lerDb().propostas.find(p => p.id === id) || null);
    },
    salvarRascunho(parcial, chave) {
      const alvo = chave || contextoAtivo();
      const motivo = alvo === 'novo' ? '' : motivoSemEdicao(acharProposta(alvo));
      if (motivo) return { ok: false, erro: motivo, faltam: [] };
      const atual = lerRascunho(alvo);
      const imovelAnterior = obterImovel(atual.imovelId);
      const prox = { ...atual, ...parcial };

      if (parcial && Object.hasOwn(parcial, 'imovelId') && parcial.imovelId !== atual.imovelId) {
        const novoImovel = obterImovel(parcial.imovelId);
        if (novoImovel) {
          prox.captador = novoImovel.captador;
          prox.liderVendas = novoImovel.lider;
          const antigoAuto = imovelAnterior ? formatarMoeda(imovelAnterior.valorAnunciado) : '';
          if (!atual.valorAnunciado || atual.valorAnunciado === antigoAuto) {
            prox.valorAnunciado = formatarMoeda(novoImovel.valorAnunciado);
          }
        } else {
          prox.captador = '';
          prox.liderVendas = '';
        }
      } else if (prox.imovelId) {
        const imv = obterImovel(prox.imovelId);
        if (imv) {
          prox.captador = imv.captador;
          prox.liderVendas = imv.lider;
          if (!prox.valorAnunciado) prox.valorAnunciado = formatarMoeda(imv.valorAnunciado);
        }
      }

      if (parcial && Object.hasOwn(parcial, 'possuiConfissao')) {
        if (parcial.possuiConfissao === 'Não') {
          prox.confissaoNaoAplica = true;
          prox.confissaoParte4NaoAplica = true;
          prox.parcelasConfissaoNaoAplica = true;
        } else if (parcial.possuiConfissao === 'Sim' && atual.possuiConfissao === 'Não') {
          prox.confissaoNaoAplica = false;
          prox.confissaoParte4NaoAplica = false;
          prox.parcelasConfissaoNaoAplica = false;
        }
      }

      salvarRascunho(prox, alvo);
      return { ok: true, dados: prox, faltam: validarCadastro(prox, false) };
    },
    enviarParaAprovacao(dadosInformados) {
      const ctx = contextoAtivo();
      const dados = dadosInformados
        ? { ...rascunhoVazio(), ...clone(dadosInformados) }
        : lerRascunho(ctx);

      const comprador = obterComprador(dados.compradorId);
      if (comprador && !comprador.usuarioRede) {
        return {
          ok: false,
          erro: 'O comprador deverá ser usuário da Rede Love Sale, obrigatoriamente, para fazer a proposta. A proposta não segue.'
        };
      }
      const faltam = validarCadastro(dados, true);
      if (faltam.length) {
        return { ok: false, erro: 'Complete os itens obrigatórios antes de enviar:\n• ' + faltam.join('\n• '), faltam };
      }

      const db = lerDb();
      let proposta = dados.id ? db.propostas.find(p => p.id === dados.id) : null;
      const agora = window.LS?.agora ? window.LS.agora() : '30/12/2026 11:00';

      if (proposta) {
        if (proposta.status === 'cancelada') {
          return { ok: false, erro: 'Proposta cancelada é somente para consulta e não pode ser reenviada.' };
        }
        if (proposta.status === 'fechada') {
          return { ok: false, erro: 'Proposta fechada não pode ser reenviada.' };
        }
        const motivo = motivoSemEdicao(proposta);
        if (motivo) return { ok: false, erro: motivo };
        const mudou = assinaturaDados(proposta.dados) !== assinaturaDados(dados);
        proposta.dados = clone({ ...dados, id: proposta.id, somenteLeitura: false });
        if (mudou) {
          proposta.status = 'aguardando_aprovacao';
          proposta.aprovacoes = {
            lider: false,
            adm: false,
            comprador: false,
            corretorVenda: false,
            corretorCaptador: false
          };
          proposta.envios = {
            comprador: false,
            corretorVenda: false,
            corretorCaptador: false,
            proprietario: false
          };
          proposta.recusas = {};
        }
        salvarDb(db);
        // Reenviar sem mudança pela lista não apaga uma edição diferente que ficou pela metade.
        if (mudou || assinaturaDados(lerRascunho(proposta.id)) === assinaturaDados(dados)) limparRascunho(proposta.id);
        return { ok: true, proposta: clone(proposta), mudou };
      }

      const codigo = 'PROP-' + String(db.sequencia).padStart(4, '0');
      db.sequencia += 1;
      proposta = {
        id: codigo,
        status: 'aguardando_aprovacao',
        criadoEm: agora,
        dados: clone({ ...dados, id: codigo, somenteLeitura: false }),
        aprovacoes: {
          lider: false,
          adm: false,
          comprador: false,
          corretorVenda: false,
          corretorCaptador: false
        },
        recusas: {},
        envios: { comprador: false, corretorVenda: false, corretorCaptador: false, proprietario: false },
        linksEnviados: [],
        motivoCancelamento: '',
        mensagens: []
      };
      db.propostas.unshift(proposta);
      salvarDb(db);
      // Limpa o rascunho 'novo' para que a próxima proposta comece vazia.
      limparRascunho('novo');
      definirContexto('novo');
      return { ok: true, proposta: clone(proposta), mudou: true };
    },
    aprovarEEnviar(id, { perfil = perfilAtual(), comprador, corretorVenda, corretorCaptador, proprietario } = {}) {
      const erroPerfil = erroPerfilInformado(perfil);
      if (erroPerfil) return { ok: false, erro: erroPerfil };
      if (!['lider', 'adm'].includes(perfil)) {
        return { ok: false, erro: 'Somente líder de vendas ou gestão ADM podem aprovar proposta.' };
      }
      const db = lerDb();
      const prop = db.propostas.find(p => p.id === id);
      if (!prop) return { ok: false, erro: 'Proposta não encontrada.' };
      if (prop.status === 'cancelada') return { ok: false, erro: 'Proposta cancelada é somente para consulta.' };
      if (prop.status === 'fechada') return { ok: false, erro: 'Proposta fechada não pode ser alterada.' };

      if (perfil === 'adm') prop.aprovacoes.adm = true;
      if (perfil === 'lider') prop.aprovacoes.lider = true;

      if (proprietario && !todosAprovaram(prop)) {
        return { ok: false, erro: bloqueio.enviarProprietario(prop) };
      }

      prop.envios.comprador = prop.envios.comprador || Boolean(comprador);
      prop.envios.corretorVenda = prop.envios.corretorVenda || Boolean(corretorVenda);
      prop.envios.corretorCaptador = prop.envios.corretorCaptador || Boolean(corretorCaptador);
      if (proprietario && todosAprovaram(prop)) {
        prop.envios.proprietario = true;
        prop.status = 'fechada';
      } else if (prop.status !== 'voltou_grid') {
        prop.status = 'em_aprovacao_partes';
      }

      salvarDb(db);
      return { ok: true, proposta: clone(prop) };
    },
    responderParte(id, { parte, aprovou, motivo }) {
      const db = lerDb();
      const prop = db.propostas.find(p => p.id === id);
      if (!prop) return { ok: false, erro: 'Proposta não encontrada.' };
      if (prop.status === 'cancelada') return { ok: false, erro: 'Proposta cancelada é somente para consulta.' };
      if (prop.status === 'fechada') return { ok: false, erro: 'Proposta fechada não aceita novas respostas.' };
      if (!['comprador', 'corretorVenda', 'corretorCaptador'].includes(parte)) {
        return { ok: false, erro: 'Parte inválida.' };
      }
      if (parte !== PARTE_DO_PERFIL[perfilAtual()]) {
        return { ok: false, erro: 'Cada pessoa responde só pela própria parte. Troque o perfil na prévia.' };
      }
      if (!prop.envios?.[parte]) {
        return { ok: false, erro: 'Esta proposta ainda não foi enviada para esta parte aprovar.' };
      }
      if (!propostasDaAreaServico().some(p => p.id === id)) {
        return { ok: false, erro: 'Esta proposta não é do perfil ativo na prévia.' };
      }
      if (!aprovou && !String(motivo || '').trim()) {
        return { ok: false, erro: 'Escreva o motivo para não aprovar a proposta.' };
      }

      if (aprovou) {
        prop.aprovacoes[parte] = true;
        delete prop.recusas[parte];
        if (!Object.keys(prop.recusas).length && prop.status === 'voltou_grid') {
          prop.status = 'em_aprovacao_partes';
        }
      } else {
        prop.aprovacoes[parte] = false;
        prop.recusas[parte] = String(motivo).trim();
        prop.status = 'voltou_grid';
      }

      salvarDb(db);
      return { ok: true, proposta: clone(prop) };
    },
    cancelar(id, motivo) {
      if (!String(motivo || '').trim()) {
        return { ok: false, erro: 'Escreva o motivo do cancelamento.' };
      }
      const db = lerDb();
      const prop = db.propostas.find(p => p.id === id);
      if (!prop) return { ok: false, erro: 'Proposta não encontrada.' };
      const motivoBloq = bloqueio.cancelar(prop, perfilAtual());
      if (motivoBloq) return { ok: false, erro: motivoBloq };
      prop.status = 'cancelada';
      prop.motivoCancelamento = String(motivo).trim();
      salvarDb(db);
      limparRascunho(prop.id);
      return { ok: true, proposta: clone(prop) };
    },
    registrarMensagem(id, de, texto) {
      if (!String(texto || '').trim()) return { ok: false, erro: 'Escreva a mensagem.' };
      const db = lerDb();
      const prop = db.propostas.find(p => p.id === id);
      if (!prop) return { ok: false, erro: 'Proposta não encontrada.' };
      const em = window.LS?.agora ? window.LS.agora() : '30/12/2026 11:00';
      prop.mensagens.push({ de, em, texto: String(texto).trim() });
      salvarDb(db);
      return { ok: true, proposta: clone(prop) };
    },
    enviarLink(id, { perfil = perfilAtual(), destinos, canais } = {}) {
      const erroPerfil = erroPerfilInformado(perfil);
      if (erroPerfil) return { ok: false, erro: erroPerfil };
      const db = lerDb();
      const prop = db.propostas.find(p => p.id === id);
      const motivoBloq = bloqueio.enviarLink(prop, perfil);
      if (motivoBloq) return { ok: false, erro: motivoBloq };
      if (!destinos?.length) return { ok: false, erro: 'Escolha ao menos um destinatário.' };
      if (!canais?.length) return { ok: false, erro: 'Escolha ao menos uma forma de envio.' };
      if (destinos.includes('Vendedor') && !todosAprovaram(prop)) {
        return { ok: false, erro: bloqueio.enviarProprietario(prop) };
      }
      const em = window.LS?.agora ? window.LS.agora() : '30/12/2026 11:00';
      prop.linksEnviados.push({ para: destinos, canais, em });
      salvarDb(db);
      return { ok: true, proposta: clone(prop) };
    },
    resetar() {
      const ini = sementesIniciais();
      salvarDb(ini);
      salvarMapaRascunhos({ novo: rascunhoVazio() });
      definirContexto('novo');
      return { ok: true };
    }
  };

  function gerarScriptIA(dados) {
    const semConf = dados.possuiConfissao === 'Não' || dados.confissaoNaoAplica || dados.confissaoParte4NaoAplica;
    const valor = semConf
      ? 'Não se aplica'
      : parseMoeda(dados.valorConfissao) > 0
        ? formatarMoeda(dados.valorConfissao)
        : 'Não informado';
    const mesesDig = String(dados.qtdParcelasConfissao || '').replace(/\D/g, '');
    const meses = dados.parcelasConfissaoNaoAplica || semConf
      ? 'Não se aplica'
      : mesesDig || 'Não informado';
    const data = String(dados.dataPrimeiraParcela || '').trim() || 'Não informada';
    const juros = dados.correcaoJurosSimples || '1%';
    return [
      'Calcule a parcela mensal de uma confissão de dívidas, com juros simples.',
      '',
      'Valor da confissão: ' + valor,
      'Quantidade de meses: ' + meses,
      'Data da primeira parcela: ' + data,
      'Juros simples: ' + juros + ' ao mês',
      '',
      'Como calcular: divida o valor da confissão pela quantidade de meses. Sobre essa parcela, some os juros simples de cada mês: 1 mês de juros na 1ª parcela, 2 meses na 2ª, e assim até a última.',
      '',
      'Mostre uma tabela com: número da parcela, data de vencimento, valor sem juros, juros e valor a pagar. No final, mostre o total de juros e o total geral.'
    ].join('\n');
  }

  function variaveisContratuais(prop) {
    const d = prop.dados;
    const tot = calcularTotais(d);
    const imv = obterImovel(d.imovelId);
    const cmp = obterComprador(d.compradorId);
    const corr = obterCorrespondente(d.correspondenteId);
    return [
      { variavel: '{{codigo_proposta}}', valor: prop.id, origem: 'Proposta rápida' },
      { variavel: '{{imovel_titulo}}', valor: imv?.titulo || '', origem: 'Item 1' },
      { variavel: '{{imovel_endereco}}', valor: imv?.endereco || '', origem: 'Cadastro do imóvel' },
      { variavel: '{{comprador_nome}}', valor: cmp?.nome || '', origem: 'Item 3' },
      { variavel: '{{comprador_cpf}}', valor: cmp?.cpf || '', origem: 'Cadastro do comprador' },
      { variavel: '{{corretor_venda}}', valor: d.corretorVenda || '', origem: 'Item 4' },
      { variavel: '{{corretor_captador}}', valor: d.captador || '', origem: 'Item 5 (automático)' },
      { variavel: '{{lider_vendas}}', valor: d.liderVendas || '', origem: 'Item 6 (automático)' },
      { variavel: '{{correspondente_bancario}}', valor: corr?.nome || '', origem: 'Item 7' },
      { variavel: '{{tipo_proposta}}', valor: d.tipoProposta || '', origem: 'Item 2' },
      { variavel: '{{valor_proposta}}', valor: formatarMoeda(tot.valorVenda), origem: 'Item 9' },
      { variavel: '{{total_compra_despesas}}', valor: formatarMoeda(tot.totalCompra), origem: 'Item 23' },
      { variavel: '{{total_creditos}}', valor: formatarMoeda(tot.totalCreditos), origem: 'Item 31' },
      { variavel: '{{valor_financiamento}}', valor: tot.aVista ? 'Não se aplica' : formatarMoeda(tot.financ), origem: 'Item 30' },
      { variavel: '{{valor_confissao}}', valor: tot.confissao ? formatarMoeda(tot.confissao) : 'Não se aplica', origem: 'Item 32' },
      { variavel: '{{clausula_posse_chaves}}', valor: '', origem: 'Em branco (preencher no módulo de contratos)' },
      { variavel: '{{multa_rescisoria}}', valor: '', origem: 'Em branco (preencher no módulo de contratos)' }
    ];
  }

  window.ApiPropostaRapida = {
    PERFIS,
    IMOVEIS,
    COMPRADORES,
    CORRETORES,
    CAPTADORES,
    CORRESPONDENTES,
    MOBILIAS_PADRAO,
    CONSERTOS_PADRAO,
    CAMPOS_MOEDA,
    validarMoeda,
    parseMoeda,
    formatarMoeda,
    validarDataBr,
    rascunhoVazio,
    exemploCompleto,
    calcularTotais,
    calcularProgresso,
    errosCamposMoeda,
    validarCadastro,
    todosAprovaram,
    liderEAdmAprovaram,
    obterImovel,
    obterComprador,
    obterCorrespondente,
    contextoAtivo,
    definirContexto,
    lerRascunho,
    salvarRascunho,
    limparRascunho,
    iniciarNovaProposta,
    iniciarEdicao,
    motivoSemEdicao,
    PARTE_DO_PERFIL,
    perfilAtual,
    definirPerfil,
    obterPerfilObj,
    propostasDaAreaServico,
    lerCanaisMensagem,
    salvarCanaisMensagem,
    gerarScriptIA,
    variaveisContratuais,
    bloqueio,
    acoes
  };
})();
