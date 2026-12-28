/* Escreventes de Cartório · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Caminho: Indicado → Link enviado → (preenchendo) → Novo escrevente: pendente → Em verificação → Verificado: SPC respondido
     → Aprovado na rede, ou Recusado. A consulta de SPC usa a fila dos Correspondentes (ls-consultas-v1).
   Toda mudança fica em API.acoes, com status, histórico e mensagem padrão. As telas só chamam estas funções.
   Dados 100% fictícios, guardados no navegador, na chave ns do catálogo (lib/modulos.js). */
window.ApiEscreventes = (() => {
  'use strict';

  const D = window.EscreventesDados;
  const V = window.ValidacaoEscreventes;
  const ST = D.ST;
  const MOD = LS.modulos.obter('escreventes');
  const SUPERADMIN = 'SUPERADMIN';
  const RESULTADO_SPC = Object.freeze({ SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' });
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');
  const filaSpc = () => window.ApiCorrespondentes?.consultas || null;

  // ---------- cadastros fictícios iniciais: um em cada situação ----------
  const ADM_EXEMPLO = 'Armando (ADM)';
  const CORRETOR_EXEMPLO = 'Mariana Lopes · (13) 99700-1001';
  const zap = n => LS.mascara('tel', '1399' + String(7204000 + n * 1371));
  const indicado = (n, nome) => ({ nome_completo: nome, whatsapp: zap(n), quem_indicou: CORRETOR_EXEMPLO });
  const completo = (n, nome, nascimento, cartorio, cidade, extras = {}) => ({
    ...indicado(n, nome),
    cpf: LS.cpfTeste(642300000 + n),
    data_nascimento: nascimento,
    email: nome.split(' ')[0].normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase() + '.esc' + n + '@example.invalid',
    como_conheceu: LS.cadastroBasico.INDICADO_CORRETOR,
    corretor_indicacao: 'Mariana Lopes · Santos',
    observacoes_basico: '',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    aceite_termos_rede: true,
    autoriza_consulta_spc: true,
    autoriza_oportunidades: false,
    rg: '4' + n + '.215.63' + n + '-' + n,
    rg_orgao_uf: 'SSP/SP',
    estado_civil: 'Casado(a)',
    anexo_documento_foto: 'documento-com-foto.pdf',
    cep_residencial: '11060-001',
    endereco_residencial: 'Rua Exemplo',
    numero_residencial: String(100 + n),
    complemento_residencial: 'Apto ' + n + '1',
    bairro_residencial: 'Gonzaga',
    cidade_uf_residencial: 'Santos – SP',
    anexo_comprovante_residencia: 'comprovante-de-residencia.pdf',
    ddd_telefone: '13',
    telefone: '3300-40' + String(n).padStart(2, '0'),
    nome_cartorio: cartorio,
    telefone_cartorio: '(13) 3300-50' + String(n).padStart(2, '0'),
    cep_cartorio: '11060-002',
    endereco_cartorio: 'Avenida Exemplo',
    numero_cartorio: String(200 + n),
    complemento_cartorio: 'Sala ' + n,
    bairro_cartorio: 'Centro',
    cidade_cartorio: cidade,
    tabeliao_responsavel: 'Osvaldo Exemplo Prates',
    email_servicos: 'escrituras' + n + '@example.invalid',
    tabeliao_ciente: 'Sim',
    cargo: 'Escrevente autorizado',
    tempo_cartorio: '4 anos',
    servicos: ['Escritura de compra e venda', 'Procurações'],
    atendimento: 'Os dois',
    dias_atendimento: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'],
    horario_atendimento_inicio: '09:00',
    horario_atendimento_fim: '17:00',
    trabalhou_outro_cartorio: 'Não',
    canais_preferidos: ['Zap', 'E-mail'],
    melhor_horario: 'Qualquer horário',
    dias_contato: ['Segunda a sexta'],
    conhece_corretor_rede: 'Não',
    prazo_resposta: 'Até 12 horas',
    aceite_contato: true,
    ref1_nome: 'Paula Exemplo Ribeiro',
    ref1_zap: '(13) 99710-2001',
    ref1_como: 'Trabalhamos juntos no cartório.',
    ref2_nome: 'Sérgio Exemplo Matos',
    ref2_zap: '(13) 99710-2002',
    ref2_como: 'Cliente antigo do cartório.',
    conta_agora: D.CONTA_SIM,
    banco: '001 · Banco do Brasil',
    agencia: '0001',
    conta: '0000010' + n + '-0',
    tipo_conta: 'Corrente',
    titular_conta: nome,
    cpf_titular: LS.cpfTeste(642300000 + n),
    chave_pix: '',
    ...extras
  });
  const spcRespondido = (em, resultado = 'SEM_RESTRICOES', pendencias = '') => ({ status: 'respondida', resultado, pendencias, por: ADM_EXEMPLO, em });
  // Exemplo de quem enviou o cadastro e deixou a conta para depois.
  const SEM_CONTA = { conta_agora: D.CONTA_NAO, banco: '', agencia: '', conta: '', tipo_conta: '', titular_conta: '', cpf_titular: '' };
  const semente = () => [
    {
      id: codigo(1),
      status: ST.INDICADO,
      criado: '18/12/2026 09:10',
      d: indicado(1, 'Renato Bastos Quintela'),
      hist: [['18/12/2026 09:10', 'Indicado por ' + CORRETOR_EXEMPLO]]
    },
    {
      id: codigo(2),
      status: ST.LINK,
      criado: '17/12/2026 14:20',
      link: { em: '17/12/2026 16:00', por: ADM_EXEMPLO },
      d: indicado(2, 'Lívia Prado Montenegro'),
      hist: [['17/12/2026 14:20', 'Indicado por ' + CORRETOR_EXEMPLO], ['17/12/2026 16:00', 'Link do cadastro enviado · ' + ADM_EXEMPLO]]
    },
    {
      id: codigo(3),
      status: ST.PENDENTE,
      criado: '16/12/2026 10:05',
      d: completo(3, 'Camila Torres Benevides', '14/03/1988', '2º Tabelião de Notas de Exemplo', 'Guarujá'),
      hist: [['16/12/2026 10:05', 'Cadastro enviado']]
    },
    {
      id: codigo(4),
      status: ST.VERIFICACAO,
      criado: '15/12/2026 11:30',
      // O pedido entra na fila dos Correspondentes quando a página abre (prepararFila).
      spc: { status: 'aguardando', pedido: '', correspondente_id: 'COR-0001', por: '', em: '16/12/2026 09:00' },
      d: completo(4, 'Otávio Lacerda Pinheiro', '02/07/1979', 'Tabelionato Exemplo de São Vicente', 'São Vicente'),
      hist: [['15/12/2026 11:30', 'Cadastro enviado'], ['16/12/2026 09:00', 'SPC pedido · ' + ADM_EXEMPLO]]
    },
    {
      id: codigo(5),
      status: ST.VERIFICADO,
      criado: '14/12/2026 15:45',
      spc: spcRespondido('15/12/2026 10:20'),
      d: completo(5, 'Beatriz Fontoura Salles', '21/11/1991', 'Cartório de Notas Exemplo', 'Praia Grande', SEM_CONTA),
      hist: [['14/12/2026 15:45', 'Cadastro enviado'], ['15/12/2026 10:20', 'SPC respondido: Sem restrições · ' + ADM_EXEMPLO]]
    },
    {
      id: codigo(6),
      status: ST.RECUSADO,
      criado: '10/12/2026 13:10',
      spc: spcRespondido('11/12/2026 09:30', 'COM_RESTRICOES', 'Pendência fictícia de R$ 1.200,00.'),
      recusa: { motivo: 'Restrição no CPF.', por: ADM_EXEMPLO, em: '11/12/2026 15:45' },
      d: completo(6, 'Leandro Moura Tavares', '30/01/1990', '3º Tabelião de Notas de Exemplo', 'Itanhaém'),
      hist: [['10/12/2026 13:10', 'Cadastro enviado'], ['11/12/2026 09:30', 'SPC respondido: Possui restrições · ' + ADM_EXEMPLO],
        ['11/12/2026 15:45', 'Cadastro recusado · ' + ADM_EXEMPLO + ' · Restrição no CPF.']]
    },
    {
      id: codigo(7),
      status: ST.ATIVO,
      criado: '08/12/2026 08:30',
      spc: spcRespondido('08/12/2026 14:00'),
      aprovado: { por: ADM_EXEMPLO, em: '09/12/2026 09:05' },
      d: completo(7, 'Helena Vidal Sampaio', '09/05/1985', '1º Tabelião de Notas de Exemplo', 'Santos', {
        trabalhou_outro_cartorio: 'Sim',
        cartorio_anterior: '2º Tabelião de Notas de Exemplo',
        cidade_cartorio_anterior: 'São Vicente – SP',
        tempo_cartorio_anterior: '3 a 5 anos',
        chave_pix: 'helena.esc7@example.invalid'
      }),
      hist: [['08/12/2026 08:30', 'Cadastro enviado'], ['08/12/2026 14:00', 'SPC respondido: Sem restrições · ' + ADM_EXEMPLO], ['09/12/2026 09:05', 'Aprovado na rede · ' + ADM_EXEMPLO]]
    }
  ];

  // inicio: o código definitivo nasce com a conta; indicado e link enviado já têm código antes do envio.
  const base = LS.criarApi({
    ns: MOD.ns,
    prefixo: MOD.sigla,
    semente,
    inicio: { dono: 'usuario', etapas: () => D.etapas, emAberto: r => [ST.INDICADO, ST.LINK].includes(r.status) }
  });

  // ---------- consultas usadas pelas telas ----------
  const em = (r, ...lista) => lista.includes(r.status);
  const nome = r => r.d.nome_completo || r.d.email || r.id;
  const aguardaAdm = r => em(r, ST.INDICADO, ST.PENDENTE, ST.VERIFICADO);
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], [ST.RECUSADO]);
  const docUsado = (cpf, exceto) => !!cpf && base.lista().some(r => r.id !== exceto && LS.dig(r.d.cpf) === cpf);
  const linkCadastro = r => LS.raiz + MOD.caminho + '?convite=' + r.id;
  // Endereço do cartório numa linha só.
  const enderecoCartorio = d => [
    [d.endereco_cartorio, d.numero_cartorio].filter(Boolean).join(', '),
    d.complemento_cartorio,
    d.bairro_cartorio,
    d.cidade_cartorio ? d.cidade_cartorio + '/SP' : '',
    d.cep_cartorio ? 'CEP ' + d.cep_cartorio : ''
  ].filter(Boolean).join(' - ');
  // "Ver dados do escrevente" (toda a rede): só quem foi aprovado e só dados de trabalho. CPF, endereço de casa, banco e WhatsApp ficam de fora (LGPD).
  const dadosPublicos = id => {
    const r = base.obter(id);
    if (!r || r.status !== ST.ATIVO) return null;
    const d = r.d;
    return {
      id: r.id,
      nome: d.nome_completo,
      linhas: [
        ['Cartório', d.nome_cartorio],
        ['Cidade', d.cidade_cartorio],
        ['Endereço', enderecoCartorio(d)],
        ['Telefone do cartório', d.telefone_cartorio],
        ['E-mail para pedidos de serviço', d.email_servicos],
        ['Cargo', d.cargo],
        ['Serviços', d.servicos.join(', ')],
        ['Atendimento', d.atendimento],
        ['Dias e horários', d.dias_atendimento.join(', ') + ' · das ' + d.horario_atendimento_inicio + ' às ' + d.horario_atendimento_fim],
        ['Responde um pedido em', d.prazo_resposta]
      ]
    };
  };

  // ---------- mensagens ----------
  const modeloDe = id => D.MENSAGENS.find(m => m.id === id);
  const valoresDe = (r, extras) => ({ ...r.d, codigo: r.id, nome: LS.primeiroNome(nome(r)), link_cadastro: linkCadastro(r), ...extras });
  // valores.nome vazio deixa [nome] no texto: Minhas Mensagens troca pelo nome de cada pessoa que recebe.
  function avisar(idMensagem, r, { extras = {}, destinos = null, acao = null } = {}) {
    const modelo = modeloDe(idMensagem);
    const botao = modelo.acao ? { ...modelo.acao, ...acao } : null;
    base.registrarMensagem({
      cod: modelo.codigo,
      tag: modelo.tag,
      titulo: modelo.titulo,
      texto: base.preencher(modelo.texto, valoresDe(r, extras)),
      para: modelo.para,
      reg: r.id,
      ...(destinos ? { destinos } : {}),
      ...(botao ? { acao: botao } : {})
    });
  }
  const textoLink = r => base.preencher(modeloDe('link-cadastro').texto, valoresDe(r, {}));
  // Todos os usuários da rede, menos o próprio escrevente e quem foi recusado.
  function usuariosDaRede(exceto) {
    const recusado = u => {
      const api = window['Api' + u.papel[0].toUpperCase() + u.papel.slice(1)];
      const r = api?.obter?.(u.reg);
      return !!r && api.grupoCadastro?.(r) === 'recusados';
    };
    return (window.ApiTodasMensagens?.usuarios() || []).filter(u => u.reg !== exceto && !recusado(u)).map(u => u.reg);
  }

  // ---------- motivos de bloqueio e ações já feitas ----------
  // Os 7 botões aparecem sempre no GRID da ADM; o motivo aparece no clique ("Ação bloqueada").
  const ANTES_DO_ENVIO = 'Libera depois que o escrevente enviar o cadastro.';
  const bloqueio = {
    abrir: () => '',
    link: r => {
      if (em(r, ST.INDICADO)) return '';
      if (em(r, ST.LINK)) return r.d.email ? 'O escrevente já criou a conta e está preenchendo o cadastro.' : '';
      return 'O escrevente já enviou o cadastro. O link não é mais necessário.';
    },
    spc: r => {
      if (r.spc) return '';
      if (em(r, ST.INDICADO, ST.LINK)) return ANTES_DO_ENVIO;
      if (em(r, ST.RECUSADO)) return 'O cadastro foi recusado sem consulta de SPC.';
      return r.d.autoriza_consulta_spc ? '' : 'O escrevente não autorizou a consulta do SPC.';
    },
    falar: r => (LS.dig(r.d.whatsapp) ? '' : 'Falta o WhatsApp do escrevente.'),
    aprovar: r => {
      if (em(r, ST.VERIFICADO)) return '';
      if (em(r, ST.INDICADO, ST.LINK)) return ANTES_DO_ENVIO;
      if (em(r, ST.PENDENTE)) return 'Peça o SPC primeiro. O botão libera quando o resultado chegar.';
      if (em(r, ST.VERIFICACAO)) return 'O SPC ainda não foi respondido. O botão libera quando o resultado chegar.';
      return em(r, ST.ATIVO) ? 'Este escrevente já está aprovado na rede.' : 'Este cadastro foi recusado.';
    },
    recusar: r => {
      if (em(r, ST.ATIVO)) return 'Este escrevente já foi aprovado na rede.';
      return em(r, ST.RECUSADO) ? 'Este cadastro já foi recusado.' : '';
    },
    aprovado: r => (em(r, ST.ATIVO) ? '' : 'Este escrevente ainda não foi aprovado na rede.')
  };
  const feito = {
    link: r => !em(r, ST.INDICADO),
    spc: r => r.spc?.status === 'respondida',
    aprovar: r => em(r, ST.ATIVO),
    recusar: r => em(r, ST.RECUSADO),
    aprovado: r => em(r, ST.ATIVO)
  };
  // Depois da decisão da ADM, o SPC só pode ser consultado, sem novo pedido.
  const spcAberto = r => em(r, ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADO);

  // ---------- ações: toda mudança de registro passa por aqui ----------
  const resultado = (r, erro, extras = {}) => (erro ? { ok: false, erro, ...extras } : { ok: true, cadastro: r, ...extras });
  function mudar(id, regra, fn) {
    const r = base.obter(id);
    if (!r) return resultado(null, 'Cadastro não encontrado.');
    const erro = regra(r);
    if (erro) return resultado(null, erro);
    return resultado(base.atualizar(id, fn));
  }
  const respondido = (r, dados) => {
    r.spc = { ...r.spc, status: 'respondida', em: LS.agora(), ...dados };
    r.status = ST.VERIFICADO;
    base.historico(r, 'SPC respondido: ' + RESULTADO_SPC[dados.resultado] + ' · ' + r.spc.por);
  };
  // Indicado pela rede: o cadastro básico já abre com quem indicou. Se for corretor ativo, na opção "Indicado pelo corretor".
  const origemIndicacao = ({ quem_indicou = '' }) => {
    const nome = v => String(v).split(' · ')[0].trim().toLowerCase();
    const achados = LS.cadastroBasico.corretoresAtivos().filter(c => nome(c) === nome(quem_indicou));
    return achados.length === 1
      ? { como_conheceu: LS.cadastroBasico.INDICADO_CORRETOR, corretor_indicacao: achados[0] }
      : { como_conheceu: 'Indicação de alguém da rede' };
  };
  // Dados que só servem à tela não entram no cadastro. A conta é sempre do próprio escrevente.
  // envio_zap, envio_email e confirmacao_email: saíram do cadastro em 24/12/2026, mas ainda podem estar em rascunho antigo.
  // anexo_comprovante_bancario: saiu em 28/12/2026. Quem não quis cadastrar a conta não guarda nenhum dado bancário.
  const CAMPOS_CONTA = D.etapas.find(e => e.slug === 'bancarios').secoes.flatMap(s => s.campos).map(campo => campo.id).filter(id => id !== 'conta_agora');
  const limpar = ({ envio_zap, envio_email, confirmacao_email, anexo_comprovante_bancario, ...d }) => {
    if (D.comConta(d)) return { ...d, titular_conta: d.nome_completo, cpf_titular: d.cpf };
    for (const id of CAMPOS_CONTA) delete d[id];
    return d;
  };

  const bloqueioConta = r => D.CONTA.bloqueio(r.d, em(r, ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADO, ST.ATIVO));

  const acoes = {
    // Entrada do módulo de indicações: cria a linha no GRID Pendentes. d: { nome_completo, whatsapp, quem_indicou }.
    indicar(d) {
      const erros = V.indicacao(d);
      if (Object.keys(erros).length) return resultado(null, Object.values(erros)[0], { erros });
      const contato = base.erroContato({ whatsapp: d.whatsapp });
      if (contato) return resultado(null, contato);
      const agora = LS.agora();
      const quem = String(d.quem_indicou).trim();
      const r = {
        id: base.proximoCodigo(),
        status: ST.INDICADO,
        criado: agora,
        d: { nome_completo: d.nome_completo.trim(), whatsapp: LS.mascara('tel', d.whatsapp), quem_indicou: quem },
        hist: [[agora, 'Indicado por ' + quem]]
      };
      base.gravarLista([...base.lista(), r]);
      avisar('novo-indicado', r);
      return resultado(r);
    },
    enviarLink(id) {
      return mudar(id, bloqueio.link, r => {
        const por = LS.quemAdm();
        base.historico(r, (r.status === ST.LINK ? 'Link do cadastro reenviado · ' : 'Link do cadastro enviado · ') + por);
        r.status = ST.LINK;
        r.link = { em: LS.agora(), por };
      });
    },
    // Link válido: só enquanto ninguém criou a conta com ele.
    conviteAberto(id) {
      const r = base.obter(id);
      return r && r.status === ST.LINK && !r.d.email ? r : null;
    },
    aceitarConvite(id, email) {
      return mudar(id, r => (acoes.conviteAberto(r.id) ? '' : 'Este convite não está mais disponível.'), r => {
        r.d.email = email;
        base.historico(r, 'Conta criada pelo escrevente');
      });
    },
    // Envio dos 6 cadastros. conviteId: código da indicação, que continua o mesmo.
    enviarCadastro(dados, conviteId = '') {
      const convidado = conviteId ? base.obter(conviteId) : null;
      if (conviteId && convidado?.status !== ST.LINK) return resultado(null, 'Este cadastro não está mais aberto. Fale com o suporte.');
      const d = { ...dados, titular_conta: dados.nome_completo, cpf_titular: dados.cpf };
      const falta = D.etapas.findIndex((_, i) => !V.completa(i, d, cpf => docUsado(cpf, conviteId)));
      if (falta >= 0) return resultado(null, 'Complete o cadastro ' + (falta + 1) + ' · ' + D.etapas[falta].titulo + ' antes de enviar.');
      if (Object.keys(V.aceites(d)).length) return resultado(null, 'Marque os termos obrigatórios do resumo.');
      const contato = base.erroContato(d, conviteId);
      if (contato) return resultado(null, contato);
      const agora = LS.agora();
      const enviados = limpar(LS.aceitesResumo.gravar(D.aceitesEnvio, d));
      let r;
      if (convidado) {
        base.fecharCadastro(d.email);
        r = base.atualizar(conviteId, x => {
          x.d = enviados;
          x.status = ST.PENDENTE;
          base.historico(x, 'Cadastro enviado');
        });
      } else {
        r = { id: base.codigoDoCadastro(d.email), status: ST.PENDENTE, criado: agora, d: enviados, hist: [[agora, 'Cadastro enviado']] };
        base.gravarLista([...base.lista(), r]);
      }
      avisar('cadastro-concluido', r);
      avisar('novo-cadastro', r);
      return resultado(r);
    },

    // Depois do envio nada muda pela área. Só entra a conta que a pessoa deixou para depois, uma vez (28/12/2026).
    cadastrarConta(id, dados) {
      const r0 = base.obter(id);
      const motivo = r0 ? bloqueioConta(r0) : 'Cadastro não encontrado.';
      if (motivo) return resultado(null, motivo);
      const d = limpar({ ...dados, nome_completo: r0.d.nome_completo, cpf: r0.d.cpf, conta_agora: D.CONTA_SIM });
      if (Object.keys(V.conta(d)).length) return resultado(null, 'Complete os campos antes de salvar.');
      return mudar(id, bloqueioConta, r => {
        D.CONTA.copiar(d, r.d);
        r.d.conta_agora = D.CONTA_SIM;
        base.historico(r, 'Conta bancária cadastrada pelo escrevente');
      });
    },

    // ---------- SPC ----------
    // Encaminhado: o pedido entra na fila do correspondente escolhido, com prazo de 24 horas.
    encaminharSpc(id, correspondenteId) {
      const r0 = base.obter(id);
      if (!r0) return resultado(null, 'Cadastro não encontrado.');
      const motivo = bloqueio.spc(r0) || (spcAberto(r0) ? '' : 'Este cadastro já foi decidido.');
      if (motivo) return resultado(null, motivo);
      if (r0.spc?.status === 'aguardando') return resultado(null, 'Já existe um pedido aberto: ' + r0.spc.pedido + '.');
      if (!correspondenteId) return resultado(null, 'Escolha o correspondente.');
      const fila = filaSpc();
      if (!fila) return resultado(null, 'A fila de consultas não está disponível nesta página.');
      const q = fila.solicitar({
        tipo: 'SPC', modulo: MOD.codigo, ref_id: id, nome: nome(r0), cpf: r0.d.cpf, cidade: r0.d.cidade_cartorio,
        consentimento: r0.d.autoriza_consulta_spc, correspondente_id: correspondenteId
      });
      if (!q.ok) return resultado(null, q.erro);
      const responsavel = fila.obter(q.id).correspondente_nome;
      return resultado(base.atualizar(id, r => {
        r.spc = { status: 'aguardando', pedido: q.id, correspondente_id: correspondenteId, por: responsavel, em: LS.agora() };
        r.status = ST.VERIFICACAO;
        base.historico(r, 'SPC pedido para ' + responsavel + ' · pedido ' + q.id + ' · ' + LS.quemAdm());
      }));
    },
    // A própria ADM consultou. Se havia pedido aberto na fila, ele é fechado.
    registrarSpc(id, codigoResultado, pendencias = '') {
      const texto = String(pendencias || '').trim();
      const com = codigoResultado === 'COM_RESTRICOES';
      if (!RESULTADO_SPC[codigoResultado]) return resultado(null, 'Escolha o resultado do SPC.');
      if (com && !texto) return resultado(null, 'Com restrições, descreva as pendências.');
      const res = mudar(id, r => bloqueio.spc(r) || (spcAberto(r) ? '' : 'Este cadastro já foi decidido.'),
        r => respondido(r, { resultado: codigoResultado, pendencias: com ? texto : '', por: LS.quemAdm() }));
      if (!res.ok) return res;
      filaSpc()?.fecharPelaOrigem(MOD.codigo, id, RESULTADO_SPC[codigoResultado]);
      avisar('spc-respondido', res.cadastro, { extras: { resultado: RESULTADO_SPC[codigoResultado] } });
      return res;
    },
    // Resposta do correspondente: vale só para o pedido aberto neste cadastro.
    receberSpc(q) {
      const res = mudar(q.ref_id, r => (r.spc?.status === 'aguardando' && r.spc.pedido === q.id ? '' : 'Este pedido não está aberto no cadastro.'),
        r => respondido(r, { resultado: q.resultado, pendencias: q.pendencias_texto || '', correspondente_id: q.correspondente_id, por: q.correspondente_nome || r.spc.por }));
      if (res.ok) avisar('spc-respondido', res.cadastro, { extras: { resultado: RESULTADO_SPC[q.resultado] } });
      return res;
    },

    // ---------- decisão da ADM ----------
    // Aprovado: entra em Cadastrados, o escrevente é avisado e toda a rede recebe a mensagem do novo escrevente.
    aprovar(id) {
      const por = LS.quemAdm();
      const res = mudar(id, bloqueio.aprovar, r => {
        r.status = ST.ATIVO;
        r.aprovado = { por, em: LS.agora() };
        base.historico(r, 'Aprovado na rede · ' + por);
      });
      if (!res.ok) return res;
      avisar('cadastro-aprovado', res.cadastro);
      const destinos = usuariosDaRede(id);
      // [nome] fica no texto: é o nome de quem recebe.
      avisar('novo-na-rede', res.cadastro, { destinos, extras: { nome: null }, acao: { url: MOD.caminho + '#/dados/' + id } });
      return { ...res, avisados: destinos.length };
    },
    recusar(id, motivo) {
      const texto = String(motivo || '').trim();
      if (!texto) return resultado(null, 'Informe o motivo da recusa.');
      const por = LS.quemAdm();
      const temConta = !!base.obter(id)?.d.email;
      const res = mudar(id, bloqueio.recusar, r => {
        if (r.spc?.status === 'aguardando') r.spc = null;
        r.status = ST.RECUSADO;
        r.recusa = { motivo: texto, por, em: LS.agora() };
        base.historico(r, 'Cadastro recusado · ' + por + ' · ' + texto);
      });
      if (!res.ok) return res;
      filaSpc()?.cancelarPelaOrigem(MOD.codigo, id, 'o cadastro do escrevente foi recusado');
      if (temConta) {
        base.fecharCadastro(res.cadastro.d.email);
        avisar('cadastro-recusado', res.cadastro, { extras: { motivo: texto } });
      }
      return res;
    }
  };

  // Conta demo: as mensagens que o escrevente aprovado já teria recebido. Chamar de novo não repete.
  function demoMensagens(id) {
    const r = base.obter(id);
    if (!r || base.mensagens().some(m => m.reg === id && m.para === 'usuario')) return;
    avisar('cadastro-concluido', r);
    avisar('cadastro-aprovado', r);
  }

  // Resposta da fila de consultas → SPC do escrevente.
  filaSpc()?.aoResponder(MOD.codigo, q => acoes.receberSpc(q));
  // Exemplo em verificação: abre o pedido dele na fila, uma vez.
  (function prepararFila() {
    const fila = filaSpc();
    const r = base.lista().find(x => x.status === ST.VERIFICACAO && !x.spc?.pedido);
    if (!fila || !r) return;
    const pedido = correspondente_id => fila.solicitar({
      tipo: 'SPC', modulo: MOD.codigo, ref_id: r.id, nome: nome(r), cpf: r.d.cpf, cidade: r.d.cidade_cartorio, consentimento: true, correspondente_id
    });
    const anterior = fila.daOrigem(MOD.codigo, r.id);
    let q = anterior ? { ok: true, id: anterior.id } : pedido(r.spc.correspondente_id);
    if (!q.ok) q = pedido(SUPERADMIN);
    if (!q.ok) return;
    const aberto = fila.obter(q.id);
    base.atualizar(r.id, x => {
      Object.assign(x.spc, { pedido: q.id, correspondente_id: aberto.correspondente_id, por: aberto.correspondente_nome });
    });
  })();

  return Object.freeze({
    ...base,
    cpfTeste: LS.cpfTeste,
    RESULTADO_SPC,
    nome,
    aguardaAdm,
    grupoCadastro,
    docUsado,
    linkCadastro,
    textoLink,
    enderecoCartorio,
    origemIndicacao,
    dadosPublicos,
    spcAberto,
    bloqueioConta,
    bloqueio,
    feito,
    acoes,
    demoMensagens
  });
})();
