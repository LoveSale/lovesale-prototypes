/* Advogados · especificação do cadastro (Fluxograma de engenharia, Grids, Regras de negócio, Tabelas e Termo).
   Só descreve o módulo: etapas, campos, status, abas da ADM, mensagens LS-01xx e tutorial. O desenho vem do kit.
   Regra do módulo: aprovação em duas fases. 1) cadastro básico + OAB conferida no CNA → aprovado; 2) perfil completo + documentos → ATIVO no Diretório Jurídico. */
(() => {
  'use strict';
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const UF_NOMES = {
    AC: 'Acre',
    AL: 'Alagoas',
    AP: 'Amapá',
    AM: 'Amazonas',
    BA: 'Bahia',
    CE: 'Ceará',
    DF: 'Distrito Federal',
    ES: 'Espírito Santo',
    GO: 'Goiás',
    MA: 'Maranhão',
    MT: 'Mato Grosso',
    MS: 'Mato Grosso do Sul',
    MG: 'Minas Gerais',
    PA: 'Pará',
    PB: 'Paraíba',
    PR: 'Paraná',
    PE: 'Pernambuco',
    PI: 'Piauí',
    RJ: 'Rio de Janeiro',
    RN: 'Rio Grande do Norte',
    RS: 'Rio Grande do Sul',
    RO: 'Rondônia',
    RR: 'Roraima',
    SC: 'Santa Catarina',
    SP: 'São Paulo',
    SE: 'Sergipe',
    TO: 'Tocantins'
  };
  const UFS = Object.keys(UF_NOMES);
  const rotuloUF = v => (v ? v + ' · ' + (UF_NOMES[v] || '') : '');
  // Amostras do protótipo; no sistema real vêm das tabelas de cidades e comarcas.
  // Por enquanto o cadastro atende somente São Paulo (SP) e cidades do litoral paulista.
  const CIDADES = ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande', 'Cubatão', 'Bertioga', 'Mongaguá', 'Itanhaém', 'Peruíbe'];
  const ESTADOS = ['SP'];
  const COMARCAS = [
    'Santos',
    'São Vicente',
    'Guarujá',
    'Praia Grande',
    'Cubatão',
    'Bertioga',
    'Mongaguá',
    'Itanhaém',
    'Peruíbe',
    'São Paulo',
    'Osasco',
    'Campinas'
  ];
  const ESPECIALIDADES = [
    'Todas ações do ramo imobiliário',
    'Usucapião',
    'Ação de despejo',
    'Cobrança de aluguéis',
    'Revisional de aluguel',
    'Renovatória de locação',
    'Imissão na posse',
    'Reintegração de posse',
    'Adjudicação compulsória',
    'Condomínio (cobranças e conflitos)',
    'Vícios construtivos',
    'Atraso na entrega da obra',
    'Distrato imobiliário',
    'Inventário e partilha de imóveis',
    'Regularização de imóveis',
    'Leilões de imóveis',
    'Contratos de compra e venda'
  ];
  const TERMO = 'Termo de Adesão, Parceria e Responsabilidade';
  const ACEITE_CONSULTA_CADASTRAL =
    'Autorizo a Rede Love Sale a consultar minha inscrição na OAB, meus dados cadastrais e eventuais restrições em meu nome para analisar e validar meu cadastro.';
  const escritorio = d => d.forma_atuacao && d.forma_atuacao !== 'Advogado autônomo';

  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles. OAB, comarcas e dados pessoais seguem em Profissional.
    LS.cadastroBasico.etapa({ modulo: 'advogados', ids: { nome: 'nome', whatsapp: 'celular', corretor: 'indicador' } }),
    {
      slug: 'oab',
      nome: 'OAB',
      titulo: 'Dados pessoais e OAB',
      sub: 'Informe sua OAB e as comarcas onde atende. A equipe confere sua inscrição no CNA.',
      secoes: [
        {
          titulo: 'DADOS PESSOAIS',
          identidade: { nome: 'nome' },
          campos: [
            f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
            f('estado', 'Estado', 'select', { opcoes: ESTADOS, rotulo: rotuloUF }),
            f('cidade', 'Cidade', 'select', { opcoes: CIDADES }),
            f('estado_civil', 'Estado civil', 'select', { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'] }),
            f('nacionalidade', 'Nacionalidade', 'select', { opcoes: ['Brasileira', 'Estrangeira'], inline: true, larguras: [1, 1], largura: '341px' }),
            f('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' })
          ]
        },
        {
          titulo: 'OAB E COMARCAS DE ATENDIMENTO',
          campos: [
            f('oab_numero', 'Número da OAB', 'texto', { ph: 'Ex.: 123.456' }),
            f('oab_uf', 'UF da OAB (seccional)', 'select', { opcoes: UFS, rotulo: rotuloUF }),
            f('comarcas', 'Comarcas onde atende (até 5, ou todas)', 'multi', {
              lista: true,
              item: 'comarca',
              max: 5,
              exclusivo: 'Todas as comarcas',
              todasAntes: () => COMARCAS,
              opcoesDe: () => ['Todas as comarcas', ...COMARCAS, ...LS.lugares.cidades('SP').filter(c => !COMARCAS.includes(c))],
              span: 3
            }),
            f('aceites', 'Autorização de consulta', 'checks', { span: 3, opcoes: [ACEITE_CONSULTA_CADASTRAL] })
          ]
        }
      ]
    },
    {
      slug: 'profissional',
      nome: 'Profissional',
      titulo: 'Dados profissionais',
      sub: 'Informe como você atua na advocacia.',
      secoes: [
        {
          titulo: 'FORMA DE ATUAÇÃO',
          sub: 'Informe sua forma de atuação e atendimento.',
          campos: [
            f('forma_atuacao', 'Você atua como', 'chips', { opcoes: ['Advogado autônomo', 'Sócio de escritório', 'Associado a escritório'], span: 3 }),
            f('escritorio_nome', 'Nome do escritório', 'texto', { span: 2, se: escritorio }),
            f('escritorio_cnpj', 'CNPJ do escritório', 'texto', { mask: 'cnpj', req: false, se: escritorio }),
            f('escritorio_endereco', 'Endereço do escritório', 'texto', { span: 3, ph: 'Rua, número, bairro e cidade', se: escritorio }),
            f('tempo_oab', 'Tempo de OAB (em anos)', 'texto', { mask: 'num', ph: 'Ex.: 5', span: 1 }),
            f('modo_atendimento', 'Como atende', 'chips', { opcoes: ['Online', 'Presencial', 'Online e presencial'], span: 3 })
          ]
        }
      ]
    },
    {
      slug: 'formacao',
      nome: 'Formação',
      titulo: 'Formação',
      sub: 'Informe sua formação.',
      secoes: [
        {
          titulo: 'GRADUAÇÃO E ESPECIALIZAÇÃO',
          sub: 'Informe sua graduação e especialização.',
          campos: [
            f('graduacao_instituicao', 'Instituição da graduação em Direito', 'texto', { span: 2, ph: '' }),
            f('graduacao_ano', 'Ano de conclusão', 'texto', { mask: 'num', ph: 'Ex.: 2012' }),
            f('especializacao', 'Especialização', 'checks', { opcoes: ['Nenhuma', 'Pós-graduação', 'Mestrado', 'Doutorado'], colunas: 2, span: 3 }),
            f('especializacao_area', 'Área da especialização (até 3 linhas)', 'area', {
              span: 3,
              se: d => Array.isArray(d.especializacao) && d.especializacao.length > 0 && !d.especializacao.includes('Nenhuma')
            })
          ]
        }
      ]
    },
    {
      slug: 'especialidades',
      nome: 'Especialidades',
      titulo: 'Especialidades',
      sub: 'Marque pelo menos uma especialidade.',
      secoes: [
        {
          titulo: 'AÇÕES EM QUE VOCÊ ATUA (' + ESPECIALIDADES.length + ')',
          sub: 'Selecione as ações em que atua. É por elas que os corretores encontram você no Diretório Jurídico.',
          campos: [
            f('especialidades', 'Marque as ações', 'checks', { opcoes: ESPECIALIDADES, colunas: 4, span: 3, exclusivo: ESPECIALIDADES[0] }),
            f('especialidades_outros', 'Outras ações (até 3 linhas)', 'area', { span: 3, req: false })
          ]
        }
      ]
    },
    {
      slug: 'servicos',
      nome: 'Serviços',
      titulo: 'Como cobra seus serviços',
      sub: 'Informe como você cobra seus serviços.',
      secoes: [
        {
          titulo: 'FORMA DE COBRANÇA',
          sub: 'Informe sua forma de cobrança. A rede não recebe parte dos honorários nem cobra comissão por indicação.',
          campos: [
            f('forma_cobranca', 'Explique como você cobra seus serviços (até 5 linhas)', 'area', {
              span: 3,
              linhas: 5,
              ph: 'Ex.: consulta inicial, honorários por ação conforme tabela da OAB, parcelamento...'
            })
          ]
        }
      ]
    },
    {
      slug: 'atendimento',
      nome: 'Atendimento',
      titulo: 'Atendimento',
      sub: 'Informe sua disponibilidade de atendimento.',
      secoes: [
        {
          titulo: 'COMO VOCÊ ATENDE OS CORRETORES',
          sub: 'Informe seus prazos, dias e canais de atendimento.',
          campos: [
            f('prazo_resposta', 'Prazo de resposta às solicitações', 'chips', { opcoes: ['24 horas', '48 horas', '72 horas'], span: 3 }),
            f('dias_atendimento', 'Dias de atendimento', 'multi', { opcoes: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], span: 3 }),
            f('canais', 'Canais de atendimento', 'multi', { opcoes: ['WhatsApp', 'Telefone', 'E-mail', 'Videochamada', 'Presencial'], span: 3 })
          ]
        }
      ]
    },
    {
      slug: 'etica',
      nome: 'Ética',
      titulo: 'Ética, termos da rede e termo de parceria',
      sub: 'Leia os termos da rede e confirme as declarações.',
      secoes: [
        {
          titulo: 'TERMOS DA REDE E DECLARAÇÕES',
          sub: 'Leia e marque as autorizações obrigatórias. Os aceites são gravados com data, hora e versão do termo.',
          campos: [
            f('ver_termo', '', 'info', {
              span: 3,
              html:
                '<div class="aviso">Antes de marcar, leia o resumo do ' + TERMO + ' em VER TERMO, na última declaração.</div>'
            }),
            f('declaracoes', 'Aceites e declarações', 'checks', {
              todos: true,
              span: 3,
              htmlOpcoes: {
                // VER TERMO também nos termos de uso da rede (17/12/2026).
                'Li e aceito os termos de uso da Rede Love Sale': LS.termos.rotulo('Li e aceito os termos de uso da Rede Love Sale', 'advogados', 'uso'),
                ['Li e assino digitalmente o ' + TERMO + ' (sem vínculo empregatício)']: LS.termos.rotulo(
                  'Li e assino digitalmente o ' + TERMO + ' (sem vínculo empregatício)',
                  'advogados',
                  'parceria',
                  { act: 'ver-termo' }
                )
              },
              opcoes: [
                'Li e aceito os termos de uso da Rede Love Sale',
                'Não tenho sanção disciplinar ativa na OAB',
                'Sigo o Código de Ética e Disciplina da OAB',
                'Não pago nem recebo comissão por indicação de clientes',
                'Vou comunicar à rede, em até 24 horas, qualquer impedimento para advogar',
                'Li e assino digitalmente o ' + TERMO + ' (sem vínculo empregatício)'
              ]
            })
          ]
        }
      ]
    },
    {
      slug: 'documentos',
      nome: 'Documentos',
      titulo: 'Documentos',
      sub: 'Anexe os documentos em PDF, JPG ou PNG de até 5 MB. Só a equipe Love Sale vê seus documentos.',
      secoes: [
        {
          titulo: 'DOCUMENTOS OBRIGATÓRIOS',
          sub: 'Anexe os documentos solicitados.',
          campos: [
            f('doc_oab', 'Carteira da OAB (frente e verso)', 'upload', { camera: true, anexoLocal: true }),
            f('doc_rg_cpf', 'Comprovante de CPF (ou documento que contenha o CPF)', 'upload', { camera: true, anexoLocal: true }),
            f('doc_comprovante', 'Comprovante de residência (menos de 3 meses)', 'upload', { camera: true, anexoLocal: true }),
            f('doc_certidao', 'Certidão de regularidade da OAB (menos de 30 dias)', 'upload', { camera: true, anexoLocal: true, nomeCurto: 'Certidão da OAB' }),
            f('doc_selfie', 'Selfie segurando a carteira da OAB', 'upload', { camera: true, anexoLocal: true }),
            f('doc_contrato_social', 'Contrato social do escritório', 'upload', {
              camera: true,
              anexoLocal: true,
              se: d => d.forma_atuacao === 'Sócio de escritório'
            })
          ]
        }
      ]
    }
  ];
  const DOCS = etapas.find(e => e.slug === 'documentos').secoes[0].campos;

  // Status (Grids). Cor por significado.
  const ST = {
    NOVO: 'NOVO ADVOGADO – PENDENTE',
    VERIF: 'EM VERIFICAÇÃO',
    FALTA: 'FALTA INFORMAÇÕES',
    OK: 'VERIFICADO',
    REC: 'RECUSADO',
    APROV: 'PREENCHENDO PERFIL',
    COMPLETO: 'PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO',
    // Contrato de parceria gerado pela ADM no próprio cadastro, aguardando a assinatura (registrada pela ADM).
    CONTRATO: 'CONTRATO ENVIADO',
    ATIVO: 'ATIVO',
    RENOV: 'RENOVAÇÃO PENDENTE',
    NAOREN: 'NÃO RENOVADO'
  };
  const COR = {
    [ST.NOVO]: 'amarelo',
    [ST.VERIF]: 'azul',
    [ST.FALTA]: 'vermelho',
    [ST.OK]: 'azul',
    [ST.REC]: 'cinza',
    [ST.APROV]: 'azul',
    [ST.COMPLETO]: 'amarelo',
    [ST.CONTRATO]: 'amarelo',
    [ST.ATIVO]: 'verde',
    [ST.RENOV]: 'amarelo',
    [ST.NAOREN]: 'cinza'
  };
  const ABAS_PEND = [
    { v: 'g1', txt: 'Cadastro básico', guia: 'Consulte a OAB.', adm: true, st: [ST.NOVO, ST.VERIF, ST.FALTA] },
    { v: 'g2', txt: 'Conferir OAB', guia: 'Aprove se estiver regular.', adm: true, st: [ST.OK] },
    { v: 'c1', txt: 'Preenchendo perfil', guia: 'Acompanhe o progresso.', st: [ST.APROV] },
    { v: 'g3', txt: 'Conferir documentos', guia: 'Confira antes de liberar.', adm: true, st: [ST.COMPLETO] },
    { v: 'g4', txt: 'Contrato enviado', guia: 'Aguarde a assinatura.', st: [ST.CONTRATO] },
    { v: 'c3', txt: 'Renovações', guia: 'Decida se vai renovar.', adm: true, st: [ST.RENOV] }
  ];
  const ABAS_CAD = [{ v: 'c2', txt: 'Ativos no Diretório', st: [ST.ATIVO] }];
  const ABAS_REC = [{ v: 'c4', txt: 'Recusados ou não renovados', st: [ST.REC, ST.NAOREN] }];

  // Mensagens padrão (LS-0101 a LS-0120 = AD-01 a AD-12 do fluxograma + complementos). {variáveis} preenchidas com os dados.
  // Ajuste do kit: "(5.1 a 5.7)" virou "(etapas 2 a 8)" porque as etapas agora são numeradas 1 a 8 (decisão 21).
  const M = (id, para, tag, titulo, texto, destaque, quando) => ({ id, para, tag, titulo, texto, destaque, quando });
  const MENSAGENS = LS.mensagensPadrao.catalogar('advogados', [
    M(
      'LS-0101',
      'advogado',
      'AVISOS',
      'Seja bem-vindo à Rede Love Sale!',
      'Seu login de advogado parceiro foi criado. Agora faça o seu cadastro básico: dados pessoais, OAB e as comarcas onde você atende.',
      'Leva poucos minutos e fica salvo sozinho.',
      'Quando o advogado aceita o convite e cria o login.'
    ),
    M(
      'LS-0102',
      'advogado',
      'CADASTRO',
      'Recebemos seu cadastro',
      'Olá, {primeiro}! Recebemos seu cadastro básico na Rede Love Sale. Agora é só completar o seu perfil para entrar no Diretório Jurídico.',
      'A equipe Love Sale vai conferir sua OAB {oab} e seus documentos antes da liberação.',
      'Quando o advogado envia o cadastro básico.'
    ),
    M(
      'LS-0103',
      'ADM',
      'OAB',
      'OAB conferida: {nome}',
      'Situação {situacao} no CNA em {data}. Print da consulta anexado.',
      '',
      'Quando a equipe registra a consulta da OAB no CNA (botão "Ver OAB").'
    ),
    M(
      'LS-0104',
      'advogado',
      'CADASTRO',
      'Precisamos de um ajuste no seu cadastro',
      'Olá, {primeiro}! Para continuar, corrija ou complete: {motivo}',
      '',
      'Quando a equipe pede para corrigir ou completar o cadastro básico.'
    ),
    M(
      'LS-0105',
      'advogado',
      'CADASTRO',
      'Sobre o seu cadastro',
      'Olá, {primeiro}. Neste momento não conseguimos aprovar seu cadastro na Rede Love Sale. Motivo: {motivo}',
      '',
      'Quando a equipe recusa o cadastro.'
    ),
    M(
      'LS-0106',
      'advogado',
      'CADASTRO',
      'Você foi aprovado!',
      'Parabéns, {primeiro}! Sua OAB {oab} foi conferida e seu cadastro básico foi aprovado pela equipe Love Sale.',
      'Agora complete seu perfil (etapas 2 a 8) para entrar no Diretório Jurídico.',
      'Quando a equipe aprova o cadastro básico (OAB REGULAR).'
    ),
    M(
      'LS-0109',
      'ADM',
      'DOCUMENTOS',
      '{nome} completou o perfil',
      '{cod} · perfil 100%. Confira os documentos e libere no Diretório Jurídico.',
      '',
      'Quando o advogado conclui o perfil 100%.'
    ),
    M(
      'LS-0110',
      'advogado',
      'CADASTRO',
      'Seu perfil foi liberado!',
      'Parabéns, {primeiro}! Seus documentos foram conferidos e você agora está ATIVO no Diretório Jurídico da Rede Love Sale.',
      'Parceria válida até {venc}. A renovação é feita após nova consulta da OAB.',
      'Quando a equipe libera o perfil no Diretório Jurídico.'
    ),
    M(
      'LS-0112',
      'advogado',
      'RENOVAÇÃO',
      'Sua parceria foi renovada',
      'Sua parceria com a Rede Love Sale foi renovada por mais 6 meses.',
      '',
      'Quando a equipe renova a parceria por mais 6 meses.'
    ),
    M(
      'LS-0113',
      'advogado',
      'AVISOS',
      'FICAMOS MUITO CONTENTES\nCOM SUA PRESENÇA!',
      '*Aqui você terá* corretores de toda a rede precisando do seu trabalho.\n*Após a conclusão e aprovação do seu perfil*, ele aparecerá no nosso Diretório Jurídico.\n*Terá contato direto com* clientes e corretores nas comarcas onde você atende.\n*Seja bem-vindo à nossa* rede de negócios imobiliários.',
      '',
      'Logo depois do cadastro básico (mensagem do fundador, no coração).'
    ),
    M(
      'LS-0115',
      'advogado',
      'CADASTRO',
      'Seu perfil está 100% completo',
      'Obrigado, {primeiro}! A equipe Love Sale vai conferir seus documentos e o termo de parceria.',
      'Assim que tudo for conferido, seu perfil entra no Diretório Jurídico da rede.',
      'Quando o advogado conclui o perfil.'
    ),
    M(
      'LS-0116',
      'ADM',
      'CADASTRO',
      'Novo advogado para verificar: {nome}',
      '{cod} · OAB {oab} · comarcas: {comarcas}. Prazo de resposta: 24 horas.',
      '',
      'Quando chega um cadastro básico novo.'
    ),
    M(
      'LS-0117',
      'ADM',
      'CADASTRO',
      'Advogado reenviou o cadastro: {nome}',
      'O cadastro voltou para a verificação.',
      '',
      'Quando o advogado corrige e reenvia depois de "Falta info".'
    ),
    M(
      'LS-0118',
      'advogado',
      'RENOVAÇÃO',
      'Sobre a renovação da sua parceria',
      'Sua parceria não foi renovada. Motivo: {motivo}',
      '',
      'Quando a equipe decide não renovar.'
    ),
    M(
      'LS-0119',
      'advogado',
      'DOCUMENTOS',
      'Precisamos de um ajuste no seu perfil',
      'Olá, {primeiro}! Um documento foi recusado na conferência: {motivo}',
      'Os outros documentos já foram aceitos. Reenvie só este e conclua o perfil de novo.',
      'Quando um documento do perfil é recusado na conferência.'
    ),
    M(
      'LS-0120',
      'ADM',
      'DOCUMENTOS',
      '{nome} liberado no Diretório Jurídico',
      '{cod} · ATIVO até {venc}.',
      '',
      'Quando o perfil é liberado no Diretório Jurídico.'
    )
  ]);

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar, conferir e liberar advogados parceiros da Rede Love Sale, pelo site (cadastro aberto) ou por link de convite.',
        'Garantir que só advogados com OAB regular no Cadastro Nacional dos Advogados (CNA) apareçam no Diretório Jurídico.',
        'Ligar corretores e clientes da rede a advogados das comarcas e especialidades de que precisam.'
      ]
    },
    {
      titulo: 'Vantagens do prestador de serviços',
      itens: [
        'Novos clientes vindos de corretores de toda a rede, sem custo de captação.',
        'Perfil no Diretório Jurídico, encontrado por especialidade e comarca.',
        'Você combina os honorários direto com o cliente; a rede não fica com parte deles.',
        'Tudo pelo app, sem mensalidade e sem vínculo empregatício.'
      ]
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'Cadastro aberto pelo site ou por convite (?ref=, só com o código de quem indicou); cadastro básico com OAB e até 5 comarcas (ou todas).',
        'OAB conferida no CNA; situação REGULAR é necessária para liberar o perfil no Diretório Jurídico.',
        'Perfil completo em 8 etapas, documentos conferidos e termo de parceria assinado.',
        'Sem comissão por indicação de clientes e sem divisão de honorários (regra da OAB).',
        'Parceria de 6 meses, renovada pela equipe após nova consulta da OAB.'
      ]
    }
  ];
  const TERMO_HTML =
    '<p>Resumo do <b>' +
    TERMO +
    '</b> (versão 1.0). O texto completo é preenchido automaticamente com os seus dados e assinado eletronicamente no app.</p><ul>' +
    '<li><b>Sem vínculo:</b> não há vínculo empregatício, societário ou de subordinação com a Rede Love Sale.</li><li><b>Sem divisão de honorários:</b> a rede não recebe parte dos seus honorários e você não paga nada por indicação de clientes.</li>' +
    '<li><b>Diretório Jurídico:</b> seu perfil aparece para corretores e usuários da rede nas comarcas e especialidades que você indicou. O serviço é contratado direto entre você e o cliente.</li><li><b>Independência profissional:</b> você define honorários, forma de trabalho e responde pelos seus serviços.</li>' +
    '<li><b>OAB regular:</b> você mantém sua inscrição ativa e comunica à rede em até 24 horas qualquer impedimento.</li><li><b>Vigência:</b> 6 meses, renovável após nova consulta da OAB.</li></ul>';
  const CNA_URL = 'https://cna.oab.org.br/';
  // Termos com "· VER TERMO" (16/12/2026): registrados no kit e catalogados no Controle de Termos.
  LS.termos.registrar('advogados', 'parceria', { titulo: TERMO, texto: TERMO_HTML });
  LS.termos.registrar('advogados', 'uso', {
    titulo: 'Termos de uso da Rede Love Sale',
    texto: [
      'TERMOS DE USO DA REDE LOVE SALE',
      '1. O advogado parceiro usa o portal só para atender os clientes indicados pela rede e manter o seu perfil no Diretório Jurídico.',
      '2. O acesso é pessoal: e-mail e senha não podem ser compartilhados.',
      '3. As informações dos clientes e dos imóveis da rede são sigilosas e não podem ser usadas fora do atendimento.',
      '4. A rede pode suspender o perfil em caso de uso indevido do portal ou de impedimento na OAB.',
      'Texto fictício para demonstração da prévia.'
    ].join('\n\n')
  });
  LS.termos.registrar('advogados', 'lgpd', {
    titulo: 'Política de Privacidade (LGPD)',
    texto: [
      'POLÍTICA DE PRIVACIDADE (LGPD)',
      'A Rede Love Sale usa os seus dados só para o cadastro e os serviços da rede, conforme a Lei Geral de Proteção de Dados.',
      'Resumo oficial da lei: https://www.gov.br/fazenda/pt-br/acesso-a-informacao/acoes-e-programas/protecao-de-dados-pessoais/sobre-lgpd',
      'Texto fictício para demonstração da prévia.'
    ].join('\n\n')
  });

  // Termos do resumo (22/12/2026): a autorização de consulta da etapa OAB já inclui as restrições no nome e vem marcada.
  const aceites = LS.aceitesResumo.campos({
    modulo: 'advogados',
    spc: { marcado: d => (Array.isArray(d.aceites) ? d.aceites : []).includes(ACEITE_CONSULTA_CADASTRAL) }
  });

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '⚖️', txt: 'Dados e OAB', secao: 'oab' },
    { ico: '💼', txt: 'Minha carreira', secao: 'profissional' },
    { ico: '🎓', txt: 'Formação', secao: 'formacao' },
    { ico: '🎯', txt: 'Minhas áreas', secao: 'especialidades' },
    { ico: '💰', txt: 'Como cobro', secao: 'servicos' },
    { ico: '📅', txt: 'Como atendo', secao: 'atendimento' },
    { ico: '📜', txt: 'Termos e ética', secao: 'etica' },
    { ico: '📑', txt: 'Meus docs', secao: 'documentos' }
  ]);
  window.AdvogadosDados = Object.freeze({
    etapas,
    ATALHOS,
    aceites,
    DOCS,
    ST,
    COR,
    ABAS_PEND,
    ABAS_CAD,
    ABAS_REC,
    MENSAGENS,
    TUTORIAL,
    ACEITE_CONSULTA_CADASTRAL,
    TERMO,
    TERMO_HTML,
    CNA_URL,
    COMARCAS,
    ESPECIALIDADES,
    CIDADES,
    ESTADOS,
    rotuloUF
  });
})();
