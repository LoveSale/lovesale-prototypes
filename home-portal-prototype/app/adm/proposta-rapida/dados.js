/* Love Sale · Módulo Proposta Rápida · dados estáticos, textos oficiais do PDF e mensagens padrão.
   Os textos seguem fielmente o PDF "PROPOSTA RÁPIDA – LOVE SALE.pdf" (31 páginas).
   Mensagens e alerta são lidos do catálogo LS.mensagensPadrao para refletir edições feitas na ADM. */
(() => {
  'use strict';

  const MENSAGENS_PADRAO = {
    P8: {
      id: 'P8',
      titulo: 'PROPOSTA RÁPIDA',
      para: 'Corretor',
      quando: 'Ao clicar em "Proposta rápida?" na ADM',
      botao: 'FAZER PROPOSTA RÁPIDA',
      assinatura: 'Att: Gestor',
      texto: [
        'Na proposta rápida você terá somente:',
        '• Os dados financeiros da proposta, para rápida compreensão.',
        '• Não terá cláusulas e condições de uma proposta completa.',
        '• Serve para o comprador ter uma ideia de como será o coração financeiro da proposta.',
        '• Torna mais rápida a compreensão.',
        '• Os dados colocados aqui farão parte da sua proposta final e assim você não perde tempo algum.',
        '',
        'Boa sorte nas vendas!',
        '',
        'Att: Gestor'
      ].join('\n')
    },
    P9: {
      id: 'P9',
      titulo: 'CUSTOS DE ESCRITURA',
      para: 'Corretor',
      quando: 'Ao clicar no item 21 (escritura + registro + imposto ITBI)',
      botao: 'VOLTAR AO CADASTRO',
      assinatura: 'Att: Equipe',
      texto: [
        'Corretor!',
        '',
        'Para fins de cálculos rápidos, sugerimos que você utilize o valor de 6% sobre o valor de venda para os custos de escrituração.',
        '',
        'Poderá ser menos ou mais, mas dará ao comprador uma ideia de valores.',
        '',
        'Att: Equipe'
      ].join('\n')
    },
    P13: {
      id: 'P13',
      titulo: 'APROVAÇÃO DA PROPOSTA',
      para: 'Corretor',
      quando: 'Ao clicar em "Enviar para: líder de vendas e ADM" na planilha',
      botao: 'VOLTAR À PROPOSTA',
      assinatura: 'Att: Gestor principal',
      texto: [
        'Favor aguardar aprovação da proposta pela ADM e líder de vendas.',
        '',
        'Pode demorar alguns minutos.',
        '',
        'Att: Gestor principal'
      ].join('\n')
    },
    P14: {
      id: 'P14',
      titulo: 'AUMENTAR/DIMINUIR COMISSÃO',
      para: 'Líder de vendas',
      quando: 'Ao clicar em "Aumentar/diminuir comissão?" no menu lateral',
      botao: 'VOLTAR À PROPOSTA',
      assinatura: 'Att: Equipe Love Sale',
      texto: [
        'A Rede Love Sale utiliza o valor de 6% de comissão no Estado de São Paulo.',
        '',
        'Qualquer valor acima será feito pelos corretores, sem qualquer responsabilidade jurídica da Rede Love Sale.',
        '',
        'Para casos específicos, com necessidade de negociar a comissão de 6%, o líder de vendas deverá requisitar reunião rápida com o gestor Armando.',
        '',
        'Att: Equipe Love Sale'
      ].join('\n')
    }
  };

  const ALERTA_LIDER_TEXTO =
    'ATENÇÃO, LÍDER! Você só poderá enviar para o proprietário após a aprovação de todos: ' +
    'comprador, corretor de vendas, corretor captador, líder de vendas e gestão ADM da rede.';

  // Cataloga no banco de Mensagens ADM Interno (Nota 4 da pág. 1 do PDF).
  if (window.LS?.mensagensPadrao?.catalogar) {
    window.LS.mensagensPadrao.catalogar('proposta-rapida', [
      ...Object.values(MENSAGENS_PADRAO).map(m => ({
        id: m.id,
        titulo: m.titulo,
        texto: m.texto,
        para: m.para,
        quando: m.quando
      })),
      {
        id: 'alerta-lider',
        titulo: 'ALERTA AO LÍDER · ENVIO AO PROPRIETÁRIO',
        texto: ALERTA_LIDER_TEXTO,
        para: 'Líder de vendas',
        quando: 'Na tela Aprovar proposta, antes do envio ao proprietário'
      }
    ]);
  }

  function obterMensagem(id, valores = {}) {
    const base = MENSAGENS_PADRAO[id];
    if (window.LS?.mensagensPadrao?.usar) {
      try {
        const cat = window.LS.mensagensPadrao.usar('proposta-rapida:' + id, valores);
        return {
          ...(base || {}),
          id,
          codigo: cat.codigo,
          titulo: cat.titulo || base?.titulo || '',
          texto: cat.texto || base?.texto || ''
        };
      } catch {
        /* fallback para o texto base */
      }
    }
    return base ? { ...base, codigo: id } : { id, codigo: id, titulo: '', texto: '' };
  }

  function obterAlertaLider() {
    const m = obterMensagem('alerta-lider');
    return m.texto || ALERTA_LIDER_TEXTO;
  }

  const MENU_LATERAL = [
    {
      act: 'pr-ir-minhas',
      balao: 'pr-lado-minhas',
      titulo: 'Minhas propostas',
      desc: 'Abre o grid com as propostas rápidas do corretor de vendas e do captador.'
    },
    {
      act: 'pr-ir-todas',
      balao: 'pr-lado-todas',
      titulo: 'Todas as propostas da rede',
      desc: 'Abre o grid com todas as propostas rápidas da rede.'
    },
    {
      act: 'pr-ir-correspondente',
      balao: 'pr-lado-correspondente',
      titulo: 'Correspondente bancário',
      desc: 'Abre a seleção do correspondente. Após a seleção, traz nome, zap e e-mail.'
    },
    {
      act: 'pr-em-construcao',
      valor: 'Técnicas de fechamento',
      balao: 'pr-lado-tecnicas',
      titulo: 'Técnicas de fechamento',
      desc: 'EM CONSTRUÇÃO'
    },
    {
      act: 'pr-em-construcao',
      valor: 'Confissão de dívidas?',
      balao: 'pr-lado-confissao',
      titulo: 'Confissão de dívidas?',
      desc: 'EM CONSTRUÇÃO'
    },
    {
      act: 'pr-ir-juros',
      balao: 'pr-lado-juros',
      titulo: 'Calcular juros',
      desc: 'Abre os dados da confissão e o script para calcular a parcela mensal na sua IA.'
    },
    {
      act: 'pr-ir-link',
      balao: 'pr-lado-link',
      titulo: 'Enviar link proposta?',
      desc: 'Abre a escolha de quem recebe o link da proposta. Somente para o líder de vendas.'
    },
    {
      act: 'pr-ir-comissoes',
      balao: 'pr-lado-comissoes',
      titulo: 'Comissões',
      desc: 'Abre a seleção: regras de comissão ou comissão da proposta.'
    },
    {
      act: 'pr-ir-aumentar-comissao',
      balao: 'pr-lado-aumentar-comissao',
      titulo: 'Aumentar/diminuir comissão?',
      desc: 'Abre a mensagem ao líder de vendas sobre a comissão de 6%.'
    }
  ];

  const TERMOS = [
    {
      num: 38,
      campo: 'termoPrivacidade',
      titulo: 'Li e aceito o termo de privacidade (lei de proteção de dados) *',
      texto: 'EM CONSTRUÇÃO — Texto definitivo será carregado do módulo de Mensagens.'
    },
    {
      num: 39,
      campo: 'termoComissao',
      titulo: 'Li e aceito o termo de comissão da rede *',
      texto: 'EM CONSTRUÇÃO — Texto definitivo será carregado do módulo de Mensagens.'
    },
    {
      num: 40,
      campo: 'termoResponsabilidade',
      titulo: 'Li e aceito o termo de responsabilidade *',
      texto: 'EM CONSTRUÇÃO — Texto definitivo será carregado do módulo de Mensagens.'
    }
  ];

  const AVISO_CORRESPONDENTE =
    'Fica sob responsabilidade da correspondente bancária os valores de financiamento e o bom andamento dos serviços.';

  const TUTORIAL = [
    '1. O comprador deverá ser usuário da Rede Love Sale, obrigatoriamente, para fazer a proposta.',
    '2. Nenhum dado se perde: você pode preencher qualquer parte em qualquer ordem.',
    '3. Ao concluir e aceitar os 3 termos, clique em "Ver proposta" e depois em "Enviar para: líder de vendas e ADM".',
    '4. O líder de vendas e a ADM aprovam no grid e enviam às partes para aprovação na área de serviço.',
    '5. O envio para o proprietário só é liberado após a aprovação de todos. A proposta contratual é liberada após aprovação do líder e da ADM.'
  ];

  window.DadosPropostaRapida = {
    MENSAGENS_PADRAO,
    MENU_LATERAL,
    TERMOS,
    ALERTA_LIDER_P18: ALERTA_LIDER_TEXTO,
    AVISO_CORRESPONDENTE,
    TUTORIAL,
    obterMensagem,
    obterAlertaLider
  };
})();
