/* Correspondentes Bancários · especificação do cadastro (Cadastros v5, Grids, Mensagens v2, Termos v2).
   Só descreve o módulo: etapas, campos, mensagens, tutorial e status. O desenho vem do kit (lib/kit).
   Regras de negócio resumidas em regrasimportantes.md › Correspondentes Bancários. */
(() => {
  'use strict';
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const multi = (id, l, opcoes, o = {}) => f(id, l, 'multi', { opcoes, ...o });
  const bool = (id, l, o = {}) => f(id, l, 'bool', o);
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  const PJ = d => /CNPJ/.test(d.tipo_pessoa || '');
  const empresa = d => ['Empresa correspondente', 'Autônomo com CNPJ'].includes(d.forma_atuacao);
  const BANCOS = ['Caixa Econômica Federal', 'Itaú', 'Santander', 'Banco do Brasil', 'Bradesco', 'Outros'];
  // Amostra para o protótipo; o sistema real carrega a lista oficial (código COMPE) do backend.
  const BANCOS_PAGAMENTO = [
    '001 · Banco do Brasil',
    '104 · Caixa Econômica Federal',
    '341 · Itaú',
    '237 · Bradesco',
    '033 · Santander',
    '260 · Nubank',
    '077 · Inter',
    '336 · C6 Bank',
    '756 · Sicoob',
    '748 · Sicredi'
  ];

  const etapas = [
    {
      slug: 'basico',
      nome: 'Básico',
      titulo: 'Cadastro básico',
      sub: 'Preencha seus dados para cadastrar-se na rede.',
      secoes: [
        sec('PARTE 1 · SEUS DADOS', 'Preencha como está no seu documento.', [
          f('nome_completo', 'Nome completo', 'texto', { span: 2 }),
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
          chips('tipo_pessoa', 'Você vai se cadastrar como', ['Pessoa física (CPF)', 'Pessoa jurídica (CNPJ)']),
          f('cpf_cnpj', 'CPF ou CNPJ', 'texto', { mask: 'doc', se: d => !!d.tipo_pessoa }),
          f('rg', 'RG', 'texto', { se: d => !PJ(d) }),
          chips('estado_civil', 'Estado civil', ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'], { span: 3 })
        ]),
        sec('PARTE 2 · ENDEREÇO COMERCIAL', 'Digite o CEP, confira e complete o endereço.', [
          f('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: { estado: 'uf' } }),
          f('logradouro', 'Rua ou avenida', 'texto', { span: 2 }),
          f('numero', 'Número', 'texto', { ph: '' }),
          f('complemento', 'Complemento', 'texto', { req: false, ph: 'Sala, andar…' }),
          f('bairro', 'Bairro'),
          f('cidade', 'Cidade', 'texto', { span: 2 }),
          f('uf', 'Estado', 'select', { opcoes: UFS })
        ]),
        sec('PARTE 3 · CONTATO', 'Informe seu telefone e e-mail.', [
          f('email', 'E-mail de login', 'email', { travado: true, span: 2, dica: 'É o e-mail da sua conta. Para trocar, fale com o suporte.' }),
          f('telefone', 'WhatsApp com DDD', 'texto', { mask: 'tel' })
        ])
      ]
    },
    {
      slug: 'trabalho-atual',
      nome: 'Trabalho atual',
      titulo: 'Trabalho atual',
      sub: 'Informe sua atuação como correspondente.',
      secoes: [
        sec('PARTE 1 · EMPRESA E CREDENCIAMENTO', 'Informe sua forma de atuação e anexe o certificado.', [
          chips('forma_atuacao', 'Como você atua?', ['Empresa correspondente', 'Autônomo com CNPJ', 'Autônomo com CPF'], { span: 3 }),
          f('empresa', 'Empresa', 'texto', { span: 2, se: empresa }),
          f('cnpj_empresa', 'CNPJ da empresa', 'texto', { mask: 'cnpj', se: empresa }),
          chips('funcao', 'Sua função', ['Sócio', 'Gerente', 'Analista de crédito', 'Outra'], {
            span: 2,
            se: d => d.forma_atuacao === 'Empresa correspondente'
          }),
          f('funcao_outra', 'Qual função?', 'texto', { se: d => d.forma_atuacao === 'Empresa correspondente' && d.funcao === 'Outra' }),
          f('anos_profissao', 'Anos de profissão', 'texto', { mask: 'num', ph: 'Ex.: 5' }),
          f('certificado', 'Certificado de correspondente (PDF ou JPG até 5 MB)', 'upload', {
            camera: true,
            span: 2,
            req: false,
            anexoLocal: true,
            dica: 'A ADM só verifica o cadastro com o certificado conferido.'
          }),
          // Por convite (?ref=CODIGO) fica travado com o código; entrada direta pelo site continua digitável.
          f('quem_indicou', 'Quem indicou você para a rede?', 'texto', { span: 3, travado: d => !!d.origem_ref })
        ]),
        sec('PARTE 2 · ENDEREÇO DA EMPRESA', 'Informe o CEP e o endereço da empresa.', [
          f('empresa_cep', 'CEP da empresa', 'texto', { mask: 'cep', enderecoCep: { prefixo: 'empresa_', estado: 'uf' }, se: empresa }),
          f('empresa_logradouro', 'Rua ou avenida', 'texto', { span: 2, se: empresa }),
          f('empresa_numero', 'Número', 'texto', { se: empresa, ph: '' }),
          f('empresa_complemento', 'Complemento', 'texto', { se: empresa, req: false, ph: 'Sala, andar…' }),
          f('empresa_bairro', 'Bairro', 'texto', { se: empresa }),
          f('empresa_cidade', 'Cidade', 'texto', { se: empresa, span: 2 }),
          f('empresa_uf', 'Estado', 'select', { se: empresa, opcoes: UFS })
        ]),
        sec('PARTE 3 · ÁREA DE ATUAÇÃO', 'Informe as cidades onde atende e os serviços que realiza.', [
          f('cidade_moradia', 'Cidade de moradia'),
          f('cidades_atuacao', 'Cidades em que pode atuar', 'area', { span: 2, linhas: 3, ph: 'Ex.: Santos, São Vicente, Guarujá' }),
          bool('emite_itbi', 'Você emite guia de ITBI?'),
          f('obs_itbi', 'Observações sobre ITBI', 'texto', { span: 2, req: false, se: d => d.emite_itbi === 'Sim', ph: '' }),
          bool('escritura_presencial', 'Faz escrituras presenciais?'),
          bool('escritura_gov', 'Faz escrituras via gov.br?'),
          f('obs_gov', 'Observações sobre escrituras via gov.br', 'texto', { req: false, se: d => d.escritura_gov === 'Sim', ph: '' }),
          bool('verifica_restricoes', 'Verifica restrições SPC, Serasa e internas dos bancos?', { span: 3 })
        ]),
        sec('PARTE 4 · BANCOS E EQUIPE', 'Selecione os bancos e informe sua equipe.', [
          multi('bancos_correspondencia', 'Bancos em que faz correspondência bancária', BANCOS, { span: 3 }),
          f('outros_bancos', 'Quais outros bancos?', 'area', { span: 3, linhas: 2, se: d => (d.bancos_correspondencia || []).includes('Outros') }),
          chips('equipe', 'Possui assistentes ou trabalha sozinho(a)?', ['Sozinho(a)', 'Com assistentes'], { span: 3 }),
          f('detalhe_equipe', 'Detalhe da equipe', 'area', { req: false, span: 3, linhas: 2, se: d => d.equipe === 'Com assistentes' })
        ])
      ]
    },
    {
      slug: 'banco-e-pix',
      nome: 'Banco e Pix',
      titulo: 'Conta bancária e Pix',
      sub: 'Informe seus dados bancários e Pix. Somente você, a ADM autorizada e o financeiro têm acesso.',
      aviso: 'A Rede Love Sale usará a conta informada para fazer os repasses devidos a você em futuras transações imobiliárias com financiamento bancário. Confira os dados bancários antes de continuar.',
      secoes: [
        sec('PARTE 1 · CONTA BANCÁRIA', 'Informe os dados da conta conforme o banco. A conta precisa estar no seu nome ou no seu CNPJ.', [
          f('banco', 'Banco', 'select', { opcoes: BANCOS_PAGAMENTO }),
          f('agencia', 'Agência', 'texto', { mask: 'num', ph: LS.exemplos.agencia }),
          f('numero_conta', 'Número da conta com dígito', 'texto', { ph: LS.exemplos.conta }),
          chips('tipo_conta', 'Tipo de conta', ['Corrente', 'Poupança'], { span: 3 }),
          f('favorecido_nome', 'Nome do favorecido', 'texto', { span: 2, travado: true, dica: 'Igual ao cadastro básico.' }),
          f('favorecido_cpf_cnpj', 'CPF ou CNPJ do favorecido', 'texto', { travado: true })
        ]),
        sec('PARTE 2 · PIX', 'Informe o tipo e a chave Pix.', [
          chips('tipo_chave_pix', 'Tipo da chave Pix', ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória'], { span: 3 }),
          f('chave_pix', 'Chave Pix', 'texto', { span: 2, se: d => !!d.tipo_chave_pix, ph: '' })
        ]),
        sec('PARTE 3 · AUTORIZAÇÃO', 'Leia e marque a autorização obrigatória.', [
          f('aceite_banco', 'Li e aceito o Termo de Uso dos Dados Bancários e Pix', 'aceite', { span: 3, termo: 'banco' })
        ]),
        {
          ...sec('PARTE 4 · INFORMAÇÕES COMPLEMENTARES', 'Preencha as informações complementares.', [
            f('comprovante_bancario', 'Comprovante bancário (opcional)', 'upload', {
              camera: true,
              req: false,
              span: 3,
              anexoLocal: true,
              dica: 'Só você, a ADM e o financeiro veem este arquivo.'
            }),
            bool('emite_nf', 'Você emite nota fiscal?', { req: false })
          ]),
          sugestao: true
        }
      ]
    },
    {
      slug: 'especialidades',
      nome: 'Especialidades',
      titulo: 'Especialidades de crédito',
      sub: 'Informe as modalidades de crédito que atende.',
      secoes: [
        sec('PARTE 1 · MODALIDADES DE CRÉDITO', 'Selecione as modalidades e a faixa de valor dos imóveis.', [
          multi('modalidades', 'Modalidades que atende', ['SBPE', 'MCMV', 'FGTS', 'Pró-Cotista', 'Outra'], { span: 3 }),
          f('outra_modalidade', 'Qual outra modalidade?', 'texto', { span: 3, se: d => (d.modalidades || []).includes('Outra') }),
          chips('faixa_valor', 'Faixa de valor dos imóveis', ['Até R$ 350 mil', 'R$ 350 mil a R$ 1,5 mi', 'Acima de R$ 1,5 mi', 'Qualquer valor'], { span: 3 })
        ]),
        sec('PARTE 2 · OUTROS PRODUTOS', 'Selecione os outros produtos que oferece.', [
          multi('produtos', 'Outros produtos', ['Consórcio', 'Home equity', 'Crédito com garantia', 'Nenhum'], { span: 3, req: false, exclusivo: 'Nenhum' })
        ]),
        sec('PARTE 3 · AUTORIZAÇÕES', 'Leia e marque as autorizações obrigatórias.', [
          f('aceite_consulta', 'Autorizo a consulta SPC/Serasa para a análise do meu cadastro', 'aceite', { span: 3, termo: 'credito' }),
          f('declaracao_veracidade', 'Declaro que as informações dos cadastros são verdadeiras', 'aceite', { span: 3 })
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
  // Aceites exigidos no resumo antes de ENVIAR CADASTRO (LGPD + os três já marcados nas etapas 3 e 4).
  const aceitesEnvio = [
    f('aceite_lgpd', 'Li e aceito o Termo de Uso de Dados (LGPD)', 'aceite', { span: 3, termo: 'lgpd' }),
    etapas[2].secoes[2].campos[0],
    etapas[3].secoes[2].campos[0],
    etapas[3].secoes[2].campos[1]
  ];

  // Status (Grids pp. 1–5). Cor por significado.
  const STATUS = {
    concluido: { txt: 'CADASTRO CONCLUÍDO – AGUARDANDO VERIFICAÇÃO', cor: 'amarelo' },
    corrigir: { txt: 'FALTA INFORMAÇÕES', cor: 'vermelho' },
    verificado: { txt: 'VERIFICADO – CONTRATO PENDENTE', cor: 'azul' },
    ativo: { txt: 'VERIFICADO – ATIVO', cor: 'verde' },
    inativo: { txt: 'INATIVO', cor: 'cinza' }
  };
  const STATUS_FIN = {
    conferir: { txt: 'A CONFERIR', cor: 'amarelo' },
    conferido: { txt: 'DADOS CONFERIDOS', cor: 'verde' },
    divergente: { txt: 'DIVERGENTE', cor: 'vermelho' }
  };
  const ESTACOES_ADM = [
    { v: 'g1', txt: 'Conferir documentos', guia: 'Certificado e comprovante.', adm: true },
    { v: 'g2', txt: 'Verificar cadastro', guia: 'Verifique para liberar o contrato.', adm: true },
    { v: 'g3', txt: 'Aguardando contrato', guia: 'Acompanhe o aceite do contrato.' }
  ];
  const CERTIFICADO_EXEMPLO = 'certificado_correspondente.pdf';
  const COMPROVANTE_EXEMPLO = 'comprovante_bancario.pdf';
  const STATUS_ADM = {
    g1: { txt: 'A conferir', desc: 'O cadastro foi enviado e aguarda a conferência do certificado e, se enviado, do comprovante bancário pela ADM.' },
    g2: { txt: 'A verificar', desc: 'Os documentos foram conferidos. A ADM pode verificar o cadastro e liberar o contrato.' },
    g3: { txt: 'Contrato pendente', desc: 'O cadastro foi verificado. O correspondente precisa aceitar o contrato para atuar na rede.' },
    corrigir: {
      txt: 'Travado · corrigir cadastro',
      desc: 'A ADM pediu um ajuste. O cadastro fica na primeira estação até o correspondente reenviar as etapas indicadas.'
    },
    ativo: { txt: 'Ativo', desc: 'O correspondente aceitou o contrato e está disponível para os corretores.' },
    inativo: { txt: 'Inativo', desc: 'A ADM desativou o cadastro. O correspondente fica indisponível para os corretores.' }
  };

  // Mensagens v2 (Cód. 1 a 10) e aviso de ajuste no protótipo. Não inventar códigos LS-xxxx: a faixa oficial é definida pelo gestor.
  // Cód. 7 ajustado: o perfil só aparece aos corretores depois do aceite do contrato.
  const MENSAGENS = [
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
        '[nome_completo], seu cadastro está na etapa [etapa_atual] de 4.\n\nFaltam [etapas_faltantes] cadastros para concluir; tudo o que você já preencheu está salvo.\n\nContinue de onde parou: [link_acesso]'
    },
    {
      id: 'Cód. 5',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'Cadastro enviado',
      quando: 'Envio do cadastro completo.',
      texto:
        'PARABÉNS, [nome_completo]! Seus cadastros foram concluídos com sucesso.\n\nA ADM da Rede Love Sale vai conferir seus dados e o certificado. Use Acompanhar cadastro no menu da conta para ver o andamento.'
    },
    {
      id: 'Cód. 6',
      para: 'ADM interna',
      tag: 'CADASTRO',
      titulo: 'Novo correspondente',
      quando: 'Nova linha no Grid 1.',
      texto:
        'Novo correspondente: [nome_completo] ([cod_correspondente]), [cidade_moradia].\n\nBancos: [bancos_correspondencia] · Modalidades: [modalidades] · Cidades: [cidades_atuacao].\n\nConfira e verifique no grid: [link_grid_correspondentes].'
    },
    {
      id: 'Cód. 7',
      para: 'Correspondente',
      tag: 'CADASTRO',
      titulo: 'Cadastro verificado',
      quando: 'A ADM verifica o cadastro.',
      texto:
        '[nome_completo], seu cadastro foi verificado e analisado pela Rede Love Sale. Meus parabéns, seja muito bem-vindo(a) à Rede LOVE SALE.\n\nFalta aceitar o contrato de prestação de serviços. Depois do aceite, você poderá aparecer para os corretores e receber pedidos de trabalho.'
    },
    {
      id: 'Cód. 8',
      para: 'Correspondente',
      tag: 'CONTRATO',
      titulo: 'Contrato disponível',
      quando: 'Logo após a verificação.',
      texto:
        'Seu cadastro foi aprovado pela rede de negócios imobiliários LOVE SALE.\n\nPedimos que leia com atenção nosso contrato de prestação de serviços para operar na rede: [link_contrato]'
    },
    {
      id: 'Cód. 9',
      para: 'ADM interna',
      tag: 'CADASTRO',
      titulo: 'Cadastro alterado',
      quando: 'Alteração registrada no Grid 3.',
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
      titulo: 'Ajuste solicitado no cadastro',
      quando: 'A ADM pede um ajuste ou aponta um documento com erro.',
      texto: 'A equipe Love Sale pediu um ajuste no cadastro [cod_correspondente]: [motivo]\n\nAbra Acompanhar cadastro para corrigir e reenviar.'
    }
  ];

  const TUTORIAL = [
    {
      titulo: 'Para que serve',
      itens: [
        'Cadastrar, conferir e liberar correspondentes bancários parceiros da Rede Love Sale, pelo site (cadastro aberto) ou por link de convite.',
        'Garantir que só correspondentes verificados e com contrato aceito apareçam para os corretores.',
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
        'Cadastro aberto pelo site ou por convite (?ref=, só com o código de quem indicou), em 4 etapas: básico, trabalho atual, banco e Pix, especialidades de crédito.',
        'Resumo com EDITAR por bloco e quatro aceites antes de ENVIAR CADASTRO; o código COR é gerado no envio.',
        'A ADM interna confere os dados e o certificado e verifica; o financeiro confere banco e Pix à parte.',
        'Depois da verificação, o correspondente aceita o contrato; só então aparece para os corretores.',
        'Após a aprovação, Meus dados é só consulta: mudanças são pedidas ao suporte.'
      ]
    }
  ];

  window.CorrespondentesDados = Object.freeze({
    etapas,
    aceitesEnvio,
    STATUS,
    STATUS_FIN,
    ESTACOES_ADM,
    CERTIFICADO_EXEMPLO,
    COMPROVANTE_EXEMPLO,
    STATUS_ADM,
    MENSAGENS,
    TUTORIAL,
    BANCOS,
    BANCOS_PAGAMENTO,
    PJ
  });
})();
