/* Locatários · catálogo de mensagens da entrega anterior, LS-0201 a LS-0228 (código oficial do catálogo: LS.mensagensPadrao). */
window.LocatariosMensagens = (() => {
  const PL = 'locatario';
  const MSG_PADRAO = {
    'LS-0201': {
      para: PL,
      dest: 'Locatário',
      tag: 'AVISOS',
      icone: '👋',
      pagina: 'Pedido de imóvel · criar login',
      quando: 'Quando o locatário cria o login pelo link do corretor ou das redes sociais (Cód. 1).',
      titulo: 'Seja muito bem-vindo(a) à Rede Love Sale!',
      texto: 'Faça seu pedido de imóvel de locação e iremos iniciar o envio dos melhores imóveis dentro do seu perfil.',
      destaque: 'Complete agora o seu cadastro: são 6 etapas e tudo fica salvo sozinho.'
    },
    'LS-0202': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '📩',
      pagina: 'Resumo do cadastro · ENVIAR CADASTRO',
      quando: 'Quando o locatário envia o cadastro completo, com as 6 etapas (Cód. 2).',
      titulo: 'Recebemos o seu cadastro de locatário',
      texto: 'Olá, {primeiro}! Recebemos o seu cadastro de locatário.',
      destaque: 'Em breve você irá receber os imóveis que estão disponíveis em nosso app e também pelo seu e-mail.'
    },
    'LS-0203': {
      para: 'ADM',
      dest: 'ADM',
      tag: 'CADASTRO',
      icone: '🔔',
      pagina: 'Resumo do cadastro · ENVIAR CADASTRO (aviso para a equipe)',
      quando: 'Quando entra uma linha nova no grid Novos locatários (Cód. 3).',
      titulo: 'Novo locatário: {nome}',
      texto: '{cod} · {cidade} · até {valor}.\nComprometimento da renda: {percentual} · garantia: {garantia}.',
      destaque: 'Abra o grid Novos locatários.'
    },
    'LS-0204': {
      para: PL,
      dest: 'Locatário (e-mail)',
      tag: 'AVISOS',
      icone: '✉️',
      pagina: 'E-mail · cadastro não concluído',
      quando: 'Uma vez por dia, por 3 dias, para quem não concluiu o cadastro (Cód. 4). Cada opção muda o status.',
      titulo: 'Vários imóveis de locação estão esperando por você!',
      texto: 'Favor nos informar:\n1 · QUERO COMPLETAR MEU PEDIDO DE IMÓVEL\n' +
        '2 · NÃO TENHO INTERESSE EM LOCAR NO MOMENTO\n3 · QUERO RECEBER, SEM COMPROMISSO, OS NOVOS IMÓVEIS DE LOCAÇÃO DA MINHA CIDADE',
      destaque: 'O que você já preencheu não se perde.'
    },
    'LS-0205': {
      para: 'CORRESPONDENTE',
      dest: 'Correspondente bancário',
      tag: 'VERIFICAÇÃO',
      icone: '🔎',
      pagina: 'ADM · Grid 1 (botão "Enviar para")',
      quando: 'Quando a ADM envia o CPF ao correspondente para a consulta SPC/Serasa (Cód. 5).',
      titulo: 'Olá, {correspondente}! Nova consulta SPC/Serasa de locatário',
      texto: 'Locatário {nome} · CPF {cpf}.',
      destaque: 'Responda em até 24 horas em Consultas de SPC, na sua área de trabalho.'
    },
    'LS-0206': {
      para: 'CORRESPONDENTE',
      dest: 'Correspondente bancário',
      tag: 'VERIFICAÇÃO',
      icone: '⏰',
      pagina: 'Sistema · lembrete ao correspondente',
      quando: 'Sem resposta do correspondente: lembrete com 24 h e depois a cada 2 h (Cód. 6).',
      titulo: 'Olá, {correspondente}! Consulta aguardando resposta',
      texto: 'A consulta do CPF de {nome} está aguardando há {horas} horas.',
      destaque: 'Favor enviar o resultado em Consultas de SPC, na sua área de trabalho.'
    },
    'LS-0207': {
      para: 'ADM',
      dest: 'ADM',
      tag: 'VERIFICAÇÃO',
      icone: '⚠️',
      pagina: 'Sistema · atraso do correspondente',
      quando: 'Quando a consulta SPC fica sem resposta por mais de 1 dia útil (Cód. 7).',
      titulo: 'Consulta SPC sem resposta: {nome}',
      texto: 'A consulta SPC de {nome} está sem resposta há mais de 1 dia útil.\nCorrespondente: {correspondente}.',
      destaque: ''
    },
    'LS-0208': {
      para: 'ADM',
      dest: 'ADM',
      tag: 'VERIFICAÇÃO',
      icone: '✅',
      pagina: 'ADM · Grid 2 · Resultado das verificações',
      quando: 'Quando o SPC e a renda ficam com resultado (Cód. 8).',
      titulo: '{nome}: verificações concluídas',
      texto: 'SPC: {spc} · renda: {renda} · comprometimento {percentual}.',
      destaque: 'Abra o grid Resultado das verificações para aprovar.'
    },
    'LS-0209': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '✏️',
      pagina: 'ADM · Grid 1 ou 2 (botão "Falta info")',
      quando: 'Quando a ADM devolve o cadastro com até 5 linhas do que falta (Cód. 9).',
      titulo: 'Precisamos de um ajuste no seu cadastro',
      texto: 'Olá, {primeiro}! Para aprovar o seu cadastro precisamos de:\n{motivo}',
      destaque: 'Corrija pelo botão Meu cadastro.'
    },
    'LS-0210': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '📄',
      pagina: 'ADM · Grids 1 a 3 (botão "Recusar") · simulação "recusado"',
      quando: 'Quando a ADM recusa o cadastro com motivo objetivo: SPC, renda ou garantia (Cód. 10). O motivo fica só no registro interno.',
      titulo: 'Sobre o seu cadastro de locatário',
      texto: 'Olá, {primeiro}. O seu cadastro de locatário não foi aprovado neste momento.',
      destaque: 'Dúvidas? Fale com a nossa equipe pelo WhatsApp da Rede Love Sale.'
    },
    'LS-0211': {
      para: PL,
      dest: 'Locatário, líder de vendas e corretor',
      tag: 'CORRETOR',
      icone: '🤝',
      pagina: 'ADM · Grid 2 (botão "Aprovar") · simulação "aprovado"',
      quando: 'Quando a ADM aprova o cadastro e escolhe o corretor (Cód. 11).',
      titulo: 'Seu cadastro para imóvel de locação foi recebido com sucesso!',
      texto: 'O corretor da área irá iniciar seu atendimento.\nSEU CORRETOR DE LOCAÇÃO: {corretor}',
      destaque: 'Não esqueça de deixar nosso aplicativo visível em seu celular para novas mensagens.'
    },
    'LS-0212': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '➡️',
      pagina: 'ADM · Grid 2 (botão "Aprovar")',
      quando: 'Só para cadastros antigos enviados com o básico: logo depois da aprovação, para completar os cadastros 4 a 6 (Cód. 12).',
      titulo: 'Continue o seu cadastro',
      texto: 'Para seguir com a locação, o seu corretor espera que você complete os demais cadastros.',
      destaque: 'QUERO CONTINUAR MEU CADASTRO AGORA: botão Meu cadastro.'
    },
    'LS-0213': {
      para: 'CORRETOR',
      dest: 'Corretor escolhido e líder de vendas',
      tag: 'CORRETOR',
      icone: '🆕',
      pagina: 'ADM · Grid 2 (botão "Aprovar") · Grid 4 (botão "Transferir")',
      quando: 'Quando o locatário é encaminhado a um corretor (Cód. 13).',
      titulo: 'Olá, {corretor}! Novo locatário para você atender: {nome}',
      texto: 'Imóvel de interesse: {tipo} · até {valor}.\nNota da ADM: {nota}',
      destaque: 'Aceite e inicie o atendimento em até 12 horas.'
    },
    'LS-0214': {
      para: 'CORRETOR',
      dest: 'Corretor e líder de vendas',
      tag: 'CORRETOR',
      icone: '⏰',
      pagina: 'Sistema · prazo de 12 h',
      quando: 'Quando o corretor não inicia o atendimento em 12 horas (Cód. 14).',
      titulo: 'Alerta! Atendimento não iniciado',
      texto: 'O atendimento do locatário {nome} ainda não foi iniciado e o prazo de 12 horas terminou.',
      destaque: 'Inicie agora pelo grid Meus locatários.'
    },
    'LS-0215': {
      para: 'ADM',
      dest: 'ADM',
      tag: 'CORRETOR',
      icone: '⚠️',
      pagina: 'Sistema · prazo de 12 h',
      quando: 'Quando o corretor não inicia o atendimento em 12 horas: a ADM escolhe mais 4 horas ou transferir (Cód. 15).',
      titulo: 'Atenção! Corretor não iniciou o atendimento',
      texto: 'O corretor {corretor} não iniciou o atendimento com o cliente {nome} de locação.\n' +
        '1 · MAIS 4 HORAS PARA INICIAR ATENDIMENTO\n2 · TRANSFERIR LOCATÁRIO PARA OUTRO CORRETOR',
      destaque: 'Escolha a opção no grid Meus locatários.'
    },
    'LS-0216': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '🔔',
      pagina: 'Sistema · lembrete do perfil',
      quando: 'Perfil incompleto: todos os dias às 12h, por 5 dias (Cód. 16).',
      titulo: 'Olá, {primeiro}! O seu cadastro está {perfil}% completo',
      texto: 'Complete para receber a aprovação da locação.',
      destaque: 'Continue pelo botão Meu cadastro.'
    },
    'LS-0217': {
      para: 'ADM',
      dest: 'ADM e corretor',
      tag: 'CADASTRO',
      icone: '📉',
      pagina: 'Sistema · lembrete do perfil',
      quando: 'Depois de 5 dias com o perfil incompleto, os lembretes param (Cód. 17).',
      titulo: '{nome} está com o perfil {perfil}% completo há 5 dias',
      texto: 'Os lembretes automáticos pararam. Sugerimos falar com o locatário pelo WhatsApp.',
      destaque: ''
    },
    'LS-0218': {
      para: 'ADM',
      dest: 'ADM e corretor',
      tag: 'CADASTRO',
      icone: '✅',
      pagina: 'Resumo do cadastro · ENVIAR CADASTRO',
      quando: 'Quando o locatário envia o perfil 100% (Cód. 18).',
      titulo: '{nome} completou 100% do cadastro de locatário',
      texto: 'Pendência da ADM: conferir a garantia.\n1 · VER PERFIL COMPLETO\n2 · QUERO APROVAR PARA LOCAÇÃO (só ADM)',
      destaque: ''
    },
    'LS-0219': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '✏️',
      pagina: 'ADM · Grid 3 (botão "Falta info") · simulação "garantia recusada"',
      quando: 'Quando a garantia é recusada na conferência (Cód. 19).',
      titulo: 'Sua garantia precisa ser ajustada',
      texto: 'Olá, {primeiro}! A garantia {garantia} precisa ser ajustada: {motivo}',
      destaque: 'Ajuste pelo botão Meu cadastro, na etapa 3 · Garantia.'
    },
    'LS-0220': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '🎉',
      pagina: 'ADM · Grid 3 (botão "Aprovar") · simulação "aprovado para locação"',
      quando: 'Quando a ADM aprova o cadastro para locação (Cód. 20).',
      titulo: 'Parabéns, {primeiro}!',
      texto: 'Seu cadastro foi aceito para selecionar imóvel de locação.\n' +
        'Sua análise de crédito completa será feita após selecionar um imóvel para proposta de locação.',
      destaque: 'Aguarde o contato do seu corretor {corretor} para as visitas. Aprovação válida até {venc}.'
    },
    'LS-0221': {
      para: 'CORRETOR',
      dest: 'Corretor',
      tag: 'CORRETOR',
      icone: '🗓️',
      pagina: 'ADM · Grid 3 (botão "Aprovar")',
      quando: 'Quando o locatário é aprovado para locação (Cód. 21).',
      titulo: '{nome}: cadastro aprovado para locação',
      texto: '{nome} está com CADASTRO APROVADO PARA LOCAÇÃO até {venc}.',
      destaque: 'Agende as visitas pelo grid Meus locatários.'
    },
    'LS-0222': {
      para: PL,
      dest: 'Locatário e corretor',
      tag: 'AVISOS',
      icone: '⌛',
      pagina: 'Sistema · validade de 90 dias',
      quando: 'Quando a aprovação vence, 90 dias depois (Cód. 22).',
      titulo: 'A aprovação do seu cadastro venceu',
      texto: 'A aprovação do cadastro de {nome} venceu em {venc}.',
      destaque: 'Uma nova consulta SPC será feita para continuar.'
    },
    'LS-0223': {
      para: PL,
      dest: 'Locatário',
      tag: 'IMÓVEIS',
      icone: '🏠',
      pagina: 'Cadastro básico enviado · imóvel compatível',
      quando: 'Quando chega um imóvel com o perfil do locatário (Cód. 23 · sugestão da IA).',
      titulo: 'Olá, {primeiro}! Chegou um imóvel com o seu perfil',
      texto: '{tipo} em {bairro} por {valor}.',
      destaque: 'Veja e agende uma visita.'
    },
    'LS-0224': {
      para: PL,
      dest: 'Locatário',
      tag: 'IMÓVEIS',
      icone: '💬',
      pagina: 'Grid 4 · 24 horas depois da visita',
      quando: '24 horas depois da visita (Cód. 24 · sugestão da IA).',
      titulo: 'Olá, {primeiro}! O que achou do imóvel {cod_imovel}?',
      texto: 'Quer enviar uma proposta de locação?',
      destaque: 'Fale com o seu corretor pelo app.'
    },
    'LS-0225': {
      para: PL,
      dest: 'Locatário',
      tag: 'AVISOS',
      icone: '❤',
      pagina: 'Logo depois da aprovação do cadastro',
      quando: 'Na primeira vez que o locatário vê a aprovação (mensagem do fundador, dentro do coração).',
      especial: 'coracao',
      titulo: 'FICAMOS MUITO CONTENTES\nCOM SUA PRESENÇA!',
      texto: '*Aqui você terá* corretores da rede procurando o imóvel certo para você.\n' +
        '*Vai receber* os imóveis do seu perfil no app e por e-mail.\n' +
        '*Terá um corretor de locação* acompanhando suas visitas e sua proposta.\n' +
        '*Seja bem-vindo à nossa* rede de negócios imobiliários.',
      destaque: ''
    },
    'LS-0226': {
      para: PL,
      dest: 'Locatário',
      tag: 'AVISOS',
      icone: '❓',
      pagina: 'Logo depois da mensagem do fundador',
      quando: 'Depois da mensagem do fundador: o locatário escolhe continuar o cadastro ou ir para o menu. Cada linha é uma opção.',
      especial: 'escolha',
      titulo: '',
      texto: 'Quero continuar e completar meu cadastro agora\nVoltar para o menu e completar depois',
      destaque: ''
    },
    'LS-0227': {
      para: PL,
      dest: 'Locatário',
      tag: 'CADASTRO',
      icone: '🧾',
      pagina: 'Resumo do cadastro · ENVIAR CADASTRO',
      quando: 'Quando o locatário envia o cadastro com o perfil 100%.',
      titulo: 'Recebemos o seu cadastro completo',
      texto: 'Obrigado, {primeiro}! A equipe Love Sale vai conferir a sua garantia.',
      destaque: 'Com tudo conferido, o seu cadastro fica aprovado para visitas e proposta de locação.'
    },
    'LS-0228': {
      para: 'ADM',
      dest: 'ADM',
      tag: 'CADASTRO',
      icone: '🔔',
      pagina: 'Cadastro · Etapa 3 · Garantia',
      quando: 'Quando o locatário corrige e reenvia depois de "Falta info" ou de garantia recusada.',
      titulo: 'Locatário reenviou o cadastro: {nome}',
      texto: '{cod} voltou para a análise da equipe.',
      destaque: ''
    }
  };
  return LS.mensagensPadrao.catalogar('locatarios', Object.entries(MSG_PADRAO).map(([id, m]) => ({ id, ...m, para: m.para === PL ? 'Locatário' : m.para })));
})();
