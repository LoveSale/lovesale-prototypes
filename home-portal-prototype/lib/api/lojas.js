/* Lojas Comerciais · regras do módulo e dados fictícios (PROTÓTIPO, tudo no navegador).
   Uma captação (LJ-0001…) guarda os 11 cadastros em dados[<slug>], no formato plano do kit (d[id]).
   As telas (components/dashboard/lojas/app.js) só desenham: toda regra fica aqui, em API.acoes e nas funções de leitura.
   Relógio da prévia: API.agora() = hora real + deslocamento (botões +24 h / +48 h / +72 h da ADM). */
(() => {
  'use strict';

  const LS = window.LS;
  const D = window.LojasDados;
  const HORA = 3600000;
  const DIA = 24 * HORA;
  const SLUGS = D.etapas.map(e => e.slug);
  const indice = slug => SLUGS.indexOf(slug);

  // ---------- relógio da prévia ----------
  const base = LS.criarApi({ ns: 'ls-lojas-v1', prefixo: 'LJ', semente: () => semente(agora()) });
  const st = base.st;
  // Captações guardadas antes das contas demo (21/12/2026) só tinham o nome do captador: passam para a conta equivalente.
  (function ligarCaptadores() {
    const antigas = st.ler('cadastros', null);
    if (!antigas?.some(l => !l.captadorId)) return;
    antigas.filter(l => !l.captadorId).forEach(l => {
      const antes = l.captador;
      const c = D.CAPTADORES[antes !== 'Renata Silva' ? 'CRT-0001' : l.id === 'LJ-0095' ? 'LID-0002' : 'CRT-0002'];
      const trocar = (lista, campo) => (lista || []).forEach(x => {
        if (x[campo] === antes) x[campo] = c.nome;
      });
      l.captadorId = c.id;
      l.captador = c.nome;
      trocar(l.historico, 'por');
      trocar(l.aceites, 'aceitoPor');
      trocar(l.pedidos, 'pedidoPor');
    });
    base.gravarLista(antigas);
  })();
  const deslocamento = () => +st.ler('relogio', 0) || 0;
  const agora = () => Date.now() + deslocamento();
  const iso = (ms = agora()) => new Date(ms).toISOString();
  const quando = v => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }) : '—');

  // ---------- valores ----------
  const centavos = v => +LS.dig(v) || 0;
  const moeda = c => (c > 0 ? LS.mascara('moeda', String(c)) : '—');
  const vazioEtapa = slug =>
    ({
      proprietarios: { n: 0, destino: [] },
      dividas: { n: 0, tipos: [] },
      fotos: { fotos: [] },
      anexos: { anexos: {} },
      certidoes: { pessoais: {}, imovel: {} }
    })[slug] || {};
  const dadosVazios = () => Object.fromEntries(SLUGS.map(s => [s, vazioEtapa(s)]));

  // Proprietários e dívidas ficam planos (p1_nome, d2_valor…); estas funções devolvem a lista.
  // id = posição no cadastro (p1, p2…); uid = a pessoa, que não muda quando outro proprietário é removido.
  const proprietarios = d2 =>
    Array.from({ length: +d2.n || 0 }, (_, k) => {
      const p = 'p' + (k + 1) + '_';
      return {
        id: 'p' + (k + 1), uid: d2[p + 'uid'] || 'p' + (k + 1), nome: d2[p + 'nome'] || '', doc: d2[p + 'doc'] || '',
        cel: d2[p + 'cel'] || '', email: d2[p + 'email'] || '',
        civil: d2[p + 'civil'] || ''
      };
    });
  const dividas = d8 =>
    Array.from({ length: +d8.n || 0 }, (_, k) => {
      const p = 'd' + (k + 1) + '_';
      return { tipo: d8[p + 'tipo'] || '', credor: d8[p + 'credor'] || '', valor: d8[p + 'valor'] || '' };
    });
  const exigeConjuge = civil => D.CASADOS.includes(civil);
  const viaLink = loja => loja.dados.proprietarios.por_link === D.POR_LINK.SIM;

  // ---------- quem vê e quem mexe (conta: LS.captacao.conta()) ----------
  // O líder vem do cadastro do corretor: se a ADM trocar o corretor de equipe, as captações vão junto.
  const cadastroDe = id => {
    const ns = { CRT: 'ls-corretores-v1', LID: 'ls-lideres-v1' }[String(id).split('-')[0]];
    return ns ? LS.store(ns).ler('cadastros', []).find(r => r.id === id) : null;
  };
  const liderId = loja => {
    if (String(loja.captadorId).startsWith('LID-')) return loja.captadorId;
    const r = cadastroDe(loja.captadorId);
    return r ? r.lider_id || '' : D.CAPTADORES[loja.captadorId]?.lider || '';
  };
  function nomeLider(loja) {
    const lider = liderId(loja);
    if (lider === 'REDE') return 'Rede Love Sale';
    return cadastroDe(lider)?.d?.nome_completo || D.CAPTADORES[lider]?.nome || '—';
  }
  const ehDele = (conta, loja) => !!conta?.id && loja.captadorId === conta.id;
  const daEquipe = (conta, loja) => conta?.tipo === 'lider' && !!conta.id && !ehDele(conta, loja) && liderId(loja) === conta.id;
  const podeVer = (conta, loja) => !!conta?.adm || ehDele(conta, loja) || daEquipe(conta, loja);
  const podeEditar = (conta, loja) => !!conta?.adm || (!!conta?.captar && ehDele(conta, loja));

  // ---------- leitura das regras ----------
  const salva = (loja, slug) => loja.etapasSalvas.includes(slug);
  // Preenchido = salvo e com alguma resposta. Os cadastros opcionais podem ser pulados com CONTINUAR e ficam sem o ✓.
  const temConteudo = v => (v && typeof v === 'object' ? Object.values(v).some(temConteudo) : !LS.vazio(v));
  const preenchida = (loja, slug) => salva(loja, slug) && (D.OBRIGATORIAS.includes(slug) ||
    Object.entries(loja.dados[slug]).some(([k, v]) => !['n', 'termo4'].includes(k) && temConteudo(v)));
  const CONTAM = D.etapas.filter(e => !e.construcao).map(e => e.slug);
  const pendenciasObrigatorias = loja => D.OBRIGATORIAS.filter(s => !salva(loja, s));
  const obrigatoriasCompletas = loja => !pendenciasObrigatorias(loja).length;
  // A COD 5 só vale com os obrigatórios salvos e sem trava (COD 15) nem liberação da ADM (prazo vencido).
  const podeDefinirExclusividade = loja => obrigatoriasCompletas(loja) && !loja.exclusividade && !loja.exclusividadeTravada && !loja.liberadaEm;
  const completo = loja => CONTAM.every(s => preenchida(loja, s));
  const percentual = loja => Math.round((CONTAM.filter(s => preenchida(loja, s)).length / CONTAM.length) * 100);
  // Cadastros liberados: os já salvos, todos depois dos obrigatórios e, antes disso, até o primeiro obrigatório pendente.
  // Com os proprietários pelo link, o proprietário preenche os obrigatórios: o corretor segue até o fim enquanto espera.
  function acessivel(loja, slug) {
    if (salva(loja, slug) || obrigatoriasCompletas(loja)) return true;
    const primeira = indice(pendenciasObrigatorias(loja)[0]);
    return viaLink(loja) && !salva(loja, 'proprietarios') ? true : indice(slug) <= primeira;
  }
  const prazoFim = loja => (loja.prazoInicio ? new Date(loja.prazoInicio).getTime() + D.PRAZO_HORAS * HORA : null);
  const horasRestantes = (loja, ms = agora()) => {
    const fim = prazoFim(loja);
    return fim === null ? null : Math.max(0, Math.ceil((fim - ms) / HORA));
  };
  function situacaoPrazo(loja, ms = agora()) {
    if (loja.liberadaEm) return 'LIBERADO';
    if (completo(loja)) return 'COMPLETO';
    const fim = prazoFim(loja);
    if (fim === null) return 'SEM_PRAZO';
    return ms > fim ? 'VENCIDO' : 'NO_PRAZO';
  }
  const ROTULO_PRAZO = { SEM_PRAZO: 'Sem prazo', NO_PRAZO: 'No prazo', VENCIDO: 'Vencido', COMPLETO: 'Completo', LIBERADO: 'Liberado' };
  const precisaAvisoPrazo = (loja, ms = agora()) => situacaoPrazo(loja, ms) === 'NO_PRAZO' && horasRestantes(loja, ms) <= D.HORAS_AVISO;
  function situacaoRede(loja, ms = agora()) {
    if (loja.recusadoEm) return { tipo: 'RECUSADO', txt: 'Recusado pela ADM' };
    const ex = loja.exclusividade;
    if (!ex) return { tipo: 'EM_CADASTRO', txt: 'Em cadastro' };
    // Só entra na rede depois que a ADM aprova. O período só com a equipe continua valendo antes disso.
    const rede = loja.aprovadoEm ? { tipo: 'NA_REDE', txt: 'Na rede' } : loja.finalizadoEm ? { tipo: 'ANALISE', txt: 'Em análise na ADM' }
      : { tipo: 'EM_CADASTRO', txt: 'Em cadastro' };
    if (ex.tipo === 'REDE') return rede;
    if (loja.liberadaEm) return { tipo: 'LIBERADA', txt: 'Exclusividade liberada' };
    const termina = new Date(ex.confirmadoEm).getTime() + ex.dias * DIA;
    if (ms >= termina) return rede;
    return { tipo: 'SO_EQUIPE', txt: 'Só equipe (' + ex.dias + ' dias)', dias: ex.dias, termina };
  }
  // Aprovação da ADM: '' = pode aprovar ou recusar; senão, o motivo.
  const motivoAprovacao = loja => (!loja.finalizadoEm ? 'O captador ainda não enviou o cadastro.' : loja.recusadoEm ? 'Este cadastro já foi recusado.'
    : loja.aprovadoEm ? 'Este cadastro já foi aprovado.' : '');
  // "Imóvel para" aparece no cadastro 1 e no Financeiro: a última resposta salva vale nos dois.
  function igualarFinalidade(l, slug) {
    const { finalidade: v } = l.dados[slug] || {};
    if (v && ['proprietarios', 'financeiro'].includes(slug)) {
      ['proprietarios', 'financeiro'].forEach(s => { l.dados[s] = { ...l.dados[s], finalidade: v }; });
    }
  }
  const finalidade = loja => loja.dados.financeiro.finalidade || '';
  const espelhoLocacaoAtivo = loja => finalidade(loja) === D.FIN.AMBOS;
  const rotuloFinalidade = fin => (fin === D.FIN.AMBOS ? 'Venda e locação' : fin === D.FIN.LOCACAO ? 'Locação' : 'Venda');
  const tipoCurto = loja => ({ [D.RUA]: 'Loja de rua', [D.SHOPPING]: 'Loja de shopping' })[loja.dados.inicial.tipo_loja] || '—';
  function enderecoCompleto(d1) {
    return [ruaNumero(d1), d1.bairro, d1.cidade_uf].filter(Boolean).join(' · ');
  }
  const ruaNumero = d1 => (d1.rua ? [d1.rua, d1.numero, d1.complemento].filter(Boolean).join(', ') : '');
  // Mesmo CEP e número é o mesmo imóvel, a não ser que os dois tenham complemento e eles sejam diferentes (lojas do mesmo prédio).
  function duplicada(cep, numero, codigoAtual, complemento) {
    const limpo = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const [c, n, comp] = [LS.dig(cep), limpo(numero), limpo(complemento)];
    if (c.length !== 8 || !n) return null;
    return base.lista().find(l => {
      const d1 = l.dados.inicial;
      const outro = limpo(d1.complemento);
      return l.id !== codigoAtual && !l.liberadaEm && !l.recusadoEm && LS.dig(d1.cep) === c && limpo(d1.numero) === n && (!comp || !outro || comp === outro);
    }) || null;
  }
  const totalDividas = d8 => (d8.existe === 'Sim' ? dividas(d8).reduce((s, x) => s + centavos(x.valor), 0) : 0);
  const dividasPassamEntrada = loja => {
    const entrada = centavos(loja.dados.financeiro.valor_entrada);
    return entrada > 0 && totalDividas(loja.dados.dividas) > entrada;
  };
  function pessoasCertidoes(d2) {
    return proprietarios(d2).flatMap((p, i) => {
      const nome = p.nome.trim() || 'Proprietário ' + (i + 1);
      const lista = [{ id: p.uid, nome, papel: 'Proprietário' }];
      if (exigeConjuge(p.civil)) lista.push({ id: p.uid + '-conjuge', nome: 'Cônjuge de ' + nome, papel: 'Cônjuge' });
      return lista;
    });
  }
  const linkExpirado = (loja, ms = agora()) => !loja.linkVendedor || ms > new Date(loja.linkVendedor.expiraEm).getTime();
  const precisaReenvio = (c, ms = agora()) => !c.resposta && !c.reenviadaEm && ms - new Date(c.enviadaEm).getTime() >= D.HORAS_REENVIO * HORA;
  const termoAceito = (loja, n) => loja.aceites.some(a => a.termo === n);
  const contato = loja => {
    const d2 = loja.dados.proprietarios;
    return proprietarios(d2).find(p => p.id === d2.contato) || proprietarios(d2)[0] || null;
  };
  const nomeVendedor = loja => loja.linkVendedor?.vendedorNome || contato(loja)?.nome || '';
  // Dono que vai usar o dinheiro da venda para comprar outro imóvel: outra oportunidade de negócio para a rede.
  const querComprar = loja => salva(loja, 'proprietarios') && (loja.dados.proprietarios.destino || []).includes(D.COMPRA_OUTRO);
  function valoresMensagem(loja, ms = agora()) {
    return {
      'nome do corretor': loja ? loja.captador : D.CORRETOR,
      'código do imóvel': loja ? loja.id : '',
      'endereço completo do imóvel': loja ? enderecoCompleto(loja.dados.inicial) || '—' : '',
      horas: String(loja ? horasRestantes(loja, ms) ?? D.PRAZO_HORAS : D.PRAZO_HORAS),
      'venda / locação': loja ? rotuloFinalidade(finalidade(loja)).toLowerCase() : 'venda',
      'nome do proprietário': loja ? nomeVendedor(loja) || 'do imóvel' : ''
    };
  }
  function espelhoLocacao(loja) {
    const { inicial, especificacoes: e3, financeiro: e6, fotos } = loja.dados;
    const campo = (rotulo, valor, slug) => ({ rotulo, valor: valor || '—', faltando: !valor, slug });
    const m2 = v => (v ? D.metrosQuadrados(v) : '');
    const campos = [
      campo('Tipo de loja', inicial.tipo_loja, 'inicial'),
      campo('Endereço', enderecoCompleto(inicial), 'inicial'),
      campo('17. Área construída térreo', m2(e3.area_priv), 'especificacoes'),
      campo('18. Frente / testada', e3.frente ? D.metros(e3.frente) : '', 'especificacoes'),
      campo('22. Banheiros', e3.banheiros, 'especificacoes'),
      campo('23. Vagas de garagem', [e3.vagas, D.temVaga(e3) && e3.tipo_garagem].filter(Boolean).join(' · '), 'especificacoes')
    ];
    if (inicial.tipo_loja === D.SHOPPING) campos.push(campo('42. Condomínio mensal', centavos(e3.condominio) ? e3.condominio : '', 'especificacoes'));
    campos.push(
      campo('72. Aluguel pedido / mês', centavos(e6.aluguel) ? e6.aluguel : '', 'financeiro'),
      campo('73. Garantia aceita', (e6.garantias || []).map(g => (g === D.OUTROS && e6.garantias_outros ? e6.garantias_outros : g)).join(', '), 'financeiro'),
      campo('Fachada (foto)', (fotos.fotos || []).some(x => x.cat === 'FACHADA') ? 'Anexada' : '', 'fotos'),
      { rotulo: 'Comissão de locação', valor: 'A definir pelo gestor', faltando: true, slug: '' }
    );
    return campos;
  }

  // ---------- ações (cada uma grava a lista e o histórico) ----------
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2));
  const hist = (loja, por, texto) => {
    loja.atualizadoEm = iso();
    loja.historico.push({ em: loja.atualizadoEm, por, texto });
  };
  const aviso = (loja, cod, texto) => {
    loja.notificacoes.push({ id: id(), cod, em: iso(), texto });
    avisosNovos.push({ cod: 'COD ' + cod, tag: 'AVISOS', titulo: D.MENSAGENS[cod].titulo, texto, para: 'corretor', reg: loja.id });
  };
  const aceitar = (loja, termo, por) => {
    if (!termoAceito(loja, termo)) loja.aceites.push({ termo, versao: D.TERMOS[termo].versao || 'v1', aceitoEm: iso(), aceitoPor: por });
  };
  // Devolve null quando a captação não existe ou o navegador não conseguiu gravar (espaço cheio): nada muda.
  let avisosNovos = [];
  function atualizar(codigo, fn) {
    const todas = base.lista();
    const loja = todas.find(l => l.id === codigo);
    if (!loja) return null;
    avisosNovos = [];
    fn(loja);
    if (!base.gravarLista(todas)) return null;
    avisosNovos.forEach(base.registrarMensagem); // o aviso só sai se a mudança foi gravada
    return loja;
  }
  function novaLoja(codigo, captador, criadoEm) {
    return {
      id: codigo, captador: captador.nome, captadorId: captador.id, criadoEm, atualizadoEm: criadoEm, dados: dadosVazios(), etapasSalvas: [], prazoInicio: null,
      exclusividade: null, exclusividadeTravada: false, liberadaEm: null, finalizadoEm: null, aprovadoEm: null, recusadoEm: null,
      motivoRecusa: '', linkVendedor: null,
      confirmacoes: [], pedidos: [], aceites: [], notificacoes: [], historico: []
    };
  }
  function sincronizarConfirmacoes(loja) {
    const lista = proprietarios(loja.dados.proprietarios);
    const dono = c => lista.find(p => p.uid === c.proprietarioId);
    // "Não sou proprietário" continua no grid 11 mesmo se a pessoa sair do cadastro: só a ADM destrava.
    const mantidas = loja.confirmacoes.filter(c => dono(c) || c.resposta === 'NAO_PROPRIETARIO');
    mantidas.forEach(c => {
      c.proprietarioNome = dono(c)?.nome || c.proprietarioNome;
      c.removido = !dono(c);
    });
    const novas = lista.filter(p => !mantidas.some(c => c.proprietarioId === p.uid)).map(p => ({
      id: id(), proprietarioId: p.uid, proprietarioNome: p.nome, enviadaEm: iso(), reenviadaEm: null, resposta: null, respondidaEm: null
    }));
    loja.confirmacoes = [...mantidas, ...novas];
    return novas.length;
  }

  const acoes = {
    // captador: { id, nome } da conta que está captando.
    criar(captador = D.CAPTADORES['CRT-0001']) {
      const codigo = base.proximoCodigo();
      const loja = novaLoja(codigo, captador, iso());
      hist(loja, captador.nome, 'Captação criada');
      return base.gravarLista([loja, ...base.lista()]) ? loja : null;
    },
    // Rascunho: guarda o que já foi digitado sem marcar o cadastro como salvo (sair no meio não perde nada).
    guardar(codigo, slug, d) {
      return atualizar(codigo, l => {
        l.dados[slug] = d;
        l.atualizadoEm = iso();
      });
    },
    salvar(codigo, slug, d, por) {
      let novasConfirmacoes = 0;
      const loja = atualizar(codigo, l => {
        const jaQueria = querComprar(l);
        l.dados[slug] = d;
        igualarFinalidade(l, slug);
        const aguardandoVendedor = slug === 'proprietarios' && d.por_link === D.POR_LINK.SIM;
        if (!aguardandoVendedor && !l.etapasSalvas.includes(slug)) l.etapasSalvas.push(slug);
        // A mensagem ao proprietário (COD 15) leva o endereço: sai quando os proprietários e o imóvel já estão salvos.
        const prontaParaConfirmar = ['proprietarios', 'inicial'].includes(slug) && salva(l, 'proprietarios') && salva(l, 'inicial');
        if (prontaParaConfirmar && !aguardandoVendedor) novasConfirmacoes = sincronizarConfirmacoes(l);
        if (slug === 'especificacoes' && !l.prazoInicio) l.prazoInicio = iso();
        [4, 10, 11].filter(n => d['termo' + n]).forEach(n => aceitar(l, n, por || l.captador));
        if (querComprar(l) && !jaQueria) {
          const texto = 'O proprietário do imóvel ' + l.id + ' quer comprar outro imóvel com o dinheiro da venda. É uma nova oportunidade de negócio.';
          avisosNovos.push({ cod: 'OPORTUNIDADE', tag: 'AVISOS', titulo: 'Nova oportunidade de negócio', texto, para: 'corretor', reg: l.id });
          hist(l, por || l.captador, 'Oportunidade: o proprietário quer comprar outro imóvel (avisados: corretor e ADM)');
        }
        hist(l, por || l.captador, 'Cadastro ' + (indice(slug) + 1) + ' salvo');
      });
      return { loja, novasConfirmacoes };
    },
    confirmarExclusividade(codigo, escolha) {
      return atualizar(codigo, l => {
        if (!podeDefinirExclusividade(l)) return;
        l.exclusividade = { tipo: escolha.tipo, dias: escolha.tipo === 'REDE' ? 0 : escolha.dias, confirmadoEm: iso() };
        aceitar(l, 1, l.captador);
        aceitar(l, 2, l.captador);
        hist(l, l.captador, escolha.tipo === 'REDE' ? 'Imóvel enviado para toda a rede' : 'Imóvel só com a equipe por ' + escolha.dias + ' dias');
      });
    },
    aceitarTermo(codigo, termo, por) {
      return atualizar(codigo, l => {
        aceitar(l, termo, por || l.captador);
        hist(l, por || l.captador, 'Termo ' + termo + ' aceito');
      });
    },
    finalizar(codigo) {
      return atualizar(codigo, l => {
        if (l.finalizadoEm) return;
        l.finalizadoEm = iso();
        aviso(l, 13, 'O cadastro do imóvel ' + l.id + ' foi enviado e está em análise na ADM.');
        hist(l, l.captador, 'Cadastro do imóvel enviado');
      });
    },
    aprovar(codigo) {
      const loja = base.obter(codigo);
      if (!loja || motivoAprovacao(loja)) return null;
      return atualizar(codigo, l => {
        l.aprovadoEm = iso();
        hist(l, D.ADM, 'Cadastro aprovado');
      });
    },
    recusar(codigo, motivo) {
      const loja = base.obter(codigo);
      const texto = String(motivo || '').trim();
      if (!loja || motivoAprovacao(loja) || !texto) return null;
      return atualizar(codigo, l => {
        Object.assign(l, { recusadoEm: iso(), motivoRecusa: texto });
        aviso(l, 18, 'A ADM recusou o cadastro do imóvel ' + l.id + '. Motivo: ' + texto);
        hist(l, D.ADM, 'Cadastro recusado: ' + texto);
      });
    },
    // O link leva o nome do corretor que está logado; o do proprietário vem do que ele preencher.
    enviarLink(codigo) {
      return atualizar(codigo, l => {
        const corretor = l.captador.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        l.linkVendedor = { token: corretor + '-' + id().slice(0, 8), enviadoEm: iso(), expiraEm: iso(agora() + D.DIAS_LINK * DIA), situacao: 'ENVIADO' };
        hist(l, l.captador, 'Link dos cadastros 1-2-3 gerado para o vendedor');
      });
    },
    concluirLink(codigo) {
      return atualizar(codigo, l => {
        if (!l.linkVendedor) return;
        const nome = nomeVendedor(l) || 'Proprietário';
        l.linkVendedor.situacao = 'PREENCHIDO';
        aceitar(l, 5, nome);
        aceitar(l, 7, nome);
        aviso(l, 11, 'O proprietário ' + nome + ' preencheu os cadastros 1 - 2 - 3 do imóvel ' + l.id + '. Confira e continue o cadastro 4.');
        hist(l, nome, 'Vendedor concluiu os cadastros 1-2-3 pelo link');
      });
    },
    responderConfirmacao(codigo, confirmacaoId, resposta) {
      return atualizar(codigo, l => {
        const c = l.confirmacoes.find(x => x.id === confirmacaoId);
        if (!c || c.resposta) return;
        c.resposta = resposta;
        c.respondidaEm = iso();
        if (resposta === 'NAO_PROPRIETARIO') l.exclusividadeTravada = true;
        hist(l, c.proprietarioNome, 'Resposta à COD 15: ' + D.RESPOSTAS_COD15[resposta]);
      });
    },
    reenviarConfirmacao(codigo, confirmacaoId) {
      return atualizar(codigo, l => {
        const c = l.confirmacoes.find(x => x.id === confirmacaoId);
        if (!c || c.resposta) return;
        c.reenviadaEm = iso();
        hist(l, D.ADM, 'COD 15 reenviada ao proprietário ' + c.proprietarioNome);
      });
    },
    destravar(codigo) {
      return atualizar(codigo, l => {
        if (!l.exclusividadeTravada) return;
        l.exclusividadeTravada = false;
        hist(l, D.ADM, 'Exclusividade destravada pela ADM');
      });
    },
    liberar(codigo) {
      return atualizar(codigo, l => {
        if (l.liberadaEm) return;
        l.liberadaEm = iso();
        hist(l, D.ADM, 'Exclusividade liberada para outro corretor (prazo vencido)');
      });
    },
    enviarParaRede(codigo) {
      return atualizar(codigo, l => {
        if (!l.exclusividade) return;
        l.exclusividade = { ...l.exclusividade, tipo: 'REDE', dias: 0 };
        hist(l, D.ADM, 'Imóvel enviado para toda a rede antes do fim do prazo da equipe');
      });
    },
    avisarPrazo(codigo) {
      return atualizar(codigo, l => {
        aviso(l, 12, 'Faltam ' + (horasRestantes(l) ?? 0) + ' horas para completar 100% do cadastro do imóvel ' + l.id + '.');
        hist(l, D.ADM, 'COD 12 enviada ao captador');
      });
    },
    pedir(codigo, tipo) {
      return atualizar(codigo, l => {
        const termo = D.PEDIDOS[tipo].termo;
        if (termo) aceitar(l, termo, contato(l)?.nome || 'Proprietário');
        l.pedidos.push({ id: id(), tipo, pedidoEm: iso(), pedidoPor: l.captador, situacao: 'AGUARDANDO', resultado: '' });
        hist(l, l.captador, 'Pedido registrado: ' + D.PEDIDOS[tipo].txt);
      });
    },
    concluirPedido(codigo, pedidoId, resultado) {
      return atualizar(codigo, l => {
        const p = l.pedidos.find(x => x.id === pedidoId);
        if (!p || p.situacao === 'CONCLUIDO') return;
        p.situacao = 'CONCLUIDO';
        p.resultado = resultado;
        hist(l, D.ADM, 'Pedido concluído: ' + D.PEDIDOS[p.tipo].txt + ' · ' + resultado);
      });
    },
    registrarListaDocumentos(codigo) {
      return atualizar(codigo, l => hist(l, l.captador, 'Lista de documentações enviada ao vendedor (COD 10)'));
    },
    adiantarRelogio(horas) {
      st.gravar('relogio', deslocamento() + horas * HORA);
    },
    recomecar() {
      base.reiniciarTudo();
      ['relogio', 'rascunhos'].forEach(k => st.apagar(k));
    }
  };

  // ---------- grades (usuário e ADM) ----------
  const lista = () => base.lista();
  const valorAluguel = loja => {
    const aluguel = centavos(loja.dados.financeiro.aluguel);
    return aluguel ? moeda(aluguel) + ' / mês' : '—';
  };
  const enviados = filtro => lista().filter(l => l.finalizadoEm && filtro(l)).map(l => ({
    codigo: l.id, tipo: tipoCurto(l), endereco: enderecoCompleto(l.dados.inicial) || '—', captador: l.captador, status: situacaoRede(l).txt,
    motivo: l.motivoRecusa, bloqueio: motivoAprovacao(l), aprovado: !!l.aprovadoEm, recusado: !!l.recusadoEm,
    valor: finalidade(l) === D.FIN.LOCACAO ? valorAluguel(l) : moeda(centavos(l.dados.financeiro.valor_venda))
  }));
  const grades = {
    pendentes: () => enviados(l => !l.aprovadoEm && !l.recusadoEm),
    cadastrados: () => enviados(l => l.aprovadoEm),
    recusados: () => enviados(l => l.recusadoEm),
    captacoes: (filtro = () => true, ms = agora()) =>
      lista()
        .filter(filtro)
        .map(l => ({
          codigo: l.id, tipo: tipoCurto(l), cidade: l.dados.inicial.cidade_uf || '—', bairro: l.dados.inicial.bairro || '—',
          endereco: ruaNumero(l.dados.inicial) || '—', proprietario: nomeVendedor(l) || '—', status: situacaoRede(l, ms).txt, pct: percentual(l),
          lider: nomeLider(l), captador: l.captador, captadorId: l.captadorId, travada: l.exclusividadeTravada, querComprar: querComprar(l),
          enviado: !!l.finalizadoEm, aprovado: !!l.aprovadoEm, recusado: !!l.recusadoEm, bloqueio: motivoAprovacao(l)
        }))
        .sort((a, b) => b.codigo.localeCompare(a.codigo)),
    prazo: (ms = agora()) =>
      lista().filter(l => l.prazoInicio).map(l => ({
        codigo: l.id, captador: l.captador, inicio: l.prazoInicio, vence: iso(prazoFim(l)), pct: percentual(l), situacao: situacaoPrazo(l, ms)
      })),
    soEquipe: (ms = agora()) =>
      lista().flatMap(l => {
        const s = situacaoRede(l, ms);
        return s.tipo === 'SO_EQUIPE' ? [{ codigo: l.id, captador: l.captador, dias: s.dias, termina: iso(s.termina) }] : [];
      }),
    naRede: (ms = agora()) =>
      lista()
        .filter(l => situacaoRede(l, ms).tipo === 'NA_REDE' && !l.exclusividadeTravada)
        .map(l => ({
          codigo: l.id, tipo: tipoCurto(l), bairro: l.dados.inicial.bairro || '—',
          valor: finalidade(l) === D.FIN.LOCACAO ? valorAluguel(l) : moeda(centavos(l.dados.financeiro.valor_venda)),
          status: rotuloFinalidade(finalidade(l)), captador: l.captador
        })),
    locacao: () =>
      lista().filter(espelhoLocacaoAtivo).map(l => ({
        codigo: l.id, aluguel: moeda(centavos(l.dados.financeiro.aluguel)), faltando: espelhoLocacao(l).filter(c => c.faltando).length
      })),
    spc: () =>
      lista().flatMap(l => l.pedidos.filter(p => p.tipo === 'SPC').flatMap(p =>
        proprietarios(l.dados.proprietarios).map(pr => ({
          codigo: l.id, pedidoId: p.id, proprietario: pr.nome || '—', documento: LS.mascarar('doc', pr.doc) || '—', pedidoPor: p.pedidoPor,
          data: p.pedidoEm, resultado: p.situacao === 'CONCLUIDO' ? p.resultado : 'Aguardando'
        })))),
    contratos: () =>
      lista().flatMap(l => l.pedidos.filter(p => p.tipo === 'CONTRATO').map(p => ({
        codigo: l.id, pedidoId: p.id, proprietario: contato(l)?.nome || '—', captador: l.captador,
        situacao: p.situacao === 'CONCLUIDO' ? p.resultado : 'Aguardando assinatura'
      }))),
    documentos: () =>
      lista().filter(l => salva(l, 'proprietarios')).flatMap(l => {
        const { anexos } = l.dados.anexos;
        const { pessoais, imovel } = l.dados.certidoes;
        const linhas = [...D.DOCUMENTOS_PROPRIETARIO, ...D.DOCUMENTOS_IMOVEL].map(([k, txt]) => ({
          codigo: l.id, documento: txt, pessoa: '—', ok: !!anexos[k], slug: 'anexos'
        }));
        pessoasCertidoes(l.dados.proprietarios).forEach(p => D.CERTIDOES_PESSOAIS.forEach(([k, txt]) =>
          linhas.push({ codigo: l.id, documento: txt, pessoa: p.nome, ok: !!pessoais[p.id + ':' + k], slug: 'certidoes' })));
        D.CERTIDOES_IMOVEL.forEach(([k, txt]) => linhas.push({
          codigo: l.id, documento: txt, pessoa: '—', ok: !!imovel[k], slug: 'certidoes'
        }));
        return linhas;
      }),
    links: (captador = null, ms = agora()) =>
      lista()
        .filter(l => l.linkVendedor && (!captador || l.captador === captador))
        .map(l => ({
          codigo: l.id, vendedor: nomeVendedor(l) || '—', enviado: l.linkVendedor.enviadoEm, token: l.linkVendedor.token,
          situacao: l.linkVendedor.situacao === 'PREENCHIDO' ? 'Cadastros 1 - 2 - 3 preenchidos' : linkExpirado(l, ms) ? 'Link vencido' : 'Aguardando vendedor'
        })),
    anuncios: () =>
      lista().flatMap(l => l.pedidos.filter(p => D.PEDIDOS[p.tipo].termo === 9).map(p => ({
        codigo: l.id, pedidoId: p.id, canal: D.PEDIDOS[p.tipo].txt, pedidoPor: p.pedidoPor, data: p.pedidoEm,
        situacao: p.situacao === 'CONCLUIDO' ? 'Publicado' : 'Aguardando'
      }))),
    confirmacoes: (ms = agora()) =>
      lista()
        .flatMap(l => l.confirmacoes.map(c => ({
          codigo: l.id, id: c.id, urgente: c.resposta === 'NAO_PROPRIETARIO',
          proprietario: (c.proprietarioNome || '—') + (c.removido ? ' (removido do cadastro)' : ''),
          enviado: c.reenviadaEm || c.enviadaEm, resposta: c.resposta ? D.RESPOSTAS_COD15[c.resposta] : 'Sem resposta',
          respondida: !!c.resposta, reenviar: precisaReenvio(c, ms), captador: l.captador, travada: l.exclusividadeTravada
        })))
        .sort((a, b) => Number(b.urgente) - Number(a.urgente))
  };

  // ---------- dados fictícios de exemplo (CPF de teste com dígitos válidos, e-mails @example.invalid) ----------
  function dono(i, nome, cpfBase, extra = {}) {
    const p = 'p' + i + '_';
    return {
      [p + 'nome']: nome, [p + 'doc']: LS.cpfTeste(cpfBase), [p + 'cel']: '(13) 90000-000' + i,
      [p + 'email']: 'proprietario' + cpfBase + '@example.invalid', [p + 'civil']: 'Solteiro(a)', ...extra
    };
  }
  const donos = (nome, cpfBase) => ({ por_link: D.POR_LINK.NAO, qtd: '1', n: 1, ...dono(1, nome, cpfBase), contato: 'p1', destino: [] });
  const fachadaExemplo = () => ({
    fotos: [{ id: 'f-exemplo', cat: 'FACHADA', nome: 'fachada-exemplo.svg', url: LS.campos.exemploGenerico('Fachada da loja'), alertas: [] }]
  });
  function semente(ms) {
    const h = n => iso(ms - n * HORA);
    const loja = (codigo, captador, criadoHa) => novaLoja(codigo, captador, h(criadoHa));
    const conf = (cid, nome, enviadaHa, resposta, respondidaHa) => ({
      id: cid, proprietarioId: 'p1', proprietarioNome: nome, enviadaEm: h(enviadaHa), reenviadaEm: null, resposta,
      respondidaEm: resposta ? h(respondidaHa) : null
    });

    const a = loja('LJ-0101', D.CAPTADORES['CRT-0001'], 200);
    a.dados.inicial = { tipo_loja: D.RUA, cep: '11060-000', numero: '210', rua: 'Av. Ana Costa', bairro: 'Gonzaga', cidade_uf: 'Santos / SP' };
    a.dados.proprietarios = { ...donos('João Pereira (fictício)', 101), destino: [D.COMPRA_OUTRO] };
    a.dados.especificacoes = {
      area_priv: '80 m²', frente: '6 metros', situacao: 'Vaga', banheiros: '2', vagas: '1', local_rua: 'Esquina', movimento: 'Alto'
    };
    a.dados.chaves = { local: 'Corretor captador' };
    a.dados.financeiro = { finalidade: D.FIN.VENDA, valor_venda: 'R$ 1.200.000,00', valor_entrada: 'R$ 300.000,00' };
    a.dados.documentacao = { tipo: 'Escritura registrada', matricula: '12.345', cartorio: '1º CRI de Santos' };
    a.dados.fotos = fachadaExemplo();
    a.dados.dividas = { existe: 'Não' };
    a.dados.anexos = { anexos: { MATRICULA: { nome: 'matricula-exemplo.pdf', tamanho: 120000, em: h(150) } } };
    a.dados.certidoes = { pessoais: {}, imovel: { ONUS: { nome: 'onus-exemplo.pdf', tamanho: 90000, em: h(150) } }, termo4: true };
    a.etapasSalvas = [...SLUGS];
    a.prazoInicio = h(190);
    a.exclusividade = { tipo: 'REDE', dias: 0, confirmadoEm: h(188) };
    a.finalizadoEm = h(150);
    a.aprovadoEm = h(149);
    a.confirmacoes = [conf('seed-c-0101', 'João Pereira (fictício)', 195, 'MATRICULA', 194)];
    a.pedidos = [['SPC', 140], ['CONTRATO', 139], ['PORTAIS', 138]].map(([tipo, ha], i) => ({
      id: 'seed-pd-' + (i + 1), tipo, pedidoEm: h(ha), pedidoPor: D.CORRETOR, situacao: 'AGUARDANDO', resultado: ''
    }));
    a.aceites = [1, 2, 4].map(termo => ({ termo, versao: 'v1', aceitoEm: h(188), aceitoPor: D.CORRETOR }));

    const b = loja('LJ-0102', D.CAPTADORES['CRT-0001'], 32);
    b.dados.inicial = {
      tipo_loja: D.SHOPPING, cep: '11045-907', numero: '214', rua: 'Av. Afonso Pena (Praiamar Shopping)', bairro: 'Aparecida', cidade_uf: 'Santos / SP'
    };
    b.dados.proprietarios = donos('Ana Lima (fictícia)', 102);
    b.dados.especificacoes = {
      area_priv: '45 m²', frente: '5 metros', situacao: 'Vaga', shopping: 'Praiamar Shopping', piso: 'Piso L2', luc: '214', condominio: 'R$ 2.500,00'
    };
    b.dados.chaves = { local: 'Portaria eletrônica', detalhes: 'Retirar com a administração do shopping.' };
    b.dados.documentacao = { tipo: 'Contrato de compra e venda' };
    b.dados.financeiro = { finalidade: D.FIN.VENDA, valor_venda: 'R$ 650.000,00' };
    b.etapasSalvas = ['inicial', 'proprietarios', 'especificacoes', 'chaves', 'documentacao', 'financeiro'];
    b.prazoInicio = h(30);
    b.exclusividade = { tipo: 'EQUIPE', dias: 10, confirmadoEm: h(29) };
    b.exclusividadeTravada = true;
    b.confirmacoes = [conf('seed-c-0102', 'Ana Lima (fictícia)', 31, 'NAO_PROPRIETARIO', 30)];

    const c = loja('LJ-0098', D.CAPTADORES['CRT-0002'], 90);
    c.dados.inicial = { tipo_loja: D.RUA, cep: '11010-001', numero: '45', rua: 'Rua XV de Novembro', bairro: 'Centro', cidade_uf: 'Santos / SP' };
    c.dados.proprietarios = donos('Paulo Souza (fictício)', 103);
    c.dados.especificacoes = { area_priv: '60 m²', frente: '4 metros', situacao: 'Alugada', aluguel_atual: 'R$ 5.000,00' };
    c.etapasSalvas = ['inicial', 'proprietarios', 'especificacoes'];
    c.prazoInicio = h(80);
    c.confirmacoes = [conf('seed-c-0098', 'Paulo Souza (fictício)', 85, null)];

    const d = loja('LJ-0095', D.CAPTADORES['LID-0002'], 400);
    d.dados.inicial = {
      tipo_loja: D.SHOPPING, cep: '11045-907', numero: '118', rua: 'Av. Afonso Pena (Praiamar Shopping)', bairro: 'Aparecida', cidade_uf: 'Santos / SP'
    };
    d.dados.proprietarios = donos('Marcos Alves (fictício)', 104);
    d.dados.especificacoes = {
      area_priv: '38 m²', frente: '4,50 metros', situacao: 'Vaga', banheiros: '1', shopping: 'Praiamar Shopping', condominio: 'R$ 1.800,00'
    };
    d.dados.chaves = { local: 'Portaria eletrônica' };
    d.dados.financeiro = { finalidade: D.FIN.AMBOS, valor_venda: 'R$ 650.000,00', aluguel: 'R$ 6.500,00', garantias: [] };
    d.dados.documentacao = { tipo: 'Escritura registrada' };
    d.dados.fotos = fachadaExemplo();
    d.dados.dividas = { existe: 'Não' };
    d.dados.anexos = { anexos: { MATRICULA: { nome: 'matricula-exemplo.pdf', tamanho: 120000, em: h(385) } } };
    d.dados.certidoes = { pessoais: {}, imovel: { IPTU: { nome: 'iptu-exemplo.pdf', tamanho: 90000, em: h(385) } }, termo4: true };
    d.etapasSalvas = [...SLUGS];
    d.prazoInicio = h(395);
    d.exclusividade = { tipo: 'REDE', dias: 0, confirmadoEm: h(390) };
    d.finalizadoEm = h(380);
    d.aprovadoEm = h(379);

    const e = loja('LJ-0103', D.CAPTADORES['CRT-0001'], 6);
    e.dados.inicial = { tipo_loja: D.RUA, cep: '11055-000', numero: '1500', rua: 'Av. Conselheiro Nébias', bairro: 'Boqueirão', cidade_uf: 'Santos / SP' };
    e.dados.proprietarios = { n: 0, destino: [], por_link: D.POR_LINK.SIM };
    e.etapasSalvas = ['inicial'];
    e.linkVendedor = { token: 'seed-link-0103', vendedorNome: 'Marta Santos (fictícia)', enviadoEm: h(5), expiraEm: h(-163), situacao: 'ENVIADO' };

    // Enviada e esperando a aprovação da ADM.
    const g = loja('LJ-0094', D.CAPTADORES['CRT-0002'], 60);
    g.dados = JSON.parse(JSON.stringify(d.dados));
    Object.assign(g.dados.inicial, { tipo_loja: D.RUA, cep: '11045-000', numero: '77', rua: 'Rua Alexandre Martins', bairro: 'Aparecida' });
    g.dados.proprietarios = donos('Celso Ramos (fictício)', 105);
    Object.assign(g.dados.especificacoes, { shopping: '', condominio: '' });
    g.dados.financeiro = { finalidade: D.FIN.VENDA, valor_venda: 'R$ 480.000,00' };
    g.etapasSalvas = [...SLUGS];
    g.prazoInicio = h(50);
    g.exclusividade = { tipo: 'REDE', dias: 0, confirmadoEm: h(48) };
    g.finalizadoEm = h(12);

    for (const l of [a, b, c, d, e, g]) {
      SLUGS.forEach(s => {
        l.dados[s] = { ...vazioEtapa(s), ...l.dados[s] };
      });
      l.historico.push({ em: l.criadoEm, por: l.captador, texto: 'Captação criada' });
    }
    return [e, b, a, c, g, d];
  }

  window.ApiLojas = Object.freeze({
    st, lista, obter: base.obter, mensagens: base.mensagens, marcarLidas: base.marcarLidas,
    agora, iso, quando, deslocamento, centavos, moeda, dadosVazios, vazioEtapa, proprietarios, dividas, exigeConjuge, viaLink,
    salva, preenchida, nomeVendedor, querComprar, ehDele, daEquipe, podeVer, podeEditar,
    pendenciasObrigatorias, obrigatoriasCompletas, podeDefinirExclusividade, completo, percentual, acessivel, horasRestantes,
    situacaoPrazo, ROTULO_PRAZO, precisaAvisoPrazo, situacaoRede, motivoAprovacao, finalidade, espelhoLocacaoAtivo, rotuloFinalidade, tipoCurto, enderecoCompleto,
    duplicada, totalDividas, dividasPassamEntrada, pessoasCertidoes, linkExpirado, precisaReenvio, termoAceito, contato,
    valoresMensagem, espelhoLocacao, acoes, grades, indice, SLUGS
  });
})();
