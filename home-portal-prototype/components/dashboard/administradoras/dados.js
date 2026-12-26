/* Administradoras de Imóveis · especificação do módulo: cadastros C01 a C12, status, mensagens AI-xx e tutorial.
   Fonte: C:/LS_portal/docs/modulos/administradoras.md (PDF v1 + anotações do Armando de 15/12/2026).
   Só descreve o módulo. O desenho vem do kit (lib/kit) e as regras ficam em lib/api/administradoras.js. */
(() => {
  'use strict';

  // Atalhos para descrever campos (formato em docs/KIT-E-MODULOS.md §5).
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

  // Lista do litoral paulista (C01, C02, C03 e filtros do Diretório).
  const CIDADES = Object.freeze([
    'Santos',
    'São Vicente',
    'Guarujá',
    'Praia Grande',
    'Bertioga',
    'Cubatão',
    'Mongaguá',
    'Itanhaém',
    'Peruíbe',
    'São Sebastião',
    'Ilhabela',
    'Caraguatatuba',
    'Ubatuba',
    'Ilha Comprida',
    'Iguape',
    'Cananéia'
  ]);
  const OPERACOES = Object.freeze([
    'a) Somente locação e administração mensal',
    'b) Vendas de imóveis',
    'c) Locações comerciais'
  ]);
  const SERVICOS = Object.freeze([
    'Locação residencial',
    'Locação comercial',
    'Locação por temporada',
    'Cobrança e repasse de aluguéis',
    'IPTU e condomínio do proprietário',
    'Garantias locatícias',
    'Vistoria de entrada e de saída',
    'Contratos e renovações',
    'Reajuste anual de aluguel',
    'Manutenção e reparos',
    'Cobrança de inadimplentes',
    'Prestação de contas mensal',
    'Administração de condomínios',
    'Outro'
  ]);
  const SITUACAO_CRECI = Object.freeze(['ATIVO', 'INATIVO', 'CANCELADO', 'NÃO ENCONTRADO']);
  const SITUACAO_CNPJ = Object.freeze(['ATIVA', 'SUSPENSA', 'BAIXADA']);
  const PERIODICIDADES = Object.freeze(['3 meses', '6 meses', '12 meses']);
  const DECISOES_RENOVACAO = Object.freeze([
    '1 · Liberar para mais [x] meses',
    '2 · Bloquear envios por [x] dias',
    '3 · Desligar da rede'
  ]);

  // Status internos (chaves) usados pela API e pelas telas. Ordem oficial 01 a 14.
  const ST = Object.freeze({
    INDICADA: 'indicada',
    CONVIDADA: 'convidada',
    PENDENTE: 'pendente',
    VERIFICACAO: 'verificacao',
    VERIFICADA: 'verificada',
    FALTA_INFO: 'falta_info',
    RECUSADA: 'recusada',
    PERFIL_INCOMPLETO: 'perfil_incompleto',
    AGUARDANDO_LIBERACAO: 'aguardando_liberacao',
    ATIVA: 'ativa',
    SUSPENSA: 'suspensa',
    RENOVACAO: 'renovacao',
    BLOQUEADA: 'bloqueada',
    DESLIGADA: 'desligada'
  });

  // Selo de cada status. O kit tem 5 cores de selo: azul-claro usa azul; laranja e vermelho-escuro usam vermelho.
  const STATUS = Object.freeze({
    [ST.INDICADA]: { n: '01', txt: 'INDICADA', cor: 'cinza', quem: 'Corretor/usuário',
      desc: 'Um corretor da rede indicou a administradora. A ADM envia o convite (AI-00).' },
    [ST.CONVIDADA]: { n: '02', txt: 'CONVIDADA', cor: 'cinza', quem: 'Sistema/ADM',
      desc: 'O convite foi enviado. Aguarde o responsável criar a conta e preencher o cadastro.' },
    [ST.PENDENTE]: { n: '03', txt: 'NOVA ADMINISTRADORA – PENDENTE', cor: 'amarelo', quem: 'Sistema',
      desc: 'Cadastro completo recebido. A ADM confere o CRECI-J, o CRECI físico e o CNPJ.' },
    [ST.VERIFICACAO]: { n: '04', txt: 'EM VERIFICAÇÃO', cor: 'amarelo', quem: 'ADM',
      desc: 'A ADM está consultando o CRECI-J, o CRECI físico e o CNPJ.' },
    [ST.VERIFICADA]: { n: '05', txt: 'VERIFICADA', cor: 'azul', quem: 'ADM ou sistema',
      desc: 'Registros regulares. A ADM pode aprovar os registros e conferir os documentos.' },
    [ST.FALTA_INFO]: { n: '06', txt: 'FALTA INFORMAÇÕES', cor: 'vermelho', quem: 'ADM',
      desc: 'A ADM pediu complemento (AI-04). O cadastro volta para a ADM quando o responsável reenviar.' },
    [ST.RECUSADA]: { n: '07', txt: 'RECUSADA', cor: 'vermelho', quem: 'ADM',
      desc: 'A ADM recusou o cadastro (AI-05). O motivo fica no histórico.' },
    [ST.PERFIL_INCOMPLETO]: { n: '08', txt: 'APROVADA – PERFIL INCOMPLETO', cor: 'azul', quem: 'ADM',
      desc: 'A administradora corrige o perfil (5.1 a 5.6) e troca os documentos apontados pela ADM.' },
    [ST.AGUARDANDO_LIBERACAO]: { n: '09', txt: 'PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO', cor: 'azul', quem: 'Sistema',
      desc: 'Registros aprovados, perfil 100% e termos assinados. A ADM confere os 8 documentos e libera.' },
    [ST.ATIVA]: { n: '10', txt: 'ATIVA', cor: 'verde', quem: 'ADM',
      desc: 'Administradora ativa no Diretório. Recebe indicações de locação dos corretores.' },
    [ST.SUSPENSA]: { n: '11', txt: 'SUSPENSA', cor: 'vermelho', quem: 'Sistema ou ADM',
      desc: 'Fora do Diretório por irregularidade (AI-20) ou reclamação. Nova verificação regular reativa.' },
    [ST.RENOVACAO]: { n: '12', txt: 'RENOVAÇÃO PENDENTE', cor: 'amarelo', quem: 'Sistema',
      desc: 'O prazo de revalidação venceu (AI-12). A ADM decide: liberar, bloquear ou desligar.' },
    [ST.BLOQUEADA]: { n: '13', txt: 'BLOQUEADA TEMPORÁRIA', cor: 'vermelho', quem: 'ADM',
      desc: 'Envios bloqueados pelo número de dias decidido pela ADM. Volta a ATIVA no fim do prazo.' },
    [ST.DESLIGADA]: { n: '14', txt: 'DESLIGADA DA REDE', cor: 'vermelho', quem: 'ADM',
      desc: 'A ADM desligou a administradora da rede. O motivo fica no histórico.' }
  });

  // ---------- C01 · Indicar Administradora (corretor / usuário da rede) ----------
  const indicacao = [
    sec('PARTE 1 · ADMINISTRADORA INDICADA', 'Informe o nome, a cidade e o WhatsApp da administradora.', [
      f('ind_nome_fantasia', 'Nome fantasia da administradora', 'texto', { span: 2 }),
      f('ind_cidade', 'Cidade', 'select', { opcoes: CIDADES }),
      f('ind_whatsapp', 'WhatsApp da administradora', 'texto', { mask: 'tel' }),
      f('ind_obs', 'Observação', 'area', { req: false, span: 3, linhas: 2, ph: 'Conte o que souber sobre a administradora (opcional).' })
    ])
  ];

  // ---------- Fluxo único do cadastro (18/12/2026): 7 etapas, sem repetir os dados da empresa ----------
  // 1 Responsável (básico unificado) · 2 Empresa (dados, sede e contatos) · 3 Atuação, carteira e serviços ·
  // 4 Condições e atendimento · 5 Documentos · 6 Ética e termo final. As etapas 5 e 6 ficam em "perfil" (regras da API).
  // Repasse pela indicação (etapa Condições): a pergunta abre o termo pelo "· VER TERMO" (editável no Controle de Termos).
  const REPASSE = 'Estaria disposto ao repasse pela indicação da administração no valor das 3 primeiras taxas de administração cobradas?';
  LS.termos.registrar('administradoras', 'repasse', {
    titulo: 'Termo de repasse pela indicação',
    texto: [
      'TERMO DE REPASSE PELA INDICAÇÃO · REDE LOVE SALE',
      'Quando a Rede Love Sale indicar um imóvel que passe a ser administrado pela administradora, a administradora repassa à rede o valor das 3 (três) primeiras taxas de administração cobradas desse imóvel.',
      'O repasse vale para cada imóvel indicado e é pago conforme as taxas forem recebidas do proprietário.',
      'Responder "Não" nesta pergunta não impede o cadastro: a ADM Love Sale combina as condições diretamente com a administradora.'
    ].join('\n\n')
  });
  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles (responsável pela administradora).
    // A cidade do responsável fica na etapa Empresa (Parte 4) e os termos da rede na etapa final.
    LS.cadastroBasico.etapa({ modulo: 'administradoras' }, { codigo: 'C02', nome: 'Cadastro básico', titulo: 'Cadastro básico Love Sale' }),
    {
      slug: 'administradora',
      codigo: 'C03',
      nome: 'Empresa',
      titulo: 'Dados da administradora',
      sub: 'Informe os dados da empresa, a sede e os contatos.',
      secoes: [
        // Quem responde pela administradora, com o nome e o CPF do cadastro básico (22/12/2026).
        sec('PARTE 1 · DADOS PESSOAIS DO RESPONSÁVEL', '', [
          f('estado_civil', 'Estado civil do responsável', 'select', { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'] }),
          f('nacionalidade', 'Nacionalidade do responsável', 'select', { opcoes: ['Brasileira', 'Estrangeira'], inline: true, larguras: [1, 1], largura: '341px' }),
          f('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' })
        ], { identidade: true }),
        sec('PARTE 2 · EMPRESA', '', [
          f('nome_fantasia', 'Nome fantasia', 'texto'),
          f('razao_social', 'Nome da empresa (razão social)', 'texto', { span: 2 }),
          f('cnpj', 'CNPJ da empresa', 'texto', { mask: 'cnpj' }),
          f('creci_j', 'CRECI jurídico (CRECI-J)', 'texto', { ph: 'Ex.: 00000-J' }),
          f('creci_fisico', 'CRECI físico do responsável', 'texto', { ph: 'Ex.: 000000-F' }),
          f('tempo_empresa', 'Tempo da empresa', 'texto', { ph: 'Ex.: 8 anos' })
        ]),
        sec('PARTE 3 · SEDE', '', [
          f('sede_cep', 'CEP da sede', 'texto', { mask: 'cep', enderecoCep: { prefixo: 'sede_', estado: 'uf' } }),
          f('sede_logradouro', 'Rua', 'texto', { span: 2 }),
          f('sede_numero', 'Número e complemento', 'texto'),
          f('sede_bairro', 'Bairro', 'texto'),
          f('sede_cidade', 'Cidade', 'select', { opcoesDe: d => LS.lugares.cidades(d.sede_uf) }),
          f('sede_uf', 'UF', 'select', { opcoes: UFS })
        ]),
        sec('PARTE 4 · CONTATOS E EQUIPE', '', [
          // Cidade do responsável: veio da etapa de Atuação para cá (18/12/2026).
          f('cidade', 'Cidade do responsável', 'select', { opcoes: CIDADES }),
          f('telefone_fixo', 'Telefone fixo', 'texto', { mask: 'tel', ph: '(00) 0000-0000' }),
          f('site', 'Site', 'texto', { ph: 'www.suaadministradora.com.br' }),
          chips('pessoas', 'Quantas pessoas trabalham na administradora?', ['1 a 3', '4 a 10', 'Mais de 10'], { span: 3 }),
          f('pessoas_obs', 'Obs.', 'texto', { req: false, span: 3 })
        ])
      ]
    },
    // A antiga etapa "Atuação, carteira e serviços" virou duas (18/12/2026: muitas opções numa tela só).
    {
      slug: 'atuacao',
      codigo: 'C04',
      nome: 'Atuação',
      titulo: 'Atuação e carteira',
      sub: 'Informe onde a administradora atua e a carteira de hoje.',
      secoes: [
        sec('PARTE 1 · ATUAÇÃO', '', [
          f('cidades_atuacao', 'Em quais cidades administram imóveis? (até 5, ou todas)', 'multi', {
            lista: true,
            item: 'cidade',
            opcoes: ['Todas as cidades', ...CIDADES],
            max: 5,
            exclusivo: 'Todas as cidades',
            span: 3
          }),
          f('tipo_operacao', 'Tipos das Operações', 'multi', { opcoes: OPERACOES, span: 3 })
        ]),
        sec('PARTE 2 · CARTEIRA ADMINISTRADA', '', [
          f('qtd_residenciais', 'Imóveis residenciais administrados hoje', 'texto', { mask: 'num', ph: 'Ex.: 100' }),
          f('qtd_comerciais', 'Imóveis comerciais administrados hoje', 'texto', { mask: 'num', ph: 'Ex.: 20' })
        ])
      ]
    },
    {
      slug: 'servicos',
      codigo: 'C04B',
      nome: 'Serviços',
      titulo: 'Serviços oferecidos',
      sub: 'Marque os serviços que a administradora oferece.',
      secoes: [
        sec('PARTE 1 · SERVIÇOS', '', [
          f('servicos', 'Serviços que a administradora oferece', 'multi', { opcoes: SERVICOS, span: 3 }),
          f('servico_outro', 'Outro serviço', 'area', { span: 3, linhas: 2, se: d => (d.servicos || []).includes('Outro') })
        ])
      ]
    },
    {
      slug: 'condicoes',
      codigo: 'C05',
      nome: 'Condições',
      titulo: 'Condições e atendimento',
      sub: 'Informe as condições da administração, a vistoria e o atendimento à rede.',
      secoes: [
        sec('PARTE 1 · CONDIÇÕES DE ADMINISTRAÇÃO', 'Escolha uma opção em cada pergunta.', [
          chips('taxa_adm', 'Taxa de administração mensal cobrada', ['5%', '6%', '7%', '8%', '9%', '10%'], { span: 3 }),
          f('taxa_obs', 'Observação', 'texto', { req: false, span: 3, ph: 'Observação sobre a taxa (opcional)' }),
          f('advogado', 'Na administração mensal possui advogado incluído em caso de inadimplência?', 'bool', { span: 3 }),
          f('advogado_explique', 'Explique', 'area', { req: false, span: 3, linhas: 2 }),
          f('repasse', REPASSE, 'bool', { span: 3, lHtml: LS.termos.rotulo(REPASSE, 'administradoras', 'repasse') }),
          f('repasse_obs', 'Obs.', 'area', { req: false, span: 3, linhas: 2 }),
          f('caucao', 'Os valores de caução de depósito ficam em conta de aplicação em separado com os rendimentos da própria administradora?', 'bool', { req: false, span: 3 }),
          f('caucao_explique', 'Explique', 'area', { req: false, span: 3, linhas: 2 }),
          f('seguro_rc', 'Possui seguro de responsabilidade civil profissional?', 'bool', { req: false, span: 3 })
        ]),
        sec('PARTE 2 · VISTORIA', 'Informe como é feita a vistoria e quem paga.', [
          chips('vistoria', 'Sobre vistoria de entrada e saída', ['a) Temos nosso próprio vistoriador', 'b) Usamos vistoriador externo'], { span: 3 }),
          f('vistoria_obs', 'Obs.', 'area', { req: false, span: 3, linhas: 2 }),
          f('valor_vistoria', 'Valor da vistoria de entrada (R$)', 'texto', { mask: 'moeda' }),
          chips('quem_paga_vistoria', 'Quem deverá pagar?', ['Proprietário', 'Inquilino', 'Dividido entre os dois'], { span: 2 })
        ]),
        sec('PARTE 3 · ATENDIMENTO', '', [
          chips('prazo_resposta', 'Prazo para responder uma indicação da rede', ['Até 2 h', 'Até 24 h', 'Até 48 h', 'Até 72 h'], { span: 3 }),
          f('dias_atendimento', 'Dias de atendimento', 'multi', { req: false, opcoes: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], span: 3 }),
          f('horario_atendimento', 'Horário de atendimento', 'texto', { req: false, span: 3, ph: 'Ex.: das 9h às 18h' })
        ])
      ]
    }
  ];

  // Anotação do Armando: o termo de autorização fica ao final do cadastro (resumo), gravado em log.
  // Desde 22/12/2026 ele fica junto com os termos do resumo: LGPD, SPC/Serasa e oportunidades.
  const aceitesEnvio = LS.aceitesResumo.campos({
    modulo: 'administradoras',
    extras: [f('autoriza_consulta', 'Autorizo a consulta do CRECI e do CNPJ', 'aceite', { span: 3 })]
  });

  // ---------- Fluxo único (18/12/2026): as duas últimas etapas (documentos e termos) seguem como "perfil" na API ----------
  const perfil = [
    {
      slug: 'documentos',
      codigo: 'C06',
      bloco: '5',
      nome: 'Documentos',
      titulo: 'Documentos anexos',
      sub: 'Anexe cada documento em PDF, JPG ou PNG de até 5 MB.',
      secoes: [
        sec('PARTE 1 · DOCUMENTOS DA EMPRESA', 'Anexe os documentos da administradora.', [
          f('doc_cartao_cnpj', 'Cartão CNPJ', 'upload', { span: 3, camera: true }),
          f('doc_contrato_social', 'Contrato social e última alteração', 'upload', { span: 3, camera: true }),
          f('doc_certidao_creci_j', 'Certidão de regularidade do CRECI-J', 'upload', { span: 3, camera: true }),
          f('doc_creci_juridico', 'Carteira do CRECI jurídico', 'upload', { span: 3, camera: true }),
          f('doc_comprovante_sede', 'Comprovante de endereço da sede (até 3 meses)', 'upload', { span: 3, camera: true })
        ]),
        sec('PARTE 2 · DOCUMENTOS DO RESPONSÁVEL', 'Anexe os documentos do representante legal.', [
          f('doc_creci_fisico', 'Carteira do CRECI físico do responsável', 'upload', { span: 3, camera: true }),
          f('doc_cpf', 'CPF do responsável', 'upload', { span: 3, camera: true }),
          f('doc_foto_creci', 'Foto do responsável segurando a carteira do CRECI', 'upload', { span: 3, camera: true })
        ])
      ]
    },
    {
      slug: 'etica',
      codigo: 'C07',
      bloco: '6',
      nome: 'Ética e Termos',
      titulo: 'Ética e regularidade · Termo final',
      sub: 'Leia e marque as declarações. Elas ficam gravadas com data, hora e versão.',
      secoes: [
        sec('PARTE 1 · DECLARAÇÕES OBRIGATÓRIAS', 'Marque cada declaração como responsável legal.', [
          f('aceite_termos_rede', 'Li e aceito os termos da Rede Love Sale', 'aceite', {
            span: 3,
            html: LS.termos.rotulo('Li e aceito os termos da Rede Love Sale', 'administradoras', 'rede')
          }),
          f('decl_regulares', 'A empresa (CRECI jurídico) e o responsável (CRECI físico) estão regulares · Sim, declaro', 'aceite', { span: 3 }),
          f('decl_sem_processo', 'Não temos processo ético ativo no CRECI · Sim, declaro', 'aceite', { span: 3 }),
          f('decl_prestacao', 'Faço prestação de contas mensal ao proprietário · Sim, declaro', 'aceite', { span: 3 }),
          f('decl_nao_abordar', 'Não irei em hipótese nenhuma abordar os clientes dos corretores da rede para outros negócios sem o corretor captador · Sim, declaro', 'aceite', { span: 3 }),
          f('decl_decisao', 'A decisão de administrar o imóvel será inteiramente de responsabilidade da minha administradora · Sim, declaro', 'aceite', { span: 3 }),
          f('decl_parceria', 'Aceito o termo de parceria da Rede Love Sale (assinatura digital), sem qualquer vínculo empregatício · Sim, declaro', 'aceite', {
            span: 3,
            html: LS.termos.rotulo(
              'Aceito o termo de parceria da Rede Love Sale (assinatura digital), sem qualquer vínculo empregatício · Sim, declaro',
              'administradoras',
              'parceria'
            )
          })
        ]),
        sec('PARTE 2 · TERMO DE DECLARAÇÃO FINAL', 'Leia o termo com atenção antes de assinar.', [
          f('termo_final', 'Li e concordo com todos os termos e declarações acima', 'admiTermoFinal', { span: 3 })
        ])
      ]
    }
  ];

  // Cadastros aprovados na 1ª etapa antes do fluxo único (18/12/2026) ainda não têm estes dados, que eram do perfil antigo:
  // no perfil deles entra o bloco "Dados complementares" antes de Documentos e Termo. Mesmos campos das etapas 2 a 4.
  const IDS_COMPLEMENTO = ['sede_cep', 'sede_logradouro', 'sede_numero', 'sede_bairro', 'sede_cidade', 'sede_uf', 'telefone_fixo', 'site',
    'pessoas', 'pessoas_obs', 'qtd_residenciais', 'qtd_comerciais', 'servicos', 'servico_outro', 'prazo_resposta', 'dias_atendimento', 'horario_atendimento', 'horarios'];
  const complemento = {
    slug: 'complemento',
    codigo: 'C05',
    bloco: '5',
    nome: 'Dados complementares',
    titulo: 'Dados complementares da administradora',
    sub: 'Sede, contatos, carteira, serviços e atendimento.',
    secoes: etapas
      .flatMap(e => e.secoes)
      .map(secao => ({ ...secao, campos: secao.campos.filter(campo => IDS_COMPLEMENTO.includes(campo.id)) }))
      .filter(secao => secao.campos.length)
      .map((secao, i) => ({ ...secao, titulo: 'PARTE ' + (i + 1) + ' · ' + secao.titulo.replace(/^PARTE \d+ · /, '') }))
  };

  // Texto do Termo 4 (variáveis entre colchetes preenchidas com os dados do cadastro).
  const TERMO_FINAL =
    'Declaro, como representante legal da [razao_social], CNPJ [cnpj], que todas as informações e documentos enviados nos cadastros da Rede Love Sale ' +
    'são verdadeiros, completos e atualizados, e que respondo de forma única e exclusiva por eles, inclusive civil e criminalmente, ' +
    'comprometendo-me a comunicar qualquer alteração em até 5 dias.';

  // Termos catalogados no Controle de Termos (17/12/2026). LGPD, Rede e Parceria ainda não tinham texto no módulo:
  // os resumos abaixo são fictícios, só para a prévia, e devem ser trocados pelo texto oficial no Controle de Termos.
  const textoFicticio = linhas => [...linhas, 'Texto fictício para demonstração da prévia.'].join('\n\n');
  LS.termos.registrar('administradoras', 'lgpd', {
    titulo: 'Política de privacidade (LGPD)',
    texto: textoFicticio([
      'POLÍTICA DE PRIVACIDADE (LGPD)',
      'A Rede Love Sale usa os dados da administradora e do responsável só para o cadastro e os serviços da rede, conforme a Lei Geral de Proteção de Dados.'
    ])
  });
  LS.termos.registrar('administradoras', 'rede', {
    titulo: 'Termos da Rede Love Sale',
    texto: textoFicticio([
      'TERMOS DA REDE LOVE SALE',
      'A administradora atua na rede com ética, mantém os dados e os documentos atualizados e respeita os clientes dos corretores da rede.'
    ])
  });
  LS.termos.registrar('administradoras', 'parceria', {
    titulo: 'Termo de parceria da Rede Love Sale',
    texto: textoFicticio([
      'TERMO DE PARCERIA DA REDE LOVE SALE',
      'A parceria é assinada digitalmente e não cria vínculo empregatício, societário ou de subordinação com a Rede Love Sale.'
    ])
  });
  LS.termos.registrar('administradoras', 'final', { titulo: 'Termo de declaração final', texto: TERMO_FINAL });

  // Termos gravados em log (data, hora, IP simulado e versão).
  const TERMOS = Object.freeze({
    'Termo 1': { campo: 'aceite_lgpd', nome: 'Política de privacidade (LGPD)', versao: 'v1' },
    'Termo 2': { campo: 'aceite_termos_rede', nome: 'Termos da Rede Love Sale', versao: 'v1' },
    'Termo 3': { campo: 'decl_regulares', nome: 'Declarações de ética e regularidade', versao: 'v1' },
    'Termo 4': { campo: 'termo_final', nome: 'Termo de declaração final', versao: 'v1' },
    'Termo 5': { campo: 'decl_parceria', nome: 'Termo de parceria da Rede Love Sale', versao: 'v1' },
    'Autorização': { campo: 'autoriza_consulta', nome: 'Autorização de consulta do CRECI e do CNPJ', versao: 'v1' }
  });

  // ---------- C11 · Verificação do CRECI e do CNPJ (ADM, senha master) ----------
  const verificacao = [
    sec('PARTE 1 · REGISTROS CONSULTADOS', 'Consulte nos sites oficiais e marque a situação encontrada.', [
      chips('v_creci_j', 'Situação do CRECI jurídico', SITUACAO_CRECI, { span: 3 }),
      chips('v_creci_fisico', 'Situação do CRECI físico do responsável', SITUACAO_CRECI, { span: 3 }),
      chips('v_cnpj', 'Situação do CNPJ (Receita Federal)', SITUACAO_CNPJ, { span: 3 }),
      f('v_atividade', 'A atividade do CNPJ é de administração de imóveis?', 'bool', { span: 3 })
    ]),
    sec('PARTE 2 · COMPROVANTE E REVALIDAÇÃO', 'Anexe o print da consulta e escolha a periodicidade.', [
      f('v_print', 'Print da consulta', 'upload', { span: 3 }),
      chips('v_periodicidade', 'Periodicidade da próxima revalidação', PERIODICIDADES, { span: 3, dica: 'Padrão: 3 meses.' })
    ])
  ];

  // ---------- C12 · Renovação do prestador (ADM) ----------
  const renovacao = [
    chips('r_decisao', 'O que a ADM decide?', DECISOES_RENOVACAO, { span: 3 }),
    f('r_quantidade', 'Meses (opção 1) ou dias de bloqueio (opção 2)', 'texto', {
      mask: 'num',
      se: d => /^[12] /.test(d.r_decisao || ''),
      valida: v => (+v > 0 ? '' : 'Informe um número maior que zero.')
    }),
    f('r_motivo', 'Motivos do desligamento (até 5 linhas)', 'area', {
      span: 3,
      linhas: 5,
      se: d => /^3 /.test(d.r_decisao || '')
    })
  ];

  // ---------- Diretório e Reportar Problema (corretores) ----------
  const FILTROS_DIRETORIO = Object.freeze({
    cidade: { rotulo: 'Cidade', opcoes: CIDADES },
    servico: { rotulo: 'Serviço', opcoes: SERVICOS.filter(s => s !== 'Outro') },
    operacao: { rotulo: 'Tipo de operação', opcoes: OPERACOES },
    repasse: { rotulo: 'Repasse pela indicação', opcoes: ['Sim', 'Não'] }
  });
  const reporte = [
    f('rp_texto', 'O que aconteceu?', 'area', { span: 3, linhas: 4, ph: 'Descreva o problema. Só a ADM Love Sale lê este relato.' })
  ];

  // ---------- Mensagens do módulo (códigos oficiais AI-xx) ----------
  const MENSAGENS = LS.mensagensPadrao.catalogar('administradoras', [
    { id: 'AI-13', para: 'ADM', tag: 'CADASTRO', titulo: 'Nova indicação de administradora',
      quando: 'Corretor envia o C01 (Indicar Administradora).',
      texto: '[nome_indicador] indicou a administradora *[nome_fantasia]* ([codigo]), de [cidade], WhatsApp [whatsapp_indicada].\n\n' +
        'Ações: Enviar link, Falar no Zap ou Arquivar.' },
    { id: 'AI-00', para: 'usuario', tag: 'CADASTRO', titulo: 'Convite para parceria',
      quando: 'ADM envia o convite a partir da indicação.',
      texto: 'Olá, *[nome_fantasia]*! A Rede Love Sale convida a sua administradora para ser parceira na Baixada Santista e no litoral de SP.\n\n' +
        'Faça o cadastro pelo link: [link_convite]' },
    { id: 'AI-01', para: 'usuario', tag: 'CADASTRO', titulo: 'Boas-vindas',
      quando: 'Responsável cria a conta pelo convite.',
      texto: 'Seja bem-vindo(a), [nome_responsavel]! A Rede Love Sale indica imóveis de locação para a sua administradora. ' +
        'A decisão de alugar e administrar cada imóvel é inteiramente da sua administradora, depois da sua própria análise de crédito.\n\n' +
        'Continue o cadastro: [link_cadastro]' },
    { id: 'AI-02', para: 'usuario', tag: 'CADASTRO', titulo: 'Cadastro recebido',
      quando: 'Responsável envia o cadastro completo (C02 a C04 e perfil 5.1 a 5.6).',
      texto: 'Recebemos o cadastro da *[nome_fantasia]* ([codigo]). A equipe Love Sale vai conferir o CRECI-J, o CRECI físico e o CNPJ.\n\n' +
        'Muito obrigado - Adm' },
    { id: 'AI-04', para: 'usuario', tag: 'CADASTRO', titulo: 'Falta informações',
      quando: 'ADM pede complemento no cadastro ou aponta erro nos documentos.',
      texto: 'Precisamos de mais informações no cadastro [codigo]:\n[itens_faltando]\n\nComplete pelo link: [link_cadastro]' },
    { id: 'AI-05', para: 'usuario', tag: 'AVISOS', titulo: 'Cadastro recusado',
      quando: 'ADM recusa o cadastro.',
      texto: 'O cadastro [codigo] da *[nome_fantasia]* não foi aprovado. Pendências: [motivo]\n\n' +
        'Em caso de dúvida, fale com a ADM pelo WhatsApp [whatsapp_adm].' },
    { id: 'AI-06', para: 'usuario', tag: 'CADASTRO', titulo: 'Aprovada na primeira etapa',
      quando: 'Só para cadastros antigos enviados sem o perfil: ADM aprova a primeira etapa (Você foi aprovado).',
      texto: 'Parabéns! A *[nome_fantasia]* foi aprovada na primeira etapa. Complete o perfil (5.1 a 5.6) para entrar no Diretório.',
      botao: 'QUERO CONTINUAR MEU CADASTRO AGORA' },
    { id: 'AI-08', para: 'usuario', tag: 'AVISOS', titulo: 'Perfil incompleto',
      quando: 'Lembrete diário às 12 h, por 5 dias, enquanto o perfil não chega a 100%.',
      texto: 'O perfil da *[nome_fantasia]* está [percentual]% completo. Termine pelo link: [link_perfil]' },
    { id: 'AI-09', para: 'ADM', tag: 'AVISOS', titulo: 'Perfil não completado em 5 dias',
      quando: '5 dias depois da aprovação da primeira etapa sem perfil 100%.',
      texto: 'A administradora *[nome_fantasia]* ([codigo]) não completou o perfil em 5 dias ([percentual]%).\n\n' +
        'Ações: Falar no Zap, Dar mais 5 dias ou Arquivar cadastro.' },
    { id: 'AI-10', para: 'ADM', tag: 'CADASTRO', titulo: 'Perfil 100% · habilitar administradora',
      quando: 'Responsável assina o termo final com o perfil 100%.',
      texto: 'A administradora *[nome_fantasia]* ([codigo]) completou o perfil e assinou os termos.\n\n' +
        'Ações: Ver perfil completo ou Quero aprovar essa administradora.' },
    { id: 'AI-11', para: 'usuario', tag: 'CADASTRO', titulo: 'Administradora ativa na rede',
      quando: 'ADM libera a administradora (ATIVA).',
      texto: 'A *[nome_fantasia]* está ATIVA na Rede Love Sale e já aparece no Diretório de Administradoras. ' +
        'Você vai receber indicações de locação dos corretores da rede.' },
    { id: 'AI-20', para: 'ADM', tag: 'AVISOS', titulo: 'Suspensão automática',
      quando: 'Conferência encontra registro irregular de administradora já ativa.',
      texto: 'A administradora *[nome_fantasia]* ([codigo]) foi suspensa automaticamente por irregularidade em [documento] ' +
        '([situacao]) na conferência de [data]. Ela saiu do Diretório.' },
    { id: 'AI-12', para: 'ADM', tag: 'AVISOS', titulo: 'Prazo da administradora expirado',
      quando: 'Prazo de revalidação vencido (padrão: a cada 3 meses).',
      texto: 'O prazo da administradora *[nome_fantasia]* ([codigo]) venceu em [prazo].\n\n' +
        'Ações: Liberar por mais meses, Bloquear por dias ou Desligar da rede.' }
  ]);

  // Mensagem na tela (sem código AI): indicação ou CNPJ já existente na rede.
  const DUPLICIDADE =
    'Olá! Esta administradora já está cadastrada na rede. Encontramos o CNPJ [cnpj] com o nome [nome_fantasia]. ' +
    'Indicada por: [indicador]. Att. Equipe Love Sale.';

  // Tutorial do módulo: somente os itens 2 e 3 (anotação do Armando). Editável pela ADM no coração.
  const TUTORIAL = [
    { titulo: 'Vantagens em ser parceiro', itens: [
      'Receber indicações de imóveis de locação dos corretores da Rede Love Sale na Baixada Santista e no litoral de SP.',
      'Aparecer no Diretório de Administradoras, consultado pelos corretores por cidade, serviço, tipo de operação e repasse.',
      'Decidir com autonomia: alugar e administrar cada imóvel é decisão 100% da administradora, depois da própria análise de crédito.',
      'Parceria sem vínculo empregatício, com regras claras de ética e proteção ao corretor captador.'
    ] },
    { titulo: 'Como funciona passo a passo', itens: [
      '1. Um corretor indica a administradora ou a ADM envia o convite.',
      '2. O responsável cria a conta e preenche o cadastro completo de uma vez: responsável, administradora, condições e perfil (5.1 a 5.6), com os 8 documentos e os termos.',
      '3. A ADM confere o CRECI-J, o CRECI físico e o CNPJ e aprova os registros.',
      '4. A ADM confere os 8 documentos. Se algum tiver erro, a administradora troca o arquivo no perfil e assina de novo.',
      '5. Com tudo conferido, a ADM libera: a administradora fica ATIVA no Diretório.',
      '6. A cada 3 meses (ou na periodicidade escolhida) a ADM revalida os registros. Irregularidade gera suspensão automática.'
    ] }
  ];

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '🏢', txt: 'Minha empresa', secao: 'administradora' },
    { ico: '📍', txt: 'Atuação e carteira', secao: 'atuacao' },
    { ico: '🧰', txt: 'Meus serviços', secao: 'servicos' },
    { ico: '🤝', txt: 'Condições', secao: 'condicoes' },
    { ico: '📑', txt: 'Meus docs', secao: 'documentos' },
    { ico: '📜', txt: 'Termos e ética', secao: 'etica' },
    { ico: '🕘', txt: 'Histórico', v: 'acompanhamento' }
  ]);
  window.AdministradorasDados = Object.freeze({
    ATALHOS,
    ST,
    STATUS,
    CIDADES,
    OPERACOES,
    SERVICOS,
    PERIODICIDADES,
    DECISOES_RENOVACAO,
    indicacao,
    etapas,
    aceitesEnvio,
    perfil,
    complemento,
    TERMO_FINAL,
    TERMOS,
    verificacao,
    renovacao,
    FILTROS_DIRETORIO,
    reporte,
    MENSAGENS,
    DUPLICIDADE,
    TUTORIAL
  });
})();
