/* Despachante Imobiliário · especificação do módulo: 6 cadastros, status, mensagens, botões da área e tutorial.
   Documento: Despachante Imobiliário (v3). Campos, textos e regras vêm dele; o desenho vem do kit.
   As regras ficam em lib/api/despachantes.js e as validações em lib/validation/despachantes.js.
   A lista de serviços fica em servicos.js e os campos próprios (serviços, preços e indicações) em campos.js. */
(() => {
  'use strict';

  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const sec = (titulo, campos, extra = {}) => ({ titulo, campos, ...extra });
  const MODULO = 'despachantes';
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

  const ESTADO_CIVIL = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];
  const NACIONALIDADE = ['Brasileira', 'Estrangeira'];

  // Status do cadastro. Quem criou a conta e ainda não enviou aparece no kit como PREENCHENDO CADASTRO.
  const ST = Object.freeze({
    ANALISE: 'analise',
    PENDENTE: 'pendente',
    ATIVO: 'ativo',
    RECUSADO: 'recusado',
    INATIVO: 'inativo'
  });
  const STATUS = Object.freeze({
    [ST.ANALISE]: { txt: 'EM ANÁLISE', cor: 'amarelo', desc: 'O cadastro chegou completo e espera a decisão da ADM.' },
    [ST.PENDENTE]: { txt: 'PENDENTE DE INFORMAÇÕES', cor: 'vermelho', desc: 'A ADM pediu uma correção. O cadastro volta para análise quando o despachante reenviar.' },
    [ST.ATIVO]: { txt: 'ATIVO', cor: 'verde', desc: 'O despachante está ativo na rede, como prestador de serviços.' },
    [ST.RECUSADO]: { txt: 'RECUSADO', cor: 'cinza', desc: 'A ADM recusou o cadastro. O motivo fica no histórico.' },
    [ST.INATIVO]: { txt: 'INATIVO', cor: 'cinza', desc: 'A ADM tirou o despachante da lista, sem apagar os dados. Use Reativar para ele voltar.' }
  });

  // ---------- termos ----------
  // Texto oficial em lib/termos-cadastros.js (Controle de Termos). O texto final é do Jurídico.
  const TEXTO_CONTRATO = [
    'CONTRATO E REGRAS DE TRABALHO · DESPACHANTE IMOBILIÁRIO',
    'O despachante trabalha com a Rede Love Sale como prestador de serviços, sem vínculo de trabalho.',
    'Os preços e as condições de cada serviço são combinados direto entre o cliente e o profissional.',
    'O serviço marcado com ADV só pode ser feito com a participação de um advogado.',
    'O despachante mantém os dados do cadastro atualizados e atende com ética os clientes e os corretores da rede.',
    'Texto a confirmar pelo jurídico da rede.'
  ].join('\n\n');
  const TEXTO_REDE = [
    'ENVIO DOS DADOS À REDE LOVE SALE',
    'Estou ciente de que o meu nome, a minha cidade, os meus serviços e os meus contatos de trabalho serão enviados a todos os usuários da Rede Love Sale.',
    'O CPF, o endereço residencial e os dados bancários não são enviados à rede.',
    'Texto a confirmar pelo jurídico da rede.'
  ].join('\n\n');
  const L_CONTRATO = 'Estou de acordo com o contrato e regras de trabalho junto à Rede Love Sale';
  const L_REDE = 'Estou ciente de que meus dados serão enviados a todos os usuários da rede';
  LS.termos.registrar(MODULO, 'contrato', { titulo: 'Contrato e regras de trabalho', texto: TEXTO_CONTRATO });
  LS.termos.registrar(MODULO, 'rede', { titulo: 'Envio dos dados à rede', texto: TEXTO_REDE });
  const termoContrato = f('aceite_contrato', L_CONTRATO, 'aceite', { span: 3, html: LS.termos.rotulo(L_CONTRATO, MODULO, 'contrato') });
  const termoRede = f('aceite_dados_rede', L_REDE, 'aceite', { span: 3, html: LS.termos.rotulo(L_REDE, MODULO, 'rede') });
  // Termos do cadastro: LGPD (básico), verificação dos dados, contrato, envio dos dados e oportunidades (opcional).
  // São pedidos no fim do cadastro 6 (28/12/2026) e aparecem no fim do resumo, já marcados.
  const aceitesEnvio = LS.aceitesResumo.campos({
    modulo: MODULO,
    spc: { l: 'Autorizo a verificação de meus dados, restrições e demais nos órgãos de pesquisas.' },
    extras: [termoContrato, termoRede]
  });
  // No cadastro 6: sem a LGPD, já aceita no básico, e sem noResumo, para o termo desmarcado deixar a etapa incompleta.
  const termosDaEtapa = aceitesEnvio.filter(campo => campo.id !== 'aceite_lgpd').map(({ noResumo, ...campo }) => campo);
  const secaoTermos = sec('TERMOS E AUTORIZAÇÕES', termosDaEtapa);

  // ---------- P2 · dados pessoais e endereços ----------
  // sufixo '' é o residencial e '_com' é o comercial, que só abre quando não é o mesmo da residência.
  const endereco = (sufixo, complemento, extra = {}) => [
    f('cep' + sufixo, 'CEP' + complemento, 'texto', { mask: 'cep', enderecoCep: { sufixo }, ...extra }),
    f('logradouro' + sufixo, 'Rua ou avenida' + complemento, 'texto', { span: 2, ...extra }),
    f('numero' + sufixo, 'Número' + complemento, 'texto', { ph: 'Nº', ...extra }),
    f('complemento' + sufixo, 'Complemento' + complemento, 'texto', { req: false, span: 2, ph: 'Apto, bloco...', ...extra }),
    f('estado' + sufixo, 'Estado' + complemento, 'select', { opcoes: UFS, ...extra }),
    f('cidade' + sufixo, 'Cidade' + complemento, 'select', {
      busca: 'Digite a cidade',
      livre: true,
      opcoesDe: d => LS.lugares.cidades(d['estado' + sufixo]),
      ...extra
    }),
    f('bairro' + sufixo, 'Bairro' + complemento, 'select', {
      busca: 'Digite o bairro',
      livre: true,
      opcoesDe: d => LS.lugares.bairros(d['cidade' + sufixo]),
      ...extra
    })
  ];
  const outroEndereco = d => d.comercial_igual === 'Não';

  // ---------- P6 · conta bancária e Pix ----------
  const CONTA_SIM = 'Sim, quero cadastrar';
  const CONTA_NAO = 'Não, irei fazer no futuro';
  const comConta = d => d.conta_agora === CONTA_SIM;
  const TIPOS_PIX = ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Chave aleatória'];
  const MASCARA_PIX = { CPF: 'cpf', CNPJ: 'cnpj', Telefone: 'tel' };
  const EXEMPLO_PIX = 'Conforme o tipo escolhido';
  const conferirPix = (valor, d) => {
    if (d.tipo_chave_pix === 'E-mail' && !LS.valido.email(valor)) return 'Informe um e-mail válido.';
    if (d.tipo_chave_pix === 'Chave aleatória' && !/^[0-9a-z-]{32,36}$/i.test(String(valor).trim())) return 'A chave aleatória tem 32 letras e números.';
    return '';
  };
  const IDS_CONTA = { conta: 'numero_conta', favorecido: 'favorecido_nome', documento: 'favorecido_cpf_cnpj', pix: 'chave_pix' };
  const bancarios = LS.bancarios
    .campos({ ids: IDS_CONTA, documentoLivre: true })
    .filter(campo => campo.id !== 'chave_pix')
    .map(campo => ({ ...campo, se: comConta }));

  const etapas = [
    // P1: o cadastro básico do kit, igual em todas as roles.
    LS.cadastroBasico.etapa({ modulo: MODULO, ids: { origem: 'como_conheceu' } }, { nome: 'Cadastro básico', titulo: 'Cadastro básico' }),
    {
      slug: 'endereco',
      nome: 'Dados pessoais',
      titulo: 'Dados pessoais e endereço',
      sub: 'Informe os seus dados pessoais, onde você mora e onde você trabalha.',
      secoes: [
        sec('DADOS PESSOAIS', [
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
          f('estado_civil', 'Estado civil', 'select', { opcoes: ESTADO_CIVIL }),
          f('nacionalidade', 'Nacionalidade', 'select', { opcoes: NACIONALIDADE, inline: true, larguras: [1, 1], largura: '341px' }),
          f('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' })
        ], { identidade: true }),
        sec('ENDEREÇO RESIDENCIAL COMPLETO', endereco('', '')),
        sec('ENDEREÇO COMERCIAL COMPLETO', [
          f('comercial_igual', 'Será o mesmo da residência?', 'bool', { span: 3 }),
          ...endereco('_com', ' comercial', { se: outroEndereco })
        ])
      ]
    },
    {
      slug: 'atuacao',
      nome: 'Atuação',
      titulo: 'Área de atuação',
      sub: 'O que você sabe fazer?',
      secoes: [sec('SERVIÇOS', [f('servicos', 'Clique nos serviços que você sabe fazer', 'des-servicos', { span: 3 })])]
    },
    {
      slug: 'precos',
      nome: 'Preços',
      titulo: 'Preços',
      sub: 'Confira os serviços que você escolheu.',
      secoes: [sec('PREÇOS E CONDIÇÕES', [f('precos_condicoes', 'Preços e condições', 'des-precos', { span: 3, req: false })])]
    },
    {
      slug: 'indicacoes',
      nome: 'Indicações',
      titulo: 'Indicações',
      sub: 'Indique quem você conhece. Este cadastro não é obrigatório.',
      secoes: [
        sec('INDICAÇÕES', [f('indicacoes', 'Pessoas que você indicou', 'des-indicacoes', { span: 3, req: false })])
      ]
    },
    {
      slug: 'conta',
      nome: 'Conta e Pix',
      titulo: 'Conta bancária e Pix',
      sub: 'A conta pode ficar para o futuro. Os termos, no fim da página, são obrigatórios.',
      secoes: [
        sec('QUANDO CADASTRAR', [chips('conta_agora', 'Quer cadastrar a conta bancária agora?', [CONTA_SIM, CONTA_NAO], { span: 3 })]),
        sec('CONTA BANCÁRIA', [
          f('aviso_conta', '', 'info', { span: 3, se: comConta, texto: 'Os dados aparecem só para você e para o financeiro da ADM.' }),
          ...bancarios
        ]),
        sec('PIX', [
          chips('tipo_chave_pix', 'Tipo da chave Pix', TIPOS_PIX, { span: 3, se: comConta }),
          f('chave_pix', 'Chave Pix', 'texto', { span: 2, se: comConta, ph: EXEMPLO_PIX, mask: d => MASCARA_PIX[d.tipo_chave_pix], valida: conferirPix })
        ]),
        // Aparece com ou sem conta bancária.
        secaoTermos
      ]
    }
  ];

  // Conta deixada para depois do envio: sem a pergunta e sem os termos, que já foram respondidos.
  const CONTA = LS.bancarios.depoisDoEnvio(etapas.find(e => e.slug === 'conta').secoes.slice(1, 3), IDS_CONTA);

  // Quem a pessoa pode indicar: os cadastros do portal.
  const PROFISSOES = () => [...LS.modulos.lista.map(m => m.nome), 'Outro'];
  const camposIndicacao = [
    f('ind_nome', 'Nome completo', 'texto', { span: 2 }),
    f('ind_whatsapp', 'WhatsApp com DDD', 'texto', { mask: 'tel' }),
    f('ind_profissao', 'O que a pessoa faz?', 'select', { span: 2, busca: 'Digite a profissão', opcoesDe: PROFISSOES }),
    f('ind_observacao', 'Observação', 'area', { req: false, linhas: 2, span: 3, ph: 'Opcional' })
  ];

  // Meu cadastro: atalhos do alto da página. secao: slug da etapa, desce até ela · v: abre a tela.
  const ATALHOS = Object.freeze([
    { ico: '👤', txt: 'Dados pessoais', secao: 'endereco' },
    { ico: '🧰', txt: 'Meus serviços', secao: 'atuacao' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'conta' },
    { ico: '📜', txt: 'Meu contrato', v: 'contrato' },
    { ico: '📑', txt: 'Meus docs', v: 'documentos' },
    { ico: '🕘', txt: 'Histórico', v: 'acompanhamento' },
    { ico: '🤝', txt: 'Indicar', v: 'indicar' }
  ]);
  // Meu grid (P12): os botões do documento, na mesma ordem. Minhas Mensagens e Suporte ficam fora:
  // são cartões da área de trabalho. Abrir (Meu cadastro) fica nos dois lugares (26/12/2026). O que não couber na linha fica em Mais...
  const BOTOES_GRID = Object.freeze([
    { ico: '📂', txt: 'Abrir', act: 'ir', valor: 'ver-cadastro', prim: true },
    { ico: '✏️', txt: 'Corrigir e reenviar', act: 'ir', valor: 'correcao', soPendente: true },
    { ico: '🧰', txt: 'Meus serviços', act: 'des-u-servicos' },
    { ico: '🏦', txt: 'Conta bancária', act: 'des-u-conta' },
    { ico: '🤝', txt: 'Indicar', act: 'ir', valor: 'indicar' },
    { ico: '🕘', txt: 'Histórico', act: 'ir', valor: 'acompanhamento' },
    { ico: '💬', txt: 'Quero falar', act: 'des-u-falar' },
    { ico: '📑', txt: 'Meus docs', act: 'ir', valor: 'documentos' },
    { ico: '📜', txt: 'Meu contrato', act: 'ir', valor: 'contrato' },
    { ico: '🔄', txt: 'Atualizar perfil', act: 'des-u-atualizar' }
  ]);

  // ---------- mensagens padrão ----------
  // O id não muda depois de publicado; o número é automático (Mensagens ADM Interno).
  const MENSAGENS = LS.mensagensPadrao.catalogar(MODULO, [
    {
      id: 'deseja-indicar',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'DESEJA INDICAR?',
      quando: 'Antes do cadastro 5. SIM abre as indicações e volta; NÃO mostra o cadastro 5.',
      texto: 'Deseja indicar algum profissional ou corretor para nossa rede de negócios?\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'conta-opcional',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'CADASTRO NÃO OBRIGATÓRIO',
      quando: 'Antes do cadastro 6 (conta bancária e Pix).',
      texto: '• Iremos precisar de sua conta bancária ao longo de nossa parceria.\n• Para envio de valores para sua conta bancária.\n' +
        '• Você pode fazer agora ou deixar para o futuro, você decide.\n• Somente para uso do gestor e equipe financeira.\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'cadastro-concluido',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'PARABÉNS',
      quando: 'O despachante envia o cadastro.',
      texto: 'Seu cadastro para participar da nossa rede de negócios foi concluído.\n\n' +
        'O gestor irá analisar e retornar a você no prazo máximo de 48 horas.\n\nMuito obrigado até o momento.\n\nAtt.. Gestor fundador - Armando Ferrari Neto',
      acao: { rotulo: 'Ir para a minha área', rota: 'area' }
    },
    {
      id: 'novo-cadastro',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Novo despachante: em análise',
      quando: 'O despachante envia ou reenvia o cadastro.',
      texto: 'Novo despachante: [nome_completo] ([codigo]), de [cidade]/[estado], com [total_servicos]. O retorno é em até 48 horas.'
    },
    {
      id: 'cadastro-aprovado',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'CADASTRO APROVADO',
      quando: 'A ADM aprova o cadastro.',
      texto: 'Olá, [nome]! ❤️\n\nSeu cadastro foi aprovado. Seja bem-vindo(a) à Rede Love Sale!\n\nVocê já está ativo(a) na rede, como prestador(a) de serviços.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'Ir para a minha área', rota: 'area' }
    },
    {
      id: 'falta-informacoes',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'FALTA INFORMAÇÕES',
      quando: 'A ADM devolve o cadastro para correção.',
      texto: 'Olá, [nome]. A equipe Love Sale pediu uma correção no cadastro [codigo]: [motivo]\n\nCorrija e reenvie na sua área.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'Corrigir e reenviar', rota: 'correcao' }
    },
    {
      id: 'cadastro-recusado',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Cadastro recusado',
      quando: 'A ADM recusa o cadastro.',
      texto: 'Olá, [nome]. O seu cadastro [codigo] não foi aprovado. Motivo: [motivo]\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'lembrete',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'LEMBRETE',
      quando: 'A ADM clica em Lembrete.',
      texto: 'Olá, [nome]. Este é um lembrete sobre o seu cadastro [codigo]: [pendencia]\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'Ir para a minha área', rota: 'area' }
    },
    {
      id: 'mensagem-email',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Mensagem da equipe Love Sale',
      quando: 'A ADM clica em E-mail e escreve a mensagem.',
      texto: 'Olá, [nome].\n\n[mensagem]\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'contrato-enviado',
      para: 'usuario',
      tag: 'CONTRATO',
      titulo: 'CONTRATO PARA ASSINAR',
      quando: 'A ADM clica em Enviar contrato.',
      texto: 'Olá, [nome]. O seu contrato com a Rede Love Sale está pronto para a assinatura digital.\n\nLeia e assine na sua área, em Meu contrato.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'Abrir meu contrato', rota: 'contrato' }
    },
    {
      id: 'contrato-assinado',
      para: 'ADM',
      tag: 'CONTRATO',
      titulo: 'Contrato assinado',
      quando: 'O despachante assina o contrato.',
      texto: '[nome_completo] ([codigo]) assinou o contrato.'
    },
    {
      id: 'nova-indicacao',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Nova indicação de despachante',
      quando: 'O despachante indica alguém para a rede.',
      texto: '[nome_completo] ([codigo]) indicou [indicado], [profissao]. WhatsApp: [zap_indicado].'
    },
    {
      id: 'dados-atualizados',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Despachante cadastrou a conta bancária',
      quando: 'O despachante que deixou a conta para o futuro cadastra a conta depois do envio.',
      texto: '[nome_completo] ([codigo]) cadastrou: [parte].'
    },
    {
      id: 'cadastro-inativado',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Cadastro inativado',
      quando: 'A ADM inativa o despachante.',
      texto: 'Olá, [nome]. O seu cadastro [codigo] foi inativado. Motivo: [motivo]\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'cadastro-reativado',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Cadastro reativado',
      quando: 'A ADM reativa o despachante.',
      texto: 'Olá, [nome]. O seu cadastro [codigo] está ativo de novo na Rede Love Sale.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'Ir para a minha área', rota: 'area' }
    }
  ]);

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Cadastra os despachantes imobiliários que regularizam imóveis para os clientes da Rede Love Sale.'] },
    {
      titulo: 'Vantagens do prestador de serviços',
      itens: ['A rede sabe quais serviços você faz.', 'Você combina preços e condições direto com o cliente.']
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'São 6 cadastros, preenchidos de uma vez, e um resumo antes de ENVIAR CADASTRO.',
        'Marque pelo menos um serviço. ADV quer dizer advogado necessário.',
        'A conta bancária não é obrigatória: quem deixa para o futuro cadastra uma vez, pelo Meu grid.',
        'Depois do envio, os dados são só para consulta. Para mudar, fale com o Suporte.',
        'Os termos ficam no fim do cadastro 6, mesmo para quem deixar a conta para o futuro.',
        'A ADM responde em até 48 horas: aprova, pede informações ou recusa.'
      ]
    }
  ];

  window.DespachantesDados = Object.freeze({
    ST, STATUS, UFS, CONTA_SIM, CONTA_NAO, CONTA, etapas, aceitesEnvio, secaoTermos, camposIndicacao, ATALHOS, BOTOES_GRID, MENSAGENS, TUTORIAL,
    // servicos.js pode carregar depois deste arquivo (ordem da ADM): a lista é lida só no uso.
    get SERVICOS() {
      return window.DespachantesServicos;
    }
  });
})();
