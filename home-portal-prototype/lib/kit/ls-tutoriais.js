/* Love Sale · Kit · tutorial por tela (24/12/2026).
   O coração do topo explica a tela aberta: Área de trabalho, cada item dela, Minhas Mensagens e Suporte.
   Nas telas do cadastro (convite, etapas, resumo) continua o tutorial do módulo (D.TUTORIAL).
   Tela sem texto aqui abre o tutorial em branco: nunca o texto de outra tela.
   Tela nova da área de trabalho: acrescente em TELAS, com o id que LS.app.tela() devolve.
   Carregue depois de lib/kit/ls-cadastro.js. Página sem este arquivo mantém o tutorial do módulo em todas as telas. */
(() => {
  'use strict';

  const LS = window.LS;

  // Telas do próprio cadastro: ficam com o tutorial geral do módulo.
  const CADASTRO = /^(|inicio|convite|convidado|criar-conta|entrar|login|cadastro.*|perfil|perfil-.+|resumo.*|correcao|corrigir|aviso-.+|hub|contrato|recusado|encerrado|bloqueado|nao-encontrado)$/;
  // Ids diferentes para a mesma tela.
  const IGUAIS = {
    acompanhar: 'acompanhamento',
    enviado: 'acompanhamento',
    'perfil-enviado': 'acompanhamento',
    'cadastro-favoritos': 'favoritos',
    'cadastro-corretor': 'meu-corretor',
    mensagens: 'todas-mensagens'
  };

  // ---------- Área de trabalho: explica só os cartões e blocos que estão na tela da pessoa ----------
  const CARTOES = {
    compradores: 'reúne o convite, os lembretes e a lista dos seus compradores.',
    locatarios: 'reúne o envio do link de locação e a lista dos seus locatários.',
    'enviar link': 'manda pelo zap o pedido de locação para o locatário preencher.',
    'novo locatario': 'mostra os seus locatários, os mais novos no topo. Abrir leva para a ficha.',
    equipe: 'reúne tudo dos seus corretores: cadastro, minha equipe e distribuição de clientes e captações.',
    'distribuir cliente': 'passa para um corretor da sua equipe o comprador que a ADM enviou para você.',
    'meus investidores': 'mostra os investidores que estão com você.',
    'mural da rede': 'mostra os corretores que acabaram de entrar.',
    'links de convite': 'guarda os links que levam o seu código, para convidar pessoas.',
    'correspondentes bancarios': 'mostra quem pode ajudar no financiamento do seu cliente.',
    'minhas captacoes': 'mostra os imóveis que você captou.',
    'minhas mensagens': 'conversas com pessoas da rede e avisos da Love Sale. O sino mostra quantas você ainda não leu.',
    'minha casa, minha vida': 'mostra 10 perguntas com respostas sobre o programa.',
    suporte: 'fala com os gestores e com o suporte técnico. O sino mostra as respostas novas.',
    'meu grid': 'mostra a linha do seu cadastro, com os botões de serviços, conta, histórico, líder, contrato e outros.',
    'lista de documentos do imovel': 'mostra os documentos do imóvel que você precisa pedir ao cliente.',
    'documentos pessoais': 'mostra o que pedir a compradores e vendedores, por estado civil e para empresa.',
    'ver cadastro': 'mostra os dados que você enviou, só para consulta.',
    'meus dados': 'mostra o seu cadastro completo, só para consulta.',
    'meu cadastro': 'abre o seu cadastro.',
    'continuar cadastro': 'volta para a etapa em que você parou.',
    'continuar meu cadastro': 'volta para a etapa em que você parou.',
    'visitas do dia': 'abre o módulo de visitas.',
    'convidar comprador': 'envia pelo WhatsApp o link do cadastro de comprador, já com o seu código.',
    'quero lembrar': 'guarda o nome do comprador e a data em que você quer começar com ele.',
    'grid de compradores': 'mostra a lista dos seus compradores, com Zap, Imóveis compatíveis e os outros botões.',
    'meus favoritos': 'mostra os imóveis que o seu corretor enviou.',
    'falar com meu corretor': 'mostra quem é o seu corretor.',
    'meus corretores': 'mostra os corretores que trabalham com você.',
    'meus financiamentos': 'guarda os financiamentos que você está conduzindo.',
    'consultas de spc': 'mostra os pedidos da ADM que esperam a sua resposta.',
    'simular caixa': 'abre o simulador da Caixa em outra aba.',
    'ver meu perfil no diretorio': 'mostra a sua administradora como os corretores veem.'
  };
  const BLOCOS = [
    [/^meus investidores/, 'Meus investidores: os investidores que estão com você.'],
    [/^minha equipe/, 'Minha equipe: os corretores ligados a você e as vagas reservadas.'],
    [/^meus links de convite/, 'Meus links de convite: quem se cadastra por eles chega com o seu código.'],
    [/^mural da rede/, 'Mural da rede: os corretores que acabaram de entrar.'],
    [/^correspondentes bancarios/, 'Correspondentes bancários da rede: quem pode ajudar no financiamento do seu cliente.'],
    [/^acompanhe seu atendimento/, 'Acompanhe seu atendimento: em que ponto está o seu pedido.'],
    [/^preferencias/, 'Preferências: o que você escolheu receber da rede.'],
    [/^sistemas dos bancos/, 'Sistemas dos bancos: guarde o link do sistema de cada banco e abra por aqui. Nunca coloque usuário ou senha.'],
    [/^meus cadastros|^meu cadastro/, 'Meu cadastro: o resumo e a situação do seu cadastro.']
  ];
  const chaveDe = texto => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const textos = seletor => [...document.querySelectorAll('#app ' + seletor)].map(el => el.textContent.trim());
  const EM_BREVE = 'area-em-breve';

  function area() {
    const cartoes = textos('.area-card strong')
      .filter(t => CARTOES[chaveDe(t)])
      .map(t => (t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t) + ': ' + CARTOES[chaveDe(t)]);
    const titulos = textos(':is(.area-secao-titulo, .area-conteudo h3, .gpad-t)').map(chaveDe);
    const blocos = BLOCOS.filter(([padrao]) => titulos.some(t => padrao.test(t))).map(([, texto]) => texto);
    const breve = [...new Set([...document.querySelectorAll('#app [data-act="' + EM_BREVE + '"]')].map(el => el.dataset.item))];
    return [
      { titulo: 'Para que serve', itens: ['É a sua página inicial na Rede Love Sale. Daqui você abre tudo o que usa no dia a dia.'] },
      { titulo: 'O que cada botão faz', itens: cartoes },
      ...(blocos.length ? [{ titulo: 'Mais abaixo na página', itens: blocos }] : []),
      { titulo: 'Bom saber', itens: [
        'O número no sino é o que ainda não foi lido.',
        ...(breve.length ? ['Ainda em preparação: ' + breve.join(', ') + '.'] : []),
        'Para sair da conta, clique no seu nome, no alto da página.'
      ] }
    ];
  }

  // ---------- telas abertas pela Área de trabalho ----------
  const verCadastro = () => [
    { titulo: 'Para que serve', itens: ['Mostra os dados que você enviou, do jeito que a ADM recebeu.'] },
    ...(document.querySelector('#app .fc-acoes') ? [{ titulo: 'Atalhos do alto', itens: ['Cada botão leva direto a uma parte do cadastro. Histórico, quando aparece, mostra o que já foi feito.'] }] : []),
    { titulo: 'Como mudar um dado', itens: ['Esta tela é só para consulta. Para corrigir alguma informação, fale com o suporte.'] }
  ];
  const fichaComprador = quem => [
    { titulo: 'Para que serve', itens: ['Mostra tudo sobre este comprador: quem cuida, o andamento e o cadastro que ele preencheu.'] },
    { titulo: 'Como usar', itens: [
      'Os botões do alto são os mesmos da lista: Zap, SPC, Resumo do contato, Imóveis compatíveis e os outros.',
      'Enviar pedido comprador manda pelo WhatsApp o formulário do pedido.',
      'Resumo do contato guarda cada conversa. Dá para criar um novo e editar um já salvo.',
      ...(quem === 'lider' ? ['Enviar ao liderado passa o comprador para um corretor da sua equipe.'] : []),
      'Completar pelo telefone abre o cadastro para você preencher com o comprador na linha.',
      'Clique em uma etapa do quadro de progresso para ir direto até ela.'
    ] },
    { titulo: 'Bom saber', itens: ['Etapa em amarelo ainda não foi preenchida.'] }
  ];
  const grade = quem => [
    { titulo: 'Para que serve', itens: [quem === 'lider'
      ? 'Mostra os compradores que a ADM enviou para você e com qual corretor cada um está.'
      : 'Mostra só os compradores que estão com você.'] },
    { titulo: 'Como usar', itens: [
      'Busque pelo nome, pelo código ou pelo WhatsApp.',
      'Abrir leva para a ficha do comprador, com todos os botões e o cadastro dele.',
      ...(quem === 'lider' ? ['Enviar ao liderado, no alto da tela, passa o comprador para um corretor da sua equipe.'] : []),
      'Zap abre a conversa no WhatsApp com uma mensagem pronta.',
      'Depois de falar com o comprador, escreva o Resumo do contato.',
      'SPC mostra o retorno da ADM: se o comprador possui restrições, não possui ou ainda está em consulta.',
      'Imóveis compatíveis busca na rede pela cidade, pelos bairros e pelo preço do pedido.',
      'O que não couber na linha fica em Mais...'
    ] },
    { titulo: 'Bom saber', itens: ['Quando o comprador favorita um imóvel ou pede visita, aparece um botão novo na linha dele.', 'As abas separam por etapa do cadastro. Filtrar separa por cidade e origem.'] }
  ];
  const financiamentos = [
    { titulo: 'Para que serve', itens: ['Guarda cada financiamento com o corretor, o imóvel e as suas observações.'] },
    { titulo: 'Como registrar', itens: [
      'Clique em + Novo financiamento.',
      'Escolha o corretor e o imóvel.',
      'Escreva as observações e clique em Salvar.'
    ] },
    { titulo: 'Bom saber', itens: ['A escolha da análise de crédito do comprador ainda está em construção.'] }
  ];

  const TELAS = {
    area,
    'area-compradores': () => [
      { titulo: 'Para que serve', itens: ['Reúne tudo dos seus compradores.'] },
      { titulo: 'O que cada botão faz', itens: textos('.area-card strong').map(t => t + ': ' + CARTOES[chaveDe(t)]) }
    ],
    'area-locatarios': () => [
      { titulo: 'Para que serve', itens: ['Reúne tudo dos seus locatários.'] },
      { titulo: 'O que cada botão faz', itens: textos('.area-card strong').map(t => t + ': ' + CARTOES[chaveDe(t)]) }
    ],
    // Minha Equipe (29/12/2026)
    'area-equipe': [
      { titulo: 'Para que serve', itens: ['Reúne tudo da sua equipe: os botões ficam à esquerda e o cadastro do corretor, à direita.'] },
      { titulo: 'O que cada botão faz', itens: [
        'Abrir cadastro corretor: mostra a lista dos seus corretores para você escolher um.',
        'Ver regras de comissão ainda está em construção.',
        'Minha equipe: mostra os corretores da sua equipe, até o limite de 10. Dali você também remove um corretor.',
        'Distribuir cliente: passa para um corretor o comprador que a ADM enviou.',
        'Distribuir captação: passa para um corretor o imóvel que a ADM enviou.'
      ] },
      { titulo: 'Como preencher o cadastro', itens: [
        'Escolha o corretor. Nome, cidade e bairros aparecem sozinhos.',
        'Responda às perguntas de 5 a 12.',
        'Marque os três termos e clique em Salvar. Só você e o gestor da rede veem.',
        'As bolinhas de cima mostram o cadastro que o próprio corretor preencheu, só para consulta.'
      ] }
    ],
    'area-investidores': [{ titulo: 'Para que serve', itens: ['Mostra os investidores que se cadastraram pelo seu link de convite.'] }],
    'area-mural': [
      { titulo: 'Para que serve', itens: ['Mostra os corretores que acabaram de entrar na rede.'] },
      { titulo: 'Como usar', itens: ['Observação à ADM envia um comentário sobre o corretor. Só a ADM vê.'] }
    ],
    'area-convites': [{ titulo: 'Para que serve', itens: ['Cada link leva o seu código. Copie e envie: quem se cadastra por ele chega como sua indicação.'] }],
    'area-correspondentes': [{ titulo: 'Para que serve', itens: ['Mostra os correspondentes verificados da rede, com bancos, cidades e serviços.'] }],
    'equipe-atencao': [
      { titulo: 'Para que serve', itens: ['Aqui começa o cadastro da sua equipe. Só você e o gestor da rede veem o que você escrever.'] },
      { titulo: 'Como usar', itens: ['Leia a mensagem e clique em Fazer o cadastro.', 'Na próxima tela, escolha o corretor.'] }
    ],
    'equipe-corretores': [
      { titulo: 'Para que serve', itens: ['Mostra todos os corretores ligados a você.'] },
      { titulo: 'Como usar', itens: ['Marque um corretor.', 'Clique em Abrir cadastro.'] }
    ],
    'equipe-cadastro': [
      { titulo: 'Para que serve', itens: ['Guarda o que você sabe sobre cada corretor, para ajudar no trabalho com ele. O corretor não vê este cadastro.'] },
      { titulo: 'Como preencher', itens: [
        'Escolha o corretor. Nome, cidade e bairros aparecem sozinhos.',
        'Responda às perguntas de 5 a 12.',
        'Marque os três termos e clique em Salvar.',
        'As bolinhas de cima mostram o cadastro que o próprio corretor preencheu, só para consulta.'
      ] },
      { titulo: 'Bom saber', itens: ['Corretor com o cadastro incompleto não entra na equipe. A tela mostra o que falta.', 'O limite é de 10 corretores, e a ADM pode mudar. Quem coloca o corretor na equipe é a ADM.'] }
    ],
    'equipe-minha-equipe': [
      { titulo: 'Para que serve', itens: ['Mostra todos os corretores da sua equipe e quantos lugares estão ocupados.'] },
      { titulo: 'Como usar', itens: ['O ✓ mostra se o corretor trabalha com venda, locação ou ambos.', 'CADASTRO A FAZER: você ainda não respondeu às perguntas sobre este corretor.', 'Convidar corretor está em construção.', 'O número em Captações e Compradores abre a lista do que está com ele.', 'Abrir leva para o cadastro dele, onde você pode mudar as respostas.', 'Remover tira o corretor da equipe. Você escreve o motivo, que só a ADM vê; o que estava com ele volta para você.'] },
      { titulo: 'Equipe completa', itens: ['Sem vaga, uma mensagem avisa toda vez que você abre esta tela.', 'Falar com o gestor manda uma mensagem para a ADM, que pode aumentar a equipe. A resposta chega em Suporte, em Meus pedidos.'] }
    ],
    'area-distribuir-cliente': [
      { titulo: 'Para que serve', itens: ['Mostra como dividir os compradores com a sua equipe. Leia e clique em Ver novos compradores.'] }
    ],
    'distribuir-cliente-compradores': [
      { titulo: 'Para que serve', itens: ['Passa para um corretor da sua equipe o comprador que a ADM enviou para você.'] },
      { titulo: 'Como usar', itens: ['Na linha do comprador, clique em Selecionar Corretor.', 'Escolha o corretor na lista que abre.', 'Confirme o envio.'] },
      { titulo: 'Bom saber', itens: ['Comprador já enviado fica azul, com o nome do corretor.', 'Cancelar desfaz o envio: o comprador sai da área do corretor e volta para você como Novo.', 'Só corretor ativo aparece na lista.'] }
    ],
    'equipe-distribuir-captacao': [
      { titulo: 'Para que serve', itens: ['Mostra como dividir as captações com a sua equipe. Leia e clique em Ver novas captações.'] }
    ],
    'equipe-nova-captacao': [
      { titulo: 'Para que serve', itens: ['Passa para um corretor da sua equipe a captação que a ADM enviou para você.'] },
      { titulo: 'Como usar', itens: ['Na linha da captação, clique em Selecionar Corretor.', 'Escolha o corretor na lista que abre.', 'Confirme o envio.'] },
      { titulo: 'Bom saber', itens: ['Captação já enviada fica azul, com o nome do corretor.', 'Cancelar desfaz o envio: a captação sai da área do corretor e volta para você como Nova.', 'Só corretor ativo aparece na lista.'] }
    ],
    'todas-mensagens': [
      { titulo: 'Para que serve', itens: ['Reúne em um só lugar as suas conversas e os avisos da Rede Love Sale.'] },
      { titulo: 'Os dois botões do alto', itens: [
        'Mensagens abre as conversas com pessoas da rede. Aqui você pode responder.',
        'Avisos da rede abre o que a Love Sale enviou. Eles só chegam, não têm resposta.'
      ] },
      { titulo: 'Como ler e responder', itens: [
        'Escolha um contato à esquerda. A conversa abre à direita.',
        'Para responder a uma pessoa, escreva embaixo e clique em Enviar.',
        'Abrir uma mensagem já marca como lida. Nos avisos curtos, use Já li.',
        'Quando a mensagem tem um termo, clique em Abrir para ler e aceitar.'
      ] },
      { titulo: 'Como encontrar uma mensagem', itens: [
        'Busque por código ou palavra.',
        'Use Não lidas, Com termo, o período e o filtro de cargo ou setor.',
        'Limpar filtros mostra tudo de novo.'
      ] },
      { titulo: 'Precisa de ajuda?', itens: ['Falar com o suporte abre um pedido para a equipe Love Sale.'] }
    ],
    suporte: [
      { titulo: 'Para que serve', itens: ['Envia um pedido para a equipe Love Sale e guarda a resposta.'] },
      { titulo: 'Para quem enviar', itens: [
        'Líder de vendas: dúvidas do seu trabalho. Sem líder, o pedido vai para a ADM.',
        'Suporte técnico do app: quando algo não funciona. Resposta em até 48 horas.',
        'Sugestões de melhorias: ideias para a rede.',
        'Ouvidoria: denúncia ou reclamação. Só o principal gestor vê quem enviou.'
      ] },
      { titulo: 'Como enviar', itens: [
        'Escolha à esquerda quem vai receber.',
        'Marque a opção, escreva o assunto e conte o que aconteceu.',
        'Clique em Enviar mensagem e guarde o protocolo.'
      ] },
      { titulo: 'Depois de enviar', itens: ['A resposta aparece em Meus pedidos.', 'Abra o pedido para ver a conversa e responder quantas vezes precisar.', 'Quando a equipe conclui o chamado, ninguém responde mais. Se precisar, envie um novo pedido.'] }
    ],
    'ver-cadastro': verCadastro,
    'meus-dados': verCadastro,
    'des-meu-grid': [
      { titulo: 'Para que serve', itens: ['Mostra a linha do seu cadastro, a mesma que a equipe Love Sale vê, com o status atualizado na hora.'] },
      { titulo: 'O que cada botão faz', itens: [
        'Corrigir e reenviar funciona quando a equipe pede uma correção.',
        'Meus serviços, Conta bancária e Atualizar perfil mudam os seus dados.',
        'Indicar envia uma pessoa para a rede. Histórico mostra tudo o que foi feito.',
        'Quero falar abre as opções para falar com o seu líder: WhatsApp, e-mail ou mensagem pelo sistema.',
        'Meus docs e Meu contrato abrem a página de cada um.'
      ] },
      { titulo: 'Bom saber', itens: ['O que não couber na linha fica em Mais...'] }
    ],
    'des-ver-cadastro': [
      { titulo: 'Para que serve', itens: ['Mostra os dados que você enviou.'] },
      { titulo: 'Atalhos do alto', itens: [
        'Dados pessoais, Meus serviços e Conta bancária levam direto a essa parte do cadastro.',
        'Meu contrato, Meus docs, Histórico e Indicar abrem a página de cada um.'
      ] },
      { titulo: 'Como mudar um dado', itens: ['Clique em EDITAR no endereço, nos serviços ou na conta.', 'Para nome, CPF, e-mail e WhatsApp, fale com o suporte.'] }
    ],
    'des-atualizar': [
      { titulo: 'Para que serve', itens: ['Muda o seu endereço, os seus serviços e a sua conta bancária.'] },
      { titulo: 'Como usar', itens: ['Clique em EDITAR no que mudou.', 'Corrija os campos e clique em Salvar.', 'A equipe Love Sale recebe o aviso da mudança.'] }
    ],
    'des-indicar': [
      { titulo: 'Para que serve', itens: ['Indica um profissional ou corretor para a rede.'] },
      { titulo: 'Como usar', itens: ['Preencha o nome, o WhatsApp e o que a pessoa faz.', 'Clique em Indicar. A equipe Love Sale entra em contato.'] },
      { titulo: 'Bom saber', itens: ['Você pode indicar quantas pessoas quiser.'] }
    ],
    'des-documentos': [
      { titulo: 'Para que serve', itens: ['Reúne o seu contrato e os termos que você aceitou.'] },
      { titulo: 'Como usar', itens: ['Clique em VER TERMO para ler o texto.', 'Abrir meu contrato mostra o contrato e o botão de assinar.'] }
    ],
    'des-contrato': [
      { titulo: 'Para que serve', itens: ['Mostra o seu contrato com a Rede Love Sale.'] },
      { titulo: 'Como assinar', itens: ['Leia o texto até o fim.', 'Clique em Assinar contrato e confirme.'] },
      { titulo: 'Bom saber', itens: ['O contrato aparece depois da aprovação, quando a equipe envia.'] }
    ],
    acompanhamento: [
      { titulo: 'Para que serve', itens: ['Mostra em que ponto está a análise do seu cadastro.'] },
      { titulo: 'O que acontece agora', itens: [
        'A equipe Love Sale confere os seus dados.',
        'A resposta chega em Minhas Mensagens.',
        'Se faltar alguma informação, o portal mostra o que corrigir.'
      ] }
    ],
    // Compradores: telas abertas pela área de trabalho de todos os cargos.
    link: [
      { titulo: 'Para que serve', itens: ['Convida um comprador para se cadastrar. Ele chega ligado ao seu código.'] },
      { titulo: 'Como enviar', itens: [
        'Digite o WhatsApp do comprador e clique em Enviar pelo zap.',
        'Se preferir, baixe a imagem ou copie o link e envie por onde quiser.'
      ] },
      { titulo: 'Bom saber', itens: ['Abrir como comprador mostra o que ele vai ver.'] }
    ],
    lembrar: [
      { titulo: 'Para que serve', itens: ['Guarda o comprador que pediu para começar em outro dia.'] },
      { titulo: 'Como usar', itens: ['Escreva o nome, a data para iniciar e uma observação.', 'Clique em SALVAR. O lembrete aparece na lista Meus lembretes.'] }
    ],
    meus: grade('corretor'),
    lider: grade('lider'),
    'meus-ficha': fichaComprador('corretor'),
    'lider-ficha': fichaComprador('lider'),
    favoritos: [
      { titulo: 'Para que serve', itens: ['Mostra os imóveis que o seu corretor enviou pelo WhatsApp.'] },
      { titulo: 'O que você pode fazer', itens: [
        'Abrir mostra os dados do imóvel.',
        'Favoritar coloca o imóvel no começo da lista.',
        'Quero visita pede uma visita ao imóvel.',
        'Quero simulação primeiro pede a análise de crédito antes da visita.'
      ] },
      { titulo: 'Bom saber', itens: ['O seu corretor é avisado de cada escolha.'] }
    ],
    'meu-corretor': [
      { titulo: 'Para que serve', itens: ['Mostra quem é o seu corretor e por onde ele fala com você.'] },
      { titulo: 'Bom saber', itens: ['Se ainda não aparece um nome, a rede está escolhendo o seu corretor.', 'Para qualquer dúvida, use o botão Suporte Love Sale.'] }
    ],
    // Correspondentes bancários.
    'meus-corretores': [
      { titulo: 'Para que serve', itens: ['Mostra os corretores da rede que trabalham com você.'] },
      { titulo: 'Como usar', itens: ['Clique no número para abrir a conversa no WhatsApp.'] }
    ],
    'meus-financiamentos': financiamentos,
    'novo-financiamento': financiamentos,
    consultas: [
      { titulo: 'Para que serve', itens: ['Mostra as consultas de SPC que a ADM pediu para você fazer.'] },
      { titulo: 'Como responder', itens: [
        'Clique em Responder para ver o CPF completo.',
        'Faça a consulta e marque o resultado.',
        'Se houver restrição, escreva as pendências. Depois clique em Enviar resposta.'
      ] },
      { titulo: 'Regras', itens: ['O prazo é de 24 horas.', 'Cada CPF aberto fica registrado no seu nome.', 'Depois de enviada, a resposta não muda.'] }
    ],
    'conta-bancaria': [
      { titulo: 'Para que serve', itens: ['Guarda a conta em que você vai receber.'] },
      { titulo: 'Como usar', itens: [
        'Preencha o que tiver agora e clique em Salvar conta bancária.',
        'O que faltar você completa depois.',
        'Com todos os dados, a conta vai para conferência da ADM.'
      ] }
    ],
    // Conta deixada para depois do envio (UI.contaDepois), nas roles em que ela é cadastrada uma vez só.
    'conta-depois': [
      { titulo: 'Para que serve', itens: ['Guarda a conta que você deixou para depois quando enviou o cadastro.'] },
      { titulo: 'Como usar', itens: [
        'Preencha os campos e clique em Salvar conta bancária.',
        'Confira antes de salvar: depois disso, a conta só muda pelo Suporte.'
      ] },
      { titulo: 'Bom saber', itens: ['O aviso da Área de trabalho some assim que a conta é salva.'] }
    ],
    // Líderes de vendas.
    reavaliacao: [
      { titulo: 'Para que serve', itens: ['Atualiza a sua experiência e as suas competências a cada 6 meses.'] },
      { titulo: 'Como usar', itens: ['Confira as respostas, mude o que for preciso e clique em Salvar reavaliação.', 'As notas anteriores ficam guardadas.'] }
    ],
    // Administradoras de imóveis.
    diretorio: [
      { titulo: 'Para que serve', itens: ['Mostra as administradoras ativas da rede.'] },
      { titulo: 'Como usar', itens: [
        'Filtre por cidade, serviço, tipo de operação e repasse.',
        'Ver perfil abre os detalhes. Zap abre a conversa no WhatsApp.',
        'Reportar envia um problema. Só a ADM lê.'
      ] }
    ],
    'diretorio-perfil': [
      { titulo: 'Para que serve', itens: ['Mostra a administradora como os corretores da rede veem.'] }
    ],
    indicar: [
      { titulo: 'Para que serve', itens: ['Indica uma administradora de imóveis para a rede.'] },
      { titulo: 'Como usar', itens: ['Preencha os dados e clique em Enviar indicação. A ADM envia o convite.'] },
      { titulo: 'Bom saber', itens: ['A indicação fica no seu código, com data e hora.', 'Só a ADM vê os dados que você enviou.'] }
    ]
  };

  // Endereço "area" de quem ainda está no cadastro mostra a etapa: a Área de trabalho é reconhecida pela tela desenhada.
  function telaAberta() {
    if (document.querySelector('#app .area-trabalho-pessoal')) return 'area';
    const id = String(LS.app?.tela?.()?.id || '').split('/')[0];
    return id === 'area' ? '' : IGUAIS[id] || id;
  }

  // Devolve o tutorial da tela aberta, ou null nas telas do cadastro (vale o do módulo).
  LS.ui.tutorialDaTela = () => {
    const id = telaAberta();
    const texto = TELAS[id];
    if (!texto && CADASTRO.test(id)) return null;
    const modulo = LS.app?.modulo?.codigo || '';
    const titulo = document.querySelector('#app .topo h1')?.textContent || LS.app?.tela?.()?.nome || '';
    return {
      titulo: 'TUTORIAL',
      subtitulo: id === 'area' ? 'Área de trabalho' : titulo.split(' · ')[0],
      // Texto editado na tela fica guardado só para ela.
      chave: 'ls-tutorial-v1:tela:' + (typeof texto === 'object' ? id : modulo + ':' + id),
      secoes: typeof texto === 'function' ? texto() : texto || []
    };
  };
})();
