/* Colaboradores da Rede (v8) · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Fluxo v8:
     - Convite (P13 → M1): Link enviado → colaborador preenche as 4 etapas pelo link → Cadastro recebido
     - ADM: Continuar contratação (completa campos da ADM) → Aprovar → Cadastrados → P5 (contrato) → Contrato assinado
     - Direto pela ADM (+ Novo colaborador): 4 etapas → Cadastrados
     - Término: Encerrar contrato → Encerrado (aba Recusados), podendo renovar voltando ao P5.
   Dados 100% fictícios, guardados no navegador, na chave ns do catálogo (lib/modulos.js). */
window.ApiColaboradores = (() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const V = window.ValidacaoColaboradores;
  const { ST, SITUACAO_PENDENTE, CONTRATO, NF, PG, RESULTADO, PREMIO } = D;
  const MOD = LS.modulos.obter('colaboradores');
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');
  const copia = v => JSON.parse(JSON.stringify(v));

  // ---------- cadastros fictícios iniciais (os do documento e um pendente) ----------
  const ADM_EXEMPLO = 'Armando (ADM)';
  const pessoa = (n, apelido, nome, funcao, setor, extras) => ({
    nome_completo: nome,
    cpf: LS.cpfTeste(731400000 + n),
    celular: LS.mascara('tel', '139970030' + String(n).padStart(2, '0')),
    email: apelido + '@example.invalid',
    origem: 'Instagram',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    endereco: 'Rua de Exemplo, ' + n * 100 + ', Centro, Santos/SP',
    cnpj: '00.000.000/000' + n + '-00',
    razao_social: nome + ' ' + funcao + ' Ltda',
    conta_pix_pj: 'financeiro.' + apelido + '@example.invalid',
    funcao,
    setor,
    nivel_acesso: [setor],
    data_inicio: '01/12/2026',
    data_termino: '30/11/2027',
    dia_pagamento: 'Dia ' + (n === 1 ? '5' : n === 2 ? '10' : '15'),
    ...extras
  });
  const perfil = (capacidades, extras) => ({
    capacidades: capacidades.map(id => D.CAPACIDADES.find(c => c.id === id).nome),
    ...Object.fromEntries(capacidades.flatMap(id => [['nivel_' + id, 'Avançado'], ['nota_' + id, '4'], ['nota_adm_' + id, '4']])),
    escolaridade: 'Superior completo',
    cursos: 'Atendimento ao cliente',
    creci: '',
    tempo_ramo: '3 anos',
    sistemas: 'Planilhas e editor de texto',
    ...extras
  });
  const assinado = servico => ({ servico, condicoes: D.CONDICOES.slice(), situacao: CONTRATO.ASSINADO, enviado: '01/12/2026 10:00', assinado: '02/12/2026 09:15' });
  const registro = (n, status, criado, d, extras) => ({
    id: codigo(n), status, criado, d, contrato: null, entregas: [], premios: [], suspenso: null, convite: null,
    hist: [[criado, 'Cadastro criado · ' + ADM_EXEMPLO]], ...extras
  });
  const semente = () => [
    registro(1, ST.ATIVO, '30/11/2026 09:00', {
      ...pessoa(1, 'ana', 'Ana Exemplo Souza', 'Atendimento', 'Administração'),
      ...perfil(['atendimento', 'captacao', 'documentacao'], {
        comprovante_atendimento: 'certificado-atendimento.pdf',
        curriculo: 'curriculo-ana.pdf',
        anexos: { comprovante_atendimento: 'exemplo', curriculo: 'exemplo' },
        nivel_documentacao: 'Médio',
        nota_documentacao: '3',
        nota_adm_documentacao: ''
      })
    }, {
      contrato: assinado('Atendimento'),
      entregas: [
        { k: 1, nome: 'Entrega 1 (exemplo)', valor: 'R$ 800,00', nota: NF.RECEBIDA, pagamento: PG.PAGO },
        { k: 2, nome: 'Entrega 2 (exemplo)', valor: 'R$ 650,00', nota: NF.AGUARDANDO, pagamento: PG.SEM_NOTA }
      ],
      premios: [
        { k: 1, nome: 'Entrega 1 (exemplo)', resultado: 'Entregar antes do prazo', alcancado: RESULTADO.ALCANCADO, valor: 'R$ 150,00', nota: NF.RECEBIDA, situacao: PREMIO.PAGO },
        { k: 2, nome: 'Entrega 2 (exemplo)', resultado: 'Entregar sem correções', alcancado: RESULTADO.ANALISE, valor: 'R$ 100,00', nota: NF.AGUARDANDO, situacao: PREMIO.AGUARDANDO }
      ]
    }),
    registro(2, ST.ATIVO, '15/12/2026 14:30', {
      ...pessoa(2, 'bruno', 'Bruno Exemplo Lima', 'Design', 'Marketing', { razao_social: 'Bruno Exemplo Design Ltda', data_inicio: '04/01/2027', data_termino: '31/12/2027' }),
      ...perfil(['design', 'marketing'], {
        cursos: 'Design gráfico',
        comprovante_design: 'portfolio-design.pdf',
        anexos: { comprovante_design: 'exemplo' }
      })
    }, {
      contrato: { servico: 'Design', condicoes: D.CONDICOES.slice(), situacao: CONTRATO.AGUARDANDO, enviado: '16/12/2026 11:00', assinado: '' }
    }),
    registro(3, ST.ATIVO, '01/12/2026 08:45', {
      ...pessoa(3, 'carla', 'Carla Exemplo Dias', 'Programação', 'Tecnologia'),
      ...perfil(['programacao'], { cursos: 'Desenvolvimento de sistemas', sistemas: 'Editor de código e banco de dados' })
    }, {
      contrato: assinado('Programação'),
      entregas: [{ k: 1, nome: 'Tela de exemplo', valor: 'R$ 1.200,00', nota: NF.RECEBIDA, pagamento: PG.LIBERADO }],
      premios: [{ k: 1, nome: 'Tela de exemplo', resultado: 'Entregar sem correções', alcancado: RESULTADO.ALCANCADO, valor: 'R$ 200,00', nota: NF.RECEBIDA, situacao: PREMIO.AGUARDANDO }]
    }),
    registro(4, ST.PENDENTE, '21/12/2026 16:20', pessoa(4, 'davi', 'Davi Exemplo Moura', 'Financeiro', 'Financeiro'))
  ];

  const base = LS.criarApi({ ns: MOD.ns, prefixo: MOD.sigla, semente });

  // ---------- consultas usadas pelas telas ----------
  const PENDENTES = [ST.PENDENTE, ST.LINK_ENVIADO, ST.RECEBIDO];
  const RECUSADOS = [ST.RECUSADO, ST.ENCERRADO];
  const ehPendente = r => PENDENTES.includes(r?.status);
  const linkAberto = r => r?.status === ST.LINK_ENVIADO;
  const LINK_FECHADO = 'Este cadastro já foi enviado. Para alterar, fale com a equipe Love Sale.';
  const nome = r => r.d.nome_completo || r.id;
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], RECUSADOS);
  const situacaoPendente = r => SITUACAO_PENDENTE[r.status] || 'Em preenchimento';
  const situacaoContrato = r => {
    if (r.status === ST.RECUSADO) return 'Recusado';
    if (r.status === ST.ENCERRADO) return CONTRATO.ENCERRADO;
    if (r.status === ST.LINK_ENVIADO) return SITUACAO_PENDENTE[ST.LINK_ENVIADO];
    if (r.status === ST.RECEBIDO) return SITUACAO_PENDENTE[ST.RECEBIDO];
    return r.contrato?.situacao || CONTRATO.AGUARDANDO;
  };
  const estaAssinado = r => r.contrato?.situacao === CONTRATO.ASSINADO;
  const acesso = r => (
    r.status === ST.ENCERRADO ? 'Encerrado'
      : r.status === ST.RECUSADO ? 'Recusado'
        : ehPendente(r) ? 'Ainda não liberado'
          : r.suspenso ? 'Suspenso'
            : !estaAssinado(r) ? 'Aguardando assinatura'
              : 'Liberado'
  );
  const parteQueFalta = (r, opcoes = {}) => D.etapas.findIndex((_, i) => !V.completa(i, r.d, opcoes));
  // Dados do contrato: as datas são as do cadastro. O serviço começa com a função da pessoa.
  const contrato = r => ({
    codigo: r.id,
    nome: nome(r),
    cnpj: r.d.cnpj,
    razao_social: r.d.razao_social,
    data_inicio: r.d.data_inicio,
    data_termino: r.d.data_termino,
    servico: r.contrato?.servico || r.d.funcao,
    condicoes: r.contrato?.condicoes || D.CONDICOES.slice(),
    situacao: situacaoContrato(r),
    enviado: r.contrato?.enviado || ''
  });
  // Filtro da lista da ADM: o que falta nas entregas da pessoa. Pode ter mais de uma situação ao mesmo tempo.
  const situacoesPagamento = r => {
    const abertas = [...new Set(r.entregas.map(e => e.pagamento).filter(p => p !== D.PG.PAGO))];
    return abertas.length ? abertas : r.entregas.length ? ['Tudo pago'] : ['Sem entregas'];
  };
  const somaCentavos = lista => lista.reduce((soma, item) => soma + Number(LS.dig(item.valor)), 0);
  const moeda = centavos => LS.mascara('moeda', String(Math.max(0, Math.round(centavos))).padStart(3, '0'));
  const total = lista => moeda(somaCentavos(lista));
  const usado = exceto => (campo, valor) => {
    const igual = campo === 'cpf' || campo === 'cnpj' ? LS.dig : v => String(v || '').trim().toLowerCase();
    const alvo = igual(valor);
    if (!alvo) return '';
    const achado = base.lista().find(r => r.id !== exceto && igual(r.d[campo]) === alvo);
    return achado ? achado.id : '';
  };
  // Link opaco (LGPD): nunca expõe nome, celular ou e-mail na URL.
  const linkConvite = r => '#/colaboradores/convite/' + r.id + '/basico?token=' + encodeURIComponent(r.convite?.token || r.id);
  // Perfil totalmente limpo: cria o rascunho mínimo sem PII na URL para abrir P2 sem sessão ADM nem base prévia.
  const garantirConviteDaUrl = (id, query = '') => {
    const existente = base.obter(id);
    if (existente) return existente;
    if (!/^COL-\d{4}$/.test(id || '')) return null;
    const p = new URLSearchParams(query || '');
    const token = (p.get('token') || '').trim();
    if (!token) return null;
    const agora = LS.agora();
    const novo = registro(0, ST.LINK_ENVIADO, agora, {
      nome_completo: '',
      celular: '',
      email: '',
      nivel_acesso: [],
      dia_pagamento: 'Dia 5'
    }, {
      id,
      convite: { token, canal: 'Link', enviadoEm: agora, reenviadoEm: '' },
      hist: []
    });
    base.historico(novo, 'Link de convite (M1) aberto em perfil limpo · Colaborador');
    base.gravarLista([...base.lista(), novo]);
    return novo;
  };
  const mensagemM1 = r => ({
    ...LS.mensagensPadrao.usar('avisos:colaborador-convite', { nome: LS.primeiroNome(nome(r)), codigo: r.id }),
    botao: 'PREENCHER MEU CADASTRO',
    canal: r.convite?.canal || 'Zap',
    link: linkConvite(r)
  });
  // Relatório P8: Pagamentos (valor mensal e quinzenal a partir das entregas).
  const resumoPagamentos = () => base.lista().filter(r => r.status === ST.ATIVO).map(r => {
    const centavos = somaCentavos(r.entregas || []);
    return {
      id: r.id,
      nome: nome(r),
      setor: r.d.setor || 'Não definido',
      dia_pagamento: r.d.dia_pagamento || 'Dia 5',
      valor_mensal: moeda(centavos),
      valor_quinzenal: moeda(centavos / 2)
    };
  });
  // Observação de 10 linhas do modal P7 (Bônus de produtividade).
  const obterObsBonus = () => base.st.ler('obs_bonus', '');
  const salvarObsBonus = texto => {
    base.st.gravar('obs_bonus', String(texto || ''));
    return { ok: true };
  };
  // Por que o prêmio ainda não pode ser aprovado (vazio: pode).
  const bloqueioPremio = (r, p) => {
    if (p.situacao === PREMIO.PAGO) return 'Este prêmio já foi pago.';
    if (!estaAssinado(r)) return 'O contrato ainda não foi assinado.';
    if (p.alcancado !== RESULTADO.ALCANCADO) return 'O resultado ainda está em análise.';
    return p.nota === NF.RECEBIDA ? '' : 'Falta a nota fiscal da PJ.';
  };
  // O que a ADM precisa fazer agora por esta pessoa (vazio: nada).
  const proximo = r => {
    if (r.status === ST.LINK_ENVIADO) return 'aguardar o colaborador enviar o cadastro pelo link';
    if (r.status === ST.RECEBIDO) return 'continuar contratação e aprovar';
    if (r.status === ST.PENDENTE) return 'terminar o cadastro';
    if (r.entregas.some(e => e.pagamento === PG.LIBERADO)) return 'pagar a entrega com nota recebida';
    if (r.premios.some(p => !bloqueioPremio(r, p))) return 'aprovar o prêmio';
    if (RECUSADOS.includes(r.status) || r.contrato?.enviado) return '';
    return 'enviar o contrato para assinatura';
  };
  const aguardaAdm = r => !!proximo(r);
  // Explicação do selo da lista e da ficha: o que aconteceu, quando, e o que falta fazer.
  const em = data => (data ? ' em ' + data : '');
  const motivoDe = registro => String(registro?.motivo || 'não informado').replace(/\.+$/, '');
  const explicaSituacao = r => {
    const falta = ehPendente(r) ? parteQueFalta(r) : -1;
    const etapa = falta >= 0 ? 'etapa ' + (falta + 1) + ' (' + D.etapas[falta].nome + ')' : '';
    if (r.status === ST.LINK_ENVIADO) {
      const canal = { Zap: ' pelo Zap', 'E-mail': ' por e-mail' }[r.convite?.canal] || '';
      return 'O link do cadastro foi enviado' + canal + em(r.convite?.enviadoEm) + (r.convite?.reenviadoEm ? ' e reenviado' + em(r.convite.reenviadoEm) : '') +
        '. O colaborador ainda não enviou o cadastro preenchido. Se demorar, use Reenviar link.';
    }
    if (r.status === ST.RECEBIDO) {
      return 'O colaborador preencheu o cadastro pelo link e enviou. ' +
        (etapa ? 'Agora a ADM completa a ' + etapa + ' em Continuar contratação e depois aprova.' : 'Está completo: confira a ficha e clique em Aprovar ou Recusar.');
    }
    if (r.status === ST.PENDENTE) {
      return 'A ADM começou este cadastro e ainda não terminou. ' + (etapa ? 'Falta a ' + etapa + '. ' : '') + 'Para terminar, clique em Continuar contratação.';
    }
    if (r.status === ST.RECUSADO) return 'A ADM recusou este cadastro' + em(r.recusado?.em) + '. Motivo: ' + motivoDe(r.recusado) + '.';
    if (r.status === ST.ENCERRADO) {
      return 'O contrato foi encerrado' + em(r.encerrado?.em) + ' e o acesso foi bloqueado. Motivo: ' + motivoDe(r.encerrado) + '. Para voltar, use Renovar contrato.';
    }
    if (estaAssinado(r)) return 'O colaborador assinou o contrato' + em(r.contrato.assinado) + '. Vale até ' + (r.d.data_termino || 'a data de término') + '.';
    return r.contrato?.enviado
      ? 'O contrato foi enviado' + em(r.contrato.enviado) + ' e o colaborador ainda não assinou. O acesso ao sistema só é liberado depois da assinatura.'
      : 'O cadastro foi aprovado, mas o contrato ainda não foi enviado. Envie em Aprovação de contratação.';
  };
  const explicaSuspensao = r => (r.suspenso ? 'A ADM suspendeu o acesso ao sistema' + em(r.suspenso.em) + '. Motivo: ' + motivoDe(r.suspenso) + '. Para devolver, use Liberar acesso.' : '');

  // ---------- motivos de bloqueio: o texto aparece no clique ----------
  const soCadastrado = r => (ehPendente(r) ? 'Libera depois que o cadastro for concluído e aprovado.' : '');
  const emAberto = r => soCadastrado(r) || (RECUSADOS.includes(r.status) ? 'O contrato desta pessoa já foi encerrado ou recusado.' : '');
  const bloqueio = {
    editar: r => (RECUSADOS.includes(r.status) ? emAberto(r) : ''),
    continuar: r => (r.status === ST.LINK_ENVIADO ? 'O colaborador ainda não enviou o cadastro pelo link.' : ''),
    aprovar: r => {
      if (r.status === ST.LINK_ENVIADO) return 'O colaborador ainda não enviou o cadastro pelo link.';
      if (!ehPendente(r)) return 'Este colaborador já foi aprovado ou encerrado.';
      const falta = parteQueFalta(r);
      return falta >= 0 ? 'Complete a etapa ' + (falta + 1) + ' (' + D.etapas[falta].nome + ') em Continuar contratação antes de aprovar.' : '';
    },
    recusar: r => (ehPendente(r) ? '' : 'Apenas cadastros pendentes podem ser recusados.'),
    reenviar: r => (r.status === ST.LINK_ENVIADO ? '' : 'O link só pode ser reenviado enquanto a situação for Link enviado.'),
    entregas: soCadastrado,
    notas: soCadastrado,
    pagamentos: soCadastrado,
    suspender: emAberto,
    encerrar: emAberto,
    renovar: r => (r.status === ST.ENCERRADO ? '' : 'Apenas contratos encerrados podem ser renovados.'),
    contrato: r => emAberto(r) || (estaAssinado(r) ? 'O contrato já foi assinado e não pode mais ser alterado.' : ''),
    assinatura: r => bloqueio.contrato(r) || (r.contrato?.enviado ? '' : 'Envie o contrato para assinatura primeiro.')
  };

  // ---------- ações: toda mudança de registro passa por aqui ----------
  const falha = (erro, erros = {}) => ({ ok: false, erro, erros });
  const conferir = erros => (Object.keys(erros).length ? falha('Confira os campos em vermelho.', erros) : null);
  const anotar = (r, texto) => base.historico(r, texto + ' · ' + LS.quemAdm());
  function mudar(id, regra, fn) {
    const r = base.obter(id);
    if (!r) return falha('Colaborador não encontrado.');
    const erro = regra(r);
    if (erro) return falha(erro);
    return { ok: true, cadastro: base.atualizar(id, fn) };
  }
  const comMotivo = (id, regra, motivo, fn) => {
    const texto = String(motivo || '').trim();
    return texto ? mudar(id, regra, r => fn(r, texto)) : falha('Escreva o motivo.');
  };

  // Linha paga não muda mais. Pago sem nota nunca é aceito, venha de onde vier.
  function salvarItens(id, tipo, lista) {
    const r = base.obter(id);
    const motivo = r ? soCadastrado(r) : 'Colaborador não encontrado.';
    if (motivo) return falha(motivo);
    const pago = item => [item?.pagamento, item?.situacao].includes(PG.PAGO);
    const antes = r[tipo];
    const novos = lista.filter(item => !pago(antes.find(x => x.k === item.k)));
    const invalido = conferir(V.itens(tipo, novos));
    if (invalido) return invalido;
    if (novos.some(item => item.pagamento === PG.PAGO && item.nota !== NF.RECEBIDA)) return falha(D.AVISOS.valores);
    if (novos.some(item => item.situacao === PREMIO.PAGO)) return falha('Use Aprovar prêmio para pagar.');
    const pagosAgora = novos.filter(pago);
    return mudar(id, () => '', x => {
      x[tipo] = [...antes.filter(pago), ...novos].sort((a, b) => a.k - b.k).map(copia);
      anotar(x, tipo === 'entregas' ? 'Valores de contratação salvos' : 'Bônus de produtividade salvos');
      pagosAgora.forEach(item => anotar(x, 'Entrega paga: ' + item.nome + ' (' + item.valor + ')'));
    });
  }

  const acoes = {
    // P13: ADM envia o link de convite (M1) e cria o registro em Pendentes como "Link enviado".
    enviarConvite(dados) {
      const invalido = conferir(V.convite(dados, usado('')));
      if (invalido) return invalido;
      const agora = LS.agora();
      const id = base.proximoCodigo();
      const token = Math.random().toString(36).slice(2, 10);
      const novo = registro(0, ST.LINK_ENVIADO, agora, {
        nome_completo: String(dados.nome_convite).trim(),
        celular: dados.celular_convite,
        email: String(dados.email_convite).trim(),
        nivel_acesso: [],
        dia_pagamento: 'Dia 5'
      }, {
        id,
        convite: { token, canal: dados.canal_convite, enviadoEm: agora, reenviadoEm: '' },
        hist: []
      });
      anotar(novo, 'Link de convite (M1) enviado via ' + dados.canal_convite);
      base.gravarLista([...base.lista(), novo]);
      return { ok: true, cadastro: novo, mensagem: mensagemM1(novo) };
    },
    reenviarLink: id => mudar(id, bloqueio.reenviar, r => {
      r.convite = { ...(r.convite || {}), reenviadoEm: LS.agora() };
      anotar(r, 'Link de convite (M1) reenviado');
    }),
    // Preenchimento pelo link do colaborador (4 etapas, sem os campos da ADM). Depois do envio, só a ADM muda os dados.
    enviarPeloLink(id, dados) {
      const r = base.obter(id);
      if (!r) return falha('Convite não encontrado.');
      if (!linkAberto(r)) return falha(LINK_FECHADO);
      const d = { ...r.d, ...dados };
      const erros = {};
      for (let i = 0; i < D.etapas.length; i += 1) {
        Object.assign(erros, V.etapa(i, d, usado(id), { convite: true }));
      }
      const invalido = conferir(erros);
      if (invalido) return invalido;
      const parte = {};
      const anexos = {};
      for (let i = 0; i < D.etapas.length; i += 1) {
        for (const campo of V.campos(i, { convite: true })) {
          parte[campo.id] = LS.campos.visivel(campo, d) ? d[campo.id] ?? '' : '';
          if (campo.tipo === 'upload') anexos[campo.id] = parte[campo.id] ? d.anexos?.[campo.id] : undefined;
        }
      }
      return mudar(id, () => '', x => {
        Object.assign(x.d, copia(parte));
        if (Object.keys(anexos).length) x.d.anexos = copia({ ...x.d.anexos, ...anexos });
        x.status = ST.RECEBIDO;
        base.historico(x, 'Cadastro recebido pelo link · Colaborador');
      });
    },
    // Etapa i do cadastro. Sem id, cria o colaborador (Pendente) e o código. Com as 4 etapas prontas (ADM), vira Cadastrado.
    salvarParte(id, i, dados, opcoes = {}) {
      const r = id ? base.obter(id) : null;
      if (id && !r) return falha('Colaborador não encontrado.');
      const foraDoPrazo = opcoes.convite && r && !linkAberto(r) ? LINK_FECHADO : '';
      const motivo = foraDoPrazo || (r ? bloqueio.editar(r) : i ? 'Salve primeiro o cadastro básico.' : '');
      if (motivo) return falha(motivo);
      const d = { ...dados, contrato_assinado: !!r && estaAssinado(r) };
      const invalido = conferir(V.etapa(i, d, usado(id), opcoes));
      if (invalido) return invalido;
      const parte = {};
      const anexos = {};
      for (const campo of V.campos(i, opcoes)) {
        if (LS.campos.travado(campo, d)) continue;
        parte[campo.id] = LS.campos.visivel(campo, d) ? d[campo.id] ?? '' : '';
        if (campo.tipo === 'upload') anexos[campo.id] = parte[campo.id] ? d.anexos?.[campo.id] : undefined;
      }
      if (!r) {
        const agora = LS.agora();
        const novo = registro(0, ST.PENDENTE, agora, copia({ dia_pagamento: 'Dia 5', ...parte }), { id: base.proximoCodigo(), hist: [] });
        anotar(novo, 'Cadastro criado');
        base.gravarLista([...base.lista(), novo]);
        return { ok: true, cadastro: novo };
      }
      return mudar(id, () => '', x => {
        Object.assign(x.d, copia(parte));
        if (Object.keys(anexos).length) x.d.anexos = copia({ ...x.d.anexos, ...anexos });
        if (opcoes.convite) {
          base.historico(x, 'Etapa ' + (i + 1) + ' preenchida pelo link · Colaborador');
          return;
        }
        anotar(x, 'Etapa ' + (i + 1) + ' salva: ' + D.etapas[i].nome);
        // No cadastro direto pela ADM (+ Novo / ST.PENDENTE), completar as 4 etapas já move para Cadastrados.
        // No fluxo por convite (ST.RECEBIDO), permanece em Pendentes até a ADM clicar em Aprovar (evita pular o Passo 6).
        if (x.status !== ST.PENDENTE || parteQueFalta(x) >= 0) return;
        x.status = ST.ATIVO;
        anotar(x, 'Cadastro completo');
      });
    },
    aprovar: id => mudar(id, bloqueio.aprovar, r => {
      r.status = ST.ATIVO;
      anotar(r, 'Colaborador aprovado (movido para Cadastrados)');
    }),
    recusar: (id, motivo) => comMotivo(id, bloqueio.recusar, motivo, (r, texto) => {
      r.status = ST.RECUSADO;
      r.recusado = { motivo: texto, em: LS.agora() };
      anotar(r, 'Cadastro recusado: ' + texto);
    }),
    renovar: id => mudar(id, bloqueio.renovar, r => {
      r.status = ST.ATIVO;
      r.encerrado = null;
      r.suspenso = null;
      r.contrato = { servico: r.contrato?.servico || r.d.funcao, condicoes: D.CONDICOES.slice(), situacao: CONTRATO.AGUARDANDO, enviado: '', assinado: '' };
      anotar(r, 'Contrato reaberto para renovação (P5)');
    }),
    salvarContrato(id, dados, enviar = false) {
      const erros = V.contrato(dados);
      const r = base.obter(id);
      const motivo = r && bloqueio.contrato(r);
      if (motivo) return falha(motivo);
      const invalido = conferir(erros);
      if (invalido) return invalido;
      const condicoes = D.CONDICOES.filter(c => (dados.condicoes || []).includes(c));
      if (enviar && condicoes.length < D.CONDICOES.length) return falha('Marque as 5 condições do contrato para enviar.');
      return mudar(id, bloqueio.contrato, x => {
        x.d.data_inicio = dados.data_inicio;
        x.d.data_termino = dados.data_termino;
        x.contrato = { servico: dados.servico.trim(), condicoes, situacao: CONTRATO.AGUARDANDO, enviado: enviar ? LS.agora() : '', assinado: '' };
        anotar(x, enviar ? 'Contrato enviado para assinatura' : 'Contrato salvo');
      });
    },
    enviarContrato: (id, dados) => acoes.salvarContrato(id, dados, true),
    registrarAssinatura: id => mudar(id, bloqueio.assinatura, r => {
      r.contrato.situacao = CONTRATO.ASSINADO;
      r.contrato.assinado = LS.agora();
      anotar(r, 'Contrato assinado (simulação) · acessos liberados aos setores marcados');
    }),
    salvarEntregas: (id, lista) => salvarItens(id, 'entregas', lista),
    salvarPremios: (id, lista) => salvarItens(id, 'premios', lista),
    salvarObsBonus,
    aprovarPremio(id, k) {
      const achar = r => r.premios.find(p => p.k === Number(k));
      return mudar(id, r => (achar(r) ? bloqueioPremio(r, achar(r)) : 'Escolha um prêmio.'), r => {
        const premio = achar(r);
        premio.situacao = PREMIO.PAGO;
        anotar(r, 'Prêmio aprovado: ' + premio.nome + ' (' + premio.valor + ')');
      });
    },
    suspender: (id, motivo) => comMotivo(id, r => bloqueio.suspender(r) || (r.suspenso ? 'O acesso já está suspenso.' : ''), motivo, (r, texto) => {
      r.suspenso = { motivo: texto, em: LS.agora() };
      anotar(r, 'Acesso suspenso: ' + texto);
    }),
    liberar: id => mudar(id, r => bloqueio.suspender(r) || (r.suspenso ? '' : 'O acesso já está liberado.'), r => {
      r.suspenso = null;
      anotar(r, 'Acesso liberado de novo');
    }),
    encerrar: (id, motivo) => comMotivo(id, bloqueio.encerrar, motivo, (r, texto) => {
      r.status = ST.ENCERRADO;
      r.encerrado = { motivo: texto, em: LS.agora() };
      anotar(r, 'Contrato encerrado: ' + texto);
    })
  };

  return {
    ...base,
    ehPendente,
    nome,
    grupoCadastro,
    situacaoPendente,
    situacaoContrato,
    estaAssinado,
    acesso,
    situacoesPagamento,
    explicaSituacao,
    explicaSuspensao,
    parteQueFalta,
    linkAberto,
    contrato,
    total,
    usado,
    linkConvite,
    garantirConviteDaUrl,
    mensagemM1,
    resumoPagamentos,
    obterObsBonus,
    bloqueioPremio,
    proximo,
    aguardaAdm,
    bloqueio,
    acoes
  };
})();
