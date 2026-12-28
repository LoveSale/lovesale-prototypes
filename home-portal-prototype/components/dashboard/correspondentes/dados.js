/* Correspondentes Bancários · especificação do cadastro (PDF v13 de 23/12/2026: 7 cadastros, mensagens M1 a M5, área e ADM).
   Só descreve o módulo: etapas, campos, mensagens, tutorial e status. O desenho vem do kit (lib/kit).
   Regras de negócio em lib/api/correspondentes.js. */
(() => {
  'use strict';
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const multi = (id, l, opcoes, o = {}) => f(id, l, 'multi', { opcoes, ...o });
  const bool = (id, l, o = {}) => f(id, l, 'bool', o);
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  const PJ = d => /CNPJ/.test(d.tipo_pessoa || '');
  // O CPF vem do cadastro básico; quem atua como pessoa jurídica informa também o CNPJ no cadastro 2.
  const documento = d => (PJ(d) && d.cnpj ? d.cnpj : d.cpf_cnpj) || '';
  const FORMAS = ['Trabalho em empresa de financiamento', 'Sou autônomo em home office'];
  const EQUIPES = ['Trabalho sozinho(a)', 'Tenho assistentes'];
  const FAIXAS = ['Até R$ 350 mil', 'R$ 350 mil a R$ 1,5 milhão', 'Acima de R$ 1,5 milhão'];
  const empresa = d => d.forma_atuacao === FORMAS[0];
  // Conta bancária é opcional (mensagem M1): Sim abre os dados da conta; Não vai direto para as autorizações.
  // Com Sim, nada é obrigatório: quem não termina segue o cadastro e completa a conta depois (24/12/2026).
  const comConta = d => d.cadastrar_conta === 'Sim';
  const GESTOR = 'att... Gestor Armando Ferrari Neto';
  const BANCOS = ['Caixa Econômica Federal', 'Itaú', 'Santander', 'Banco do Brasil', 'Bradesco', 'Outros'];
  // Bancos com código COMPE: lista padrão do kit (a mesma de Corretores e das outras roles).
  const BANCOS_PAGAMENTO = LS.bancarios.BANCOS;

  // Modelo padrão de dados bancários do kit. A conta é do correspondente ou da empresa dele: o documento segue o cadastro 2.
  function contaBancaria() {
    const proprios = {
      favorecido_nome: { ph: 'Como está no banco' },
      favorecido_cpf_cnpj: { l: 'CPF ou CNPJ do favorecido', mask: d => (PJ(d) ? 'cnpj' : 'cpf'), valorPadrao: documento }
    };
    return LS.bancarios
      .campos({ ids: IDS_CONTA, cpf: 'cpf_cnpj', travarDocumento: true, req: false })
      .filter(c => c.id !== 'titular_tipo')
      .map(c => ({ ...c, ...proprios[c.id], se: comConta }));
  }
  const IDS_CONTA = { conta: 'numero_conta', favorecido: 'favorecido_nome', documento: 'favorecido_cpf_cnpj', pix: 'chave_pix' };
  const CAMPOS_CONTA = ['banco', 'agencia', 'numero_conta', 'tipo_conta', 'favorecido_nome', 'chave_pix'];
  const contaCompleta = d => comConta(d) && CAMPOS_CONTA.every(id => !LS.vazio(d[id]));
  // Etapas (posição) em que ficam os documentos conferidos pela ADM e os dados da conta.
  const ETAPA = Object.freeze({ certificado: 3, conta: 6 });

  const etapas = [
    // Cadastro básico unificado (18/12/2026): igual em todas as roles. Dados pessoais e endereço seguem na etapa 2.
    LS.cadastroBasico.etapa({ modulo: 'correspondentes', ids: { cpf: 'cpf_cnpj', whatsapp: 'telefone' } }),
    {
      slug: 'dados-pessoais',
      nome: 'Dados pessoais',
      titulo: 'Dados pessoais',
      sub: 'Informe seus documentos, sua moradia e o endereço comercial.',
      secoes: [
        sec('PARTE 1 · DOCUMENTOS', '', [
          chips('tipo_pessoa', 'Você atua como', ['Pessoa física (CPF)', 'Pessoa jurídica (CNPJ)'], { span: 3 }),
          f('cnpj', 'CNPJ', 'texto', { mask: 'cnpj', se: PJ }),
          f('rg', 'RG', 'texto'),
          f('rg_orgao', 'Órgão emissor', 'texto', { ph: 'Ex.: SSP/SP' }),
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' })
        ], { identidade: { cpf: 'cpf_cnpj' } }),
        sec('PARTE 2 · FAMÍLIA E MORADIA', '', [
          chips('estado_civil', 'Estado civil', ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'], { span: 3 }),
          chips('nacionalidade', 'Nacionalidade', ['Brasileira', 'Estrangeira'], { span: 3, inline: true, larguras: [1, 1], largura: '341px' }),
          f('nacionalidade_outra', 'Qual nacionalidade?', 'texto', { se: d => d.nacionalidade === 'Estrangeira', largura: '341px' }),
          f('cidade_moradia', 'Cidade onde mora', 'select', { opcoesDe: () => LS.lugares.cidadesRede() })
        ]),
        sec('PARTE 3 · ENDEREÇO COMERCIAL', '', [
          f('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: { estado: 'uf' } }),
          f('logradouro', 'Rua ou avenida', 'texto', { span: 2 }),
          f('numero', 'Número', 'texto', { ph: '' }),
          f('complemento', 'Complemento', 'texto', { req: false, ph: 'Sala, andar…' }),
          f('bairro', 'Bairro'),
          f('cidade', 'Cidade', 'select', { span: 2, opcoesDe: d => LS.lugares.cidades(d.uf) }),
          f('uf', 'Estado', 'select', { opcoes: UFS })
        ])
      ]
    },
    {
      slug: 'empresa',
      nome: 'Empresa',
      titulo: 'Empresa',
      sub: 'Conte como você trabalha. Quem é autônomo segue direto para o próximo cadastro.',
      secoes: [
        sec('PARTE 1 · COMO VOCÊ ATUA', '', [
          chips('forma_atuacao', 'Como você atua?', FORMAS, { span: 3 }),
          f('empresa', 'Nome da empresa', 'texto', { span: 2, se: empresa, req: false }),
          f('cnpj_empresa', 'CNPJ da empresa', 'texto', { mask: 'cnpj', se: empresa, req: false }),
          chips('funcao', 'Sua função', ['Sócio', 'Gerente', 'Analista de crédito', 'Outra'], { span: 3, se: empresa }),
          f('funcao_outra', 'Qual função?', 'texto', { se: d => empresa(d) && d.funcao === 'Outra' })
        ]),
        sec('PARTE 2 · ENDEREÇO DA EMPRESA', '', [
          f('empresa_cep', 'CEP da empresa', 'texto', { mask: 'cep', enderecoCep: { prefixo: 'empresa_', estado: 'uf' }, se: empresa }),
          f('empresa_logradouro', 'Rua ou avenida', 'texto', { span: 2, se: empresa }),
          f('empresa_numero', 'Número', 'texto', { se: empresa, ph: '' }),
          f('empresa_complemento', 'Complemento', 'texto', { se: empresa, req: false, ph: 'Sala, andar…' }),
          f('empresa_bairro', 'Bairro', 'texto', { se: empresa }),
          f('empresa_cidade', 'Cidade', 'select', { se: empresa, span: 2, opcoesDe: d => LS.lugares.cidades(d.empresa_uf) }),
          f('empresa_uf', 'Estado', 'select', { se: empresa, opcoes: UFS })
        ])
      ]
    },
    {
      slug: 'credenciamento',
      nome: 'Credenciamento',
      titulo: 'Credenciamento e equipe',
      sub: 'Envie seu certificado e informe quem trabalha com você.',
      secoes: [
        sec('PARTE 1 · CREDENCIAMENTO · OBRIGATÓRIO PARA ATUAR NA REDE', '', [
          f('anos_profissao', 'Anos de profissão', 'texto', { ph: 'Ex.: 5 anos' }),
          f('certificado', 'Certificado de correspondente (PDF ou JPG até 5 MB)', 'upload', {
            camera: true,
            span: 2,
            req: false,
            anexoLocal: true,
            dica: 'Você pode enviar o cadastro sem o certificado, mas a ADM só aprova depois de conferir o arquivo.'
          })
        ]),
        sec('PARTE 2 · EQUIPE', '', [
          chips('equipe', 'Você trabalha sozinho(a) ou tem assistentes?', EQUIPES, { span: 3 }),
          f('assessores', 'Assessores', 'assessores', { span: 3, se: d => d.equipe === EQUIPES[1] })
        ])
      ]
    },
    {
      slug: 'atuacao-e-servicos',
      nome: 'Atuação e serviços',
      titulo: 'Área de atuação e serviços',
      sub: 'Informe as cidades onde atende e os serviços que faz.',
      secoes: [
        sec('PARTE 1 · ONDE VOCÊ ATUA', '', [
          f('cidades_atuacao', 'Cidades em que pode atuar', 'texto', { span: 3, lista: true, item: 'cidade', opcoesDe: () => LS.lugares.cidadesRede() })
        ]),
        sec('PARTE 2 · SERVIÇOS QUE VOCÊ FAZ', '', [
          bool('emite_itbi', 'Você emite guia de ITBI?'),
          f('obs_itbi', 'Observações sobre ITBI', 'texto', { span: 2, req: false, se: d => d.emite_itbi === 'Sim', ph: '' }),
          bool('escritura_presencial', 'Faz escrituras presenciais?', { novaLinha: true }),
          f('obs_escritura_presencial', 'Observações sobre escrituras presenciais', 'texto', { span: 2, req: false, se: d => d.escritura_presencial === 'Sim', ph: '' }),
          bool('escritura_gov', 'Faz escrituras via gov.br?', { novaLinha: true }),
          f('obs_gov', 'Observações sobre escrituras via gov.br', 'texto', { span: 2, req: false, se: d => d.escritura_gov === 'Sim', ph: '' }),
          bool('verifica_restricoes', 'Você verifica restrições de SPC, Serasa e internas dos bancos para seus corretores?', { span: 3 }),
          f('obs_restricoes', 'Observações sobre a verificação de restrições', 'texto', { span: 3, req: false, se: d => d.verifica_restricoes === 'Sim', ph: '' })
        ])
      ]
    },
    {
      slug: 'bancos-e-credito',
      nome: 'Bancos e crédito',
      titulo: 'Bancos e especialidades de crédito',
      sub: 'Informe os bancos em que trabalha e o perfil dos financiamentos.',
      secoes: [
        sec('PARTE 1 · BANCOS', '', [
          multi('bancos_correspondencia', 'Quais são os bancos em que você faz correspondência bancária?', BANCOS, { span: 3 }),
          f('outros_bancos', 'Quais outros bancos?', 'area', { span: 3, linhas: 2, se: d => (d.bancos_correspondencia || []).includes('Outros') })
        ]),
        sec('PARTE 2 · MODALIDADES E PERFIL DOS FINANCIAMENTOS', '', [
          multi('modalidades', 'Modalidades que atende', ['SBPE', 'MCMV', 'FGTS', 'Pró-Cotista', 'Outra'], { span: 3 }),
          f('outra_modalidade', 'Qual outra modalidade?', 'texto', { span: 3, se: d => (d.modalidades || []).includes('Outra') }),
          multi('faixa_valor', 'Faixas de valor dos imóveis', FAIXAS, { span: 3 }),
          multi('produtos', 'Outros produtos', ['Consórcio', 'Crédito com garantia', 'Nenhum'], { span: 3, req: false, exclusivo: 'Nenhum' })
        ])
      ]
    },
    {
      slug: 'banco-e-pix',
      nome: 'Dados bancários',
      titulo: 'Dados bancários',
      sub: 'A conta bancária é opcional e pode ser terminada depois. As autorizações do final são obrigatórias.',
      secoes: [
        sec('PARTE 1 · CONTA BANCÁRIA', '', [
          bool('cadastrar_conta', 'Deseja cadastrar sua conta bancária agora?', { span: 3 }),
          f('aviso_conta', '', 'info', { span: 3, se: comConta, texto: 'Acesso restrito: só o próprio correspondente e o financeiro da ADM veem estes dados (LGPD).' }),
          f('aviso_conta_depois', '', 'info', { span: 3, se: comConta, texto: 'Não tem todos os dados agora? Siga em frente: o que você preencheu fica salvo e você termina depois, na sua área de trabalho.' }),
          ...contaBancaria()
        ]),
        // Só para cadastros antigos que já tinham enviado o comprovante: o PDF v13 não pede mais este arquivo.
        sec('PARTE 2 · COMPROVANTE', '', [
          f('comprovante_bancario', 'Comprovante bancário (opcional)', 'upload', { camera: true, req: false, span: 3, anexoLocal: true, se: d => d.comprovante_bancario !== undefined })
        ]),
        sec('PARTE 3 · AUTORIZAÇÕES', '', [
          f('aceite_consulta', 'Autorizo a consulta SPC/Serasa para a análise do meu cadastro', 'aceite', { span: 3, termo: 'credito' }),
          f('declaracao_veracidade', 'Declaro que as informações dos cadastros são verdadeiras', 'aceite', { span: 3 }),
          f('aviso_protecao', '', 'info', { span: 3, texto: 'Informações protegidas · seus dados ficam guardados com segurança (LGPD).' }),
          f('assina_termo_servicos', 'Aceito os termos de prestação de serviços', 'assinatura', { span: 3 })
        ])
      ]
    }
  ];
  // Termos com "· VER TERMO" (16/12/2026): registrados no kit e catalogados no Controle de Termos.
  // O texto vem de contrato.js (CorrespondentesTermos), carregado pela tela do cadastro.
  const TITULOS_TERMOS = {
    lgpd: 'Termo de Uso de Dados (LGPD)',
    banco: 'Termo de Uso dos Dados Bancários e Pix',
    credito: 'Autorização de consulta de crédito'
  };
  Object.entries(TITULOS_TERMOS).forEach(([chave, titulo]) =>
    LS.termos.registrar('correspondentes', chave, {
      titulo,
      texto: () => window.CorrespondentesTermos?.termos?.[chave]?.({}) || ''
    })
  );
  // Termos do resumo, acima de ENVIAR CADASTRO (22/12/2026): os que já foram marcados nas etapas vêm marcados.
  const daEtapa = campo => ({ ...campo, html: LS.esc(campo.l) });
  // Conta deixada para depois do envio: aceita salvar uma parte e completar depois (decisão de 24/12/2026).
  const CONTA = LS.bancarios.depoisDoEnvio([{
    titulo: 'DADOS DA CONTA',
    campos: etapas[ETAPA.conta].secoes[0].campos.filter(campo => !['cadastrar_conta', 'aviso_conta_depois'].includes(campo.id))
  }], IDS_CONTA, { exigir: false });
  const declaracao = etapas[ETAPA.conta].secoes[2].campos.find(c => c.id === 'declaracao_veracidade');
  const aceitesEnvio = LS.aceitesResumo.campos({
    modulo: 'correspondentes',
    spc: { id: 'aceite_consulta', daEtapa: true, chave: 'credito' },
    extras: [daEtapa(declaracao)]
  });

  // Status. Cor por significado.
  const STATUS = {
    concluido: { txt: 'AGUARDANDO ANÁLISE', cor: 'amarelo' },
    corrigir: { txt: 'CORREÇÃO PEDIDA', cor: 'vermelho' },
    verificado: { txt: 'APROVADO – TERMO PENDENTE', cor: 'azul' },
    ativo: { txt: 'APROVADO – ATIVO', cor: 'verde' },
    recusado: { txt: 'NÃO APROVADO', cor: 'vermelho' },
    inativo: { txt: 'INATIVO', cor: 'cinza' }
  };
  const STATUS_FIN = {
    conferir: { txt: 'A CONFERIR', cor: 'amarelo' },
    conferido: { txt: 'DADOS CONFERIDOS', cor: 'verde' },
    divergente: { txt: 'DIVERGENTE', cor: 'vermelho' },
    incompleta: { txt: 'CONTA INCOMPLETA', cor: 'amarelo' },
    sem_conta: { txt: 'SEM CONTA CADASTRADA', cor: 'cinza' }
  };
  const PRAZO_ANALISE_H = 48;
  // Linha de produção da ADM (PDF v13, p. 26). As duas primeiras são de quem ainda não enviou o cadastro.
  const ESTACOES_ADM = [
    { v: 'convidado', txt: 'Convidado', guia: 'Criou a conta, ainda sem dados.' },
    { v: 'em_cadastro', txt: 'Em cadastro', guia: 'Preenchendo os 7 cadastros.' },
    { v: 'analise', txt: 'Aguardando análise', guia: 'Prazo de ' + PRAZO_ANALISE_H + ' h para a ADM.', adm: true },
    { v: 'correcao', txt: 'Pedido de correção', guia: 'Aguardando o reenvio.' },
    { v: 'aprovado', txt: 'Aprovado / Ativo', guia: 'Aprovados pela ADM.' }
  ];
  const CERTIFICADO_EXEMPLO = 'certificado_correspondente.pdf';
  const COMPROVANTE_EXEMPLO = 'comprovante_bancario.pdf';
  const STATUS_ADM = {
    concluido: { txt: 'Aguardando análise', desc: 'O cadastro foi enviado. A ADM confere os dados e o certificado e responde em até ' + PRAZO_ANALISE_H + ' horas.' },
    corrigir: { txt: 'Correção pedida', desc: 'A ADM pediu um ajuste. O cadastro continua em Pendentes até o correspondente reenviar.' },
    verificado: { txt: 'Termo pendente', desc: 'Cadastro antigo já aprovado. Falta o correspondente aceitar o termo de prestação de serviços.' },
    ativo: { txt: 'Ativo', desc: 'O cadastro foi aprovado, o termo foi aceito e o correspondente aparece para os corretores.' },
    recusado: { txt: 'Não aprovado', desc: 'A ADM não aprovou o cadastro. Ele pode ser reaberto e volta para Pendentes.' },
    inativo: { txt: 'Inativo', desc: 'A ADM inativou o cadastro. Os dados ficam guardados e o cadastro pode ser reativado.' }
  };

  // Área do correspondente (PDF v13, pp. 20 a 23). Os sistemas dos bancos abrem o link que o próprio correspondente cadastrou.
  const SIMULADOR_CAIXA = 'https://habitacao.caixa.gov.br/siopiweb-web/simulaOperacaoInternet.do?method=inicializarCasoUso';
  const SISTEMAS = [
    { v: 'caixa1', txt: 'Caixa 1', nome: 'sistema 1 da Caixa' },
    { v: 'caixa2', txt: 'Caixa 2', nome: 'sistema 2 da Caixa' },
    { v: 'itau', txt: 'Itaú', nome: 'sistema do Itaú' },
    { v: 'bradesco', txt: 'Bradesco', nome: 'sistema do Bradesco' },
    { v: 'santander', txt: 'Santander', nome: 'sistema do Santander' }
  ];
  // Dados fictícios para testar Meus corretores e Meus financiamentos sem abrir os outros módulos.
  const corretor = (id, nome, cidade, zap) => ({ id, nome, cidade, zap });
  const CORRETORES = [
    corretor('CRT-0001', 'Mariana Alves Ribeiro', 'Santos', '(13) 90000-1001'),
    corretor('CRT-0002', 'Rafael Martins Vieira', 'São Vicente', '(13) 90000-1002'),
    corretor('CRT-0003', 'Camila Duarte Nunes', 'Guarujá', '(13) 90000-1003'),
    corretor('CRT-0005', 'Larissa Campos Almeida', 'Praia Grande', '(13) 90000-1005'),
    corretor('CRT-0006', 'Fernanda Rocha Martins', 'Mongaguá', '(13) 90000-1006'),
    corretor('CRT-0008', 'Beatriz Antunes Ribeiro', 'Bertioga', '(13) 90000-1008')
  ];
  const imovel = (id, endereco, bairro, cidade, valor) => ({ id, endereco, bairro, cidade, valor });
  const IMOVEIS = [
    imovel('IM-2101', 'Avenida Ana Costa, 410 · ap. 82', 'Gonzaga', 'Santos', 'R$ 640.000,00'),
    imovel('IM-2102', 'Rua Oswaldo Cochrane, 95 · ap. 31', 'Embaré', 'Santos', 'R$ 890.000,00'),
    imovel('IM-2104', 'Rua das Palmeiras, 18 · casa 2', 'Itararé', 'São Vicente', 'R$ 520.000,00'),
    imovel('IM-2105', 'Rua Frei Gaspar, 240 · ap. 12', 'Centro', 'São Vicente', 'R$ 310.000,00'),
    imovel('IM-2107', 'Rua dos Coqueiros, 77', 'Ocian', 'Praia Grande', 'R$ 455.000,00'),
    imovel('IM-2108', 'Avenida Puglisi, 220 · ap. 54', 'Pitangueiras', 'Guarujá', 'R$ 780.000,00')
  ];

  // Mensagens do módulo. O número oficial sai do catálogo da ADM; o id só serve por dentro.
  // PDF v13: M1 = Cód. 13 · M2 = Cód. 5 · M3 = Cód. 7 · M4 = Cód. 11 · M5 = Cód. 12.
  const MENSAGENS = LS.mensagensPadrao.catalogar('correspondentes', [
    {
      id: 'Cód. 1',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'Convite',
      quando: 'A ADM envia o convite (WhatsApp e e-mail).',
      texto:
        'Olá, [nome_completo]! A Rede Love Sale convida você para fazer parte da nossa rede como correspondente bancário.\n\nAcesse pelo link [link_acesso] e seu cadastro de prestador de serviços será analisado. Sendo aprovado, você terá centenas de corretores e novos negócios chegando pela Rede LOVE SALE.'
    },
    {
      id: 'Cód. 2',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'Lembrete do convite',
      quando: 'Convite não aberto.',
      texto:
        '[nome_completo], seu convite da Rede Love Sale ainda está esperando por você.\n\nVenha fazer parte da rede de negócios imobiliários que vai tratar você com muito respeito e carinho.'
    },
    {
      id: 'Cód. 3',
      para: 'Correspondente',
      tag: 'AVISOS',
      titulo: 'Acesso bloqueado',
      quando: '5 tentativas de senha erradas.',
      texto: '[nome_completo], seu acesso foi bloqueado após 5 tentativas de senha erradas.\n\nPara criar uma nova senha, use o link: [link_recuperar_senha]'
    },
    {
      id: 'Cód. 4',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'Cadastro incompleto',
      quando: '24 h sem avançar; até 3 lembretes diários.',
      texto:
        '[nome_completo], seu cadastro está na etapa [etapa_atual] de 7.\n\nFaltam [etapas_faltantes] cadastros para concluir; tudo o que você já preencheu está salvo.\n\nContinue de onde parou: [link_acesso]'
    },
    {
      id: 'Cód. 5',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'PARABÉNS! 100% DO SEU CADASTRO FOI CONCLUÍDO',
      botao: 'IR PARA A MINHA ÁREA',
      quando: 'Envio dos 7 cadastros (Zap, e-mail e área de trabalho).',
      texto:
        'Olá, [nome_completo]! Parabéns! 100% do seu cadastro foi concluído com sucesso.\n\nSuas informações seguem para o gestor analisar e aprovar seu cadastro na rede.\n\nPedimos o prazo de 48 horas no máximo.',
      destaque: GESTOR
    },
    {
      id: 'Cód. 6',
      para: 'ADM interna',
      tag: 'CADASTRO',
      titulo: 'Novo correspondente',
      quando: 'Novo cadastro em Pendentes.',
      texto:
        'Novo correspondente: [nome_completo] ([cod_correspondente]), [cidade_moradia].\n\nBancos: [bancos_correspondencia] · Modalidades: [modalidades] · Cidades: [cidades_atuacao].\n\nConfira e responda em até 48 horas: [link_grid_correspondentes].'
    },
    {
      id: 'Cód. 7',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'CADASTRO APROVADO',
      botao: 'ABRIR MINHA ÁREA DE SERVIÇO',
      quando: 'A ADM aprova o cadastro (Zap, e-mail e área de trabalho).',
      texto: 'Olá, [nome_completo]! ❤️ Seu cadastro foi aprovado.\n\nBem-vindo(a) à Rede Love Sale! Sua área de serviço já está liberada.',
      destaque: GESTOR
    },
    {
      id: 'Cód. 8',
      para: 'Correspondente',
      tag: 'CONTRATO',
      titulo: 'Contrato disponível',
      quando: 'Aprovação de cadastro antigo, enviado sem o aceite do termo.',
      texto:
        'Seu cadastro foi aprovado pela rede de negócios imobiliários LOVE SALE.\n\nPedimos que leia com atenção nosso contrato de prestação de serviços para operar na rede: [link_contrato]'
    },
    {
      id: 'Cód. 9',
      para: 'ADM interna',
      tag: 'CADASTRO',
      titulo: 'Cadastro alterado',
      quando: 'O correspondente reenvia o cadastro corrigido.',
      texto:
        'O correspondente [nome_completo] ([cod_correspondente]) alterou o cadastro [nome_cadastro] em [data_atualizacao].\n\nVeja as mudanças no histórico: [link_grid_correspondentes]'
    },
    {
      id: 'Cód. 10',
      para: 'Correspondente',
      tag: 'AVISOS',
      titulo: 'Cadastro inativado',
      quando: 'A ADM desativa o cadastro.',
      texto:
        '[nome_completo], seu cadastro de correspondente na Rede Love Sale foi desativado.\n\nSe quiser voltar a atuar com a rede, fale com a nossa equipe: [whatsapp_adm]'
    },
    {
      id: 'Cód. 11',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'CORREÇÃO NO SEU CADASTRO',
      botao: 'CORRIGIR MEU CADASTRO',
      quando: 'A ADM pede uma correção ou recusa um documento (Zap, e-mail e área de trabalho).',
      texto: 'Olá, [nome_completo]! Precisamos de um ajuste no seu cadastro:\n\n[motivo]',
      destaque: GESTOR
    },
    {
      id: 'Cód. 12',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'CADASTRO NÃO APROVADO',
      botao: 'FALAR COM O SUPORTE',
      quando: 'A ADM recusa o cadastro (Zap, e-mail e área de trabalho).',
      texto: 'Olá, [nome_completo]! Neste momento seu cadastro não foi aprovado.\n\nMotivo: [motivo]',
      destaque: GESTOR
    },
    {
      id: 'Cód. 13',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'CADASTRO DA CONTA BANCÁRIA',
      quando: 'Na tela, antes do cadastro 7. O botão Continuar abre o cadastro, onde a pessoa escolhe se cadastra a conta agora.',
      texto:
        'Olá, [nome_completo]! ❤️ O cadastro de conta bancária será opcional e irá servir para eventuais trocas de valores entre a rede e o correspondente.\n\nNa próxima tela, você escolhe se quer cadastrar agora.',
      destaque: 'Att: Equipe Love Sale'
    }
  ]);
  // Avisos da fila de consultas (SPC e pré-análise de crédito).
  const AVISOS = LS.mensagensPadrao.catalogar('correspondentes', {
    novoPedido: { para: 'ADM interna', quando: 'Quando um cadastro pede uma consulta.', titulo: 'Novo pedido [pedido] · [tipo]',
      texto: '[tipo] de [nome] ([codigo]). Prazo de resposta: [prazo] horas.' },
    atrasada: { para: ['ADM interna', 'Correspondente'], quando: 'Quando o prazo da consulta vence e, depois, a cada 2 horas.', titulo: 'Consulta atrasada · [pedido]',
      texto: '[pedido] · [tipo] de [nome] ([codigo]) passou do prazo de [prazo] h. Lembrete [lembrete].' },
    paraVoce: { para: 'Correspondente', quando: 'Quando a ADM escolhe o correspondente de um pedido.', titulo: 'Nova consulta para você · [pedido]',
      texto: 'A ADM enviou para você a [tipo] de [nome] ([codigo]).\nResponda em até [prazo] horas em Consultas para responder, na sua área de trabalho.' },
    respondida: { para: 'ADM interna', quando: 'Quando o correspondente responde a consulta pela área dele.', titulo: 'Consulta respondida · [pedido]',
      texto: '[correspondente] respondeu a [tipo] de [nome] ([codigo]): [resultado].' }
  });

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar, conferir e liberar correspondentes bancários parceiros da Rede Love Sale, pelo site (cadastro aberto) ou por link de convite.',
        'Garantir que só correspondentes aprovados e com o termo aceito apareçam para os corretores.',
        'Ligar corretores e compradores da rede a correspondentes dos bancos e das cidades de que precisam.'
      ]
    },
    {
      titulo: 'Vantagens do prestador de serviços',
      itens: [
        'Compradores com financiamento indicados por corretores de toda a rede, sem custo de captação.',
        'Perfil encontrado por banco, modalidade de crédito e cidade.',
        'A rede fica com 10% do que os bancos pagam pelo serviço de correspondência, só em negócio indicado e fechado.',
        'Tudo pelo app, sem mensalidade e sem vínculo empregatício.'
      ]
    },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'Cadastro aberto pelo site ou por convite (?ref=, só com o código de quem indicou), em 7 cadastros: básico, dados pessoais, empresa, credenciamento e equipe, atuação e serviços, bancos e crédito, dados bancários.',
        'A conta bancária é opcional: a mensagem antes do cadastro 7 pergunta se a pessoa quer cadastrar agora.',
        'O termo de prestação de serviços é aceito no cadastro 7. Se nome, CPF ou CNPJ mudarem, a pessoa aceita de novo.',
        'A ADM responde em até 48 horas: aprova, pede correção ou recusa. O certificado precisa ser conferido antes da aprovação.',
        'Aprovado, o correspondente fica ativo e aparece para os corretores. O financeiro confere banco e Pix à parte.',
        'Recusados podem ser reabertos e inativos podem ser reativados: nada é apagado.',
        'Após a aprovação, Meus dados é só consulta: mudanças são pedidas ao suporte.'
      ]
    }
  ];

  // Atalhos do alto de Meu cadastro (26/12/2026): secao desce até a etapa; v abre a página; act chama a ação do módulo.
  const ATALHOS = Object.freeze([
    { ico: '👤', txt: 'Dados pessoais', secao: 'dados-pessoais' },
    { ico: '🏢', txt: 'Minha empresa', secao: 'empresa' },
    { ico: '🪪', txt: 'Registro e equipe', secao: 'credenciamento' },
    { ico: '🧰', txt: 'Meus serviços', secao: 'atuacao-e-servicos' },
    { ico: '💳', txt: 'Bancos e crédito', secao: 'bancos-e-credito' },
    { ico: '🏦', txt: 'Conta bancária', secao: 'banco-e-pix' },
    { ico: '🕘', txt: 'Histórico', act: 'meu-hist' }
  ]);
  window.CorrespondentesDados = Object.freeze({
    etapas,
    ATALHOS,
    aceitesEnvio,
    STATUS,
    STATUS_FIN,
    CAMPOS_CONTA,
    CONTA,
    contaCompleta,
    ESTACOES_ADM,
    CERTIFICADO_EXEMPLO,
    COMPROVANTE_EXEMPLO,
    STATUS_ADM,
    PRAZO_ANALISE_H,
    ETAPA,
    FORMAS,
    EQUIPES,
    FAIXAS,
    SIMULADOR_CAIXA,
    SISTEMAS,
    CORRETORES,
    IMOVEIS,
    MENSAGENS,
    AVISOS,
    TUTORIAL,
    BANCOS,
    BANCOS_PAGAMENTO,
    PJ,
    documento,
    comConta
  });
})();
