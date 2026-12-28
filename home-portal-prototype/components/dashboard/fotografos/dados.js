/* Fotógrafos · especificação do cadastro (CADASTROS DO FOTÓGRAFO – MODELO C, Grid do fotógrafo, Mensagens do módulo, Termos de aceitação).
   Só descreve o módulo: etapas, campos, status, abas da ADM, mensagens LS-03xx, termos e tutorial. O desenho vem do kit.
   Regras do módulo (versão aprovada):
   - 8 etapas. As etapas 2 a 7 abrem depois do cadastro básico completo; a 8 (Anexo de documentos) depois do aceite do contrato.
   - Os arquivos ficam nas etapas de origem; a etapa 8 só confere os anexos (não anexa de novo).
   - Resumo com EDITAR e ENVIAR CADASTRO. Uma única aprovação (ADM ou líder da região) deixa o fotógrafo ATIVO.
   - As perguntas que o documento marcava com ★ viraram "INFORMAÇÕES COMPLEMENTARES" e são obrigatórias. */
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
  // Amostras do protótipo; no sistema real vêm das tabelas de cidades, bancos e da lista de corretores ATIVOS.
  const CAPITAIS = {
    AC: 'Rio Branco',
    AL: 'Maceió',
    AP: 'Macapá',
    AM: 'Manaus',
    BA: 'Salvador',
    CE: 'Fortaleza',
    DF: 'Brasília',
    ES: 'Vitória',
    GO: 'Goiânia',
    MA: 'São Luís',
    MT: 'Cuiabá',
    MS: 'Campo Grande',
    MG: 'Belo Horizonte',
    PA: 'Belém',
    PB: 'João Pessoa',
    PR: 'Curitiba',
    PE: 'Recife',
    PI: 'Teresina',
    RJ: 'Rio de Janeiro',
    RN: 'Natal',
    RS: 'Porto Alegre',
    RO: 'Porto Velho',
    RR: 'Boa Vista',
    SC: 'Florianópolis',
    SP: 'São Paulo',
    SE: 'Aracaju',
    TO: 'Palmas'
  };
  // Lista curta usada até 21/12/2026: só reconhece cadastro antigo com "todas" marcadas uma a uma.
  const CIDADES_UF = {
    SP: ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande', 'Cubatão', 'Bertioga', 'Mongaguá', 'Itanhaém', 'Peruíbe', 'São Paulo', 'Osasco', 'Campinas'],
    RJ: ['Rio de Janeiro', 'Niterói', 'Petrópolis', 'Angra dos Reis', 'Cabo Frio', 'Armação dos Búzios'],
    MG: ['Belo Horizonte', 'Contagem', 'Juiz de Fora', 'Uberlândia', 'Nova Lima'],
    PR: ['Curitiba', 'Londrina', 'Maringá', 'Foz do Iguaçu', 'Matinhos'],
    SC: ['Florianópolis', 'Balneário Camboriú', 'Joinville', 'Blumenau', 'Itajaí']
  };
  const TODAS_CIDADES = 'Todas as cidades';
  const cidadesDoEstado = uf => (uf ? LS.lugares.cidades(uf) : []);
  // Bancos com código COMPE: lista padrão do kit (a mesma de Corretores e das outras roles).
  const BANCOS = LS.bancarios.BANCOS;
  const IDS_CONTA = { conta: 'numero_conta', favorecido: 'favorecido_nome', documento: 'favorecido_cpf_cnpj', pix: 'chave_pix' };
  const CORRETORES = [
    'Mariana Lopes · Santos',
    'Carlos Henrique Dias · São Vicente',
    'Patrícia Moura · Guarujá',
    'Rafael Nunes · Praia Grande',
    'Juliana Freitas · Santos',
    'Eduardo Ramos · Cubatão',
    'Beatriz Antunes · Bertioga',
    'Gustavo Pires · Santos',
    'Fernanda Rocha · Mongaguá',
    'Thiago Martins · Itanhaém',
    'Camila Duarte · Peruíbe',
    'Rodrigo Teixeira · São Paulo',
    'Larissa Campos · Praia Grande',
    'André Barbosa · São Vicente'
  ];
  // Líderes de equipe da região (botão "Para líder" da ADM). Nomes fictícios.
  const NIVEIS = ['Básico', 'Intermediário', 'Profissional'];
  const ESTADO_CIVIL = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'];
  const NACIONALIDADE = ['Brasileira', 'Estrangeira'];
  const SERV = s => d => (d.servicos || []).includes(s);
  const PJ = d => /CNPJ/.test(d.tipo_pessoa || '');

  // Termos (resumo da versão 1.0, aceitos por clique). O contrato completo fica em contrato.js.
  const T = {
    uso: 'Termo de Uso do Módulo Fotógrafos',
    taxa: 'Termo de Adesão às Indicações e à Taxa de 10%',
    contrato: 'Contrato de Prestação de Serviços e Parceria',
    imagens: 'Termo de Licença de Uso das Imagens',
    analise: 'Termo de Ciência da Análise do Cadastro',
    drone: 'Termo de Responsabilidade para Voos com Drone',
    banco: 'Autorização de Dados Bancários e Pix'
  };
  const LGPD_URL = 'https://www.gov.br/fazenda/pt-br/acesso-a-informacao/acoes-e-programas/protecao-de-dados-pessoais/sobre-lgpd';
  const textoTermo = chave => () => {
    const K = window.FotografosContrato;
    if (chave === 'contrato') return K ? K.clausulas({}).map(c => c[0] + '\n' + c[1]).join('\n\n') : T.contrato;
    return K?.termo(chave) || T[chave];
  };
  Object.keys(T).forEach(chave => LS.termos.registrar('fotografos', chave, { titulo: T[chave], texto: textoTermo(chave) }));
  LS.termos.registrar('fotografos', 'lgpd', {
    titulo: 'Política de Privacidade (LGPD)',
    texto: [
      'POLÍTICA DE PRIVACIDADE (LGPD)',
      'A Rede Love Sale usa os seus dados só para o cadastro e os serviços da rede, conforme a Lei Geral de Proteção de Dados.',
      'Resumo oficial da lei: ' + LGPD_URL,
      'Texto fictício para demonstração da prévia.'
    ].join('\n\n')
  });
  // Aceite no padrão "Li e aceito o Termo X · VER TERMO" (16/12/2026): o link fica só em VER TERMO.
  // Cada termo é registrado no kit (LS.termos) e catalogado no Controle de Termos.
  const termoLink = (txt, chave) => LS.termos.rotulo(txt, 'fotografos', chave, { act: 'ver-termo', v: chave });
  const opcaoTermo = (prefixo, chave) => [prefixo + T[chave], termoLink(prefixo + T[chave], chave)];
  const checksTermos = lista => ({ opcoes: lista.map(x => x[0]), htmlOpcoes: Object.fromEntries(lista) });

  const TERMOS_CONTRATO = [
    opcaoTermo('Li e aceito o ', 'uso'),
    opcaoTermo('Li e aceito o ', 'taxa'),
    opcaoTermo('Li e aceito o ', 'contrato'),
    opcaoTermo('Li e aceito o ', 'imagens'),
    opcaoTermo('Estou ciente do ', 'analise')
  ];

  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles. Dados pessoais e foto seguem em Endereço.
    LS.cadastroBasico.etapa({ modulo: 'fotografos', ids: { cpf: 'cpf_cnpj', origem: 'origem_cadastro' } }),
    {
      slug: 'endereco',
      nome: 'Endereço',
      titulo: 'Dados pessoais e endereço',
      sub: 'Informe seus dados pessoais e seu endereço.',
      secoes: [
        {
          titulo: 'PARTE 1 · DADOS PESSOAIS',
          identidade: { cpf: 'cpf_cnpj' },
          campos: [
            f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
            f('estado_civil', 'Estado civil', 'select', { opcoes: ESTADO_CIVIL }),
            f('nacionalidade', 'Nacionalidade', 'select', { opcoes: NACIONALIDADE, inline: true, larguras: [1, 1], largura: '341px' }),
            f('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' }),
            // "Você atua como" em linha única. Com CNPJ, o campo abre ao lado. O CPF já aparece travado no começo da parte
            // (o segundo CPF saiu em 22/12/2026).
            // larguras [2, 1]: com o campo aberto ao lado, os dois pills continuam lado a lado na mesma linha.
            f('tipo_pessoa', 'Você atua como', 'chips', { opcoes: ['Pessoa física (CPF)', 'Pessoa jurídica (CNPJ)'], span: 3, inline: true, larguras: [2, 1] }),
            f('cnpj', 'CNPJ', 'texto', { mask: 'cnpj', se: PJ }),
            f('horario_contato', 'Melhor horário para contato', 'chips', { opcoes: ['Manhã', 'Tarde', 'Noite'], span: 2 })
          ]
        },
        {
          titulo: 'PARTE 2 · FOTO DE PERFIL',
          campos: [f('foto_perfil', 'Foto de perfil (JPG ou PNG até 5 MB)', 'upload', { span: 3, anexoLocal: true })]
        },
        {
          titulo: 'PARTE 3 · ENDEREÇO COMPLETO',
          sub: 'Digite o CEP, confira e complete o endereço.',
          campos: [
            f('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: {} }),
            f('logradouro', 'Rua ou avenida', 'texto', { span: 2 }),
            f('numero', 'Número', 'texto', { mask: 'num', ph: '000' }),
            f('complemento', 'Complemento', 'texto', { req: false, ph: '' }),
            f('bairro', 'Bairro', 'texto'),
            f('cidade', 'Cidade', 'select', { span: 2, opcoesDe: d => LS.lugares.cidades(d.estado) }),
            f('estado', 'Estado', 'select', { opcoes: UFS, rotulo: rotuloUF })
          ]
        },
        {
          titulo: 'PARTE 4 · INFORMAÇÕES COMPLEMENTARES',
          sub: 'Anexe o comprovante e informe os dados complementares.',
          campos: [
            f('comprovante_residencia', 'Comprovante de residência', 'upload', { span: 2, camera: true, anexoLocal: true }),
            f('tem_estudio', 'Você tem estúdio próprio?', 'bool'),
            f('estudio_endereco', 'Endereço do estúdio', 'texto', { span: 3, req: false, se: d => d.tem_estudio === 'Sim' }),
            f('ponto_referencia', 'Ponto de referência do estúdio', 'texto', { span: 3, req: false, ph: '', se: d => d.tem_estudio === 'Sim' })
          ]
        }
      ]
    },
    {
      slug: 'bancarios',
      nome: 'Bancários',
      titulo: 'Conta bancária e Pix',
      sub: 'Conta bancária e Pix são opcionais nesta etapa.',
      aviso: {
        titulo: 'Dados bancários opcionais',
        texto: 'Você pode concluir seu cadastro agora e informar a conta bancária e a chave Pix quando a equipe financeira solicitar. Seus dados bancários serão de acesso exclusivo do Financeiro Love Sale.'
      },
      secoes: [
        {
          titulo: 'PARTE 1 · CONTA BANCÁRIA',
          sub: 'Informe os dados da conta conforme o banco.',
          // Modelo padrão de dados bancários (kit, igual a Corretores · 18/12/2026).
          campos: [
            ...LS.bancarios.campos({
              ids: IDS_CONTA,
              cpf: 'cpf_cnpj'
            }),
            // Documento do titular diferente do cadastro: o financeiro aprova antes dos repasses.
            f('favorecido_info', '', 'info', {
              span: 3,
              resumo: false,
              texto: 'O CPF/CNPJ do favorecido é diferente do cadastro. O financeiro da Love Sale precisa aprovar antes dos repasses.',
              se: d => !!LS.dig(d.cpf_cnpj) && !!LS.dig(d.favorecido_cpf_cnpj) && LS.dig(d.cpf_cnpj) !== LS.dig(d.favorecido_cpf_cnpj)
            })
          ]
        },
        {
          titulo: 'PARTE 2 · AUTORIZAÇÃO',
          sub: 'Leia e marque as autorizações obrigatórias.',
          campos: [
            f('aceite_banco', 'Autorização', 'checks', {
              todos: true,
              span: 3,
              ...checksTermos([
                [
                  'Li e aceito a ' + T.banco + ' (a conta e o Pix são usados só para repasses e cobranças)',
                  termoLink('Li e aceito a ' + T.banco, 'banco') + ' (a conta e o Pix são usados só para repasses e cobranças)'
                ]
              ])
            })
          ]
        },
        {
          titulo: 'PARTE 4 · INFORMAÇÕES COMPLEMENTARES',
          sub: 'Preencha as informações complementares.',
          campos: [
            f('emite_nota_fiscal', 'Você emite nota fiscal?', 'bool'),
            f('tipo_empresa', 'Você é', 'chips', { opcoes: ['MEI', 'ME', 'Outro'], se: d => d.emite_nota_fiscal === 'Sim' }),
            // "Outro" abre o campo para a pessoa escrever o tipo de empresa (mesmo padrão de "Como conheceu")
            f('tipo_empresa_outro', 'Qual é o tipo da sua empresa?', 'texto', {
              span: 2,
              ph: 'Ex.: EIRELI, LTDA, Sociedade simples',
              se: d => d.emite_nota_fiscal === 'Sim' && d.tipo_empresa === 'Outro'
            })
          ]
        }
      ].map(secao => ({ ...secao, campos: secao.campos.map(campo => ({ ...campo, req: false })) }))
    },
    {
      slug: 'habilidades',
      nome: 'Habilidades',
      titulo: 'Cadastro técnico – habilidades',
      sub: 'Informe os serviços que você realiza.',
      secoes: [
        {
          titulo: 'PARTE 1 · SERVIÇOS',
          sub: 'Marque pelo menos um serviço.',
          campos: [f('servicos', 'Quais serviços você realiza?', 'multi', { opcoes: ['Fotografia', 'Vídeo', 'Drone'], span: 3 })]
        },
        {
          titulo: 'PARTE 2 · NÍVEL EM CADA SERVIÇO',
          sub: 'Informe seu nível nos serviços selecionados.',
          campos: [
            f('nivel_fotografia', 'Fotografia: seu nível', 'chips', { opcoes: NIVEIS, se: SERV('Fotografia') }),
            f('nivel_video', 'Vídeo: seu nível', 'chips', { opcoes: NIVEIS, se: SERV('Vídeo') }),
            f('nivel_drone', 'Drone: seu nível', 'chips', { opcoes: NIVEIS, se: SERV('Drone') })
          ]
        },
        {
          titulo: 'PARTE 3 · EQUIPAMENTOS E REGISTRO',
          sub: 'Informe os equipamentos e registros utilizados.',
          campos: [
            f('equipamentos', 'Equipamentos (câmera, lentes, drone)', 'area', { span: 3, linhas: 2, req: false }),
            f('drone_sisant', 'Seu drone tem registro na ANAC (SISANT)?', 'bool', { se: SERV('Drone') }),
            f('numero_sisant', 'Número do SISANT', 'texto', { ph: 'PP-000000', se: d => SERV('Drone')(d) && d.drone_sisant === 'Sim' }),
            f('certificado_sisant', 'Certificado do SISANT', 'upload', {
              span: 3,
              camera: true,
              anexoLocal: true,
              se: d => SERV('Drone')(d) && d.drone_sisant === 'Sim'
            }),
          ]
        },
        {
          titulo: 'PARTE 4 · INFORMAÇÕES COMPLEMENTARES',
          sub: 'Preencha as informações complementares.',
          campos: [f('edicao_inclusa', 'A edição e o tratamento estão inclusos?', 'bool'), f('faz_tour_360', 'Você faz tour virtual 360°?', 'bool')]
        },
        {
          titulo: 'PARTE 5 · PORTFÓLIO DE FOTOGRAFIAS',
          sub: 'Anexe até 30 fotos do seu trabalho.',
          campos: [f('portfolio', 'Portfólio de fotografias', 'portfolio', { span: 3, max: 30 })]
        }
      ]
    },
    {
      slug: 'atuacao',
      nome: 'Atuação',
      titulo: 'Cadastro da área de atuação',
      sub: 'Informe onde você atende.',
      secoes: [
        {
          titulo: 'PARTE 1 · ESTADO E CIDADES',
          sub: 'Selecione as cidades onde você atende.',
          campos: [
            f('estado_atuacao', 'Estado onde você atende', 'select', { opcoes: UFS, rotulo: rotuloUF }),
            f('cidades_atuacao', 'Cidades onde você presta serviços (até 5, ou todas)', 'multi', {
              max: 5,
              span: 3,
              lista: true,
              item: 'cidade',
              exclusivo: TODAS_CIDADES,
              todasAntes: d => CIDADES_UF[d.estado_atuacao] || [CAPITAIS[d.estado_atuacao]],
              opcoesDe: d => [TODAS_CIDADES, ...cidadesDoEstado(d.estado_atuacao)],
              se: d => !!d.estado_atuacao
            })
          ]
        },
        {
          titulo: 'PARTE 2 · DESLOCAMENTO',
          sub: 'Informe sua distância máxima e taxa de deslocamento.',
          campos: [
            f('distancia_maxima_km', 'Distância máxima que você se desloca', 'chips', { opcoes: ['10 km', '30 km', '50 km', 'mais de 50 km'], span: 3 }),
            f('cobra_deslocamento', 'Você cobra taxa de deslocamento?', 'bool'),
            f('valor_deslocamento', 'Valor da taxa', 'texto', { mask: 'moeda', se: d => d.cobra_deslocamento === 'Sim' })
          ]
        },
        {
          titulo: 'PARTE 3 · INFORMAÇÕES COMPLEMENTARES',
          sub: 'Informe sua disponibilidade de atendimento.',
          campos: [
            f('dias_disponiveis', 'Dias disponíveis', 'multi', { opcoes: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'], span: 3 }),
            f('horarios_disponiveis', 'Horários disponíveis', 'multi', { opcoes: ['Manhã', 'Tarde', 'Fim de tarde (luz natural)'], span: 2 }),
            f('atende_urgencia', 'Atende no mesmo dia (urgência)?', 'bool')
          ]
        },
        {
          titulo: 'PARTE 3 · OBSERVAÇÕES',
          campos: [f('observacao_atuacao', 'Minha observação', 'area', { span: 3, linhas: 3, req: false })]
        }
      ]
    },
    {
      slug: 'precos',
      nome: 'Preços',
      titulo: 'Cadastro de preços',
      sub: 'Informe seus preços e prazo de entrega.',
      secoes: [
        {
          titulo: 'PARTE 1 · PREÇOS POR CATEGORIA DE IMÓVEL',
          sub: 'Informe o preço do imóvel inteiro para cada categoria. A linha de (X) dormitórios é opcional: escolha a quantidade para preenchê-la.',
          campos: [f('precos_categorias', 'Preços por categoria', 'precos-fot', { span: 3 })]
        },
        {
          titulo: 'PARTE 2 · PRAZO',
          sub: 'Informe seu prazo de entrega.',
          campos: [f('prazo_entrega_dias', 'Prazo de entrega', 'chips', { opcoes: ['1 dia', '2 dias', '3 dias', '5 dias', '7 dias ou mais'], span: 3 })]
        }
      ]
    },
    {
      slug: 'contrato',
      nome: 'Contrato',
      titulo: 'Indicações, aceites e contrato',
      sub: 'Confirme as condições para receber indicações da rede.',
      aviso: {
        titulo: 'Repasse de 10% pelas indicações',
        texto: 'Ao aceitar indicações da Rede Love Sale, você se compromete a repassar 10% do valor bruto cobrado pelos serviços contratados por indicação da rede.\n\nO repasse deve ser feito em até 3 dias após você receber o pagamento do cliente.'
      },
      secoes: [
        {
          titulo: 'PARTE 1 · INDICAÇÕES LOVE SALE',
          sub: 'Confirme se aceita receber indicações e a taxa prevista.',
          campos: [
            f('aceita_indicacoes', 'Aceita receber indicações do Love Sale?', 'bool', { span: 3 }),
            f('aceita_taxa_10', 'Aceita pagar 10% ao Love Sale sobre os serviços indicados?', 'bool', { span: 3, se: d => d.aceita_indicacoes === 'Sim' })
          ]
        },
        {
          titulo: 'PARTE 2 · TERMOS E CONTRATO',
          sub: 'Leia e marque as autorizações obrigatórias.',
          campos: [
            f('aceites_contrato', 'Termos da rede', 'checks', { todos: true, span: 3, ...checksTermos(TERMOS_CONTRATO) }),
            f('documento_identidade', 'Documento de identificação com foto e CPF · frente e verso', 'upload', {
              span: 3,
              anexoLocal: true
            })
          ]
        },
        {
          titulo: 'PARTE 3 · INFORMAÇÕES COMPLEMENTARES',
          sub: 'Preencha as informações complementares.',
          campos: [
            f('autoriza_uso_portfolio', 'Autorizo o uso das minhas fotos de imóveis no portfólio da rede', 'bool', { span: 2 }),
            f('canal_pedidos', 'Prefere receber os pedidos por', 'chips', { opcoes: ['App', 'WhatsApp', 'E-mail'], span: 3 }),
            f('selfie_documento', 'Selfie segurando o documento', 'upload', { span: 3, anexoLocal: true })
          ]
        },
        {
          // Termo de voos com drone no final do formulário: só aparece para quem faz drone.
          titulo: 'PARTE 4 · VOOS COM DRONE',
          sub: 'Leia e marque o aceite obrigatório para voos com drone.',
          campos: [f('aceite_drone', 'Voos com drone', 'checks', { todos: true, span: 3, se: SERV('Drone'), ...checksTermos([opcaoTermo('Li e aceito o ', 'drone')]) })]
        }
      ]
    },
    { slug: 'anexos', nome: 'Anexo documentos', titulo: 'Anexo de documentos', sub: 'Confira os arquivos enviados nas etapas anteriores.', secoes: [] }
  ];
  const N = etapas.length,
    CONTRATO_I = 6,
    ANEXOS_I = 7;
  // documentos que a ADM confere (o portfólio é conferido como galeria)
  const DOCS = ['foto_perfil', 'comprovante_residencia', 'certificado_sisant', 'documento_identidade', 'selfie_documento'].map(id => ({
    id,
    etapa: etapas.findIndex(e => e.secoes.some(s => s.campos.some(c => c.id === id))),
    campo: etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).find(c => c.id === id)
  }));

  // Status (Grid do fotógrafo). Cor por significado.
  // Conta deixada para depois do envio (28/12/2026): a conta e a autorização. As informações complementares ficam de fora.
  const CONTA = LS.bancarios.depoisDoEnvio(etapas.find(e => e.slug === 'bancarios').secoes.slice(0, 2), IDS_CONTA);
  const ST = {
    AGUARD: 'AGUARDANDO APROVAÇÃO',
    ANALISE: 'EM ANÁLISE',
    LIDER: 'EM ANÁLISE DO LÍDER',
    PEND: 'PENDENTE DE INFORMAÇÕES',
    ATIVO: 'ATIVO',
    REC: 'RECUSADO',
    INATIVO: 'INATIVO'
  };
  const COR = {
    [ST.AGUARD]: 'amarelo',
    [ST.ANALISE]: 'azul',
    [ST.LIDER]: 'azul',
    [ST.PEND]: 'vermelho',
    [ST.ATIVO]: 'verde',
    [ST.REC]: 'cinza',
    [ST.INATIVO]: 'cinza'
  };
  const EM_ANALISE = [ST.AGUARD, ST.ANALISE, ST.LIDER];
  const ESTACOES_ADM = [
    { v: 'g1', txt: 'Conferir documentos', guia: 'Confira anexos e portfólio.', adm: true },
    { v: 'g2', txt: 'Aprovar cadastro', guia: 'Aprove, envie ao líder ou recuse.', adm: true },
    { v: 'g3', txt: 'Com o líder da região', guia: 'Aguarde retorno do líder.' }
  ];
  const STATUS_ADM = {
    g1: { txt: 'A conferir', cor: 'amarelo', guia: 'Confira os documentos e o portfólio para avançar.' },
    g2: { txt: 'Pronto para aprovar', cor: 'azul', guia: 'A ADM pode aprovar, encaminhar ao líder, pedir ajuste ou recusar.' },
    g3: { txt: 'Com o líder', cor: 'azul', guia: 'A análise está com o líder da região. Aguarde o retorno.' },
    [ST.PEND]: { txt: 'Travado · corrigir cadastro', cor: 'vermelho', guia: 'Aguarde o fotógrafo corrigir e reenviar o cadastro.' },
    [ST.ATIVO]: { txt: 'Ativo', cor: 'verde', guia: 'O fotógrafo está disponível para indicações na rede.' },
    [ST.REC]: { txt: 'Recusado', cor: 'cinza', guia: 'A ADM recusou este cadastro.' },
    [ST.INATIVO]: { txt: 'Inativo', cor: 'cinza', guia: 'O fotógrafo está indisponível para indicações na rede.' },
    recusaLider: { txt: 'Recusa sugerida', cor: 'vermelho', guia: 'O líder sugeriu a recusa. A ADM pode confirmar ou rever a sugestão.' }
  };

  // Mensagens padrão (LS-0301 a LS-0320 = Cód. 1 a 20 do documento; LS-0321 fundador; LS-0322 escolha). {variáveis} preenchidas com os dados.
  const M = (id, para, tag, titulo, texto, destaque, quando) => ({ id, para, tag, titulo, texto, destaque, quando });
  const MENSAGENS = LS.mensagensPadrao.catalogar('fotografos', [
    M(
      'LS-0301',
      'fotografo',
      'CADASTRO',
      'Você já tem cadastro',
      'Olá, {primeiro}! Já existe um cadastro na Rede Love Sale com o CPF/CNPJ ou o e-mail informado ({email}). Para continuar de onde parou, use "Entrar" na primeira página.',
      'Não foi você? Fale com a equipe Love Sale.',
      'Cód. 1 · Quando o CPF/CNPJ ou o e-mail informado já tem cadastro na rede.'
    ),
    M(
      'LS-0302',
      'fotografo',
      'DRONE',
      'Registro do drone na ANAC',
      '{primeiro}, voos comerciais com drone exigem registro na ANAC (SISANT). Você pode continuar o cadastro, mas só vai receber indicações de drone depois de informar o número do registro.',
      'Sem o SISANT, a equipe Love Sale não consegue aprovar o serviço de drone.',
      'Cód. 2 · Quando o fotógrafo marca Drone e responde que não tem registro na ANAC (SISANT).'
    ),
    M(
      'LS-0303',
      'fotografo',
      'AVISOS',
      'Seu cadastro está esperando por você',
      'Olá, {primeiro}! Seu cadastro de fotógrafo na Rede Love Sale está salvo como rascunho. Faltam poucos passos para você começar a receber indicações em {cidades}.',
      '',
      'Cód. 3 · Lembrete automático: cadastro salvo como rascunho e parado há 3 dias (app e WhatsApp).'
    ),
    M(
      'LS-0304',
      'fotografo',
      'CONTRATO',
      'Taxa de 10% para receber indicações',
      '{primeiro}, para receber indicações da Rede Love Sale é preciso aceitar a taxa de 10% sobre cada serviço indicado. Seu cadastro ficou salvo como rascunho e você pode voltar quando quiser.',
      '',
      'Cód. 4 · Quando o fotógrafo clica em "Não tenho interesse nos trabalhos neste momento" ou não aceita a taxa de 10%.'
    ),
    M(
      'LS-0305',
      'fotografo',
      'CONTRATO',
      'Seu contrato está pronto',
      '{primeiro}, seu contrato de prestação de serviços com a Rede Love Sale foi gerado com os dados do seu cadastro. O aceite é eletrônico e leva menos de 2 minutos.',
      '',
      'Cód. 5 · Quando o contrato é gerado com os dados do cadastro (no protótipo o contrato é aceito por clique na tela).'
    ),
    M(
      'LS-0306',
      'fotografo',
      'CONTRATO',
      'Falta só o seu aceite',
      'Olá, {primeiro}! Seu contrato ainda não foi aceito. Sem o aceite, seu cadastro não segue para a aprovação.',
      '',
      'Cód. 6 · Lembrete automático: contrato não aceito em 24 horas (e-mail e WhatsApp).'
    ),
    M(
      'LS-0307',
      'fotografo',
      'CADASTRO',
      'Parabéns! Cadastro concluído',
      'Olá, {primeiro}! Você concluiu 100% do seu cadastro de fotógrafo. Recebemos seus dados e o contrato aceito em {data} às {hora}. A equipe de gestão da Love Sale vai analisar seu cadastro e dar um retorno em até 48 horas.',
      'Protocolo: {cod}',
      'Cód. 7 · Quando o fotógrafo envia o cadastro com o contrato aceito.'
    ),
    M(
      'LS-0308',
      'ADM',
      'CADASTRO',
      'Novo fotógrafo aguardando aprovação',
      '{cod} · {nome} · {servicos} · {cidades}/{estado}. Contrato aceito em {data}. Status: AGUARDANDO APROVAÇÃO.',
      'Protocolo: {cod} · prazo de análise: 48 horas.',
      'Cód. 8 · Quando chega um cadastro novo no grid (aviso para a equipe).'
    ),
    M(
      'LS-0309',
      'ADM',
      'ANÁLISE',
      'Cadastro parado na análise',
      'O cadastro de {nome} ({cod}) está sem decisão há mais de 24 horas. Analise para não atrasar a entrada do fotógrafo na rede.',
      '',
      'Cód. 9 · Alerta automático: cadastro parado na análise da ADM há mais de 24 horas.'
    ),
    M(
      'LS-0310',
      'líder',
      'ANÁLISE',
      'Cadastro de fotógrafo para sua análise',
      '{lider}, a ADM enviou para sua análise o cadastro de {nome} · {servicos} · {cidades}. Use os botões Aprovar, Falta informações ou Recusar.',
      'Status: EM ANÁLISE DO LÍDER',
      'Cód. 10 · Quando a ADM envia o cadastro para o líder da região analisar.'
    ),
    M(
      'LS-0311',
      'líder',
      'ANÁLISE',
      'Análise pendente com você',
      '{lider}, o cadastro de {nome} aguarda sua decisão. O fotógrafo segue sem poder receber indicações.',
      '',
      'Cód. 11 · Alerta automático: análise do líder parada há mais de 24 horas.'
    ),
    M(
      'LS-0312',
      'fotografo',
      'CADASTRO',
      'Precisamos de mais informações',
      'Olá, {primeiro}! Para concluir a análise do seu cadastro, precisamos que você ajuste: {campos}. Motivo: {motivo}',
      'É só corrigir e clicar em REENVIAR CADASTRO.',
      'Cód. 12 · Quando a ADM ou o líder pede para o fotógrafo corrigir o cadastro.'
    ),
    M(
      'LS-0313',
      'fotografo',
      'CADASTRO',
      'Sua pendência ainda está aberta',
      '{primeiro}, ainda faltam as informações solicitadas: {campos}. Assim que você corrigir, sua análise continua.',
      '',
      'Cód. 13 · Lembrete automático: pendência sem resposta em 48 horas (app e WhatsApp).'
    ),
    M(
      'LS-0314',
      'ADM',
      'ANÁLISE',
      'Pendência respondida pelo fotógrafo',
      '{cod} · {nome} corrigiu as informações pendentes ({campos}) em {data}. O cadastro voltou para EM ANÁLISE.',
      '',
      'Cód. 14 · Quando o fotógrafo corrige e reenvia o cadastro (aviso para quem abriu a pendência).'
    ),
    M(
      'LS-0315',
      'ADM',
      'ANÁLISE',
      'Recusa do líder para confirmar',
      '{lider} recusou o cadastro de {nome} ({cod}). Motivo: {motivo}',
      'A recusa só vale depois da sua confirmação (botão Recusar).',
      'Cód. 15 · Quando o líder recusa o cadastro: a recusa só vale depois da confirmação da ADM.'
    ),
    M(
      'LS-0316',
      'fotografo',
      'CADASTRO',
      'Cadastro não aprovado',
      'Olá, {primeiro}. Agradecemos seu interesse na Rede Love Sale. Após análise, seu cadastro não foi aprovado neste momento. Motivo: {motivo}',
      'Se tiver dúvidas, fale com a equipe Love Sale.',
      'Cód. 16 · Quando a ADM recusa o cadastro (decisão final, com motivo).'
    ),
    M(
      'LS-0317',
      'fotografo',
      'CADASTRO',
      'Bem-vindo à Rede Love Sale!',
      'Parabéns, {primeiro}! Seu cadastro foi aprovado e você já está ativo para receber indicações de {servicos} em {cidades}.',
      'Mantenha seus preços, prazos e portfólio sempre atualizados.',
      'Cód. 17 · Quando o cadastro é aprovado e o fotógrafo fica ATIVO.'
    ),
    M(
      'LS-0318',
      'ADM',
      'CADASTRO',
      'Novo fotógrafo ativo na rede',
      '{cod} · {nome} foi aprovado por {aprovado_por} em {data} e já aparece para indicações em {cidades}/{estado} · {servicos}.',
      'Status: ATIVO',
      'Cód. 18 · Quando o fotógrafo é aprovado (aviso para a ADM e o líder da região).'
    ),
    M(
      'LS-0319',
      'corretor',
      'AVISOS',
      'Novo fotógrafo disponível na sua cidade',
      'A Rede Love Sale tem um novo fotógrafo em {cidades}: {nome} · {servicos} · entrega em até {prazo} dias. Fotos profissionais ajudam a vender mais rápido.',
      '',
      'Cód. 19 · Depois da aprovação: aviso aos corretores das cidades do fotógrafo.'
    ),
    M(
      'LS-0320',
      'fotografo',
      'AVISOS',
      'Atualize seu perfil de fotógrafo',
      'Olá, {primeiro}! Que tal revisar seus preços, cidades de atendimento e portfólio? Perfis atualizados recebem mais indicações na Rede Love Sale.',
      '',
      'Cód. 20 · Lembrete automático: 30 dias depois de ATIVO e a cada 90 dias.'
    ),
    M(
      'LS-0321',
      'fotografo',
      'AVISOS',
      'FICAMOS MUITO CONTENTES\nCOM SUA PRESENÇA!',
      '*Aqui você terá* corretores de toda a rede precisando das suas fotos.\n*Seu perfil aparece para* os corretores das cidades onde você atende.\n*Você define* seus preços, prazos e horários.\n*Seja bem-vindo à nossa* rede de negócios imobiliários.',
      '',
      'Na primeira vez que o fotógrafo entra depois de aprovado (mensagem do fundador, dentro do coração).'
    ),
    M(
      'LS-0322',
      'fotografo',
      'AVISOS',
      'Escolha depois do fundador',
      'Quero ver meu perfil de fotógrafo parceiro\nIr para a área de trabalho e iniciar os trabalhos',
      '',
      'Depois da mensagem do fundador: o fotógrafo escolhe para onde ir. Cada linha é uma opção.'
    )
  ]);

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar, conferir e liberar fotógrafos, videomakers e pilotos de drone como parceiros da Rede Love Sale.',
        'Garantir que só profissionais com contrato aceito, dados conferidos e registro na ANAC (para drone) recebam indicações.',
        'Ligar os corretores da rede a fotógrafos das cidades onde estão os imóveis.'
      ]
    },
    {
      titulo: 'Vantagens do prestador de serviços',
      itens: [
        'Indicações de imóveis para fotografar, vindas de corretores de toda a rede, sem custo de captação.',
        'Perfil com serviços, preços, prazos e portfólio para os corretores das suas cidades.',
        'Você define preços, horários e equipamentos; a rede fica com 10% só dos serviços que ela indicar.',
        'Tudo pelo app, sem mensalidade e sem vínculo empregatício.'
      ]
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'Cadastro em 8 etapas, salvo sozinho; anexe fotos e documentos nas etapas de origem, confira os anexos após o contrato e depois o resumo com EDITAR e ENVIAR CADASTRO.',
        'O contrato só libera com SIM para indicações e para a taxa de 10%.',
        'Drone exige registro na ANAC (SISANT) e certificado; sem ele, não há indicações de drone.',
        'Até 5 cidades de atendimento (ou todas) e distância máxima declarada.',
        'A equipe dá um retorno em até 48 horas e pode encaminhar o cadastro ao líder da região.',
        'Conta bancária e Pix: só o fotógrafo e o financeiro da Love Sale veem (LGPD).'
      ]
    }
  ];

  // Resumo de cada termo (versão 1.0). O contrato completo é montado com os dados do cadastro (contrato.js).
  const TERMOS = {
    uso: [
      'Regras de uso do app, responsabilidades e limites da Rede Love Sale.',
      [
        'A Rede Love Sale aproxima fotógrafos, corretores e proprietários; não executa os serviços e não garante um número mínimo de indicações.',
        'Você declara ter 18 anos ou mais e que os dados e documentos enviados são verdadeiros.',
        'O login é pessoal. É proibido contatar clientes da rede fora da plataforma ou copiar dados de clientes e imóveis.',
        'A rede pode suspender o acesso em caso de fraude, desrespeito ou descumprimento destes termos.'
      ]
    ],
    taxa: [
      'Taxa da rede, proteção da indicação e multa por desvio.',
      [
        'Você aceita receber indicações de serviços nas cidades que escolheu.',
        'Você repassa à Rede Love Sale 10% do valor bruto cobrado pelos serviços contratados por indicação da rede.',
        'Faça o repasse em até 3 dias após receber o pagamento do cliente.',
        'Por 12 meses, serviços contratados direto pelo mesmo cliente, corretor ou imóvel indicado contam como indicação.',
        'É proibido combinar pagamento por fora para não pagar a taxa.'
      ]
    ],
    imagens: [
      'Licença para a rede e o corretor usarem fotos e vídeos.',
      [
        'Você continua sendo o autor das fotos e vídeos.',
        'A rede, o corretor e o proprietário podem usar o material para divulgar o imóvel fotografado, sem custo e sem exclusividade.',
        'O material pode ser recortado e ajustado para anúncios, sem mudar o sentido das imagens.',
        'Evite registrar rostos de moradores e placas de veículos; se registrar, desfoque antes da entrega.'
      ]
    ],
    analise: [
      'Prazos, pedidos de correção e possibilidade de recusa.',
      [
        'O cadastro é analisado pela equipe Love Sale e, se preciso, pelo líder da região.',
        'O retorno é dado em até 48 horas e você acompanha tudo pelo app.',
        'A equipe pode pedir correções; o cadastro pode ser recusado, sempre com o motivo.'
      ]
    ],
    drone: [
      'Responsabilidade legal pelos voos com drone.',
      [
        'Você é o único responsável pelos voos e por danos a pessoas, imóveis e bens.',
        'O drone precisa estar cadastrado na ANAC (SISANT), com as autorizações exigidas e equipamento homologado.',
        'Antes de cada voo, peça autorização ao proprietário ou ao condomínio e respeite a privacidade dos vizinhos.',
        'Sem o registro na ANAC, você não recebe indicações de drone.'
      ]
    ],
    banco: [
      'Autoriza guardar e usar a conta e o Pix para repasses e cobranças.',
      [
        'Os dados bancários são usados só para repasses, cobrança da taxa da rede e devoluções.',
        'A conta é sua ou da empresa da qual você é responsável.',
        'Os dados ficam protegidos e só você e o financeiro da Love Sale veem.',
        'Trocar a conta ou o Pix pede um novo aceite.'
      ]
    ]
  };

  // Termos do resumo, acima de ENVIAR CADASTRO (22/12/2026): o que já foi marcado nas etapas vem marcado.
  const aceites = LS.aceitesResumo.campos({ modulo: 'fotografos' });

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '👤', txt: 'Dados pessoais', secao: 'endereco' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'bancarios' },
    { ico: '📷', txt: 'Perfil técnico', secao: 'habilidades' },
    { ico: '📍', txt: 'Área de atuação', secao: 'atuacao' },
    { ico: '💰', txt: 'Meus preços', secao: 'precos' },
    { ico: '📜', txt: 'Meu contrato', secao: 'contrato' }
  ]);
  window.FotografosDados = Object.freeze({
    etapas,
    CONTA,
    ATALHOS,
    aceites,
    N,
    CONTRATO_I,
    ANEXOS_I,
    DOCS,
    ST,
    COR,
    EM_ANALISE,
    ESTACOES_ADM,
    STATUS_ADM,
    MENSAGENS,
    TUTORIAL,
    T,
    TERMOS,
    BANCOS,
    CORRETORES,
    cidadesDoEstado,
    TODAS_CIDADES,
    rotuloUF,
    PJ,
    ESTADO_CIVIL,
    NACIONALIDADE
  });
})();
