// ===== DADOS FICTÍCIOS DA PRÉVIA (Módulo de Mensagens ADM Interno · v8 · Botão 1 · Mensagens) =====
// Nada aqui vem de banco ou API. No sistema real, estas listas são tabelas fechadas (RM-08).

// [modulo_mensagem] · tabela com os módulos do sistema (lista de exemplo)
const MODULOS = ['Imóveis', 'Correspondente bancário', 'Investidores', 'Corretores', 'Líder de vendas', 'Negociações',
  'Agendamento e visitações', 'Análise de crédito', 'Advogados', 'Cadastros', 'Financeiro', 'Jurídico', 'Marketing'];

// [destinatarios] · tipos de usuário (PDF v8 · campo 4 e RM-08). O nome é o identificador gravado nas mensagens: não mude.
// Ordem pedida pelo Armando: 1ª linha com os 4 principais; abaixo os demais, com Comprador, Vendedor, Locatário e Fiador (novos).
const DEST_PRINCIPAIS = ['ADM interna', 'Corretor captador', 'Corretor de venda', 'Líder de vendas'];
const DEST_DEMAIS = ['Cliente', 'Investidor', 'Correspondente', 'Advogado', 'Escrevente', 'Administradora', 'Comprador', 'Vendedor', 'Locatário', 'Fiador'];
const DESTINATARIOS = [...DEST_PRINCIPAIS, ...DEST_DEMAIS];
// Tipos que saíram do seletor "Quem recebe" do criar/editar (pedido de 15/12/2026). Continuam em DESTINATARIOS para que
// mensagens salvas, histórico, prévia e grupos do envio em massa sigam iguais. Numa mensagem que já tem o tipo, ele segue marcado.
const DEST_FORA_DO_SELETOR = ['Cliente'];
// como cada tipo aparece no rodapé "Enviado para:" da prévia (nomes fictícios, abreviados)
const ENVIADO_PARA = {
  'Corretor captador': 'Paula S. (corretora)', 'Corretor de venda': 'Diego A. (corretor de venda)', 'Líder de vendas': 'Carlos M. (líder)',
  'ADM interna': 'ADM interna', 'Cliente': 'Marcos R. (cliente)', 'Investidor': 'Ricardo T. (investidor)', 'Correspondente': 'Renata M. (correspondente)',
  'Advogado': 'Fernanda L. (advogada)', 'Escrevente': 'Júlio P. (escrevente)', 'Administradora': 'Adm. Sol (administradora)',
  'Comprador': 'Juliana C. (compradora)', 'Vendedor': 'Roberto F. (vendedor)', 'Locatário': 'Tiago N. (locatário)', 'Fiador': 'Sandra V. (fiadora)'
};

// [canal_envio] · o PDF v8 (campo 6 e imagem da tela) mostra WhatsApp e E-mail.
// "area": pedido do Armando nos testes. A anotação dele foi cortada em "dos selecio…";
// a prévia usa "dos destinatários selecionados" como interpretação (confirmar com ele).
const CANAIS = { whatsapp: 'WhatsApp', email: 'E-mail', area: 'Área de trabalho dos destinatários selecionados' };
const CANAIS_ROTULO = { whatsapp: 'WhatsApp', email: 'E-mail', area: 'Enviar para a área de trabalho dos destinatários selecionados' };

