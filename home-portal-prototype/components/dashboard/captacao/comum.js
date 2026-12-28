/* Captação de imóveis · peças comuns dos cadastros de todos os tipos de imóvel menos Lojas (nascidas do módulo Lojas Comerciais).
   Cada tipo tem o próprio components/dashboard/<tipo>/dados.js, que monta window.CaptacaoDados com estas peças.
   As telas (captacao/app.js), as regras (lib/api/captacao.js) e as validações (lib/validation/captacao.js) são as mesmas para todos. */
window.CaptacaoComum = (() => {
  'use strict';

  const LS = window.LS;
  const f = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const op = (id, l, tipo = 'texto', extra = {}) => f(id, l, tipo, { req: false, ...extra });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const m = (titulo, de, para, linhas, botoes, extra = {}) => ({ titulo, de, para, linhas, botoes, ...extra });

  // Artigos que mudam com o nome do imóvel: "do terreno", "da casa". fem vem de MOD.fem.
  const genero = fem => (fem
    ? { o: 'a', O: 'A', do: 'da', sobre: 'sobre a', deste: 'desta', este: 'Esta', pelo: 'pela', outro: 'Outra', meu: 'minha', vendido: 'vendida', os: 'as' }
    : { o: 'o', O: 'O', do: 'do', sobre: 'sobre o', deste: 'deste', este: 'Este', pelo: 'pelo', outro: 'Outro', meu: 'meu', vendido: 'vendido', os: 'os' });

  // Captadores das captações de exemplo: as mesmas contas de Lojas (semente de Corretores e Líderes, botão "Quem sou eu").
  const CAPTADORES = {
    'CRT-0001': { id: 'CRT-0001', nome: 'Mariana Alves Ribeiro', lider: 'LID-0001' },
    'CRT-0002': { id: 'CRT-0002', nome: 'Rafael Martins Vieira', lider: 'LID-0001' },
    'LID-0001': { id: 'LID-0001', nome: 'Marcelo Tavares Lima', lider: 'LID-0001' },
    'LID-0002': { id: 'LID-0002', nome: 'Renata Lopes Andrade', lider: 'LID-0002' }
  };
  const CASADOS = ['Casado(a)', 'União estável'];
  const NAO_SEI = 'Não sei';
  const POR_LINK = { SIM: 'Sim · enviar o link agora', NAO: 'Não · eu preencho' };
  const SO_POSSE = 'Só posse';
  const INVENTARIO = 'Inventário em aberto';
  const OPCOES = {
    quantidade: ['1', '2', '3', '4 ou mais'],
    estadoCivil: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'],
    destino: ['Bolsa', 'Compra de outro imóvel', 'Outros'],
    documentacao: ['Escritura registrada', 'Contrato de compra e venda', SO_POSSE, 'Inventário concluído', INVENTARIO],
    naoSim: ['Não', 'Sim'],
    simNao: ['Sim', 'Não'],
    simNaoNaoSei: ['Sim', 'Não', NAO_SEI],
    naoSimNaoSei: ['Não', 'Sim', NAO_SEI],
    tiposDivida: ['IPTU atrasado', 'Condomínio atrasado', 'Financiamento / hipoteca', 'Penhora judicial', 'Taxas (água, prefeitura)', 'Outra'],
    garantias: ['Seguro fiança', 'Fiadores', '3 meses de caução'],
    chaves: ['Proprietário', 'Corretor captador', 'Amigo(a) próximo', 'Box de entrada com senha', 'Portaria eletrônica'],
    anuncios: ['Faça meu anúncio automático no Instagram', 'Faça meu anúncio automático no Facebook']
  };

  // ---------- números, medidas e dinheiro ----------
  // "80", "80,5", "1.200,00" e "80 m²" são o mesmo número. A unidade entra sozinha ao sair do campo (campo com un).
  const MEDIDA = /^([\d.,]+)\s*(?:metros?|mts?|m²|m2|m|t\/m²|t\/m2|kva|km|%)?\.?$/i;
  const NUMERO = /^(\d{1,3}(?:\.\d{3})+|\d{1,7})(?:[.,](\d{1,2}))?$/;
  function numero(v) {
    const corpo = MEDIDA.exec(String(v ?? '').trim());
    const x = corpo && NUMERO.exec(corpo[1]);
    return x ? +(x[1].replace(/\./g, '') + '.' + (x[2] || '0')) : NaN;
  }
  const decimal = (n, casas = n % 1 ? 2 : 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 2 });
  function comUnidade(v, un) {
    const n = numero(v);
    if (!Number.isFinite(n)) return String(v ?? '');
    return decimal(n) + (un === '%' ? '%' : ' ' + (un === 'metros' && n === 1 ? 'metro' : un));
  }
  const medida = v => (numero(v) > 0 ? '' : 'Use só o número, ex.: 10 ou 10,50.');
  const porcento = v => (numero(v) >= 0 && numero(v) <= 100 ? '' : 'Use um número de 0 a 100.');
  const inteiro = v => (/^\d{1,4}$/.test(String(v).trim()) ? '' : 'Use só números.');
  const m2 = n => (n > 0 ? decimal(n, 2) + ' m²' : '');
  const centavos = v => +LS.dig(v) || 0;
  const moeda = c => (c > 0 ? LS.mascara('moeda', String(Math.round(c))) : '');

  // Terreno regular: frente × fundos. Irregular: média da frente e dos fundos × média das laterais.
  function metragem(d) {
    const n = id => numero(d[id]);
    const total = d.irregular === 'Sim' ? ((n('frente') + n('fundos')) / 2) * ((n('lat_dir') + n('lat_esq')) / 2)
      : d.irregular === 'Não' ? n('frente') * n('profundidade') : 0;
    return Number.isFinite(total) ? total : 0;
  }
  function contaMetragem(d) {
    const total = m2(metragem(d));
    if (!total) return 'Preencha as medidas';
    const v = id => decimal(numero(d[id]));
    return d.irregular === 'Sim' ? total + ' = (' + v('frente') + ' + ' + v('fundos') + ')/2 × (' + v('lat_dir') + ' + ' + v('lat_esq') + ')/2'
      : total + ' (frente × fundos)';
  }
  // n: números dos campos no documento. profundidade: como o documento chama a segunda medida do terreno regular.
  function camposMedidas(n, profundidade) {
    const sim = d => d.irregular === 'Sim';
    const nao = d => d.irregular === 'Não';
    const metros = (id, l, se, ph) => f(id, l, 'texto', { un: 'metros', valida: medida, ph, se });
    return [
      metros('frente', n.frente + '. Frente (m)', d => !!d.irregular, 'Ex.: 10,00'),
      metros('profundidade', n.profundidade + '. ' + profundidade + ' (m)', nao, 'Ex.: 30,00'),
      f('metragem', n.total + '. Metragem total', 'cp-calc', { calc: contaMetragem, se: nao }),
      metros('fundos', n.fundos + '. Fundos (m)', sim, 'Ex.: 12,00'),
      metros('lat_dir', n.lat_dir + '. Lateral direita (m)', sim, 'Ex.: 30,00'),
      metros('lat_esq', n.lat_esq + '. Lateral esquerda (m)', sim, 'Ex.: 28,00'),
      f('metragem_aprox', n.aprox + '. Metragem total (aprox.)', 'cp-calc', {
        span: 2, calc: contaMetragem, se: sim, nota: 'O valor oficial é sempre o da matrícula ou do levantamento topográfico.'
      })
    ];
  }

  // Faixas de valor em lista: "De R$ 50 mil a R$ 100 mil" … e "Mais de R$ 2 milhões".
  const emReais = n => 'R$ ' + (n >= 1e6 ? decimal(n / 1e6) + (n >= 2e6 ? ' milhões' : ' milhão') : n >= 1000 ? decimal(n / 1000) + ' mil' : decimal(n));
  const faixas = (pontos, acima = true) => [
    ...pontos.slice(1).map((n, i) => 'De ' + emReais(pontos[i]) + ' a ' + emReais(n)), ...(acima ? ['Mais de ' + emReais(pontos.at(-1))] : [])
  ];

  // ---------- endereço (o CEP preenche rua, bairro e cidade) ----------
  const camposEndereco = (n, campoNumero) => [
    f('cep', n.cep + '. CEP', 'texto', { mask: 'cep', redesenhar: true }),
    campoNumero || f('numero', n.numero + '. Número', 'texto', { ph: 'Nº' }),
    f('rua', n.rua + '. Rua', 'texto', { span: 3, ph: 'Preenchida pelo CEP' }),
    f('bairro', n.bairro + '. Bairro', 'texto', { ph: 'Preenchido pelo CEP' }),
    f('cidade_uf', n.cidade + '. Cidade / UF', 'texto', { ph: 'Preenchida pelo CEP' })
  ];

  // ---------- proprietários (blocos p1_, p2_…) ----------
  // Só CPF em todos os tipos (pedido do gestor, 28/12/2026). Confere o dígito verificador; o resto do protótipo só confere a quantidade de números.
  const documento = v => (LS.validoOficial.cpf(LS.dig(v)) ? '' : 'O CPF não confere. Corrija os números.');
  // n: números dos campos. docPrimeiro: CPF antes do nome.
  function blocoProprietario(n, docPrimeiro) {
    return i => {
      const p = 'p' + i + '_';
      const casado = d => CASADOS.includes(d[p + 'civil']);
      const nome = f(p + 'nome', n.nome + '. Nome completo', 'texto', { span: 2, ph: 'Como na matrícula' });
      const doc = f(p + 'doc', n.doc + '. CPF', 'texto', { mask: 'cpf', ph: '000.000.000-00', valida: documento });
      return [
        ...(docPrimeiro ? [doc, nome] : [nome, doc]),
        f(p + 'cel', n.cel + '. Celular (WhatsApp)', 'texto', { mask: 'tel' }),
        f(p + 'email', n.email + '. E-mail', 'email', { span: 2, ph: 'nome@provedor.com' }),
        f(p + 'civil', n.civil + '. Estado civil', 'chips', { span: 3, opcoes: OPCOES.estadoCivil }),
        f(p + 'conj_nome', n.conj_nome + '. Nome do cônjuge', 'texto', { span: 2, ph: 'Nome completo', se: casado }),
        f(p + 'conj_cpf', n.conj_cpf + '. CPF do cônjuge', 'texto', { mask: 'cpf', valida: documento, se: casado })
      ];
    };
  }
  // destinos: opções do destino do capital. n.outros: número do campo "Se outros: qual?".
  // finalidade: { l, opcoes } da pergunta "Imóvel para". É a mesma do Financeiro (pedido de 28/12/2026): a resposta de um vale no outro.
  function secoesProprietarios(n, bloco, { destinos = OPCOES.destino, finalidade } = {}) {
    return d => [
      ...(finalidade ? [sec('PARTE 1 · FINALIDADE DO IMÓVEL', 'Os valores e os detalhes ficam para o cadastro Financeiro.', [
        f('finalidade', finalidade.l, 'chips', { span: 3, opcoes: finalidade.opcoes })
      ])] : []),
      sec('PARTE 1 · PROPRIETÁRIOS', 'Informe quantos são; cada um ganha o seu bloco. Não há limite: use ADICIONAR OUTRO PROPRIETÁRIO.', [
        f('qtd', n.qtd + '. Quantos proprietários?', 'chips', { span: 3, opcoes: OPCOES.quantidade })
      ]),
      ...Array.from({ length: +d.n || 0 }, (_, k) => sec('PROPRIETÁRIO ' + (k + 1), '', bloco(k + 1))),
      sec('PARTE 2 · CONTATO PARA VENDA', '', [f('contato', n.contato + '. Qual proprietário será o contato para venda?', 'cp-contato')]),
      sec('PARTE 3 · DESTINO E OBSERVAÇÕES', '', [
        op('destino', n.destino + '. Após a venda, qual será o destino do capital?', 'multi', { span: 3, opcoes: destinos }),
        op('destino_outros', n.outros + '. Se outros: qual?', 'area', { span: 3, linhas: 2, se: x => (x.destino || []).includes('Outros') }),
        op('obs', n.obs + '. Observações gerais', 'area', { span: 3, linhas: 5 })
      ])
    ];
  }

  // ---------- chaves, anúncios e declarações (como em Lojas, pedidos do gestor em 28/12/2026) ----------
  // Três campos numerados a partir de n.
  const etapaChaves = n => ({
    slug: 'chaves', nome: 'Chaves', titulo: 'Local das chaves', sub: 'Onde ficam as chaves do imóvel',
    secoes: [sec('PARTE 1 · CHAVES E VISITAÇÃO', 'Quem guarda as chaves e como é a visita.', [
      op('local', n + '. Local das chaves', 'chips', { span: 3, opcoes: OPCOES.chaves }),
      op('detalhes', n + 1 + '. Mais detalhes sobre chaves e visitação', 'area', { span: 3, linhas: 4 }),
      op('senha_box', n + 2 + '. Senha do box (não obrigatório)', 'texto', {
        ph: 'Digite a senha do box', dica: 'Só aparece para o corretor com visita marcada · a senha não é obrigatória'
      })
    ])]
  });
  // Última etapa. Em construção: não entra na porcentagem nem nas pendências.
  const ETAPA_ANUNCIOS = {
    slug: 'anuncios', nome: 'Meus Anúncios', titulo: 'Meus Anúncios', sub: '🚧 Em construção Armando', construcao: true,
    secoes: [sec('PARTE 1 · ANÚNCIOS AUTOMÁTICOS', 'Escolha um ou os dois.', [
      op('canais', 'Onde você quer anunciar este imóvel?', 'multi', { span: 3, opcoes: OPCOES.anuncios })
    ])]
  };
  // As duas declarações do final do cadastro 3. O texto da LGPD fala do imóvel e abre no VER TERMO.
  const ACEITE_LGPD = 'Li e aceito a Política de Privacidade (LGPD)';
  function secaoDeclaracoes(parte, codigo) {
    LS.termos.registrar(codigo, 'lgpd', {
      titulo: 'Política de Privacidade (LGPD)',
      texto: 'Estou de acordo com o uso dos dados pessoais deste cadastro pela Rede Love Sale somente para captar, anunciar e negociar este ' +
        'imóvel, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), e confirmo que o proprietário autorizou esse uso.'
    });
    return sec('PARTE ' + parte + ' · DECLARAÇÕES', '', [
      f('decl_verdade', 'Informações verdadeiras', 'aceite', {
        span: 3, html: 'Declaro que todas as informações preenchidas neste cadastro são verdadeiras e me responsabilizo por elas.'
      }),
      f('decl_lgpd', ACEITE_LGPD, 'aceite', { span: 3, html: LS.termos.rotulo(ACEITE_LGPD, codigo, 'lgpd') })
    ]);
  }
  // Financeiro: confissão de dívida, logo depois do valor de venda. Dois campos a partir de n.
  const confissaoDivida = (n, se) => [
    op('confissao', n + '. Proprietário estaria de acordo em receber parte da entrada e parte do financiamento em uma confissão de dívidas?', 'chips', {
      span: 3, opcoes: OPCOES.simNaoNaoSei, se
    }),
    op('confissao_obs', n + 1 + '. Detalhes da confissão de dívidas', 'area', { span: 3, linhas: 2, se })
  ];
  // Financeiro: o Sim abre os quatro campos da permuta, numerados a partir de n.
  function secaoPermuta(n, exemplo) {
    const se = d => d.permuta === 'Sim';
    return sec('PARTE 1 · PERMUTA', '', [
      op('permuta', 'Aceita permuta?', 'chips', { span: 3, opcoes: ['Sim', 'Não'] }),
      op('permuta_cidade', n + '. Permuta · qual cidade?', 'texto', { ph: 'Ex.: Santos / SP', se }),
      op('permuta_tipo', n + 1 + '. Permuta · qual tipo de imóvel?', 'texto', { ph: exemplo, se }),
      op('permuta_valor', n + 2 + '. Permuta · até quanto?', 'texto', { mask: 'moeda', se }),
      op('permuta_obs', n + 3 + '. Observações da permuta', 'area', { span: 3, linhas: 2, se })
    ]);
  }

  // ---------- dívidas (blocos d1_, d2_…) ----------
  const processo = (id, l, se) => op(id, l + '. Nº do processo (se houver)', 'texto', { ph: '0000000-00.0000.0.00.0000', se });
  // fixas: dívidas com bloco próprio, antes das outras ({ tipo, p: prefixo, titulo, l: rótulo do valor, valor, processo }).
  function secoesDividas({ n, imovel, fem, tipos = () => OPCOES.tiposDivida, fixas = [], aprox = null, nota = '' }) {
    const outros = d => tipos(d).filter(t => !fixas.some(x => x.tipo === t));
    return d => {
      const lista = [sec('PARTE 1 · EXISTEM DÍVIDAS?', nota, [
        f('existe', n.existe + '. Existem dívidas ' + genero(fem).sobre + ' ' + imovel + '?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei })
      ])];
      if (d.existe === 'Sim') {
        lista[0].campos.push(f('tipos', n.tipos + '. Se sim: quais?', 'multi', { span: 3, opcoes: tipos(d) }));
        if (aprox) lista[0].campos.push(aprox);
        fixas.filter(x => (d.tipos || []).includes(x.tipo)).forEach(x => lista.push(sec(x.titulo, '', [
          op(x.p + 'valor', x.valor + '. ' + x.l, 'texto', { mask: 'moeda' }),
          processo(x.p + 'processo', x.processo)
        ])));
        for (let i = 1; i <= (+d.n || 0); i++) {
          const p = 'd' + i + '_';
          lista.push(sec('DÍVIDA ' + i + (d[p + 'tipo'] ? ' · ' + d[p + 'tipo'] : ''), '', [
            f(p + 'tipo', 'Tipo da dívida', 'select', { opcoes: outros(d) }),
            f(p + 'credor', n.credor + '. Credor', 'texto', { ph: 'Ex.: Prefeitura de Santos' }),
            f(p + 'valor', n.valor + '. Valor aproximado', 'texto', { mask: 'moeda' }),
            processo(p + 'processo', n.processo)
          ]));
        }
      }
      lista.push(sec('PARTE 2 · OBSERVAÇÕES', '', [op('obs', n.obs + '. Observações gerais', 'area', { span: 3, linhas: 5 })]));
      return lista;
    };
  }
  const listaDividas = d => Array.from({ length: +d.n || 0 }, (_, k) => {
    const p = 'd' + (k + 1) + '_';
    return { tipo: d[p + 'tipo'] || '', credor: d[p + 'credor'] || '', valor: d[p + 'valor'] || '' };
  });

  // Regra das 72 horas: os textos são os mesmos em todos os tipos com prazo, só muda o nome do imóvel.
  const ADM = 'Rede Love ADM';
  const EQUIPE = 'Equipe Love Sale';
  const AO_CORRETOR = 'Corretor captador';
  // maisPrazo: como cada documento escreve o prazo na COD 1 ("72 horas" ou "3 dias").
  function mensagens72h({ um, fem, cadFotos, maisPrazo }) {
    const doUm = genero(fem).do + ' ' + um;
    const DO_UM = doUm.toUpperCase();
    return {
      1: m('Atenção vendedores / corretor', ADM, AO_CORRETOR, [
        'Para conseguir todas as informações do seu imóvel será necessário:',
        '1) Fazer o cadastro 1 e 2 para conseguir a exclusividade em nossa rede.',
        '2) Você terá mais ' + maisPrazo + ' para completar 100% dos cadastros.',
        '3) Com seu cadastro 100% completo você consegue os melhores relatórios e melhores anúncios no mercado.',
        '4) ~~Cuidado!~~ Após o prazo de 72 horas esse imóvel poderá ser cadastrado com exclusividade por qualquer outro corretor da rede ' +
          '(regra Love Sale).'
      ], ['ENTENDI · INICIAR CADASTRO'], { quando: 'Antes de iniciar o cadastro (na tela)', assinatura: 'Att. Administrador Rede.' }),
      2: m('Exclusividade garantida na rede!', ADM, AO_CORRETOR, [
        'Os cadastros 1 e 2 ' + doUm + ' [codigo_imovel] foram concluídos. A exclusividade é sua.',
        'Você tem 72 horas (até [data_limite]) para completar 100% dos cadastros.'
      ], ['CONTINUAR PARA O CADASTRO 3'], { quando: 'Ao concluir os cadastros 1 e 2', sugerida: true }),
      3: m('Corretor! Seu prazo de 72 horas está acabando', ADM, AO_CORRETOR, [
        'Faltam [horas] horas para completar 100% do cadastro ' + doUm + ' [codigo_imovel].',
        '~~Cuidado!~~ Após o prazo, esse imóvel poderá ser cadastrado com exclusividade por qualquer outro corretor da rede.'
      ], ['COMPLETAR CADASTRO AGORA'], { quando: 'Faltando 24 horas e 6 horas para o fim do prazo', sugerida: true }),
      4: m('Prazo de 72 horas encerrado', ADM, AO_CORRETOR, [
        'O cadastro ' + doUm + ' [codigo_imovel] não chegou a 100% no prazo.',
        'Pela regra Love Sale, esse imóvel já pode ser cadastrado com exclusividade por qualquer outro corretor da rede.'
      ], ['ABRIR CADASTRO ' + DO_UM], { quando: 'Quando o prazo vence sem o cadastro em 100%', sugerida: true }),
      5: m('Cadastro ' + doUm + ' enviado!', ADM, AO_CORRETOR, [
        'O cadastro ' + doUm + ' [codigo_imovel] foi enviado para a Rede Love Sale.',
        'O cadastro está em análise na ADM.',
        'Agora você já pode usar os botões de acesso: SPC e Serasa e contrato de exclusividade. Os anúncios liberam quando a ADM aprovar.'
      ], ['VER BOTÕES DE ACESSO ' + DO_UM], { quando: 'Ao clicar em ENVIAR CADASTRO ' + DO_UM, sugerida: true }),
      6: m('Olá corretor! Imóvel já em nossa rede', EQUIPE, 'Corretor que está cadastrando', [
        'Ao colocar o endereço do novo imóvel captado foi identificado que esse imóvel já se encontra na rede de maneira exclusiva.',
        'O corretor captador: [nome_captador].',
        'A exclusividade será mantida até que a venda seja concluída ou caso o captador não cumpra as regras de atualização do imóvel.'
      ], ['ENTENDI'], { quando: 'Ao digitar CEP e endereço no cadastro 2, se o imóvel já existir na rede', assinatura: 'Equipe Love Sale.' }),
      7: m('Fotos ' + doUm, EQUIPE, AO_CORRETOR, ['A rede irá aceitar 10 fotos no mínimo e 30 fotos no máximo.'],
        ['ENTENDI · ANEXAR FOTOS'], { quando: 'Antes do cadastro ' + cadFotos + ' (fotos)', assinatura: 'Att… Equipe.' }),
      9: m('Cadastro recusado pela ADM', ADM, AO_CORRETOR, ['A ADM recusou o cadastro ' + doUm + ' [codigo_imovel].', 'Motivo: [motivo]'], ['ENTENDI'],
        { quando: 'Quando a ADM clica em Recusar', sugerida: true })
    };
  }
  // Mensagens de Lojas pedidas pelo gestor em todos os tipos: antes dos proprietários (24) e ao terminar o cadastro 3 (25).
  const DIAS_EQUIPE = [5, 10, 15, 30, 45];
  const mensagensDeLojas = () => ({
    24: m('Informações dos proprietários!', ADM, AO_CORRETOR, [
      'Vale lembrar que os dados dos vendedores serão mantidos em sigilo pela Rede Love Sale.',
      'A rede irá enviar uma mensagem ao zap dos vendedores confirmando a autenticidade.',
      'Sua captação com exclusividade estará protegida em nossa rede.'
    ], ['ENTENDI · PREENCHER O CADASTRO 1'], { quando: 'Antes do cadastro 1 (proprietários)', assinatura: 'Att. Equipe Love.' }),
    25: m('Você pode manter esse imóvel por um período somente com sua equipe', ADM, AO_CORRETOR,
      ['Quero manter o imóvel somente para minha equipe por:'], ['CONFIRMAR E CONTINUAR'], { quando: 'Logo depois do cadastro 3' })
  });
  const TERMOS_EQUIPE = {
    6: { titulo: 'Captação exclusiva', quem: AO_CORRETOR,
      texto: 'Estou ciente e concordo que o imóvel será minha captação exclusiva ^^quando estiver na rede disponível a todos os corretores.^^' },
    7: { titulo: 'Período só com a equipe', quem: AO_CORRETOR,
      texto: 'Entendo, pelas regras da Love Sale, que durante o prazo escolhido qualquer outro corretor poderá cadastrar e conseguir a ' +
        '^^exclusividade PERMANENTE na rede.^^' }
  };
  const alertaDocumentacao = d => ([SO_POSSE, INVENTARIO].includes(d.tipo)
    ? 'Atenção: documentação como "' + d.tipo + '". A venda pode exigir etapas a mais.' : '');
  const termos72h = (um, fem) => ({
    1: { titulo: 'Autorização de venda', quem: 'Proprietário(s)',
      texto: 'Autorizo a venda ' + genero(fem).do + ' ' + genero(fem).meu + ' ' + um + ' pela Rede Love Sale, com a comissão de 6% e o prazo informado.' },
    2: { titulo: 'Regra das 72 horas', quem: AO_CORRETOR,
      texto: 'Estou ciente de que, se o cadastro não chegar a 100% em 72 horas, outro corretor da rede poderá cadastrar este imóvel com exclusividade.' },
    3: { titulo: 'Dados dos proprietários · LGPD', quem: 'Proprietário(s)',
      texto: 'Autorizo a Rede Love Sale a usar meus dados para a venda ou locação ' + genero(fem).do + ' ' + um + ' e para pedir as certidões necessárias.' },
    ...TERMOS_EQUIPE
  });
  // Os 7 botões de acesso da tela final (tipos com a regra das 72 horas). [ação, ícone, texto, termo do proprietário, destino]
  const acoes72h = [
    { v: 'SPC', ico: '🔎', curto: 'Quero SPC', txt: 'Quero SPC e Serasa dos proprietários', termo: 3,
      destino: 'Vai em grid para o correspondente bancário (grid 3).' },
    { v: 'CONTRATO', ico: '🖋', curto: 'Venda exclusiva', txt: 'Quero fazer contrato de exclusividade com proprietários', termo: 0,
      destino: 'Abre o setor de contratos. A assinatura digital entra com o backend.' },
    { v: 'INSTAGRAM', ico: '📸', curto: 'Instagram', txt: 'Quero fazer anúncio Instagram', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'FACEBOOK', ico: '👍', curto: 'Facebook', txt: 'Quero fazer anúncio Facebook', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'GRUPO_ZAP', ico: '💬', curto: 'Grupo de zap', txt: 'Quero enviar para meu grupo de zap', termo: 1, anuncio: true, zap: true,
      destino: 'Destino a definir pelo gestor.' },
    { v: 'PORTAIS', ico: '🏠', curto: 'Zap, VivaReal e OLX', txt: 'Quero anunciar ZAP – VivaReal – OLX', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'CHAVES_NA_MAO', ico: '🔑', curto: 'Chaves na Mão', txt: 'Quero anunciar Chaves na Mão', termo: 1, anuncio: true,
      destino: 'Destino a definir pelo gestor.' }
  ];
  // Grades 1 a 4 dos tipos com a regra das 72 horas (textos da seção 7 dos documentos de Apartamentos e Galpões).
  // A primeira aba da ADM é a mesma de Lojas Comerciais: todas as captações.
  const CAPTACOES = { id: 'captacoes', aba: 'Captações', titulo: 'Captações' };
  const grades72h = ({ nome, plural, fem, etapas }) => {
    const P = plural.toUpperCase();
    const os = genero(fem).os;
    return [
      CAPTACOES,
      { id: 'rede', aba: 'Na rede', titulo: 'GRID 2 · ' + P + ' DA REDE',
        origem: P[0] + plural.slice(1) + ' enviad' + os + ' (cadastro 100%) e aprovad' + os + ' pela ADM',
        destino: 'Área de trabalho dos corretores da rede (a definir)' },
      { id: 'spc', aba: 'SPC e Serasa', titulo: 'GRID 3 · SPC E SERASA DOS PROPRIETÁRIOS',
        origem: 'Botão 1 da tela final · QUERO SPC E SERASA DOS PROPRIETÁRIOS', destino: 'Área de trabalho do correspondente bancário' },
      { id: 'vencidos', aba: 'Prazos vencidos', titulo: 'GRID 4 · PRAZOS DE 72 HORAS VENCIDOS',
        origem: 'Prazo de 72 horas encerrado sem cadastro 100% (mensagem COD 4)', destino: 'Área de trabalho da ADM' },
      ...gradesAprovacao(nome).map((g, i) => ({ ...g, titulo: 'GRID ' + (5 + i) + ' · ' + g.titulo }))
    ];
  };

  // ---------- peças de Salas Comerciais e Sítios e Chácaras (nascidas do documento de Apartamentos) ----------
  const temVenda = d => !!d.finalidade && d.finalidade !== 'Locação';
  const temLocacao = d => ['Locação', 'Venda e locação'].includes(d.finalidade);
  const alugado = d => /^Alugad/.test(d.situacao || '');
  const TRANSACAO = { VENDA: 'Venda', TEMPORADA: 'Locação temporada', PERMANENTE: 'Locação permanente' };
  const MSG_DOCUMENTO = m('Atenção! CPF não confere', EQUIPE, AO_CORRETOR, ['Atenção! CPF não confere em nosso cadastro.'], ['CORRIGIR CPF'],
    { quando: 'No cadastro 1, quando o CPF digitado não passa na conferência (dígito verificador)' });
  const COMISSAO = 6;
  const A_COMBINAR = 'Valor a combinar'; // o valor de venda não é obrigatório nas regras novas
  const MIL = 1000;
  const MENSAL = faixas([40, 100, 200, 300, 400, 500, 750, MIL, 1500, 2 * MIL, 3 * MIL]);
  const FAIXAS = {
    venda: faixas([50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000, 1250, 1500, 1750, 2000].map(n => n * MIL)),
    aluguel: faixas([500, MIL, 1500, 2 * MIL, 3 * MIL, 4 * MIL, 5 * MIL, 7500, 10 * MIL, 15 * MIL, 20 * MIL, 30 * MIL, 50 * MIL, 100 * MIL], false),
    diaria: faixas([50, 100, 200, 300, 400, 500, 750, MIL, 1500, 2 * MIL], false)
  };
  function valor(r) {
    const v = r.dados.financeiro;
    if (temVenda(v) && centavos(v.valor_venda)) return moeda(centavos(v.valor_venda));
    return temLocacao(v) && centavos(v.aluguel) ? moeda(centavos(v.aluguel)) + ' / mês' : '—';
  }
  const FINALIDADES = ['Venda', 'Locação', 'Venda e locação'];
  // A finalidade do cadastro 1 já deixa escolhida a transação do cadastro 2, quando a opção é a mesma.
  function transacaoInicial(d, dados) {
    const { finalidade } = dados.proprietarios;
    const campo = window.CaptacaoDados.etapas.find(e => e.slug === 'inicial').secoes.flatMap(s => s.campos).find(x => x.id === 'transacao');
    if (!d.transacao && campo?.opcoes.includes(finalidade)) d.transacao = finalidade;
  }
  // A transação do cadastro do imóvel já deixa escolhida a finalidade no Financeiro.
  function finalidadeInicial(d, dados) {
    const t = dados.inicial.transacao;
    if (!d.finalidade && t) d.finalidade = /^Venda/.test(t) ? t : 'Locação';
  }

  const BOTAO_COMISSAO = op('regras_comissao', '', 'cp-botao', { act: 'cp-comissao', txt: 'Regras da comissão', azul: true });
  // Financeiro: 23 campos numerados a partir de n. temCondominio(d): o imóvel paga condomínio.
  // imposto: campo do IPTU no lugar do padrão (Sítios: ITR na zona rural). noCusto(d): o que soma ao aluguel, em centavos.
  function secoesFinanceiro({ n, imovel, exemploPermuta, temCondominio = () => true, imposto, noCusto, custoTxt = 'aluguel + IPTU + condomínio' }) {
    const sim = id => d => d[id] === 'Sim';
    const parte = (v, pct) => moeda((centavos(v) * pct) / 100);
    const somar = noCusto || (d => centavos(d.iptu_mes) + (temCondominio(d) ? centavos(d.condominio) : 0));
    const custo = d => (centavos(d.aluguel) ? moeda(centavos(d.aluguel) + somar(d)) + ' por mês' : 'Depende do aluguel pedido');
    const l = (i, txt) => n + i + '. ' + txt;
    return [
      secaoPermuta(n, exemploPermuta),
      sec('PARTE 2 · VALORES', '', [
        f('finalidade', l(4, imovel + ' para'), 'chips', { span: 3, opcoes: FINALIDADES }),
        f('valor_venda', l(5, 'Valor de venda'), 'texto', { mask: 'moeda', se: temVenda }),
        ...confissaoDivida(n + 6, temVenda),
        f('valor_entrada', l(8, 'Valor de entrada (20%)'), 'cp-calc', { calc: d => parte(d.valor_venda, 20) || 'Depende do valor de venda', se: temVenda }),
        f('condominio', l(9, 'Valor do condomínio (mês)'), 'texto', { mask: 'moeda', se: temCondominio }),
        ...(imposto ? imposto(n + 10) : [op('iptu_mes', l(10, 'Valor do IPTU mensal'), 'texto', { mask: 'moeda' })]),
        op('financiamento', l(11, 'Aceita financiamento bancário?'), 'chips', { span: 2, opcoes: OPCOES.simNao, se: temVenda }),
        f('aceita_veiculo', l(12, 'Estuda carro ou moto como parte do pagamento?'), 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei, se: temVenda }),
        op('valor_veiculo', l(13, 'Se sim: até qual valor?'), 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_veiculo === 'Sim' }),
        f('aceita_imovel', l(14, 'Estuda imóvel como parte do pagamento?'), 'chips', { span: 3, opcoes: OPCOES.naoSim, se: temVenda }),
        op('valor_imovel', l(15, 'Se sim: até qual valor?'), 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_imovel === 'Sim' })
      ]),
      { ...sec('PARTE 3 · COMISSÃO', '', [
        f('comissao', l(16, 'Comissão fechada com os proprietários'), 'cp-calc', {
          span: 2, ver: true, base: COMISSAO + '% (fixo)', calc: d => parte(d.valor_venda, COMISSAO) || 'informe o valor de venda'
        }),
        op('acima', l(17, 'Proprietário permite ganhos acima de 6%?'), 'chips', { span: 3, opcoes: OPCOES.simNao }),
        op('comissao_max', l(18, 'Valor da comissão máxima'), 'select', { opcoes: ['7%', '8%', '9%', '10%'], se: sim('acima') }),
        op('bonus', l(19, 'Existe bônus de comissão?'), 'area', { span: 3, linhas: 2 }),
        BOTAO_COMISSAO
      ]), se: temVenda },
      { ...sec('PARTE 4 · LOCAÇÃO', '', [
        op('aluguel', l(20, 'Aluguel pedido / mês'), 'texto', { mask: 'moeda' }),
        op('custo', 'Custo na locação (' + custoTxt + ')', 'cp-calc', { span: 2, calc: custo }),
        op('garantias', l(21, 'Garantia aceita'), 'multi', { span: 3, opcoes: [...OPCOES.garantias, 'Somente locatário sem garantia'] })
      ]), se: temLocacao },
      sec('PARTE 5 · OBSERVAÇÕES', '', [op('obs', l(22, 'Observações gerais'), 'area', { span: 3, linhas: 5 })])
    ];
  }

  // Dívidas com condomínio e imposto em blocos próprios: 12 campos a partir de n (o total é o n + 10, calculado pela tela).
  function dividasComFixas({ n, imovel, fem, imposto = 'IPTU', temCondominio = () => true, extras = [] }) {
    const COND = 'Condomínio atrasado';
    const IMPOSTO = imposto + ' atrasado';
    const todos = OPCOES.tiposDivida.flatMap(t => (t === 'IPTU atrasado' ? [IMPOSTO] : t === 'Outra' ? [...extras, t] : [t]));
    return {
      total: n + 10,
      fixas: { [COND]: 'cond_', [IMPOSTO]: 'iptu_' },
      secoes: secoesDividas({
        imovel, fem, n: { existe: n, tipos: n + 1, credor: n + 7, valor: n + 8, processo: n + 9, obs: n + 11 },
        tipos: d => todos.filter(t => t !== COND || temCondominio(d)),
        aprox: op('aprox', n + 2 + '. Valor aproximado das dívidas?', 'texto', { mask: 'moeda' }),
        fixas: [
          { tipo: COND, p: 'cond_', titulo: 'CONDOMÍNIO EM ATRASO', l: 'Valor do condomínio em atraso', valor: n + 3, processo: n + 4 },
          { tipo: IMPOSTO, p: 'iptu_', titulo: imposto.toUpperCase() + ' EM ATRASO', l: 'Valor do ' + imposto + ' em atraso', valor: n + 5,
            processo: n + 6 }
        ]
      })
    };
  }

  // ---------- regras novas (documentos de Casas e Terrenos, 24/12/2026) · Casas, Terrenos, Salas Comerciais e Sítios e Chácaras ----------
  // Só os 3 primeiros cadastros são obrigatórios: nos outros, nenhum campo trava nem vira pendência.
  const soOpcionais = secoes => {
    const livre = lista => lista.map(s => ({ ...s, campos: s.campos.map(x => ({ ...x, req: false })) }));
    return typeof secoes === 'function' ? d => livre(secoes(d)) : livre(secoes);
  };
  const etapasNovas = etapas => etapas.map(e => (e.obrigatoria ? e : { ...e, secoes: soOpcionais(e.secoes) }));
  const REGRAS_NOVAS = {
    REGRAS_NOVAS: true,
    PRAZO_HORAS: 72, HORAS_AVISO: [24, 6],
    MESES_EXCLUSIVIDADE: 12,
    TERMO_INICIO: 0
  };
  const MIDIA = { min: 4, ouVideo: true }; // 4 fotos ou 1 vídeo
  // Textos dos documentos. nome: como o documento chama o imóvel ("imóvel" em Casas, "terreno" em Terrenos).
  function mensagensNovas({ um, fem, nome, bonus, antes }) {
    const g = genero(fem);
    const doUm = g.do + ' ' + um + ' [codigo_imovel]';
    const NOME = nome.toUpperCase();
    const VER_REGRAS = 'Ver regras';
    const lida = (titulo, linhas, quando, extra = {}) => m(titulo, ADM, AO_CORRETOR, linhas, ['Continuar'], { quando, ...extra });
    const sua = (titulo, linhas, botao, quando) => m(titulo, ADM, AO_CORRETOR, linhas, [botao], { quando, sugerida: true });
    return {
      captacao: m('CAPTAÇÃO EXCLUSIVA NA REDE', ADM, AO_CORRETOR, [
        'Para conseguir que sua captação seja exclusiva:', '1. Obrigatório fazer os 3 primeiros cadastros.',
        '2. Você terá 72 horas para fazer os demais cadastros e conseguir exclusividade de vendas desse imóvel.'
      ], ['Continuar', VER_REGRAS], { quando: 'Antes do primeiro cadastro' }),
      parabens: m('PARABÉNS!!!', ADM, AO_CORRETOR, [
        'Você efetuou os 3 primeiros cadastros completos.', 'Você poderá manter a exclusividade do ' + nome + ' na rede pelo prazo de 12 meses.',
        'Está muito próximo de conseguir isso.',
        'Você terá 72 horas para completar os cadastros e conseguir exclusividade permanente na rede.', 'Dúvidas? Favor consultar regras.'
      ], ['Continuar', VER_REGRAS], { quando: 'Quando terminar o cadastro 3', assinatura: 'Att. Equipe de gestão de imóveis.' }),
      informacoes: lida('INFORMAÇÕES DO ' + NOME, ['Cadastre o máximo de informações possíveis, mas não será obrigatório.'],
        'Antes de entrar nos cadastros ' + antes.informacoes),
      midia: lida('FOTOS OU VÍDEO', ['Você precisa inserir pelo menos 4 fotos do ' + nome + ' para sua exclusividade ou 1 vídeo do ' + nome +
        ', o que for melhor para você.'], 'Antes de abrir o cadastro ' + antes.midia),
      documentos: lida('DOCUMENTOS DO ' + NOME, ['Você não precisa completar esse cadastro para conseguir sua exclusividade do ' + nome + '.'],
        'Antes de iniciar o cadastro ' + antes.documentos),
      comissao: m('REGRAS DA COMISSÃO', ADM, AO_CORRETOR, ['A comissão fechada com os proprietários é de 6% (fixo).', ...bonus], ['Entendi'],
        { quando: 'Ao clicar no botão Regras da comissão (cadastro ' + antes.comissao + ')' }),
      prazo: sua('Corretor! Seu prazo de 72 horas está acabando', [
        'Faltam [horas] horas para ' + g.o + ' ' + um + ' [codigo_imovel] ter 4 fotos ou 1 vídeo.', 'Falta: [lista de pendências].',
        '~~Cuidado!~~ Sem isso, você fica sem a exclusividade do imóvel.'
      ], 'COMPLETAR CADASTRO AGORA', 'Faltando 24 horas e 6 horas para o fim do prazo e quando o líder clica em Avisar o prazo'),
      vencido: sua('Prazo de 72 horas encerrado', [
        'O cadastro ' + doUm + ' não recebeu 4 fotos ou 1 vídeo no prazo.', 'Você ficou sem a exclusividade do imóvel. O cadastro continua salvo.'
      ], 'ABRIR CADASTRO', 'Quando as 72 horas vencem sem 4 fotos ou 1 vídeo'),
      enviado: m('Cadastro enviado', ADM, AO_CORRETOR, ['Cadastro enviado com sucesso.', 'O cadastro ' + doUm + ' está em análise na ADM.'], ['ENTENDI'],
        { quando: 'Ao clicar em ENVIAR CADASTRO ' + (g.do + ' ' + um).toUpperCase() }),
      recusado: sua('Cadastro recusado pela ADM', ['A ADM recusou o cadastro ' + doUm + '.', 'Motivo: [motivo]'], 'ENTENDI',
        'Quando a ADM clica em Recusar'),
      spc: m('Consulta SPC e Serasa', ADM, 'Proprietário', [
        'Olá, [nome do proprietário]!', 'Para dar segurança à venda, pedimos sua autorização para consultar SPC e Serasa no seu CPF.',
        'A consulta só é feita depois do seu aceite.'
      ], ['LER E RESPONDER'], { quando: 'No botão Quero SPC · vai ao zap de cada proprietário', sugerida: true }),
      pedidoSpc: m('Novo pedido de consulta', ADM, 'Correspondente bancário', [
        'Há um novo pedido de SPC e Serasa ' + doUm + '.', 'O aceite do proprietário já está registrado.'
      ], ['ABRIR GRID'], { quando: 'Quando o proprietário aceita a consulta', sugerida: true }),
      encerrada: sua('Exclusividade encerrada', [
        'O prazo de 12 meses de exclusividade ' + doUm + ' terminou.', 'O imóvel pode ser captado por outro corretor.'
      ], 'ENTENDI', 'Quando terminam os 12 meses de exclusividade'),
      vendido: m(um[0].toUpperCase() + um.slice(1) + ' ' + g.vendido, ADM, 'Corretor e rede', [
        g.O + ' ' + um + ' [codigo_imovel] foi ' + g.vendido + '.', 'Todos os anúncios devem ser retirados.'
      ], ['ENTENDI'], { quando: 'Quando o captador marca como ' + g.vendido, sugerida: true })
    };
  }
  // Texto do botão "Ver regras": só o que está no fluxo dos documentos, até o texto oficial entrar no módulo de Termos.
  const REGRAS_CAPTACAO = [
    'Os cadastros 1, 2 e 3 são obrigatórios. Os outros não são.',
    'Com os 3 primeiros prontos, o corretor tem 72 horas para anexar 4 fotos ou 1 vídeo e garantir a exclusividade.',
    'Depois do cadastro 3, o corretor escolhe: o imóvel fica só com a equipe (5 a 45 dias) ou vai para toda a rede.',
    'Sem 4 fotos ou 1 vídeo em 72 horas, o corretor fica sem a exclusividade do imóvel.',
    'Documentos e certidões não são precisos para a exclusividade.',
    'Depois do envio, a ADM aprova ou recusa.',
    'Com a aprovação da ADM, o imóvel entra na rede com 12 meses de exclusividade e pode ser anunciado.',
    'Quando o imóvel é vendido, os anúncios são retirados.'
  ];
  const termosNovos = (um, fem) => {
    const g = genero(fem);
    return {
      3: { titulo: 'Consulta SPC e Serasa', quem: 'Proprietário',
        texto: 'Autorizo a consulta do meu CPF no SPC e na Serasa, somente para a negociação ' + g.deste + ' ' + um + '.' },
      ...TERMOS_EQUIPE
    };
  };
  // curto: texto do botão no grid do captador. txt: texto da tela final.
  const ACAO_NOVA = {
    SPC: { v: 'SPC', ico: '🔎', curto: 'Quero SPC', txt: 'Quero SPC e Serasa dos proprietários',
      destino: 'O pedido vai para o proprietário autorizar. Depois, para o correspondente bancário.' },
    CONTRATO: { v: 'CONTRATO', ico: '🔒', curto: 'Venda exclusiva', txt: 'Quero fazer contrato de exclusividade com proprietários',
      destino: 'O contrato vai para o setor de contratos. A assinatura digital entra com o backend.' },
    CONSTRUTORES: { v: 'CONSTRUTORES', ico: '🏗️', curto: 'Construtores', txt: 'Quero enviar para meus construtores', anuncio: true,
      destino: 'Anexe até 3 planilhas de construtores.' },
    INSTAGRAM: { v: 'INSTAGRAM', ico: '📸', curto: 'Instagram', txt: 'Quero fazer anúncio Instagram', anuncio: true,
      destino: 'Anúncio pronto para revisar e publicar.' },
    FACEBOOK: { v: 'FACEBOOK', ico: '👍', curto: 'Facebook', txt: 'Quero fazer anúncio Facebook', anuncio: true,
      destino: 'Anúncio pronto para revisar e publicar.' },
    GRUPO_ZAP: { v: 'GRUPO_ZAP', ico: '💬', curto: 'Grupo de zap', txt: 'Quero enviar para meu grupo de zap', anuncio: true, zap: true,
      destino: 'Texto pronto para o seu grupo.' },
    PORTAIS: { v: 'PORTAIS', ico: '🏠', curto: 'Zap, VivaReal e OLX', txt: 'Quero anunciar ZAP – VivaReal – OLX', anuncio: true,
      destino: 'Anúncio pronto para revisar e publicar.' },
    CHAVES_NA_MAO: { v: 'CHAVES_NA_MAO', ico: '🔑', curto: 'Chaves na Mão', txt: 'Quero anunciar Chaves na Mão', anuncio: true,
      destino: 'Anúncio pronto para revisar e publicar.' }
  };
  const acoesNovas = (...codigos) => codigos.map(c => ACAO_NOVA[c]);
  // Grids da ADM iguais em todos os tipos: o que foi enviado, por situação.
  const gradesAprovacao = nome => [
    { id: 'pendentes', aba: 'Pendentes', titulo: 'CADASTRO DE ' + nome.toUpperCase() + ' · PENDENTES', origem: 'Botão ENVIAR CADASTRO',
      destino: 'Aprovação da ADM' },
    { id: 'cadastrados', aba: 'Cadastrados', titulo: 'CADASTRO DE ' + nome.toUpperCase() + ' · CADASTRADOS', origem: 'Botão Quero aprovar',
      destino: 'Rede Love Sale' },
    { id: 'recusados', aba: 'Recusados', titulo: 'CADASTRO DE ' + nome.toUpperCase() + ' · RECUSADOS', origem: 'Botão Recusar', destino: 'Fim do cadastro' }
  ];
  function gradesNovas({ nome, plural, fem, extras = [] }) {
    const P = plural.toUpperCase();
    const os = genero(fem).os;
    return [
      CAPTACOES,
      ...gradesAprovacao(nome),
      { id: 'cadastro', aba: 'Em cadastro', titulo: P + ' EM CADASTRO', origem: 'Cadastros ainda não enviados', destino: 'Área do corretor captador' },
      { id: 'rede', aba: 'Na rede', titulo: P + ' NA REDE', origem: P[0] + plural.slice(1) + ' aprovad' + os + ' pela ADM',
        destino: 'Área de todos os corretores da rede' },
      { id: 'spc', aba: 'SPC e Serasa', titulo: 'PEDIDOS DE SPC E SERASA', origem: 'Botão Quero SPC, depois do aceite do proprietário',
        destino: 'Área do correspondente bancário' },
      { id: 'contratos', aba: 'Contratos', titulo: 'CONTRATOS DE EXCLUSIVIDADE', origem: 'Botão Venda exclusiva', destino: 'Setor de contratos da ADM' },
      { id: 'vencidos', aba: 'Prazos vencidos', titulo: 'PRAZOS DE 72 HORAS VENCIDOS', origem: '72 horas sem 4 fotos ou 1 vídeo',
        destino: 'Área de trabalho da ADM' },
      ...extras
    ];
  }
  // Certidões de cada proprietário e cônjuge (documento de Casas).
  const VALIDADE = { validade: true };
  const CERTIDOES_PESSOAIS = [['CIVEL', 'Distribuidor cível (estadual)', '⚖️', VALIDADE], ['FEDERAL', 'Justiça Federal', '🏛️', VALIDADE],
    ['CNDT', 'Justiça do Trabalho (CNDT)', '👷', VALIDADE], ['PROTESTOS', 'Protestos', '📜', VALIDADE],
    ['RECEITA', 'Receita Federal / PGFN', '💼', VALIDADE], ['EXECUCOES', 'Execuções fiscais', '🗂️', VALIDADE]];

  // Casas, Salas Comerciais e Sítios e Chácaras: mesmas mensagens, com a numeração do documento de Casas (COD 10 a 17).
  function configNova({ MOD, etapas, dividas }) {
    const { um, nome, plural, fem } = MOD;
    const n = slug => etapas.findIndex(e => e.slug === slug) + 1;
    // Cadastros opcionais que não têm mensagem própria.
    const livres = etapas.filter(e => !e.obrigatoria && !['chaves', 'fotos', 'anexos', 'certidoes', 'anuncios'].includes(e.slug)).map(e => e.slug);
    const numeros = livres.map(n).sort((a, b) => a - b).join(', ').replace(/, (\d+)$/, ' e $1');
    const T = mensagensNovas({ um, fem, nome: 'imóvel', bonus: ['O bônus de comissão só vale com a autorização do proprietário.'],
      antes: { informacoes: numeros, midia: n('fotos'), documentos: n('anexos'), comissao: n('financeiro') } });
    return {
      MOD, etapas: etapasNovas(etapas), ...REGRAS_NOVAS,
      MENSAGENS: {
        3: T.prazo, 4: T.vencido, 5: T.enviado, 6: mensagens72h({ um, fem })[6], 8: MSG_DOCUMENTO, 10: T.captacao, 12: T.parabens,
        13: T.informacoes, 14: T.midia, 15: T.documentos, 16: T.comissao, 19: T.spc, 20: T.pedidoSpc, 21: T.recusado,
        22: T.encerrada, 23: T.vendido, ...mensagensDeLojas()
      },
      TERMOS: termosNovos(um, fem),
      ORDEM_MENSAGENS: [10, 24, 8, 6, 12, 25, 13, 16, 14, 15, 3, 4, 5, 21, 19, 20, 23, 22],
      CODS: { inicio: 10, duplicado: 6, pendencias: 0, enviado: 5, exclusividade: 12, prazo: 3, vencido: 4, documento: 8, spc: 19,
        pedidoSpc: 20, recusado: 21, encerrada: 22, vendido: 23, construtor: 0, comissao: 16, equipe: 25, locacao: 0 },
      ANTES: { proprietarios: 24, ...Object.fromEntries(livres.map(s => [s, 13])), fotos: 14, anexos: 15 },
      AO_SALVAR: {},
      ALERTA: { documentacao: alertaDocumentacao },
      EXCLUSIVO_COM: etapas.filter(e => e.obrigatoria).map(e => e.slug),
      LINK_PROPRIETARIO: true, // como em Lojas e Galpões
      COMPARA_DOCUMENTO: false,
      DIVIDAS_FIXAS: dividas.fixas, NUMERO_TOTAL: dividas.total,
      CERTIDOES_PESSOAIS,
      ACOES: acoesNovas('SPC', 'CONTRATO', 'INSTAGRAM', 'FACEBOOK', 'GRUPO_ZAP', 'PORTAIS', 'CHAVES_NA_MAO'),
      GRADES: gradesNovas({ nome, plural, fem }),
      contexto: () => ({}),
      aoAbrir: { inicial: transacaoInicial, financeiro: finalidadeInicial },
      pendencias: () => [],
      valor: r => (valor(r) === '—' ? A_COMBINAR : valor(r)),
      comissao: () => COMISSAO,
      valores: r => ({ 'valor de venda': valor(r) === '—' ? A_COMBINAR : valor(r), 'comissão': String(COMISSAO) }),
      VALORES_EXEMPLO: { motivo: 'O endereço não confere com a matrícula.' }
    };
  }

  return Object.freeze({
    f, op, sec, m, CAPTADORES, CORRETOR: CAPTADORES['CRT-0001'].nome, ADM, EQUIPE, AO_CORRETOR, CASADOS, NAO_SEI, POR_LINK, SO_POSSE, INVENTARIO,
    OPCOES, COMISSAO, DIAS_LINK: 7, numero, decimal, comUnidade, medida, porcento, inteiro, m2, centavos, moeda, metragem, contaMetragem, faixas,
    camposMedidas, camposEndereco, documento, blocoProprietario, secoesProprietarios, secoesDividas, listaDividas, mensagens72h,
    alertaDocumentacao, termos72h, acoes72h, grades72h, genero, temVenda, temLocacao, alugado, valor, TRANSACAO, FAIXAS, MENSAL, MSG_DOCUMENTO,
    secoesFinanceiro, dividasComFixas, etapaChaves, ETAPA_ANUNCIOS, secaoDeclaracoes, confissaoDivida, secaoPermuta, DIAS_EQUIPE, TERMOS_EQUIPE,
    mensagensDeLojas, FINALIDADES, transacaoInicial, finalidadeInicial, BOTAO_COMISSAO, A_COMBINAR,
    MIDIA, REGRAS_NOVAS, REGRAS_CAPTACAO, etapasNovas, mensagensNovas,
    termosNovos, acoesNovas, gradesAprovacao, gradesNovas, configNova
  });
})();
