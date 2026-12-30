/* Love Sale · Módulo de Visita ao Imóvel — mensagens. Carregado também pela ADM, para todas aparecerem em Mensagens ADM Interno.
   Variáveis entre [colchetes] são trocadas pelo dado real. */
(() => {
  "use strict";

  window.MensagensVisitas = window.LS.mensagensPadrao.catalogar("visitas", {
    V01: {
      quando: "Ao enviar o pedido de visita",
      titulo: "PEDIDO DE VISITA ENVIADO (na tela)",
      para: "Usuário que pediu a visita",
      texto: "Seu pedido para visita foi enviado ao seu corretor. Favor aguardar mensagem de confirmação.\n" +
        "Att. Equipe Love Sale."
    },
    V02: {
      quando: "Quando um pedido novo chega ao corretor e ao proprietário",
      titulo: "NOVO PEDIDO DE VISITA",
      para: "Corretor captador · Proprietário · Líder de vendas · ADM Love Sale",
      texto: "Você recebeu um novo pedido de visita.\n" +
        "Imóvel: [imovel] · Dia: [dia] · Hora: [hora]\n" +
        "Abra o grid de visitas para operar."
    },
    V03: {
      quando: "Quando o local do imóvel é enviado pelo Maps",
      titulo: "LOCALIZAÇÃO DO IMÓVEL (Maps)",
      para: "Os marcados em Enviar para",
      texto: "Segue o local do imóvel para visitação.\n" +
        "Imóvel: [imovel]\n" +
        "Dia: [dia]\n" +
        "Hora: [hora]\n" +
        "📍 [maps]"
    },
    V04: {
      quando: "Ao enviar o link de análise rápida de crédito",
      titulo: "ANÁLISE RÁPIDA DE CRÉDITO",
      para: "Comprador",
      texto: "Prezado comprador, Sr(a). [comprador].\n" +
        "Para evitar perda de tempo na visitação, é necessário fazer a sua análise rápida de crédito.\n" +
        "Favor responder às perguntas e saberemos se você possui algum impedimento de crédito que não conheça.\n" +
        "Isso auxilia o corretor na seleção de imóveis e a ajudá-lo com qualquer impedimento que tenha na aquisição do crédito imobiliário.\n" +
        "Segue o link da análise rápida: [link]\n" +
        "Corretor: [corretor]"
    },
    V05: {
      quando: "Lembrete quando a análise rápida ainda não foi feita",
      titulo: "LEMBRETE · ANÁLISE DE CRÉDITO NÃO FEITA",
      para: "Comprador",
      texto: "Verificamos que sua análise rápida de crédito ainda não foi feita. Estou enviando um link para saber se teremos impedimentos de " +
        "crédito ou não.\n" +
        "Link: [link]"
    },
    V07: {
      quando: "Ao cancelar um pedido pendente",
      titulo: "CANCELAMENTO DO PEDIDO",
      para: "Proprietário (tela) → grid do corretor",
      texto: "Favor explicar o cancelamento (3 linhas):\n" +
        "Cancelamento registrado.\n" +
        "Motivo: [motivo]"
    },
    V08: {
      quando: "Quando o proprietário aprova a visita",
      titulo: "VISITA APROVADA PELO PROPRIETÁRIO",
      para: "Corretor captador",
      texto: "O proprietário confirmou o dia da visita.\n" +
        "Dia: [dia] · Hora: [hora]\n" +
        "Aperte CONFIRMADO na sua área de serviço."
    },
    V09: {
      quando: "Quando corretor e proprietário confirmam ou a visita é realizada",
      titulo: "VISITA CONFIRMADA",
      para: "ADM · Líder · Corretor · Comprador · Vendedor",
      texto: "A visita foi confirmada pelo corretor.\n" +
        "Dia: [dia]\n" +
        "Hora: [hora]\n" +
        "Comprador: [comprador]\n" +
        "Nossa rede irá lembrá-los 2 horas antes da visita.\n" +
        "Att. Equipe Love Sale."
    },
    V11: {
      quando: "Ao cancelar uma visita confirmada",
      titulo: "CANCELAMENTO DA VISITA",
      para: "Líder de vendas · Comprador · Proprietário",
      texto: "Cancelamento da visita.\n" +
        "Imóvel: [imovel]\n" +
        "Comprador: [comprador]\n" +
        "Motivo do cancelamento: [motivo]"
    },
    V12: {
      quando: "Ao enviar o relatório da visita",
      titulo: "RELATÓRIO ENVIADO (na tela)",
      para: "Corretor (na tela) · Líder · Vendedor · ADM",
      texto: "Esse relatório será enviado para o líder de vendas, o vendedor e a ADM Rede Love Sale.\n" +
        "Att. Equipe Love Sale."
    },
    V13: {
      quando: "Ao sugerir imóveis similares ao comprador",
      titulo: "IMÓVEIS SIMILARES",
      para: "Comprador",
      texto: "Separamos imóveis parecidos com o que você visitou: mesmo número de quartos, na mesma cidade e com preço próximo.\n" +
        "[lista]\n" +
        "Corretor: [corretor]"
    },
    // Textos que dependem de quem fez a ação ou de quem recebe.
    "pedido-proprietario": {
      quando: "Quando um pedido novo chega ao proprietário",
      titulo: "NOVO PEDIDO DE VISITA",
      para: "Proprietário",
      texto: "Você recebeu um novo pedido de visita ao seu imóvel.\n" +
        "Imóvel: [imovel] · Dia: [dia] · Hora: [hora]\n" +
        "Confirme ou cancele a visita."
    },
    "confirmada-comprador": {
      quando: "Quando os dois confirmam a visita",
      titulo: "VISITA CONFIRMADA",
      para: "Comprador",
      texto: "Sua visita está confirmada.\n" +
        "Imóvel: [imovel] · Dia: [dia] · Hora: [hora]\n" +
        "Até logo!"
    },
    "pedido-cancelado": {
      quando: "Quando o pedido pendente é cancelado",
      titulo: "CANCELAMENTO DO PEDIDO",
      para: "Quem cancelou · Proprietário · Corretor",
      texto: "Pedido cancelado por [quem].\n" +
        "Motivo: [motivo]"
    },
    "visita-cancelada": {
      quando: "Quando a visita confirmada é cancelada",
      titulo: "CANCELAMENTO DA VISITA",
      para: "Quem cancelou · Líder de vendas · Comprador · Proprietário",
      texto: "Visita cancelada por [quem].\n" +
        "Motivo: [motivo]"
    },
    "avaliacao-enviada": {
      quando: "Na tela, ao enviar a avaliação da visita",
      titulo: "RELATÓRIO ENVIADO",
      para: "Corretor",
      texto: "Avaliação enviada ao líder, vendedor e ADM.\n" +
        "Att. Equipe Love Sale."
    },
    "avaliacao-reenviada": {
      quando: "Na tela, ao reenviar a avaliação da visita",
      titulo: "RELATÓRIO ENVIADO",
      para: "Corretor",
      texto: "Avaliação atualizada e reenviada ao líder, vendedor e ADM.\n" +
        "Att. Equipe Love Sale."
    },
    "confirmacao-registrada": {
      quando: "Na tela, quando só um dos dois confirmou",
      titulo: "CONFIRMAÇÃO REGISTRADA",
      para: "Corretor · Proprietário",
      texto: "Sua confirmação foi registrada. A outra parte ainda precisa confirmar."
    },
    "confirmacao-completa": {
      quando: "Na tela, quando os dois confirmaram",
      titulo: "CONFIRMAÇÃO REGISTRADA",
      para: "Corretor · Proprietário",
      texto: "A visita está confirmada."
    },
    "dados-enviados": {
      quando: "Na tela, ao enviar o parecer da visita ao comprador",
      titulo: "MENSAGEM ENVIADA AO COMPRADOR",
      para: "Corretor",
      texto: "Foi enviada uma mensagem ao comprador com o parecer da visita. Aguarde a confirmação dele."
    },
    "dados-comprador": {
      quando: "Quando o corretor envia os dados da visita",
      titulo: "DADOS DA VISITA",
      para: "Comprador",
      texto: "Dados da visita enviados ao comprador pelo corretor."
    },
    "parecer-comprador": {
      quando: "Quando o corretor envia o parecer da visita ao comprador em #/visita",
      titulo: "PARECER DA VISITA ENVIADO AO COMPRADOR",
      para: "Comprador",
      texto: "O corretor [corretor] enviou o parecer sobre a visita ao imóvel [imovel].\n" +
        "Uma conversa foi aberta no módulo de mensagens para você. Favor confirmar o recebimento e o parecer."
    },
    "avaliar-visita": {
      quando: "No horário marcado da visita (ou no dia da visitação, quando não há horário), após a ADM acionar Avaliar visita",
      titulo: "AVALIAR VISITA",
      para: "Corretor captador",
      texto: "Chegou a hora da visita ao imóvel [imovel] com [comprador].\n" +
        "Avalie a visita pelo link: [link]\n" +
        "Este aviso também será enviado via zap para o captador [captador].\n" +
        "Sua conclusão ficará registrada na ADM, em Visitas."
    },
    "avaliacao-agendada": {
      quando: "Quando a ADM aciona Avaliar visita e o horário da visita ainda não chegou",
      titulo: "AVALIAÇÃO DE VISITA AGENDADA",
      para: "ADM Love Sale",
      texto: "A avaliação da visita [id] foi agendada para [quando].\n" +
        "No horário marcado, o link de avaliação será enviado à área de serviço do corretor e via zap para o captador.\n" +
        "A conclusão ficará em Visitas na ADM."
    },
    "avaliacao-conclusao": {
      quando: "Quando o corretor envia a avaliação da visita",
      titulo: "CONCLUSÃO DA AVALIAÇÃO DA VISITA",
      para: "ADM Love Sale",
      texto: "Visita [id] · Imóvel [imovel] · Comprador [comprador].\n" +
        "[resumo]\n" +
        "Conclusão registrada em Visitas na ADM."
    },
    "so-corretor": {
      quando: "Quando outro cargo tenta uma ação do corretor",
      titulo: "AÇÃO NÃO POSSÍVEL",
      para: "Todos",
      texto: "Somente o corretor captador executa esta ação. Troque o cargo em \"Ver como\" para testar."
    },
    "acao-nao-possivel": {
      quando: "Quando a ação não pode ser feita. O motivo muda conforme o caso",
      titulo: "AÇÃO NÃO POSSÍVEL",
      para: "Todos",
      texto: "[motivo]"
    }
  });
})();