// [termo_id] e [contrato_id] · tabelas de termos e de contratos (exemplos)
// 21/12/2026 · numeração única: a lista de termos é a do Controle de Termos (app/adm/termos/), com o código dele (0001, 0002…).
// Não há mais códigos próprios de Mensagens (TER-01… e TC-0005…). Mensagens já gravadas com esses códigos continuam abrindo:
// TERMO_LEGADO e o prefixo TC- levam ao código do Controle de Termos (aliases fora da lista, só para leitura).
// TER-03 (“Termo de parceria do correspondente”, fictício, sem registro no Controle de Termos) aponta para o 0008,
// o termo de dados dos Correspondentes Bancários. Só neste navegador (localStorage), como o resto da prévia.
const CHAVE_TERMOS_CONTROLE = 'lovesale_previa_termos_dados_v1';
const PONTE_TERMO = 'lovesale_previa_ponte_termo_v1'; // ida e volta Mensagens ⇄ Controle de Termos
const TERMO_LEGADO = { 'TER-01': '0001', 'TER-02': '0002', 'TER-03': '0008', 'TER-04': '0003', 'TER-05': '0004' };
const termoCanon = (id) => { const t = String(id || ''); if (TERMO_LEGADO[t]) return TERMO_LEGADO[t]; const m = /^TC-(\d+)$/.exec(t); return m ? m[1] : t; };
// Controle de Termos ainda não aberto neste navegador: os 4 termos de exemplo dele (mesmos códigos e títulos).
const TERMOS_EXEMPLO = [
  { cod: '0001', titulo: 'Termo de uso da plataforma', versao: 2, em: '12/11/2026', area: 'Cadastros' },
  { cod: '0002', titulo: 'Termo de privacidade e proteção de dados', versao: 1, em: '10/11/2026', area: 'Jurídico' },
  { cod: '0003', titulo: 'Termo de visita ao imóvel', versao: 2, em: '25/11/2026', area: 'Agendamento e visitações' },
  { cod: '0004', titulo: 'Termo de consentimento para análise de crédito', versao: 1, em: '28/11/2026', area: 'Análise de crédito' }
];
const TERMOS = {}, TERMOS_INFO = {};
function lerTermosDoControle() {
  let db = null; try { db = JSON.parse(localStorage.getItem(CHAVE_TERMOS_CONTROLE)); } catch (e) { db = null; }
  const lista = db && db.termos
    ? Object.values(db.termos).filter((t) => t && /^\d+$/.test(String(t.cod)) && Array.isArray(t.versoes) && t.versoes.length).map((t) => {
      const v = t.versoes[t.versoes.length - 1]; const d = v.dados || {};
      return { cod: String(t.cod), titulo: d.titulo || 'Termo ' + t.cod, versao: v.versao, em: String(v.em || '').slice(0, 10), area: d.modulo || '', resumo: d.finalidade || '' };
    })
    : TERMOS_EXEMPLO;
  lista.sort((a, b) => Number(a.cod) - Number(b.cod)).forEach((t) => {
    TERMOS[t.cod] = `${t.titulo} · v${t.versao}`;
    TERMOS_INFO[t.cod] = { area: t.area || 'Controle de Termos', atualizado: t.em, resumo: t.resumo || `Cadastrado no Controle de Termos · código ${t.cod}.` };
  });
  const alias = (obj, de, para) => { if (!(de in obj)) Object.defineProperty(obj, de, { get: () => obj[para], enumerable: false }); };
  Object.keys(TERMO_LEGADO).forEach((k) => { alias(TERMOS, k, TERMO_LEGADO[k]); alias(TERMOS_INFO, k, TERMO_LEGADO[k]); });
  Object.keys(TERMOS).forEach((c) => { alias(TERMOS, 'TC-' + c, c); alias(TERMOS_INFO, 'TC-' + c, c); });
}
lerTermosDoControle();
const CONTRATOS = { 'CON-01': 'Contrato de intermediação imobiliária · v4', 'CON-02': 'Contrato de exclusividade de captação · v2', 'CON-03': 'Contrato de parceria · v1' };

// [origem_variavel] · PDF v8, cadastro das variáveis, campo 2
const ORIGENS = ['Usuário · cliente', 'Usuário · corretor', 'Usuário · destinatário', 'Usuário · líder', 'Imóvel', 'Cadastro do módulo', 'Link do sistema', 'Outro'];

