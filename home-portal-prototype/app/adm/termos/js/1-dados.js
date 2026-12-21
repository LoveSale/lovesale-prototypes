// ===== DADOS FICTÍCIOS DA PRÉVIA · CONTROLE DE TERMOS (Termos Contratuais de Aceite) =====
// Nada aqui vem de banco ou API. Os textos são FICTÍCIOS, só para demonstrar a tela: não são textos jurídicos.
// Formulário (05/12/2026): mesma ordem e campos da tela Nova mensagem (Mensagens ADM Interno), sem "Link do termo de aceitação"
// e sem contrato: 1 código · 2 módulo e título · 3 feito por quem · 4 quem recebe · 5 conteúdo.
// 07/12/2026 · anotação do Armando "Retirar envia para clientes... o app não tem isso": saiu o campo 6 "Enviar por"
// (WhatsApp / E-mail / área de trabalho), o único controle de envio de Termos. Quem recebe continua como informação do termo.
// Termos e versões já gravados com "canais" ficam como estão: o valor não aparece mais em Abrir e Prévia, segue guardado
// (e passa igual para as versões novas) e continua visível no Histórico das versões que o têm.
// Quem recebe só guarda a seleção para o Armando avaliar: nada é enviado e nenhum aceite é coletado.
// Termos salvos antes desta rodada têm só título, finalidade / onde será usado e conteúdo: continuam abrindo como estão.
// Ponto de retorno do formulário anterior: ponto-de-retorno/2026-12-05-cadastro-antes-do-novo-formulario/ (fora da publicação).
const NOME_MODULO = 'Controle de Termos';
const NOME_DOC = 'Termo Contratual de Aceite';
const NOME_DOCS = 'Termos Contratuais de Aceite';

// Listas copiadas de Mensagens ADM Interno (js/1-dados.js), para os campos equivalentes. Não há ligação entre os módulos.
const MODULOS = ['Imóveis', 'Correspondente bancário', 'Investidores', 'Corretores', 'Líder de vendas', 'Negociações',
  'Agendamento e visitações', 'Análise de crédito', 'Advogados', 'Cadastros', 'Financeiro', 'Jurídico', 'Marketing'];
const DEST_PRINCIPAIS = ['ADM interna', 'Corretor captador', 'Corretor de venda', 'Líder de vendas'];
const DEST_DEMAIS = ['Cliente', 'Investidor', 'Correspondente', 'Advogado', 'Escrevente', 'Administradora', 'Comprador', 'Vendedor', 'Locatário', 'Fiador',
  'Fotógrafo']; // Fotógrafo: termos do cadastro de Fotógrafos (16/12/2026)
const DESTINATARIOS = [...DEST_PRINCIPAIS, ...DEST_DEMAIS];
// Tipos que saíram do seletor "Quem recebe" do criar/editar (pedido de 15/12/2026, igual a Mensagens ADM). Continuam em
// DESTINATARIOS para que termos salvos, versões e Histórico sigam iguais. Num termo que já tem o tipo, ele segue marcado.
const DEST_FORA_DO_SELETOR = ['Cliente'];
// só para ler versões antigas no Histórico (o campo "Enviar por" saiu do formulário em 07/12/2026)
const CANAIS = { whatsapp: 'WhatsApp', email: 'E-mail', area: 'Área de trabalho dos destinatários selecionados' };
const canaisTxt = (c) => (c || []).map((k) => CANAIS[k] || k).join(' + ');
// termo salvo no formulário anterior (sem os campos novos)
const cadastroAntigo = (d) => !!d && !('modulo' in d);
// Termos dos 8 cadastros de pessoas (lib/termos-cadastros.js): catálogo-base com códigos e textos oficiais.
function termosCadastrosBase() {
  return Array.isArray(window.TERMOS_CADASTROS) ? window.TERMOS_CADASTROS : [];
}

