/* Locatários · especificação dos seis cadastros, listas fechadas e estados (PDFs do Armando). */
window.LocatariosDados = (() => {
  'use strict';
  const F = (id, l, tipo = 'texto', extra = {}) => ({ id, l, tipo, ...extra });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const etapa = (slug, nome, titulo, secoes) => ({
    slug, nome, titulo, secoes: secoes.map((s, i) => ({ ...s, titulo: 'PARTE ' + (i + 1) + ' · ' + s.titulo }))
  });
  const cidades = ['Bertioga', 'Cubatão', 'Guarujá', 'Itanhaém', 'Mongaguá', 'Peruíbe', 'Praia Grande', 'Santos', 'São Vicente',
    'Caraguatatuba', 'Ilhabela', 'São Sebastião', 'Ubatuba', 'Cananéia', 'Iguape', 'Ilha Comprida'];
  // Catálogo local de referência, até integração com a tabela oficial de bairros da Love Sale.
  const bairros = {
    Bertioga: ['Centro', 'Indaiá', 'Riviera de São Lourenço', 'Vista Linda'],
    Cubatão: ['Centro', 'Vila Nova', 'Jardim Casqueiro', 'Vila Natal'],
    Guarujá: ['Pitangueiras', 'Enseada', 'Astúrias', 'Tombo', 'Vicente de Carvalho'],
    Itanhaém: ['Centro', 'Cibratel', 'Praia dos Sonhos', 'Belas Artes'],
    Mongaguá: ['Centro', 'Agenor de Campos', 'Vila Atlântica', 'Balneário Itaóca'],
    Peruíbe: ['Centro', 'Oásis', 'Estância Balneária', 'Guaraú'],
    'Praia Grande': ['Boqueirão', 'Guilhermina', 'Canto do Forte', 'Aviação', 'Ocian'],
    Santos: ['Gonzaga', 'Embaré', 'Boqueirão', 'Ponta da Praia', 'Aparecida', 'Campo Grande', 'Marapé', 'José Menino', 'Vila Mathias', 'Centro'],
    'São Vicente': ['Centro', 'Itararé', 'Gonzaguinha', 'Parque Bitaru', 'Catiapoã'],
    Caraguatatuba: ['Centro', 'Martim de Sá', 'Indaiá', 'Massaguaçu'],
    Ilhabela: ['Perequê', 'Vila', 'Barra Velha', 'Itaguassu'],
    'São Sebastião': ['Centro', 'Maresias', 'Boiçucanga', 'Juquehy'],
    Ubatuba: ['Centro', 'Itaguá', 'Praia Grande', 'Perequê-Açu'],
    Cananéia: ['Centro', 'Carijo', 'Acaraú', 'Porto Cubatão'],
    Iguape: ['Centro', 'Rocio', 'Barra do Ribeira', 'Icapara'],
    'Ilha Comprida': ['Boqueirão Norte', 'Pedrinhas', 'Balneário Adriana', 'Balneário Araçá']
  };
  const bairrosDaCidade = cidade => [...(bairros[cidade] || []), 'Outro'];
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  const bairrosCampos = [1, 2, 3].flatMap(n => [
    F('bairro_' + n, 'Bairro ' + n, 'select', { opcoesDe: d => bairrosDaCidade(d.cidade_busca), se: d => !!d.cidade_busca }),
    F('bairro_' + n + '_outro', 'Qual é o bairro ' + n + '?', 'texto', { se: d => d['bairro_' + n] === 'Outro' })
  ]);
  const tipos = ['Casa', 'Apartamento', 'Loja comercial'];
  const garantias = ['Fiador', 'Seguro fiança', 'Caução (até 3 aluguéis)', 'Título de capitalização'];
  const fiador = d => d.tipo_garantia === 'Fiador';
  const casado = d => ['Casado(a)', 'União estável'].includes(d.estado_civil);
  // Aceite no padrão "· VER TERMO" (16/12/2026): o link fica só em VER TERMO. Os textos (termos.js) são catalogados
  // no Controle de Termos pelo kit (LS.termos).
  const link = (id, titulo, texto) => {
    LS.termos.registrar('locatarios', id, {
      titulo: texto.replace(/\.$/, ''),
      texto: () => (window.LocatariosTermos?.[id]?.[1] || []).join('\n\n')
    });
    return F(id, titulo + texto, 'aceite', {
      span: 3, html: LS.termos.rotulo((titulo + texto).replace(/\.$/, ''), 'locatarios', id, { act: 'loc-termo', v: id })
    });
  };
  const aceites = [link('aceite_lgpd', 'Li e aceito a ', 'Política de Privacidade (LGPD).'),
    link('aceite_termos_rede', 'Li e aceito os ', 'termos da Rede Love Sale.'),
    link('autoriza_consulta_spc', 'Autorizo a ', 'consulta do meu CPF no SPC/Serasa.')];
  const etapas = [
    etapa('locatario', 'Locatário', 'Cadastro do locatário', [
      sec('IDENTIFICAÇÃO E CONTATO', 'Preencha como está no seu documento.', [
        F('nome_completo', 'Nome completo', 'texto', { span: 2 }), F('cpf', 'CPF', 'texto', { mask: 'cpf' }),
        F('whatsapp', 'WhatsApp com DDD', 'texto', { mask: 'tel' }),
        F('email', 'E-mail', 'email', { travado: true, semQuebra: true, span: 2 })
      ]),
      sec('PROFISSÃO E RENDA', 'Informe pelo menos uma renda bruta mensal declarada.', [
        // Identificadores legados preservados para rascunhos e registros existentes.
        F('profissao_marido', 'Profissão do titular', 'texto', { req: false, span: 2 }),
        F('renda_bruta_marido', 'Renda do titular', 'texto', { req: false, mask: 'moeda' }),
        F('profissao_esposa', 'Profissão do cônjuge ou parceiro(a)', 'texto', { req: false, span: 2 }),
        F('renda_bruta_esposa', 'Renda do cônjuge ou parceiro(a)', 'texto', { req: false, mask: 'moeda' })
      ]),
      sec('MORADORES E PETS', 'Informe quem vai morar no imóvel.', [
        F('qtd_moradores', 'Quantas pessoas vão morar?', 'select', { opcoes: Array.from({ length: 10 }, (_, i) => String(i + 1)) }),
        F('moradores', 'Moradores · nome, parentesco e idade', 'moradores', { req: false, span: 3 }),
        F('tem_animais', 'Tem animais de estimação?', 'bool'), F('animais', 'Quais animais?', 'texto', { span: 2, se: d => d.tem_animais === 'Sim' })
      ]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Conte como chegou à rede e suas necessidades.', [
        // Entrada aberta ou por convite (?ref=CRT/LID/ADM): o kit acrescenta "Convite / Indicação da rede" e o código travado.
        ...LS.convite.campos({ id: 'origem_cadastro', opcoes: ['Corretor', 'Redes sociais', 'Indicação', 'Outro'], req: true, modulo: 'locatarios' }),
        F('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }), F('acessibilidade', 'Algum morador precisa de acessibilidade?', 'bool', {
          span: 2 }),
        F('acessibilidade_qual', 'Qual a necessidade?', 'texto', { span: 3, se: d => d.acessibilidade === 'Sim' })
      ]),
      sec('ACEITES OBRIGATÓRIOS', 'Leia e aceite os três termos antes de continuar.', aceites)
    ]),
    etapa('imovel', 'Imóvel', 'Perfil do imóvel', [
      sec('ONDE', 'Escolha uma cidade do litoral paulista e três bairros.', [
        F('cidade_busca', 'Cidade onde busca imóvel', 'select', { opcoes: cidades, span: 2 }),
        F('cod_imovel', 'Código do imóvel de interesse', 'texto', { req: false, ph: 'IMV-0345' }),
        ...bairrosCampos
      ]),
      sec('COMO', 'Escolha uma opção por pergunta.', [
        F('tipo_imovel', 'Tipo de imóvel', 'chips', { opcoes: tipos, span: 3 }),
        F('dormitorios', 'Quantos dormitórios?', 'chips', { opcoes: ['1', '2', '3', '4 ou mais'], span: 3 }),
        F('tipo_garagem', 'Tipo de garagem', 'chips', { opcoes: ['Não preciso', 'Para 1 ou mais automóveis', 'Outro'], span: 3 }),
        F('garagem_outro', 'Qual garagem?', 'texto', { span: 3, se: d => d.tipo_garagem === 'Outro' }),
        F('mobilias', 'Mobílias?', 'chips', { opcoes: ['Todas', 'Só armários de cozinha', 'Não preciso', 'Com ou sem'], span: 3 })
      ]),
      sec('QUANTO', 'Informe o valor total. O comprometimento ideal é até 33%.', [
        F('valor_total_max', 'Valor máximo de aluguel, IPTU e condomínio somados', 'texto', { mask: 'moeda', span: 2 }),
        F('percentual_comprometimento', 'Comprometimento da renda', 'comprometimento', { req: false })
      ]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe suas preferências de mudança.', [
        F('data_mudanca', 'Data desejada de mudança', 'texto', { mask: 'data' }),
        F('precisa_lazer', 'Precisa de área de lazer ou piscina?', 'chips', { opcoes: ['Sim', 'Não', 'Tanto faz'], span: 2 }),
        F('tempo_locacao', 'Quanto tempo pretende ficar?', 'chips', { opcoes: ['Até 1 ano', '1 a 3 anos', 'Mais de 3 anos'], span: 3 })
      ])
    ]),
    etapa('garantia', 'Garantia', 'Garantia da locação', [
      sec('GARANTIA', 'Escolha uma garantia.', [F('tipo_garantia', 'Qual garantia você prefere?', 'chips', { opcoes: garantias, span: 3 })]),
      sec('DADOS DO FIADOR', 'O fiador deverá fazer o próprio cadastro e aceite.', [
        F('fiador_nome', 'Nome do fiador', 'texto', { se: fiador, span: 2 }), F('fiador_cpf', 'CPF do fiador', 'texto', { mask: 'cpf', se: fiador }),
        F('fiador_whatsapp', 'WhatsApp do fiador', 'texto', { mask: 'tel', se: fiador }), F('fiador_imovel_proprio', 'Tem imóvel próprio?', 'bool', { se:
          fiador })
      ]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe detalhes da garantia.', [
        F('caucao_parcelas', 'Em quantas vezes pode pagar a caução?', 'chips', { opcoes: ['À vista', '2×', '3×'], span: 3, se: d =>
          d.tipo_garantia === garantias[2] }),
        F('fiador_cidade_imovel', 'Cidade do imóvel do fiador', 'texto', { se: d => fiador(d) && d.fiador_imovel_proprio === 'Sim' }),
        F('simular_seguro', 'Quer receber simulação do seguro fiança?', 'bool', { se: d => d.tipo_garantia === garantias[1], span: 2 })
      ])
    ]),
    etapa('pessoais', 'Pessoais', 'Dados pessoais', [
      sec('DOCUMENTO E ESTADO CIVIL', 'Confira os dados do cadastro básico e complete os demais.', [
        F('i_nome', 'Nome completo', 'texto', { travado: true, resumo: false }),
        F('i_cpf', 'CPF', 'texto', { travado: true, resumo: false }), F('i_cidade', 'Cidade onde busca imóvel', 'texto', { travado: true, resumo: false }),
        F('rg', 'RG', 'texto', { mask: 'rg' }), F('profissao', 'Profissão', 'texto', { span: 2 }),
        F('estado_civil', 'Estado civil', 'chips', { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)'], span: 3 })
      ]),
      sec('ENDEREÇO E CONTATO', 'Informe seu endereço atual.', [
        F('cep', 'CEP', 'texto', { mask: 'cep', enderecoCep: { numero: 'numero_complemento' } }),
        F('logradouro', 'Rua / Logradouro', 'texto', { span: 2 }),
        F('bairro', 'Bairro'), F('cidade', 'Cidade'), F('estado', 'UF', 'select', { opcoes: UFS }),
        F('numero_complemento', 'Número e complemento'), F('telefone', 'Telefone (DDD)', 'texto', { mask: 'tel', req: false })
      ]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe sua situação atual.', [
        F('nome_conjuge', 'Nome do cônjuge', 'texto', { span: 2, se: casado }), F('cpf_conjuge', 'CPF do cônjuge', 'texto', { mask: 'cpf', se: casado }),
        F('mora_aluguel', 'Mora de aluguel hoje?', 'bool')
      ])
    ]),
    etapa('referencias', 'Referências', 'Referências', [
      sec('LOCAÇÃO ANTERIOR', 'Se já alugou antes, informe a referência.', [F('ref_locacao_nome', 'Imobiliária ou proprietário anterior', 'texto', { req:
        false, span: 2 }),
        F('ref_locacao_tel', 'Telefone da referência', 'texto', { mask: 'tel', req: false }), F('ref_locacao_tempo', 'Tempo da locação anterior', 'texto', {
          req: false })]),
      sec('REFERÊNCIA PESSOAL OU COMERCIAL', 'Informe uma referência.', [F('ref_pessoal_nome', 'Nome da referência', 'texto', { span: 2 }),
        F('ref_pessoal_tel', 'Telefone da referência', 'texto', { mask: 'tel' })]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe os detalhes adicionais.', [F('autoriza_contato_ref', 'Autoriza o contato com suas referências?', 'bool', {
        span: 2 }),
        F('atraso_aluguel', 'Teve atraso de aluguel nos últimos 2 anos?', 'bool', { span: 2 }),
        F('atraso_detalhe', 'Conte rapidamente', 'texto', { se: d => d.atraso_aluguel === 'Sim' }), F('motivo_mudanca', 'Motivo da mudança', 'area', { span:
          3 })])
    ]),
    etapa('comunicacao', 'Comunicação', 'Comunicação', [
      sec('CANAIS E HORÁRIOS', 'Marque todos que se aplicam.', [F('canais', 'Canais preferidos', 'multi', { opcoes: ['WhatsApp', 'Telefone', 'E-mail'],
        span: 3 }),
        F('horario_contato', 'Melhor horário para contato', 'multi', { opcoes: ['Manhã', 'Tarde', 'Noite'], span: 3 }),
        F('horario_visitas', 'Melhor horário para visitas', 'multi', { opcoes: ['Dias úteis', 'Sábado', 'Domingo'], span: 3 }),
        F('aceite_ofertas', 'Aceito receber imóveis no app e por e-mail.', 'aceite', { span: 3 }),
        F('app_notificacoes', 'Ativar notificações do aplicativo (opcional).', 'aceite', { req: false, span: 3 })]),
      sec('INFORMAÇÕES COMPLEMENTARES', 'Informe suas preferências de recebimento.', [F('ofertas_zap', 'Quer receber imóveis novos pelo WhatsApp?', 'bool',
        { span: 2 }),
        F('frequencia_ofertas', 'Com que frequência?', 'chips', { opcoes: ['Na hora', '1× por dia', '1× por semana'], span: 3, se: d =>
          d.ofertas_zap === 'Sim' }),
        F('decisor', 'Alguém mais decide a locação com você?', 'bool', { span: 3 }),
        F('decisor_nome', 'Nome', 'texto', { span: 2, se: d => d.decisor === 'Sim' }),
        F('decisor_whatsapp', 'WhatsApp com DDD', 'texto', { mask: 'tel', se: d => d.decisor === 'Sim' })])
    ])
  ];
  // RL-27 · transições são controladas pela API, não pelo desenho.
  const ST = { CONV: 'CONVIDADO', INCOMP: 'CADASTRO INCOMPLETO', SEMINT: 'SEM INTERESSE', OFERTAS: 'RECEBE OFERTAS',
    NOVO: 'NOVO LOCATÁRIO – PENDENTE', VERIF: 'EM VERIFICAÇÃO', OK: 'VERIFICADO', FALTA: 'FALTA INFORMAÇÕES',
    REC: 'RECUSADO', AGU: 'APROVADO – AGUARDANDO CORRETOR', APROV: 'APROVADO – PERFIL INCOMPLETO',
    COMPLETO: 'PERFIL COMPLETO – AGUARDANDO APROVAÇÃO', LOC: 'CADASTRO APROVADO PARA LOCAÇÃO', VENC: 'VENCIDO' };
  const cores = { NOVO: 'amarelo', VERIF: 'azul', OK: 'azul', FALTA: 'vermelho', REC: 'cinza', AGU: 'azul', APROV: 'azul',
    COMPLETO: 'amarelo', LOC: 'verde', VENC: 'vermelho' };
  const cor = status => cores[Object.keys(ST).find(k => ST[k] === status)] || 'cinza';
  // Recusa: os três motivos da RL-16 e os demais, que exigem uma explicação.
  const MOTIVOS_RECUSA = ['SPC', 'Renda', 'Garantia', 'Desistência do locatário', 'Dados divergentes ou falsos', 'Sem retorno do locatário', 'Outro'];
  const MOTIVOS_OBJETIVOS = MOTIVOS_RECUSA.slice(0, 3);
  // Explicação do status mostrada à ADM ao clicar no selo.
  const STATUS_ADM = {
    [ST.NOVO]: 'O cadastro básico foi recebido. Envie a consulta SPC para a fila.',
    [ST.VERIF]: 'A consulta SPC e a análise de renda estão em andamento.',
    [ST.OK]: 'SPC e renda foram respondidos. A ADM pode decidir sobre o cadastro básico.',
    [ST.FALTA]: 'Aguarde o locatário corrigir e reenviar o cadastro.',
    [ST.REC]: 'A ADM recusou ou inativou este cadastro. Ele pode ser reaberto pela ficha.',
    [ST.AGU]: 'O cadastro básico foi aprovado. Escolha o corretor que fará o atendimento.',
    [ST.APROV]: 'O locatário está completando o perfil.',
    [ST.COMPLETO]: 'O perfil está completo. Confira a garantia antes de aprovar.',
    [ST.LOC]: 'O locatário está aprovado para escolher um imóvel dentro da validade.',
    [ST.VENC]: 'A validade de 90 dias terminou. O cadastro pode ser reaberto pela ficha.'
  };
  const ESTACOES_ADM = [
    { v: 'novos', txt: 'Novos cadastros', guia: 'Receber ou pedir ajuste', adm: true, col: ['Imóvel', 'Renda'] },
    { v: 'verificacoes', txt: 'SPC e Renda', guia: 'Conferir os dois resultados', adm: true, col: ['SPC', 'Renda'] },
    { v: 'escolher-corretor', txt: 'Escolher corretor', guia: 'Definir quem vai atender', adm: true, col: ['Imóvel', 'Indicador'] },
    { v: 'preenchendo-perfil', txt: 'Preenchendo perfil', guia: 'Acompanhar o aceite de 12 h', col: ['Corretor', 'Aceite'] },
    { v: 'completos', txt: 'Conferir garantia', guia: 'Conferir e liberar por 90 dias', adm: true, col: ['Garantia', 'Corretor'] }
  ];
  const TUTORIAL = [{ titulo: 'Para que serve', itens: ['Receber pedidos de imóveis de locação no litoral de SP.'] },
    { titulo: 'Vantagens', itens: ['Acompanhar o atendimento com um corretor da rede.'] },
    { titulo: 'Regras em resumo', itens: ['Três etapas básicas, verificação, três etapas de perfil e aprovação por 90 dias.'] }];
  // Preserva os valores antigos sem apagar respostas; novas informações são confirmadas pelo usuário.
  const normalizar = d => {
    for (const n of [1, 2, 3]) {
      const k = 'bairro_' + n;
      if (d[k] && !bairrosDaCidade(d.cidade_busca).includes(d[k])) {
        d[k + '_outro'] = d[k];
        d[k] = 'Outro';
      }
    }
    if (d.endereco && !d.endereco_migrado && !d.logradouro) {
      const [rua, bairro, cidade] = d.endereco.split(',').map(x => x.trim());
      d.logradouro = rua;
      if (bairro)
        d.bairro = bairro;
      if (cidade)
        d.cidade = cidade;
      if (!d.estado && cidades.includes(cidade))
        d.estado = 'SP';
      d.endereco_migrado = true;
    }
    if (d.decisor && !['Sim', 'Não'].includes(d.decisor)) {
      d.decisor_anterior = d.decisor;
      d.decisor = /^ninguém$/i.test(d.decisor.trim()) ? 'Não' : 'Sim';
      if (d.decisor === 'Sim' && !d.decisor_nome)
        d.decisor_nome = d.decisor_anterior;
    }
    return d;
  };
  return { etapas, cidades, bairrosDaCidade, tipos, garantias, aceites, ST, STATUS_ADM, MOTIVOS_RECUSA, MOTIVOS_OBJETIVOS, ESTACOES_ADM, cor, TUTORIAL, normalizar };
})();