// lista de variáveis do sistema: [origem, exemplo usado na prévia, ligação padrão]
const VARIAVEIS_SISTEMA = {
  nome_cliente: ['Usuário · cliente', 'Marcos Ribeiro', 'LIGADA'],
  titulo_imovel: ['Imóvel', 'Apartamento 2 quartos', 'LIGADA'],
  bairro_imovel: ['Imóvel', 'Gonzaga · Santos', 'A LIGAR'],
  valor_imovel: ['Imóvel', 'R$ 640.000,00', 'A LIGAR'],
  nome_corretor: ['Usuário · corretor', 'Paula Souza', 'A LIGAR'],
  link_imovel: ['Link do sistema', 'lovesale.app/im/123', 'A LIGAR'],
  endereco_imovel: ['Imóvel', 'Rua Azevedo Sodré, 120 · Gonzaga', 'A LIGAR'],
  nome_completo: ['Usuário · destinatário', 'Renata Moura', 'LIGADA'],
  cod_usuario: ['Usuário · destinatário', 'COR-0018', 'LIGADA'],
  link_convite: ['Link do sistema', 'lovesale.app/convite/8F2K', 'LIGADA'],
  link_area: ['Link do sistema', 'lovesale.app/minha-area', 'LIGADA'],
  nome_lider: ['Usuário · líder', 'Carlos Menezes', 'LIGADA'],
  valor_proposta: ['Cadastro do módulo', 'R$ 615.000,00', 'LIGADA'],
  data_visita: ['Cadastro do módulo', '03/12/2026 às 15h', 'A LIGAR']
};

// status (PDF v8 · tabela de status)
const STATUS = {
  'RASCUNHO': ['s-cinza', 'Mensagem salva e ainda não liberada.'],
  'AGUARDANDO LIGAÇÃO': ['s-amarelo', 'Variáveis enviadas ao programador e ainda não ligadas.'],
  'EM APROVAÇÃO': ['s-amarelo', 'Texto de WhatsApp oficial aguardando aprovação da Meta.'],
  'ATIVA': ['s-verde', 'Mensagem em uso pelo aplicativo.'],
  'PAUSADA': ['s-cinza', 'Desligada pela ADM; nunca apagada.'],
  'ENVIO SIMULADO': ['s-azul', 'Envio em massa simulado na prévia (dados fictícios): nada foi disparado.']
};

