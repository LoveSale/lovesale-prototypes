/* Colaboradores da Rede (COL-0000 · v8) · textos, campos, listas e status do módulo interno da ADM.
   Fonte: docs/modulos/colaboradores.md (PDF v8). As regras ficam em lib/api/colaboradores.js.
   Funções, setores e níveis de acesso são listas de exemplo até o gestor mandar as oficiais. */
window.ColaboradoresDados = (() => {
  'use strict';

  const ST = Object.freeze({
    PENDENTE: 'pendente',
    LINK_ENVIADO: 'link_enviado',
    RECEBIDO: 'cadastro_recebido',
    ATIVO: 'cadastrado',
    RECUSADO: 'recusado',
    ENCERRADO: 'encerrado'
  });
  const SITUACAO_PENDENTE = Object.freeze({
    [ST.LINK_ENVIADO]: 'Link enviado',
    [ST.RECEBIDO]: 'Cadastro recebido',
    [ST.PENDENTE]: 'Em preenchimento'
  });
  const CONTRATO = Object.freeze({
    AGUARDANDO: 'Aguardando assinatura',
    ASSINADO: 'Contrato assinado',
    ENCERRADO: 'Contrato encerrado'
  });
  const REGIME = 'PJ · Prestação de serviços';
  const CONDICOES = [
    'Pagamento por entrega',
    'Nota fiscal da PJ obrigatória',
    'Sem horário fixo',
    'Sem exclusividade',
    'Liberdade para recusar tarefas'
  ];
  const NIVEIS = ['Básico', 'Médio', 'Avançado'];
  const NOTAS = ['1', '2', '3', '4', '5'];
  const CANAIS_CONVITE = ['Zap', 'E-mail'];
  const FUNCOES = [
    'Atendimento',
    'Captação de imóveis',
    'Fechador de vendas',
    'Vendas / locação',
    'Documentação',
    'Financeiro',
    'Marketing',
    'Design',
    'Programação'
  ];
  const SETORES = [
    'Administração',
    'Atendimento',
    'Comercial',
    'Documentação',
    'Financeiro',
    'Jurídico',
    'Marketing',
    'Tecnologia'
  ];
  const OPCOES_RECIBO = [
    'Quero fazer recibo de pagamento',
    'Quero emitir nota fiscal de pagamento'
  ];
  const NF = Object.freeze({ RECEBIDA: 'Recebida', AGUARDANDO: 'Aguardando nota' });
  const PG = Object.freeze({ PAGO: 'Pago', LIBERADO: 'Aguardando pagamento', SEM_NOTA: 'Aguardando nota' });
  const RESULTADO = Object.freeze({ ALCANCADO: 'Alcançado', ANALISE: 'Em análise' });
  const PREMIO = Object.freeze({ PAGO: 'Pago', AGUARDANDO: 'Aguardando ADM' });
  // Cor do selo de cada situação (LS.ui.selo).
  const COR = Object.freeze({
    [SITUACAO_PENDENTE[ST.LINK_ENVIADO]]: 'amarelo',
    [SITUACAO_PENDENTE[ST.RECEBIDO]]: 'azul',
    [SITUACAO_PENDENTE[ST.PENDENTE]]: 'cinza',
    [CONTRATO.AGUARDANDO]: 'amarelo',
    [CONTRATO.ASSINADO]: 'verde',
    [CONTRATO.ENCERRADO]: 'cinza',
    'Recusado': 'vermelho',
    [NF.RECEBIDA]: 'verde',
    [NF.AGUARDANDO]: 'amarelo',
    [PG.PAGO]: 'verde',
    [PG.LIBERADO]: 'azul',
    [RESULTADO.ALCANCADO]: 'verde',
    [RESULTADO.ANALISE]: 'azul',
    [PREMIO.AGUARDANDO]: 'amarelo'
  });

  // ---------- P13: envio de link de convite (M1) ----------
  const camposConvite = [
    { id: 'nome_convite', l: 'Nome do colaborador', tipo: 'texto', ph: 'Nome e sobrenome', span: 2 },
    { id: 'celular_convite', l: 'Celular', tipo: 'texto', mask: 'tel' },
    { id: 'email_convite', l: 'E-mail', tipo: 'email', span: 2 },
    { id: 'canal_convite', l: 'Enviar como?', tipo: 'chips', opcoes: CANAIS_CONVITE, span: 3 }
  ];

  // ---------- as 4 etapas do cadastro (P2 a P4; empresa e rede é etapa própria desde 28/12/2026) ----------
  const CAPACIDADES = [
    { id: 'atendimento', nome: 'Atendimento' },
    { id: 'captacao', nome: 'Captação de imóveis' },
    { id: 'fechador', nome: 'Fechador de vendas' },
    { id: 'vendas', nome: 'Vendas / locação' },
    { id: 'documentacao', nome: 'Documentação' },
    { id: 'financeiro', nome: 'Financeiro' },
    { id: 'marketing', nome: 'Marketing' },
    { id: 'design', nome: 'Design' },
    { id: 'programacao', nome: 'Programação' }
  ];
  const marcou = (d, nome) => (d.capacidades || []).includes(nome);
  // Um campo por capacidade, visível só quando ela está marcada.
  const porCapacidade = (prefixo, rotulo, campo) => CAPACIDADES.map(c => ({
    id: prefixo + '_' + c.id,
    l: rotulo + ' · ' + c.nome,
    capacidade: c.nome,
    semRotulo: true,
    se: d => marcou(d, c.nome),
    ...campo
  }));
  const niveis = porCapacidade('nivel', 'Nível', { tipo: 'chips', opcoes: NIVEIS });
  const comprovantes = porCapacidade('comprovante', 'Certificado ou portfólio', { tipo: 'upload', req: false, anexoLocal: true });
  const notas = porCapacidade('nota', 'Nota do colaborador', { tipo: 'chips', opcoes: NOTAS });
  const notasAdm = porCapacidade('nota_adm', 'Nota confirmada pela ADM', { tipo: 'chips', opcoes: NOTAS, req: false, adm: true });
  // Contrato assinado: CNPJ, razão social e datas não mudam mais pelo cadastro (LS.campos ignora campo travado).
  const doContrato = d => !!d.contrato_assinado;

  // O colaborador não cria conta: o e-mail do básico é digitado pela ADM ou por ele, e não vem travado.
  const comEmailLivre = secao => ({ ...secao, campos: secao.campos.map(campo => (campo.id === 'email' ? { ...campo, travado: false } : campo)) });
  const basico = LS.cadastroBasico.etapa({ modulo: 'colaboradores', ids: { whatsapp: 'celular' } }, { nome: 'Cadastro básico' });

  const etapas = [
    { ...basico, secoes: basico.secoes.map(comEmailLivre) },
    {
      slug: 'empresa',
      nome: 'Empresa e rede',
      titulo: 'Empresa e rede',
      sub: 'Endereço e empresa (PJ). A equipe Love Sale completa os dados da rede.',
      secoes: [
        {
          titulo: 'ENDEREÇO',
          campos: [
            { id: 'endereco', l: 'Endereço', tipo: 'texto', ph: 'Rua, número, bairro e cidade', span: 3 }
          ]
        },
        {
          titulo: 'EMPRESA (PJ)',
          campos: [
            { id: 'cnpj', l: 'CNPJ', tipo: 'texto', mask: 'cnpj', travado: doContrato },
            { id: 'razao_social', l: 'Razão social', tipo: 'texto', ph: 'Nome da empresa', travado: doContrato },
            { id: 'conta_pix_pj', l: 'Conta ou Pix em nome da PJ', tipo: 'texto', ph: 'Chave Pix ou banco, agência e conta' }
          ]
        },
        {
          titulo: 'NA REDE',
          adm: true,
          campos: [
            { id: 'funcao', l: 'Função', tipo: 'select', opcoes: FUNCOES, adm: true },
            { id: 'setor', l: 'Setor', tipo: 'select', opcoes: SETORES, adm: true },
            {
              id: 'nivel_acesso',
              l: 'Quais setores irá acessar?',
              tipo: 'select',
              lista: true,
              item: 'setor',
              todas: 'Todos os setores',
              opcoes: SETORES,
              rowSpan: 2,
              adm: true
            },
            { id: 'data_inicio', l: 'Data de início', tipo: 'texto', mask: 'data', travado: doContrato, adm: true },
            { id: 'data_termino', l: 'Data de término', tipo: 'texto', mask: 'data', travado: doContrato, adm: true }
          ]
        }
      ]
    },
    {
      slug: 'capacidades',
      nome: 'Capacidades técnicas',
      titulo: 'Capacidades técnicas',
      sub: 'Marque o que o colaborador sabe fazer',
      secoes: [
        {
          titulo: 'CAPACIDADES',
          campos: [
            { id: 'capacidades', l: 'O que sabe fazer', tipo: 'checks', colunas: 3, span: 3, opcoes: CAPACIDADES.map(c => c.nome) }
          ]
        },
        {
          titulo: 'NÍVEL E COMPROVANTE DE CADA CAPACIDADE MARCADA',
          tabela: { cabecalho: ['Capacidade', 'Nível *', 'Certificado ou portfólio'], colunas: [niveis, comprovantes] },
          campos: [...niveis, ...comprovantes]
        },
        {
          titulo: 'CURRÍCULO',
          campos: [
            { id: 'curriculo', l: 'Currículo do colaborador', tipo: 'upload', req: false, anexoLocal: true, span: 3 }
          ]
        }
      ]
    },
    {
      slug: 'conhecimento',
      nome: 'Perfil de conhecimento',
      titulo: 'Perfil de conhecimento',
      sub: 'Formação, experiência e nota de 1 a 5',
      secoes: [
        {
          titulo: 'FORMAÇÃO E EXPERIÊNCIA',
          campos: [
            { id: 'escolaridade', l: 'Escolaridade', tipo: 'select', opcoes: ['Ensino médio', 'Superior incompleto', 'Superior completo', 'Pós-graduação'] },
            { id: 'cursos', l: 'Cursos', tipo: 'texto', ph: 'Atendimento ao cliente' },
            { id: 'creci', l: 'CRECI (se tiver)', tipo: 'texto', mask: 'creci', req: false },
            { id: 'tempo_ramo', l: 'Tempo no ramo imobiliário', tipo: 'texto', ph: '3 anos' },
            { id: 'sistemas', l: 'Sistemas que domina', tipo: 'texto', span: 2, ph: 'Planilhas, editor de texto, CRM' }
          ]
        },
        {
          titulo: 'NOTA DE 1 A 5',
          tabela: { cabecalho: ['Tema', 'Nota do colaborador *', 'Nota confirmada pela ADM (teste curto)'], colunas: [notas, notasAdm] },
          campos: [...notas, ...notasAdm]
        }
      ]
    }
  ];

  // ---------- P5: contrato (as datas são as mesmas do cadastro) ----------
  const camposContrato = [
    { id: 'servico', l: 'Serviço contratado', tipo: 'texto', ph: 'Design' },
    { id: 'data_inicio', l: 'Data de início', tipo: 'texto', mask: 'data' },
    { id: 'data_termino', l: 'Data de término', tipo: 'texto', mask: 'data' },
    { id: 'condicoes', l: 'Condições do contrato', tipo: 'checks', colunas: 3, span: 3, req: false, opcoes: CONDICOES }
  ];

  // ---------- P6 e P7: tabelas editáveis. Cada coluna vira um campo do kit; leitura: só mostra o selo ----------
  const nota = { id: 'nota', l: 'Nota fiscal', tipo: 'chips', opcoes: Object.values(NF) };
  const TABELAS = {
    entregas: {
      item: 'entrega',
      colunas: [
        { id: 'nome', l: 'Entrega', tipo: 'texto', ph: 'Nome da entrega' },
        { id: 'valor', l: 'Valor por entrega (R$)', tipo: 'texto', mask: 'moeda' },
        nota,
        // Sem a nota da PJ não existe a opção Pago.
        {
          id: 'pagamento',
          l: 'Pagamento',
          tipo: 'chips',
          opcoes: Object.values(PG),
          opcoesPor: item => (item.nota === NF.RECEBIDA ? [PG.PAGO, PG.LIBERADO] : [PG.SEM_NOTA])
        }
      ],
      novo: { nome: '', valor: '', nota: NF.AGUARDANDO, pagamento: PG.SEM_NOTA }
    },
    premios: {
      item: 'prêmio',
      colunas: [
        { id: 'nome', l: 'Entrega premiada', tipo: 'area', linhas: 3, ph: 'Nome da entrega' },
        { id: 'resultado', l: 'Resultado combinado', tipo: 'area', linhas: 3, ph: 'Meta combinada' },
        { id: 'alcancado', l: 'Resultado alcançado', tipo: 'chips', opcoes: Object.values(RESULTADO) },
        { id: 'valor', l: 'Prêmio (R$)', tipo: 'texto', mask: 'moeda' },
        nota,
        { id: 'situacao', l: 'Situação', leitura: true }
      ],
      novo: { nome: '', resultado: '', alcancado: RESULTADO.ANALISE, valor: '', nota: NF.AGUARDANDO, situacao: PREMIO.AGUARDANDO }
    }
  };

  const AVISOS = {
    contrato: 'Só o contrato não garante: ordens e controle diário geram risco de vínculo.',
    valores: 'O pagamento só é liberado com a nota fiscal da PJ.',
    bonus: 'Não usar valor fixo mensal, 13º, férias nem bônus por horas ou presença. Isso reduz o risco de vínculo, mas não elimina.',
    construcao: 'Módulo em construção. As ações desta janela serão liberadas nas próximas etapas.',
    senhas: 'Módulo de senhas em construção. O controle de credenciais será liberado nas próximas etapas.'
  };

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastra e gerencia os colaboradores que trabalham internamente na Rede Love Sale, contratados como empresa (PJ) e pagos por entrega.'
      ]
    },
    {
      titulo: 'Passo a passo (v8)',
      itens: [
        'Em Enviar cadastro (P13), informe nome, celular, e-mail e canal para gerar o código COL e enviar o link M1.',
        'O colaborador preenche as 4 etapas pelo link: cadastro básico, empresa, capacidades e perfil (sem menu lateral e sem campos da ADM). Enquanto não enviar, fica em Pendentes como Link enviado.',
        'Ao receber o cadastro (Cadastro recebido), use Continuar contratação para preencher os campos da ADM e a nota confirmada.',
        'Aprove para mover para Cadastrados, envie o contrato em Aprovação de contratação (P5) e consulte o Modelo de contrato (P12).',
        'Acompanhe entregas em Valores de contratação (P6) e o relatório em Pagamentos (P8). Recibo/NF (P9), Bônus (P7), Módulos (P10) e Senhas (P11) abrem em modal.'
      ]
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'O pagamento só é liberado com a nota fiscal da PJ.',
        'Depois que o colaborador envia, o link não abre mais para edição: quem corrige é a ADM.',
        'No preenchimento via link, CPF, CNPJ ou e-mail duplicado bloqueia o envio e exibe o código COL existente.',
        'Ao encerrar o contrato em + Mais..., os acessos são bloqueados e o histórico é preservado, podendo ser renovado em P5.',
        AVISOS.contrato
      ]
    }
  ];

  return Object.freeze({
    ST,
    SITUACAO_PENDENTE,
    CONTRATO,
    REGIME,
    CONDICOES,
    CANAIS_CONVITE,
    FUNCOES,
    SETORES,
    OPCOES_RECIBO,
    NF,
    PG,
    RESULTADO,
    PREMIO,
    COR,
    CAPACIDADES,
    camposConvite,
    etapas,
    camposContrato,
    TABELAS,
    AVISOS,
    TUTORIAL
  });
})();
