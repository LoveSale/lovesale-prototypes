/* Minha Casa, Minha Vida · textos do PDF v4 do Armando (29/12/2026), copiados como estão. Conteúdo só de leitura.
   **assim** = negrito. Blocos: texto, aviso, comparar, faixas, tabela, cartoes, passos, lista e secao. */
(() => {
  'use strict';

  const SIMULADOR = ['O que o simulador pede', 'O que digitar', 'Exemplo'];
  const CAIXA = 'https://www.caixa.gov.br/';
  const CIDADES = 'https://www.gov.br/cidades/pt-br/';
  const PROGRAMA = CIDADES + 'acesso-a-informacao/acoes-e-programas/habitacao/programa-minha-casa-minha-vida/';

  // Pergunta 10: [fonte, o que informa, endereço, não oficial], na ordem do PDF.
  const FONTES = [
    ['Caixa', 'Renda e juros de 4% a 10%', CAIXA + 'voce/habitacao/minha-casa-minha-vida/urbana/Paginas/default.aspx'],
    ['Caixa', 'Classe Média: valor, juro, prazo e entrada', CAIXA + 'voce/habitacao/minha-casa-minha-vida/classe-media/Paginas/default.aspx'],
    ['Caixa', 'Parcela de até 30% e nome limpo', CAIXA + 'Downloads/habitacao-documentos-gerais/Cond_financ_FGTS.pdf'],
    ['Caixa', 'Idade + prazo (página de lotes)', CAIXA + 'voce/habitacao/lote-urbanizado/Paginas/default.aspx'],
    ['Caixa', 'Teto do imóvel por cidade', CAIXA + 'Downloads/fgts-tabela-municipios/TABELA_MUNICIPIOS_VIGENCIA_01JAN2026.xlsx'],
    ['Caixa', 'Comprovante de renda e documentos', CAIXA + 'Downloads/habitacao-documentos-gerais/Docbas-solicit-Cred-Imob_v02.pdf'],
    ['Caixa', 'Somar renda e lista da proposta', CAIXA + 'voce/habitacao/perguntas-frequentes-novos-financiamentos/Paginas/default.aspx'],
    ['Caixa', 'Simulador oficial', 'https://simuladorhabitacao.caixa.gov.br/'],
    ['Ministério das Cidades', 'Juros por renda, tetos e subsídio', PROGRAMA + 'mcmv-fgts'],
    ['Ministério das Cidades', 'Ajuda extra de estados e municípios',
      PROGRAMA + 'minha-casa-minha-vida-cidades/sobre-minha-casa-minha-vida-cidades/'],
    ['Ministério das Cidades', 'Mudanças de 2027', CIDADES + 'assuntos/noticias-1/noticia-mcid-n-2469'],
    ['Ministério do Trabalho', 'Mudanças de 2027',
      'https://www.gov.br/trabalho-e-emprego/pt-br/noticias-e-conteudo/2026/dezembro/' +
      'conselho-curador-do-fgts-aprova-reducao-de-juros-e-ampliacao-dos-limites-de-financiamento-do-minha-casa-minha-vida'],
    ['N8', 'Campos do simulador', 'https://n8incorporadora.com/blog/simulador-financiamento-caixa', true],
    ['Meu Apê em SP', 'Renda de MEI, autônomo e informal',
      'https://www.meuapeemsp.com.br/blog/minha-casa-minha-vida-para-mei-e-autonomos-como-comprovar-renda-em-2026', true],
    ['Vem pro Juca', 'Renda por tipo de trabalhador', 'https://vemprojuca.com/blog/comprovante-de-renda-por-tipo-de-trabalhador/', true]
  ];

  const PERGUNTAS = [
    {
      titulo: 'O que muda em 2027',
      blocos: [
        { tipo: 'aviso', icone: 'lampada',
          texto: 'Aprovado pelo Conselho do FGTS em 17/12/2026. O Ministério das Cidades informa que vale **a partir de 2027**, sem dizer o dia.' },
        { tipo: 'comparar', itens: [
          ['Renda de R$ 5.000,01 a R$ 7.600, cotista', '7,66%', '7,00%'],
          ['Renda de R$ 5.000,01 a R$ 7.600, não cotista', '8,16%', '7,50%'],
          ['Classe Média com renda de até R$ 11.600', '10,00%', '9,00%'],
          ['Teto do imóvel nas Faixas 1 e 2', 'até R$ 275 mil', 'até R$ 290 mil']
        ] }
      ]
    },
    {
      titulo: 'Em qual faixa o comprador entra?',
      blocos: [
        { tipo: 'texto', texto: 'Some a **renda bruta de toda a família** e veja a linha:' },
        { tipo: 'faixas', itens: [
          { nome: 'Faixa 1', renda: 'até R$ 3.200', imovel: 'R$ 210 mil a R$ 275 mil, conforme a cidade', subsidio: 'Sim, até R$ 55 mil *' },
          { nome: 'Faixa 2', renda: 'R$ 3.200,01 a R$ 5.000', imovel: 'R$ 210 mil a R$ 275 mil, conforme a cidade', subsidio: 'Sim, até R$ 55 mil *' },
          { nome: 'Faixa 3', renda: 'R$ 5.000,01 a R$ 9.600', imovel: 'R$ 400 mil', subsidio: 'Não' },
          { nome: 'Classe Média (Faixa 4)', renda: 'até R$ 13.000', imovel: 'R$ 600 mil', subsidio: 'Não' }
        ] },
        { tipo: 'aviso', icone: 'lampada',
          texto: '* Até R$ 65 mil na Região Norte. É o máximo: quanto menor a renda, maior o subsídio. A Caixa define o valor de cada família.' }
      ]
    },
    {
      titulo: 'Qual é o juro? (Sul, Sudeste e Centro-Oeste)',
      blocos: [
        { tipo: 'tabela', variante: 'juros', colunas: ['Renda da família', 'Cotista do FGTS', 'Não cotista'], linhas: [
          ['até R$ 2.160', '4,25% ao ano', '4,75% ao ano'],
          ['R$ 2.160,01 a R$ 2.850', '4,50%', '5,00%'],
          ['R$ 2.850,01 a R$ 3.200', '4,75%', '5,25%'],
          ['R$ 3.200,01 a R$ 3.500', '5,00%', '5,50%'],
          ['R$ 3.500,01 a R$ 4.000', '5,50%', '6,00%'],
          ['R$ 4.000,01 a R$ 5.000', '6,50%', '7,00%'],
          ['R$ 5.000,01 a R$ 9.600', '7,66%', '8,16%'],
          ['Classe Média, até R$ 13.000', '10,00%', '10,00%']
        ] },
        { tipo: 'aviso', icone: 'lampada', texto: 'No Norte e no Nordeste, o juro é 0,25 ponto menor para renda de até R$ 3.500.' }
      ]
    },
    {
      titulo: 'Como funciona o subsídio?',
      blocos: [
        { tipo: 'texto', texto: 'É um **desconto que o governo dá na compra do imóvel**, com dinheiro do FGTS. Não é empréstimo.' },
        { tipo: 'aviso', tom: 'amarelo', grande: true, icone: 'certo', texto: '**Esse valor não entra na dívida do comprador.**' },
        { tipo: 'cartoes', itens: [
          ['pessoa', 'Quem recebe', 'Só famílias com renda de até R$ 5.000 por mês (Faixas 1 e 2).'],
          ['dinheiro', 'Quanto é', 'No máximo R$ 55 mil (R$ 65 mil na Região Norte). Muitas famílias recebem menos.'],
          ['casa', 'O que define o valor', 'A renda da família e o local de moradia. Quem ganha menos recebe mais.'],
          ['direita', 'Para que serve', 'Baixar ou até zerar a entrada, ou diminuir o valor financiado e as parcelas.'],
          ['documento', 'Não é o FGTS do comprador', 'Ele pode usar os dois, o subsídio e o próprio saldo do FGTS.'],
          ['mais', 'Ajuda extra', 'Estados e municípios podem complementar, pelo Minha Casa, Minha Vida Cidades.']
        ] }
      ]
    },
    {
      titulo: 'Como conseguir aprovar o subsídio?',
      blocos: [
        { tipo: 'passos', itens: [
          'Fazer a simulação no site da Caixa, com a renda da família e a cidade do imóvel.',
          'Entregar os documentos ao correspondente bancário ou na agência da Caixa.',
          'A Caixa analisa e confirma o valor do subsídio.',
          'O desconto entra direto no contrato. O comprador não recebe o dinheiro na mão.'
        ] },
        { tipo: 'aviso', tom: 'amarelo', icone: 'alerta', texto: '**Atenção, corretor:** não prometa um valor antes da análise da Caixa.' }
      ]
    },
    {
      titulo: 'Regras que valem para o financiamento',
      blocos: [
        { tipo: 'cartoes', itens: [
          ['relogio', 'Prazo', 'Até 35 anos (420 meses).'],
          ['dinheiro', 'Parcela', 'No máximo 30% da renda bruta da família.'],
          ['pessoa', 'Idade', 'Idade do comprador + prazo não pode passar de 80 anos e 6 meses.'],
          ['casa', 'Entrada na Classe Média', 'No mínimo 20% do valor do imóvel.'],
          ['documento', 'FGTS', 'Pode ser usado como entrada ou para pagar parte das parcelas.'],
          ['casa', 'Outro imóvel', 'Não pode ter outro imóvel nem financiamento habitacional ativo.'],
          ['certo', 'Nome', 'Não pode estar em cadastro de devedores, como a Serasa.'],
          ['documento', 'Inscrição', 'A linha financiada não tem inscrição nem sorteio. Basta ter o crédito aprovado.']
        ] }
      ]
    },
    {
      titulo: 'O que deve ser digitado no simulador?',
      blocos: [
        { tipo: 'secao', titulo: 'Tela 1 – Dados do comprador', blocos: [
          { tipo: 'tabela', variante: 'exemplo', colunas: SIMULADOR, linhas: [
            ['CPF', 'CPF do comprador', 'CPF dele'],
            ['Data de nascimento', 'Se houver mais de um comprador, a do mais velho', '10/05/1990'],
            ['Celular', 'Celular do comprador, com DDD. A Caixa envia um código por SMS', '(13) 9....-....'],
            ['Renda bruta mensal', 'A soma da renda de todos que vão comprar, sem descontos', 'R$ 6.000'],
            ['Tem 3 anos de trabalho com FGTS?', 'Sim ou não. Pode somar todos os empregos. O "sim" baixa o juro até a Faixa 3', 'Sim'],
            ['Mais de um comprador ou dependente?', 'Sim ou não', 'Sim'],
            ['Autorização de uso dos dados', 'O próprio comprador deve autorizar', 'Autorizo'],
            ['Código do SMS', 'Os 6 números que chegam no celular', '6 números']
          ] }
        ] },
        { tipo: 'secao', titulo: 'Tela 2 – Dados do imóvel', blocos: [
          { tipo: 'tabela', variante: 'exemplo', colunas: SIMULADOR, linhas: [
            ['Tipo de imóvel', 'Residencial ou comercial. No Minha Casa, Minha Vida é sempre residencial', 'Residencial'],
            ['O que quer fazer', 'Comprar novo, comprar usado, terreno, construir, reformar ou imóvel da Caixa', 'Comprar usado'],
            ['Valor do imóvel', 'O valor real da venda', 'R$ 300.000'],
            ['Estado e cidade', 'Onde fica o imóvel, não onde o comprador mora', 'SP – Santos'],
            ['Já tem financiamento habitacional na Caixa?', 'Sim ou não', 'Não'],
            ['Já recebeu subsídio desde maio de 2005?', 'Sim ou não', 'Não'],
            ['Tem outro imóvel na mesma cidade?', 'Sim ou não', 'Não'],
            ['Quer trazer financiamento de outro banco?', 'Sim ou não', 'Não'],
            ['Compra direto da construtora?', 'Só aparece para imóvel na planta. O "sim" pode baixar o juro', 'Não aparece']
          ] }
        ] },
        { tipo: 'secao', titulo: 'Tela 3 – Escolha do financiamento', blocos: [
          { tipo: 'tabela', variante: 'exemplo', colunas: ['O que o simulador pede', 'O que escolher', 'Exemplo'], linhas: [
            ['Linha de crédito', 'A opção Minha Casa, Minha Vida, se aparecer', 'Minha Casa, Minha Vida'],
            ['Prazo', 'Quantos meses para pagar, até 420', '420 meses'],
            ['Sistema', 'SAC: a parcela começa maior e vai caindo. Price: a parcela começa menor', 'SAC']
          ] }
        ] },
        { tipo: 'secao', titulo: 'Tela 4 – Resultado', blocos: [
          { tipo: 'texto',
            texto: 'Aqui não é preciso digitar os dados de novo. Confira **entrada, subsídio, valor financiado, juro, primeira e última parcela**. ' +
              'Escolha a seguradora e clique em **Baixar resultado** para guardar. ' +
              'Para mudar a entrada, a parcela máxima, o prazo ou o sistema, clique em **Editar simulação**.' }
        ] },
        { tipo: 'secao', titulo: 'Erros que mudam o resultado', blocos: [
          { tipo: 'lista', icone: 'erro', itens: [
            'Digitar a renda de uma pessoa só, quando são dois compradores.',
            'Digitar a renda líquida em vez da bruta.',
            'Digitar um valor do imóvel diferente do real.',
            'Dizer ao comprador que a simulação já é aprovação. É só uma estimativa.'
          ] },
          { tipo: 'aviso', icone: 'lampada',
            texto: '**Só quer uma ideia rápida?** O simulador da Caixa tem uma calculadora que não pede CPF: ' +
              'basta a data de nascimento e a renda, a parcela desejada ou o valor do imóvel.' }
        ] }
      ]
    },
    {
      titulo: 'Como a renda pode ser provada para a Caixa?',
      blocos: [
        { tipo: 'texto', texto: 'Depende de como o comprador ganha. Procure a linha dele:' },
        { tipo: 'tabela', variante: 'renda', colunas: ['Tipo de comprador', 'Documento principal', 'Ajuda a reforçar'], linhas: [
          ['Carteira assinada', '3 últimos holerites', 'Carteira de Trabalho e Imposto de Renda'],
          ['Aposentado ou pensionista', 'Extrato do benefício, pelo Meu INSS', 'Imposto de Renda'],
          ['MEI', 'Declaração anual do MEI e extratos de 3 a 6 meses da conta pessoal', 'Notas fiscais, DECORE e Imposto de Renda'],
          ['Autônomo ou profissional liberal', 'Extratos de 6 a 12 meses e Imposto de Renda', 'DECORE, contratos e recibos'],
          ['Dono ou sócio de empresa', 'Pró-labore', 'DECORE, contrato social e Imposto de Renda'],
          ['Trabalho informal, sem CNPJ', 'Extratos de até 12 meses e DECORE', 'Comprovantes de Pix e recibos']
        ] },
        { tipo: 'aviso', icone: 'lampada', texto: '**DECORE** é uma declaração de renda feita por contador.' },
        { tipo: 'secao', titulo: 'O que a Caixa informa', blocos: [
          { tipo: 'lista', icone: 'certo', itens: [
            'O comprovante de renda deve ter no máximo **2 meses** de emissão.',
            'Pede também a última declaração do Imposto de Renda com recibo e a Carteira de Trabalho ou o extrato do FGTS.',
            '**Pode somar renda** com outra pessoa, sem limite de participantes. No financiamento com FGTS, a renda deve ser da família.',
            'A Caixa pode pedir outros documentos.'
          ] }
        ] },
        { tipo: 'secao', titulo: 'Dicas para quem não tem holerite', blocos: [
          { tipo: 'lista', icone: 'lampada', itens: [
            'Receber na mesma conta, no próprio nome. Dinheiro vivo não aparece.',
            'No MEI, vale o que a pessoa retira para ela, não o faturamento da empresa.',
            'O valor do extrato, da DECORE e do Imposto de Renda precisa combinar.'
          ] }
        ] },
        { tipo: 'aviso', tom: 'amarelo', icone: 'alerta',
          texto: '**Atenção, corretor:** nunca altere comprovante de renda. Documento falso é crime.' },
        { tipo: 'aviso', icone: 'lampada',
          texto: 'A tabela e as dicas vêm de guias do mercado, que não são da Caixa. ' +
            'Confirme a lista com o correspondente bancário antes de juntar os papéis.' }
      ]
    },
    {
      titulo: 'Confirmar no simulador da Caixa',
      blocos: [
        { tipo: 'cartoes', itens: [
          ['dinheiro', 'Entrada para imóvel usado',
            'No Sul e Sudeste pode ser maior. Pela regra anterior da Classe Média, só 60% do usado era financiado.'],
          ['casa', 'Teto exato de cada cidade nas Faixas 1 e 2', 'Está na tabela de municípios da Caixa, que não foi consultada aqui.']
        ] }
      ]
    },
    {
      titulo: 'Quais as fontes de informação?',
      blocos: [{ tipo: 'tabela', variante: 'fontes', colunas: ['Fonte', 'O que informa', 'Link'], linhas: FONTES }]
    }
  ];

  window.MinhaCasaTexto = Object.freeze({
    titulo: 'MINHA CASA, MINHA VIDA',
    mensagem: 'Selecione o conteúdo de seu interesse.',
    perguntas: PERGUNTAS,
    fontes: FONTES
  });
})();
