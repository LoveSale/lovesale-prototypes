/* Locatários · mensagens do cadastro (PDF de 01/01/2027). O texto oficial e o número são os do catálogo (LS.mensagensPadrao):
   a ADM edita em Tecnologia › Mensagens ADM Interno. Na API: LS.mensagensPadrao.usar('locatarios:<id>', valores). */
window.LocatariosMensagens = window.LS.mensagensPadrao.catalogar('locatarios', [
  {
    id: 'convite', para: 'Locatário', tag: 'CADASTRO', quando: 'No zap, no e-mail e na abertura do link, quando o corretor ou a ADM envia o link de locação (P5).',
    titulo: 'CADASTRO DE LOCATÁRIO',
    texto: 'Olá, [nome]! ❤️\n\nFaça o seu cadastro na Rede Love Sale para encontrar o seu imóvel.\n\n' +
      'Clique no botão abaixo e entre direto no cadastro.\n\nIremos enviar todos os imóveis compatíveis com seu pedido para seu e-mail ou zap.',
    destaque: 'att.. Equipe Love Sale'
  },
  {
    id: 'incompleto', para: 'Locatário', tag: 'CADASTRO', quando: 'Ao enviar o cadastro com perguntas em aberto e quando a equipe usa o botão Falta informações (P7).',
    titulo: 'CADASTRO INCOMPLETO',
    texto: 'Olá, [nome]! ❤️\n\nSeu pedido para imóvel de locação está incompleto.\n\nFavor responder somente as perguntas em aberto e enviar novamente.',
    destaque: 'att.. [assinatura]'
  },
  {
    id: 'recebido', para: 'Locatário', tag: 'CADASTRO', quando: 'Ao enviar o cadastro com todas as perguntas respondidas.',
    titulo: 'Cadastro recebido', texto: 'Olá, [nome]! Recebemos o seu cadastro de locatário ([codigo]).\nVamos procurar os imóveis compatíveis com o seu pedido.'
  },
  {
    id: 'novo', para: 'ADM', tag: 'CADASTRO', quando: 'Quando chega um novo locatário.',
    titulo: 'Novo locatário: [pessoa]', texto: '[codigo] · [cidade] · garantia: [garantia].\n[situacao]'
  },
  {
    id: 'novo-corretor', para: 'Corretor', tag: 'CADASTRO', quando: 'Quando o locatário envia o cadastro pelo link do corretor ou do líder.',
    titulo: 'Seu locatário enviou o cadastro', texto: '[pessoa] ([codigo]) enviou o cadastro pelo seu link.\n[situacao]'
  },
  {
    id: 'completou', para: 'ADM', tag: 'CADASTRO', quando: 'Quando o locatário responde às perguntas em aberto.',
    titulo: 'Locatário completou o cadastro: [pessoa]', texto: '[codigo] enviou o cadastro de novo.\n[situacao]'
  },
  {
    id: 'completou-corretor', para: 'Corretor', tag: 'CADASTRO', quando: 'Quando o locatário do corretor ou do líder responde às perguntas em aberto.',
    titulo: 'Seu locatário completou o cadastro', texto: '[pessoa] ([codigo]) enviou o cadastro de novo.\n[situacao]'
  },
  {
    id: 'atende', para: 'Corretor', tag: 'ATENDIMENTO', quando: 'Quando a ADM escolhe quem vai atender o locatário.',
    titulo: 'Você vai atender um locatário', texto: 'A ADM escolheu você para atender [pessoa] ([codigo]) em [cidade].\nAbra a ficha em Locatários › Novo locatário.'
  },
  {
    id: 'spc', para: 'Correspondente', tag: 'VERIFICAÇÃO', quando: 'Ao enviar o locatário para o correspondente (P6).',
    titulo: 'Nova consulta de SPC para você',
    texto: 'Você recebeu a consulta de SPC do locatário [pessoa] ([codigo]).\nPedido [pedido]: responda em até 24 horas em Consultas de SPC, na sua área de trabalho.'
  },
  {
    id: 'spc-resposta', para: 'Corretor', tag: 'VERIFICAÇÃO', quando: 'Quando o correspondente responde a consulta de SPC do locatário.',
    titulo: 'SPC respondido: [pessoa]', texto: '[codigo] · resultado do SPC: [resultado].'
  },
  {
    id: 'analise', para: 'Locatário', tag: 'ANÁLISE', quando: 'No zap, quando a equipe usa o botão Enviar link análise completa aos locatários?',
    titulo: 'LOCATÁRIOS · ANÁLISE DE CRÉDITO',
    texto: 'Olá, [nome]! Para adiantar a sua locação, faça a análise de crédito completa no link abaixo.\n[link]', destaque: 'att.. [assinatura]'
  },
  {
    id: 'conversa', para: 'Locatário', tag: 'ATENDIMENTO', quando: 'No zap, quando a equipe usa o botão Falar com locatário.',
    titulo: 'Conversa com o locatário', texto: 'Olá, [nome]! Aqui é [quem]. Recebi o seu pedido de imóvel para locação e quero ajudar você.'
  }
]);
