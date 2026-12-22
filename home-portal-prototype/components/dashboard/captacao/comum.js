/* Captação de imóveis · peças comuns dos cadastros de Terrenos, Apartamentos e Galpões (nascidas do módulo Lojas Comerciais).
   Cada tipo tem o próprio components/dashboard/<tipo>/dados.js, que monta window.CaptacaoDados com estas peças.
   As telas (captacao/app.js), as regras (lib/api/captacao.js) e as validações (lib/validation/captacao.js) são as mesmas para os três. */
window.CaptacaoComum = (() => {
  'use strict';

  const LS = window.LS;
  const f = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const op = (id, l, tipo = 'texto', extra = {}) => f(id, l, tipo, { req: false, ...extra });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const m = (titulo, de, para, linhas, botoes, extra = {}) => ({ titulo, de, para, linhas, botoes, ...extra });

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
    situacaoDivida: ['Em dia (parcelando)', 'Atrasada', 'Em cobrança judicial'],
    tiposDivida: ['IPTU atrasado', 'Condomínio atrasado', 'Financiamento / hipoteca', 'Penhora judicial', 'Taxas (água, prefeitura)', 'Outra'],
    garantias: ['Seguro fiança', 'Fiadores', '3 meses de caução']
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
  const ehEmpresa = (d, p) => LS.dig(d[p + 'doc']).length > 11;
  // Conferência do dígito verificador, pedida nos três documentos (o resto do protótipo só confere a quantidade de números).
  function documento(v) {
    const n = LS.dig(v);
    if (n.length === 11 ? LS.validoOficial.cpf(n) : n.length === 14 && LS.validoOficial.cnpj(n)) return '';
    return n.length > 11 ? 'O CNPJ não confere. Corrija os números.' : 'O CPF não confere. Corrija os números.';
  }
  // n: números dos campos. Com n.rep_nome, a empresa informa o representante legal. docPrimeiro: CPF/CNPJ antes do nome.
  function blocoProprietario(n, docPrimeiro) {
    return i => {
      const p = 'p' + i + '_';
      const pessoa = d => !ehEmpresa(d, p);
      const casado = d => pessoa(d) && CASADOS.includes(d[p + 'civil']);
      const nome = f(p + 'nome', n.nome + '. Nome completo / razão social', 'texto', { span: 2, ph: 'Como na matrícula' });
      const doc = f(p + 'doc', n.doc + '. CPF / CNPJ', 'texto', {
        mask: d => (ehEmpresa(d, p) ? 'cnpj' : 'cpf'), ph: '000.000.000-00', valida: documento
      });
      const cpf = (id, l, se) => f(p + id, l, 'texto', { mask: 'cpf', valida: documento, se });
      return [
        ...(docPrimeiro ? [doc, nome] : [nome, doc]),
        f(p + 'cel', n.cel + '. Celular (WhatsApp)', 'texto', { mask: 'tel' }),
        f(p + 'email', n.email + '. E-mail', 'email', { span: 2, ph: 'nome@provedor.com' }),
        ...(n.rep_nome ? [
          f(p + 'rep_nome', n.rep_nome + '. Nome do representante legal', 'texto', { span: 2, ph: 'Nome completo', se: d => ehEmpresa(d, p) }),
          cpf('rep_cpf', n.rep_cpf + '. CPF do representante legal', d => ehEmpresa(d, p))
        ] : []),
        f(p + 'civil', n.civil + '. Estado civil', 'chips', { span: 3, opcoes: OPCOES.estadoCivil, se: pessoa }),
        f(p + 'conj_nome', n.conj_nome + '. Nome do cônjuge', 'texto', { span: 2, ph: 'Nome completo', se: casado }),
        cpf('conj_cpf', n.conj_cpf + '. CPF do cônjuge', casado)
      ];
    };
  }
  function secoesProprietarios(n, bloco) {
    return d => [
      sec('PARTE 1 · PROPRIETÁRIOS', 'Informe quantos são; cada um ganha o seu bloco. Não há limite: use ADICIONAR OUTRO PROPRIETÁRIO.', [
        f('qtd', n.qtd + '. Quantos proprietários?', 'chips', { span: 3, opcoes: OPCOES.quantidade })
      ]),
      ...Array.from({ length: +d.n || 0 }, (_, k) => sec('PROPRIETÁRIO ' + (k + 1), '', bloco(k + 1))),
      sec('PARTE 2 · CONTATO PARA VENDA', '', [f('contato', n.contato + '. Qual proprietário será o contato para venda?', 'cp-contato')]),
      sec('PARTE 3 · DESTINO E OBSERVAÇÕES', '', [
        op('destino', n.destino + '. Após a venda, qual será o destino do capital?', 'multi', { span: 3, opcoes: OPCOES.destino }),
        op('destino_outros', n.outros + '. Se outros: qual?', 'area', { span: 3, linhas: 2, se: x => (x.destino || []).includes('Outros') }),
        op('obs', n.obs + '. Observações gerais', 'area', { span: 3, linhas: 5 })
      ])
    ];
  }

  // ---------- dívidas (blocos d1_, d2_…) ----------
  const processo = (id, l, se) => op(id, l + '. Nº do processo (se houver)', 'texto', { ph: '0000000-00.0000.0.00.0000', se });
  // fixas: dívidas com bloco próprio, antes das outras ({ tipo, p: prefixo, titulo, l: rótulo do valor, valor, situacao, processo }).
  function secoesDividas({ n, imovel, tipos = () => OPCOES.tiposDivida, fixas = [], aprox = null, nota = '' }) {
    const outros = d => tipos(d).filter(t => !fixas.some(x => x.tipo === t));
    return d => {
      const lista = [sec('PARTE 1 · EXISTEM DÍVIDAS?', nota, [
        f('existe', n.existe + '. Existem dívidas sobre o ' + imovel + '?', 'chips', { span: 3, opcoes: OPCOES.naoSimNaoSei })
      ])];
      if (d.existe === 'Sim') {
        lista[0].campos.push(f('tipos', n.tipos + '. Se sim: quais?', 'multi', { span: 3, opcoes: tipos(d) }));
        if (aprox) lista[0].campos.push(aprox);
        fixas.filter(x => (d.tipos || []).includes(x.tipo)).forEach(x => lista.push(sec(x.titulo, '', [
          op(x.p + 'valor', x.valor + '. ' + x.l, 'texto', { mask: 'moeda' }),
          op(x.p + 'situacao', x.situacao + '. Situação', 'chips', { span: 2, opcoes: OPCOES.situacaoDivida }),
          processo(x.p + 'processo', x.processo)
        ])));
        for (let i = 1; i <= (+d.n || 0); i++) {
          const p = 'd' + i + '_';
          lista.push(sec('DÍVIDA ' + i + (d[p + 'tipo'] ? ' · ' + d[p + 'tipo'] : ''), '', [
            f(p + 'tipo', 'Tipo da dívida', 'select', { opcoes: outros(d) }),
            f(p + 'credor', n.credor + '. Credor', 'texto', { ph: 'Ex.: Prefeitura de Santos' }),
            f(p + 'valor', n.valor + '. Valor aproximado', 'texto', { mask: 'moeda' }),
            f(p + 'situacao', n.situacao + '. Situação', 'chips', { span: 3, opcoes: OPCOES.situacaoDivida }),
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
    return { tipo: d[p + 'tipo'] || '', credor: d[p + 'credor'] || '', valor: d[p + 'valor'] || '', situacao: d[p + 'situacao'] || '' };
  });

  // Regra das 72 horas: os textos de Apartamentos e Galpões são os mesmos, só muda o nome do imóvel.
  const ADM = 'Rede Love ADM';
  const EQUIPE = 'Equipe Love Sale';
  const AO_CORRETOR = 'Corretor captador';
  // maisPrazo: como cada documento escreve o prazo na COD 1 ("72 horas" ou "3 dias").
  function mensagens72h({ um, cadFotos, maisPrazo }) {
    const Um = um.toUpperCase();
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
        'Os cadastros 1 e 2 do ' + um + ' [codigo_imovel] foram concluídos. A exclusividade é sua.',
        'Você tem 72 horas (até [data_limite]) para completar 100% dos cadastros.'
      ], ['CONTINUAR PARA O CADASTRO 3'], { quando: 'Ao concluir os cadastros 1 e 2', sugerida: true }),
      3: m('Corretor! Seu prazo de 72 horas está acabando', ADM, AO_CORRETOR, [
        'Faltam [horas] horas para completar 100% do cadastro do ' + um + ' [codigo_imovel].',
        '~~Cuidado!~~ Após o prazo, esse imóvel poderá ser cadastrado com exclusividade por qualquer outro corretor da rede.'
      ], ['COMPLETAR CADASTRO AGORA'], { quando: 'Faltando 24 horas e 6 horas para o fim do prazo', sugerida: true }),
      4: m('Prazo de 72 horas encerrado', ADM, AO_CORRETOR, [
        'O cadastro do ' + um + ' [codigo_imovel] não chegou a 100% no prazo.',
        'Pela regra Love Sale, esse imóvel já pode ser cadastrado com exclusividade por qualquer outro corretor da rede.'
      ], ['ABRIR CADASTRO DO ' + Um], { quando: 'Quando o prazo vence sem o cadastro em 100%', sugerida: true }),
      5: m('Cadastro do ' + um + ' enviado!', ADM, AO_CORRETOR, [
        'O cadastro do ' + um + ' [codigo_imovel] foi enviado para a Rede Love Sale.',
        'Agora você já pode usar os botões de acesso: SPC e Serasa, contrato de exclusividade e anúncios.'
      ], ['VER BOTÕES DE ACESSO DO ' + Um], { quando: 'Ao clicar em ENVIAR CADASTRO DO ' + Um, sugerida: true }),
      6: m('Olá corretor! Imóvel já em nossa rede', EQUIPE, 'Corretor que está cadastrando', [
        'Ao colocar o endereço do novo imóvel captado foi identificado que esse imóvel já se encontra na rede de maneira exclusiva.',
        'O corretor captador: [nome_captador].',
        'A exclusividade será mantida até que a venda seja concluída ou caso o captador não cumpra as regras de atualização do imóvel.'
      ], ['ENTENDI'], { quando: 'Ao digitar CEP e endereço no cadastro 1, se o imóvel já existir na rede', assinatura: 'Equipe Love Sale.' }),
      7: m('Fotos do ' + um, EQUIPE, AO_CORRETOR, ['A rede irá aceitar 10 fotos no mínimo e 30 fotos no máximo.'],
        ['ENTENDI · ANEXAR FOTOS'], { quando: 'Antes do cadastro ' + cadFotos + ' (fotos)', assinatura: 'Att… Equipe.' })
    };
  }
  const alertaDocumentacao = d => ([SO_POSSE, INVENTARIO].includes(d.tipo)
    ? 'Atenção: documentação como "' + d.tipo + '". A venda pode exigir etapas a mais.' : '');
  const termos72h = um => ({
    1: { titulo: 'Autorização de venda', quem: 'Proprietário(s)',
      texto: 'Autorizo a venda do meu ' + um + ' pela Rede Love Sale, com a comissão de 6% e o prazo informado.' },
    2: { titulo: 'Regra das 72 horas', quem: AO_CORRETOR,
      texto: 'Estou ciente de que, se o cadastro não chegar a 100% em 72 horas, outro corretor da rede poderá cadastrar este imóvel com exclusividade.' },
    3: { titulo: 'Dados dos proprietários · LGPD', quem: 'Proprietário(s)',
      texto: 'Autorizo a Rede Love Sale a usar meus dados para a venda ou locação do ' + um + ' e para pedir as certidões necessárias.' }
  });
  // Os 7 botões de acesso da tela final (Apartamentos e Galpões). [ação, ícone, texto, termo do proprietário, destino]
  const acoes72h = [
    { v: 'SPC', ico: '🔎', txt: 'Quero SPC e Serasa dos proprietários', termo: 3, destino: 'Vai em grid para o correspondente bancário (grid 3).' },
    { v: 'CONTRATO', ico: '🖋', txt: 'Quero fazer contrato de exclusividade com proprietários', termo: 0,
      destino: 'Abre o setor de contratos. A assinatura digital entra com o backend.' },
    { v: 'INSTAGRAM', ico: '📸', txt: 'Quero fazer anúncio Instagram', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'FACEBOOK', ico: '👍', txt: 'Quero fazer anúncio Facebook', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'GRUPO_ZAP', ico: '💬', txt: 'Quero enviar para meu grupo de zap', termo: 1, anuncio: true, zap: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'PORTAIS', ico: '🏠', txt: 'Quero anunciar ZAP – VivaReal – OLX', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' },
    { v: 'CHAVES_NA_MAO', ico: '🔑', txt: 'Quero anunciar Chaves na Mão', termo: 1, anuncio: true, destino: 'Destino a definir pelo gestor.' }
  ];
  // Grades 1 a 4 de Apartamentos e Galpões (textos da seção 7 dos documentos).
  const grades72h = ({ plural, etapas }) => {
    const P = plural.toUpperCase();
    return [
      { id: 'captados', aba: 'Captados', titulo: 'GRID 1 · MEUS ' + P + ' CAPTADOS', origem: 'Cadastros 1 a ' + etapas + ' do corretor captador',
        destino: 'Área de trabalho do corretor captador' },
      { id: 'rede', aba: 'Na rede', titulo: 'GRID 2 · ' + P + ' DA REDE', origem: P[0] + plural.slice(1) + ' enviados (cadastro 100%) e liberados para a rede',
        destino: 'Área de trabalho dos corretores da rede (a definir)' },
      { id: 'spc', aba: 'SPC e Serasa', titulo: 'GRID 3 · SPC E SERASA DOS PROPRIETÁRIOS',
        origem: 'Botão 1 da tela final · QUERO SPC E SERASA DOS PROPRIETÁRIOS', destino: 'Área de trabalho do correspondente bancário' },
      { id: 'vencidos', aba: 'Prazos vencidos', titulo: 'GRID 4 · PRAZOS DE 72 HORAS VENCIDOS',
        origem: 'Prazo de 72 horas encerrado sem cadastro 100% (mensagem COD 4)', destino: 'Área de trabalho da ADM' }
    ];
  };

  return Object.freeze({
    f, op, sec, m, CAPTADORES, CORRETOR: CAPTADORES['CRT-0001'].nome, ADM, EQUIPE, AO_CORRETOR, CASADOS, NAO_SEI, POR_LINK, SO_POSSE, INVENTARIO,
    OPCOES, COMISSAO: 6, DIAS_LINK: 7, numero, decimal, comUnidade, medida, porcento, inteiro, m2, centavos, moeda, metragem, contaMetragem, faixas,
    camposMedidas, camposEndereco, ehEmpresa, documento, blocoProprietario, secoesProprietarios, secoesDividas, listaDividas, mensagens72h,
    alertaDocumentacao, termos72h, acoes72h, grades72h
  });
})();
