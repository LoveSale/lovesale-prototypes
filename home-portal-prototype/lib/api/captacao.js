/* Captação de imóveis (Terrenos, Apartamentos e Galpões) · regras e dados fictícios (PROTÓTIPO, tudo no navegador).
   Uma captação guarda os cadastros em dados[<slug>], no formato plano do kit (d[id]). O que muda de um tipo para outro vem de CaptacaoDados.
   As telas (components/dashboard/captacao/app.js) só desenham: toda regra fica aqui, em API.acoes e nas funções de leitura.
   Relógio da prévia: API.agora() = hora real + deslocamento (botões +24 h / +48 h / +72 h da ADM). */
(() => {
  'use strict';

  const LS = window.LS;
  const K = window.CaptacaoComum;
  const D = window.CaptacaoDados;
  const V = window.ValidacaoCaptacao;
  const { MOD, CODS } = D;
  const HORA = 3600000;
  const DIA = 24 * HORA;
  const SLUGS = D.etapas.map(e => e.slug);
  const indice = slug => SLUGS.indexOf(slug);

  const base = LS.criarApi({ ns: MOD.ns, prefixo: MOD.sigla, semente: () => semente(agora()) });
  const { st, obter, lista } = base;
  const deslocamento = () => +st.ler('relogio', 0) || 0;
  const agora = () => Date.now() + deslocamento();
  const iso = (ms = agora()) => new Date(ms).toISOString();
  const quando = v => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }) : '—');
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2));

  // ---------- leitura dos cadastros ----------
  const vazioEtapa = slug => ({
    proprietarios: { n: 0, destino: [] }, dividas: { n: 0, tipos: [] }, fotos: { fotos: [] }, anexos: { anexos: {} }, certidoes: { anexos: {} }
  })[slug] || {};
  const proprietarios = r => {
    const d = r.dados.proprietarios;
    return Array.from({ length: +d.n || 0 }, (_, k) => {
      const p = 'p' + (k + 1) + '_';
      const v = c => d[p + c] || '';
      return { id: 'p' + (k + 1), uid: v('uid') || 'p' + (k + 1), nome: v('nome').trim() || 'Proprietário ' + (k + 1), doc: v('doc'), cel: v('cel'),
        casado: !K.ehEmpresa(d, p) && K.CASADOS.includes(v('civil')), conjuge: v('conj_nome') };
    });
  };
  // Certidões pessoais: cada proprietário e, se casado(a) ou em união estável, o cônjuge.
  const pessoas = r => proprietarios(r).flatMap((p, i) => [{ id: p.uid, nome: p.nome, papel: 'Proprietário ' + (i + 1) },
    ...(p.casado ? [{ id: p.uid + '-conjuge', nome: p.conjuge || 'Cônjuge de ' + p.nome, papel: 'Cônjuge do proprietário ' + (i + 1) }] : [])]);
  const contato = r => proprietarios(r).find(p => p.id === r.dados.proprietarios.contato) || proprietarios(r)[0] || null;
  function totalDividas(d) {
    if (d.existe !== 'Sim') return 0;
    const fixas = Object.entries(D.DIVIDAS_FIXAS || {}).filter(([tipo]) => (d.tipos || []).includes(tipo)).map(([, p]) => d[p + 'valor']);
    return [...fixas, ...K.listaDividas(d).map(x => x.valor)].reduce((s, v) => s + K.centavos(v), 0);
  }
  const ruaNumero = i => (i.rua ? [i.rua, i.numero, i.complemento].filter(Boolean).join(', ') : '');
  const enderecoCompleto = i => [ruaNumero(i), i.bairro, i.cidade_uf].filter(Boolean).join(' · ');

  // ---------- quem vê e quem mexe (conta: LS.captacao.conta()) · mesma regra de Lojas ----------
  const cadastroDe = cod => {
    const ns = { CRT: 'ls-corretores-v1', LID: 'ls-lideres-v1' }[String(cod).split('-')[0]];
    return ns ? LS.store(ns).ler('cadastros', []).find(r => r.id === cod) : null;
  };
  function liderId(r) {
    if (String(r.captadorId).startsWith('LID-')) return r.captadorId;
    const c = cadastroDe(r.captadorId);
    return c ? c.lider_id || '' : K.CAPTADORES[r.captadorId]?.lider || '';
  }
  const ehDele = (conta, r) => !!conta?.id && r.captadorId === conta.id;
  const daEquipe = (conta, r) => conta?.tipo === 'lider' && !!conta.id && !ehDele(conta, r) && liderId(r) === conta.id;
  const podeVer = (conta, r) => !!conta?.adm || ehDele(conta, r) || daEquipe(conta, r);
  const podeEditar = (conta, r) => !!conta?.adm || (!!conta?.captar && ehDele(conta, r));

  // ---------- pendências e percentual ----------
  const salva = (r, slug) => r.etapasSalvas.includes(slug);
  const comContexto = (r, slug, d = r.dados[slug]) => ({ ...d, ...D.contexto(r.dados, slug) });
  // Pendências de um cadastro: [{ slug, txt }]. Cadastro nunca salvo conta como uma pendência só.
  function pendenciasDe(r, slug) {
    const e = D.etapas[indice(slug)];
    if (!salva(r, slug)) return [{ slug, txt: 'Cadastro ' + (indice(slug) + 1) + ' · ' + e.nome }];
    return V.faltas(slug, comContexto(r, slug)).map(txt => ({ slug, txt }));
  }
  const completa = (r, slug) => !pendenciasDe(r, slug).length;
  const pendencias = r => [...SLUGS.flatMap(s => pendenciasDe(r, s)), ...D.pendencias(r.dados)];
  const percentual = r => Math.round((SLUGS.filter(s => completa(r, s)).length / SLUGS.length) * 100);
  // Documentos que ainda não foram anexados: aviso em vermelho, sem travar o envio (os documentos pedem "o máximo em sua posse").
  function documentosFaltando(r) {
    const { anexos } = r.dados.anexos;
    const falta = (chave, txt) => (anexos[chave]?.length ? [] : [txt]);
    return [...proprietarios(r).flatMap(p => D.DOCS.donos.filter(x => !x[3]?.casado || p.casado).flatMap(([k, txt]) => falta(p.uid + ':' + k, txt + ' · ' +
      p.nome))),
      ...[...D.DOCS.pessoais, ...D.DOCS.imovel].flatMap(([k, txt]) => falta(k, txt))];
  }
  const obrigatoriasPendentes = r => D.etapas.filter(e => e.obrigatoria && !salva(r, e.slug)).map(e => e.slug);
  const acessivel = (r, slug) => salva(r, slug) || !obrigatoriasPendentes(r).length || indice(slug) <= indice(obrigatoriasPendentes(r)[0]);

  // ---------- prazos, exclusividade e situação ----------
  const prazoFim = r => (D.PRAZO_HORAS && r.exclusivoDesde ? new Date(r.exclusivoDesde).getTime() + D.PRAZO_HORAS * HORA : null);
  const horasRestantes = r => (prazoFim(r) === null ? null : Math.max(0, Math.ceil((prazoFim(r) - agora()) / HORA)));
  function situacaoPrazo(r) {
    if (r.liberadaEm) return 'LIBERADO';
    if (r.finalizadoEm) return 'CONCLUIDO';
    if (prazoFim(r) === null) return 'SEM_PRAZO';
    return agora() > prazoFim(r) ? 'VENCIDO' : 'NO_PRAZO';
  }
  // Terrenos: na rede, o corretor confirma preço e disponibilidade a cada DIAS_ATUALIZACAO para manter a exclusividade.
  const atualizarAte = r => (D.DIAS_ATUALIZACAO && r.confirmadoEm ? new Date(r.confirmadoEm).getTime() + D.DIAS_ATUALIZACAO * DIA : null);
  const exclusiva = r => !!r.exclusivoDesde && !r.liberadaEm && !r.vendidoEm && situacaoPrazo(r) !== 'VENCIDO';
  const naRede = r => !!r.finalizadoEm && !r.vendidoEm && !r.liberadaEm && (!D.PRECISA_AUTORIZACAO || !!r.autorizadoEm);
  function situacao(r) {
    if (r.vendidoEm) return { tipo: 'VENDIDO', txt: 'Vendido' };
    if (r.liberadaEm) return { tipo: 'LIBERADA', txt: 'Exclusividade encerrada' };
    if (naRede(r)) return { tipo: 'NA_REDE', txt: 'Na rede' };
    if (r.finalizadoEm) return { tipo: 'AGUARDA', txt: 'Aguardando autorização' };
    return { tipo: 'EM_CADASTRO', txt: 'Em cadastro' };
  }
  const termoAceito = (r, n) => r.aceites.some(a => a.termo === n);

  // Mesmo imóvel já exclusivo de outra captação: por endereço (CEP, número e complemento) e, em Terrenos, também por matrícula ou IPTU.
  // Dois complementos diferentes no mesmo número são imóveis diferentes (apartamentos do prédio, lotes sem número).
  function duplicada(r, dados = r.dados) {
    const limpo = v => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const { inicial: i, documentacao: doc } = dados;
    const mesmoLugar = o => LS.dig(i.cep).length === 8 && LS.dig(o.cep) === LS.dig(i.cep) && !!limpo(i.numero) && limpo(o.numero) === limpo(i.numero) &&
      (!limpo(i.complemento) || !limpo(o.complemento) || limpo(o.complemento) === limpo(i.complemento));
    const igual = (o, ...ids) => ids.every(c => limpo(doc[c]) && limpo(o[c]) === limpo(doc[c]));
    for (const l of lista()) {
      if (l.id === r.id || !exclusiva(l)) continue;
      const por = mesmoLugar(l.dados.inicial) ? 'Endereço' : !D.COMPARA_DOCUMENTO ? '' : igual(l.dados.documentacao, 'matricula', 'cartorio') ? 'Matrícula'
        : igual(l.dados.documentacao, 'iptu') && limpo(l.dados.inicial.cidade_uf) === limpo(i.cidade_uf) ? 'IPTU' : '';
      if (por) return { r: l, por };
    }
    return null;
  }
  // Outro apartamento do mesmo condomínio com as facilidades já marcadas.
  function mesmoPredio(r) {
    if (!D.REAPROVEITA) return null;
    const chave = x => LS.dig(x.dados.inicial.cep) + '|' + String(x.dados.inicial.numero || '').trim();
    return lista().find(l => l.id !== r.id && salva(l, D.REAPROVEITA.slug) && LS.dig(r.dados.inicial.cep) && chave(l) === chave(r)) || null;
  }

  function valoresMensagem(r) {
    if (!r) return { 'nome do corretor': K.CORRETOR, horas: String(D.PRAZO_HORAS), prazo: D.PRAZO_AUTORIZACAO || '' };
    const pend = pendencias(r).map(p => p.txt);
    return {
      'nome do corretor': r.captador, nome_captador: r.captador, 'nome do captador': r.captador, 'nome do proprietário': contato(r)?.nome || 'proprietário',
      'endereço': enderecoCompleto(r.dados.inicial) || '—', horas: String(horasRestantes(r) ?? D.PRAZO_HORAS), data_limite: quando(prazoFim(r)),
      'data limite': quando(atualizarAte(r)), prazo: D.PRAZO_AUTORIZACAO || '', 'total das dívidas': K.moeda(totalDividas(r.dados.dividas)) || 'R$ 0,00',
      'lista de pendências': pend.slice(0, 6).join(', ') + (pend.length > 6 ? ' e mais ' + (pend.length - 6) : ''), ...D.valores(r)
    };
  }
  const preencherTexto = (txt, v) => txt.replace(/\[([^\]]+)\]/g, (x, k) => v[k] ?? x).replace(/~~/g, '');

  // ---------- ações (cada uma grava a lista e o histórico) ----------
  const hist = (r, por, texto) => {
    r.atualizadoEm = iso();
    r.historico.push({ em: r.atualizadoEm, por, texto });
  };
  let avisosNovos = [];
  // para: 'corretor' (captador), 'correspondente' ou 'rede'.
  function aviso(r, cod, para = 'corretor') {
    if (!cod) return;
    const msg = D.MENSAGENS[cod];
    const v = valoresMensagem(r);
    avisosNovos.push({ cod: 'COD ' + cod, tag: 'AVISOS', titulo: msg.titulo, texto: msg.linhas.map(l => preencherTexto(l, v)).join('\n'), para, reg: r.id });
  }
  const aceitar = (r, termo, por) => {
    if (!termoAceito(r, termo)) r.aceites.push({ termo, versao: 'v1', aceitoEm: iso(), aceitoPor: por });
  };
  // Devolve null quando a captação não existe ou o navegador não conseguiu gravar (espaço cheio): nada muda.
  function atualizar(codigo, fn) {
    const todas = lista();
    const r = todas.find(l => l.id === codigo);
    if (!r) return null;
    avisosNovos = [];
    fn(r, todas);
    if (!base.gravarLista(todas)) return null;
    avisosNovos.forEach(base.registrarMensagem); // o aviso só sai se a mudança foi gravada
    return r;
  }
  const nova = (codigo, captador, em) => ({
    id: codigo, captador: captador.nome, captadorId: captador.id, criadoEm: em, atualizadoEm: em, dados: Object.fromEntries(SLUGS.map(s => [s, vazioEtapa(s)])),
    etapasSalvas: [], exclusivoDesde: null, liberadaEm: null, finalizadoEm: null, autorizadoEm: null, confirmadoEm: null, vendidoEm: null, link: null,
    avisos: [], confirmacoes: [], pedidos: [], envios: [], aceites: [], historico: []
  });
  const ACAO = Object.fromEntries(D.ACOES.map(a => [a.v, a]));
  // '' quando a ação pode ser usada; senão, o motivo do bloqueio.
  function motivoAcao(r, v) {
    if (!r.finalizadoEm) return 'Libera depois de ENVIAR CADASTRO DO ' + MOD.um.toUpperCase() + '.';
    if (r.vendidoEm) return 'Este ' + MOD.um + ' já foi vendido.';
    if (r.liberadaEm) return 'A exclusividade deste ' + MOD.um + ' foi encerrada.';
    if (D.PRECISA_AUTORIZACAO && ACAO[v]?.anuncio && !r.autorizadoEm) return 'Libera quando o proprietário aceitar a autorização de venda (COD ' +
      CODS.autorizacao + ').';
    return '';
  }
  const novoPedido = (tipo, por, extra = {}) => ({ id: id(), tipo, pedidoEm: iso(), pedidoPor: por, situacao: 'AGUARDANDO', resultado: '', ...extra });
  const pedidoSpc = (r, p, aceite) => novoPedido('SPC', r.captador, { proprietario: p.nome, doc: LS.mascarar('doc', p.doc), aceite });
  const novaConfirmacao = (tipo, p, cod) => ({ id: id(), tipo, cod, donoId: p.uid, nome: p.nome, enviadaEm: iso(), resposta: null, respondidaEm: null });

  const acoes = {
    criar(captador = K.CAPTADORES['CRT-0001']) {
      const r = nova(base.proximoCodigo(), captador, iso());
      if (D.TERMO_INICIO) aceitar(r, D.TERMO_INICIO, captador.nome);
      hist(r, captador.nome, 'Captação criada');
      return base.gravarLista([r, ...lista()]) ? r : null;
    },
    excluir(codigo) {
      const r = obter(codigo);
      if (!r || r.finalizadoEm) return false;
      return base.gravarLista(lista().filter(l => l.id !== codigo));
    },
    // Devolve { r, ganhou }: ganhou = a exclusividade começou agora (cadastros EXCLUSIVO_COM salvos).
    salvar(codigo, slug, d, por) {
      let ganhou = false;
      const r = atualizar(codigo, (l, todas) => {
        l.dados[slug] = d;
        if (!salva(l, slug)) l.etapasSalvas.push(slug);
        if (d.termo1) aceitar(l, 1, l.captador);
        hist(l, por || l.captador, 'Cadastro ' + (indice(slug) + 1) + ' salvo');
        if (l.exclusivoDesde || !D.EXCLUSIVO_COM.every(s => salva(l, s))) return;
        l.exclusivoDesde = iso();
        ganhou = true;
        hist(l, l.captador, 'Exclusividade garantida na rede');
        aviso(l, CODS.exclusividade);
        // O captador anterior deixou o prazo vencer: a exclusividade dele termina quando outro corretor assume o imóvel.
        const cep = x => LS.dig(x.dados.inicial.cep) + '|' + x.dados.inicial.numero + '|' + (x.dados.inicial.complemento || '');
        todas.filter(o => o.id !== l.id && situacaoPrazo(o) === 'VENCIDO' && cep(o) === cep(l)).forEach(o => {
          o.liberadaEm = iso();
          hist(o, K.ADM, 'Exclusividade passou para ' + l.id + ' (prazo de 72 horas vencido)');
        });
      });
      return { r, ganhou: !!r && ganhou };
    },
    finalizar(codigo) {
      const atual = obter(codigo);
      if (!atual || atual.finalizadoEm || atual.liberadaEm || pendencias(atual).length) return null;
      return atualizar(codigo, r => {
        r.finalizadoEm = iso();
        hist(r, r.captador, 'Cadastro do ' + MOD.um + ' enviado');
        aviso(r, CODS.enviado);
      });
    },
    // Autorização de venda: uma mensagem para o contato para venda. Enquanto ele não responde, a mesma mensagem é reenviada.
    pedirAutorizacao(codigo) {
      return atualizar(codigo, r => {
        const p = contato(r);
        if (!p || r.autorizadoEm || !r.finalizadoEm) return;
        const aberta = r.confirmacoes.find(c => c.tipo === 'AUTORIZACAO' && !c.resposta);
        if (aberta) aberta.enviadaEm = iso();
        else r.confirmacoes.push(novaConfirmacao('AUTORIZACAO', p, CODS.autorizacao));
        hist(r, r.captador, 'COD ' + CODS.autorizacao + ' enviada a ' + p.nome);
      });
    },
    // Terrenos: a consulta de SPC e Serasa só vira pedido depois do aceite de cada proprietário.
    pedirAceiteSpc(codigo) {
      return atualizar(codigo, r => {
        const novos = proprietarios(r).filter(p => !r.confirmacoes.some(c => c.tipo === 'SPC' && c.donoId === p.uid && c.resposta !== 'NAO'));
        novos.forEach(p => r.confirmacoes.push(novaConfirmacao('SPC', p, CODS.spc)));
        if (novos.length) hist(r, r.captador, 'COD ' + CODS.spc + ' enviada a ' + novos.map(p => p.nome).join(', '));
      });
    },
    responder(codigo, confirmacaoId, resposta) {
      return atualizar(codigo, r => {
        const c = r.confirmacoes.find(x => x.id === confirmacaoId);
        if (!c || c.resposta) return;
        Object.assign(c, { resposta, respondidaEm: iso() });
        const autoriza = c.tipo === 'AUTORIZACAO';
        hist(r, c.nome, (autoriza ? 'Autorização de venda: ' : 'Consulta SPC e Serasa: ') + (resposta === 'SIM' ? 'aceita' : 'não aceita'));
        if (resposta !== 'SIM') return;
        if (autoriza) {
          [2, 4].forEach(n => aceitar(r, n, c.nome));
          r.autorizadoEm = r.confirmadoEm = iso();
          return;
        }
        r.aceites.push({ termo: 3, versao: 'v1', aceitoEm: iso(), aceitoPor: c.nome });
        const p = proprietarios(r).find(x => x.uid === c.donoId);
        if (!p) return;
        r.pedidos.push(pedidoSpc(r, p, 'Sim'));
        aviso(r, 10, 'correspondente');
      });
    },
    pedir(codigo, tipo) {
      const atual = obter(codigo);
      if (!atual || motivoAcao(atual, tipo)) return null;
      return atualizar(codigo, r => {
        const { termo, txt } = ACAO[tipo];
        if (termo) aceitar(r, termo, contato(r)?.nome || 'Proprietário');
        if (tipo === 'SPC') r.pedidos.push(...proprietarios(r).map(p => pedidoSpc(r, p, 'Sim')));
        else r.pedidos.push(novoPedido(tipo, r.captador, tipo === 'CONTRATO' ? { assinantes: pessoas(r).length, assinados: 0 } : {}));
        hist(r, r.captador, 'Pedido registrado: ' + txt);
      });
    },
    concluirPedido(codigo, pedidoId, resultado) {
      return atualizar(codigo, r => {
        const p = r.pedidos.find(x => x.id === pedidoId);
        if (!p || p.situacao === 'CONCLUIDO') return;
        if (p.tipo === 'CONTRATO') p.assinados++;
        if (p.tipo === 'CONTRATO' && p.assinados < p.assinantes) return hist(r, K.ADM, 'Contrato: ' + p.assinados + ' de ' + p.assinantes + ' assinaturas');
        Object.assign(p, { situacao: 'CONCLUIDO', resultado });
        hist(r, K.ADM, 'Pedido concluído: ' + ACAO[p.tipo].txt + ' · ' + resultado);
      });
    },
    reenviarContrato: codigo => atualizar(codigo, r => hist(r, K.ADM, 'Contrato reenviado para assinatura')),
    enviarConstrutores(codigo, nomes, arquivos) {
      const atual = obter(codigo);
      if (!atual || motivoAcao(atual, 'CONSTRUTORES')) return null;
      return atualizar(codigo, r => {
        aceitar(r, 5, r.captador);
        r.envios.push(...nomes.map(nome => ({ id: id(), construtor: nome, em: iso(), abriu: false, interesse: '' })));
        hist(r, r.captador, 'COD ' + CODS.construtor + ' enviada a ' + nomes.length + ' construtor(es) · ' + arquivos.join(', '));
      });
    },
    responderConstrutor(codigo, envioId) {
      return atualizar(codigo, r => {
        const e = r.envios.find(x => x.id === envioId);
        if (e) Object.assign(e, { abriu: true, interesse: 'Quer visita' });
      });
    },
    propor(codigo, { valor, condicoes }, quem) {
      return atualizar(codigo, r => {
        const texto = quem + ' enviou uma proposta de ' + valor + ' pelo ' + MOD.um + ' ' + r.id + '.' + (condicoes ? '\nCondições: ' + condicoes : '');
        avisosNovos.push({ cod: 'PROPOSTA', tag: 'AVISOS', titulo: 'Nova proposta', texto, para: 'corretor', reg: r.id });
        hist(r, quem, 'Proposta de ' + valor);
      });
    },
    confirmarAtualizacao(codigo) {
      return atualizar(codigo, r => {
        if (!r.confirmadoEm || r.liberadaEm) return;
        r.confirmadoEm = iso();
        hist(r, r.captador, 'Preço e disponibilidade confirmados');
      });
    },
    vender(codigo) {
      return atualizar(codigo, r => {
        if (r.vendidoEm || !r.finalizadoEm) return;
        r.vendidoEm = iso();
        hist(r, r.captador, MOD.um[0].toUpperCase() + MOD.um.slice(1) + ' vendido: retirar todos os anúncios');
        aviso(r, CODS.vendido);
        aviso(r, CODS.vendido, 'rede');
      });
    },
    liberar(codigo) {
      return atualizar(codigo, r => {
        if (r.liberadaEm || situacaoPrazo(r) !== 'VENCIDO') return;
        r.liberadaEm = iso();
        hist(r, K.ADM, 'Exclusividade liberada para a rede (prazo vencido)');
      });
    },
    gerarLink(codigo) {
      return atualizar(codigo, r => {
        r.link = { token: id().slice(0, 13), enviadoEm: iso(), expiraEm: iso(agora() + K.DIAS_LINK * DIA), preenchido: false };
        hist(r, r.captador, 'Link do cadastro 2 gerado para o proprietário');
      });
    },
    // O proprietário preencheu pelo link: os dados ficam no cadastro 2, e o corretor confere e salva.
    concluirLink(codigo, d) {
      return atualizar(codigo, r => {
        if (!r.link || r.link.preenchido) return;
        r.dados.proprietarios = d;
        r.link.preenchido = true;
        const nome = contato(r)?.nome || 'Proprietário';
        avisosNovos.push({ cod: 'LINK', tag: 'AVISOS', titulo: 'O proprietário preencheu os dados', para: 'corretor', reg: r.id,
          texto: nome + ' preencheu o cadastro 2 do ' + MOD.um + ' ' + r.id + '. Confira os dados e salve para seguir.' });
        hist(r, nome, 'Proprietário preencheu o cadastro 2 pelo link');
      });
    },
    // Quem tentou captar um imóvel que já é exclusivo de outro captador: uma vez por captação e imóvel.
    registrarTentativa(r, dup) {
      const tentativas = st.ler('tentativas', []);
      if (tentativas.some(t => t.origem === r.id && t.codigo === dup.r.id)) return;
      st.gravar('tentativas', [{ id: id(), em: iso(), origem: r.id, corretor: r.captador, codigo: dup.r.id, captador: dup.r.captador, por: dup.por },
        ...tentativas]);
    },
    // Avisos automáticos do relógio: 24 h e 6 h antes do fim do prazo, prazo vencido e atualização periódica (Terrenos).
    verificarPrazos() {
      for (const x of lista()) {
        const falta = !x.vendidoEm && !x.liberadaEm ? avisosDoPrazo(x) : null;
        if (falta) {
          atualizar(x.id, r => {
            r.avisos.push(...falta.chaves);
            if (falta.encerra) {
              r.liberadaEm = iso();
              hist(r, K.ADM, 'Exclusividade encerrada (prazo de atualização vencido)');
            }
            aviso(r, falta.cod);
          });
        }
      }
    },
    adiantarRelogio: horas => st.gravar('relogio', deslocamento() + horas * HORA),
    recomecar() {
      base.reiniciarTudo();
      ['relogio', 'rascunhos', 'tentativas'].forEach(k => st.apagar(k));
    }
  };
  function avisosDoPrazo(r) {
    const novo = chaves => chaves.some(c => !r.avisos.includes(c));
    const s = situacaoPrazo(r);
    if (s === 'VENCIDO') return novo(['vencido']) ? { cod: CODS.vencido, chaves: ['vencido', ...D.HORAS_AVISO.map(String)] } : null;
    if (s === 'NO_PRAZO') {
      const passou = D.HORAS_AVISO.filter(h => horasRestantes(r) <= h).map(String); // só a mensagem mais recente: 6 h já cobre 24 h
      return passou.length && novo(passou) ? { cod: CODS.prazo, chaves: passou.filter(h => !r.avisos.includes(h)) } : null;
    }
    const ate = atualizarAte(r);
    if (ate === null) return null;
    if (agora() > ate) return { cod: CODS.encerrada, chaves: [], encerra: true };
    const chave = 'atualizar ' + r.confirmadoEm;
    return ate - agora() <= D.DIAS_AVISO * DIA && novo([chave]) ? { cod: CODS.atualizar, chaves: [chave] } : null;
  }

  // ---------- grades: cada uma devolve as linhas; a tela escolhe colunas e botões ----------
  const pedidos = tipo => lista().flatMap(r => r.pedidos.filter(p => p.tipo === tipo).map(p => ({ r, p })));
  const grades = {
    cadastro: () => lista().filter(r => !r.finalizadoEm && !r.liberadaEm).map(r => ({ r })),
    captados: () => lista().filter(r => !D.PRECISA_AUTORIZACAO || r.finalizadoEm).map(r => ({ r })),
    rede: () => lista().filter(naRede).map(r => ({ r })),
    spc: () => pedidos('SPC'),
    contratos: () => pedidos('CONTRATO'),
    vencidos: () => lista().filter(r => situacaoPrazo(r) === 'VENCIDO').map(r => ({ r })),
    construtores: () => lista().flatMap(r => r.envios.map(e => ({ r, e }))),
    repetidas: () => st.ler('tentativas', []).map(t => ({ t, r: obter(t.codigo) }))
  };

  // ---------- dados fictícios (CPF de teste com dígitos válidos, e-mails @example.invalid) ----------
  function exemplo(slug, n) {
    const d = structuredClone(D.exemplo[slug] || {});
    if (slug === 'inicial') return { ...d, numero: String(n) };
    if (slug === 'proprietarios') {
      return { qtd: '1', n: 1, p1_uid: 'p-exemplo-' + n, p1_nome: 'Roberto Faria (fictício)', p1_doc: LS.mascara('cpf', LS.cpfTeste(n * 7)),
        p1_cel: '(13) 90000-0101',
        p1_email: 'proprietario' + n + '@example.invalid', p1_civil: 'Solteiro(a)', contato: 'p1', destino: ['Bolsa'] };
    }
    if (slug === 'documentacao') return { ...d, matricula: '12.' + String(n).padStart(3, '0'), iptu: '00.000.000.' + String(n).padStart(3, '0') };
    if (slug === 'fotos') {
      const fixas = D.FOTOS.categorias.filter(c => c.obrig);
      const outra = D.FOTOS.categorias.find(c => !c.obrig);
      const cats = [...fixas, ...Array.from({ length: Math.max(0, D.FOTOS.min - fixas.length) }, () => outra)];
      return { fotos: cats.map((c, i) => ({ id: 'f-exemplo-' + i, cat: c.v, nome: 'exemplo-' + (i + 1) +
        '.svg', url: LS.campos.exemploGenerico(c.txt), alertas: [] })) };
    }
    if (slug === 'anexos') return { ...d, anexos: { MATRICULA: [{ nome: 'matricula-exemplo.pdf', tamanho: 120000, em: iso() }] } };
    return { ...vazioEtapa(slug), ...d };
  }
  // Quatro captações: uma na rede, uma em cadastro, uma parada (prazo vencido; em Terrenos, aguardando o proprietário) e uma de outra equipe na rede.
  function semente(ms) {
    const h = n => iso(ms - n * HORA);
    const LUGARES = [['11060-001', 'Av. Ana Costa', 'Gonzaga'], ['11055-000', 'Av. Conselheiro Nébias', 'Boqueirão'],
      ['11010-001', 'Rua XV de Novembro', 'Centro'], ['11045-000', 'Rua Alexandre Martins', 'Aparecida']];
    const criar = (n, captador, lugar, ha, etapas) => {
      const r = nova(MOD.sigla + '-' + String(n).padStart(4, '0'), K.CAPTADORES[captador], h(ha));
      etapas.forEach(s => { r.dados[s] = { ...vazioEtapa(s), ...exemplo(s, 100 + n) }; });
      const [cep, rua, bairro] = LUGARES[lugar];
      Object.assign(r.dados.inicial, { cep, rua, bairro, cidade_uf: 'Santos / SP' });
      r.etapasSalvas = [...etapas];
      r.exclusivoDesde = h(ha - 1);
      r.historico.push({ em: r.criadoEm, por: r.captador, texto: 'Captação criada' });
      if (D.TERMO_INICIO) r.aceites.push({ termo: D.TERMO_INICIO, versao: 'v1', aceitoEm: h(ha), aceitoPor: r.captador });
      return r;
    };
    const enviar = (r, ha, autorizado = true) => {
      r.finalizadoEm = h(ha);
      if (D.PRECISA_AUTORIZACAO && autorizado) {
        r.autorizadoEm = r.confirmadoEm = h(ha - 2);
        r.aceites.push(...[2, 4].map(termo => ({ termo, versao: 'v1', aceitoEm: h(ha - 2), aceitoPor: 'Roberto Faria (fictício)' })));
      }
      return r;
    };
    const metade = SLUGS.slice(0, 4);
    const a = enviar(criar(2, 'CRT-0001', 0, 200, SLUGS), 150);
    const b = criar(3, 'CRT-0001', 1, 30, metade);
    const c = D.PRAZO_HORAS ? criar(1, 'CRT-0002', 2, 90, metade) : enviar(criar(1, 'CRT-0002', 2, 90, SLUGS), 60, false);
    const d = enviar(criar(4, 'LID-0002', 3, 120, SLUGS), 100);
    return [d, b, a, c];
  }

  window.ApiCaptacao = Object.freeze({
    st, lista, obter, mensagens: base.mensagens, marcarLidas: base.marcarLidas, agora, iso, quando, deslocamento, SLUGS, indice, vazioEtapa, exemplo,
    proprietarios, pessoas, contato, totalDividas, enderecoCompleto, ruaNumero, ehDele, daEquipe, podeVer, podeEditar, salva, comContexto, pendenciasDe, completa,
    pendencias, percentual, documentosFaltando, acessivel, prazoFim, horasRestantes, situacaoPrazo, atualizarAte, exclusiva, naRede, situacao,
    termoAceito, duplicada, mesmoPredio, valoresMensagem, motivoAcao, ACAO, acoes, grades
  });
})();