// ----- mensagens de exemplo (grid inicial) -----
function varsDe(nomes, ligadas) {
  const o = {}; nomes.forEach((n) => { const v = VARIAVEIS_SISTEMA[n]; o[n] = { origem: v[0], exemplo: v[1], ligacao: ligadas === true ? 'LIGADA' : v[2] }; }); return o;
}
function seedMensagens() {
  const m = {};
  const nova = (cod, data, status, origem, versoes) => { m[cod] = { cod, data_cadastro: data, status, origem, versoes, eventos: [] }; };
  const v = (versao, em, por, motivo, dados) => ({ versao, em, por, motivo, dados });

  nova('0001', '10/11/2026', 'PAUSADA', 'CADASTRADA', [
    v(1, '10/11/2026 09:12', 'ADM', 'Criação', { modulo: 'Investidores', nome: 'PARABÉNS cadastro', feito_por: 'ADM', destinatarios: ['Investidor'],
      conteudo: 'PARABÉNS, [nome_completo]!\nSeu cadastro de investidor foi aprovado na Rede Love Sale.\nAcesse sua área: [link_area]',
      canais: ['whatsapp', 'email'], termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: varsDe(['nome_completo', 'link_area'], true), obs: 'Enviar quando a ADM aprovar o cadastro do investidor.' })
  ]);
  m['0001'].eventos.push({ em: '20/11/2026 16:40', por: 'ADM', txt: 'Mensagem PAUSADA pela ADM (substituída por outra campanha).' });

  nova('0002', '18/11/2026', 'ATIVA', 'CADASTRADA', [
    v(1, '18/11/2026 10:05', 'Armando', 'Criação', { modulo: 'Correspondente bancário', nome: 'Convite com link', feito_por: 'Armando', destinatarios: ['Correspondente'],
      conteudo: 'Olá, [nome_completo]!\nA Rede Love Sale convida você para ser correspondente parceiro.\nCadastre-se: [link_convite]',
      canais: ['whatsapp'], termo: { sim: true, id: 'TER-03' }, contrato: { sim: false, id: '' }, vars: varsDe(['nome_completo', 'link_convite'], true), obs: 'Enviar quando a ADM cadastrar um novo correspondente convidado.' }),
    v(2, '22/11/2026 14:31', 'Armando', 'Edição', { modulo: 'Correspondente bancário', nome: 'Convite com link', feito_por: 'Armando', destinatarios: ['Correspondente'],
      conteudo: 'Olá, [nome_completo]!\nA Rede Love Sale convida você para ser correspondente bancário parceiro e atender nossos clientes.\nComplete seu cadastro pelo link: [link_convite]',
      canais: ['whatsapp'], termo: { sim: true, id: 'TER-03' }, contrato: { sim: false, id: '' }, vars: varsDe(['nome_completo', 'link_convite'], true), obs: 'Enviar quando a ADM cadastrar um novo correspondente convidado.' })
  ]);

  nova('0003', '25/11/2026', 'AGUARDANDO LIGAÇÃO', 'CADASTRADA', [
    v(1, '25/11/2026 11:48', 'Armando', 'Criação', { modulo: 'Imóveis', nome: 'Preço alterado', feito_por: 'Armando', destinatarios: ['Cliente', 'Corretor captador', 'ADM interna'],
      conteudo: 'Olá, [nome_cliente]!\nO imóvel [titulo_imovel] em [bairro_imovel] teve o preço alterado para [valor_imovel].\nFale com [nome_corretor] e veja: [link_imovel]',
      canais: ['whatsapp'], termo: { sim: false, id: '' }, contrato: { sim: false, id: '' },
      vars: varsDe(['nome_cliente', 'titulo_imovel', 'bairro_imovel', 'valor_imovel', 'nome_corretor', 'link_imovel']), obs: 'Enviar quando o preço do imóvel mudar, para quem favoritou o imóvel.' })
  ]);

  nova('0004', '27/11/2026', 'EM APROVAÇÃO', 'CADASTRADA', [
    v(1, '27/11/2026 17:20', 'Armando', 'Criação', { modulo: 'Negociações', nome: 'Proposta aceita · contrato', feito_por: 'Armando', destinatarios: ['Cliente', 'Corretor de venda', 'Líder de vendas'],
      conteudo: 'Olá, [nome_cliente]!\nSua proposta de [valor_proposta] para o imóvel [titulo_imovel] foi aceita.\nAbra o contrato pelo link abaixo e assine digitalmente.',
      canais: ['whatsapp', 'email'], termo: { sim: false, id: '' }, contrato: { sim: true, id: 'CON-01' },
      vars: varsDe(['nome_cliente', 'valor_proposta', 'titulo_imovel'], true), obs: 'Enviar quando o vendedor aceitar a proposta.' })
  ]);

  nova('0005', '30/11/2026', 'RASCUNHO', 'IMPORTADA', [
    v(1, '30/11/2026 08:55', 'Armando', 'Importada (texto feito fora do sistema)', { modulo: 'Agendamento e visitações', nome: 'Visita confirmada', feito_por: 'Armando', destinatarios: ['Cliente', 'Corretor de venda'],
      conteudo: 'Olá, [nome_cliente]!\nSua visita ao imóvel [titulo_imovel] está confirmada para [data_visita].\nEndereço: [endereco_imovel].',
      canais: ['whatsapp'], termo: { sim: true, id: 'TER-01' }, contrato: { sim: false, id: '' },
      vars: varsDe(['nome_cliente', 'titulo_imovel', 'data_visita', 'endereco_imovel']), obs: 'Enviar quando o corretor confirmar a visita na agenda.' })
  ]);
  return m;
}

