// ===== DADOS FICTÍCIOS · CONTRATOS DE ASSINATURA DIGITAL ADM INTERNO (tarefa v3, 07/12/2026) =====
// Nada aqui vem de banco ou API. Nomes, CPFs, telefones e textos são FICTÍCIOS e não são textos jurídicos.
// Envio, entrega, leitura e assinatura (D4Sign) são só simulação: nada é enviado e nada é assinado.
// Decisão do gestor (v3, seção 9): este módulo NÃO tem termo de aceite; é somente o contrato para assinatura digital.

// listas iguais às de Mensagens ADM (tabela de módulos e tabela de tipos de usuário). Não há ligação entre os módulos.
const MODULOS = ['Imóveis', 'Correspondente bancário', 'Investidores', 'Corretores', 'Líder de vendas', 'Negociações',
  'Agendamento e visitações', 'Análise de crédito', 'Advogados', 'Cadastros', 'Financeiro', 'Jurídico', 'Marketing',
  'Love Repasse de Imóveis', // Love Repasse: exemplo do PDF "Contratos Digitáveis · Tela do site (v3)"
  'Captação', 'Vendas', 'Veículos', 'Locação']; // módulos da planilha de contratos do Armando (carga de 17/12/2026, js/1b)
// campo 6: os 10 tipos do PDF v3 + Comprador, Vendedor, Locatário e Fiador (já pedidos pelo Armando em Mensagens · a confirmar)
const DEST_PRINCIPAIS = ['Corretor captador', 'Corretor de venda', 'Líder de vendas', 'ADM interna'];
const DEST_DEMAIS = ['Cliente', 'Investidor', 'Correspondente', 'Advogado', 'Escrevente', 'Administradora', 'Comprador', 'Vendedor', 'Locatário', 'Fiador'];
const DESTINATARIOS = [...DEST_PRINCIPAIS, ...DEST_DEMAIS];

// campo 11 · Enviar por (WhatsApp vem marcado e pode ser mudado)
const CANAIS = { whatsapp: 'WhatsApp', email: 'E-mail', d4sign: 'D4Sign (assinatura digital · etapa futura)' };
const CANAIS_CURTO = { whatsapp: 'WhatsApp', email: 'E-mail', d4sign: 'D4Sign', app: 'App' };

// campo 12 · tabela de contratos [contrato_id]: lista FICTÍCIA.
// PENDENTE: de onde vem o contrato vinculado. O PDF cita o Controle de Termos (regra de negócio 17.1: "contratos digitais
// vêm do módulo de termos") e a "tabela de contratos" do próprio módulo (campo 12, tabelas da seção 18).
const CONTRATOS_VINCULO = {
  'CTR-A01': 'Contrato de intermediação imobiliária · D4Sign · v4',
  'CTR-A02': 'Contrato de exclusividade de captação · D4Sign · v2',
  'CTR-A03': 'Contrato de parceria com correspondente · D4Sign · v1'
};

// campo 17 · de onde vem cada variável (bolinhas do PDF)
const ORIGENS = ['Usuário', 'Imóvel', 'Cadastro do módulo', 'Link do sistema', 'Outro'];

