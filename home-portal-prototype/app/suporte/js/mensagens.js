/* Mensagens do Suporte: texto de referência do módulo Mensagens ADM (seção 6 do PDF). Aqui só simuladas.
   Carregado também pela ADM, para todas aparecerem em Mensagens ADM Interno. */
(() => {
  'use strict';

  const MENSAGENS = {
    'SU-01': { quando: 'Na tela, ao escolher o líder.', para: 'Corretor', titulo: 'SUPORTE DO LÍDER DE VENDAS', naTela: true, botao: 'ESCREVER MENSAGEM',
      texto: 'Você poderá enviar uma mensagem ao seu líder de vendas e aguardar pelo seu retorno por e-mail ou pela área de trabalho.\nSeu líder: [nome do líder].' },
    'SU-02': { quando: 'Quando chega um pedido ao líder.', para: 'Líder de vendas', titulo: 'NOVO PEDIDO DE SUPORTE', botao: 'RESPONDER',
      texto: 'O corretor [nome], de [cidade], pediu suporte:\n"[texto do pedido]"\nResponda pela sua área de trabalho.' },
    'SU-03': { quando: 'Na tela, ao escolher o suporte técnico.', para: 'Corretor', titulo: 'SUPORTE TÉCNICO', naTela: true, botao: 'CONTINUAR',
      texto: 'Obrigado por ajudar nas melhorias da nossa rede de negócios.\nAtt. Equipe T.I.' },
    'SU-04': { quando: 'Na tela, ao enviar o pedido técnico.', para: 'Corretor', titulo: 'PEDIDO TÉCNICO ENVIADO', naTela: true, botao: 'Acompanhar (Meus pedidos)',
      texto: 'Obrigado pela sua colaboração. Daremos um retorno sobre dúvidas e melhorias em 48 horas na sua área de trabalho.\n' +
        'Protocolo: [SUP-0000].\n' +
        'Att. Equipe T.I.' },
    'SU-05': { quando: 'Quando chega um protocolo à T.I.', para: 'T.I. (área de tecnologia)', titulo: 'NOVO PROTOCOLO TÉCNICO', botao: 'ABRIR PROTOCOLO',
      texto: 'Protocolo [SUP-0000] · módulo [módulo].\nProblema: "[descrição]".\nCelular: [modelo] · app [versão] · [prints].' },
    'SU-06': { quando: 'Na tela, ao enviar uma sugestão.', para: 'Corretor', titulo: 'SUGESTÃO RECEBIDA', naTela: true, botao: 'OK',
      texto: 'Obrigado pelas sugestões de melhorias.\nSeu pedido será encaminhado diretamente ao gestor para análise.' },
    'SU-07': { quando: 'Quando chega uma sugestão ao gestor.', para: 'Gestor', titulo: 'NOVA SUGESTÃO DE MELHORIA', botao: 'ANALISAR',
      texto: 'O corretor [nome], de [cidade], enviou uma sugestão:\n"[texto da sugestão]"' },
    'SU-08': { quando: 'Na tela, ao enviar uma denúncia.', para: 'Corretor', titulo: 'OUVIDORIA', naTela: true, botao: 'ENVIAR COM SIGILO',
      texto: 'Recebemos sua denúncia de conduta antiética. Ela será lida somente pelo principal gestor da rede, com total sigilo sobre sua identidade.\n' +
        'Você terá retorno pelo zap ou e-mail que escolher. Obrigado por ajudar a manter a Rede Love Sale séria e confiável.\n' +
        'Armando Ferrari Neto · Gestor da Rede Love Sale.' },
    'SU-09': { quando: 'Quando chega uma denúncia ao principal gestor.', para: 'Principal gestor', titulo: 'NOVA OUVIDORIA · SIGILOSA', botao: 'ABRIR OUVIDORIA', sigilo: true,
      texto: 'Novo pedido de ouvidoria de [nome do corretor].\n"[relato]"\nRetorno preferido: [zap ou e-mail].' },
    'SU-10': { quando: 'Quando o pedido é respondido.', para: 'Corretor', titulo: 'SUA RESPOSTA CHEGOU', botao: 'VER RESPOSTA',
      texto: 'Olá, [nome]! [Líder / T.I. / gestor] respondeu o seu pedido [protocolo, se houver]:\n"[resposta]"' },
    'SU-11': { quando: 'Quando o protocolo passa de 48 horas.', para: 'T.I. e ADM', titulo: 'PROTOCOLO COM MAIS DE 48 HORAS', botao: 'ABRIR PROTOCOLO',
      texto: 'O protocolo [SUP-0000] do corretor [nome] está aberto há [horas] horas.\nResponda o quanto antes.' },
    'SU-12': { quando: 'Na tela, ao enviar o pedido ao líder ou a sugestão.', para: 'Corretor', titulo: 'MENSAGEM ENVIADA COM SUCESSO!', naTela: true, botao: 'OK',
      texto: 'Mensagem enviada com sucesso!\nVocê será avisado quando a resposta chegar.' },
    'SU-13': { quando: 'Na tela, antes de concluir um chamado.', para: 'ADMIN e T.I.', titulo: 'Concluir o chamado?', naTela: true, botao: 'CONCLUIR',
      texto: 'Depois de concluído, ninguém responde mais e o chamado não reabre.\nA conversa e o histórico continuam guardados.' },
  };
  window.SuporteMensagens = window.LS?.mensagensPadrao ? window.LS.mensagensPadrao.catalogar('suporte', MENSAGENS) : MENSAGENS;
})();