// ----- ENVIAR PARA TODOS (envio em massa · pedido do Armando · prévia: nada é disparado) -----
// Grupos amplos primeiro; depois cada tipo da tabela de tipos de usuário (DESTINATARIOS), que pode ser combinado.
// "inclui" = tipos de usuário que o grupo abrange. "Todos os usuários" abrange todos os demais, menos os tipos fora do
// seletor (hoje só Cliente, 16/12/2026): contagem, "Abrange:" e novas simulações saem sem eles.
const GRUPOS_MASSA = [
  { k: 'todos', n: 'Todos os usuários', inclui: DESTINATARIOS.filter((x) => !DEST_FORA_DO_SELETOR.includes(x)), amplo: true },
  { k: 'corretores', n: 'Todos os corretores', inclui: ['Corretor captador', 'Corretor de venda'], amplo: true },
  { k: 'lideres', n: 'Todos os líderes', inclui: ['Líder de vendas'], amplo: true },
  ...DESTINATARIOS.filter((x) => x !== 'Líder de vendas').map((x) => ({ k: x, n: x, inclui: [x], fora: DEST_FORA_DO_SELETOR.includes(x) }))
];
// Grupos marcados com "fora" (hoje só Cliente, 15/12/2026) não aparecem no Enviar para todos. Continuam aqui para que os
// envios e rascunhos já salvos mostrem o nome no grid, no Histórico e nas simulações anteriores.
const GRUPOS_FORA = GRUPOS_MASSA.filter((x) => x.fora).map((x) => x.k);
// quantidade fictícia de usuários por tipo, só para a confirmação mostrar o alcance
const USUARIOS_FICTICIOS = { 'Corretor captador': 128, 'Corretor de venda': 214, 'Líder de vendas': 19, 'ADM interna': 12, 'Cliente': 3480,
  'Investidor': 56, 'Correspondente': 31, 'Advogado': 22, 'Escrevente': 9, 'Administradora': 14,
  'Comprador': 640, 'Vendedor': 410, 'Locatário': 275, 'Fiador': 88 };
const CANAIS_MASSA = { whatsapp: 'WhatsApp', email: 'E-mail', area: 'Área de trabalho' };

// ----- MENSAGENS PADRÃO do Módulo de Mensagens ADM Interno (botão vermelho · regras MP-01 a MP-07) -----
// Catálogo de EXEMPLO, fictício, para conferir com o Armando (MP-04). Código com o prefixo do módulo (MSG-),
// evento, destinatário, título e texto integral (MP-05). Variáveis {{...}} trocadas pelos exemplos na prévia (MP-06).
// Nesta rodada, somente leitura: a edição com senha (MP-08/MP-09) fica para depois.
const MP_EXEMPLOS = { adm: 'Armando', nome: 'Paula Souza', codigo: '0003', titulo: 'Preço alterado', status: 'RASCUNHO', versao: '3', grupos: 'Todos os corretores', canais: 'WhatsApp + E-mail', total: '342',
  // exemplos preenchidos dos 5 modelos (Juliana e Mariana como no PDF v5; imóvel, proposta, valor e data fictícios)
  compradora: 'Juliana', corretora: 'Mariana', imovel: 'IM-2231', bairro: 'Gonzaga', proposta: 'LS-0087/2026', valor: '395.000,00', validade: '17/12/2026' };
