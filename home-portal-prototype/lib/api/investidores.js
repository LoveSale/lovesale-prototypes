/* Investidores de Leilão · API local de demonstração (v3 mesclada · docs/modulos/investidores.md e ROLES-E-INTEGRACOES §5.1).
   Roteamento oficial ao concluir: indicador CRT-xxxx ATIVO → fila desse Corretor; LID-xxxx VERIFICADO/ATIVO → fila desse Líder;
   sem indicação (ou indicador que não pode atender) → Rede Love Sale (Armando/ADM), que atende ou realoca a um CRT/LID compatível.
   Crédito não aprovado (+ autorização) → fila de pré-análise do Correspondente (CRD-0000). Captação acompanha o responsável.
   Sem Setor Financeiro: dados bancários são opcionais, só salvos e mascarados. Nenhuma operação real é executada. */
window.ApiInvestidores = (() => {
  'use strict';
  const D = window.InvestidoresDados,
    V = window.ValidacaoInvestidores;
  const HORA = 3600000;
  const CR = () => window.ApiCorretores || null,
    LI = () => window.ApiLideres || null,
    FILA = () => window.ApiCorrespondentes?.consultas || null;

  // ---------- responsáveis elegíveis: Corretores ATIVOS + Líderes VERIFICADOS/ATIVOS (Líder também é CORRETOR) ----------
  const nomeCidade = c => String(c || '').split(/\s+[–-]\s+|\//)[0].trim()
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const especialista = c => c.especialidades.some(e => e === 'Leilões de imóveis' || e === 'Investimento') ||
    c.conhecimentos.some(k => /leil/i.test(k));
  const candidatos = () => [
    ...(CR() ? CR().ativos().map(c => ({
      tipo: 'CRT',
      id: c.id,
      nome: c.d.nome_completo,
      whatsapp: c.d.whatsapp,
      cidade: c.d.cidade_desejada + (c.d.estado_desejado ? ' – ' + c.d.estado_desejado : ''),
      especialidades: c.d.especialidades || [],
      conhecimentos: c.d.conhecimentos || []
    })) : []),
    ...(LI() ? LI().comoCorretor().map(l => ({ ...l, tipo: 'LID', cidade: l.cidade + (l.estado ? ' – ' + l.estado : '') })) : [])
  ].map(c => ({ ...c, leilao: especialista(c), cidades: [nomeCidade(c.cidade)] }));
  // Cidades da busca: compra (Etapa 3) + investimento (Etapa 2).
  const cidadesDe = r => {
    const d = r?.d || {};
    const investimento = d.cidades_investimento || [];
    const outras = investimento.includes('Outras') ? String(d.cidades_outra || '').split(/[,;\n]+/) : [];
    return [...D.cidadesCompra(d), ...investimento, ...outras].map(nomeCidade).filter(Boolean);
  };
  const atende = (c, r) => D.compraEmQualquerCidade(r?.d || {}) || c.cidades.some(x => cidadesDe(r).includes(x));
  // Compatível = cidade + especialidade/conhecimento em Investimento/Leilões. Ordem: compatível › mesma cidade › especialista.
  const responsaveisPara = r => candidatos().sort((a, b) =>
    (atende(b, r) && b.leilao) - (atende(a, r) && a.leilao) || atende(b, r) - atende(a, r) || b.leilao - a.leilao);
  // Compatibilidade antiga (testes e telas): corretores() = todos os elegíveis, especialistas primeiro.
  const corretores = () => candidatos().sort((a, b) => b.leilao - a.leilao);
  const corretoresPara = responsaveisPara;
  const resumoResp = c => ({ tipo: c.tipo, id: c.id, nome: c.nome, whatsapp: c.whatsapp || '' });

  // Indicador → responsável. Só o código fica no cadastro; o nome é resolvido aqui (tela interna).
  function rotear(d) {
    const cod = LS.convite.normalizar(d.indicador_codigo || ''),
      p = LS.roles.prefixo(cod);
    if (p === 'CRT' || p === 'LID') {
      const c = candidatos().find(x => x.id === cod);
      if (c) return { responsavel: resumoResp(c), origem: 'Indicado por ' + (p === 'CRT' ? 'Corretor ' : 'Líder ') + cod };
      return { responsavel: { ...D.REDE }, origem: 'Indicador ' + cod + ' não está ativo → Rede Love Sale' };
    }
    return { responsavel: { ...D.REDE }, origem: cod === 'ADM' ? 'Convite da ADM → Rede Love Sale' : 'Sem indicação → Rede Love Sale' };
  }

  // ---------- exemplos fictícios ----------
  const nomes = [
    'Marcelo Augusto Pires',
    'Fernanda Costa Machado',
    'Eduardo Lima Farias',
    'Larissa Gomes Teixeira',
    'Bruno Oliveira Mendes',
    'Patrícia Rocha Cardoso',
    'Vinícius Barros Monteiro',
    'Juliana Silva Moreira',
    'Gabriel Lopes Azevedo',
    'Renata Ferreira Reis',
    'André Souza Tavares',
    'Isabela Campos Melo'
  ];
  const exemplo = n => ({
    nome_completo: nomes[(n - 1) % nomes.length],
    cpf: LS.cpfTeste(871234000 + n),
    data_nascimento: '10/05/1985',
    estado_civil: ['Solteiro(a)', 'Casado(a)', 'União estável'][n % 3],
    nacionalidade: 'Brasileira',
    whatsapp: '(13) 9' + String((8120 + n * 317) % 10000).padStart(4, '0') + '-' + (2045 + n * 173),
    email: 'investidor' + n + '@example.invalid',
    origem: 'Google',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    trabalho_atual: 'Empresa fictícia',
    tempo_servico: '5 anos',
    cidades_investimento: [D.cidades[0]],
    tipos_imovel: ['Apartamento'],
    cidades_compra: [D.cidades[0]],
    finalidades: ['Moradia'],
    imovel_outro_corretor: '',
    formas_compra: [D.formas[n === 1 ? 2 : 0]],
    parceiros: D.PARCERIA.SOZINHO,
    credito_aprovado: n === 1 ? 'Não' : '',
    valor_dinheiro: 'R$ 200.000',
    valor_fgts: 'Não disponho de FGTS',
    experiencia: [D.EXPERIENCIAS[1]],
    imovel_para_venda: 'Não',
    vender_antes: n === 1 ? 'Sim' : 'Não',
    info_leiloes: n === 1 ? 'Sim' : 'Não',
    bancarios_opcao: n === 1 ? 'preencher' : 'pular',
    banco: D.BANCOS[n % D.BANCOS.length],
    agencia: String(1200 + n * 41),
    conta: (31000 + n * 977) + '-' + n,
    tipo_conta: 'Corrente',
    pix: 'investidor' + n + '@example.invalid',
    favorecido: nomes[(n - 1) % nomes.length],
    titular_tipo: 'CPF',
    cpf_cnpj_favorecido: LS.cpfTeste(871234000 + n),
    aceite_lgpd: true,
    autoriza_consulta_spc: true,
    autorizou_consulta: n === 1,
    autoriza_oportunidades: true
  });
  const BANCARIOS = ['banco', 'agencia', 'conta', 'tipo_conta', 'pix', 'favorecido', 'titular_tipo', 'cpf_cnpj_favorecido'];
  const semBancarios = d => {
    if (d.bancarios_opcao !== 'preencher') BANCARIOS.forEach(k => delete d[k]);
    return d;
  };
  const semente = () => {
    const agora = Date.now();
    const cenarios = [
      { status: 'novo', horas: 2 },
      { status: 'novo', horas: 30 },
      { status: 'atendimento', horas: 2 },
      { status: 'novo', horas: 3, indicador_codigo: 'CRT-0001', info_leiloes: 'Sim' },
      { status: 'aguardando', horas: 72, indicador_codigo: 'LID-0002', parceiros: D.PARCERIA.INFO },
      { status: 'compra', horas: 120, imovel_outro_corretor: 'Casa em Santos · ficha de visita fictícia' },
      { status: 'inativo', horas: 96, indicador_codigo: 'CRT-0002' },
      { status: 'novo', horas: 28, indicador_codigo: 'LID-0001' }
    ];
    const especialistaDemo = corretores()[0];
    return cenarios.map(({ status, horas, ...perfil }, i) => {
      const n = i + 1;
      const d = semBancarios({ ...exemplo(n), ...perfil });
      const rota = n === 3 && especialistaDemo
        ? { responsavel: resumoResp(especialistaDemo), origem: 'Realocado pela ADM' }
        : rotear(d);
      const atribuidoEm = agora - horas * HORA;
      const inicioEm = ['novo', 'inativo'].includes(status) ? null : atribuidoEm + HORA;
      const hist = [[new Date(atribuidoEm).toLocaleString('pt-BR'), 'Cadastro concluído - NOVO']];
      if (inicioEm) hist.push([new Date(inicioEm).toLocaleString('pt-BR'), 'Responsável: atendimento iniciado']);
      if (status === 'aguardando') hist.push([LS.agora(), 'Responsável: AGUARDANDO IMÓVEL']);
      if (status === 'compra') hist.push([LS.agora(), 'Responsável: COMPRA REALIZADA · IMV-DEMO-06']);
      if (status === 'inativo') hist.push([LS.agora(), 'ADM interna: cadastro desativado · Pediu pausa na busca']);
      return {
        id: 'INV-' + String(n).padStart(4, '0'),
        exemplo: 'investidor-' + n,
        d,
        status,
        responsavel: rota.responsavel,
        origem_roteamento: rota.origem,
        atribuidoEm,
        inicioEm,
        fin: n === 1 ? { status: 'simulacao' } : null,
        cap: n === 1 ? { status: 'contato', motivo: 'precisa vender antes', captador: null } : null,
        ...(status === 'compra' ? { imovel_comprado: 'IMV-DEMO-06' } : {}),
        oportunidades: ['atendimento', 'aguardando', 'compra'].includes(status)
          ? [{ codigo: 'IMV-DEMO-0' + n, tipo: d.tipos_imovel[0], cidade: d.cidades_compra[0], finalidade: d.finalidades[0], valor: 'R$ 280.000,00',
            em: new Date(inicioEm + HORA).toLocaleString('pt-BR') }]
          : [],
        ...(status === 'inativo' ? { antes: 'novo' } : {}),
        criado: new Date(atribuidoEm).toLocaleDateString('pt-BR'),
        hist,
        eventos: []
      };
    }).reverse();
  };
  const B = LS.criarApi({ ns: 'ls-investidores-v1', prefixo: LS.modulos.obter('investidores').sigla, semente ,
    inicio: { dono: 'Investidor', etapas: () => D.etapas } });
  // Completa bases antigas sem sobrescrever cadastros ou reutilizar códigos já emitidos.
  function sincronizarExemplos() {
    const lista = B.lista();
    const exemplos = semente();
    const ids = new Set(lista.map(r => r.id));
    const chaves = new Set(lista.map(r => r.exemplo));
    const emails = new Set(lista.map(r => r.d.email?.toLowerCase()));
    const cpfs = new Set(lista.map(r => LS.dig(r.d.cpf)));
    const seq = B.st.ler('seq', 0);
    let ultimo = Math.max(seq, ...[...ids, ...exemplos.map(r => r.id)].map(id => Number(id.split('-')[1]) || 0));
    const faltantes = [];
    for (const r of exemplos) {
      if (chaves.has(r.exemplo) || emails.has(r.d.email) || cpfs.has(LS.dig(r.d.cpf))) continue;
      const numero = Number(r.id.slice(4));
      if (ids.has(r.id) && numero <= 3) continue;
      if (ids.has(r.id) || numero <= seq) r.id = 'INV-' + String(++ultimo).padStart(4, '0');
      faltantes.push(r);
    }
    if (faltantes.length) B.gravarLista([...faltantes, ...lista]);
  }
  const nomeTeste = () => {
    const usados = new Set(B.lista().map(r => r.d.nome_completo));
    const livres = nomes.filter(n => !usados.has(n));
    return (livres.length ? livres : nomes)[Math.floor(Math.random() * (livres.length || nomes.length))];
  };

  // ---------- migração v2 → v3 (registros e rascunhos), sem apagar valores antigos ----------
  // tipos → tipos_imovel · cidades → cidades_compra (+ cidades_investimento) · forma_compra → formas_compra ·
  // doc_favorecido → cpf_cnpj_favorecido · experiencia Sim/Não ou escolha única → lista · corretor → responsavel.
  // Campos que saíram da tela na v3 (rg, endereco, cep, cidade_atuacao) ficam guardados no registro (Regra 7 no HANDOFF).
  // 22/12/2026: "Considera a compra com até 3 parceiros" saiu das formas de compra e virou a pergunta `parceiros`.
  function migrarParceiros(d) {
    if (!Array.isArray(d.formas_compra) || !d.formas_compra.includes(D.PARCEIROS)) return false;
    d.formas_compra = d.formas_compra.filter(f => f !== D.PARCEIROS);
    if (!d.parceiros) d.parceiros = D.PARCERIA.SIM;
    delete d.parceria_entendida;
    return true;
  }
  function migrarDados(d) {
    let mudou = false;
    const mover = (de, para, fn = v => v) => {
      if (d[de] !== undefined && d[para] === undefined) {
        d[para] = fn(d[de]);
        mudou = true;
      }
    };
    mover('tipos', 'tipos_imovel');
    mover('cidades', 'cidades_compra');
    mover('forma_compra', 'formas_compra', v => (v ? [v] : []));
    mover('doc_favorecido', 'cpf_cnpj_favorecido');
    if (d.cidades_investimento === undefined && Array.isArray(d.cidades_compra)) {
      d.cidades_investimento = d.cidades_compra.slice();
      mudou = true;
    }
    if (d.experiencia === 'Sim' || d.experiencia === 'Não') {
      d.experiencia = D.EXPERIENCIAS[d.experiencia === 'Sim' ? 0 : 1];
      mudou = true;
    }
    // 21/12/2026: a pessoa pode marcar as duas opções de experiência.
    if (typeof d.experiencia === 'string') {
      d.experiencia = d.experiencia ? [d.experiencia] : [];
      mudou = true;
    }
    if (migrarParceiros(d)) mudou = true;
    if (d.bancarios_opcao === undefined && (d.banco || d.pix)) {
      d.bancarios_opcao = 'preencher';
      mudou = true;
    }
    return mudou;
  }
  {
    const legados = B.lista();
    let alterou = false;
    for (const r of legados) {
      // nomes genéricos antigos do protótipo
      if (/@example\.invalid$/i.test(r.d.email || '') && /^Investidor Exemplo \d+$/.test(r.d.nome_completo || '')) {
        const antigo = r.d.nome_completo;
        r.d.nome_completo = nomes[(Number(r.id.split('-')[1]) - 1) % nomes.length];
        if (r.d.favorecido === antigo) r.d.favorecido = r.d.nome_completo;
        alterou = true;
      }
      if (migrarDados(r.d)) alterou = true;
      // Exemplos do protótipo anteriores à pergunta sobre parceiros.
      if (r.exemplo && !r.d.parceiros) {
        r.d.parceiros = D.PARCERIA.SOZINHO;
        alterou = true;
      }
      // vínculo antigo: corretor (CR-000N / CRT-000N) → responsavel
      if (!r.responsavel) {
        r.responsavel = r.corretor
          ? { tipo: 'CRT', id: String(r.corretor.id).replace(/^CR-/, 'CRT-'), nome: r.corretor.nome, whatsapp: r.corretor.whatsapp || '' }
          : { ...D.REDE };
        r.origem_roteamento = r.corretor ? 'Atribuído pela ADM (versão anterior)' : 'Sem indicação → Rede Love Sale';
        r.atribuidoEm = r.atribuidoEm || Date.now();
        r.inicioEm = r.corretor ? Date.now() : null;
        delete r.corretor;
        alterou = true;
      }
    }
    if (alterou) B.gravarLista(legados);
    const rs = B.st.ler('rascunhos', {});
    let rsMudou = false;
    for (const k of Object.keys(rs)) {
      const R = rs[k];
      if (!R?.d) continue;
      // Rascunhos nos quais "Todas" também marcou as opções especiais.
      const investimento = R.d.cidades_investimento;
      if (Array.isArray(investimento) && investimento.length > D.cidades.length && D.cidades.every(c => investimento.includes(c))) {
        R.d.cidades_investimento = D.cidades.slice();
        rsMudou = true;
      }
      // 21/12/2026: experiência virou lista, e o documento do titular não copia mais o CPF do cadastro.
      if (typeof R.d.experiencia === 'string' && !['Sim', 'Não'].includes(R.d.experiencia)) {
        R.d.experiencia = R.d.experiencia ? [R.d.experiencia] : [];
        rsMudou = true;
      }
      if (migrarParceiros(R.d)) rsMudou = true;
      if (R.d.bancarios_opcao !== 'preencher' && R.d.cpf_cnpj_favorecido) {
        delete R.d.cpf_cnpj_favorecido;
        rsMudou = true;
      }
      if (R.v === 3) continue;
      migrarDados(R.d);
      R.v = 3;
      R.etapa = 0; // a ordem das etapas mudou: o app volta para a primeira etapa incompleta
      rsMudou = true;
    }
    if (rsMudou) B.st.gravar('rascunhos', rs);
  }
  sincronizarExemplos();
  // Exemplos de quem ainda está preenchendo: um indicado pelo Corretor e outro pelo Líder das contas de demonstração (uma vez só).
  if (!B.st.ler('exemplos_andamento', false)) {
    const rs = B.st.ler('rascunhos', {});
    const basico = exemplo(1);
    const ids = V.campos(0).map(f => f.id);
    const comum = Object.fromEntries(Object.entries(basico).filter(([k]) => ids.includes(k)));
    [
      { n: 1, nome: 'Helena Prado Nogueira', indicador_codigo: 'CRT-0001', etapa: 2, extra: { cidades_investimento: [D.cidades[0], D.cidades[2]] } },
      { n: 2, nome: 'Otávio Ramos Bittencourt', indicador_codigo: 'LID-0001', etapa: 3, extra: {
        cidades_investimento: [D.cidades[3]], tipos_imovel: ['Casa', 'Terreno'], cidades_compra: [D.cidades[3]], finalidades: ['Aluguel permanente'],
        parceiros: D.PARCERIA.INFO, valor_dinheiro: 'R$ 150.000' } }
    ].forEach(({ n, nome, indicador_codigo, etapa, extra }) => {
      const email = 'andamento' + n + '@example.invalid';
      rs[email] ||= {
        v: 3, etapa, erros: {}, volta: false, ultimoAvanco: Date.now() - n * HORA, lembretes: [],
        d: { ...comum, ...extra, nome_completo: nome, email, cpf: LS.cpfTeste(871239000 + n), whatsapp: '(13) 98455-100' + n,
          origem: LS.convite.ORIGEM, origem_ref: true, indicador_codigo }
      };
    });
    B.st.gravar('rascunhos', rs);
    B.st.gravar('exemplos_andamento', true);
  }
  // Os exemplos em preenchimento também têm o código definitivo desde o início (22/12/2026).
  if (!B.st.ler('exemplos_andamento_codigo', false)) {
    Object.keys(B.st.ler('rascunhos', {})).filter(email => /^andamento\d@example\.invalid$/.test(email)).sort().forEach(email => B.abrirCadastro(email));
    B.st.gravar('exemplos_andamento_codigo', true);
  }

  const usado = cpf => B.lista().some(r => LS.dig(r.d.cpf) === cpf);
  const emailUsado = email => !!B.st.ler('contas', {})[email.toLowerCase()];
  const captadorDe = r => (r.cap && r.cap.captador) || r.responsavel || D.REDE;
  const motivoCaptacao = d =>
    [d.vender_antes === 'Sim' ? 'precisa vender antes' : '', d.imovel_para_venda === 'Sim' ? 'imóvel para venda' : ''].filter(Boolean).join(' e ');
  const consultaDe = r => (FILA() && r.fin?.consultaId ? FILA().obter(r.fin.consultaId) : null);
  const vars = (r, extra = {}) => ({
    nome_investidor: r.d.nome_completo,
    cod_investidor: r.id,
    tipo_imovel: (r.d.tipos_imovel || []).join(', '),
    cidades_compra: D.regioesCompra(r.d).join(', '),
    finalidade: (r.d.finalidades || []).join(', '),
    forma_compra: (r.d.formas_compra || []).join(', '),
    valor_dinheiro: r.d.valor_dinheiro,
    valor_fgts: r.d.valor_fgts || 'Não informado',
    nome_corretor: r.responsavel?.nome || '',
    whatsapp_corretor: r.responsavel?.whatsapp || 'informado no primeiro contato',
    responsavel: r.responsavel ? r.responsavel.nome + ' (' + r.responsavel.id + ')' : '',
    origem_roteamento: r.origem_roteamento || '',
    valor_aprovado: r.fin?.valor_aprovado || '',
    situacao_credito: r.fin?.consultaId
      ? 'Pedido ' + r.fin.consultaId + ' aberto na fila do correspondente.'
      : r.d.autorizou_consulta ? '' : 'Aguarda a autorização do investidor para envio ao correspondente.',
    motivo_captacao: motivoCaptacao(r.d),
    captador: r.cap ? captadorDe(r).nome : '',
    ...extra
  });
  function mensagem(n, r, extra = {}, evento = '') {
    const m = D.MENSAGENS.find(x => x.id === 'Cód. ' + n);
    if (!m || m.sugestao) return;
    const chave = [r.id, m.id, m.para, evento].join('|');
    if (B.mensagens().some(x => x.evento === chave)) return;
    // Mensagens ao Responsável guardam o código dele para a fila (visão do responsável na ADM provisória).
    B.registrarMensagem({ cod: m.id, titulo: m.titulo, tag: m.tag, texto: B.preencher(m.texto, vars(r, extra)), para: m.para, reg: r.id, evento: chave,
      resp: m.para === 'Responsável' ? r.responsavel?.id || '' : '' });
  }
  const erro = msg => ({ ok: false, erro: msg });
  const mudar = (id, permitir, fn, txt) => {
    const r = B.obter(id);
    if (!r || !permitir(r)) return erro('Ação indisponível neste status.');
    const novo = B.atualizar(id, x => {
      const antes = [x.status, x.fin?.status, x.cap?.status];
      fn(x);
      const depois = [x.status, x.fin?.status, x.cap?.status];
      const mudancas = depois
        .map((s, i) => (s !== antes[i] ? ['Investidores', 'Financiamentos', 'Captação'][i] + ': ' + (antes[i] || '—') + ' → ' + s : ''))
        .filter(Boolean);
      B.historico(x, txt + (mudancas.length ? ' | ' + mudancas.join(' · ') : ''));
    });
    return { ok: true, r: novo };
  };
  const acao = (id, permitir, fn, txt, notificar) => {
    const ret = mudar(id, permitir, fn, txt);
    if (ret.ok && notificar) notificar(ret.r);
    return ret;
  };
  const ativo = r => r.status !== 'inativo' && r.status !== 'compra';
  const cadastrados = D.ESTACOES_CADASTRADOS.map(a => a.v);
  const etapasAtivas = ['novo', ...cadastrados];
  const atrasado = (r, agora = Date.now()) => r.status === 'novo' && !!r.atribuidoEm && agora - r.atribuidoEm > 24 * HORA;
  const estacaoAdm = (r, agora = Date.now()) => atrasado(r, agora) ? D.FILTRO_ATRASADOS.v : r.status;
  // Abre a pré-análise na fila do Correspondente (só com o consentimento · ROLES §5.1). Devolve o código ou ''.
  function abrirPreAnalise(r, banco = '') {
    const fila = FILA();
    if (!fila || !D.precisaAnaliseCredito(r.d) || r.d.autorizou_consulta !== true) return '';
    const existente = fila.daOrigem('investidores', r.id);
    if (existente?.tipo === 'CREDITO' && !['aprovado', 'negado', 'respondida', 'cancelada'].includes(existente.status)) return existente.id;
    const q = fila.solicitar({ tipo: 'CREDITO', modulo: 'investidores', ref_id: r.id, nome: r.d.nome_completo, cpf: r.d.cpf,
      cidade: D.cidadesCompra(r.d)[0] || '', consentimento: true, banco });
    return q.ok ? q.id : '';
  }
  const podeSolicitarAnalise = r => !!r && ativo(r) && r.fin?.status === 'simulacao' && !r.fin.consultaId && D.precisaAnaliseCredito(r.d);
  // Resposta da fila (aprovado/negado) → resultado do financiamento do investidor, sem exigir a simulação antes.
  function receberCredito(q) {
    const aprovado = q.status === 'aprovado';
    return acao(
      q.ref_id,
      r => r.fin?.consultaId === q.id && ['simulacao', 'analise'].includes(r.fin.status),
      r => {
        r.fin.status = aprovado ? 'aprovado' : 'negado';
        r.fin.valor_aprovado = aprovado ? q.valor_aprovado || '' : '';
        r.fin.banco = q.banco || r.fin.banco || '';
      },
      'Correspondente ' + (q.correspondente_nome || '') + ' · ' + q.id + ': ' + (aprovado ? 'CRÉDITO APROVADO' : 'CRÉDITO NEGADO'),
      r => mensagem(aprovado ? 12 : 13, r, {}, q.id)
    );
  }

  // Conta deixada para depois do envio.
  const bloqueioConta = r => D.CONTA.bloqueio(r.d, r.status !== 'inativo');

  const acoes = {
    enviarCadastro(d0) {
      const d = semBancarios(JSON.parse(JSON.stringify(d0)));
      const semCredito = D.precisaAnaliseCredito(d);
      d.autorizou_consulta = semCredito && d.autorizou_consulta === true;
      d.autoriza_oportunidades = d.autoriza_oportunidades === true;
      if (D.compraEmQualquerCidade(d)) delete d.cidades_compra_outras;
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      if (
        !LS.valido.email(d.email) ||
        D.etapas.some((_, i) => !V.completa(i, d, usado)) ||
        !['pular', 'preencher'].includes(d.bancarios_opcao) ||
        Object.keys(V.aceites(d)).length ||
        usado(LS.dig(d.cpf)) ||
        B.lista().some(r => r.d.email.toLowerCase() === d.email.toLowerCase())
      )
        return erro('Confira os campos, o aceite e a duplicidade do cadastro.');
      const id = B.codigoDoCadastro(d.email),
        rota = rotear(d),
        captar = d.vender_antes === 'Sim' || d.imovel_para_venda === 'Sim';
      const r = {
        id,
        d,
        status: 'novo',
        responsavel: rota.responsavel,
        origem_roteamento: rota.origem,
        atribuidoEm: Date.now(),
        inicioEm: null,
        fin: semCredito ? { status: 'simulacao' } : null,
        cap: captar ? { status: 'contato', motivo: motivoCaptacao(d), captador: null } : null,
        criado: LS.agora(),
        hist: [[LS.agora(), 'Investidor: cadastro 100% concluído – NOVO · ' + rota.origem + ' · responsável ' + rota.responsavel.nome]],
        aceite: {
          versao: window.InvestidoresTermo.versao,
          em: LS.agora(),
          lgpd: true,
          spc: d.autoriza_consulta_spc === true,
          consulta: !!d.autorizou_consulta,
          oportunidades: !!d.autoriza_oportunidades
        },
        oportunidades: []
      };
      if (r.fin) B.historico(r, 'Financiamentos: crédito não aprovado – AGUARDANDO SIMULAÇÃO');
      if (r.cap) B.historico(r, 'Captação: AGUARDANDO CONTATO (' + r.cap.motivo + ') · captador = responsável do investidor');
      B.gravarLista([r, ...B.lista()]);
      if (r.fin) {
        const q = abrirPreAnalise(r);
        if (q) B.atualizar(id, x => {
          x.fin.consultaId = q;
          B.historico(x, 'Fila de consultas · pré-análise ' + q + ' aberta para o correspondente (autorização do investidor)');
        });
      }
      const salvo = B.obter(id);
      [4, 5, 7].forEach(n => mensagem(n, salvo));
      if (salvo.responsavel.tipo !== 'ADM') mensagem(9, salvo, {}, salvo.responsavel.id);
      if (salvo.fin) [10, 11].forEach(n => mensagem(n, salvo));
      if (salvo.cap) [14, 15].forEach(n => mensagem(n, salvo));
      return { ok: true, id };
    },
    // Depois do envio nada muda pela área. Só entra a conta que a pessoa deixou para depois, uma vez (28/12/2026).
    cadastrarConta(id, d) {
      const r0 = B.obter(id);
      const motivo = r0 ? bloqueioConta(r0) : 'Cadastro não encontrado.';
      if (motivo) return erro(motivo);
      if (Object.keys(V.conta(d)).length) return erro('Complete os campos antes de salvar.');
      return mudar(id, () => true, r => {
        D.CONTA.copiar(d, r.d);
        r.d.bancarios_opcao = 'preencher';
      }, 'Investidor cadastrou a conta bancária depois do envio.');
    },
    preferenciaOportunidades(id, autoriza) {
      return mudar(
        id,
        r => r.d.autoriza_oportunidades !== autoriza && typeof autoriza === 'boolean',
        r => {
          r.d.autoriza_oportunidades = autoriza;
          r.aceite = { ...r.aceite, oportunidades: autoriza, oportunidades_em: LS.agora() };
        },
        autoriza ? 'Investidor autorizou o recebimento de oportunidades.' : 'Investidor desativou o recebimento de oportunidades.'
      );
    },
    solicitarAnaliseCredito(id) {
      const r = B.obter(id);
      if (!podeSolicitarAnalise(r)) {
        return erro('A análise de crédito não está disponível neste momento.');
      }
      const ret = r.d.autorizou_consulta === true ? { ok: true, r } : mudar(
        id,
        () => true,
        x => {
          x.d.autorizou_consulta = true;
          x.aceite = { ...x.aceite, consulta: true, consulta_em: LS.agora() };
        },
        'Investidor autorizou o envio de nome e CPF ao correspondente.'
      );
      const consultaId = abrirPreAnalise(ret.r);
      if (!consultaId) return erro('A autorização foi registrada. Tente solicitar a análise novamente.');
      return mudar(
        id,
        x => !x.fin.consultaId,
        x => { x.fin.consultaId = consultaId; },
        'Fila de consultas · pré-análise ' + consultaId + ' aberta a pedido do investidor.'
      );
    },
    // ADM/Armando: permanece com a Rede (codigo = 'ADM') ou realoca para um Corretor ATIVO ou Líder VERIFICADO/ATIVO.
    atribuir(id, codigo) {
      const c = codigo === 'ADM' ? { ...D.REDE } : candidatos().find(x => x.id === codigo);
      if (!c) return erro('Selecione a Rede Love Sale, um Corretor ATIVO ou um Líder verificado.');
      const resp = codigo === 'ADM' ? c : resumoResp(c);
      return acao(
        id,
        r => ativo(r) && ['novo', 'atendimento', 'aguardando'].includes(r.status) && r.responsavel?.id !== resp.id,
        r => {
          r.responsavel = resp;
          r.origem_roteamento = 'Realocado pela ADM';
          r.atribuidoEm = Date.now();
          r.inicioEm = null;
          r.status = 'novo';
        },
        LS.quemAdm() + ': responsável → ' + resp.nome + ' (' + resp.id + ')',
        r => {
          if (resp.tipo !== 'ADM') mensagem(9, r, {}, resp.id + '|' + r.hist.length);
        }
      );
    },
    // O responsável (Corretor, Líder ou a própria Rede) inicia o atendimento: encerra o prazo de 24 h.
    iniciarAtendimento(id) {
      return acao(
        id,
        r => ativo(r) && r.status === 'novo' && !!r.responsavel,
        r => {
          r.inicioEm = Date.now();
          r.status = 'atendimento';
        },
        'Responsável: atendimento iniciado',
        r => mensagem(8, r, {}, r.responsavel.id + '|' + r.inicioEm)
      );
    },
    // Captação: sem captador próprio, segue o responsável do investidor. A ADM pode alocar um Corretor/Líder captador da cidade.
    atribuirCaptador(id, codigo) {
      const c = codigo === '' ? null : codigo === 'ADM' ? { ...D.REDE } : candidatos().find(x => x.id === codigo);
      if (codigo !== '' && !c) return erro('Selecione um captador cadastrado.');
      return mudar(
        id,
        r => ativo(r) && ['contato', 'visita'].includes(r.cap?.status),
        r => {
          r.cap.captador = c ? (c.tipo === 'ADM' ? c : resumoResp(c)) : null;
        },
        'Captação: captador → ' + (c ? c.nome + ' (' + c.id + ')' : 'responsável do investidor')
      );
    },
    aguardarImovel(id) {
      return mudar(
        id,
        r => r.status === 'atendimento',
        r => (r.status = 'aguardando'),
        'Responsável: AGUARDANDO IMÓVEL'
      );
    },
    // Imóvel novo ofertado a quem aguardava devolve o investidor para EM ATENDIMENTO.
    oportunidade(id, imovel) {
      if (!imovel.codigo || !imovel.cidade || !imovel.valor) return erro('Informe os dados fictícios da oportunidade.');
      const jaOfertado = (B.obter(id)?.oportunidades || []).some(x => x.codigo.toUpperCase() === imovel.codigo.toUpperCase());
      if (jaOfertado) return erro('O imóvel ' + imovel.codigo + ' já foi ofertado a este investidor.');
      return acao(
        id,
        r => ['atendimento', 'aguardando'].includes(r.status) &&
          (D.compraEmQualquerCidade(r.d) || D.cidadesCompra(r.d).includes(imovel.cidade)) &&
          (r.d.tipos_imovel || []).includes(imovel.tipo) &&
          r.d.finalidades.includes(imovel.finalidade),
        r => {
          r.oportunidades = r.oportunidades || [];
          r.oportunidades.push({ ...imovel, em: LS.agora() });
          r.status = 'atendimento';
        },
        'Responsável: imóvel ' + imovel.codigo + ' ofertado (simulação)',
        r => {
          const v = { cod_imovel: imovel.codigo, cidade_imovel: imovel.cidade, tipo_imovel: imovel.tipo, valor_imovel: imovel.valor };
          if (r.d.autoriza_oportunidades) mensagem(16, r, v, imovel.codigo);
          mensagem(17, r, v, imovel.codigo);
        }
      );
    },
    compra(id, codigo) {
      if (!codigo.trim()) return erro('Informe o código do imóvel.');
      return acao(
        id,
        r => r.status === 'atendimento',
        r => {
          r.status = 'compra';
          r.imovel_comprado = codigo.trim();
        },
        'Responsável: COMPRA REALIZADA · ' + codigo.trim() + ' (registro fictício)',
        r => mensagem(18, r, { cod_imovel: r.imovel_comprado })
      );
    },
    desativar(id, motivo) {
      const texto = String(motivo ?? '').trim();
      if (!texto) return erro('Informe o motivo da desativação.');
      return mudar(
        id,
        r => r.status !== 'inativo',
        r => {
          r.antes = r.status;
          r.status = 'inativo';
        },
        LS.quemAdm() + ': cadastro desativado · Motivo: ' + texto
      );
    },
    reabrir(id, motivo) {
      const texto = String(motivo ?? '').trim();
      if (!texto) return erro('Informe o motivo da reabertura.');
      return mudar(
        id,
        r => r.status === 'inativo',
        r => {
          // Legados sem etapa anterior voltam ao atendimento se ele já começou.
          r.status = etapasAtivas.includes(r.antes) ? r.antes : r.inicioEm ? 'atendimento' : 'novo';
          if (r.status === 'novo') {
            r.atribuidoEm = Date.now();
            r.inicioEm = null;
          }
          delete r.antes;
        },
        LS.quemAdm() + ': cadastro reaberto · Motivo: ' + texto
      );
    },
    simular(id, dados) {
      if (!dados.valor || !dados.prazo || !dados.parcela) return erro('Preencha os valores fictícios.');
      return mudar(
        id,
        r => ativo(r) && ['simulacao', 'negado'].includes(r.fin?.status),
        r => {
          r.fin.simulacao = dados;
          r.fin.status = 'simulacao';
        },
        'Financiamentos: simulação registrada (sem consulta real)'
      );
    },
    // Caminho da ADM (sem pedido na fila): só com simulação e o consentimento; abre a pré-análise CRD-0000 na fila.
    banco(id, banco) {
      if (!banco.trim()) return erro('Informe o banco fictício.');
      const ret = mudar(
        id,
        r => ativo(r) && r.fin?.status === 'simulacao' && !!r.fin.simulacao && r.d.autorizou_consulta && !consultaAberta(r),
        r => {
          r.fin.banco = banco;
          r.fin.status = 'analise';
        },
        'Financiamentos: EM ANÁLISE NO BANCO (simulação, nenhum dado enviado)'
      );
      if (ret.ok) {
        const q = abrirPreAnalise(ret.r, banco.trim());
        if (q) B.atualizar(id, r => {
          r.fin.consultaId = q;
          B.historico(r, 'Fila de consultas · pré-análise ' + q + ' aberta para o correspondente');
        });
      }
      return ret;
    },
    // Decisão de 11/12/2026: a ADM registra o resultado direto depois da simulação; o envio ao banco/correspondente é opcional.
    resultado(id, aprovado, valor) {
      if (aprovado && !valor.trim()) return erro('Informe o valor fictício liberado.');
      return acao(
        id,
        r => ativo(r) && (r.fin?.status === 'analise' || (r.fin?.status === 'simulacao' && !!r.fin.simulacao)),
        r => {
          r.fin.status = aprovado ? 'aprovado' : 'negado';
          r.fin.valor_aprovado = aprovado ? valor : '';
        },
        'Financiamentos: ' + (aprovado ? 'CRÉDITO APROVADO' : 'CRÉDITO NEGADO') + ' (registro de resultado fictício)',
        r => {
          mensagem(aprovado ? 12 : 13, r, {}, String(r.hist.length));
          // Fecha a pré-análise aberta na fila quando o resultado foi registrado por aqui.
          if (FILA()) FILA().fecharPelaOrigem('investidores', id, aprovado ? 'CRÉDITO APROVADO' : 'CRÉDITO NEGADO');
        }
      );
    },
    agendar(id, info) {
      if (!info.data || !info.tipo || !info.endereco) return erro('Informe os dados da visita.');
      return mudar(
        id,
        r => ativo(r) && r.cap?.status === 'contato',
        r => {
          Object.assign(r.cap, info, { status: 'visita' });
        },
        'Captação: VISITA AGENDADA (simulação)'
      );
    },
    captar(id, codigo) {
      if (!codigo.trim()) return erro('Informe o código fictício do imóvel.');
      return mudar(
        id,
        r => ativo(r) && r.cap?.status === 'visita',
        r => {
          r.cap.status = 'captado';
          r.cap.imovel = codigo;
        },
        'Captação: IMÓVEL CAPTADO (simulação)'
      );
    },
    naoCaptar(id, motivo) {
      if (!motivo.trim()) return erro('Informe o motivo.');
      return mudar(
        id,
        r => ativo(r) && ['contato', 'visita'].includes(r.cap?.status),
        r => {
          r.cap.status = 'nao_captado';
          r.cap.motivo_nao = motivo;
        },
        'Captação: NÃO CAPTADO – ' + motivo
      );
    },
    // Alerta à ADM quando o responsável passa de 24 h sem iniciar o atendimento (Cód. 20). Job real é do backend.
    verificarPrazos(agora = Date.now()) {
      const atrasados = B.lista().filter(r => atrasado(r, agora));
      atrasados.forEach(r => mensagem(20, r, {}, String(r.atribuidoEm)));
      return atrasados.map(r => r.id);
    }
  };
  const consultaAberta = r => {
    const q = consultaDe(r);
    return !!q && !['aprovado', 'negado', 'respondida', 'cancelada'].includes(q.status);
  };
  const interesses = d => Object.entries(D.INTERESSES).filter(([, x]) => x.se(d)).map(([k]) => k);
  // ---------- opções do investidor nos grids da ADM, do Corretor e do Líder (22/12/2026) ----------
  // Mesmo sem completar o cadastro, o investidor que já concluiu o Básico (com o aceite LGPD) aparece para quem vai atender,
  // só com as opções de investimento: sem CPF, contato, nascimento, dados bancários ou autorização de crédito.
  const OPCOES_GRID = ['nome_completo', 'cidades_investimento', 'cidades_outra', 'tipos_imovel', 'tipo_outro', 'cidades_compra', 'cidades_compra_outras',
    'finalidades', 'formas_compra', 'parceiros', 'credito_aprovado', 'valor_dinheiro', 'valor_fgts', 'experiencia', 'imovel_para_venda', 'vender_antes',
    'info_leiloes', 'imovel_outro_corretor'];
  const opcoesDe = d => Object.fromEntries(OPCOES_GRID.filter(k => !LS.vazio(d[k])).map(k => [k, d[k]]));
  // Lista pronta para mostrar: [rótulo, resposta] das opções já respondidas.
  const opcoesRelevantes = d => D.etapas.slice(1, D.OPCIONAL).flatMap((_, i) => V.campos(i + 1))
    .filter(f => OPCOES_GRID.includes(f.id) && LS.campos.visivel(f, d) && !LS.vazio(d[f.id]))
    .map(f => [f.l, Array.isArray(d[f.id]) ? d[f.id].join(', ') : String(d[f.id])]);
  function emPreenchimento(responsavelId = '') {
    const enviados = new Set(B.lista().map(r => String(r.d.email || '').toLowerCase()));
    return Object.entries(B.st.ler('rascunhos', {}))
      .filter(([email, R]) => R?.d && !enviados.has(email.toLowerCase()) && R.d.aceite_lgpd === true && V.completa(0, R.d, usado))
      .map(([, R]) => {
        const feitas = D.etapas.map((_, i) => (i === D.OPCIONAL ? !!R.d.bancarios_opcao : true) && V.completa(i, R.d, usado));
        const falta = feitas.indexOf(false);
        const rota = rotear(R.d);
        return {
          parcial: true,
          codigo: LS.preenchimento.obter('investidores', R.d.email)?.id || '',
          chave: 'andamento-' + (R.ultimoAvanco || 0),
          d: opcoesDe(R.d),
          etapa: falta < 0 ? D.etapas.length : falta + 1,
          total: D.etapas.length,
          responsavel: rota.responsavel,
          origem_roteamento: rota.origem,
          em: R.ultimoAvanco || 0
        };
      })
      .filter(r => !responsavelId || r.responsavel.id === responsavelId)
      .sort((a, b) => b.em - a.em);
  }
  // Investidores de um Corretor ou Líder: só os dele, sem CPF nem dados bancários.
  const doResponsavel = id => !id ? [] : [
    ...B.lista().filter(r => r.status !== 'inativo' && r.responsavel?.id === id).map(r => ({
      id: r.id, status: r.status, d: opcoesDe(r.d), responsavel: r.responsavel, atrasado: atrasado(r) })),
    ...emPreenchimento(id)
  ];
  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const rede = r => r.responsavel?.tipo === 'ADM';
  const emAtendimento = r => {
    if (r.status === 'atendimento') return '';
    if (!ativo(r)) return 'O atendimento já terminou.';
    return r.status === 'novo'
      ? 'Inicie o atendimento primeiro.'
      : 'O investidor já está aguardando. Oferte um novo imóvel para retomar o atendimento.';
  };
  const captando = r => ativo(r) && ['contato', 'visita'].includes(r.cap?.status);
  const bloqueio = {
    zap: r => (r.d.whatsapp ? '' : 'WhatsApp não cadastrado.'),
    atender: r => {
      if (r.status !== 'novo') return 'O atendimento já foi iniciado.';
      return rede(r) ? '' : 'O atendimento está com ' + (r.responsavel?.nome || 'outro responsável') + '. Use Realocar ou acompanhe pela ficha.';
    },
    realocar: r => {
      if (!ativo(r)) return 'O atendimento já terminou.';
      return ['novo', 'atendimento', 'aguardando'].includes(r.status) ? '' : 'O atendimento não permite realocação.';
    },
    // Visão do responsável
    iniciar: r => (r.status === 'novo' ? '' : 'O atendimento já foi iniciado ou terminou.'),
    ofertar: r => (r.status === 'aguardando' ? '' : emAtendimento(r)),
    aguardar: emAtendimento,
    compra: emAtendimento,
    // Financiamentos
    simular: r => (ativo(r) && ['simulacao', 'negado'].includes(r.fin?.status) ? '' : 'Aguarde um novo pedido.'),
    banco: r => {
      if (consultaAberta(r)) return 'A pré-análise já está na fila do correspondente.';
      return ativo(r) && r.fin?.status === 'simulacao' && !!r.fin.simulacao && r.d.autorizou_consulta
        ? ''
        : 'Exige simulação e autorização registrada do investidor.';
    },
    resultado: r => (ativo(r) && (r.fin?.status === 'analise' || (r.fin?.status === 'simulacao' && !!r.fin.simulacao))
      ? ''
      : 'Registre a simulação antes do resultado.'),
    // Captação
    captador: r => (captando(r) ? '' : 'A captação já terminou.'),
    agendar: r => (ativo(r) && r.cap?.status === 'contato' ? '' : 'A visita já foi agendada ou o atendimento terminou.'),
    captar: r => (ativo(r) && r.cap?.status === 'visita' ? '' : 'Agende a visita antes.'),
    naoCaptar: r => (captando(r) ? '' : 'Ação indisponível neste status.')
  };
  const feito = {
    realocar: r => !rede(r),
    atender: r => r.status !== 'novo' || !!r.inicioEm,
    reabrir: r => r.status === 'inativo' && (r.hist || []).some(h => /reaberto/i.test(h[1] || ''))
  };
  // Resposta da fila de consultas (pré-análise do Correspondente) → resultado do financiamento do investidor.
  if (FILA()) FILA().aoResponder('investidores', q => receberCredito(q));
  return {
    // NOVO espera o primeiro atendimento: fica em Pendentes até o responsável iniciar.
    aguardaAdm: r => r.status === 'novo' && (r.responsavel?.tipo === 'ADM' || atrasado(r)),
    grupoCadastro: r => LS.grupoCadastro(r.status, cadastrados),
    ...B,
    acoes,
    bloqueio,
    feito,
    ativo,
    usado,
    emailUsado,
    exemplo,
    mensagem,
    corretores,
    corretoresPara,
    responsaveisPara,
    candidatos,
    atende,
    rotear,
    captadorDe,
    consultaDe,
    consultaAberta,
    podeSolicitarAnalise,
    bloqueioConta,
    atrasado,
    estacaoAdm,
    sincronizarExemplos,
    interesses,
    opcoesRelevantes,
    emPreenchimento,
    doResponsavel,
    receberCredito,
    nomeTeste,
    HORA
  };
})();