function seedTermos() {
  const t = {};
  const novo = (cod, data, versoes) => { t[cod] = { cod, data_cadastro: data, versoes, eventos: [] }; };
  const v = (versao, em, por, motivo, dados) => ({ versao, em, por, motivo, dados });

  novo('0001', '04/11/2026', [
    v(1, '04/11/2026 10:20', 'Armando', 'Criação', { titulo: 'Termo de uso da plataforma', finalidade: 'Primeiro acesso de qualquer usuário ao aplicativo Love Sale',
      conteudo: 'TERMO DE USO DA PLATAFORMA LOVE SALE\n\nAo usar o aplicativo, você concorda com as regras abaixo.\n\n1. O acesso é pessoal e intransferível. Guarde sua senha e não a compartilhe.\n2. As informações cadastradas devem ser verdadeiras e mantidas atualizadas.\n3. A Love Sale pode suspender o acesso em caso de uso indevido.\n\nTexto fictício para demonstração da prévia.' }),
    v(2, '12/11/2026 15:42', 'Armando', 'Edição', { titulo: 'Termo de uso da plataforma', finalidade: 'Primeiro acesso de qualquer usuário ao aplicativo Love Sale',
      conteudo: 'TERMO DE USO DA PLATAFORMA LOVE SALE\n\nAo usar o aplicativo, você concorda com as regras abaixo.\n\n1. O acesso é pessoal e intransferível. Guarde sua senha e não a compartilhe.\n2. As informações cadastradas devem ser verdadeiras e mantidas atualizadas.\n3. A Love Sale pode suspender o acesso em caso de uso indevido.\n4. Dúvidas sobre estas regras podem ser enviadas à equipe pelo próprio aplicativo.\n\nTexto fictício para demonstração da prévia.' })
  ]);
  novo('0002', '10/11/2026', [
    v(1, '10/11/2026 09:05', 'Armando', 'Criação', { titulo: 'Termo de privacidade e proteção de dados', finalidade: 'Cadastro de clientes, corretores e parceiros (LGPD)',
      conteudo: 'TERMO DE PRIVACIDADE E PROTEÇÃO DE DADOS\n\nA Love Sale coleta apenas os dados necessários para prestar seus serviços.\n\nOs dados são usados para:\n• identificar você no aplicativo;\n• entrar em contato sobre os seus negócios;\n• cumprir obrigações legais.\n\nVocê pode pedir a qualquer momento a correção ou a exclusão dos seus dados.\n\nTexto fictício para demonstração da prévia.' })
  ]);
  novo('0003', '18/11/2026', [
    v(1, '18/11/2026 14:10', 'Armando', 'Criação', { titulo: 'Termo de visita ao imóvel', finalidade: 'Agendamento de visitas · aceite do cliente antes da visita',
      conteudo: 'TERMO DE VISITA AO IMÓVEL\n\nO cliente declara que fará a visita acompanhado do corretor responsável.\n\nDurante a visita, o cliente se compromete a zelar pelo imóvel.\n\nTexto fictício para demonstração da prévia.' }),
    v(2, '25/11/2026 11:30', 'Armando', 'Edição', { titulo: 'Termo de visita ao imóvel', finalidade: 'Agendamento de visitas · aceite do cliente e do corretor antes da visita',
      conteudo: 'TERMO DE VISITA AO IMÓVEL\n\nO cliente declara que fará a visita acompanhado do corretor responsável.\n\nDurante a visita, o cliente se compromete a zelar pelo imóvel e a respeitar os horários combinados.\nO corretor se compromete a apresentar o imóvel com as informações corretas.\n\nTexto fictício para demonstração da prévia.' })
  ]);
  novo('0004', '28/11/2026', [
    v(1, '28/11/2026 16:55', 'Armando', 'Criação', { titulo: 'Termo de consentimento para análise de crédito', finalidade: 'Análise de crédito · antes de consultar os dados do cliente',
      conteudo: 'TERMO DE CONSENTIMENTO PARA ANÁLISE DE CRÉDITO\n\nO cliente autoriza a consulta dos seus dados para a análise de crédito do financiamento imobiliário.\n\nA autorização vale somente para esta análise e pode ser revogada a qualquer momento.\n\nTexto fictício para demonstração da prévia.' })
  ]);
  return t;
}
