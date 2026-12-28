/* Escreventes de Cartório · especificação do módulo: 6 cadastros, status, mensagens, listas da área e tutorial.
   Documento: Cadastros dos Escreventes de Cartório (v14). Campos, textos e regras vêm dele; o desenho vem do kit.
   As regras ficam em lib/api/escreventes.js e as validações em lib/validation/escreventes.js. */
(() => {
  'use strict';

  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const sec = (titulo, campos, extra = {}) => ({ titulo, campos, ...extra });
  const MODULO = 'escreventes';

  // Status do cadastro. Quem criou a conta e ainda não enviou aparece no kit como PREENCHENDO CADASTRO.
  const ST = Object.freeze({
    INDICADO: 'indicado',
    LINK: 'link',
    PENDENTE: 'pendente',
    VERIFICACAO: 'verificacao',
    VERIFICADO: 'verificado',
    ATIVO: 'ativo',
    RECUSADO: 'recusado'
  });
  const STATUS = Object.freeze({
    [ST.INDICADO]: { txt: 'INDICADO', cor: 'amarelo', desc: 'Alguém da rede indicou o escrevente. Envie o link do cadastro.' },
    [ST.LINK]: { txt: 'LINK ENVIADO', cor: 'azul', desc: 'O escrevente recebeu o link e ainda não enviou o cadastro.' },
    [ST.PENDENTE]: { txt: 'NOVO ESCREVENTE: PENDENTE', cor: 'amarelo', desc: 'O cadastro chegou completo. O próximo passo é pedir o SPC.' },
    [ST.VERIFICACAO]: { txt: 'EM VERIFICAÇÃO', cor: 'azul', desc: 'O correspondente bancário está consultando o CPF no SPC. O prazo é de 24 horas.' },
    [ST.VERIFICADO]: { txt: 'VERIFICADO: SPC RESPONDIDO', cor: 'azul', desc: 'O resultado do SPC chegou. O botão Quero aprovar já está liberado.' },
    [ST.ATIVO]: { txt: 'APROVADO NA REDE', cor: 'verde', desc: 'O escrevente já está liberado na rede.' },
    [ST.RECUSADO]: { txt: 'RECUSADO', cor: 'cinza', desc: 'A ADM recusou o escrevente. O motivo fica no histórico.' }
  });

  // ---------- opções ----------
  const ESTADO_CIVIL = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'];
  const CIDADES_CARTORIO = ['Bertioga', 'Cubatão', 'Guarujá', 'Itanhaém', 'Mongaguá', 'Peruíbe', 'Praia Grande', 'Santos', 'São Vicente',
    'Caraguatatuba', 'Ilhabela', 'São Sebastião', 'Ubatuba', 'Cananéia', 'Iguape', 'Ilha Comprida'];
  const TODOS_SERVICOS = 'Todos os serviços de cartório de notas';
  const SERVICOS = ['Escritura de compra e venda', 'Inventário e partilha', 'Procurações', 'Ata notarial', 'Divórcio extrajudicial', 'Usucapião extrajudicial', TODOS_SERVICOS];
  const HORARIO = 'Use o formato 09:00.';
  const horaValida = v => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? '' : HORARIO);

  // ---------- termos próprios ----------
  // Texto oficial em lib/termos-cadastros.js (Controle de Termos). O texto final é do Jurídico.
  const TEXTO_REDE = [
    'TERMOS DA REDE LOVE SALE',
    'O escrevente atua na rede com ética, mantém os dados do cadastro atualizados e respeita os clientes dos corretores da rede.',
    'O cadastro não cria vínculo de trabalho com a Rede Love Sale nem muda as regras do cartório.',
    'Texto a confirmar pelo jurídico da rede.'
  ].join('\n\n');
  const L_REDE = 'Li e aceito os Termos da Rede Love Sale';
  LS.termos.registrar(MODULO, 'rede', { titulo: 'Termos da Rede Love Sale', texto: TEXTO_REDE });
  const termoRede = f('aceite_termos_rede', L_REDE, 'aceite', { span: 3, html: LS.termos.rotulo(L_REDE, MODULO, 'rede') });
  // Termos do fim do resumo: LGPD, SPC, Termos da Rede e oportunidades (opcional).
  const aceitesEnvio = LS.aceitesResumo.campos({ modulo: MODULO, extras: [termoRede] });

  // ---------- P2 a P6 ----------
  const bairro = (id, cidade) => f(id, 'Bairro', 'select', {
    busca: 'Digite o bairro',
    livre: true,
    opcoesDe: d => LS.lugares.bairros(LS.lugares.semUF(d[cidade]))
  });
  const referencia = n => sec(n + 'ª REFERÊNCIA', [
    f('ref' + n + '_nome', 'Nome', 'texto', { span: 2 }),
    f('ref' + n + '_zap', 'Zap com DDD', 'texto', { mask: 'tel' }),
    f('ref' + n + '_como', 'Como vocês se conhecem?', 'area', { linhas: 2, span: 3 })
  ]);
  // Conta bancária opcional (28/12/2026): a mensagem dados-bancarios-opcional pergunta ao abrir a etapa.
  const CONTA_SIM = 'Quero cadastrar';
  const CONTA_NAO = 'Não quero cadastrar nesse momento';
  // Cadastro de antes da pergunta: tem o banco e não tem a resposta.
  const comConta = d => d.conta_agora === CONTA_SIM || (!d.conta_agora && !!d.banco);
  const TROCA_BANCO = {
    titular_conta: { l: 'Titular da conta', dica: 'A conta tem que estar no seu nome.' },
    cpf_titular: { l: 'CPF do titular', mask: 'cpf' },
    chave_pix: { l: 'Chave PIX' }
  };
  const IDS_CONTA = { favorecido: 'titular_conta', documento: 'cpf_titular', pix: 'chave_pix' };
  const bancarios = LS.bancarios
    .campos({ ids: IDS_CONTA, travarDocumento: true, travarFavorecido: true })
    .filter(campo => campo.id !== 'titular_tipo')
    .map(campo => ({ ...campo, ...(TROCA_BANCO[campo.id] || {}), se: d => comConta(d) && (!campo.se || campo.se(d)) }));
  const jaTrabalhou = d => d.trabalhou_outro_cartorio === 'Sim';

  const etapas = [
    // P1: o cadastro básico do kit, igual em todas as roles (24/12/2026).
    LS.cadastroBasico.etapa({ modulo: MODULO, ids: { origem: 'como_conheceu' } }),
    {
      slug: 'pessoais',
      nome: 'Pessoais',
      titulo: 'Dados pessoais',
      sub: 'Quais são seus documentos e onde você mora?',
      secoes: [
        sec('IDENTIFICAÇÃO', [
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
          f('rg', 'RG'),
          f('rg_orgao_uf', 'Órgão emissor e UF', 'texto', { ph: 'Ex.: SSP/SP' }),
          f('estado_civil', 'Estado civil', 'select', { opcoes: ESTADO_CIVIL }),
          f('anexo_documento_foto', 'Documento com foto (RG ou CNH, frente e verso)', 'upload', { camera: true, span: 3, anexoLocal: true })
        ], { identidade: true }),
        sec('ENDEREÇO RESIDENCIAL', [
          f('cep_residencial', 'CEP', 'texto', { mask: 'cep', enderecoCep: { sufixo: '_residencial', logradouro: 'endereco', cidade: 'cidade_uf', cidadeUf: true } }),
          f('endereco_residencial', 'Endereço', 'texto', { span: 2 }),
          f('numero_residencial', 'Número'),
          f('complemento_residencial', 'Complemento', 'texto', { req: false, ph: 'Apto, bloco...' }),
          f('cidade_uf_residencial', 'Cidade/UF', 'select', { busca: 'Digite a cidade', opcoesDe: () => LS.lugares.cidadesUF() }),
          { ...bairro('bairro_residencial', 'cidade_uf_residencial'), span: 2 },
          f('anexo_comprovante_residencia', 'Comprovante de residência (até 90 dias)', 'upload', { req: false, span: 3, anexoLocal: true })
        ]),
        sec('TELEFONE ALÉM DO WHATSAPP', [
          f('ddd_telefone', 'DDD', 'texto', { mask: 'num', ph: '13', valida: v => (/^[1-9][1-9]$/.test(v) ? '' : 'Informe o DDD com 2 números.') }),
          f('telefone', 'Telefone', 'texto', {
            ph: '0000-0000 ou 00000-0000',
            span: 2,
            valida: v => (/^\d{8,9}$/.test(LS.dig(v)) ? '' : 'Informe o telefone com 8 ou 9 números, sem o DDD.')
          })
        ])
      ]
    },
    {
      slug: 'cartorio',
      nome: 'Cartório',
      titulo: 'Dados do cartório',
      sub: 'Onde fica o cartório, seu cargo e os serviços que você faz.',
      secoes: [
        sec('CONTATO DO CARTÓRIO', [
          f('nome_cartorio', 'Nome do cartório', 'texto', { span: 2, ph: 'Ex.: 1º Tabelião de Notas de Santos' }),
          f('telefone_cartorio', 'Telefone do cartório', 'texto', { mask: 'tel' })
        ]),
        sec('ENDEREÇO COMERCIAL (CARTÓRIO)', [
          f('cep_cartorio', 'CEP', 'texto', { mask: 'cep', enderecoCep: { sufixo: '_cartorio', logradouro: 'endereco', estado: '', soDaLista: true } }),
          f('endereco_cartorio', 'Endereço', 'texto', { span: 2 }),
          f('numero_cartorio', 'Número'),
          f('complemento_cartorio', 'Complemento', 'texto', { req: false, ph: 'Sala, andar...' }),
          f('cidade_cartorio', 'Cidade', 'select', { opcoes: CIDADES_CARTORIO, busca: 'Digite a cidade' }),
          { ...bairro('bairro_cartorio', 'cidade_cartorio'), span: 2, ph: 'Ex.: Gonzaga' }
        ]),
        sec('RESPONSÁVEL E PEDIDOS', [
          f('tabeliao_responsavel', 'Tabelião responsável', 'texto', { ph: 'Nome do tabelião' }),
          f('email_servicos', 'E-mail para pedidos de serviço', 'email', { span: 2, ph: 'Ex.: escrituras@cartorio.com.br' }),
          chips('tabeliao_ciente', 'O tabelião está ciente do seu cadastro na rede?', ['Sim', 'Não', 'Prefiro informar depois'], { span: 3 })
        ]),
        sec('SEU TRABALHO NO CARTÓRIO', [
          chips('cargo', 'Seu cargo', ['Escrevente', 'Escrevente autorizado', 'Substituto', 'Tabelião'], { span: 3 }),
          f('tempo_cartorio', 'Há quanto tempo trabalha neste cartório?', 'texto', { span: 3, ph: 'Ex.: 4 anos' }),
          f('servicos', 'Serviços que você faz', 'multi', { opcoes: SERVICOS, exclusivo: TODOS_SERVICOS, span: 3 }),
          chips('atendimento', 'Atendimento', ['Presencial', 'Online (e-Notariado)', 'Os dois'], { span: 3 })
        ]),
        sec('DIAS E HORÁRIOS DE ATENDIMENTO', [
          f('dias_atendimento', 'Dias de atendimento do escrevente', 'multi', { opcoes: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], span: 3 }),
          f('horario_atendimento_inicio', 'Atende a partir de', 'texto', { mask: 'hora', ph: 'Ex.: 09:00', valida: horaValida }),
          f('horario_atendimento_fim', 'Atende até', 'texto', {
            mask: 'hora',
            ph: 'Ex.: 17:00',
            valida: (v, d) => horaValida(v) || (v > String(d.horario_atendimento_inicio || '') ? '' : 'O fim precisa ser depois do começo.')
          })
        ]),
        sec('EXPERIÊNCIA ANTERIOR', [
          f('trabalhou_outro_cartorio', 'Já trabalhou em outro cartório?', 'bool', { span: 3 }),
          f('cartorio_anterior', 'Nome do cartório anterior', 'texto', { se: jaTrabalhou, abaixo: true, span: 2, ph: 'Ex.: 2º Tabelião de Notas de São Vicente' }),
          f('cidade_cartorio_anterior', 'Cidade/UF', 'select', { se: jaTrabalhou, abaixo: true, busca: 'Digite a cidade', opcoesDe: () => LS.lugares.cidadesUF() }),
          chips('tempo_cartorio_anterior', 'Por quanto tempo?', ['Menos de 1 ano', '1 a 3 anos', '3 a 5 anos', 'Mais de 5 anos'], { se: jaTrabalhou, abaixo: true, span: 3 })
        ])
      ]
    },
    {
      slug: 'comunicacao',
      nome: 'Comunicação',
      titulo: 'Comunicação',
      sub: 'Como e quando prefere ser chamado?',
      secoes: [
        sec('CANAIS E HORÁRIOS', [
          f('canais_preferidos', 'Canais preferidos', 'multi', { opcoes: ['Zap', 'Telefone', 'E-mail'], span: 3 }),
          chips('melhor_horario', 'Melhor horário', ['Manhã (8h–12h)', 'Tarde (12h–18h)', 'Noite (18h–20h)', 'Qualquer horário'], { span: 3 }),
          f('dias_contato', 'Dias', 'multi', { opcoes: ['Segunda a sexta', 'Sábado'], span: 3 })
        ]),
        sec('INDICAÇÃO NA REDE', [
          f('conhece_corretor_rede', 'Conhece algum corretor da rede?', 'bool', { span: 3 }),
          f('corretor_rede_id', 'Qual corretor?', 'select', {
            se: d => d.conhece_corretor_rede === 'Sim',
            abaixo: true,
            span: 2,
            busca: 'Digite o nome do corretor',
            opcoesDe: d => [...new Set([...LS.cadastroBasico.corretoresAtivos(), ...(d.corretor_rede_id ? [d.corretor_rede_id] : [])])]
          })
        ]),
        sec('PEDIDOS DE SERVIÇO', [
          f('email_servicos', 'E-mail para pedidos de serviço', 'email', { travado: true, req: false, resumo: false, semQuebra: true, span: 3, dica: 'Vem do cadastro Dados do cartório.' }),
          chips('prazo_resposta', 'Em quanto tempo costuma responder um pedido?', ['Até 2 horas', 'Até 12 horas', 'Até 24 horas'], { span: 3 }),
          f('aceite_contato', 'Autorizo a Rede Love Sale a me contatar pelos canais escolhidos', 'aceite', { span: 3 })
        ])
      ]
    },
    {
      slug: 'referencias',
      nome: 'Referências',
      titulo: 'Referências',
      sub: 'Duas pessoas que conhecem você.',
      secoes: [
        referencia(1),
        referencia(2)
      ]
    },
    {
      slug: 'bancarios',
      nome: 'Bancários',
      titulo: 'Dados bancários',
      sub: 'Esta etapa é opcional. A conta tem que estar no seu nome e no seu CPF.',
      secoes: [
        sec('QUANDO CADASTRAR', [
          chips('conta_agora', 'Quer cadastrar os dados bancários agora?', [CONTA_SIM, CONTA_NAO], { span: 3, se: d => !!d.conta_agora || !d.banco })
        ]),
        sec('CONTA PARA PAGAMENTO', [
          f('aviso_bancario', '', 'info', {
            span: 3,
            se: comConta,
            texto: 'Atenção! Seus dados bancários serão usados apenas para pagamentos acordados entre clientes e nossa Rede Love Sale e estarão protegidos em nosso setor financeiro.'
          }),
          ...bancarios
        ])
      ]
    }
  ];

  // Conta deixada para depois do envio (28/12/2026): sem a pergunta, que já foi respondida.
  const CONTA = LS.bancarios.depoisDoEnvio(etapas.find(e => e.slug === 'bancarios').secoes.slice(1), IDS_CONTA);

  // ---------- Área de Serviço: ferramentas de trabalho do escrevente, no formato dos cartões de UI.areaTrabalho ----------
  const FERRAMENTAS = Object.freeze([
    ['documentos-imovel', 'Lista de documentos do imóvel', '🏠', 0, { act: 'esc-docs-imovel' }],
    ['documentos-pessoais', 'Documentos pessoais', '🪪', 0, { act: 'esc-docs-pessoais' }]
  ]);
  const AVISO_PDF = 'Envie todos os documentos em PDF.';
  const DOCS_IMOVEL = Object.freeze([
    'Matrícula atualizada do imóvel (emitida há no máximo 30 dias)',
    'Espelho de IPTU',
    'Último boleto de condomínio',
    'Certidões negativas do imóvel'
  ]);
  const DOCS_PESSOA = Object.freeze(['RG e CPF', 'CNH', 'Comprovante de residência (no máximo 2 meses)', 'Certidão do estado civil', 'E-mail', 'Zap']);
  const DOCS_ESTADO_CIVIL = Object.freeze([
    ['Solteiro(a)', 'certidão de nascimento'],
    ['Casado(a)', 'certidão de casamento e documentos do cônjuge'],
    ['Divorciado(a)', 'certidão de casamento com o divórcio averbado'],
    ['Viúvo(a)', 'certidão de casamento com o óbito averbado']
  ]);
  const DOCS_EMPRESA = Object.freeze(['Contrato social', 'Cartão de CNPJ']);

  // ---------- mensagens padrão ----------
  // O id não muda depois de publicado; o número é automático (Mensagens ADM Interno).
  const MENSAGENS = LS.mensagensPadrao.catalogar(MODULO, [
    {
      id: 'link-cadastro',
      para: 'escrevente (WhatsApp)',
      tag: 'CADASTRO',
      titulo: 'Convite para o cadastro',
      quando: 'A ADM clica em Enviar link.',
      texto: 'Olá, [nome]! Você foi indicado(a) para a Rede Love Sale. Faça o seu cadastro de escrevente neste link: [link_cadastro]'
    },
    {
      id: 'novo-indicado',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Escrevente indicado',
      quando: 'Alguém da rede indica um escrevente.',
      texto: '[quem_indicou] indicou [nome_completo] ([codigo]). Envie o link do cadastro no GRID Pendentes.'
    },
    {
      id: 'cadastro-concluido',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'CADASTRO CONCLUÍDO',
      quando: 'O escrevente envia os 6 cadastros.',
      texto: 'Seu cadastro está 100% concluído.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'IR PARA A MINHA ÁREA', rota: 'area' }
    },
    {
      id: 'novo-cadastro',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Novo escrevente: pendente',
      quando: 'O escrevente envia os 6 cadastros.',
      texto: 'Novo escrevente: [nome_completo] ([codigo]), [nome_cartorio], em [cidade_cartorio]. O próximo passo é pedir o SPC.'
    },
    {
      id: 'spc-respondido',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'SPC do escrevente respondido',
      quando: 'O resultado do SPC chega.',
      texto: 'O SPC de [nome_completo] ([codigo]) foi respondido: [resultado]. O botão Quero aprovar já está liberado.'
    },
    {
      id: 'cadastro-aprovado',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'CADASTRO APROVADO',
      quando: 'A ADM clica em Quero aprovar.',
      texto: 'Olá, [nome]! ❤️\n\nSeu cadastro foi aprovado. Seja bem-vindo(a) à Rede Love Sale!\n\nVocê já pode usar os módulos X e Y na sua área de serviço.\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'ABRIR MINHA ÁREA DE SERVIÇO', rota: 'area' }
    },
    {
      id: 'novo-na-rede',
      para: 'usuários da rede',
      tag: 'AVISOS',
      titulo: 'NOVO ESCREVENTE NA REDE',
      quando: 'A ADM aprova um escrevente. Vai para todos os usuários da rede.',
      texto: 'Olá, [nome]! ❤️\n\nA Rede Love Sale tem um novo escrevente: *[nome_completo]*.\n\nCartório: [nome_cartorio], em [cidade_cartorio].\n\nQuando precisar de uma escritura, conte com ele(a).\n\nAtt: Equipe Love Sale',
      acao: { rotulo: 'VER DADOS DO ESCREVENTE' }
    },
    {
      id: 'cadastro-recusado',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Cadastro recusado',
      quando: 'A ADM recusa um cadastro já enviado.',
      texto: 'Olá, [nome]. O seu cadastro [codigo] não foi aprovado. Motivo: [motivo]\n\nAtt: Equipe Love Sale'
    },
    {
      id: 'dados-bancarios-opcional',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'DADOS BANCÁRIOS',
      quando: 'O escrevente abre a etapa Dados bancários.',
      texto: 'Atenção: você não precisa colocar seus dados bancários nesse momento se não desejar.'
    }
  ]);

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Cadastra os escreventes de cartório que atendem os clientes da Rede Love Sale.'] },
    {
      titulo: 'Vantagens do prestador de serviços',
      itens: ['Os corretores da rede encontram os seus dados quando precisam de uma escritura.', 'Você recebe os pedidos pelos canais e nos horários que escolheu.']
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'São 6 cadastros, preenchidos de uma vez, e um resumo antes de ENVIAR CADASTRO.',
        'Os dados bancários são opcionais. A conta tem que estar no nome e no CPF do escrevente.',
        'Depois do envio, os dados são só para consulta. Para mudar, fale com o Suporte.',
        'Quem enviou sem os dados bancários pode adicionar depois, uma vez, pelo aviso da Área de trabalho.',
        'A ADM pede o SPC e só aprova depois do resultado.',
        'Com a aprovação, a rede recebe o aviso do novo escrevente.'
      ]
    }
  ];

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '📋', txt: 'Cadastro básico', secao: 'basico' },
    { ico: '👤', txt: 'Dados pessoais', secao: 'pessoais' },
    { ico: '🏛️', txt: 'Meu cartório', secao: 'cartorio' },
    { ico: '💬', txt: 'Meu contato', secao: 'comunicacao' },
    { ico: '🤝', txt: 'Quem me conhece', secao: 'referencias' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'bancarios' },
    { ico: '🕘', txt: 'Histórico', v: 'acompanhamento' }
  ]);
  window.EscreventesDados = Object.freeze({
    ATALHOS, ST, STATUS, CONTA_SIM, CONTA_NAO, CONTA, comConta, CIDADES_CARTORIO, etapas, aceitesEnvio, FERRAMENTAS, AVISO_PDF, DOCS_IMOVEL, DOCS_PESSOA, DOCS_ESTADO_CIVIL, DOCS_EMPRESA, MENSAGENS, TUTORIAL
  });
})();
