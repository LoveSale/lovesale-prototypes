/* Lojas Comerciais · especificação do módulo (MODULO_LOJAS_COMERCIAIS v17): cadastros, opções, mensagens COD e termos.
   Os campos usam o formato do kit (LS.campos): { id, l, tipo, req, span, se, ph, mask, opcoes, dica }.
   O valor gravado de cada escolha é o próprio texto da opção (padrão do kit). A ordem dos
   cadastros e a numeração seguida dos campos vêm dos ajustes do gestor (28/12/2026). */
(() => {
  'use strict';

  const LS = window.LS;
  const f = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const op = (id, l, tipo = 'texto', extra = {}) => f(id, l, tipo, { req: false, ...extra });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });

  // Captadores das captações de exemplo: as mesmas contas da semente de Corretores e Líderes (botão "Quem sou eu").
  // O nome e o líder atuais vêm do cadastro de cada um; aqui fica só o que vale quando ele ainda não está neste navegador.
  const CAPTADORES = {
    'CRT-0001': { id: 'CRT-0001', nome: 'Mariana Alves Ribeiro', lider: 'LID-0001' },
    'CRT-0002': { id: 'CRT-0002', nome: 'Rafael Martins Vieira', lider: 'LID-0001' },
    'LID-0001': { id: 'LID-0001', nome: 'Marcelo Tavares Lima', lider: 'LID-0001' },
    'LID-0002': { id: 'LID-0002', nome: 'Renata Lopes Andrade', lider: 'LID-0002' }
  };
  const CORRETOR = CAPTADORES['CRT-0001'].nome;
  const ADM = 'Rede Love ADM';
  const PRAZO_HORAS = 72;
  const COMISSAO = 6;
  const DIAS_LINK = 7;
  const HORAS_REENVIO = 48;
  const HORAS_AVISO = 24;
  const DIAS_EQUIPE = [5, 10, 15, 30, 45];
  // Pedido do gestor (15/12/2026): CPF e e-mail livres enquanto o módulo está em teste. Com false, voltam a ser obrigatórios e validados.
  const DADOS_LIVRES = true;

  // ---------- opções (o texto é o valor gravado) ----------
  const RUA = 'Loja térrea (de rua)';
  const SHOPPING = 'Loja de shopping';
  // Quem preenche os proprietários. O padrão é o corretor; SIM = ele mandou o link e salvou sem preencher (22/12/2026).
  const POR_LINK = { SIM: 'Sim · enviar o link agora', NAO: 'Não · eu preencho' };
  const CASADOS = ['Casado(a)', 'União estável'];
  const COMPRA_OUTRO = 'Compra de outro imóvel'; // destino do capital que vira oportunidade de negócio
  const FIN = { VENDA: 'Venda', LOCACAO: 'Locação', AMBOS: 'Venda ou locação, o que acontecer primeiro' };
  const OUTROS = 'Outros'; // abre um campo de texto
  const OPCOES = {
    tipoLoja: [RUA, SHOPPING],
    quantidade: ['1', '2', '3', '4 ou mais'],
    estadoCivil: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'],
    destino: ['Bolsa', COMPRA_OUTRO, 'Aplicações financeiras', 'Compra de imóvel de leilão mais barato', 'Comprar apto ou casa para alugar'],
    itens: ['Vitrine', 'Porta de enrolar', 'Copa / cozinha', 'Ar-condicionado', 'Depósito', OUTROS],
    tipoGaragem: ['Demarcada', 'Livre', 'Quem chega primeiro'],
    energia: ['Monofásica', 'Bifásica', 'Trifásica', 'Não sei'],
    situacao: ['Vaga', 'Alugada', 'Uso do proprietário'],
    garantiaAtual: ['Fiador', 'Depósito de caução', 'Seguro fiança'],
    localRua: ['Esquina', 'Meio de quadra'],
    movimento: ['Alto', 'Médio', 'Baixo'],
    estacionamento: ['Sim', 'Não', 'Zona azul'],
    acessibilidade: ['Rampa', 'Calçada rebaixada', 'Ambos', 'Nenhum'],
    localShopping: ['Corredor principal', 'Praça de alimentação', 'Perto de loja âncora', 'Outra'],
    chaves: ['Proprietário', 'Corretor captador', 'Amigo(a) próximo', 'Box de entrada com senha', 'Portaria eletrônica'],
    documentacao: ['Escritura registrada', 'Contrato de compra e venda', 'Só posse', 'Inventário concluído', 'Inventário em aberto'],
    finalidade: [FIN.VENDA, FIN.LOCACAO, FIN.AMBOS],
    garantias: ['Seguro fiança', 'Fiadores', '3 meses de caução', OUTROS],
    simNaoNaoSei: ['Sim', 'Não', 'Não sei'],
    existeDivida: ['Não', 'Sim', 'Não sei'],
    tiposDivida: ['IPTU atrasado', 'Condomínio atrasado', 'Financiamento / hipoteca', 'Penhora judicial', 'Taxas (água, prefeitura)', 'Outra'],
    anuncios: ['Faça meu anúncio automático no Instagram', 'Faça meu anúncio automático no Facebook']
  };

  const CATEGORIAS_FOTO = [
    { v: 'FACHADA', txt: 'Fachada', ico: '🏢', max: 3 },
    { v: 'IMOVEL', txt: 'Fotos do imóvel', ico: '📷', max: 20 },
    { v: 'PLANILHA', txt: 'Anexar planilha', ico: '📊', max: 20 }
  ];
  const DOCUMENTOS_PROPRIETARIO = [['RG', 'RG', '🪪'], ['CPF', 'CPF', '🪪'], ['CNH', 'CNH', '🪪']];
  const DOCUMENTOS_IMOVEL = [
    ['MATRICULA', 'Matrícula', '📄'], ['ESCRITURA', 'Escritura', '📜'], ['CONTRATO', 'Contrato particular', '📝'],
    ['IPTU', 'IPTU', '🏛️'], ['CONDOMINIO', 'Condomínio', '🏢'], ['INVENTARIO', 'Inventário', '📚'], ['PROCURACAO', 'Procuração pública', '✍️']
  ];
  const CERTIDOES_PESSOAIS = [
    ['CIVEL', 'Distribuidor cível (estadual)', '⚖️'], ['FEDERAL', 'Justiça Federal', '🏛️'], ['CNDT', 'Justiça do Trabalho (CNDT)', '👷'],
    ['PROTESTOS', 'Protestos', '📜'], ['RECEITA', 'Receita Federal / PGFN', '💼'], ['EXECUCOES', 'Execuções fiscais', '🗂️']
  ];
  const CERTIDOES_IMOVEL = [
    ['ONUS', 'Matrícula com negativa de ônus', '📄'], ['IPTU', 'Negativa de débitos de IPTU', '🏛️'],
    ['CONDOMINIO', 'Quitação de condomínio', '🏢'], ['AGUA_LUZ', 'Débitos de água / luz', '💧']
  ];
  const RESPOSTAS_COD15 = {
    MATRICULA: 'Sim, sou o proprietário do imóvel com matrícula em meu nome.',
    CONTRATO: 'Sou proprietário com contrato particular em meu nome.',
    NAO_PROPRIETARIO: 'Não sou proprietário e não estou vendendo esse imóvel.',
    PENDENCIAS: 'Quero vender, mas tenho ainda algumas pendências.'
  };
  const PEDIDOS = {
    SPC: { txt: 'SPC e Serasa dos proprietários', termo: 8, destino: 'Vai em grid para o correspondente bancário (grid 6).' },
    CONTRATO: { txt: 'Contrato de exclusividade', termo: 0, destino: 'Abre o setor de contratos (grid 7). A assinatura digital entra com o backend.' },
    INSTAGRAM: { txt: 'Instagram', termo: 9, destino: 'Destino a definir pelo gestor (???). O pedido fica no grid 10.' },
    FACEBOOK: { txt: 'Facebook', termo: 9, destino: 'Destino a definir pelo gestor (???). O pedido fica no grid 10.' },
    GRUPO_ZAP: { txt: 'Grupo de zap', termo: 9, destino: 'Destino a definir pelo gestor (???). O pedido fica no grid 10.' },
    PORTAIS: { txt: 'ZAP – VivaReal – OLX', termo: 9, destino: 'Destino a definir pelo gestor (??? · Plano Zap). O pedido fica no grid 10.' },
    CHAVES_NA_MAO: { txt: 'Chaves na Mão', termo: 9, destino: 'Destino a definir pelo gestor (???). O pedido fica no grid 10.' }
  };

  // ---------- validações próprias dos campos ----------
  // Área: "80" vira "80 m²" ao sair do campo; "80,5" e "80,50 m²" também são aceitos.
  const AREA = /^(\d{1,7})(?:,(\d{1,2}))?\s*(?:m²|m2)?$/i;
  const centesimos = x => (+(x[2] || 0) ? ',' + x[2].padEnd(2, '0') : '');
  function metrosQuadrados(v) {
    const x = AREA.exec(String(v ?? '').trim());
    return x ? +x[1] + centesimos(x) + ' m²' : String(v ?? '');
  }
  const area = v => (AREA.test(String(v).trim()) ? '' : 'Use só o número, ex.: 80 ou 80,50.');
  const areaPositiva = v => area(v) || (/[1-9]/.test(String(v).replace(/m[²2]/i, '')) ? '' : 'Informe a área construída.');
  const inteiro = v => (/^\d{1,3}$/.test(String(v).trim()) ? '' : 'Use só números.');
  // Medida linear: "3" vira "3 metros" ao sair do campo; "4,5" e "4,50 m" também são aceitos.
  const METROS = /^(\d{1,7})(?:[.,](\d{1,2}))?\s*(?:m|mts?|metros?)?\.?$/i;
  function metros(v) {
    const x = METROS.exec(String(v ?? '').trim());
    if (!x) return String(v ?? '');
    const n = +x[1] + centesimos(x);
    return n + (n === '1' ? ' metro' : ' metros');
  }
  const medida = v => (METROS.test(String(v).trim()) ? '' : 'Use só o número, ex.: 3 ou 3,50.');
  // Data de hoje em diante. Usa o relógio da prévia (API.agora), que a ADM pode adiantar.
  function naoPassou(v) {
    const [dia, mes, ano] = String(v).split('/').map(Number);
    const hoje = new Date(window.ApiLojas ? window.ApiLojas.agora() : Date.now());
    return new Date(ano, mes - 1, dia) < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) ? 'A data não pode ser anterior a hoje.' : '';
  }
  // Vagas é um campo livre ("2 cobertas"): vazio, zero, "não" ou "nenhuma" é loja sem vaga.
  const temVaga = d => {
    const v = String(d.vagas || '').trim();
    return !!v && !/^(0+(\D|$)|n[aã]o|nenhum|zero|sem\b)/i.test(v);
  };

  // ---------- termos (versão gravada em cada aceite; sem versao = v1) ----------
  // ^^trecho^^ aparece em azul e negrito nas mensagens.
  const TERMOS = {
    1: { titulo: 'Captação exclusiva na rede', quem: 'Corretor captador',
      texto: 'Estou ciente e concordo que o imóvel será minha captação exclusiva ^^quando estiver na rede disponível a todos os corretores.^^' },
    2: { titulo: 'Prazo somente com minha equipe', quem: 'Corretor captador', versao: 'v2',
      texto: 'Entendo, pelas regras da Love Sale, que durante o prazo escolhido qualquer outro corretor poderá cadastrar e conseguir a ' +
        '^^exclusividade PERMANENTE na rede.^^' },
    3: { titulo: 'Venda exclusiva', quem: 'Corretor captador',
      texto: 'Concordo que qualquer corretor da rede vende este imóvel e que meus honorários de serviço serão de 20% do total da venda.' },
    4: { titulo: 'Declaração do corretor sobre o cadastro', quem: 'Corretor captador',
      texto: 'Declaro que as informações deste cadastro são verdadeiras e foram passadas ou autorizadas pelo proprietário.' },
    5: { titulo: 'Entrada do imóvel na rede', quem: 'Proprietário (vendedor)',
      texto: 'Concordo que meu imóvel seja lançado na Rede Love Sale sob venda exclusiva do corretor [nome do corretor].' },
    6: { titulo: 'Autorização de venda', quem: 'Proprietário (vendedor)',
      texto: 'Autorizo a venda do meu imóvel pela Rede Love Sale, com a comissão de 6% e o prazo de [prazo].' },
    7: { titulo: 'Uso dos meus dados (LGPD)', quem: 'Proprietário (vendedor)',
      texto: 'Autorizo o uso dos meus dados pessoais e do imóvel somente para a venda ou locação deste imóvel pela Rede Love Sale.' },
    8: { titulo: 'Consulta SPC e Serasa', quem: 'Proprietário (vendedor)',
      texto: 'Autorizo a consulta do meu CPF no SPC e na Serasa e o envio do resultado ao correspondente bancário.' },
    9: { titulo: 'Fotos e anúncios', quem: 'Proprietário (vendedor)',
      texto: 'Autorizo o uso das fotos e dos dados do imóvel em anúncios da Rede Love Sale (Instagram, Facebook, grupos de zap, ' +
        'ZAP–VivaReal–OLX e Chaves na Mão).' },
    10: { titulo: 'Informações verdadeiras', quem: 'Quem preenche o cadastro 3',
      texto: 'Declaro que todas as informações preenchidas neste cadastro são verdadeiras e me responsabilizo por elas.' },
    11: { titulo: 'Política de Privacidade (LGPD)', quem: 'Quem preenche o cadastro 3', versao: 'v2',
      texto: 'Estou de acordo com o uso dos dados pessoais deste cadastro pela Rede Love Sale somente para captar, anunciar e negociar este ' +
        'imóvel, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018), e confirmo que o proprietário autorizou esse uso.' }
  };

  // ---------- cadastros (etapas) ----------
  // slug, nome curto (barra de progresso), titulo, sub, obrigatoria e as seções. Proprietários e dívidas
  // têm blocos que se repetem: os campos desses blocos saem das funções abaixo (o app monta conforme a quantidade).
  const proprietario = i => {
    const p = 'p' + i + '_';
    return [
      f(p + 'nome', '2. Nome completo', 'texto', { span: 2, ph: 'Como na matrícula' }),
      f(p + 'doc', '3. CPF', 'texto', DADOS_LIVRES ? { req: false, ph: 'Livre para teste' } : { mask: 'cpf', ph: '000.000.000-00' }),
      f(p + 'cel', '4. Celular (WhatsApp)', 'texto', { mask: 'tel' }),
      f(p + 'email', '5. E-mail', DADOS_LIVRES ? 'texto' : 'email', { span: 2, ...(DADOS_LIVRES ? { req: false, ph: 'Livre para teste' } : {}) }),
      f(p + 'civil', '6. Estado civil', 'chips', { span: 3, opcoes: OPCOES.estadoCivil })
    ];
  };
  const divida = i => {
    const p = 'd' + i + '_';
    return [
      f(p + 'tipo', 'Tipo da dívida', 'select', { opcoes: OPCOES.tiposDivida }),
      op(p + 'valor', '77. Valor aproximado', 'texto', { mask: 'moeda' }),
      op(p + 'credor', '78. Detalhes da dívida', 'texto', { span: 3, ph: 'Ex.: Prefeitura de Santos, 3 parcelas' })
    ];
  };

  // Termo como caixa de aceite dentro do cadastro; o aceite fica registrado ao salvar.
  const declaracao = f('termo10', TERMOS[10].titulo, 'aceite', { span: 3, html: LS.esc(TERMOS[10].texto) });
  // Mesmo aceite do cadastro de corretores: o texto do termo abre no VER TERMO (registrado em app.js).
  const ACEITE_LGPD = 'Li e aceito a Política de Privacidade (LGPD)';
  const aceiteLgpd = f('termo11', ACEITE_LGPD, 'aceite', { span: 3, html: LS.termos.rotulo(ACEITE_LGPD, 'lojas', 'lgpd') });

  const ehRua = d => d._tipo_loja === RUA;
  const ehShopping = d => d._tipo_loja === SHOPPING;
  const comPermuta = d => d.permuta === 'Sim';
  const temVenda = d => !!d.finalidade && d.finalidade !== FIN.LOCACAO;
  const temLocacao = d => d.finalidade === FIN.LOCACAO || d.finalidade === FIN.AMBOS;

  const etapas = [
    {
      slug: 'proprietarios', nome: 'Proprietários', titulo: 'Cadastro dos proprietários', sub: 'Quem é dono do imóvel', obrigatoria: true,
      secoes: [] // montado pelo app: link do vendedor, quantidade, blocos de proprietário, contato, destino e observações
    },
    {
      slug: 'inicial', nome: 'Imóvel', titulo: 'Cadastro inicial do imóvel', sub: 'Onde fica a loja comercial', obrigatoria: true,
      secoes: [sec('PARTE 1 · ANÚNCIO EXTERNO (SE HOUVER)', '', [op('link_anuncio', 'Link do anúncio externo', 'lj-link')]),
        sec('PARTE 2 · LOCALIZAÇÃO', 'Digite o CEP: rua, bairro e cidade são preenchidos sozinhos.', [
        f('tipo_loja', '10. Tipo de loja', 'chips', { span: 3, opcoes: OPCOES.tipoLoja }),
        f('cep', '11. CEP', 'texto', { mask: 'cep', redesenhar: true }),
        f('numero', '12. Número', 'texto', { ph: 'Nº' }),
        op('complemento', 'Complemento', 'texto', { ph: 'Ex.: Loja 2, sobreloja' }),
        f('rua', '13. Rua', 'texto', { span: 3, ph: 'Preenchida pelo CEP' }),
        f('bairro', '14. Bairro', 'texto', { ph: 'Preenchido pelo CEP' }),
        f('cidade_uf', '15. Cidade / UF', 'texto', { ph: 'Preenchida pelo CEP' }),
        op('obs', '16. Observações gerais', 'area', { span: 3, linhas: 4 })
      ])]
    },
    {
      slug: 'especificacoes', nome: 'Especificações', titulo: 'Especificações da loja comercial',
      sub: 'Loja térrea (de rua) ou loja de shopping', obrigatoria: true,
      secoes: [
        sec('PARTE 1 · DADOS DA LOJA', 'Medidas, estrutura e situação atual.', [
          f('area_priv', '17. Área construída térreo (m²)', 'texto', { ph: 'Ex.: 80', valida: areaPositiva }),
          f('frente', '18. Frente / testada da loja (m)', 'texto', { ph: 'Ex.: 6', valida: medida }),
          op('pe_direito', '19. Pé-direito', 'texto', { ph: 'Ex.: 4,50 metros', valida: medida }),
          op('mezanino', '20. Tem mezanino?', 'bool'),
          f('area_mezanino', '21. Se sim: área do mezanino (m²)', 'texto', { ph: 'Ex.: 30', valida: area, se: d => d.mezanino === 'Sim' }),
          op('banheiros', '22. Banheiros (qtd.)', 'texto', { mask: 'num', ph: 'Ex.: 2', valida: inteiro }),
          op('vagas', '23. Vagas de garagem próprias', 'texto', { ph: 'Ex.: 2 cobertas e 1 descoberta' }),
          op('tipo_garagem', 'Tipo de garagem', 'chips', { span: 3, opcoes: OPCOES.tipoGaragem, se: temVaga }),
          op('vaga_escritura', '24. Vaga de garagem encontra-se determinada na escritura do imóvel?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: temVaga
          }),
          op('itens', '25. A loja tem', 'multi', { span: 3, opcoes: OPCOES.itens }),
          f('itens_outros', 'Outros: o que mais a loja tem?', 'texto', {
            span: 3, ph: 'Ex.: câmera de segurança, elevador de carga', se: d => (d.itens || []).includes(OUTROS)
          }),
          op('energia', '26. Energia', 'chips', { span: 3, opcoes: OPCOES.energia }),
          f('situacao', '27. Situação atual da loja', 'chips', { span: 3, opcoes: OPCOES.situacao }),
          f('aluguel_atual', '28. Aluguel atual mensal', 'texto', { mask: 'moeda', se: d => d.situacao === 'Alugada' }),
          op('fim_contrato', '29. Fim do contrato de aluguel', 'texto', { mask: 'data', valida: naoPassou, se: d => d.situacao === 'Alugada' }),
          op('garantia_atual', '30. Tipo de garantia da locação', 'chips', { span: 3, opcoes: OPCOES.garantiaAtual, se: d => d.situacao === 'Alugada' }),
          op('ponto', '31. Tem venda de ponto (luvas)?', 'bool'),
          f('valor_ponto', '32. Valor do ponto', 'texto', { mask: 'moeda', se: d => d.ponto === 'Sim' }),
          op('ponto_pagamento', 'Descreva a forma de pagamento do ponto', 'area', {
            span: 3, linhas: 3, ph: 'Ex.: 50% na assinatura e o restante em 10 parcelas', se: d => d.ponto === 'Sim'
          })
        ]),
        sec('PARTE 2 · LOJA DE RUA', '', [
          op('local_rua', '33. Localização', 'chips', { span: 3, opcoes: OPCOES.localRua, se: ehRua }),
          op('movimento', '34. Movimento de pedestres', 'chips', { span: 3, opcoes: OPCOES.movimento, se: ehRua }),
          op('estacionamento', '35. Estacionamento em frente à loja?', 'chips', { opcoes: OPCOES.estacionamento, se: ehRua }),
          op('estacionamento_obs', 'Detalhes do estacionamento (clientes)', 'texto', { span: 2, ph: 'Ex.: 3 vagas na calçada, rotativo até 18h', se: ehRua }),
          op('acessibilidade', '36. Acessibilidade: o que existe na entrada da loja?', 'chips', {
            span: 3, opcoes: OPCOES.acessibilidade, se: ehRua,
            dica: 'Rampa: vence o degrau entre a calçada e a loja. Calçada rebaixada: a guia desce até o nível da rua.'
          }),
          op('ancoras', '37. Comércios fortes próximos da loja? (âncoras)', 'texto', { span: 3, ph: 'Ex.: supermercado, banco, farmácia', se: ehRua })
        ]),
        sec('PARTE 2 · LOJA DE SHOPPING', 'Dados do shopping e custos mensais.', [
          op('shopping', '38. Nome do shopping', 'texto', { ph: 'Ex.: Praiamar Shopping', se: ehShopping }),
          op('piso', '39. Piso / pavimento', 'texto', { ph: 'Ex.: Piso L2', se: ehShopping }),
          op('luc', '40. Número da loja (LUC)', 'texto', { ph: 'Ex.: 214', se: ehShopping }),
          op('local_shopping', '41. Localização no shopping', 'chips', { span: 3, opcoes: OPCOES.localShopping, se: ehShopping }),
          op('condominio', '42. Condomínio mensal', 'texto', { mask: 'moeda', se: ehShopping }),
          op('fpp', '43. Fundo de promoção (FPP) mensal', 'texto', { mask: 'moeda', se: ehShopping }),
          op('res_sperata', '44. Res sperata / luvas do shopping', 'texto', { mask: 'moeda', se: ehShopping }),
          op('mix', '45. Restrição de ramo / mix do shopping', 'area', { span: 3, linhas: 2, se: ehShopping })
        ]),
        sec('PARTE 3 · OBSERVAÇÕES', '', [op('obs', '46. Observações gerais', 'area', { span: 3, linhas: 4 })]),
        sec('PARTE 4 · DECLARAÇÕES', '', [declaracao, aceiteLgpd])
      ]
    },
    {
      slug: 'chaves', nome: 'Chaves', titulo: 'Local das chaves', sub: 'Onde ficam as chaves do imóvel', obrigatoria: false,
      secoes: [sec('PARTE 1 · CHAVES E VISITAÇÃO', 'Quem guarda as chaves e como é a visita.', [
        op('local', '47. Local das chaves', 'chips', { span: 3, opcoes: OPCOES.chaves }),
        op('detalhes', '48. Mais detalhes sobre chaves e visitação', 'area', { span: 3, linhas: 4 }),
        op('senha_box', '49. Senha do box (não obrigatório)', 'texto', {
          ph: 'Digite a senha do box', dica: 'Só aparece para o corretor com visita marcada · a senha não é obrigatória'
        })
      ])]
    },
    {
      slug: 'financeiro', nome: 'Financeiro', titulo: 'Financeiro do imóvel', sub: 'Condições de pagamento aceitas pelo proprietário', obrigatoria: false,
      secoes: [
        sec('PARTE 1 · PERMUTA', '', [
          op('permuta', 'Aceita permuta?', 'chips', { span: 3, opcoes: ['Sim', 'Não'] }),
          op('permuta_cidade', '50. Permuta · qual cidade?', 'texto', { ph: 'Ex.: Santos / SP', se: comPermuta }),
          op('permuta_tipo', '51. Permuta · qual tipo de imóvel?', 'texto', { ph: 'Ex.: apartamento, casa, terreno', se: comPermuta }),
          op('permuta_valor', '52. Permuta · até quanto?', 'texto', { mask: 'moeda', se: comPermuta }),
          op('permuta_obs', '53. Observações da permuta', 'area', { span: 3, linhas: 2, se: comPermuta })
        ]),
        sec('PARTE 2 · FINALIDADE E VENDA', 'Valores e condições de pagamento.', [
          op('finalidade', '54. Imóvel para', 'chips', { span: 3, opcoes: OPCOES.finalidade, redesenhar: true }),
          op('valor_venda', '55. Valor de venda', 'texto', { mask: 'moeda', se: temVenda }),
          op('confissao', '56. Proprietário estaria de acordo em receber parte da entrada e parte do financiamento em uma confissão de dívidas?', 'chips', {
            span: 3, opcoes: OPCOES.simNaoNaoSei, se: temVenda
          }),
          op('confissao_obs', '57. Detalhes da confissão de dívidas', 'area', { span: 3, linhas: 2, se: temVenda }),
          op('valor_entrada', '58. Valor de entrada', 'texto', { mask: 'moeda', se: temVenda }),
          op('obs_venda', 'Observações da venda', 'area', { span: 3, linhas: 3, ph: 'Ex.: aceita parcelar a entrada em 3 vezes', se: temVenda }),
          op('aceita_veiculo', '59. Estuda carro ou moto como parte do pagamento?', 'bool', { span: 3, se: temVenda }),
          op('valor_veiculo', '60. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_veiculo === 'Sim' }),
          op('aceita_imovel', '61. Estuda imóvel como parte do pagamento?', 'bool', { span: 3, se: temVenda }),
          op('valor_imovel', '62. Se sim: até qual valor?', 'texto', { mask: 'moeda', se: d => temVenda(d) && d.aceita_imovel === 'Sim' }),
          f('comissao', '63. Comissão fechada com os proprietários', 'lj-comissao', { se: temVenda }),
          op('bonus', '64. Existe bônus de comissão?', 'lj-bonus', { span: 3, linhas: 2, se: temVenda })
        ]),
        sec('PARTE 3 · LOCAÇÃO', 'Aparece quando o imóvel também é para locação.', [
          op('aluguel', '65. Aluguel pedido / mês', 'texto', { mask: 'moeda', se: temLocacao }),
          op('garantias', '66. Garantia aceita', 'multi', { span: 3, opcoes: OPCOES.garantias, se: temLocacao }),
          f('garantias_outros', 'Outros: qual garantia?', 'texto', {
            span: 3, ph: 'Ex.: título de capitalização', se: d => temLocacao(d) && (d.garantias || []).includes(OUTROS)
          })
        ]),
        sec('PARTE 4 · OBSERVAÇÕES', '', [op('obs', '67. Observações gerais', 'area', { span: 3, linhas: 4 })])
      ]
    },
    {
      slug: 'documentacao', nome: 'Documentação', titulo: 'Cadastro da documentação', sub: 'Situação legal do imóvel', obrigatoria: false,
      secoes: [sec('PARTE 1 · DOCUMENTAÇÃO', 'Responda o que souber; nada aqui é obrigatório.', [
        op('tipo', '68. Tipo', 'chips', { span: 3, opcoes: OPCOES.documentacao }),
        op('detalhes', '69. Detalhes', 'area', { span: 3, linhas: 6 }),
        op('matricula', '70. Nº da matrícula', 'texto', { ph: 'Ex.: 6.959' }),
        op('cartorio', '71. Cartório de Registro (CRI)', 'texto', { ph: 'Ex.: 2º CRI de Santos' }),
        op('iptu', '72. Inscrição do IPTU', 'texto', { ph: 'Nº do carnê' }),
        op('clausula', '73. Existe alguma cláusula proibitiva na matrícula?', 'area', { span: 3, linhas: 2 }),
        op('obs', '74. Observações da documentação', 'area', { span: 3, linhas: 4, ph: 'Até 5 linhas' })
      ])]
    },
    { slug: 'fotos', nome: 'Foto & Vídeo', titulo: 'Fotos e vídeos do imóvel', sub: 'Anexar fotos e vídeos', obrigatoria: false, secoes: [] },
    { slug: 'dividas', nome: 'Dívidas', titulo: 'Dívidas existentes', sub: 'Débitos que pesam sobre o imóvel', obrigatoria: false, secoes: [] },
    { slug: 'anexos', nome: 'Anexos', titulo: 'Documentos do(s) proprietário(s) e do imóvel',
      obrigatoria: false, secoes: [] },
    {
      slug: 'certidoes', nome: 'Certidões', titulo: 'Certidões negativas para venda',
      sub: 'Certidões pessoais dos proprietários e certidões do imóvel', obrigatoria: false, secoes: []
    },
    {
      // construcao: aparece para navegar e escolher, mas não entra na porcentagem nem no prazo de 72 horas
      slug: 'anuncios', nome: 'Meus Anúncios', titulo: 'Meus Anúncios', sub: '🚧 Em construção Armando', obrigatoria: false, construcao: true,
      secoes: [sec('PARTE 1 · ANÚNCIOS AUTOMÁTICOS', 'Escolha um ou os dois.', [
        op('canais', 'Onde você quer anunciar este imóvel?', 'multi', { span: 3, opcoes: OPCOES.anuncios })
      ])]
    }
  ];
  const cad = slug => etapas.findIndex(e => e.slug === slug) + 1; // número do cadastro na ordem atual
  const OBRIGATORIAS = etapas.filter(e => e.obrigatoria).map(e => e.slug);

  // ---------- mensagens padrão ----------
  // A chave (1, 14, 15...) é a do documento e só serve por dentro. Quem usa o app vê o número de Mensagens ADM Interno.
  // Marcadores do texto: [campo] preenchido pelo app (negrito), ~~alerta~~ em vermelho e __sublinhado__.
  const m = (titulo, de, para, linhas, botoes, extra = {}) => ({ titulo, de, para, linhas, botoes, ...extra });
  const DE_ADM = ADM;
  const AO_CORRETOR = 'Corretor captador';
  const DO_CORRETOR = 'Corretor captador – [nome do corretor]';
  const AO_VENDEDOR = 'Proprietário do imóvel (vendedor)';
  const MENSAGENS = LS.mensagensPadrao.catalogar('lojas', {
    1: m('Cadastro para um novo imóvel captado', DE_ADM, AO_CORRETOR, [
      '1… Faça pelo menos os cadastros 1, 2 e 3 para conseguir exclusividade.',
      '2… Você pode enviar o cadastro do imóvel para o vendedor preencher, economizando muito tempo.',
      '3… Você terá 72 horas para completar o cadastro definitivo.',
      'A rede agradece seu novo imóvel.'
    ], ['ENTENDI · INICIAR CADASTRO'], { quando: 'Ao entrar no módulo, antes do cadastro 1', assinatura: 'Equipe Love Sale.' }),
    2: m('Corretor! Salve sua comissão sobre captação!', DE_ADM, AO_CORRETOR, [
      '1. Faça os cadastros 1 - 2 - 3 do imóvel em 72 horas.',
      '2. Você garante a exclusividade do imóvel em toda Rede Love Sale.',
      '12. Qualquer corretor de venda poderá vender seu imóvel.',
      '13. Assim você garante sua comissão sobre essa captação.'
    ], ['ENTENDI · CONTINUAR PARA O CADASTRO 3'], { quando: 'Ao terminar o cadastro 2 (imóvel)' }),
    3: m('Seu imóvel está para venda e locação', DE_ADM, AO_CORRETOR, [
      'Favor rever o cadastro de locação.',
      '1. Esse imóvel será anunciado na rede com o status de vendas bem como o status de locação.',
      '2. Se você não deseja isso, favor retornar ao campo 54 e clicar na opção correta.'
    ], ['REVER CADASTRO DE LOCAÇÃO'], { quando: 'Sem uso: o botão REVER CADASTRO DE LOCAÇÃO foi retirado em 21/12/2026' }),
    4: m('Corretor!', DE_ADM, AO_CORRETOR, [
      '10. Para garantir sua captação exclusiva não será necessário fazer o cadastro ' + cad('anexos') + ' e ' + cad('certidoes') + '.',
      '2. Faça isso ao longo do processo de vendas.'
    ], ['CONTINUAR PARA O CADASTRO ' + cad('anexos'), 'FAZER DEPOIS · FINALIZAR AGORA'], { quando: 'Antes do cadastro ' + cad('anexos') }),
    5: m('Você pode manter esse imóvel por um período somente com sua equipe', DE_ADM, AO_CORRETOR,
      ['Quero manter o imóvel somente para minha equipe por:'], ['CONFIRMAR E CONTINUAR'], { quando: 'Logo depois do cadastro 3' }),
    6: m('Venda exclusiva – você ganha sempre!', DE_ADM, AO_CORRETOR, [
      'Para conseguir que seu imóvel obtenha o status de exclusivo na rede:',
      '1. Precisa fazer os cadastros 1 - 2 - 3 imediatamente e colocar o imóvel na rede.',
      '11. Terá mais 72 horas para terminar o restante do cadastro obrigatoriamente.',
      '3. O imóvel precisa estar disponível a todos da rede.',
      '13. Seu imóvel irá aparecer na área de trabalho de todos os usuários da rede imediatamente.',
      '14. Com isso, qualquer corretor vende e você ganha seus honorários de serviço no valor de 20% do total da venda.'
    ], ['ENTENDI'], { quando: 'Botão ⭐ VENDA EXCLUSIVA (＋ Ações)' }),
    7: m('Corretor!', DE_ADM, AO_CORRETOR, [
      'Sugerimos que você faça o __CADASTRO FINANCEIRO__.',
      'Com isso os seus anúncios de Instagram, Facebook, Zap e outros serão feitos com máxima automação e rapidez.',
      'Você também será considerado pela rede um ótimo captador.'
    ], ['ENTENDI · PREENCHER CADASTRO FINANCEIRO'], { quando: 'Antes do cadastro ' + cad('financeiro') }),
    8: m('Corretor!', DE_ADM, AO_CORRETOR, [
      'Esse cadastro não é obrigatório para fazer anúncios.',
      'Responda o máximo possível, caso seja necessário à sua venda futura.'
    ], ['CONTINUAR'], { quando: 'Antes do cadastro ' + cad('dividas') }),
    9: m('Atenção proprietário do imóvel!', DO_CORRETOR, AO_VENDEDOR, [
      '10. Segue 3 cadastros básicos para seu preenchimento.',
      '11. Fazendo esses cadastros seu imóvel será automaticamente lançado na Rede Love Sale.',
      '3. O imóvel está sob venda exclusiva do seu corretor [nome do corretor], que irá ajudá-lo até o momento final da venda.',
      '13. Seu imóvel estará disponível a centenas de corretores em nossa rede para visitações futuras seguras e controladas.'
    ], ['INICIAR CADASTRO'], { quando: 'Quando o vendedor abre o link do botão 📲', assinatura: 'Muito obrigado – Corretor exclusivo [nome do corretor]' }),
    10: m('Lista de documentações do seu imóvel', DO_CORRETOR, AO_VENDEDOR, [
      'Para agilizar a venda, separe os documentos abaixo:',
      '10. Documentos do imóvel: matrícula, RG, CPF, CNH, escritura, contrato particular, IPTU, condomínio, inventário e procuração pública (se houver).',
      '11. Certidões pessoais de cada proprietário e cônjuge: distribuidor cível, Justiça Federal, Justiça do Trabalho (CNDT), ' +
        'protestos, Receita Federal / PGFN e execuções fiscais.',
      '12. Certidões do imóvel: matrícula com negativa de ônus, negativa de débitos de IPTU, quitação de condomínio e débitos de água / luz.'
    ], ['ENTENDI'], { quando: 'Botão 📋 ENVIAR LISTA DE DOCUMENTAÇÕES', assinatura: 'Muito obrigado – Corretor exclusivo [nome do corretor]', sugerida: true }),
    11: m('O proprietário preenche os cadastros!', DE_ADM, AO_CORRETOR, [
      'O proprietário [nome do proprietário] preencheu os cadastros 1 - 2 - 3 do imóvel [código do imóvel].',
      'As respostas já estão no seu cadastro. Confira e continue o cadastro 4.'
    ], ['ABRIR CADASTRO DO IMÓVEL'], { quando: 'Quando o vendedor termina os cadastros 1 - 2 - 3 pelo link', sugerida: true }),
    12: m('Corretor! Seu prazo de 72 horas está acabando', DE_ADM, AO_CORRETOR, [
      'Faltam [horas] horas para completar 100% do cadastro do imóvel [código do imóvel].',
      '~~Cuidado!~~ Após o prazo, esse imóvel poderá ser cadastrado com exclusividade por qualquer outro corretor da rede.'
    ], ['COMPLETAR CADASTRO AGORA'], { quando: 'Antes de vencer o prazo de 72 horas com o cadastro incompleto', sugerida: true }),
    13: m('Cadastro do imóvel finalizado!', DE_ADM, AO_CORRETOR, [
      'O cadastro do imóvel [código do imóvel] foi enviado para a Rede Love Sale.',
      'Ele está em análise na ADM. Os anúncios liberam depois da aprovação.',
      'Se algum cadastro ficou em branco, você pode completar depois.'
    ], ['CONCLUIR'], { quando: 'Ao FINALIZAR CADASTRO ou FAZER DEPOIS · FINALIZAR AGORA', sugerida: true }),
    14: m('Informações dos proprietários!', DE_ADM, AO_CORRETOR, [
      'Vale lembrar que os dados dos vendedores serão mantidos em sigilo pela Rede Love Sale.',
      'A rede irá enviar uma mensagem ao zap dos vendedores confirmando a autenticidade.',
      'Sua captação com exclusividade estará protegida em nossa rede.'
    ], ['ENTENDI · PREENCHER O CADASTRO 1'], { quando: 'Antes do cadastro 1 (proprietários)', assinatura: 'Att. Equipe Love.' }),
    15: m('Confirmação de venda de imóvel', DE_ADM, 'Proprietário(s) do imóvel (zap)', [
      'Para maior segurança, gostaríamos de saber se seu imóvel está sendo captado para nossa rede de negócios Love Sale para ' +
        '[venda / locação].',
      'Seu corretor captador será: [nome do corretor].',
      'Imóvel: [endereço completo do imóvel].'
    ], ['ENVIAR MINHA RESPOSTA'], { quando: 'Ao concluir os cadastros 1 e 2 · vai ao zap de cada proprietário', assinatura: 'Att. Equipe Love Sale.' }),
    16: m('Seu prazo está correndo!', DE_ADM, AO_CORRETOR, ['Faltam [horas] horas para completar 100% do cadastro deste imóvel.'],
      ['ENTENDI · CONTINUAR PARA O CADASTRO 4'], { quando: 'Depois de definir a exclusividade', assinatura: 'Equipe Love Sale.' }),
    17: m('Comissão da Rede Love Sale', DE_ADM, AO_CORRETOR, [
      'A Rede Love Sale trabalha com o valor de ' + COMISSAO + '% sobre o valor da venda para fins de comissão geral.',
      'Entretanto, comissões acima dessa porcentagem poderão ser feitas entre corretores e vendedores, de comum acordo.',
      'Não temos restrições sobre isso, sendo as tratativas de responsabilidade única dos corretores envolvidos na transação de venda ou locação.'
    ], ['CONTINUAR'], { quando: 'No botão VER SOBRE COMISSÕES ou ao entrar no campo 64 (bônus de comissão) do cadastro ' + cad('financeiro'),
      assinatura: 'Rede Love Sale' }),
    18: m('Cadastro recusado pela ADM', DE_ADM, AO_CORRETOR, ['A ADM recusou o cadastro do imóvel [código do imóvel].', 'Motivo: [motivo]'],
      ['ENTENDI'], { quando: 'Quando a ADM clica em Recusar', sugerida: true })
  });
  const COD = n => 'CÓD ' + MENSAGENS[n].codigo; // número em Mensagens ADM Interno
  const ORDEM_MENSAGENS = [1, 14, 15, 2, 5, 16, 7, 17, 8, 4, 3, 6, 9, 10, 11, 12, 13, 18];

  // ---------- MAIS INFORMAÇÕES (P12): todos os botões do imóvel em um só lugar ----------
  // [ação, texto completo, texto curto do botão da grade, 'obra' = em construção | 'final' = só depois de enviar o cadastro |
  // 'anuncio' = só depois que a ADM aprovar]
  const MAIS_INFO = [
    { titulo: 'Cadastro do imóvel', botoes: [
      ['link', '📲 Enviar link para vendedor preencher', 'Link vendedor'], ['lista', '📋 Enviar lista de documentações', 'Lista docs'],
      ['exclusiva', '⭐ Venda exclusiva', 'Venda exclusiva'], ['video', '🎥 Cadastrar em vídeo', 'Vídeo', 'obra']
    ] },
    { titulo: 'Análises', botoes: [
      ['matricula', '📄 Analisar matrícula', 'Matrícula'], ['m2', '💲 $ M2', '$ M2', 'obra'], ['preco_area', '📍 Preço da área', 'Preço área', 'obra'],
      ['credito', '💳 Análise de crédito do comprador', 'Análise de crédito']
    ] },
    { titulo: 'Documentos e contratos', botoes: [
      ['certidoes_rede', '🧾 Pedir certidões para rede', 'Certidões', 'obra'], ['SPC', '🔎 SPC e Serasa dos proprietários', 'SPC e Serasa', 'final'],
      ['CONTRATO', '🖋 Contrato de exclusividade', 'Contrato', 'final']
    ] },
    { titulo: 'Anúncios', botoes: [
      ['INSTAGRAM', '📸 Anúncio Instagram', 'Instagram', 'anuncio'], ['FACEBOOK', '👍 Anúncio Facebook', 'Facebook', 'anuncio'],
      ['GRUPO_ZAP', '💬 Meu grupo de zap', 'Grupo zap', 'anuncio'], ['PORTAIS', '🏠 ZAP – VivaReal – OLX', 'ZAP OLX', 'anuncio'],
      ['CHAVES_NA_MAO', '🔑 Chaves na Mão', 'Chaves na Mão', 'anuncio']
    ] }
  ];

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: [
      'Captar uma loja térrea (de rua) ou de shopping em ' + etapas.length + ' cadastros e garantir a exclusividade do corretor captador na rede.'
    ] },
    { titulo: 'Regras do módulo em resumo', itens: [
      'Os cadastros 1, 2 e 3 são obrigatórios (*) e garantem a exclusividade.',
      'Ao terminar o cadastro 3 começa o prazo de 72 horas para completar 100% do cadastro.',
      'Depois do cadastro 3, uma mensagem pergunta se o imóvel fica só com a equipe (5 a 45 dias) ou vai para toda a rede.',
      'O proprietário pode preencher os cadastros 1 - 2 - 3 pelo link 📲 e confirma a venda pelo zap.',
      'Se um proprietário responder "Não sou proprietário", a exclusividade trava até a ADM verificar.',
      'Os botões de SPC e contrato liberam depois de FINALIZAR CADASTRO.',
      'A ADM aprova ou recusa o cadastro enviado. Com a aprovação, o imóvel entra na rede e os anúncios liberam.'
    ] },
    { titulo: 'Prévia', itens: ['Dados fictícios, guardados só neste navegador. Nada é enviado por zap, e-mail ou API.'] }
  ];

  window.LojasDados = Object.freeze({
    CORRETOR, CAPTADORES, ADM, PRAZO_HORAS, COMISSAO, DIAS_LINK, HORAS_REENVIO, HORAS_AVISO, DIAS_EQUIPE, DADOS_LIVRES,
    OUTROS, RUA, SHOPPING, POR_LINK, CASADOS, COMPRA_OUTRO, FIN, OPCOES, CATEGORIAS_FOTO,
    DOCUMENTOS_PROPRIETARIO, DOCUMENTOS_IMOVEL, CERTIDOES_PESSOAIS, CERTIDOES_IMOVEL,
    RESPOSTAS_COD15, PEDIDOS, etapas, OBRIGATORIAS, proprietario, divida, TERMOS, MENSAGENS, ORDEM_MENSAGENS, COD, MAIS_INFO, TUTORIAL,
    temVenda, temLocacao, temVaga, metros, metrosQuadrados, cad
  });
})();
