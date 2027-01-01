/* Líderes de Vendas · especificação do cadastro (PDFs da pasta TelasTesteArmando/LiderdeEquipe):
   Cadastro do Líder v5 (10 etapas), Regras de Negócio v2 (RN-01 a RN-32), Grid do módulo, Mensagens (Cód. 1 a 14),
   Tabelas do módulo e Termo de Aceite.
   Só descreve o módulo: etapas, campos, listas fechadas, status, mensagens, termo e tutorial. O desenho vem do kit.
   As regras ficam em lib/api/lideres.js. */
window.LideresDados = (() => {
  'use strict';
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const etapa = (slug, nome, titulo, secoes, aviso) => ({
    slug,
    nome,
    titulo,
    aviso,
    secoes: secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }))
  });

  // ---------- listas fechadas (amostras do protótipo; no sistema real vêm das tabelas auxiliares) ----------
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
  const CIDADES_UF = {
    SP: ['Santos', 'São Vicente', 'Guarujá', 'Praia Grande', 'Cubatão', 'Bertioga', 'Mongaguá', 'Itanhaém', 'Peruíbe', 'São Paulo', 'Osasco', 'Campinas'],
    RJ: ['Rio de Janeiro', 'Niterói', 'Petrópolis', 'Angra dos Reis', 'Cabo Frio'],
    MG: ['Belo Horizonte', 'Contagem', 'Juiz de Fora', 'Uberlândia'],
    PR: ['Curitiba', 'Londrina', 'Maringá', 'Matinhos'],
    SC: ['Florianópolis', 'Balneário Camboriú', 'Joinville', 'Itajaí']
  };
  const cidadesDoEstado = uf => (window.LS_MUNICIPIOS || {})[uf] || CIDADES_UF[uf] || (CAPITAIS[uf] ? [CAPITAIS[uf]] : []);
  // Bancos com código COMPE: lista padrão do kit (a mesma de Corretores e das outras roles).
  const BANCOS = LS.bancarios.BANCOS;
  const TEMPOS = ['Menos de 1 ano', '1 a 3 anos', '3 a 5 anos', '5 a 10 anos', 'Mais de 10 anos'];
  const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const ANOS_MERCADO = Array.from({ length: 25 }, (_, i) => i === 0 ? '1 ano' : (i + 1) + ' anos');
  const SUPERVISAO = ['1', '2', '3', '5', '10', '15', '20', '25', '30', '50'];
  const SUPERVISAO_OUTRA = 'Outra quantidade';
  const MAXIMO_EQUIPE = 10; // corretores por líder, mesmo que ele tenha informado mais. A ADM pode mudar em Todas equipes
  const LIMITE_ADM = 99; // maior tamanho de equipe que a ADM pode escrever
  const TAMANHOS = ['Até 3 pessoas', '4 a 5 pessoas', '6 a 10 pessoas', '11 a 15 pessoas', '16 a 20 pessoas', 'Mais de 20 pessoas'];
  // "Outra quantidade" é texto livre; o primeiro número escrito é o limite da equipe (RN-19).
  const quantidadeEscrita = txt => Number(/\d+/.exec(String(txt || '').replace(/(\d)\.(?=\d{3})/g, '$1'))?.[0] || 0);
  // Especializações (22/12/2026): uma ou outra por linha; sem as 3 preferidas.
  const CONHECIMENTO = [['muito', 'Conheço muito'], ['pouco', 'Conheço pouco']];
  const NIVEIS = ['Bronze', 'Prata', 'Ouro', 'Diamante'];

  // Tabela canais_anuncio (etapa 2). As linhas com ★ no documento eram sugestões; entram todas.
  const CANAIS = [
    ['instagram', 'Instagram', 'Perfil profissional, posts e reels'],
    ['facebook', 'Facebook', 'Página, grupos e Marketplace'],
    ['olx', 'OLX', 'Portal de anúncios classificados'],
    ['zap', 'ZAP Imóveis', 'Portal imobiliário'],
    ['vivareal', 'Viva Real', 'Portal imobiliário'],
    ['imovelweb', 'Imovelweb', 'Portal imobiliário'],
    ['chavesnamao', 'Chaves na Mão', 'Portal imobiliário'],
    ['tiktok', 'TikTok', 'Vídeos curtos de imóveis'],
    ['youtube', 'YouTube', 'Tour em vídeo dos imóveis'],
    ['whatsapp', 'WhatsApp', 'Status, grupos e listas de transmissão'],
    ['google', 'Google Meu Negócio', 'Perfil da empresa no Google e Maps'],
    ['site', 'Site próprio', 'Site do corretor ou da imobiliária'],
    ['linkedin', 'LinkedIn', 'Imóveis comerciais e investidores']
  ].map(([id, nome, detalhe]) => ({ id, nome, detalhe }));

  // Tabela especialidades (etapa 6): 14 de VENDAS e 6 de LOCAÇÃO.
  const ESPEC_VENDAS = [
    ['casas', 'Casas', 'Residências térreas e sobrados'],
    ['apartamentos', 'Apartamentos', 'Prontos e usados'],
    ['condominios', 'Condomínios fechados', 'Casas e terrenos em condomínio'],
    ['alto_padrao', 'Alto padrão', 'Imóveis de luxo'],
    ['lancamentos', 'Lançamentos', 'Imóveis na planta e construtoras'],
    ['comercial', 'Comercial', 'Salas, lojas, prédios e pontos comerciais'],
    ['industrial', 'Industrial / logística', 'Galpões e áreas industriais'],
    ['terrenos', 'Terrenos e loteamentos', 'Lotes urbanos e loteamentos'],
    ['rural', 'Rural', 'Sítios, chácaras e fazendas'],
    ['leiloes', 'Leilões de imóveis', 'Imóveis de leilão judicial e de bancos'],
    ['financiamento', 'Financiamento e MCMV', 'Financiamento bancário e Minha Casa Minha Vida'],
    ['permutas', 'Permutas', 'Troca de imóveis'],
    ['repasses', 'Repasses de imóveis financiados', 'Venda de imóvel com financiamento em andamento'],
    ['regularizacao', 'Regularização documental', 'Inventário, usucapião, averbações']
  ].map(([id, nome, detalhe]) => ({ id, nome, detalhe }));
  const ESPEC_LOCACAO = [
    ['residencial', 'Residencial', 'Casas e apartamentos'],
    ['comercial', 'Comercial', 'Salas, lojas e pontos comerciais'],
    ['industrial', 'Industrial / galpões', 'Galpões e áreas de logística'],
    ['temporada', 'Temporada', 'Aluguel por dias ou semanas'],
    ['alto_padrao', 'Alto padrão', 'Imóveis de luxo para locação'],
    ['administracao', 'Administração de locação', 'Cobrança, vistoria e renovação de contratos']
  ].map(([id, nome, detalhe]) => ({ id, nome, detalhe }));

  // Tabela competencias (etapas 7 e 8): 11 TÉCNICAS e 10 EMOCIONAIS, nota de 1 a 5.
  const COMP_TECNICAS = [
    ['avaliacao', 'Avaliação de imóveis', 'Parecer de preço / PTAM'],
    ['captacao', 'Captação de imóveis', ''],
    ['negociacao', 'Negociação e fechamento', ''],
    ['documentacao', 'Documentação e certidões', ''],
    ['financiamento', 'Financiamento bancário e FGTS', ''],
    ['contratos', 'Contratos', 'Proposta, compra e venda e locação'],
    ['marketing', 'Marketing digital e redes sociais', ''],
    ['fotos', 'Fotos e vídeos de imóveis', ''],
    ['crm', 'Uso de CRM e tecnologia', ''],
    ['metas', 'Gestão de metas e indicadores', ''],
    ['treinamento', 'Treinamento de corretores', '']
  ].map(([id, nome, detalhe]) => ({ id, nome, detalhe }));
  const COMP_EMOCIONAIS = [
    ['lideranca', 'Liderança e inspiração'],
    ['comunicacao', 'Comunicação clara'],
    ['escuta', 'Escuta ativa e empatia'],
    ['resiliencia', 'Resiliência sob pressão'],
    ['conflitos', 'Resolução de conflitos'],
    ['etica', 'Ética e transparência'],
    ['disciplina', 'Disciplina e organização'],
    ['motivacao', 'Motivação da equipe'],
    ['controle', 'Controle emocional com clientes'],
    ['colaboracao', 'Colaboração com a rede']
  ].map(([id, nome]) => ({ id, nome, detalhe: '' }));

  const imobiliaria = d => d.vinculo === 'Imobiliária';
  const doc = (id, l, extra = {}) => F(id, l, 'upload', { camera: true, anexoLocal: true, span: 3, ...extra });
  const DOCS = ['doc_cpf_cnh', 'doc_creci_pf', 'doc_creci_pj', 'doc_comprovante_residencia'];
  const obs = (id, l) => F(id, l, 'area', { req: false, span: 3, linhas: 5, ph: 'Opcional · até 800 caracteres' });

  const IDS_CONTA = { documento: 'doc_favorecido' };
  // ---------- as 10 etapas, em ordem fixa (RN-06) ----------
  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles. RG, nascimento, CRECI, endereço,
    // atuação e documentos seguem na etapa Dados (reaproveitada do corretor na promoção, como o Básico).
    LS.cadastroBasico.etapa({ modulo: 'lideres' }),
    etapa('dados', 'Dados', 'Dados pessoais, CRECI e documentos', [
      sec('DADOS PESSOAIS', '', [
        F('rg', 'RG', 'texto', { mask: 'rg' }),
        F('rg_orgao', 'Órgão emissor', 'texto', { ph: 'Ex.: SSP/SP' }),
        F('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
        F('estado_civil', 'Estado civil', 'select', { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'] }),
        F('nacionalidade', 'Nacionalidade', 'select', { opcoes: ['Brasileira', 'Estrangeira'], inline: true, larguras: [1, 1], largura: '341px' }),
        F('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' })
      ], { identidade: true }),
      sec('CRECI E VÍNCULO', 'Informe o seu CRECI. A ADM confere o registro antes de liberar o selo.', [
        // Sem UF desde 22/12/2026. O CRECI jurídico é opcional; quando preenchido, o documento dele passa a ser obrigatório.
        F('creci_fisico', 'CRECI físico', 'texto', { mask: 'creci' }),
        F('creci_juridico', 'CRECI jurídico (opcional)', 'texto', { mask: 'creci', req: false, novaLinha: true, redesenhar: true }),
        F('imobiliaria_nome', 'Nome da imobiliária', 'texto', { span: 2, se: imobiliaria, novaLinha: true }),
        F('imobiliaria_cnpj', 'CNPJ da imobiliária', 'texto', { mask: 'cnpj', se: imobiliaria })
      ]),
      sec('ENDEREÇO', 'Digite o CEP: o endereço é preenchido sozinho. Confira e informe o número.', [
        F('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: {} }),
        F('logradouro', 'Rua / Logradouro', 'texto', { span: 2 }),
        F('numero', 'Número', 'texto', { mask: 'num', ph: '000' }),
        F('complemento', 'Complemento', 'texto', { req: false, ph: 'Apto, bloco, sala' }),
        F('bairro', 'Bairro'),
        F('cidade', 'Cidade', 'select', { span: 2, opcoesDe: d => LS.lugares.cidades(d.estado) }),
        F('estado', 'Estado', 'select', { opcoes: UFS, rotulo: rotuloUF })
      ]),
      sec('ATUAÇÃO', 'Escolha o estado e a cidade onde você faz negócios.', [
        F('uf_atuacao', 'Estado de atuação', 'select', { opcoes: UFS, rotulo: rotuloUF }),
        F('cidade_atuacao', 'Cidade de atuação', 'select', { span: 2, opcoesDe: d => cidadesDoEstado(d.uf_atuacao) }),
        F('bairros_atuacao', 'Bairros onde você atua', 'texto', {
          span: 3,
          req: false,
          lista: true,
          item: 'bairro',
          livre: true,
          opcoesDe: d => LS.lugares.bairros(d.cidade_atuacao),
          se: d => !!d.cidade_atuacao
        })
      ]),
      // Os mesmos documentos de Corretores: na promoção vêm prontos (etapa reaproveitada).
      sec('DOCUMENTOS', 'Anexe ou fotografe os documentos em PDF, JPG ou PNG de até 5 MB. A ADM confere antes de aprovar.', [
        doc('doc_cpf_cnh', 'CPF ou CNH'),
        doc('doc_creci_pf', 'Carteira do CRECI físico'),
        doc('doc_creci_pj', 'CRECI jurídico', { se: d => !LS.vazio(d.creci_juridico) }),
        doc('doc_comprovante_residencia', 'Comprovante de residência (menos de 3 meses)')
      ])
    ]),
    etapa('anuncios', 'Anúncios', 'Anúncios praticados', [
      sec('REDES E PORTAIS', 'Marque os canais que você usa hoje ou que já usou para anunciar imóveis.', [
        F('canais', 'Canais de anúncio', 'matriz-lid', {
          span: 3,
          linhas: CANAIS,
          cab: 'Redes e portais',
          colunas: [
            ['hoje', 'Usa hoje'],
            ['usou', 'Já usou']
          ],
          exclusivas: true
        }),
        obs('outros_canais', 'Outros canais que usa?')
      ])
    ]),
    etapa('atividade', 'Atividade', 'Atividade atual', [
      sec('ATIVIDADE ATUAL', 'Conte o que você faz hoje.', [
        F('trabalho_atual', 'Trabalho atual', 'texto', { span: 2, ph: 'Ex.: corretor na imobiliária X' }),
        F('tempo_servico', 'Tempo de serviço', 'texto', { ph: 'Ex.: 4 anos e 6 meses' }),
        F('ocupacao_atual', 'Ocupação atual', 'texto', { span: 3, ph: 'Ex.: corretor de vendas e locação' })
      ]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe sua disponibilidade e outras redes.', [
        F('dias_disponiveis', 'Quais dias você tem disponíveis para atender e visitar imóveis?', 'multi', {
          opcoes: DIAS,
          todas: 'Todos',
          opcoesTodas: DIAS,
          opcoesDe: d => [...DIAS, ...(d.dias_disponiveis?.includes('Dias úteis') ? ['Dias úteis'] : [])],
          span: 3
        }),
        F('horarios_disponiveis', 'Horários disponíveis', 'multi', { opcoes: ['Manhã', 'Tarde', 'Noite'], span: 3 }),
        F('outra_rede', 'Você faz parte de alguma outra rede de negócios imobiliários?', 'bool', { span: 3 }),
        F('outra_rede_qual', 'Qual rede?', 'texto', { span: 3, abaixo: true, se: d => d.outra_rede === 'Sim' })
      ])
    ]),
    etapa('experiencia', 'Experiência', 'Experiência no mercado', [
      sec('TRAJETÓRIA', 'Mostre a sua trajetória no mercado imobiliário.', [
        F('tempo_mercado', 'Tempo no mercado imobiliário', 'select', {
          opcoes: ANOS_MERCADO,
          opcoesDe: d => TEMPOS.includes(d.tempo_mercado) ? [...ANOS_MERCADO, d.tempo_mercado] : ANOS_MERCADO
        }),
        F('ja_liderou', 'Já liderou equipes?', 'bool'),
        F('maior_equipe', 'Maior equipe que já liderou', 'select', { opcoes: TAMANHOS, se: d => d.ja_liderou === 'Sim' }),
        F('equipe_liderada', 'Conte sobre a equipe que você liderou', 'area', { span: 3, linhas: 3, abaixo: true, se: d => d.ja_liderou === 'Sim' }),
        F('media_vendas_ano', 'Média anual de imóveis vendidos', 'texto', { mask: 'num', ph: 'Ex.: 12 imóveis' }),
        F('media_locacoes_ano', 'Média anual de imóveis alugados', 'texto', { mask: 'num', ph: 'Ex.: 20 imóveis' })
      ]),
      sec('CARTEIRA', 'Informe a sua carteira atual.', [
        F('qtd_carteira_venda', 'Imóveis para venda em carteira', 'texto', { mask: 'num', ph: 'Ex.: 35' }),
        F('qtd_carteira_locacao', 'Imóveis para locação em carteira', 'texto', { mask: 'num', ph: 'Ex.: 15' })
      ]),
      sec('MAIS SOBRE VOCÊ', 'Se quiser, conte mais sobre a sua experiência.', [obs('mais_experiencia', 'Mais sobre minha experiência')])
    ]),
    etapa('especialidades', 'Especialidades', 'Especializações em vendas e locação', [
      sec('ESPECIALIZAÇÕES EM VENDAS', 'Em cada linha, marque se você conhece muito ou pouco.', [
        F('espec_vendas', 'Especializações em vendas', 'matriz-lid', {
          span: 3,
          linhas: ESPEC_VENDAS,
          cab: 'Vendas',
          colunas: CONHECIMENTO,
          exclusivas: true,
          vazio: 'Marque pelo menos uma linha: Conheço muito ou Conheço pouco.'
        }),
        obs('obs_espec_vendas', 'Gostaria de dizer algo?')
      ]),
      sec('EXPERIÊNCIAS EM LOCAÇÃO', 'Em cada linha, marque se você conhece muito ou pouco.', [
        F('espec_locacao', 'Experiências em locação', 'matriz-lid', {
          span: 3,
          linhas: ESPEC_LOCACAO,
          cab: 'Locação',
          colunas: CONHECIMENTO,
          exclusivas: true,
          vazio: 'Marque pelo menos uma linha: Conheço muito ou Conheço pouco.'
        }),
        obs('obs_espec_locacao', 'Gostaria de dizer algo?')
      ])
    ]),
    etapa('tecnicas', 'Técnicas', 'Competências técnicas', [
      sec('SUAS NOTAS', 'Dê uma nota de 1 a 5 para cada competência. 1 é a mais fraca e 5 é a mais forte.', [
        F('notas_tecnicas', 'Competências técnicas', 'notas-lid', { span: 3, itens: COMP_TECNICAS }),
        obs('obs_comp_tecnicas', 'Algo a dizer?')
      ])
    ]),
    etapa('emocionais', 'Emocionais', 'Competências emocionais', [
      sec('SUA AUTOAVALIAÇÃO', 'Dê uma nota de 1 a 5 para cada competência. 1 é a mais fraca e 5 é a mais forte.', [
        F('notas_emocionais', 'Competências emocionais', 'notas-lid', { span: 3, itens: COMP_EMOCIONAIS }),
        obs('obs_comp_emocionais', 'Gostaria de falar?')
      ])
    ], {
      titulo: 'Sobre sua autoavaliação',
      texto: 'Responda com sinceridade sobre suas competências emocionais. Suas respostas poderão servir de base para uma conversa com a equipe Love Sale durante a entrevista.'
    }),
    // A quantidade escolhida aqui é também o limite da equipe (RN-19): a parte TAMANHO DA EQUIPE saiu em 22/12/2026.
    etapa('equipe', 'Equipe', 'Potencial da sua equipe', [
      sec('SUPERVISÃO NA REDE', 'Informe quantos corretores você poderia supervisionar na Rede Love Sale.', [
        F('capacidade_supervisao_opcao', 'Quantos corretores você poderia supervisionar na Rede Love Sale?', 'chips', {
          opcoes: [...SUPERVISAO, SUPERVISAO_OUTRA],
          span: 3
        }),
        F('capacidade_supervisao_outra', 'Qual quantidade?', 'texto', {
          span: 3,
          ph: 'Ex.: 40 corretores, em duas cidades',
          se: d => d.capacidade_supervisao_opcao === SUPERVISAO_OUTRA,
          valida: v => (quantidadeEscrita(v) >= 1 && quantidadeEscrita(v) <= 500 ? '' : 'Escreva também o número de corretores, de 1 a 500.')
        }),
        F('obs_supervisao', 'Gostaria de falar um pouco mais?', 'area', { span: 3, linhas: 3, req: false })
      ]),
      sec('LIDERANÇA ATUAL', 'Conte como você atua hoje.', [
        F('situacao_lideranca', 'Você já lidera corretores na sua imobiliária?', 'chips', {
          opcoes: ['Sim', 'Não', 'Sou autônomo'],
          span: 3,
          req: false
        }),
        F('corretores_liderados', 'Quantos corretores você lidera atualmente?', 'texto', {
          mask: 'num',
          se: d => d.situacao_lideranca === 'Sim'
        })
      ])
    ], {
      titulo: 'Como funciona a liderança na Love Sale',
      texto: 'Na maior parte do tempo, você liderará a distância, em reuniões agendadas automaticamente pelo sistema. Além das suas próprias vendas, você participará dos fechamentos com a equipe.\n\nConsiderando essa rotina, quantos corretores você conseguiria liderar?'
    }),
    // Bancários é a última etapa antes do resumo (22/12/2026).
    etapa('bancarios', 'Bancários', 'Dados bancários', [
      // Modelo padrão de dados bancários (kit, igual a Corretores). Para o líder a etapa continua opcional.
      sec('CONTA PARA PAGAMENTOS', 'Se quiser, informe a conta que receberá suas comissões.', LS.bancarios.campos({ ids: IDS_CONTA, req: false }))
    ], {
      titulo: 'Dados bancários opcionais',
      texto: 'Você pode concluir seu cadastro sem informar uma conta bancária. Antes do pagamento da sua primeira comissão, o Financeiro Love Sale solicitará os dados necessários. O acesso aos dados bancários é restrito à gestão financeira.'
    })
  ];

  // Termo de aceite (aparece no resumo, antes de concluir). Texto do PDF "Termo de Aceite – Uso das Informações".
  const TERMO = {
    versao: 'v1 · 04/12/2026',
    titulo: 'Termo de aceite · uso das informações somente pela Rede Love Sale',
    itens: [
      'As informações que forneci no cadastro serão usadas somente pela Rede Love Sale.',
      'Os dados servem apenas para o meu cadastro de líder, contato, pagamentos e as atividades da rede.',
      'A Rede Love Sale não vende, não aluga e não repassa meus dados a terceiros.',
      'Meus dados são tratados conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).',
      'Posso pedir a correção ou a exclusão dos meus dados pelo e-mail de suporte da Love Sale.'
    ]
  };
  // Termo com "· VER TERMO" (16/12/2026): registrado no kit e catalogado no Controle de Termos.
  LS.termos.registrar('lideres', 'dados', {
    titulo: TERMO.titulo,
    texto: () => TERMO.titulo + '\n\n' + TERMO.itens.map((x, i) => i + 1 + '. ' + x).join('\n')
  });
  const aceite = F('aceite_termo', 'Li e aceito o termo de uso das minhas informações somente pela Rede Love Sale.', 'aceite', {
    span: 3,
    html: LS.termos.rotulo('Li e aceito o termo de uso das minhas informações somente pela Rede Love Sale', 'lideres', 'dados', { act: 'lid-termo' })
  });

  // Termos do fim do resumo (padrão do kit, 22/12/2026): LGPD vem marcado do Básico + termo de líder + SPC/Serasa + oportunidades (opcional).
  const aceites = LS.aceitesResumo.campos({ modulo: 'lideres', extras: [aceite] });
  // Etapas refeitas na reavaliação de 6 meses: experiência e competências.
  const REAVALIACAO = ['experiencia', 'tecnicas', 'emocionais'].map(slug => etapas.findIndex(e => e.slug === slug));

  // ---------- status do grid (tabela status_lideres) ----------
  const status = (txt, cor) => ({ txt, cor });
  const ST = {
    analise: status('EM ANÁLISE', 'amarelo'),
    ajuste: status('AJUSTE PEDIDO', 'vermelho'),
    verificado: status('VERIFICADO', 'azul'),
    ativo: status('ATIVO COM EQUIPE', 'verde'),
    bloqueado: status('BLOQUEADO', 'cinza'),
    // Promoção de Corretor ATIVO pela ADM (ROLES-E-INTEGRACOES §3.1): falta o corretor completar as etapas exclusivas de Líder.
    promocao: status('PROMOÇÃO – ETAPAS DE LÍDER PENDENTES', 'amarelo')
  };
  const ESTACOES_ADM = [
    { v: 'convites', txt: 'Convites enviados', guia: 'Links de uso único (7 dias).' },
    { v: 'promocao', txt: 'Em promoção', guia: 'Corretores completando etapas.' },
    { v: 'documentos', txt: 'Conferir documentos', guia: 'Compare os documentos e os dados.', adm: true },
    { v: 'analise', txt: 'Consultar CRECI e aprovar', guia: 'Consulte o CRECI e depois aprove.', adm: true }
  ];
  const STATUS_ADM = {
    promocao: ['Em promoção', 'O corretor está completando as etapas exclusivas do cadastro de líder.'],
    analise: ['Em análise', 'O cadastro foi enviado. A ADM confere os documentos, consulta o CRECI e depois aprova.'],
    ajuste: ['Travado · corrigir cadastro', 'O líder precisa corrigir o cadastro e reenviá-lo para a ADM.'],
    verificado: ['Verificado', 'A ADM conferiu os documentos, consultou o CRECI e aprovou o cadastro de líder.'],
    ativo: ['Ativo com equipe', 'O cadastro foi verificado e o líder tem pelo menos um corretor ativo na equipe.'],
    bloqueado: ['Bloqueado', 'O cadastro está bloqueado. A ADM pode desbloqueá-lo pela ficha.']
  };
  // Na promoção, Básico e Bancários vêm do cadastro do corretor (reaproveitados); o profissional completa só as outras etapas.
  // Conta deixada para depois do envio (28/12/2026).
  const CONTA = LS.bancarios.depoisDoEnvio(etapas.find(e => e.slug === 'bancarios').secoes, IDS_CONTA);
  const REAPROVEITADAS = ['basico', 'dados', 'bancarios'];

  // ---------- mensagens do módulo (Cód. 1 a 14 do documento; 13 e 14 são sugestões da IA, sem disparo) ----------
  // Variáveis entre colchetes. Os links do documento viram o caminho dentro do app.
  // texto: uma linha por item do documento (juntadas com quebra de linha)
  const M = (n, para, titulo, texto, tag = 'CADASTRO', quando = '') => ({ id: 'Cód. ' + n, para, titulo, texto: [].concat(texto).join('\n'), tag, quando });
  const MENSAGENS = LS.mensagensPadrao.catalogar('lideres', [
    M(
      1,
      'Líder',
      'Convite para líder de vendas',
      [
        'Olá, [nome_lider]! Você foi convidado para ser líder de vendas da Rede Love Sale.',
        'O cadastro tem 10 etapas e leva cerca de 15 minutos.',
        'Comece agora pelo link: [link_cadastro]'
      ],
      'CADASTRO',
      'Convite da rede (passo 1)'
    ),
    M(
      2,
      'Líder',
      'Continue o seu cadastro',
      [
        '[nome_lider], seu cadastro de líder está na etapa [etapa_atual] de 9.',
        'Faltam [etapas_faltantes] cadastros para concluir.',
        'Continue de onde parou: [link_cadastro]'
      ],
      'CADASTRO',
      '24 horas sem avançar de etapa, uma vez por dia por 3 dias (RN-09)'
    ),
    M(
      3,
      'Líder',
      'PARABÉNS',
      [
        'PARABÉNS, [nome_lider]! Todo o cadastro de líder de vendas foi concluído com sucesso.',
        'Seu cadastro [cod_lider] está em análise pela ADM Love Sale.',
        'Você será avisado aqui assim que a análise terminar.'
      ],
      'CADASTRO',
      'Líder conclui a etapa 9'
    ),
    M(
      4,
      'ADM interna',
      'Novo líder em análise',
      [
        'Novo líder em análise: [nome_lider], [cidade_atuacao], CRECI [creci_fisico].',
        'Conhece muito em vendas: [espec_pref_vendas]. Em locação: [espec_pref_locacao].',
        'Confira e verifique no grid: [link_grid_lider]'
      ],
      'CADASTRO',
      'Líder conclui a etapa 9'
    ),
    M(
      5,
      'ADM interna',
      'Líder em análise há 24 horas',
      ['O cadastro do líder [nome_lider] ([cod_lider]) está em análise há 24 horas.', 'Verifique o CRECI e aprove ou peça ajuste: [link_grid_lider]'],
      'AVISOS',
      '24 horas em EM ANÁLISE'
    ),
    M(
      6,
      'Líder',
      'Cadastro aprovado',
      ['[nome_lider], seu cadastro foi aprovado e você recebeu o selo Líder verificado.', 'Seu acesso à Área do Líder já está liberado: [link_area_lider]'],
      'CADASTRO',
      'ADM aprova em VERIFICAR'
    ),
    M(
      7,
      'Líder',
      'Ajuste pedido',
      ['[nome_lider], a ADM pediu um ajuste no seu cadastro.', 'Motivo: [motivo_ajuste]', 'Corrija pelo link: [link_cadastro]'],
      'CADASTRO',
      'ADM pede ajuste em VERIFICAR'
    ),
    M(
      8,
      'Líder',
      'Ajuste ainda pendente',
      [
        '[nome_lider], o ajuste pedido no seu cadastro ainda não foi feito.',
        'Motivo: [motivo_ajuste]',
        'Sem a correção, seu cadastro não pode ser aprovado: [link_cadastro]'
      ],
      'AVISOS',
      '2 dias sem corrigir o ajuste'
    ),
    M(
      9,
      'Líder',
      'Nível do líder',
      [
        '[nome_lider], seu nível de líder na Rede Love Sale é [nivel_lider].',
        'O nível foi definido pela sua experiência e pelas suas competências.',
        'Veja como subir de nível na Área do Líder: [link_area_lider]'
      ],
      'NÍVEL',
      'ADM define o NÍVEL'
    ),
    M(
      10,
      'Líder',
      'Primeiro corretor na equipe',
      [
        '[nome_lider], o corretor [nome_corretor] entrou na sua equipe.',
        'Sua equipe agora tem [qtd_equipe] corretor(es) de até [capacidade_equipe].',
        'Dê as boas-vindas pela Área do Líder: [link_area_lider]'
      ],
      'EQUIPE',
      'Primeiro corretor entra: ATIVO COM EQUIPE'
    ),
    M(
      11,
      'ADM interna',
      'Líder ativo com equipe',
      ['O líder [nome_lider] ([cod_lider]) está ativo com equipe.', 'Primeiro corretor: [nome_corretor].'],
      'EQUIPE',
      'Primeiro corretor entra: ATIVO COM EQUIPE'
    ),
    M(
      12,
      'Líder',
      'Hora da reavaliação',
      [
        '[nome_lider], chegou a hora de atualizar sua experiência e suas competências.',
        'Sua equipe também vai responder o feedback 360°.',
        'Atualize seu cadastro: [link_cadastro]'
      ],
      'AVISOS',
      'A cada 6 meses do cadastro (RN-27)'
    ),
    {
      ...M(
        13,
        'Líder',
        'Resumo mensal da equipe',
        [
          '[nome_lider], resumo do mês da sua equipe: [qtd_vendas] vendas e [qtd_locacoes] locações.',
          'Corretores ativos: [qtd_equipe].',
          'Veja os detalhes: [link_area_lider]'
        ],
        'EQUIPE',
        'Sugestão da IA, sem disparo'
      ),
      sugestao: true
    },
    {
      ...M(
        14,
        'ADM interna',
        'Líder sem equipe há 30 dias',
        [
          'O líder [nome_lider] ([cod_lider]) foi verificado há 30 dias e ainda não tem corretores.',
          'Cidade: [cidade_atuacao]. Sugestão: indicar corretores da região: [link_grid_lider]'
        ],
        'EQUIPE',
        'Sugestão da IA, sem disparo'
      ),
      sugestao: true
    }
  ]);

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar quem forma, orienta e sustenta as equipes da Rede Love Sale.',
        'Registrar experiência, especializações e competências, para a rede saber em que cada líder é forte.'
      ]
    },
    {
      titulo: 'Vantagens',
      itens: [
        'Selo "Líder verificado" depois da conferência dos documentos e do CRECI.',
        'Clientes, imóveis e corretores direcionados pelas especializações que você mais conhece.',
        'Nível Bronze, Prata, Ouro ou Diamante, revisto a cada 6 meses.'
      ]
    },
    {
      titulo: 'Regras em resumo',
      itens: [
        '10 etapas em ordem; tudo é salvo na hora.',
        'Especializações em vendas e experiências em locação: conheço muito ou conheço pouco; notas de 1 a 5 em todas as competências.',
        'Só com as 10 etapas completas o cadastro vai para a ADM (EM ANÁLISE).',
        'Dados bancários só para a ADM financeira; a equipe nunca passa da capacidade informada, com até 10 corretores por líder. Só a ADM pode aumentar.',
        'Entrada só por convite da ADM (+ Convidar líder) ou por promoção de um Corretor ATIVO (reaproveita os dados do corretor).',
        'A ADM coloca o corretor direto na equipe, só quando há vaga e o cadastro dele está completo; o líder é avisado (RN-19).',
        'ATIVO COM EQUIPE a partir do primeiro corretor ATIVO na equipe (RN-20).'
      ]
    }
  ];

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '👤', txt: 'Dados pessoais', secao: 'dados' },
    { ico: '📣', txt: 'Meus anúncios', secao: 'anuncios' },
    { ico: '💼', txt: 'Atividade atual', secao: 'atividade' },
    { ico: '🏆', txt: 'Tempo de mercado', secao: 'experiencia' },
    { ico: '🎯', txt: 'Vendas e locação', secao: 'especialidades' },
    { ico: '🛠️', txt: 'Perfil técnico', secao: 'tecnicas' },
    { ico: '💛', txt: 'Perfil emocional', secao: 'emocionais' },
    { ico: '👥', txt: 'Minha equipe', secao: 'equipe' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'bancarios' },
    { ico: '🕘', txt: 'Histórico', act: 'lid-meu-hist' }
  ]);
  return Object.freeze({
    etapas,
    ATALHOS,
    aceite,
    aceites,
    REAVALIACAO,
    DIAS,
    TERMO,
    ST,
    ESTACOES_ADM,
    STATUS_ADM,
    REAPROVEITADAS,
    CONTA,
    DOCS,
    MENSAGENS,
    TUTORIAL,
    UFS,
    rotuloUF,
    cidadesDoEstado,
    BANCOS,
    TEMPOS,
    SUPERVISAO,
    SUPERVISAO_OUTRA,
    MAXIMO_EQUIPE,
    LIMITE_ADM,
    quantidadeEscrita,
    NIVEIS,
    CANAIS,
    ESPEC_VENDAS,
    ESPEC_LOCACAO,
    COMP_TECNICAS,
    COMP_EMOCIONAIS
  });
})();