// variáveis do sistema: [origem, detalhe, exemplo usado na prévia, ligação padrão]
// Melhoria aprovada (cadastro 4): variável que já existe e já foi ligada no sistema entra LIGADA automaticamente.
const VARIAVEIS_SISTEMA = {
  nome_cliente: ['Usuário', 'cliente', 'Marcos Ribeiro', 'LIGADA'],
  cpf_cliente: ['Usuário', 'cliente', '123.456.789-09', 'LIGADA'],
  nome_corretor: ['Usuário', 'corretor', 'Paula Souza', 'LIGADA'],
  creci_corretor: ['Usuário', 'corretor', 'CRECI 000000-F', 'A LIGAR'],
  nome_completo: ['Usuário', 'destinatário', 'Renata Moura', 'LIGADA'],
  cod_usuario: ['Usuário', 'destinatário', 'COR-0018', 'LIGADA'],
  titulo_imovel: ['Imóvel', '', 'Apartamento 2 quartos', 'LIGADA'],
  endereco_imovel: ['Imóvel', '', 'Rua das Acácias, 120 · Gonzaga · Santos/SP', 'A LIGAR'],
  bairro_imovel: ['Imóvel', '', 'Gonzaga · Santos', 'A LIGAR'],
  valor_imovel: ['Imóvel', '', 'R$ 640.000,00', 'A LIGAR'],
  comissao_percentual: ['Cadastro do módulo', 'negociação', '6%', 'A LIGAR'],
  data_assinatura: ['Cadastro do módulo', 'envio', '29/11/2026', 'LIGADA'],
  cidade_foro: ['Cadastro do módulo', 'contrato', 'Santos/SP', 'A LIGAR'],
  link_imovel: ['Link do sistema', '', 'lovesale.app/im/123', 'LIGADA'],
  link_contrato: ['Link do sistema', '', 'lovesale.app/assinar/7KQ2', 'A LIGAR']
};

// status (tarefa v3 · passo 7)
const STATUS = {
  'RASCUNHO': ['s-cinza', 'Contrato salvo e ainda não liberado.'],
  'CADASTRADO': ['s-azul', 'Modelo salvo pela ADM; as variáveis de cada cliente são preenchidas no envio.'],
  'AGUARDANDO LIGAÇÃO': ['s-amarelo', 'Variáveis enviadas ao programador e ainda não ligadas.'],
  'EM APROVAÇÃO': ['s-amarelo', 'Texto de WhatsApp oficial aguardando aprovação da Meta.'],
  'ATIVO': ['s-verde', 'Contrato em uso pelo aplicativo.'],
  'PAUSADO': ['s-cinza', 'Desligado pela ADM; nunca apagado.']
};

// ----- contrato FICTÍCIO usado para demonstrar a leitura do anexo (campo 7) -----
// O mesmo texto está em arquivos/contrato-ficticio-intermediacao.txt e .docx, para testar o envio de arquivo de verdade.
const ANEXO_FICTICIO_NOME = 'contrato-ficticio-intermediacao.docx';
const ANEXO_FICTICIO = [
  'Olá, [nome_cliente]!',
  'Segue o seu contrato de intermediação imobiliária para assinatura digital.',
  '',
  'CONTRATO DE INTERMEDIAÇÃO IMOBILIÁRIA (TEXTO FICTÍCIO · SÓ PARA DEMONSTRAÇÃO)',
  '',
  'CONTRATANTE: [nome_cliente], CPF [cpf_cliente].',
  'INTERMEDIÁRIO: [nome_corretor], [creci_corretor], parceiro da Rede Love Sale.',
  'IMÓVEL: [endereco_imovel], pelo valor de [valor_imovel].',
  '',
  '1. O intermediário vai divulgar o imóvel e acompanhar as visitas e propostas.',
  '2. A comissão combinada é de [comissao_percentual] sobre o valor da venda.',
  '3. Exclusividade por [prazo_exclusividade] a contar da assinatura.',
  '4. Fica eleito o foro de [cidade_foro].',
  '',
  'Assinado digitalmente em [data_assinatura].'
].join('\n');

// texto feito numa IA (cadastro 3 · importar), com formatação "suja" para mostrar a limpeza automática
const EXEMPLO_IA = [
  '## Contrato de exclusividade de captação',
  '',
  '**Olá, [nome_cliente]!**',
  'Você autoriza a Rede Love Sale a anunciar o imóvel [titulo_imovel]  com exclusividade.',
  '',
  '* Valor de anúncio: [valor_imovel]',
  '* Corretor responsável: [nome corretor]',
  '* Prazo: [prazo_exclusividade]',
  '',
  'Assinatura digital pelo link: [link_contrato]'
].join('\n');