// De (remetente, fora do cartão) quando o modelo não diz outro: mensagens automáticas do sistema
const MP_DE_PADRAO = 'REDE LOVE SALE – envio automático';
// ----- 5 MODELOS OFICIAIS · PDF "5 MENSAGENS PADRÃO LOVE SALE - MODELOS v5" (ordem, títulos, textos, botões, rodapé e De / Para do PDF) -----
// O cartão mostra o exemplo preenchido do PDF (Juliana, Mariana…); "editavel" é a "Versão editável – troque o que está entre [colchetes]".
// O rodapé (M1, P1, COD 000x) aparece só nestes cartões de referência, como no arquivo: não vira regra para os cadastros do grid.
// O PDF não diz quando cada modelo é enviado: evento a definir. Na prévia, opções e botões só mostram um aviso.
const MP_PDF_V5 = 'arquivos/mensagens-padrao-modelos-v5.pdf';
const MP_PDF_V5_NOME = '5 MENSAGENS PADRÃO LOVE SALE - MODELOS v5.pdf';
const MP_PE_V5 = (n) => ['M1 – MÓDULO COMPRADORES', 'P1 · COD 000' + n];
const MP_MODELOS_V5 = [
  { oficial: true, n: 1, cod: 'MODELO 1', rotuloPdf: 'MENSAGEM PADRÃO (com botão)', para: 'Compradora · Rede Love ADM', titulo: 'BEM-VINDA À REDE LOVE SALE',
    texto: 'Olá, {{compradora}}! ❤️\n\nRecebemos seu cadastro para compra de imóvel.\nAqui você terá ajuda de centenas de corretores e muitos imóveis disponíveis.\n\nPedimos que nos fale o tipo de imóvel que deseja comprar.',
    de: 'REDE LOVE ADM', paraNomes: ['COMPRADORA – {{compradora}}', 'REDE LOVE ADM'],
    acao: { tipo: 'botao', rotulo: '👉 INFORMAR O IMÓVEL DESEJADO' },
    editavel: 'Olá, [NOME]! ❤️\n\nRecebemos seu cadastro para compra de imóvel.\nAqui você terá ajuda de centenas de corretores e muitos imóveis disponíveis.\n\nPedimos que nos fale o tipo de imóvel que deseja comprar.\n\n👉 INFORMAR O IMÓVEL DESEJADO',
    deEd: 'REDE LOVE ADM', paraEd: ['COMPRADORA – [NOME]', 'REDE LOVE ADM'] },
  { oficial: true, n: 2, cod: 'MODELO 2', rotuloPdf: 'MENSAGEM COM 3 OPÇÕES PARA ESCOLHER', para: 'Compradora', titulo: 'COMO PREFERE SER ATENDIDA?',
    texto: 'Olá, {{compradora}}! ❤️\n\nSeu corretor vai entrar em contato.\nEscolha abaixo a forma de atendimento que você prefere:',
    de: 'CORRETORA – {{corretora}}', paraNomes: ['COMPRADORA – {{compradora}}'],
    acao: { tipo: 'opcoes', opcoes: ['💬 WHATSAPP', '📞 LIGAÇÃO', '✉ E-MAIL'], rotulo: 'CONFIRMAR ESCOLHA ▶' },
    editavel: 'Olá, [NOME]! ❤️\n\nSeu corretor vai entrar em contato.\nEscolha abaixo a forma de atendimento que você prefere:\n\n○ WHATSAPP\n○ LIGAÇÃO\n○ E-MAIL\n\nCONFIRMAR ESCOLHA ▶',
    deEd: 'CORRETORA – [NOME]', paraEd: ['COMPRADORA – [NOME]'] },
  { oficial: true, n: 3, cod: 'MODELO 3', rotuloPdf: 'MENSAGEM COM ACEITE "CONCORDO COM OS TERMOS"', para: 'Compradora', titulo: 'TERMO DE USO E CONSENTIMENTO DE DADOS',
    texto: 'Olá, {{compradora}}! ❤️\n\nPara continuar, precisamos do seu aceite no Termo de Uso e Consentimento de Dados (LGPD).\nSeus dados serão usados somente para encontrar e negociar o seu imóvel.',
    de: 'REDE LOVE SALE – envio automático', paraNomes: ['COMPRADORA – {{compradora}}'],
    acao: { tipo: 'aceite', link: '📄 Ler o termo completo', caixa: 'Concordo com os termos de uso e consentimento de dados da Rede Love Sale.', rotulo: '✔ CONCORDO E CONTINUAR', nota: 'O botão só fica ativo depois de marcar a caixa.' },
    editavel: 'Olá, [NOME]! ❤️\n\nPara continuar, precisamos do seu aceite no Termo de Uso e Consentimento de Dados (LGPD).\nSeus dados serão usados somente para encontrar e negociar o seu imóvel.\n\n📄 Ler o termo completo\n\n☐ Concordo com os termos de uso e consentimento de dados da Rede Love Sale.\n\n✔ CONCORDO E CONTINUAR',
    deEd: 'REDE LOVE SALE – envio automático', paraEd: ['COMPRADORA – [NOME]'] },
  { oficial: true, n: 4, cod: 'MODELO 4', rotuloPdf: 'MENSAGEM COM BOTÃO "SEGUIR PARA ASSINAR TERMO DE ACEITE"', para: 'Compradora · Corretora', titulo: 'TERMO DE ACEITE PRONTO PARA ASSINAR',
    texto: 'Olá, {{compradora}}! ❤️\n\nSua visita ao imóvel {{imovel}} · {{bairro}} foi solicitada.\nAntes da confirmação, falta assinar o Termo de Visita e Reconhecimento de Intermediação.\n\nLeva menos de 1 minuto.',
    de: 'REDE LOVE SALE – envio automático', paraNomes: ['COMPRADORA – {{compradora}}', 'CORRETORA – {{corretora}}'],
    acao: { tipo: 'botao', rotulo: '✍ SEGUIR PARA ASSINAR TERMO DE ACEITE' },
    editavel: 'Olá, [NOME]! ❤️\n\nSua visita ao imóvel [CÓDIGO · BAIRRO] foi solicitada.\nAntes da confirmação, falta assinar o Termo de Visita e Reconhecimento de Intermediação.\n\nLeva menos de 1 minuto.\n\n✍ SEGUIR PARA ASSINAR TERMO DE ACEITE',
    deEd: 'REDE LOVE SALE – envio automático', paraEd: ['COMPRADORA – [NOME]', 'CORRETORA – [NOME]'] },
  { oficial: true, n: 5, cod: 'MODELO 5', rotuloPdf: 'MENSAGEM COM BOTÃO "SEGUIR PARA ASSINAR CONTRATO DIGITAL"', para: 'Compradora · Corretora · Rede Love ADM', titulo: 'CONTRATO PRONTO PARA ASSINATURA DIGITAL',
    texto: 'Olá, {{compradora}}! ❤️\n\nSua Proposta de Compra nº {{proposta}} do imóvel {{imovel}} está pronta.\nValor: R$ {{valor}} · Validade: {{validade}}.\n\nConfira os dados e assine pelo celular, com validade jurídica.',
    de: 'REDE LOVE ADM', paraNomes: ['COMPRADORA – {{compradora}}', 'CORRETORA – {{corretora}}', 'REDE LOVE ADM'],
    acao: { tipo: 'botao', rotulo: '🖋 SEGUIR PARA ASSINAR CONTRATO DIGITAL' },
    editavel: 'Olá, [NOME]! ❤️\n\nSua Proposta de Compra nº [LS-____/____] do imóvel [CÓDIGO] está pronta.\nValor: R$ [VALOR] · Validade: [DATA].\n\nConfira os dados e assine pelo celular, com validade jurídica.\n\n🖋 SEGUIR PARA ASSINAR CONTRATO DIGITAL',
    deEd: 'REDE LOVE ADM', paraEd: ['COMPRADORA – [NOME]', 'CORRETORA – [NOME]', 'REDE LOVE ADM'] }
];
MP_MODELOS_V5.forEach((m) => { m.pe = MP_PE_V5(m.n); });
// ----- 8 EXEMPLOS PROVISÓRIOS (fictícios, escritos para a prévia; não estão no PDF v5) -----
const MP_PROVISORIOS = [
  { provisorio: true, cod: 'MSG-01', para: 'ADM interna', evento: 'Quando a ADM salva uma mensagem nova', titulo: 'Mensagem cadastrada',
    texto: 'Olá, {{adm}}!\nA mensagem {{codigo}} · {{titulo}} foi cadastrada com o status {{status}}.\nEla já aparece no grid de mensagens.' },
  { provisorio: true, cod: 'MSG-02', para: 'ADM interna', evento: 'Quando a ADM salva uma edição (versão nova)', titulo: 'Nova versão salva',
    texto: 'Olá, {{adm}}!\nA versão {{versao}} da mensagem {{codigo}} foi salva.\nAs versões anteriores continuam no Histórico.' },
  { provisorio: true, cod: 'MSG-03', para: 'ADM interna', evento: 'Quando um texto de WhatsApp vai para a aprovação da Meta', titulo: 'Mensagem em aprovação',
    texto: 'Olá, {{adm}}!\nO texto da mensagem {{codigo}} foi enviado para a aprovação da Meta.\nEnquanto isso, o WhatsApp continua usando a última versão aprovada.' },
  { provisorio: true, cod: 'MSG-04', para: 'ADM interna', evento: 'Quando a Meta aprova o texto e a mensagem fica ATIVA', titulo: 'Mensagem aprovada',
    texto: 'Olá, {{adm}}!\nA Meta aprovou o texto da mensagem {{codigo}}.\nA mensagem está ATIVA e já é usada pelo aplicativo.' },
  { provisorio: true, cod: 'MSG-05', para: 'ADM interna', evento: 'Quando a ADM pausa uma mensagem', titulo: 'Mensagem pausada',
    texto: 'Olá, {{adm}}!\nA mensagem {{codigo}} foi pausada.\nEla não é apagada e pode ser reativada quando você quiser.' },
  { provisorio: true, cod: 'MSG-06', para: 'ADM interna', evento: 'Quando a ADM volta uma mensagem para uma versão anterior', titulo: 'Versão anterior restaurada',
    texto: 'Olá, {{adm}}!\nA mensagem {{codigo}} voltou para o texto anterior e ganhou a versão {{versao}}.\nNenhuma versão foi apagada do Histórico.' },
  { provisorio: true, cod: 'MSG-07', para: 'ADM interna', evento: 'Quando a ADM confirma um envio para todos', titulo: 'Envio para todos registrado',
    texto: 'Olá, {{adm}}!\nO envio para {{grupos}} foi registrado por {{canais}}.\nAlcance previsto: {{total}} usuários.' },
  { provisorio: true, cod: 'MSG-08', para: 'Corretor captador', evento: 'Quando chega uma mensagem na área de trabalho do usuário', titulo: 'Nova mensagem na sua área',
    texto: 'Olá, {{nome}}!\nVocê recebeu uma nova mensagem da equipe Love Sale.\nAbra sua área de trabalho para ler.' }
];
// Catálogo do pop-up: primeiro os 5 modelos oficiais (o Modelo 1 abre selecionado), depois os exemplos provisórios.
const MP_CATALOGO = [...MP_MODELOS_V5, ...MP_PROVISORIOS];
// Tutorial do módulo: exatamente três blocos (MP-07)
const MP_TUTORIAL = [
  ['1. Para que serve', 'Reúne, num só lugar, as mensagens que o aplicativo da Love Sale envia para clientes, corretores, líderes, parceiros e a própria ADM. A ADM cadastra e muda os textos sem depender do programador.'],
  ['2. Vantagens ou como usar', 'No grid, use + Nova mensagem para cadastrar o título, quem recebe, o conteúdo e o canal; Visualizar mensagem mostra o texto pronto antes de salvar. Abrir mostra o cadastro completo, Editar pede a senha master e Histórico guarda todas as versões. Enviar para todos manda um aviso para grupos inteiros de usuários.'],
  ['3. Regras do módulo em resumo', 'O código da mensagem é gerado pelo sistema e nunca muda. Cada edição gera uma versão nova; nenhuma versão é apagada. Mensagem não é excluída, só pausada. Texto novo de WhatsApp passa pela aprovação da Meta antes de ser usado. Editar exige a senha master.']
];
