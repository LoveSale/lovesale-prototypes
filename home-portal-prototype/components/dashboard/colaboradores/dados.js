/* Colaboradores da Rede (COL-0000) · textos, campos, listas e status do módulo interno da ADM.
   Fonte: documenta??o interna do m?dulo em docs/modulos/colaboradores.md. As regras ficam em lib/api/colaboradores.js.
   Funções, setores e níveis de acesso são listas de exemplo até o gestor mandar as oficiais. */
window.ColaboradoresDados = (() => {
  'use strict';

  const ST = Object.freeze({ PENDENTE: 'pendente', ATIVO: 'cadastrado', ENCERRADO: 'encerrado' });
  const CONTRATO = Object.freeze({ AGUARDANDO: 'Aguardando assinatura', ASSINADO: 'Contrato assinado', ENCERRADO: 'Contrato encerrado' });
  const REGIME = 'PJ · Prestação de serviços';
  const CONDICOES = ['Pagamento por entrega', 'Nota fiscal da PJ obrigatória', 'Sem horário fixo', 'Sem exclusividade', 'Liberdade para recusar tarefas'];
  const NIVEIS = ['Básico', 'Médio', 'Avançado'];
  const NOTAS = ['1', '2', '3', '4', '5'];
  const FUNCOES = ['Atendimento', 'Vendas / locação', 'Documentação', 'Financeiro', 'Marketing', 'Design', 'Programação'];
  const SETORES = ['Administração', 'Atendimento', 'Comercial', 'Documentação', 'Financeiro', 'Jurídico', 'Marketing', 'Tecnologia'];
  const NF = Object.freeze({ RECEBIDA: 'Recebida', AGUARDANDO: 'Aguardando nota' });
  const PG = Object.freeze({ PAGO: 'Pago', LIBERADO: 'Aguardando pagamento', SEM_NOTA: 'Aguardando nota' });
  const RESULTADO = Object.freeze({ ALCANCADO: 'Alcançado', ANALISE: 'Em análise' });
  const PREMIO = Object.freeze({ PAGO: 'Pago', AGUARDANDO: 'Aguardando ADM' });
  // Cor do selo de cada situação (LS.ui.selo).
  const COR = Object.freeze({
    [CONTRATO.AGUARDANDO]: 'amarelo',
    [CONTRATO.ASSINADO]: 'verde',
    [CONTRATO.ENCERRADO]: 'cinza',
    [NF.RECEBIDA]: 'verde',
    [NF.AGUARDANDO]: 'amarelo',
    [PG.PAGO]: 'verde',
    [PG.LIBERADO]: 'azul',
    [RESULTADO.ALCANCADO]: 'verde',
    [RESULTADO.ANALISE]: 'azul',
    [PREMIO.AGUARDANDO]: 'amarelo'
  });

  // ---------- as 3 partes do cadastro (P2, P3 e P4) ----------
  const CAPACIDADES = [
    { id: 'atendimento', nome: 'Atendimento' },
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
  const comprovantes = porCapacidade('comprovante', 'Certificado, portfólio ou currículo', { tipo: 'upload', req: false, anexoLocal: true });
  const notas = porCapacidade('nota', 'Nota do colaborador', { tipo: 'chips', opcoes: NOTAS });
  const notasAdm = porCapacidade('nota_adm', 'Nota confirmada pela ADM', { tipo: 'chips', opcoes: NOTAS, req: false });
  // Contrato assinado: CNPJ, razão social e datas não mudam mais pelo cadastro (LS.campos ignora campo travado).
  const doContrato = d => !!d.contrato_assinado;

  const etapas = [
    {
      slug: 'basico',
      nome: 'Dados básicos',
      titulo: 'Dados básicos',
      sub: 'PARTE 1 · Pessoa, empresa (PJ) e função na rede',
      secoes: [
        {
          titulo: 'PESSOA',
          campos: [
            { id: 'nome_completo', l: 'Nome completo', tipo: 'texto', ph: 'Nome e sobrenome' },
            { id: 'cpf', l: 'CPF', tipo: 'texto', mask: 'cpf' },
            { id: 'celular', l: 'Celular', tipo: 'texto', mask: 'tel' },
            { id: 'email', l: 'E-mail', tipo: 'email' },
            { id: 'confirmacao_email', l: 'Confirmação do e-mail', tipo: 'email' },
            { id: 'endereco', l: 'Endereço', tipo: 'texto', ph: 'Rua, número, bairro e cidade' }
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
          campos: [
            { id: 'funcao', l: 'Função', tipo: 'select', opcoes: FUNCOES },
            { id: 'setor', l: 'Setor', tipo: 'select', opcoes: SETORES },
            { id: 'nivel_acesso', l: 'Quais setores irá acessar?', tipo: 'select', lista: true, item: 'setor', todas: 'Todos os setores', opcoes: SETORES },
            { id: 'data_inicio', l: 'Data de início', tipo: 'texto', mask: 'data', travado: doContrato },
            { id: 'data_termino', l: 'Data de término', tipo: 'texto', mask: 'data', travado: doContrato }
          ]
        }
      ]
    },
    {
      slug: 'capacidades',
      nome: 'Capacidades técnicas',
      titulo: 'Capacidades técnicas',
      sub: 'PARTE 2 · Marque o que o colaborador sabe fazer',
      secoes: [
        {
          titulo: 'CAPACIDADES',
          campos: [
            { id: 'capacidades', l: 'O que sabe fazer', tipo: 'checks', colunas: 3, span: 3, opcoes: CAPACIDADES.map(c => c.nome) },
            { id: 'atendimento_tipo', l: 'Em Atendimento, faz', tipo: 'checks', colunas: 3, span: 3, req: false, opcoes: ['Captação de imóveis', 'Fechador de vendas'], se: d => marcou(d, 'Atendimento') }
          ]
        },
        {
          titulo: 'NÍVEL E COMPROVANTE DE CADA CAPACIDADE MARCADA',
          tabela: { cabecalho: ['Capacidade', 'Nível *', 'Certificado, portfólio ou currículo'], colunas: [niveis, comprovantes] },
          campos: [...niveis, ...comprovantes]
        }
      ]
    },
    {
      slug: 'conhecimento',
      nome: 'Perfil de conhecimento',
      titulo: 'Perfil de conhecimento',
      sub: 'PARTE 3 · Formação, experiência e nota de 1 a 5',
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
        { id: 'pagamento', l: 'Pagamento', tipo: 'chips', opcoes: Object.values(PG), opcoesPor: item => (item.nota === NF.RECEBIDA ? [PG.PAGO, PG.LIBERADO] : [PG.SEM_NOTA]) }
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
    bonus: 'Não usar valor fixo mensal, 13º, férias nem bônus por horas ou presença. Isso reduz o risco de vínculo, mas não elimina.'
  };

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Cadastra as pessoas que trabalham internamente na Rede Love Sale, contratadas como empresa (PJ) e pagas por entrega.'] },
    {
      titulo: 'Passo a passo',
      itens: [
        'Clique em + Novo colaborador e preencha as 3 partes. Na primeira parte salva, nasce o código COL.',
        'Enquanto faltar alguma parte, a pessoa fica em Pendentes. Com as 3 partes prontas, passa para Cadastrados.',
        'Em Contratação / Contrato, confira os dados e envie para assinatura.',
        'Em Valores de contratação, lance as entregas. Em Bônus de produtividade, lance os prêmios por resultado.'
      ]
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: ['O pagamento só é liberado com a nota fiscal da PJ.', 'Prêmio só é aprovado com contrato assinado, resultado alcançado e nota recebida.', AVISOS.bonus, AVISOS.contrato]
    }
  ];

  return Object.freeze({
    ST, CONTRATO, REGIME, CONDICOES, FUNCOES, SETORES, NF, PG, RESULTADO, PREMIO, COR, CAPACIDADES, etapas, camposContrato, TABELAS, AVISOS, TUTORIAL
  });
})();
