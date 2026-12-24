/* Colaboradores da Rede · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Caminho: Pendente (falta alguma das 3 partes) → Cadastrado → contrato enviado → contrato assinado → Encerrado (aba Recusados).
   Módulo interno: só a ADM cadastra e consulta. Toda mudança fica em API.acoes, com histórico. As telas só chamam estas funções.
   Dados 100% fictícios, guardados no navegador, na chave ns do catálogo (lib/modulos.js). */
window.ApiColaboradores = (() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const V = window.ValidacaoColaboradores;
  const { ST, CONTRATO, NF, PG, RESULTADO, PREMIO } = D;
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
    confirmacao_email: apelido + '@example.invalid',
    endereco: 'Rua de Exemplo, ' + n * 100 + ', Centro, Santos/SP',
    cnpj: '00.000.000/000' + n + '-00',
    razao_social: nome + ' ' + funcao + ' Ltda',
    conta_pix_pj: 'financeiro.' + apelido + '@example.invalid',
    funcao,
    setor,
    nivel_acesso: [setor],
    data_inicio: '01/12/2026',
    data_termino: '30/11/2027',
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
    id: codigo(n), status, criado, d, contrato: null, entregas: [], premios: [], suspenso: null,
    hist: [[criado, 'Cadastro criado · ' + ADM_EXEMPLO]], ...extras
  });
  const semente = () => [
    registro(1, ST.ATIVO, '30/11/2026 09:00', {
      ...pessoa(1, 'ana', 'Ana Exemplo Souza', 'Atendimento', 'Administração'),
      ...perfil(['atendimento', 'documentacao'], { atendimento_tipo: ['Captação de imóveis'], comprovante_atendimento: 'certificado-atendimento.pdf', anexos: { comprovante_atendimento: 'exemplo' }, nivel_documentacao: 'Médio', nota_documentacao: '3', nota_adm_documentacao: '' })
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
      ...perfil(['design', 'marketing'], { cursos: 'Design gráfico', comprovante_design: 'portfolio-design.pdf', anexos: { comprovante_design: 'exemplo' } })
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
  const nome = r => r.d.nome_completo || r.id;
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], [ST.ENCERRADO]);
  const situacaoContrato = r => (r.status === ST.ENCERRADO ? CONTRATO.ENCERRADO : r.contrato?.situacao || CONTRATO.AGUARDANDO);
  const estaAssinado = r => r.contrato?.situacao === CONTRATO.ASSINADO;
  const acesso = r => (r.status === ST.ENCERRADO ? 'Encerrado' : r.status === ST.PENDENTE ? 'Ainda não liberado' : r.suspenso ? 'Suspenso' : 'Liberado');
  const parteQueFalta = r => D.etapas.findIndex((_, i) => !V.completa(i, r.d));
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
  const total = lista => LS.mascara('moeda', String(lista.reduce((soma, item) => soma + Number(LS.dig(item.valor)), 0)).padStart(3, '0'));
  const usado = exceto => (campo, valor) => {
    const igual = campo === 'cpf' ? LS.dig : v => String(v || '').trim().toLowerCase();
    return base.lista().some(r => r.id !== exceto && igual(r.d[campo]) === igual(valor));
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
    if (r.status === ST.PENDENTE) return 'terminar o cadastro';
    if (r.entregas.some(e => e.pagamento === PG.LIBERADO)) return 'pagar a entrega com nota recebida';
    if (r.premios.some(p => !bloqueioPremio(r, p))) return 'aprovar o prêmio';
    if (r.status === ST.ENCERRADO || r.contrato?.enviado) return '';
    return 'enviar o contrato para assinatura';
  };
  const aguardaAdm = r => !!proximo(r);

  // ---------- motivos de bloqueio: o texto aparece no clique ----------
  const soCadastrado = r => (r.status === ST.PENDENTE ? 'Libera depois que as 3 partes do cadastro estiverem prontas.' : '');
  const emAberto = r => soCadastrado(r) || (r.status === ST.ENCERRADO ? 'O contrato desta pessoa já foi encerrado.' : '');
  const bloqueio = {
    editar: r => (r.status === ST.ENCERRADO ? emAberto(r) : ''),
    entregas: soCadastrado,
    notas: soCadastrado,
    pagamentos: soCadastrado,
    suspender: emAberto,
    encerrar: emAberto,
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
    // Parte i do cadastro. Sem id, cria o colaborador (Pendente) e o código. Com as 3 partes prontas, vira Cadastrado.
    salvarParte(id, i, dados) {
      const r = id ? base.obter(id) : null;
      if (id && !r) return falha('Colaborador não encontrado.');
      const motivo = r ? bloqueio.editar(r) : i ? 'Salve primeiro os dados básicos.' : '';
      if (motivo) return falha(motivo);
      const d = { ...dados, contrato_assinado: !!r && estaAssinado(r) };
      const invalido = conferir(V.etapa(i, d, usado(id)));
      if (invalido) return invalido;
      const parte = {};
      const anexos = {}; // referência do arquivo guardado no navegador (LS.campos.persistirArquivo)
      for (const campo of V.campos(i)) {
        if (LS.campos.travado(campo, d)) continue;
        // Capacidade desmarcada: nível, comprovante e notas dela saem do cadastro.
        parte[campo.id] = LS.campos.visivel(campo, d) ? d[campo.id] ?? '' : '';
        if (campo.tipo === 'upload') anexos[campo.id] = parte[campo.id] ? d.anexos?.[campo.id] : undefined;
      }
      if (!r) {
        const agora = LS.agora();
        const novo = registro(0, ST.PENDENTE, agora, copia(parte), { id: base.proximoCodigo(), hist: [] });
        anotar(novo, 'Cadastro criado');
        base.gravarLista([...base.lista(), novo]);
        return { ok: true, cadastro: novo };
      }
      return mudar(id, () => '', x => {
        Object.assign(x.d, copia(parte));
        // Sem arquivo, a referência antiga sai junto (copia descarta o que é undefined).
        if (Object.keys(anexos).length) x.d.anexos = copia({ ...x.d.anexos, ...anexos });
        anotar(x, 'Parte ' + (i + 1) + ' salva: ' + D.etapas[i].nome);
        if (x.status !== ST.PENDENTE || parteQueFalta(x) >= 0) return;
        x.status = ST.ATIVO;
        anotar(x, 'Cadastro completo');
      });
    },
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
        // Contrato alterado depois do envio precisa ser enviado de novo.
        x.contrato = { servico: dados.servico.trim(), condicoes, situacao: CONTRATO.AGUARDANDO, enviado: enviar ? LS.agora() : '', assinado: '' };
        anotar(x, enviar ? 'Contrato enviado para assinatura' : 'Contrato salvo');
      });
    },
    enviarContrato: (id, dados) => acoes.salvarContrato(id, dados, true),
    // Simulação da assinatura do colaborador. No sistema real, quem responde é o serviço de assinatura.
    registrarAssinatura: id => mudar(id, bloqueio.assinatura, r => {
      r.contrato.situacao = CONTRATO.ASSINADO;
      r.contrato.assinado = LS.agora();
      anotar(r, 'Contrato assinado (simulação)');
    }),
    salvarEntregas: (id, lista) => salvarItens(id, 'entregas', lista),
    salvarPremios: (id, lista) => salvarItens(id, 'premios', lista),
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
    ...base, nome, grupoCadastro, situacaoContrato, estaAssinado, acesso, parteQueFalta, contrato, total, usado, bloqueioPremio, proximo, aguardaAdm, bloqueio, acoes
  };
})();