// ----- contratos de exemplo (grid 1 do PDF: 0003, 0002, 0001) -----
function varsDe(nomes, todasLigadas) {
  const o = {};
  nomes.forEach((n) => { const v = VARIAVEIS_SISTEMA[n]; o[n] = v ? { origem: v[0], detalhe: v[1], exemplo: v[2], ligacao: todasLigadas ? 'LIGADA' : v[3] } : { origem: 'Outro', detalhe: '', exemplo: '', ligacao: 'A LIGAR' }; });
  return o;
}
function seedContratos() {
  const c = {};
  const novo = (cod, data, status, versoes, eventos) => { c[cod] = { cod, data_cadastro: data, status, origem: 'CADASTRADO', versoes, eventos: eventos || [] }; };
  const v = (versao, em, por, motivo, dados) => ({ versao, em, por, motivo, dados });
  const base = (o) => ({ modulo: '', titulo: '', feito_por: 'Armando', destinatarios: [], anexo: null, escolhidas: [], fora: '', conteudo: '', canais: ['whatsapp'], link: { sim: false, id: '' }, vars: {}, obs: '', ...o });

  const t1 = ['PARABÉNS, [nome_completo]!', 'Seu cadastro de parceiro investidor foi aprovado na Rede Love Sale.', '',
    'CONTRATO DE PARCERIA DE INVESTIDOR (TEXTO FICTÍCIO)', '', '1. O investidor [nome_completo], código [cod_usuario], recebe as oportunidades da rede.',
    '2. As condições de cada negócio ficam no cadastro do módulo.', '', 'Assinado digitalmente em [data_assinatura].'].join('\n');
  novo('0001', '10/11/2026', 'PAUSADO', [
    v(1, '10/11/2026 09:40', 'ADM', 'Criação', base({ modulo: 'Investidores', titulo: 'Parceiro cadastrado', feito_por: 'ADM', destinatarios: ['Investidor'],
      anexo: { nome: 'parceria-investidor.docx', tamanho: 18432 }, escolhidas: ['nome_completo', 'cod_usuario', 'data_assinatura'], conteudo: t1,
      canais: ['whatsapp', 'email'], link: { sim: true, id: 'CTR-A01' }, vars: varsDe(['nome_completo', 'cod_usuario', 'data_assinatura'], true) }))
  ], [{ em: '20/11/2026 17:05', por: 'Armando', txt: 'Contrato PAUSADO pela ADM (nunca apagado).' }]);

  const t2 = ['Olá, [nome_completo]!', 'Para consultar créditos pela Rede Love Sale, assine o contrato de correspondente.', '',
    'CONTRATO DE CORRESPONDENTE BANCÁRIO (TEXTO FICTÍCIO)', '', '1. O correspondente [nome_completo] atende os clientes indicados pela rede.',
    '2. Cada consulta fica registrada na área de trabalho do correspondente.', '', 'Assinado digitalmente em [data_assinatura].'].join('\n');
  novo('0002', '18/11/2026', 'ATIVO', [
    v(1, '18/11/2026 14:10', 'Armando', 'Criação', base({ modulo: 'Correspondente bancário', titulo: 'Consulta com link', destinatarios: ['Correspondente'],
      anexo: { nome: 'correspondente-consulta.docx', tamanho: 15360 }, escolhidas: ['nome_completo', 'data_assinatura'], conteudo: t2.replace('Para consultar', 'Para fazer consultas'),
      canais: ['email'], link: { sim: true, id: 'CTR-A03' }, vars: varsDe(['nome_completo', 'data_assinatura'], true) })),
    v(2, '22/11/2026 10:02', 'Armando', 'Edição', base({ modulo: 'Correspondente bancário', titulo: 'Consulta com link', destinatarios: ['Correspondente'],
      anexo: { nome: 'correspondente-consulta.docx', tamanho: 15360 }, escolhidas: ['nome_completo', 'data_assinatura'], conteudo: t2,
      canais: ['email'], link: { sim: true, id: 'CTR-A03' }, vars: varsDe(['nome_completo', 'data_assinatura'], true) }))
  ], [{ em: '22/11/2026 10:30', por: 'Armando', txt: 'Status: RASCUNHO → ATIVO (todas as variáveis LIGADAS).' }]);

  const v3 = ['nome_cliente', 'cpf_cliente', 'nome_corretor', 'creci_corretor', 'endereco_imovel', 'valor_imovel', 'comissao_percentual', 'cidade_foro', 'data_assinatura'];
  novo('0003', '25/11/2026', 'AGUARDANDO LIGAÇÃO', [
    v(1, '25/11/2026 16:20', 'Armando', 'Criação', base({ modulo: 'Imóveis', titulo: 'Preço alterado', destinatarios: ['Cliente', 'Corretor captador', 'ADM interna'],
      anexo: { nome: ANEXO_FICTICIO_NOME, tamanho: 21504 }, escolhidas: v3, fora: '[prazo_exclusividade] = 90 dias (digitado pela ADM)',
      conteudo: ANEXO_FICTICIO, canais: ['whatsapp', 'd4sign'], link: { sim: true, id: 'CTR-A01' }, vars: varsDe(v3),
      obs: 'Enviar quando o preço do imóvel mudar, para quem favoritou o imóvel.' }))
  ], [{ em: '25/11/2026 16:24', por: 'Armando', txt: 'Variáveis enviadas ao programador (COD 2). Status: RASCUNHO → AGUARDANDO LIGAÇÃO.' }]);
  return c;
}

