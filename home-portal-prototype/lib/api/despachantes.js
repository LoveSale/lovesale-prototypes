/* Despachante Imobiliário · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Caminho: (preenchendo) → Em análise → Ativo, Pendente de informações (corrige e volta) ou Recusado. Ativo pode ser inativado e reativado.
   A consulta de SPC usa a fila dos Correspondentes (ls-consultas-v1) e não muda o status: ajuda a ADM a decidir.
   Toda mudança fica em API.acoes, com status, histórico e mensagem padrão. As telas só chamam estas funções.
   Dados 100% fictícios, guardados no navegador, na chave ns do catálogo (lib/modulos.js). */
window.ApiDespachantes = (() => {
  'use strict';

  const D = window.DespachantesDados;
  const V = window.ValidacaoDespachantes;
  const ST = D.ST;
  const MOD = LS.modulos.obter('despachantes');
  const RESULTADO_SPC = Object.freeze({ SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' });
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');
  const filaSpc = () => window.ApiCorrespondentes?.consultas || null;
  const servico = (...numeros) => numeros.map(n => D.SERVICOS[n - 1].nome);

  // ---------- cadastros fictícios iniciais: um em cada situação ----------
  const ADM_EXEMPLO = 'Armando (ADM)';
  const CONTA_EXEMPLO = (n, nome) => ({
    conta_agora: D.CONTA_SIM,
    banco: '001 · Banco do Brasil',
    agencia: '0001',
    numero_conta: '0000010' + n + '-0',
    tipo_conta: 'Corrente',
    favorecido_nome: nome,
    titular_tipo: 'CPF',
    favorecido_cpf_cnpj: LS.cpfTeste(743100000 + n),
    tipo_chave_pix: 'E-mail',
    chave_pix: 'pix.des' + n + '@example.invalid'
  });
  const pessoa = (n, nome, nascimento, cidade, servicos, extras = {}) => {
    const residencial = {
      cep: '11060-001',
      logradouro: 'Rua Exemplo',
      numero: String(100 + n),
      complemento: 'Apto ' + n + '1',
      estado: 'SP',
      cidade,
      bairro: 'Centro'
    };
    return {
      nome_completo: nome,
      cpf: LS.cpfTeste(743100000 + n),
      whatsapp: LS.mascara('tel', '1399' + String(7304000 + n * 1371)),
      email: nome.split(' ')[0].normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase() + '.des' + n + '@example.invalid',
      como_conheceu: LS.cadastroBasico.INDICADO_CORRETOR,
      corretor_indicacao: 'Mariana Lopes · Santos',
      observacoes_basico: '',
      aceite_lgpd: true,
      aceite_whatsapp: true,
      data_nascimento: nascimento,
      estado_civil: ['Solteiro(a)', 'Casado(a)', 'União estável'][n % 3],
      nacionalidade: 'Brasileira',
      ...residencial,
      comercial_igual: 'Sim',
      ...comercialDe(residencial),
      servicos,
      indicacoes: [],
      aceite_contrato: true,
      aceite_dados_rede: true,
      autoriza_consulta_spc: true,
      autoriza_oportunidades: false,
      conta_agora: D.CONTA_NAO,
      ...extras
    };
  };
  const spcRespondido = em => ({ status: 'respondida', resultado: 'SEM_RESTRICOES', pendencias: '', por: ADM_EXEMPLO, em });
  // Líder das contas demo (LID-0001), para testar Quero falar com o líder.
  const LIDER_EXEMPLO = Object.freeze({ id: 'LID-0001', nome: 'Marcelo Tavares Lima', whatsapp: '(13) 98311-1157', email: 'lider1@example.invalid' });
  const semente = () => [
    {
      id: codigo(1),
      status: ST.ATIVO,
      criado: '08/12/2026 08:30',
      aprovado: { por: ADM_EXEMPLO, em: '09/12/2026 09:05' },
      spc: spcRespondido('08/12/2026 14:00'),
      contrato: { status: 'assinado', por: ADM_EXEMPLO, enviado: '09/12/2026 09:10', assinado: '09/12/2026 18:20' },
      lider: LIDER_EXEMPLO,
      d: pessoa(1, 'Rogério Exemplo Amaral', '14/03/1980', 'Santos', servico(1, 2, 3, 8, 14), {
        ...CONTA_EXEMPLO(1, 'Rogério Exemplo Amaral'),
        indicacoes: [{ nome: 'Paula Exemplo Ribeiro', whatsapp: '(13) 99710-2101', profissao: 'Outro', observacao: 'Engenheira civil.', em: '08/12/2026 08:20' }]
      }),
      hist: [
        ['08/12/2026 08:30', 'Cadastro enviado'],
        ['08/12/2026 14:00', 'SPC respondido: Sem restrições · ' + ADM_EXEMPLO],
        ['09/12/2026 09:05', 'Cadastro aprovado · ' + ADM_EXEMPLO],
        ['09/12/2026 09:10', 'Contrato enviado para assinatura · ' + ADM_EXEMPLO],
        ['09/12/2026 18:20', 'Contrato assinado pelo despachante']
      ]
    },
    {
      id: codigo(2),
      status: ST.PENDENTE,
      criado: '15/12/2026 11:30',
      ajuste: { motivo: 'Confira o endereço comercial: falta o número da sala.', etapas: [1], por: ADM_EXEMPLO, em: '16/12/2026 10:00' },
      d: pessoa(2, 'Lívia Exemplo Montenegro', '02/07/1987', 'São Vicente', servico(1, 2, 9, 10, 11), {
        ...CONTA_EXEMPLO(2, 'Lívia Exemplo Montenegro'),
        comercial_igual: 'Não',
        cep_com: '11060-002',
        logradouro_com: 'Avenida Exemplo',
        numero_com: '200',
        complemento_com: '',
        bairro_com: 'Gonzaga',
        cidade_com: 'Santos'
      }),
      hist: [['15/12/2026 11:30', 'Cadastro enviado'], ['16/12/2026 10:00', 'Falta informações · ' + ADM_EXEMPLO + ' · Confira o endereço comercial: falta o número da sala.']]
    },
    {
      id: codigo(3),
      status: ST.ANALISE,
      criado: '16/12/2026 10:05',
      d: pessoa(3, 'Camila Exemplo Benevides', '21/11/1991', 'Santos', servico(3, 4, 6)),
      hist: [['16/12/2026 10:05', 'Cadastro enviado']]
    },
    {
      id: codigo(4),
      status: ST.RECUSADO,
      criado: '10/12/2026 13:10',
      recusa: { motivo: 'Atuação fora da região atendida pela rede.', por: ADM_EXEMPLO, em: '11/12/2026 15:45' },
      d: pessoa(4, 'Leandro Exemplo Tavares', '30/01/1990', 'Campinas', servico(15)),
      hist: [['10/12/2026 13:10', 'Cadastro enviado'], ['11/12/2026 15:45', 'Cadastro recusado · ' + ADM_EXEMPLO + ' · Atuação fora da região atendida pela rede.']]
    },
    {
      id: codigo(5),
      status: ST.ANALISE,
      criado: '14/12/2026 15:45',
      spc: spcRespondido('15/12/2026 10:20'),
      d: pessoa(5, 'Beatriz Exemplo Salles', '09/05/1985', 'Praia Grande', servico(2, 3, 13), CONTA_EXEMPLO(5, 'Beatriz Exemplo Salles')),
      hist: [['14/12/2026 15:45', 'Cadastro enviado'], ['15/12/2026 10:20', 'SPC respondido: Sem restrições · ' + ADM_EXEMPLO]]
    },
    {
      id: codigo(6),
      status: ST.INATIVO,
      criado: '20/11/2026 09:15',
      aprovado: { por: ADM_EXEMPLO, em: '21/11/2026 10:00' },
      inativo: { motivo: 'Pausa a pedido do despachante.', por: ADM_EXEMPLO, em: '12/12/2026 16:30' },
      d: pessoa(6, 'Otávio Exemplo Pinheiro', '18/08/1976', 'Guarujá', servico(1, 12)),
      hist: [
        ['20/11/2026 09:15', 'Cadastro enviado'],
        ['21/11/2026 10:00', 'Cadastro aprovado · ' + ADM_EXEMPLO],
        ['12/12/2026 16:30', 'Cadastro inativado · ' + ADM_EXEMPLO + ' · Pausa a pedido do despachante.']
      ]
    },
    {
      id: codigo(7),
      status: ST.ATIVO,
      criado: '11/12/2026 09:40',
      aprovado: { por: ADM_EXEMPLO, em: '12/12/2026 11:00' },
      contrato: { status: 'enviado', por: ADM_EXEMPLO, enviado: '12/12/2026 11:05' },
      d: pessoa(7, 'Helena Exemplo Sampaio', '27/02/1983', 'Itanhaém', servico(5, 8, 9)),
      hist: [
        ['11/12/2026 09:40', 'Cadastro enviado'],
        ['12/12/2026 11:00', 'Cadastro aprovado · ' + ADM_EXEMPLO],
        ['12/12/2026 11:05', 'Contrato enviado para assinatura · ' + ADM_EXEMPLO]
      ]
    }
  ];

  // inicio: o código definitivo nasce na criação da conta (PREENCHENDO CADASTRO) e continua o mesmo no envio.
  const base = LS.criarApi({
    ns: MOD.ns,
    prefixo: MOD.sigla,
    semente,
    inicio: { dono: 'usuario', etapas: () => D.etapas }
  });

  // ---------- consultas usadas pelas telas ----------
  const em = (r, ...lista) => lista.includes(r.status);
  const aguardaAdm = r => em(r, ST.ANALISE);
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], [ST.RECUSADO, ST.INATIVO]);
  const temConta = r => r.d.conta_agora === D.CONTA_SIM;
  // O CPF não repete em nenhum cadastro da rede. exceto: o cadastro da própria pessoa.
  const docUsado = (cpf, exceto) => !!cpf && LS.modulos.lista.some(m => {
    const registros = m.ns === MOD.ns ? base.lista() : LS.store(m.ns).ler('cadastros', []) || [];
    return registros.some(r => r.id !== exceto && [r.d?.cpf, r.d?.cpf_cnpj].some(doc => LS.dig(doc) === cpf));
  });
  const totalServicos = r => r.d.servicos.length + (r.d.servicos.length === 1 ? ' serviço' : ' serviços');
  // Líderes que podem receber o cadastro. Sem a lista na página (ex.: tela do usuário), fica vazio.
  const lideres = () => window.ApiLideres?.comoCorretor?.() || [];
  // Dados do líder guardados no despachante, para o botão Quero falar com o líder.
  const dadosLider = l => ({ id: l.id, nome: l.nome, whatsapp: l.whatsapp, email: window.ApiLideres.obter(l.id)?.d.email || '' });
  // Vínculo antigo, sem e-mail: procura no cadastro do líder guardado neste navegador.
  function contatoLider(r) {
    if (!r?.lider) return null;
    const cadastro = LS.store(LS.modulos.obter('lideres').ns).ler('cadastros', []).find(l => l.id === r.lider.id);
    return { ...r.lider, email: r.lider.email || cadastro?.d?.email || '' };
  }
  // O que a rede vê do despachante: só dados de trabalho. CPF, endereço de casa e banco ficam de fora (LGPD).
  const perfilRede = id => {
    const r = base.obter(id);
    if (!r) return null;
    const d = r.d;
    return {
      id: r.id,
      nome: d.nome_completo,
      cidade: d.cidade_com + '/' + d.estado_com,
      whatsapp: d.whatsapp,
      email: d.email,
      servicos: D.SERVICOS.filter(s => d.servicos.includes(s.nome))
    };
  };

  // ---------- mensagens ----------
  function avisar(idMensagem, r, extras = {}) {
    const modelo = D.MENSAGENS.find(m => m.id === idMensagem);
    const valores = { ...r.d, codigo: r.id, nome: LS.primeiroNome(r.d.nome_completo), total_servicos: totalServicos(r), ...extras };
    base.registrarMensagem({
      cod: modelo.codigo,
      tag: modelo.tag,
      titulo: modelo.titulo,
      texto: base.preencher(modelo.texto, valores),
      para: modelo.para,
      reg: r.id,
      ...(modelo.acao ? { acao: modelo.acao } : {})
    });
  }
  const avisarIndicacao = (r, i) => avisar('nova-indicacao', r, { indicado: i.nome, profissao: i.profissao, zap_indicado: i.whatsapp });

  // ---------- motivos de bloqueio e ações já feitas ----------
  // Os botões aparecem sempre no GRID da ADM; o motivo aparece no clique ("Ação bloqueada").
  const SO_ATIVO = 'Libera depois que o cadastro for aprovado.';
  const encerrado = r => em(r, ST.RECUSADO, ST.INATIVO);
  const motivoEncerrado = r => (encerrado(r) ? 'Este cadastro está ' + D.STATUS[r.status].txt.toLowerCase() + '.' : '');
  // O que ainda depende do despachante: vai no texto do Lembrete.
  const pendencia = r => {
    if (em(r, ST.PENDENTE)) return 'corrija o que a equipe pediu e reenvie o cadastro.';
    if (em(r, ST.ATIVO) && r.contrato?.status === 'enviado') return 'leia e assine o seu contrato.';
    if (em(r, ST.ATIVO) && !temConta(r)) return 'cadastre a sua conta bancária e o Pix.';
    return '';
  };
  const bloqueio = {
    abrir: () => '',
    zap: r => (LS.dig(r.d.whatsapp) ? '' : 'Falta o WhatsApp do despachante.'),
    aprovar: r => {
      if (em(r, ST.ANALISE)) return '';
      if (em(r, ST.PENDENTE)) return 'O despachante ainda não corrigiu o que foi pedido.';
      return em(r, ST.ATIVO) ? 'Este despachante já está ativo.' : motivoEncerrado(r);
    },
    ajuste: r => {
      if (em(r, ST.ANALISE)) return '';
      return em(r, ST.PENDENTE) ? 'A correção já foi pedida. Espere o despachante reenviar.' : 'Só cadastros em análise podem voltar para correção.';
    },
    recusar: r => {
      if (em(r, ST.ANALISE, ST.PENDENTE)) return '';
      return em(r, ST.ATIVO) ? 'Este despachante já está ativo. Use Inativar.' : motivoEncerrado(r);
    },
    spc: r => {
      if (r.spc) return '';
      return motivoEncerrado(r) || (r.d.autoriza_consulta_spc ? '' : 'O despachante não autorizou a consulta do SPC.');
    },
    verspc: r => (r.spc ? '' : 'O SPC ainda não foi pedido.'),
    lembrete: r => motivoEncerrado(r) || (pendencia(r) ? '' : 'Nada pendente com o despachante agora.'),
    lider: r => motivoEncerrado(r) || (r.lider ? 'Já foi enviado para ' + r.lider.nome + '. Use Transferir.' : ''),
    contrato: r => {
      if (!em(r, ST.ATIVO)) return motivoEncerrado(r) || SO_ATIVO;
      return r.contrato?.status === 'assinado' ? 'O contrato já foi assinado em ' + r.contrato.assinado + '.' : '';
    },
    transferir: r => motivoEncerrado(r) || (r.lider ? '' : 'Envie primeiro para um líder, em Enviar para.'),
    reativar: r => (em(r, ST.INATIVO) ? '' : 'Só cadastros inativados podem ser reativados.'),
    inativar: r => {
      if (em(r, ST.ATIVO)) return '';
      return em(r, ST.INATIVO) ? 'Este cadastro já está inativo.' : 'Só despachantes ativos podem ser inativados.';
    }
  };
  const feito = {
    aprovar: r => em(r, ST.ATIVO),
    ajuste: r => em(r, ST.PENDENTE),
    recusar: r => em(r, ST.RECUSADO),
    spc: r => r.spc?.status === 'respondida',
    lider: r => !!r.lider,
    nota: r => !!r.nota,
    anexar: r => !!r.anexos?.length,
    contrato: r => !!r.contrato,
    inativar: r => em(r, ST.INATIVO)
  };
  // Depois de respondido ou de encerrado, o SPC só pode ser consultado, sem novo pedido.
  const spcAberto = r => !encerrado(r) && r.spc?.status !== 'respondida';
  // Mudar status: para onde cada situação pode ir. Pendente de informações passa por Falta informações (precisa das etapas).
  const PROXIMOS = Object.freeze({
    [ST.ANALISE]: [ST.ATIVO, ST.PENDENTE, ST.RECUSADO],
    [ST.PENDENTE]: [ST.ANALISE, ST.RECUSADO],
    [ST.ATIVO]: [ST.ANALISE, ST.INATIVO],
    [ST.RECUSADO]: [ST.ANALISE],
    [ST.INATIVO]: [ST.ATIVO]
  });
  const proximos = r => PROXIMOS[r.status];

  // ---------- ações: toda mudança de registro passa por aqui ----------
  const resultado = (r, erro, extras = {}) => (erro ? { ok: false, erro, ...extras } : { ok: true, cadastro: r, ...extras });
  function mudar(id, regra, fn) {
    const r = base.obter(id);
    if (!r) return resultado(null, 'Cadastro não encontrado.');
    const erro = regra(r);
    if (erro) return resultado(null, erro);
    return resultado(base.atualizar(id, fn));
  }
  const livre = () => '';
  // Ações que só pedem um motivo: histórico com quem fez e o motivo.
  function mudarComMotivo(id, regra, motivo, falta, evento, fn) {
    const texto = String(motivo || '').trim();
    if (!texto) return resultado(null, falta);
    const por = LS.quemAdm();
    return mudar(id, regra, r => {
      fn(r, { motivo: texto, por, em: LS.agora() });
      base.historico(r, evento + ' · ' + por + ' · ' + texto);
    });
  }
  // Endereço comercial igual ao residencial: os campos comerciais recebem uma cópia.
  function comercialDe(d) {
    return Object.fromEntries(['cep', 'logradouro', 'numero', 'complemento', 'estado', 'cidade', 'bairro'].map(id => [id + '_com', d[id] || '']));
  }
  const CAMPOS_CONTA = ['banco', 'agencia', 'numero_conta', 'tipo_conta', 'favorecido_nome', 'titular_tipo', 'favorecido_cpf_cnpj', 'tipo_chave_pix', 'chave_pix'];
  const bloqueioConta = r => {
    if (temConta(r)) return 'A conta já está cadastrada. Para mudar, fale com o suporte.';
    return em(r, ST.ANALISE, ST.ATIVO) ? '' : 'A conta não pode ser cadastrada agora.';
  };
  function preparar(dados) {
    const d = { ...dados };
    if (d.comercial_igual === 'Sim') Object.assign(d, comercialDe(d));
    if (d.conta_agora !== D.CONTA_SIM) for (const id of CAMPOS_CONTA) delete d[id];
    d.servicos = D.SERVICOS.map(s => s.nome).filter(nome => (d.servicos || []).includes(nome));
    d.indicacoes ||= [];
    return d;
  }
  const respondido = (r, dados) => {
    r.spc = { ...r.spc, status: 'respondida', em: LS.agora(), ...dados };
    base.historico(r, 'SPC respondido: ' + RESULTADO_SPC[dados.resultado] + ' · ' + r.spc.por);
  };
  const semDono = (r, dono) => (r.lider?.id === dono ? 'O cadastro já está com este líder.' : '');

  const acoes = {
    // ---------- usuário ----------
    enviarCadastro(dados) {
      const falta = D.etapas.findIndex((_, i) => !V.completa(i, dados, docUsado));
      if (falta >= 0) return resultado(null, 'Complete o cadastro ' + (falta + 1) + ' · ' + D.etapas[falta].titulo + ' antes de enviar.');
      if (Object.keys(V.aceites(dados)).length) return resultado(null, 'Marque os termos obrigatórios do resumo.');
      const contato = base.erroContato(dados);
      if (contato) return resultado(null, contato);
      const agora = LS.agora();
      const d = preparar(LS.aceitesResumo.gravar(D.aceitesEnvio, dados));
      const r = { id: base.codigoDoCadastro(d.email), status: ST.ANALISE, criado: agora, d, hist: [[agora, 'Cadastro enviado']] };
      base.gravarLista([...base.lista(), r]);
      avisar('cadastro-concluido', r);
      avisar('novo-cadastro', r);
      for (const i of d.indicacoes) avisarIndicacao(r, i);
      return resultado(r);
    },
    // Só as etapas que a ADM pediu são trocadas.
    reenviar(id, dados) {
      const atual = base.obter(id);
      if (!atual) return resultado(null, 'Cadastro não encontrado.');
      if (atual.status !== ST.PENDENTE) return resultado(null, 'Não há correção pendente neste cadastro.');
      const { etapas } = atual.ajuste;
      if (etapas.some(i => !V.completa(i, dados, cpf => docUsado(cpf, id)))) return resultado(null, 'Complete as etapas que a equipe pediu.');
      const contato = base.erroContato(dados, id);
      if (contato) return resultado(null, contato);
      const corrigidos = Object.fromEntries(etapas.flatMap(i => V.campos(i)).map(campo => [campo.id, dados[campo.id]]));
      const res = mudar(id, livre, r => {
        r.d = preparar({ ...r.d, ...corrigidos });
        r.status = ST.ANALISE;
        delete r.ajuste;
        base.historico(r, 'Cadastro corrigido e reenviado');
      });
      avisar('novo-cadastro', res.cadastro);
      return res;
    },
    // Depois do envio nada muda pela área. Só entra a conta que a pessoa deixou para o futuro, uma vez.
    cadastrarConta(id, dados) {
      const i = D.etapas.findIndex(e => e.slug === 'conta');
      if (dados.conta_agora !== D.CONTA_SIM || !V.completa(i, dados)) return resultado(null, 'Complete os campos antes de salvar.');
      const res = mudar(id, bloqueioConta, r => {
        for (const campo of ['conta_agora', ...CAMPOS_CONTA]) r.d[campo] = dados[campo];
        base.historico(r, 'Conta bancária cadastrada pelo despachante');
      });
      if (res.ok) avisar('dados-atualizados', res.cadastro, { parte: D.etapas[i].titulo });
      return res;
    },
    // Indicação nova: guarda no formato da lista. Usada no cadastro e na área.
    novaIndicacao(dados) {
      const erros = V.indicacao(dados);
      if (Object.keys(erros).length) return resultado(null, 'Confira os campos da indicação.', { erros });
      return {
        ok: true,
        indicacao: {
          nome: dados.ind_nome.trim(),
          whatsapp: LS.mascara('tel', dados.ind_whatsapp),
          profissao: dados.ind_profissao,
          observacao: String(dados.ind_observacao || '').trim(),
          em: LS.agora()
        }
      };
    },
    indicar(id, dados) {
      const nova = acoes.novaIndicacao(dados);
      if (!nova.ok) return nova;
      const res = mudar(id, motivoEncerrado, r => {
        r.d.indicacoes = [...(r.d.indicacoes || []), nova.indicacao];
        base.historico(r, 'Indicou ' + nova.indicacao.nome + ' · ' + nova.indicacao.profissao);
      });
      if (res.ok) avisarIndicacao(res.cadastro, nova.indicacao);
      return res;
    },
    assinarContrato(id) {
      const res = mudar(id, r => (em(r, ST.ATIVO) && r.contrato?.status === 'enviado' ? '' : 'Não há contrato para assinar.'), r => {
        r.contrato = { ...r.contrato, status: 'assinado', assinado: LS.agora() };
        base.historico(r, 'Contrato assinado pelo despachante');
      });
      if (res.ok) avisar('contrato-assinado', res.cadastro);
      return res;
    },

    // ---------- decisão da ADM ----------
    aprovar(id) {
      const por = LS.quemAdm();
      const res = mudar(id, bloqueio.aprovar, r => {
        r.status = ST.ATIVO;
        r.aprovado = { por, em: LS.agora() };
        base.historico(r, 'Cadastro aprovado · ' + por);
      });
      if (res.ok) avisar('cadastro-aprovado', res.cadastro);
      return res;
    },
    // etapas: índices dos cadastros para corrigir.
    pedirAjuste(id, { motivo = '', etapas = [] } = {}) {
      if (!etapas.length || !etapas.every(i => D.etapas[i])) return resultado(null, 'Escolha os cadastros que precisam de correção.');
      const res = mudarComMotivo(id, bloqueio.ajuste, motivo, 'Escreva o que precisa ser corrigido.', 'Falta informações', (r, dados) => {
        r.status = ST.PENDENTE;
        r.ajuste = { ...dados, etapas };
      });
      if (res.ok) avisar('falta-informacoes', res.cadastro, { motivo: res.cadastro.ajuste.motivo });
      return res;
    },
    recusar(id, motivo) {
      const res = mudarComMotivo(id, bloqueio.recusar, motivo, 'Informe o motivo da recusa.', 'Cadastro recusado', (r, dados) => {
        r.status = ST.RECUSADO;
        r.recusa = dados;
        delete r.ajuste;
        if (r.spc?.status === 'aguardando') delete r.spc;
      });
      if (!res.ok) return res;
      filaSpc()?.cancelarPelaOrigem(MOD.codigo, id, 'o cadastro do despachante foi recusado');
      avisar('cadastro-recusado', res.cadastro, { motivo: res.cadastro.recusa.motivo });
      return res;
    },
    inativar(id, motivo) {
      const res = mudarComMotivo(id, bloqueio.inativar, motivo, 'Informe o motivo.', 'Cadastro inativado', (r, dados) => {
        r.status = ST.INATIVO;
        r.inativo = dados;
        if (r.spc?.status === 'aguardando') delete r.spc;
      });
      if (!res.ok) return res;
      filaSpc()?.cancelarPelaOrigem(MOD.codigo, id, 'o cadastro do despachante foi inativado');
      avisar('cadastro-inativado', res.cadastro, { motivo: res.cadastro.inativo.motivo });
      return res;
    },
    reativar(id) {
      const res = mudar(id, bloqueio.reativar, r => {
        r.status = ST.ATIVO;
        delete r.inativo;
        base.historico(r, 'Cadastro reativado · ' + LS.quemAdm());
      });
      if (res.ok) avisar('cadastro-reativado', res.cadastro);
      return res;
    },
    // Troca com histórico. Os caminhos que já têm botão usam a mesma regra do botão.
    mudarStatus(id, novo, motivo) {
      const r0 = base.obter(id);
      if (!r0) return resultado(null, 'Cadastro não encontrado.');
      if (!proximos(r0).includes(novo)) return resultado(null, 'Escolha o novo status.');
      if (!String(motivo || '').trim()) return resultado(null, 'Informe o motivo da mudança.');
      if (novo === ST.PENDENTE) return resultado(null, 'Use Falta informações para escolher o que precisa ser corrigido.');
      if (novo === ST.RECUSADO) return acoes.recusar(id, motivo);
      if (novo === ST.INATIVO) return acoes.inativar(id, motivo);
      if (novo === ST.ATIVO) {
        const res = r0.status === ST.INATIVO ? acoes.reativar(id) : acoes.aprovar(id);
        if (res.ok) base.atualizar(id, r => base.historico(r, 'Motivo da mudança de status: ' + String(motivo).trim()));
        return res;
      }
      return mudarComMotivo(id, livre, motivo, '', 'Status mudou para ' + D.STATUS[novo].txt, r => {
        r.status = novo;
        for (const chave of ['ajuste', 'recusa', 'aprovado']) delete r[chave];
      });
    },

    // ---------- acompanhamento da ADM ----------
    lembrete(id) {
      const texto = pendencia(base.obter(id) || { d: {} });
      const res = mudar(id, bloqueio.lembrete, r => base.historico(r, 'Lembrete enviado · ' + LS.quemAdm()));
      if (res.ok) avisar('lembrete', res.cadastro, { pendencia: texto });
      return res;
    },
    // O envio por e-mail é simulado: a mensagem também aparece em Minhas Mensagens.
    enviarEmail(id, texto) {
      const mensagem = String(texto || '').trim();
      if (!mensagem) return resultado(null, 'Escreva a mensagem.');
      const res = mudar(id, livre, r => base.historico(r, 'E-mail enviado · ' + LS.quemAdm()));
      if (res.ok) avisar('mensagem-email', res.cadastro, { mensagem });
      return res;
    },
    nota(id, texto) {
      const erro = V.nota(texto);
      if (erro) return resultado(null, erro);
      const por = LS.quemAdm();
      return mudar(id, livre, r => {
        r.nota = { texto: String(texto).trim(), por, em: LS.agora() };
        base.historico(r, 'Nota da ADM salva · ' + por);
      });
    },
    anexar(id, { nome, ref }) {
      if (!nome || !ref) return resultado(null, 'Escolha o arquivo.');
      const por = LS.quemAdm();
      return mudar(id, livre, r => {
        r.anexos = [...(r.anexos || []), { nome, ref, por, em: LS.agora() }];
        base.historico(r, 'Arquivo anexado: ' + nome + ' · ' + por);
      });
    },
    enviarContrato(id) {
      const por = LS.quemAdm();
      const res = mudar(id, bloqueio.contrato, r => {
        base.historico(r, (r.contrato ? 'Contrato reenviado para assinatura · ' : 'Contrato enviado para assinatura · ') + por);
        r.contrato = { status: 'enviado', por, enviado: LS.agora() };
      });
      if (res.ok) avisar('contrato-enviado', res.cadastro);
      return res;
    },
    enviarPara(id, liderId) {
      const lider = lideres().find(l => l.id === liderId);
      if (!lider) return resultado(null, 'Escolha o líder.');
      return mudar(id, bloqueio.lider, r => {
        r.lider = dadosLider(lider);
        base.historico(r, 'Enviado para o líder ' + lider.nome + ' · ' + LS.quemAdm());
      });
    },
    transferir(id, liderId) {
      const lider = lideres().find(l => l.id === liderId);
      if (!lider) return resultado(null, 'Escolha o novo responsável.');
      return mudar(id, r => bloqueio.transferir(r) || semDono(r, liderId), r => {
        base.historico(r, 'Transferido de ' + r.lider.nome + ' para ' + lider.nome + ' · ' + LS.quemAdm());
        r.lider = dadosLider(lider);
      });
    },
    // Editar a linha: nome, WhatsApp e cidade. O CPF e o e-mail de acesso não mudam aqui.
    editar(id, dados) {
      const erros = V.linha(dados);
      if (Object.keys(erros).length) return resultado(null, Object.values(erros)[0], { erros });
      const atual = base.obter(id);
      const contato = atual && base.erroContato({ ...atual.d, whatsapp: dados.whatsapp }, id);
      if (contato) return resultado(null, contato);
      return mudar(id, livre, r => {
        Object.assign(r.d, {
          nome_completo: dados.nome_completo.trim(),
          whatsapp: LS.mascara('tel', dados.whatsapp),
          estado: dados.estado,
          cidade: dados.cidade
        });
        r.d = preparar(r.d);
        base.historico(r, 'Dados da linha corrigidos · ' + LS.quemAdm());
      });
    },

    // ---------- SPC ----------
    // Encaminhado: o pedido entra na fila do correspondente escolhido, com prazo de 24 horas.
    encaminharSpc(id, correspondenteId) {
      const r0 = base.obter(id);
      if (!r0) return resultado(null, 'Cadastro não encontrado.');
      const motivo = bloqueio.spc(r0) || (spcAberto(r0) ? '' : 'O SPC deste cadastro já foi respondido.');
      if (motivo) return resultado(null, motivo);
      if (r0.spc?.status === 'aguardando') return resultado(null, 'Já existe um pedido aberto: ' + r0.spc.pedido + '.');
      if (!correspondenteId) return resultado(null, 'Escolha o correspondente.');
      const fila = filaSpc();
      if (!fila) return resultado(null, 'A fila de consultas não está disponível nesta página.');
      const q = fila.solicitar({
        tipo: 'SPC', modulo: MOD.codigo, ref_id: id, nome: r0.d.nome_completo, cpf: r0.d.cpf, cidade: r0.d.cidade,
        consentimento: r0.d.autoriza_consulta_spc, correspondente_id: correspondenteId
      });
      if (!q.ok) return resultado(null, q.erro);
      const responsavel = fila.obter(q.id).correspondente_nome;
      return resultado(base.atualizar(id, r => {
        r.spc = { status: 'aguardando', pedido: q.id, correspondente_id: correspondenteId, por: responsavel, em: LS.agora() };
        base.historico(r, 'SPC pedido para ' + responsavel + ' · pedido ' + q.id + ' · ' + LS.quemAdm());
      }));
    },
    // A própria ADM consultou. Se havia pedido aberto na fila, ele é fechado.
    registrarSpc(id, codigoResultado, pendencias = '') {
      const texto = String(pendencias || '').trim();
      const com = codigoResultado === 'COM_RESTRICOES';
      if (!RESULTADO_SPC[codigoResultado]) return resultado(null, 'Escolha o resultado do SPC.');
      if (com && !texto) return resultado(null, 'Com restrições, descreva as pendências.');
      const res = mudar(id, r => bloqueio.spc(r) || (spcAberto(r) ? '' : 'O SPC deste cadastro já foi respondido.'),
        r => respondido(r, { resultado: codigoResultado, pendencias: com ? texto : '', por: LS.quemAdm() }));
      if (res.ok) filaSpc()?.fecharPelaOrigem(MOD.codigo, id, RESULTADO_SPC[codigoResultado]);
      return res;
    },
    // Resposta do correspondente: vale só para o pedido aberto neste cadastro.
    receberSpc(q) {
      return mudar(q.ref_id, r => (r.spc?.status === 'aguardando' && r.spc.pedido === q.id ? '' : 'Este pedido não está aberto no cadastro.'),
        r => respondido(r, { resultado: q.resultado, pendencias: q.pendencias_texto || '', correspondente_id: q.correspondente_id, por: q.correspondente_nome || r.spc.por }));
    }
  };

  // Conta demo: o líder responsável e as mensagens que o despachante ativo já teria recebido. Chamar de novo não repete.
  function demoMensagens(id) {
    base.atualizar(id, r => {
      r.lider ||= LIDER_EXEMPLO;
    });
    const r = base.obter(id);
    if (!r || base.mensagens().some(m => m.reg === id && m.para === 'usuario')) return;
    for (const idMensagem of ['cadastro-concluido', 'cadastro-aprovado', 'contrato-enviado']) avisar(idMensagem, r);
  }

  // Resposta da fila de consultas → SPC do despachante.
  filaSpc()?.aoResponder(MOD.codigo, q => acoes.receberSpc(q));

  return Object.freeze({
    ...base,
    cpfTeste: LS.cpfTeste,
    RESULTADO_SPC,
    aguardaAdm,
    grupoCadastro,
    docUsado,
    temConta,
    bloqueioConta,
    totalServicos,
    lideres,
    contatoLider,
    perfilRede,
    pendencia,
    spcAberto,
    proximos,
    bloqueio,
    feito,
    acoes,
    demoMensagens
  });
})();
