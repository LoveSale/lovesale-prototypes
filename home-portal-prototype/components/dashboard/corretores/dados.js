/* Corretores · especificação do cadastro v5 (docs/modulos/corretores.md · MODULO_CORRETORES_v5 + funcionalidades preservadas).
   9 etapas preenchidas de uma vez (padrão de 17/12/2026): básico (com aceite LGPD e autorização SPC/CRECI) e 8 etapas do perfil.
   Só descreve o módulo: etapas, campos, listas fechadas, 10 status oficiais (+ INATIVO preservado), mensagens CR-01 a CR-26,
   coração do fundador, termos e tutorial. O desenho vem do kit; as regras ficam em lib/api/corretores.js. */
window.CorretoresDados = (() => {
  'use strict';
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const etapa = (slug, nome, titulo, sub, secoes, extra = {}) => ({
    slug,
    nome,
    titulo,
    sub,
    ...extra,
    secoes: secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }))
  });

  // ---------- listas fechadas (amostras do protótipo; no sistema real vêm das tabelas auxiliares) ----------
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  // Bairros por cidade (amostra realista para o chip "até 5 bairros").
  const BAIRROS_CIDADE = {
    Santos: ['Gonzaga', 'Boqueirão', 'Embaré', 'Aparecida', 'Ponta da Praia', 'Pompéia', 'José Menino', 'Vila Mathias', 'Campo Grande', 'Centro'],
    'São Vicente': ['Itararé', 'Gonzaguinha', 'Centro', 'Vila Valença', 'Japuí', 'Parque Bitaru'],
    Guarujá: ['Pitangueiras', 'Enseada', 'Astúrias', 'Tombo', 'Vicente de Carvalho', 'Jardim Las Palmas'],
    'Praia Grande': ['Boqueirão', 'Guilhermina', 'Aviação', 'Tupi', 'Ocian', 'Canto do Forte'],
    Cubatão: ['Centro', 'Vila Nova', 'Jardim Casqueiro', 'Vila Paulista', 'Parque São Luís'],
    Bertioga: ['Riviera de São Lourenço', 'Centro', 'Indaiá', 'Maitinga', 'Boracéia'],
    Mongaguá: ['Centro', 'Agenor de Campos', 'Vera Cruz', 'Itaóca', 'Jardim Praia Grande'],
    Itanhaém: ['Centro', 'Cibratel', 'Suarão', 'Belas Artes', 'Gaivota'],
    Peruíbe: ['Centro', 'Stella Maris', 'Ruínas', 'Oásis', 'Jardim Ribamar'],
    Caraguatatuba: ['Centro', 'Martim de Sá', 'Indaiá', 'Massaguaçu', 'Porto Novo'],
    Ilhabela: ['Vila', 'Perequê', 'Itaquanduba', 'Barra Velha', 'Saco da Capela'],
    'São Sebastião': ['Centro', 'Maresias', 'Juquehy', 'Boiçucanga', 'Topolândia'],
    Ubatuba: ['Centro', 'Itaguá', 'Perequê-Açu', 'Toninhas', 'Lagoinha'],
    Cananéia: ['Centro', 'Retiro das Caravelas', 'Carijo', 'Acaraú'],
    Iguape: ['Centro', 'Rocio', 'Jardim Silvia', 'Barra do Ribeira'],
    'Ilha Comprida': ['Balneário Meu Recanto', 'Balneário Ilha Comprida', 'Boqueirão Sul', 'Pedrinhas'],
    'São Paulo': ['Moema', 'Pinheiros', 'Vila Mariana', 'Tatuapé', 'Santana', 'Perdizes', 'Itaim Bibi', 'Butantã'],
    Campinas: ['Cambuí', 'Taquaral', 'Barão Geraldo', 'Centro', 'Guanabara', 'Nova Campinas'],
    'Rio de Janeiro': ['Copacabana', 'Tijuca', 'Barra da Tijuca', 'Botafogo', 'Méier', 'Recreio'],
    Niterói: ['Icaraí', 'Santa Rosa', 'Ingá', 'São Francisco', 'Centro'],
    'Angra dos Reis': ['Centro', 'Praia do Anil', 'Frade', 'Japuíba'],
    'Cabo Frio': ['Centro', 'Braga', 'Passagem', 'Peró', 'Palmeiras'],
    'Belo Horizonte': ['Savassi', 'Lourdes', 'Pampulha', 'Buritis', 'Funcionários', 'Sion'],
    'Juiz de Fora': ['Centro', 'São Mateus', 'Cascatinha', 'Granbery'],
    Uberlândia: ['Centro', 'Santa Mônica', 'Tibery', 'Jardim Karaíba'],
    Curitiba: ['Batel', 'Água Verde', 'Bigorrilho', 'Cabral', 'Portão', 'Centro'],
    Londrina: ['Centro', 'Gleba Palhano', 'Jardim Higienópolis', 'Vila Brasil'],
    Matinhos: ['Centro', 'Caiobá', 'Praia Mansa', 'Flórida'],
    Florianópolis: ['Centro', 'Trindade', 'Jurerê', 'Lagoa da Conceição', 'Campeche'],
    'Balneário Camboriú': ['Centro', 'Pioneiros', 'Barra Sul', 'Nações', 'Praia dos Amores'],
    Itajaí: ['Centro', 'Fazenda', 'Praia Brava', 'São João', 'Cabeçudas']
  };
  const CIDADES_UF = {
    SP: [
      'Santos',
      'São Vicente',
      'Guarujá',
      'Praia Grande',
      'Cubatão',
      'Bertioga',
      'Mongaguá',
      'Itanhaém',
      'Peruíbe',
      'Caraguatatuba',
      'Ilhabela',
      'São Sebastião',
      'Ubatuba',
      'Cananéia',
      'Iguape',
      'Ilha Comprida',
      'São Paulo',
      'Campinas'
    ],
    RJ: ['Rio de Janeiro', 'Niterói', 'Angra dos Reis', 'Cabo Frio'],
    MG: ['Belo Horizonte', 'Juiz de Fora', 'Uberlândia'],
    PR: ['Curitiba', 'Londrina', 'Matinhos'],
    SC: ['Florianópolis', 'Balneário Camboriú', 'Itajaí']
  };
  const cidadesDoEstado = uf => (window.LS_MUNICIPIOS || {})[uf] || [];
  const bairrosDaCidade = c => BAIRROS_CIDADE[c] || [];
  // Até 3 cidades: a 1ª usa os nomes de sempre; a 2ª e a 3ª ganham o sufixo _2 e _3 e só aparecem após a pergunta anterior.
  const sufixoCidade = n => (n === 1 ? '' : '_' + n);
  const cidadeCompleta = (d, n) => {
    const s = sufixoCidade(n);
    return !!d['cidade_desejada' + s] && (!!d['todos_bairros' + s] || (d['bairros_desejados' + s] || []).length > 0);
  };
  const cidadeAtiva = (d, n) => n === 1 || (d['mais_cidade_' + n] === 'Sim' && cidadeAtiva(d, n - 1) && cidadeCompleta(d, n - 1));
  const blocoCidade = n => {
    const s = sufixoCidade(n);
    const ativa = d => cidadeAtiva(d, n);
    const itens = [];
    if (n > 1) {
      itens.push(
        F('mais_cidade_' + n, 'Deseja adicionar uma nova cidade?', 'chips', {
          opcoes: ['Sim', 'Não'],
          span: 3,
          req: false,
          redesenhar: true,
          se: d => cidadeAtiva(d, n - 1) && cidadeCompleta(d, n - 1)
        })
      );
    }
    itens.push(
      F('estado_desejado' + s, n > 1 ? 'Estado da cidade ' + n : 'Estado de atuação', 'select', { opcoes: UFS, redesenhar: true, se: ativa }),
      F('cidade_desejada' + s, n > 1 ? 'Cidade ' + n : 'Cidade de atuação', 'select', {
        span: 2,
        redesenhar: true,
        opcoesDe: d => cidadesDoEstado(d['estado_desejado' + s]),
        se: d => ativa(d) && !!d['estado_desejado' + s]
      }),
      F('bairro_add' + s, 'Bairro', 'select', {
        req: false,
        resumo: false,
        opcoesDe: d => bairrosDaCidade(d['cidade_desejada' + s]).filter(b => !(d['bairros_desejados' + s] || []).includes(b)),
        se: d => ativa(d) && !!bairrosDaCidade(d['cidade_desejada' + s]).length && !d['todos_bairros' + s]
      }),
      F('bairro_add' + s, 'Bairro', 'texto', {
        req: false,
        resumo: false,
        se: d => ativa(d) && !!d['cidade_desejada' + s] && !bairrosDaCidade(d['cidade_desejada' + s]).length && !d['todos_bairros' + s]
      }),
      F('bairros_desejados' + s, 'Bairros de atuação', 'bairros-cr', {
        max: 5,
        se: d => ativa(d) && !!d['cidade_desejada' + s]
      })
    );
    return itens;
  };
  // Bancos com código COMPE (etapa de Bancários).
  const BANCOS = [
    '001 · Banco do Brasil',
    '104 · Caixa Econômica Federal',
    '341 · Itaú Unibanco',
    '237 · Bradesco',
    '033 · Santander',
    '260 · Nubank',
    '077 · Banco Inter',
    '336 · C6 Bank',
    '756 · Sicoob',
    '748 · Sicredi'
  ];
  const ESTADO_CIVIL = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];
  // "Convite / Indicação da rede" é a opção que o ?ref= marca sozinho (ROLES-E-INTEGRACOES §3.4).
  const ORIGENS = ['Instagram', 'Facebook', 'Google', 'Convite / Indicação da rede', 'Outro'];
  const TIPOS_TRABALHO = ['Autônomo, trabalho em casa', 'Trabalho em imobiliária atualmente'];
  const IMOBILIARIA = 'Trabalho em imobiliária atualmente';
  const FUNCOES = ['Somente captador de imóveis', 'Faço captações e vendas'];
  const VEICULOS = ['Automóvel', 'Moto', 'Não tenho no momento', 'Outros'];
  const CURSOS_IMOB = ['TTI', 'CNAI', 'Gestão imobiliária', 'Direito imobiliário', 'Outros'];
  const IDIOMAS = ['Português', 'Espanhol', 'Inglês', 'Outro'];
  const CONHECIMENTOS = [
    'Compra e venda residencial',
    'Compra e venda comercial',
    'Terrenos p/ construção',
    'Repasse de financiamento',
    'Locações residenciais',
    'Locações comerciais',
    'Consórcio',
    'Leilões extrajudiciais de bancos',
    'Leilões judiciais',
    'Lançamentos',
    'Regularização documental',
    'Outros'
  ];
  // Preservado por decisão do Roberto (match com Locatários e Investidores): até 3, a 4ª é bloqueada pelo kit.
  const ESPECIALIDADES = [
    'Residencial',
    'Comercial',
    'Industrial',
    'Rural',
    'Lançamentos',
    'Alto padrão',
    'Investimento',
    'Locação',
    'Temporada',
    'Terrenos',
    'Apartamento em condomínio',
    'Leilões de imóveis'
  ];
  const FILTROS_ESPEC = ['Coberturas', 'Frente ao mar', 'Alto padrão', 'Casas'];
  const COMPETENCIAS = [
    'Captação de novos imóveis',
    'Negociação e fechamento',
    'Análise de documentos p/ financiamento',
    'Marketing digital p/ anúncios',
    'Atendimento/Pós-venda',
    'Avaliação/Foto/Vídeo',
    'Outros'
  ];
  const COMUNICACAO = ['Zap', 'Telefone', 'E-mail', 'Redes sociais'];
  const largura = d => (String(d.email || '').length > 70 ? 3 : String(d.email || '').length > 28 ? 2 : 1);
  const temPJ = d => !!String(d.creci_pj_numero || '').trim();

  // ---------- termo de uso dos dados (LGPD · aceite do Básico) ----------
  const TERMO = {
    versao: 'v2 · 05/12/2026',
    titulo: 'Termo de uso dos dados · Rede Love Sale',
    itens: [
      'As informações do meu cadastro de corretor serão usadas somente pela Rede Love Sale.',
      'Os dados servem para o meu cadastro, a verificação do CPF e do CRECI, o vínculo com o líder, o contato e as comissões.',
      'A consulta do meu CPF no SPC/Serasa é feita por um correspondente bancário verificado da rede, só com a minha autorização.',
      'A Rede Love Sale não vende, não aluga e não repassa meus dados a terceiros.',
      'Meus dados são tratados conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).',
      'Posso pedir a correção ou a exclusão dos meus dados pelo suporte da Love Sale.'
    ]
  };
  // Termo da rede (aceite da última etapa). Contratos digitais da Seção 13 do PDF ficam para o módulo de termos (pendência 4 do doc).
  const TERMO_REDE = {
    versao: 'v1 · 05/12/2026',
    titulo: 'Termos de participação · Rede Love Sale',
    itens: [
      'Vou atuar na Rede Love Sale com ética, respeitando os clientes, os colegas corretores e o meu líder de equipe.',
      'As oportunidades da rede são compartilhadas: não vou desviar clientes ou imóveis recebidos pela rede.',
      'Vou manter os meus dados, o meu CRECI e os meus documentos sempre atualizados.',
      'As regras de comissão e os contratos de parceria serão apresentados pela Love Sale antes de cada negócio.',
      'Sei que a ADM confere os meus documentos antes de liberar o início dos trabalhos.'
    ]
  };
  // Termos com "· VER TERMO" (16/12/2026): registrados no kit e catalogados no Controle de Termos.
  const textoTermo = t => () => t.titulo + '\n\n' + t.itens.map((x, i) => i + 1 + '. ' + x).join('\n');
  LS.termos.registrar('corretores', 'dados', { titulo: TERMO.titulo, texto: textoTermo(TERMO) });
  LS.termos.registrar('corretores', 'rede', { titulo: TERMO_REDE.titulo, texto: textoTermo(TERMO_REDE) });

  // ---------- os 9 cadastros ----------
  const etapas = [
    etapa('basico', 'Básico', 'Cadastro Love Sale', 'Seus dados, CRECI, área de atuação e autorizações. A ADM verifica CPF e CRECI antes da aprovação.', [
      sec('SEUS DADOS', 'Preencha como está no seu documento.', [
        F('nome_completo', 'Nome completo', 'texto', { span: 2 }),
        F('cpf', 'CPF', 'texto', { mask: 'cpf' }),
        F('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
        F('whatsapp', 'WhatsApp com DDD', 'texto', { mask: 'tel' }),
        F('email', 'E-mail', 'email', { travado: true, semQuebra: true, span: largura }),
        F('estado_civil', 'Estado civil', 'select', { opcoes: ESTADO_CIVIL, req: false })
      ]),
      // Endereço preservado da v2: a promoção a Líder reaproveita estes dados (ROLES-E-INTEGRACOES §3.1). Dá cidade* e estado*.
      sec('ENDEREÇO', 'Digite o CEP: o endereço é preenchido sozinho. Confira e informe o número.', [
        F('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: { logradouro: 'endereco' } }),
        F('endereco', 'Endereço (rua ou avenida)', 'texto', { span: 2 }),
        F('numero', 'Número', 'texto', { mask: 'num' }),
        F('complemento', 'Complemento', 'texto', { req: false }),
        F('bairro', 'Bairro'),
        F('cidade', 'Cidade'),
        F('estado', 'Estado', 'select', { opcoes: UFS })
      ]),
      sec('CRECI', 'Informe o seu CRECI físico. O CRECI jurídico é opcional.', [
        F('creci_pf_numero', 'CRECI físico (número)', 'texto', { mask: 'creci' }),
        F('creci_pf_uf', 'UF do CRECI físico', 'select', { opcoes: UFS }),
        F('creci_pj_numero', 'CRECI jurídico (número)', 'texto', { mask: 'creci', req: false, redesenhar: true }),
        F('creci_pj_uf', 'UF do CRECI jurídico', 'select', { opcoes: UFS, se: temPJ })
      ]),
      sec('ONDE QUERO ATUAR', 'Escolha a cidade e até 5 bairros. Depois, se quiser, adicione outra cidade (até 3 no total).', [
        ...blocoCidade(1),
        ...blocoCidade(2),
        ...blocoCidade(3)
      ]),
      sec('COMO NOS CONHECEU E AUTORIZAÇÕES', '', [
        // Entrada aberta ou por convite (?ref=LID/CRT/ADM): o kit trava "Convite / Indicação da rede" + só o código de quem indicou.
        ...LS.convite.campos({ id: 'origem', opcoes: ORIGENS, modulo: 'corretores' }).map(campo =>
          campo.id === 'indicador_codigo' ? { ...campo, se: d => !!d.indicador_codigo, travado: true } : campo),
        F('indicador_nome', 'Nome de quem indicou você', 'texto', {
          span: 2,
          req: false,
          se: d => !d.origem_ref && d.origem === LS.convite.ORIGEM
        }),
        F('aceite_lgpd', 'Li e aceito o termo de uso dos meus dados pela Rede Love Sale (LGPD).', 'aceite', {
          span: 3,
          html: LS.termos.rotulo('Li e aceito o termo de uso dos meus dados pela Rede Love Sale (LGPD)', 'corretores', 'dados', { act: 'cr-termo' })
        }),
        // Correção LGPD aprovada pelo Roberto: a autorização vem no Básico, antes de qualquer envio de CPF ao correspondente.
        F('autoriza_consulta_cpf_creci', 'Autorizo consultar meu CPF no SPC/Serasa e meu CRECI no conselho regional.', 'aceite', {
          span: 3,
          html:
            'Autorizo a Rede Love Sale a consultar meu CPF no SPC/Serasa (por um correspondente bancário verificado) e meu CRECI ' +
            'no conselho regional.'
        }),
        F('aceite_contato', 'Aceito receber contato da Love Sale pelo WhatsApp e por e-mail.', 'aceite', { span: 3, req: false })
      ])
    ]),
    etapa('profissional', 'Profissional', 'Dados profissionais', 'Conte como você atua hoje.', [
      sec('COMO VOCÊ TRABALHA', 'Escolha a opção que descreve o seu trabalho hoje.', [
        F('tipo_trabalho', 'Tipo de trabalho', 'chips', { opcoes: TIPOS_TRABALHO, span: 3 }),
        F('imobiliaria_nome', 'Nome da imobiliária', 'texto', { span: 2, se: d => d.tipo_trabalho === IMOBILIARIA }),
        F('imobiliaria_cnpj', 'CNPJ da imobiliária', 'texto', { mask: 'cnpj', req: false, se: d => d.tipo_trabalho === IMOBILIARIA }),
        F('imobiliaria_endereco', 'Endereço da imobiliária', 'texto', { span: 3, se: d => d.tipo_trabalho === IMOBILIARIA })
      ]),
      sec('EXPERIÊNCIA E FUNÇÃO', 'Informe o tempo de profissão e o que você faz.', [
        F('tempo_profissao', 'Tempo de profissão', 'texto', { mask: 'num', ph: 'Ex.: 6' }),
        F('tempo_unidade', 'Em', 'chips', { opcoes: ['Meses', 'Anos'] }),
        // "Líder de vendas" saiu de propósito: liderança vem do módulo Líderes / promoção pela ADM.
        F('funcao', 'Função', 'chips', { opcoes: FUNCOES, span: 3 }),
        F('tem_lider_atual', 'Tem líder de equipe atualmente?', 'bool'),
        F('veiculo', 'Veículo', 'chips', { opcoes: VEICULOS, span: 2 }),
        F('veiculo_outro', 'Qual veículo?', 'texto', { se: d => d.veiculo === 'Outros' })
      ])
    ]),
    etapa(
      'bancarios',
      'Bancários',
      'Dados bancários para comissões',
      'A conta que vai receber as suas comissões. Os dados ficam protegidos e mascarados.',
      [
        sec('CONTA PARA COMISSÕES', 'Informe a conta que vai receber as comissões.', [
          F('banco', 'Banco (código COMPE)', 'select', { opcoes: BANCOS, span: 2 }),
          F('agencia', 'Agência', 'texto', { mask: 'num', ph: '0000' }),
          F('conta', 'Conta com dígito', 'texto', { ph: '00000000-0' }),
          F('tipo_conta', 'Tipo de conta', 'chips', { opcoes: ['Poupança', 'Corrente'] }),
          F('favorecido', 'Nome do favorecido', 'texto', { span: 2 }),
          F('titular_tipo', 'Documento do titular', 'chips', { opcoes: ['CPF', 'CNPJ'] }),
          F('cpf_cnpj_titular', 'CPF ou CNPJ do titular', 'texto', {
            mask: d => (d.titular_tipo === 'CNPJ' ? 'cnpj' : 'cpf'),
            dica: 'Vem preenchido com o seu CPF.'
          }),
          F('pix', 'Chave Pix', 'texto', { req: false, span: 2, ph: 'CPF, e-mail, celular ou chave aleatória' })
        ])
      ],
      { aviso: 'CR-19' }
    ),
    etapa(
      'documentos',
      'Documentos',
      'Documentos anexos',
      'PDF, JPG ou PNG até 5 MB. Pode avançar sem todos, mas o perfil só chega a 100% com todos anexados.',
      [
        sec('DOCUMENTOS', 'Anexe ou fotografe os documentos. A ADM confere antes de liberar o início dos trabalhos.', [
          F('doc_cpf_cnh', 'CPF ou CNH', 'upload', { camera: true, req: false, docObrig: true }),
          F('doc_creci_pf', 'Carteira do CRECI físico', 'upload', { camera: true, req: false, docObrig: true }),
          F('doc_creci_pj', 'CRECI jurídico', 'upload', { camera: true, req: false, docObrig: temPJ, se: temPJ }),
          F('doc_comprovante_residencia', 'Comprovante de residência (menos de 3 meses)', 'upload', { camera: true, req: false, docObrig: true })
        ])
      ],
      { aviso: 'CR-20' }
    ),
    etapa(
      'formacao',
      'Formação',
      'Formação',
      'Sua formação, cursos e idiomas.',
      [
        sec('ESCOLARIDADE', 'Informe a sua formação.', [
          F('segundo_grau', 'Concluiu o 2º grau?', 'bool'),
          F('escola_nome', 'Nome da escola', 'texto', { span: 2, req: false, se: d => d.segundo_grau === 'Sim' }),
          F('faculdade_situacao', 'Faculdade', 'chips', { opcoes: ['Completa', 'Incompleta', 'Não cursou'], req: false, span: 2 }),
          F('faculdade_nome', 'Curso e faculdade', 'texto', { req: false, se: d => ['Completa', 'Incompleta'].includes(d.faculdade_situacao) }),
          F('pos_graduacao', 'Tem pós-graduação?', 'bool'),
          F('pos_tipo', 'Qual pós-graduação?', 'texto', { span: 2, req: false, se: d => d.pos_graduacao === 'Sim' })
        ]),
        sec('CURSOS E IDIOMAS', 'Marque os cursos imobiliários e os idiomas que você fala.', [
          F('cursos_imobiliarios', 'Cursos imobiliários', 'multi', { opcoes: CURSOS_IMOB, span: 3, req: false }),
          F('cursos_imob_outros', 'Quais outros cursos imobiliários?', 'texto', { span: 3, se: d => (d.cursos_imobiliarios || []).includes('Outros') }),
          F('outros_cursos', 'Outros cursos', 'area', { span: 3, linhas: 5, req: false }),
          F('idiomas', 'Idiomas', 'multi', { opcoes: IDIOMAS, span: 2 }),
          F('idioma_outro', 'Qual idioma?', 'texto', { se: d => (d.idiomas || []).includes('Outro') })
        ])
      ],
      { aviso: 'CR-21' }
    ),
    etapa(
      'conhecimentos',
      'Conhecimentos',
      'Conhecimentos e especialidades',
      'O que você conhece e as suas especialidades (até 3).',
      [
        sec('CONHECIMENTOS', 'Marque tudo o que você conhece.', [
          F('conhecimentos', 'Conhecimentos', 'multi', { opcoes: CONHECIMENTOS, span: 3 }),
          F('conhecimentos_outros', 'Quais outros conhecimentos?', 'texto', { span: 3, se: d => (d.conhecimentos || []).includes('Outros') })
        ]),
        sec('ESPECIALIDADES', 'Escolha até 3 especialidades. O filtro é opcional.', [
          F('especialidades', 'Especialidades', 'multi', { opcoes: ESPECIALIDADES, max: 3, span: 3 }),
          F('especialidade_filtro', 'Filtro da especialidade (opcional)', 'multi', { opcoes: FILTROS_ESPEC, span: 3, req: false })
        ])
      ],
      { aviso: 'CR-22' }
    ),
    etapa(
      'competencias',
      'Competências',
      'Competências técnicas',
      'Marque o que você faz bem.',
      [
        sec('COMPETÊNCIAS', 'Marque as suas competências técnicas.', [
          F('competencias', 'Competências técnicas', 'multi', { opcoes: COMPETENCIAS, span: 3 }),
          F('competencias_outros', 'Quais outras competências?', 'texto', { span: 3, se: d => (d.competencias || []).includes('Outros') })
        ])
      ],
      { aviso: 'CR-23' }
    ),
    etapa(
      'carteira',
      'Carteira',
      'Carteira atual de imóveis',
      'Quantos imóveis você tem captados hoje (números inteiros, 0 se não tiver).',
      [
        sec('CARTEIRA', 'Informe a quantidade de imóveis de cada tipo.', [
          F('carteira_resid_venda', 'Residenciais para venda', 'texto', { mask: 'num', ph: '0' }),
          F('carteira_resid_locacao', 'Residenciais para locação', 'texto', { mask: 'num', ph: '0' }),
          F('carteira_comerciais', 'Comerciais', 'texto', { mask: 'num', ph: '0' }),
          F('carteira_galpoes', 'Galpões', 'texto', { mask: 'num', ph: '0' }),
          F('carteira_terrenos', 'Terrenos', 'texto', { mask: 'num', ph: '0' }),
          F('carteira_observacoes', 'Observações sobre a carteira', 'area', { span: 3, linhas: 5, req: false }),
          // Pendência 4 do doc: a régua de comissão por carteira não foi definida por escrito (nada de percentuais inventados).
          F('carteira_info', '', 'info', {
            span: 3,
            texto: 'Quanto mais captações ativas na rede, maior pode ser a sua faixa de comissão. A régua oficial será informada pela Love Sale.'
          })
        ])
      ],
      { aviso: 'CR-24' }
    ),
    etapa(
      'disponibilidade',
      'Disponibilidade',
      'Comunicação, disponibilidade e aceite final',
      'Quando e como você atende. O aceite dos termos libera o ENVIAR CADASTRO.',
      [
        sec('DISPONIBILIDADE', 'Diga quantos dias por semana você trabalha.', [
          F('dias_semana', 'Dias de trabalho por semana', 'chips', { opcoes: ['1', '2', '3', '4', '5', '6', '7'], span: 3 }),
          F('trabalha_sabado', 'Trabalha aos sábados?', 'bool'),
          F('trabalha_domingo_feriado', 'Trabalha aos domingos e feriados?', 'bool', { span: 2 })
        ]),
        sec('COMUNICAÇÃO COM CLIENTES', 'Marque como você fala com os clientes.', [
          F('comunicacao_clientes', 'Comunicação com clientes', 'multi', { opcoes: COMUNICACAO, span: 3 })
        ]),
        sec('ACEITE FINAL', 'Leia e aceite os termos da rede para finalizar o perfil.', [
          F('aceite_termos_rede', 'Li e aceito os termos de participação da Rede Love Sale.', 'aceite', {
            span: 3,
            html: LS.termos.rotulo('Li e aceito os termos de participação da Rede Love Sale', 'corretores', 'rede', { act: 'cr-termo-rede' })
          })
        ])
      ],
      { aviso: 'CR-25' }
    )
  ];
  const PERFIL = etapas.slice(1).map(e => e.slug); // etapas 2 a 9
  const DOCS = ['doc_cpf_cnh', 'doc_creci_pf', 'doc_creci_pj', 'doc_comprovante_residencia'];
  const EXEMPLOS_ADM = {
    doc_cpf_cnh: 'rg_cpf.png',
    doc_creci_pf: 'carteira_creci.png',
    doc_creci_pj: 'carteira_creci.png',
    doc_comprovante_residencia: 'comprovante_residencia.png',
    spc: 'comprovante_spc.png',
    creci: 'consulta_creci.png'
  };
  const ESTACOES_ADM = [
    { v: 'basico', txt: 'Cadastros recebidos', guia: 'Envie CPF e CRECI.', coluna: 'Verificações', adm: true },
    { v: 'verificados', txt: 'Resultado SPC/CRECI', guia: 'Aprove o cadastro.', coluna: 'Verificações', adm: true },
    { v: 'lideranca', txt: 'Escolher liderança', guia: 'Defina quem vai liderar.', coluna: 'Convite', adm: true },
    { v: 'lider', txt: 'Aguardando líder', guia: 'Prazo de 48 h para aceite.', coluna: 'Liderança' },
    { v: 'perfil', txt: 'Preenchendo perfil', guia: 'Acompanhe o progresso.', coluna: 'Progresso' },
    { v: 'liberacao', txt: 'Conferir documentos', guia: 'Confira antes de liberar.', coluna: 'Documentos', adm: true },
    { v: 'atrasadas', txt: 'Atrasados', guia: 'Prazo estourado.', coluna: 'Atraso', adm: true }
  ];
  const STATUS_ADM = {
    convidado: 'A conta foi criada. O corretor ainda precisa enviar o cadastro.',
    pendente: 'O cadastro foi recebido. Envie o CPF e o CRECI para consulta.',
    verificacao: 'As consultas de SPC e CRECI estão em andamento.',
    verificado: 'As duas consultas foram respondidas. A ADM pode aprovar o cadastro.',
    escolher_lider: 'O cadastro foi aprovado. A ADM precisa escolher a liderança do corretor.',
    falta: 'O corretor precisa enviar a correção solicitada para retomar a análise.',
    recusado: 'A ADM recusou o cadastro. A decisão fica registrada na ficha.',
    aguardando_lider: 'O líder escolhido tem 48 h para aceitar o corretor na equipe.',
    aprovado: 'O corretor foi aprovado e está preenchendo o perfil.',
    completo: 'O perfil está completo. A liberação depende da conferência dos documentos.',
    ativo: 'O corretor está liberado para iniciar os trabalhos.',
    inativo: 'A ADM suspendeu o acesso deste corretor à rede.'
  };
  const BANCARIOS = ['banco', 'agencia', 'conta', 'tipo_conta', 'favorecido', 'titular_tipo', 'cpf_cnpj_titular', 'pix'];

  // ---------- os 10 status oficiais da v5 (+ INATIVO preservado da v2) ----------
  const status = (txt, cor) => ({ txt, cor });
  const ST = {
    convidado: status('CONVIDADO', 'cinza'),
    pendente: status('NOVO CORRETOR – PENDENTE', 'amarelo'),
    verificacao: status('EM VERIFICAÇÃO', 'amarelo'),
    verificado: status('VERIFICADO', 'azul'),
    falta: status('FALTA INFORMAÇÕES', 'vermelho'),
    recusado: status('RECUSADO', 'cinza'),
    escolher_lider: status('APROVADO – ESCOLHER LIDERANÇA', 'azul'),
    aguardando_lider: status('APROVADO – AGUARDANDO LÍDER', 'azul'),
    aprovado: status('APROVADO – PERFIL INCOMPLETO', 'azul'),
    completo: status('PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO', 'amarelo'),
    ativo: status('ATIVO', 'verde'),
    inativo: status('INATIVO', 'cinza')
  };
  // Vínculo de liderança na aprovação (ROLES-E-INTEGRACOES §4).
  const VINCULOS = {
    SUBALTERNO_LIDER: 'Corretor subalterno de um Líder (aceite em 48 h)',
    SUBALTERNO_REDE: 'Corretor subalterno da Rede Love Sale (Armando Ferrari Neto)',
    SEM_LIDER: 'Corretor sem líder no momento'
  };
  const REDE = { id: 'REDE', nome: 'Rede Love Sale (Armando Ferrari Neto)' };
  const RESULTADOS_CRECI = ['ATIVO', 'INATIVO', 'NÃO ENCONTRADO'];

  // ---------- mensagens CR-01 a CR-26 ----------
  // Variáveis entre colchetes. para: um destinatário ou vários. tela: aviso mostrado na tela (sem registro na linha do tempo).
  // Os textos seguem os títulos do PDF v5 destilados em docs/modulos/corretores.md (texto oficial a confirmar · HANDOFF).
  const M = (n, para, titulo, texto, tag, quando, extra = {}) => ({
    id: 'CR-' + String(n).padStart(2, '0'),
    para,
    titulo,
    texto: [].concat(texto).join('\n'),
    tag,
    quando,
    ...extra
  });
  const MENSAGENS = [
    M(
      1,
      'Corretor',
      'Boas-vindas à Rede Love Sale',
      ['Olá! Sua conta de corretor foi criada.', 'Preencha o cadastro completo para a equipe Love Sale verificar o seu CPF e o seu CRECI.'],
      'CADASTRO',
      'Conta criada: CONVIDADO'
    ),
    M(
      2,
      ['Corretor', 'ADM interna'],
      'Cadastro recebido',
      [
        'Recebemos o cadastro de [nome_corretor] ([cod_corretor]) · CRECI [creci] · [cidade_atuacao].',
        'A análise começa em até 24 horas. 👉 [link_grid]'
      ],
      'CADASTRO',
      'Cadastro enviado: NOVO CORRETOR – PENDENTE (Grid 1 da ADM)'
    ),
    M(
      3,
      'Correspondente',
      'Pedido de consulta SPC/Serasa',
      ['Novo pedido [pedido] da Rede Love Sale: consulta do CPF do corretor [cod_corretor].', 'Responda em até 4 horas na fila de consultas.'],
      'AVISOS',
      'ADM envia o CPF ao correspondente (Grid 2)'
    ),
    M(
      4,
      ['ADM interna', 'Correspondente'],
      'Lembrete · consulta SPC pendente',
      ['O pedido [pedido] (corretor [cod_corretor]) passou do prazo de 4 horas.', 'Lembrete [lembrete]: responda a consulta na fila.'],
      'AVISOS',
      'SPC sem resposta em 4 h e a cada 2 h'
    ),
    M(
      5,
      'ADM interna',
      'Resultado do CRECI',
      ['CRECI de [nome_corretor] ([cod_corretor]): [resultado_creci].', 'Confira no Grid 3 quando o SPC também voltar. 👉 [link_grid]'],
      'CADASTRO',
      'Resultado da verificação do CRECI'
    ),
    M(
      6,
      'ADM interna',
      'Verificações concluídas',
      ['SPC e CRECI de [nome_corretor] ([cod_corretor]) voltaram.', 'SPC: [resultado_spc] · CRECI: [resultado_creci]. Decida no Grid 3. 👉 [link_grid]'],
      'CADASTRO',
      'SPC e CRECI respondidos: VERIFICADO'
    ),
    M(
      7,
      'Corretor',
      'Falta informações no seu cadastro',
      ['[nome_corretor], a equipe Love Sale pediu uma correção:', '[o_que_falta]', 'Corrija e envie de novo pelo app.'],
      'CADASTRO',
      'ADM devolve: FALTA INFORMAÇÕES'
    ),
    M(
      8,
      'Corretor',
      'Cadastro não aprovado',
      ['[nome_corretor], o seu cadastro de corretor não foi aprovado.', 'Motivo: [motivo]', 'Em caso de dúvida, fale com o suporte Love Sale.'],
      'CADASTRO',
      'ADM recusa: RECUSADO'
    ),
    M(
      9,
      'Corretor',
      'Você foi aprovado!',
      ['Parabéns, [nome_corretor]! O seu cadastro foi aprovado.', 'Liderança: [lider].', '[proximo_passo]'],
      'CADASTRO',
      'Líder aceitou, ou ADM escolheu Rede Love Sale / sem líder: APROVADO – PERFIL INCOMPLETO'
    ),
    M(
      10,
      'Líder',
      'Novo corretor para aceitar (48 h)',
      [
        '[lider], a ADM encaminhou o corretor [nome_corretor] ([cod_corretor]) para a sua equipe.',
        'Bairros: [bairros]. Nota da ADM: [nota_adm]',
        'Aceite ou devolva em até 48 horas na Área do Líder.'
      ],
      'EQUIPE',
      'ADM escolhe SUBALTERNO_LIDER (Grid 5 do Líder)'
    ),
    M(
      11,
      'Rede',
      'Novo corretor na rede',
      ['[nome_corretor] ([cod_corretor]) entrou na Rede Love Sale · [cidade_atuacao].', 'Se tiver alguma observação, envie de forma sigilosa à ADM.'],
      'EQUIPE',
      'Mural da rede: novo corretor aprovado'
    ),
    M(
      12,
      'Corretor',
      'Continue o seu cadastro agora',
      ['[nome_corretor], o seu perfil está [percentual]% completo.', 'Complete as etapas restantes para começar a trabalhar na rede.'],
      'CADASTRO',
      'Logo depois da aprovação'
    ),
    M(
      13,
      'Corretor',
      'Lembrete diário · complete o seu perfil',
      ['[nome_corretor], o seu perfil está [percentual]% completo.', 'Falta: [blocos].'],
      'AVISOS',
      'Todo dia às 12 h por 5 dias; depois de 5 dias avisa também a ADM e o líder'
    ),
    M(
      14,
      ['ADM interna', 'Líder'],
      'Perfil 100% completo',
      ['O corretor [nome_corretor] ([cod_corretor]) completou o perfil.', 'A ADM confere os documentos e libera o início dos trabalhos (Grid 7). 👉 [link_grid]'],
      'CADASTRO',
      'Perfil 100% + aceite dos termos: PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO'
    ),
    M(
      15,
      'ADM interna',
      'Liderança definida',
      ['Liderança de [nome_corretor] ([cod_corretor]) registrada.', 'Opção escolhida: [vinculo].'],
      'CADASTRO',
      'ADM escolhe uma das 3 opções de liderança (depois de aprovar o cadastro)'
    ),
    M(
      16,
      'ADM interna',
      'Observação sigilosa sobre corretor',
      ['Observação sigilosa sobre [nome_corretor] ([cod_corretor]), enviada por [autor]:', '[observacao]'],
      'AVISOS',
      'Alguém da rede envia uma observação sigilosa pelo mural'
    ),
    M(
      17,
      'Corretor',
      'Seus dados bancários estão protegidos',
      ['[nome_corretor], os seus dados bancários foram salvos.', 'Eles ficam mascarados e protegidos pela LGPD. Só são usados para as suas comissões.'],
      'CADASTRO',
      'Ao salvar Bancários'
    ),
    M(
      18,
      ['Corretor', 'Líder'],
      'Documentos aceitos · início dos trabalhos liberado',
      ['[nome_corretor] ([cod_corretor]) está ATIVO na Rede Love Sale.', 'Documentos aceitos pela ADM. Bons negócios!'],
      'CADASTRO',
      'ADM aprova o início dos trabalhos: ATIVO'
    ),
    M(
      19,
      'Corretor',
      'Antes dos dados bancários',
      'Agora vamos pedir a conta que vai receber as suas comissões. Os dados ficam mascarados e protegidos.',
      'AVISOS',
      'Antes de Bancários',
      { tela: true }
    ),
    M(
      20,
      'Corretor',
      'Antes dos documentos',
      'Separe CPF ou CNH, a carteira do CRECI e um comprovante de residência de menos de 3 meses (PDF, JPG ou PNG até 5 MB).',
      'AVISOS',
      'Antes de Documentos',
      { tela: true }
    ),
    M(21, 'Corretor', 'Antes da formação', 'Conte a sua formação, os cursos imobiliários e os idiomas que você fala.', 'AVISOS', 'Antes de Formação', {
      tela: true
    }),
    M(
      22,
      'Corretor',
      'Antes dos conhecimentos',
      'Marque o que você conhece e escolha até 3 especialidades: elas direcionam os clientes da rede para você.',
      'AVISOS',
      'Antes de Conhecimentos',
      { tela: true }
    ),
    M(23, 'Corretor', 'Antes das competências', 'Marque as competências técnicas que você domina.', 'AVISOS', 'Antes de Competências', { tela: true }),
    M(24, 'Corretor', 'Antes da carteira', 'Informe quantos imóveis você tem captados hoje, por tipo.', 'AVISOS', 'Antes de Carteira', { tela: true }),
    M(
      25,
      'Corretor',
      'Antes da disponibilidade',
      'Último passo: sua disponibilidade, como fala com os clientes e o aceite dos termos da rede.',
      'AVISOS',
      'Antes de Disponibilidade',
      { tela: true }
    ),
    M(
      26,
      'Corretor',
      'Parabéns! Perfil 100% completo',
      ['[nome_corretor], o seu perfil está 100% completo.', 'O gestor analisa os seus documentos em até 24 horas e libera o início dos trabalhos.'],
      'CADASTRO',
      'ENVIAR CADASTRO'
    )
  ];

  // Coração do fundador (p04 da v2, preservado) e escolha pós-aprovação.
  const CORACAO = {
    titulo: '*FICAMOS MUITO CONTENTES COM SUA PRESENÇA!*',
    texto: [
      'Aqui você terá amigos e parceiros corretores.',
      'Poderá aprender cada vez mais com nossa escola de vendas.',
      'Terá ajuda direta de um líder de equipe que irá auxiliar você nas captações e fechamentos de vendas.',
      'Seja bem-vindo à nossa rede de negócios imobiliários.'
    ].join('\n'),
    codigo: 'Esp. · Coração do fundador'
  };
  const ESCOLHA = ['Quero continuar meu cadastro agora', 'Voltar para o menu e completar *depois*'];

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar os corretores da Rede Love Sale: cadastro completo de uma vez, verificação de CPF (SPC) e CRECI, aprovação, liderança e conferência dos documentos.',
        'Definir a liderança de cada corretor: um Líder (aceite em 48 h), a Rede Love Sale ou sem líder.'
      ]
    },
    {
      titulo: 'Vantagens',
      itens: [
        'Entrada aberta pelo site ou por convite (?ref=), mostrando só o código de quem indicou.',
        'Clientes e oportunidades direcionados pela cidade, bairros e especialidades do corretor.',
        'Acesso aos correspondentes bancários verificados da rede.'
      ]
    },
    {
      titulo: 'Regras em resumo',
      itens: [
        'O Básico já pede o aceite LGPD e a autorização de consulta de CPF e CRECI.',
        'SPC (pelo correspondente) e CRECI são verificados em paralelo; a aprovação é sempre da ADM.',
        'Depois da aprovação, o corretor completa as etapas restantes; a ADM confere os documentos e libera o ATIVO.',
        'CPF, dados bancários e documentos só para a ADM, mascarados e com registro de quem abriu.'
      ]
    }
  ];

  return Object.freeze({
    etapas,
    PERFIL,
    DOCS,
    EXEMPLOS_ADM,
    ESTACOES_ADM,
    STATUS_ADM,
    BANCARIOS,
    TERMO,
    TERMO_REDE,
    ST,
    VINCULOS,
    REDE,
    RESULTADOS_CRECI,
    MENSAGENS,
    CORACAO,
    ESCOLHA,
    TUTORIAL,
    UFS,
    CIDADES_UF,
    cidadesDoEstado,
    bairrosDaCidade,
    BANCOS,
    ESPECIALIDADES,
    CONHECIMENTOS,
    COMPETENCIAS,
    ESTADO_CIVIL,
    TIPOS_TRABALHO,
    IMOBILIARIA,
    temPJ
  });
})();