// ----- contratos enviados (grid 2 · somente consulta · gravação automática do aplicativo) -----
// situação: ENVIADA → ENTREGUE → LIDA → CIENTE → ASSINADO (D4Sign). Contatos sempre com parte oculta no grid.
const SITUACOES = ['ENVIADA', 'ENTREGUE', 'LIDA', 'CIENTE', 'ASSINADO'];
const TIPOS_USUARIO = ['Cliente', 'Corretor', 'Correspondente', 'Investidor'];
function seedEnviados() {
  const e = (id, cod, titulo, versao, modulo, canal, nome, tipo, codUsu, doc, contato, data, hora, situacao) => ({ id, cod, titulo, versao, modulo, canal, nome, tipo, cod_usuario: codUsu, doc, contato, data, hora, situacao,
    eventos: SITUACOES.slice(0, SITUACOES.indexOf(situacao) + 1).map((s, i) => ({ s, em: data + ' ' + somaMin(hora, i * 7), ip: '189.40.xx.' + (10 + i), aparelho: i ? 'Android · app Love Sale' : 'servidor Love Sale' })) });
  return [
    e('E-0001', '0001', 'Parceiro cadastrado', 1, 'Investidores', 'email', 'Gustavo Lima', 'Investidor', 'INV-0042', '111.222.333-44', 'gu•••@•••.com', '12/11/2026', '09:15', 'ASSINADO'),
    e('E-0002', '0001', 'Parceiro cadastrado', 1, 'Investidores', 'whatsapp', 'Helena Prado', 'Investidor', 'INV-0051', '222.333.444-55', '(13) 9••••-7781', '14/11/2026', '18:40', 'LIDA'),
    e('E-0003', '0002', 'Consulta com link', 1, 'Correspondente bancário', 'email', 'Renata Moura', 'Correspondente', 'COR-0018', '12.345.678/0001-90', 're•••@•••.com', '19/11/2026', '11:02', 'CIENTE'),
    e('E-0004', '0002', 'Consulta com link', 2, 'Correspondente bancário', 'email', 'Renata Moura', 'Correspondente', 'COR-0018', '12.345.678/0001-90', 're•••@•••.com', '24/11/2026', '10:40', 'ASSINADO'),
    e('E-0005', '0002', 'Consulta com link', 2, 'Correspondente bancário', 'app', 'Otávio Nunes', 'Correspondente', 'COR-0023', '98.765.432/0001-10', 'app · COR-0023', '26/11/2026', '15:22', 'ENTREGUE'),
    e('E-0006', '0003', 'Preço alterado', 1, 'Imóveis', 'whatsapp', 'Marcos Ribeiro', 'Cliente', 'CLI-1215', '123.456.789-09', '(13) 9••••-2380', '29/11/2026', '21:14', 'ENTREGUE'),
    e('E-0007', '0003', 'Preço alterado', 1, 'Imóveis', 'app', 'Paula Souza', 'Corretor', 'COR-0075', '987.654.321-00', 'app · COR-0075', '29/11/2026', '21:14', 'LIDA'),
    e('E-0008', '0003', 'Preço alterado', 1, 'Imóveis', 'd4sign', 'Marcos Ribeiro', 'Cliente', 'CLI-1215', '123.456.789-09', 'ma•••@•••.com', '30/11/2026', '08:05', 'ENVIADA')
  ];
}
function somaMin(hora, min) { const [h, m] = hora.split(':').map(Number); const t = h * 60 + m + min; return String(Math.floor(t / 60) % 24).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
// destinatários fictícios usados na simulação de envio pelo aplicativo (Abrir · caixa de simulação)
const PESSOAS_FICTICIAS = [
  { nome: 'Juliana Castro', tipo: 'Cliente', cod_usuario: 'CLI-1302', doc: '321.654.987-00', contato: '(13) 9••••-4410' },
  { nome: 'Rafael Teixeira', tipo: 'Corretor', cod_usuario: 'COR-0091', doc: '456.789.123-11', contato: 'ra•••@•••.com' },
  { nome: 'Beatriz Antunes', tipo: 'Investidor', cod_usuario: 'INV-0060', doc: '789.123.456-22', contato: '(11) 9••••-0952' }
];

// ===== TELA DO SITE (PDF "Contratos Digitáveis · Tela do site" v3, 14/12/2026) =====
// TABELAS DO DIEGO · DEMONSTRAÇÃO. O PDF manda as variáveis virem do módulo de tabelas do Diego (variáveis do módulo X ou Y).
// Esse módulo ainda não foi entregue: as listas abaixo são FICTÍCIAS e servem só para a prévia. [nome, de onde vem]
const CV_TABELAS = {
  'Love Repasse de Imóveis': [['NOME DO VENDEDOR', 'cedente'], ['CPF DO VENDEDOR', 'cedente'], ['E-MAIL DO VENDEDOR', 'cedente'],
    ['NOME DO COMPRADOR', 'cessionário'], ['CPF DO COMPRADOR', 'cessionário'], ['E-MAIL DO COMPRADOR', 'cessionário'],
    ['ENDEREÇO DO IMÓVEL', 'cadastro do imóvel'], ['MATRÍCULA', 'cadastro do imóvel'], ['VALOR DA VENDA', 'proposta'],
    ['SALDO DEVEDOR', 'financiamento'], ['BANCO', 'financiamento'], ['DATA DE ASSINATURA', 'automática']],
  'Imóveis': [['nome_cliente', 'usuário · cliente'], ['cpf_cliente', 'usuário · cliente'], ['email_cliente', 'usuário · cliente'],
    ['nome_corretor', 'usuário · corretor'], ['creci_corretor', 'usuário · corretor'], ['email_corretor', 'usuário · corretor'],
    ['endereco_imovel', 'cadastro do imóvel'], ['valor_imovel', 'cadastro do imóvel'], ['comissao_percentual', 'negociação'],
    ['cidade_foro', 'contrato'], ['data_assinatura', 'automática']],
  'Investidores': [['nome_investidor', 'usuário · investidor'], ['email_investidor', 'usuário · investidor'], ['cod_usuario', 'usuário · investidor'], ['data_assinatura', 'automática']],
  'Correspondente bancário': [['nome_correspondente', 'usuário · correspondente'], ['email_correspondente', 'usuário · correspondente'], ['data_assinatura', 'automática']]
};
// módulos sem tabela de demonstração usam esta lista genérica
const CV_TABELA_GERAL = [['NOME DO CLIENTE', 'usuário · cliente'], ['CPF DO CLIENTE', 'usuário · cliente'], ['E-MAIL DO CLIENTE', 'usuário · cliente'],
  ['NOME DO CORRETOR', 'usuário · corretor'], ['E-MAIL DO CORRETOR', 'usuário · corretor'], ['DATA DE ASSINATURA', 'automática']];
// partes reconhecidas pelo nome da variável (ex.: [E-MAIL DO VENDEDOR], [email_cliente]) · [palavra-chave, nome da parte]
const CV_PARTES = [['VENDEDOR', 'Vendedor (cedente)'], ['COMPRADOR', 'Comprador (cessionário)'], ['CLIENTE', 'Cliente'], ['CORRETOR', 'Corretor'],
  ['INVESTIDOR', 'Investidor'], ['CORRESPONDENTE', 'Correspondente'], ['LOCADOR', 'Locador'], ['LOCATARIO', 'Locatário'], ['FIADOR', 'Fiador'],
  ['PROPRIETARIO', 'Proprietário'], ['GESTOR', 'Rede Love Sale (gestor)'],
  // partes dos modelos reais da planilha (carga de 17/12/2026)
  ['LIDER', 'Líder'], ['PAGADOR', 'Pagador'], ['RECEBEDOR', 'Recebedor'], ['NOTIFICANTE', 'Notificante'], ['NOTIFICADO', 'Notificado'],
  // contratos de prestação de serviço importados do Word (21/12/2026)
  ['CONTRATADO', 'Contratado'], ['CONTRATANTE', 'Contratante']];
// CARGA (PDF v3, pág. 8): os contratos da planilha do Armando (módulo, título, número, resumo, conteúdo e variáveis) entram
// como RASCUNHO para a aprovação com os modelos reais: dados em js/1b-planilha-contratos.js, carga em js/11-site-v3.js.
// Contrato de exemplo do PDF (Love Repasse · cessão de direitos). Texto FICTÍCIO, não é texto jurídico.
function cvSeedRepasse(n) {
  const texto = (resumo) => ['CONTRATO DE CESSÃO DE DIREITOS Nº ' + n, '',
    'Pelo presente instrumento, de um lado [NOME DO VENDEDOR], CPF [CPF DO VENDEDOR], doravante CEDENTE, e de outro [NOME DO COMPRADOR], CPF [CPF DO COMPRADOR], doravante CESSIONÁRIO, têm entre si justo e contratado a cessão dos direitos sobre o imóvel situado em [ENDEREÇO DO IMÓVEL], matrícula [MATRÍCULA], pelo valor de [VALOR DA VENDA].',
    '', '1. O CESSIONÁRIO assume o saldo devedor de [SALDO DEVEDOR] junto ao [BANCO]' + (resumo ? ', com a anuência do banco.' : '.'),
    '2. TEXTO FICTÍCIO · SÓ PARA DEMONSTRAÇÃO · não é texto jurídico.', '', 'Assinado digitalmente em [DATA DE ASSINATURA].'].join(String.fromCharCode(10));
  const dados = (resumo, por) => ({ modulo: 'Love Repasse de Imóveis', titulo: 'Cessão de direitos para repasse de financiamento', feito_por: por, destinatarios: [], anexo: null,
    escolhidas: [], fora: '', conteudo: texto(resumo), canais: ['d4sign'], link: { sim: false, id: '' }, vars: {}, obs: '',
    resumo: resumo ? 'Cessão dos direitos e obrigações do financiamento do imóvel do vendedor para o comprador, com pagamento do ágio e anuência do banco.'
      : 'Cessão dos direitos do financiamento do imóvel do vendedor para o comprador.',
    varsExtras: ['E-MAIL DO VENDEDOR', 'E-MAIL DO COMPRADOR'] });
  return { cod: n, data_cadastro: '13/12/2026', status: 'ATIVO', origem: 'CADASTRADO', eventos: [], versoes: [
    { versao: 1, em: '13/12/2026 09:40', por: 'Jurídico', motivo: 'Criação', dados: dados(false, 'Jurídico') },
    { versao: 2, em: '14/12/2026 18:02', por: 'Armando', motivo: 'Edição', dados: dados(true, 'Armando') }] };
}
