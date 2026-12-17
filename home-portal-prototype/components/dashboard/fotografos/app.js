/* Fotógrafos · telas e fluxo do protótipo, montados só com peças do kit (LS.ui, LS.campos).
   Usuário: convite → criar conta → etapa 1 Básico → etapas 2 a 7 (abrem depois do básico completo)
     → etapa 7 Contrato: Concluir (aceite por clique) → etapa 8 Anexo de documentos (só confere os anexos)
     → Resumo com EDITAR → ENVIAR CADASTRO (gera FOT-0000) → cartão de espera
     → (ADM ou líder aprova) LS-0317 → coração LS-0321 → escolha LS-0322 → ATIVO.
   Pedido de correção (LS-0312): a Tela de Correção Focada mostra só o que corrigir, com o botão Reenviar cadastro.
   Menu da conta: só depois da aprovação. Meus dados: só consulta.
   A visão de administrador NÃO fica aqui: está em dashboard-adm/ (provisória). As regras ficam em lib/api/fotografos.js. */
(() => {
  'use strict';
  const D = window.FotografosDados,
    V = window.ValidacaoFotografos,
    API = window.ApiFotografos,
    K = window.FotografosContrato,
    P = window.FotografosPrecos,
    PF = window.FotografosPortfolio;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st,
    ST = D.ST,
    A = API.acoes;
  const MOD = LS.modulos.obter('fotografos');
  const N = D.N,
    CONTRATO_I = D.CONTRATO_I,
    ANEXOS_I = D.ANEXOS_I;

  // ---------- estado ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const novoR = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false, basico: false });
  let R = st.ler('rascunho', novoR());
  const salvarR = () => st.gravar('rascunho', R);
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { erroConta: {}, erroLogin: '', msgCat: 'TODAS' };
  const usado = doc => API.usado(doc, meu()?.id);
  // pode alterar o cadastro: antes de enviar ou quando a equipe pediu correção
  const podeAlterar = () => {
    const r = meu();
    return !r || r.status === ST.PEND;
  };
  // Tela de Correção Focada (kit): anexos recusados, etapas pedidas e o que ficou incompleto (inclusive o novo aceite do contrato).
  const correcao = r => {
    const erros = A.docsEnviados(r).filter(doc => r.docs?.[doc.id]?.st === 'erro');
    const docs = erros.map(doc => ({ campo: V.campos(doc.etapa).find(f => f.id === doc.id), motivo: r.docs[doc.id].motivo }));
    // a galeria recusada continua no rascunho: a pessoa troca só as fotos com problema
    const limpar = erros.map(doc => doc.id).filter(id => id !== 'portfolio');
    if (UI.prepararCorrecao(R, r, (r.correcao?.em || '') + ' · ' + r.falta, limpar)) salvarR();
    sincronizar(R.d);
    const d = { ...R.d };
    for (const id of limpar) d[id] ||= r.d[id];
    const pedidas = (r.blocos || []).filter(i => !erros.some(doc => doc.etapa === i));
    const etapas = D.etapas
      .slice(0, ANEXOS_I)
      .map((e, i) => ({ i, titulo: e.titulo, ok: V.completa(i, d, usado) && (i !== CONTRATO_I || contratoOk()) }))
      .filter(e => pedidas.includes(e.i) || !e.ok);
    return { codigo: r.id, status: r.status, motivo: r.falta, d: R.d, original: r.d, total: N, salvas: R.salvas, docs, etapas };
  };
  const basicoFeito = () => !!meu() || (R.basico && V.completa(0, R.d, usado));
  const contratoOk = () => K.atual(R.d, !!meu());
  const etapaLiberada = i => i === 0 || (basicoFeito() && (i !== ANEXOS_I || !!meu() || contratoOk()));
  const resumoLiberado = () => !!meu() || (contratoOk() && V.completa(ANEXOS_I, R.d, usado));

  // dados derivados: e-mail da conta e favorecido igual ao cadastro básico (até a pessoa pedir para editar)
  const FAV = D.etapas[2].secoes[0].campos.find(c => c.id === 'favorecido_info');
  const favDiferente = d => d.cpf_cnpj && d.favorecido_cpf_cnpj && LS.dig(d.cpf_cnpj) !== LS.dig(d.favorecido_cpf_cnpj);
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    if (!d.favorecido_personalizado) {
      d.favorecido_nome = d.nome_completo || '';
      d.favorecido_cpf_cnpj = d.cpf_cnpj || '';
    }
    FAV.html =
      '<div class="linha"><span class="sec-sub" style="margin:0">' +
      (d.favorecido_personalizado ? 'Dados do favorecido editáveis.' : 'Preenchido com os dados do cadastro básico.') +
      '</span>' +
      '<button type="button" class="mini" data-act="' +
      (d.favorecido_personalizado ? 'fav-restaurar' : 'fav-editar') +
      '">' +
      (d.favorecido_personalizado ? 'Usar os dados do cadastro básico' : 'Editar favorecido') +
      '</button></div>' +
      (favDiferente(d)
        ? '<div class="aviso" style="margin-top:8px">O CPF/CNPJ do favorecido é diferente do cadastro. O financeiro da Love Sale precisa aprovar antes dos repasses.</div>'
        : '');
  };
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)));
  C.ligar(
    () => R.d,
    (id, redesenhar, preenchidos = []) => {
      if (id === 'tipo_pessoa') R.d.cpf_cnpj = '';
      if (id === 'tipo_chave_pix') R.d.chave_pix = '';
      if (id === 'tem_estudio' && R.d.tem_estudio !== 'Sim') {
        delete R.d.estudio_endereco;
        delete R.d.ponto_referencia;
        delete R.erros.estudio_endereco;
        delete R.erros.ponto_referencia;
      }
      if (id === 'estado_atuacao') {
        const ops = D.cidadesDoEstado(R.d.estado_atuacao);
        R.d.cidades_atuacao = (R.d.cidades_atuacao || []).filter(x => ops.includes(x));
      }
      if (id) delete R.erros[id];
      for (const campo of preenchidos) delete R.erros[campo];
      sincronizar(R.d);
      salvarR();
      if (redesenhar) LS.render();
    }
  );
  P.ligar(
    () => R.d,
    () => {
      delete R.erros.precos_categorias;
      salvarR();
    }
  );
  const pct = d => {
    const req = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).filter(f => C.visivel(f, d) && C.obrig(f) && !C.travado(f, d));
    const ok = req.filter(f => (C.tipos[f.tipo] ? !C.tipos[f.tipo].validar(f, d) : !LS.vazio(d[f.id]))).length;
    return Math.round((ok / Math.max(1, req.length)) * 100);
  };

  // ---------- cabeçalho do usuário ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'fotografo' && r && m.reg === r.id);
  const ativo = r => r && [ST.ATIVO, ST.INATIVO].includes(r.status);
  const analiseCadastro = 'A ADM está verificando seu cadastro. Após a aprovação, você poderá receber indicações de serviços da Rede Love Sale.';
  const topoUsuario = (titulo, trilha, onde = '') => {
    const r = meu(),
      lib = ativo(r);
    const nl = r ? msgsUsuario(r).filter(m => !m.lida).length : 0;
    const conta = lib
      ? UI.menuConta({
          nome: r.d.nome_completo,
          papel: 'Fotógrafo parceiro · ' + r.id,
          avisos: nl,
          itens: [{ act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: onde === 'meus-dados' }, UI.itemNotificacoes(nl, onde)]
        })
      : r
        ? UI.menuAcompanhamento({
            nome: r.d.nome_completo,
            papel: 'Fotógrafo parceiro · ' + r.id,
            naoLidas: nl,
            rota: onde,
            area: D.EM_ANALISE.includes(r.status)
          })
        : '';
    return UI.topo({
      titulo,
      trilha,
      conta,
      nav: lib ? UI.navUsuario([{ act: 'ir', extra: ' data-v="area"', txt: 'Área de trabalho', on: onde === 'area' }]) : ''
    });
  };
  const pagina = (topo, miolo) => '<div class="principal cheia">' + topo + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  const TITULO = 'Cadastro de Fotógrafo Parceiro';
  const nomesEtapas = idx => (idx || []).map(i => i + 1 + ' · ' + D.etapas[i].nome).join(', ');
  const status = r =>
    r
      ? UI.statusbox(
          r.status,
          D.COR[r.status],
          r.status === ST.PEND && r.falta
            ? 'A equipe Love Sale pediu: ' + r.falta + ((r.blocos || []).length ? ' · Corrija: ' + nomesEtapas(r.blocos) : '')
            : ''
        )
      : '';

  // ================= TELAS DO USUÁRIO =================
  const telaUsuario = rota => {
    const s = sessao(),
      r = meu();
    if (!s.email) {
      // Entrada aberta pelo site ou por convite (?ref=CODIGO): só o código de quem convidou aparece (ROLES-E-INTEGRACOES §3).
      const ent = LS.convite.entrada('fotografos', 'FOTÓGRAFO PARCEIRO');
      if (rota === 'criar-conta')
        return [
          'criar-conta',
          'Criar conta',
          pagina(
            UI.topo({ titulo: 'Criar conta · Fotógrafo parceiro', trilha: 'Rede Love Sale · Cadastro de fotógrafos' }),
            UI.criarConta({
              tag: ent.tag,
              aviso: ent.aviso,
              email: s.conviteEmail || '',
              texto: 'Faça parte da Rede Love Sale como <b>fotógrafo parceiro</b>. Crie seu acesso e continue com o cadastro para análise da equipe.',
              erros: mem.erroConta
            })
          )
        ];
      if (rota === 'entrar')
        return [
          'entrar',
          'Entrar',
          pagina(UI.topo({ titulo: 'Entrar · Fotógrafo parceiro', trilha: 'Rede Love Sale · Fotógrafos parceiros' }), UI.entrar({ erro: mem.erroLogin }))
        ];
      return [
        'convite',
        'Convite',
        pagina(
          UI.topo({ titulo: ent.topo, trilha: 'Rede Love Sale · Fotógrafos parceiros' }),
          UI.boasVindas({
            tag: ent.tag,
            titulo: ent.titulo,
            texto: 'Ficamos muito felizes em ter você na <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro: leva poucos minutos.' + ent.selo,
            passos: [
              ['Crie sua conta', 'cadastro básico com seus dados e contato'],
              ['Complete os cadastros', 'endereço, conta, serviços, cidades, preços e contrato'],
              ['A equipe confere', 'resposta em até 48 horas; aprovado, você recebe indicações']
            ],
            entrar: 'Se você já é um fotógrafo parceiro Love Sale,'
          })
        )
      ];
    }
    if (r && rota === 'mensagens') return ['mensagens', 'Mensagens', telaMensagens(r)];
    if (r && rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina(
        topoUsuario('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', 'area'),
        colMain(UI.statusbox(r.status, D.COR[r.status]) + UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas.filter((_, i) => i !== ANEXOS_I), r.d) }))
      )];
    if (r && r.status === ST.REC) return ['recusado', 'Cadastro não aprovado', telaRecusado(r)];
    if (ativo(r)) {
      if (rota === 'meus-dados') return ['meus-dados', 'Meus dados', telaMeusDados(r)];
      return ['area', 'Área de trabalho', telaArea(r)];
    }
    if (r && D.EM_ANALISE.includes(r.status)) {
      if (['resumo', 'acompanhar'].includes(rota)) return ['resumo', 'Resumo do cadastro (enviado)', telaResumo()];
      if (!rota || rota === 'area') return ['area', 'Área de trabalho', telaArea(r)];
      return ['enviado', 'Cadastro enviado', telaEspera(r)];
    }
    // correção pedida (PENDENTE DE INFORMAÇÕES): Tela de Correção Focada
    if (r && r.status === ST.PEND) {
      const cfg = correcao(r);
      const tela = html => pagina(topoUsuario('Corrigir cadastro', 'Início · Correção solicitada'), colMain(html));
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', tela(UI.correcaoResumo({ codigo: r.id, blocos: blocosResumo(false) }))];
      if (!D.etapas.some(e => rota === 'cadastro/' + e.slug)) return ['correcao', 'Corrigir cadastro', tela(UI.correcaoFocada(cfg))];
    }
    // rascunho
    if (rota === 'resumo' && resumoLiberado()) return ['resumo', 'Resumo do cadastro', telaResumo()];
    const m = /^cadastro\/(.+)$/.exec(rota);
    let i = m ? D.etapas.findIndex(e => e.slug === m[1]) : -1;
    if (i < 0) i = R.etapa;
    if (!etapaLiberada(i)) i = basicoFeito() ? CONTRATO_I : 0;
    R.etapa = i;
    return ['cadastro-' + D.etapas[i].slug, 'Cadastro · Etapa ' + (i + 1) + ' · ' + D.etapas[i].nome, telaEtapa()];
  };

  // barra de etapas (com cadeados: etapas 2 a 7 depois do básico; etapa 8 depois do contrato)
  const progresso = atual => {
    const estados = D.etapas.map((e, k) => {
      if (!etapaLiberada(k))
        return {
          nome: e.nome,
          estado: 'bloq',
          msg:
            k === ANEXOS_I && basicoFeito()
              ? 'Aceite o contrato na etapa 7 antes de conferir os anexos.'
              : 'Termine e salve o cadastro básico para abrir as outras etapas.'
        };
      if (k === atual) return { nome: e.nome, estado: 'atual' };
      return { nome: e.nome, estado: V.completa(k, R.d, usado) && (k !== CONTRATO_I || contratoOk() || !!meu()) ? 'ok' : '' };
    });
    const r = meu();
    return UI.progresso({
      etapas: estados,
      atual: atual < 0 ? N - 1 : atual,
      pct: r && r.status !== ST.PEND ? 100 : Math.min(99, pct(R.d)),
      legendaBloqueio: 'liberada depois do cadastro básico'
    });
  };

  function telaEtapa() {
    const r = meu(),
      i = R.etapa,
      e = D.etapas[i];
    if (r && (LS.vazio(R.d) || R.reg !== r.id)) {
      R.d = JSON.parse(JSON.stringify(r.d));
      R.reg = r.id;
      salvarR();
    }
    sincronizar(R.d);
    const nErros = Object.keys(R.erros).length;
    let corpo =
      i === ANEXOS_I
        ? anexosHTML(R.d, true)
        : C.secoesVisiveis(e.secoes, R.d)
            .map(sc => C.secao(sc, R.d, R.erros))
            .join('');
    const apresentacao = UI.avisoEtapaCadastro(e.aviso, sessao().email, e.slug);
    if (apresentacao) return apresentacao;
    if (i === ANEXOS_I && R.erros.anexos) corpo = '<div class="erro-geral">' + esc(R.erros.anexos) + '</div>' + corpo;
    const topo = topoUsuario(TITULO, 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N);
    if (i === CONTRATO_I) {
      // etapa do contrato: em vez de "Salvar e continuar", o fotógrafo lê e aceita o contrato
      const bloq = V.contratoBloqueado(R.d);
      const fim =
        '<div class="fot-fim">' +
        (bloq ? '<div class="contrato-bloq">🔒 Sem aceitar as indicações e a taxa de 10%, o contrato fica bloqueado.</div>' : '') +
        (contratoOk()
          ? '<div class="aviso">✓ Contrato aceito em ' +
            esc(R.d.contrato_em) +
            '. <button type="button" class="link" data-act="contrato-ver">Ver contrato aceito</button></div>' +
            (r
              ? '<button class="btn verm grande" data-act="avancar">Salvar e voltar à correção</button>'
              : '<button class="btn verm grande" data-act="ir-anexos">Continuar para o Anexo de documentos →</button>')
          : '<button class="btn verm grande" data-act="assinar"' + (bloq ? ' disabled' : '') + '>Concluir</button>') +
        (r ? '' : '<button class="btn verm-cont grande" data-act="nao-interesse">Não tenho interesse nos trabalhos neste momento</button>') +
        '</div>';
      return pagina(
        topo,
        colMain(
          progresso(i) +
            status(r) +
            '<div class="card form"><div class="form-top"><div><h2>' +
            (i + 1) +
            ' · ' +
            esc(e.titulo) +
            '</h2><p>' +
            esc(e.sub) +
            '</p></div><span class="pill">Etapa ' +
            (i + 1) +
            ' de ' +
            N +
            '</span></div>' +
            (nErros
              ? '<div class="erro-geral">Faltam ' + nErros + (nErros === 1 ? ' item' : ' itens') + ' nesta etapa. Veja os campos em vermelho.</div>'
              : '') +
            corpo +
            '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha"><button class="btn contorno" data-act="voltar-etapa">← Voltar</button></div></div>' +
            fim +
            '</div>'
        )
      );
    }
    const avancar = r
      ? 'Salvar e voltar à correção'
      : i === ANEXOS_I
        ? 'Salvar e ver resumo →'
        : R.voltaResumo
          ? 'Salvar e voltar ao resumo'
          : 'Salvar e continuar →';
    return pagina(
      topo,
      colMain(
        progresso(i) +
          status(r) +
          UI.formEtapa({ n: i + 1, total: N, titulo: e.titulo, sub: e.sub, nErros: i === ANEXOS_I ? 0 : nErros, voltar: i > 0 || !!r, avancar, corpo })
      )
    );
  }

  // etapa 8 e resumo: os anexos ficam nas etapas de origem; aqui só se confere
  function anexosHTML(d, comIr) {
    const linha = ({ f, i }) => {
      const port = f.tipo === 'portfolio',
        n = port ? (d.portfolio || []).length : 0,
        tem = port ? n > 0 : !!d[f.id];
      return (
        '<div class="fot-doc-item"><div><b>' +
        esc(f.l) +
        '</b><small>Etapa ' +
        (i + 1) +
        ' · ' +
        esc(D.etapas[i].nome) +
        '</small><small>' +
        (port ? n + ' de 30 fotos anexadas' : tem ? '📄 ' + esc(d[f.id]) : 'Nenhum arquivo') +
        '</small></div>' +
        '<div class="fot-doc-acoes"><span class="fot-doc-status ' +
        (tem ? '' : 'pendente') +
        '">' +
        (tem ? '✓ Enviado' : 'Não anexado') +
        '</span>' +
        (tem
          ? '<button type="button" class="mini" data-act="' +
            (port ? 'portfolio-ver' : 'up-ver') +
            '" data-f="' +
            f.id +
            '">👁 ' +
            (port ? 'Ver galeria' : 'Ver') +
            '</button>'
          : '') +
        (comIr ? '<button type="button" class="mini" data-act="ir-etapa" data-i="' + i + '">Ir à etapa</button>' : '') +
        '</div></div>'
      );
    };
    return (
      '<section class="secao"><div class="sec-t">RESUMO DOS ANEXOS ENVIADOS</div><div class="sec-sub">Confira os arquivos enviados nas etapas anteriores.</div><div class="fot-doc-lista">' +
      V.anexos(d).map(linha).join('') +
      '</div></section>'
    );
  }

  LS.acao('etapa', el => {
    const i = +el.dataset.i;
    if (!etapaLiberada(i)) return;
    R.etapa = i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  });
  LS.acao('ir-etapa', el => {
    R.etapa = +el.dataset.i;
    R.erros = {};
    R.voltaResumo = false;
    salvarR();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('voltar-etapa', () => {
    if (meu()) return LS.ir('correcao');
    if (R.etapa > 0) {
      R.etapa--;
      R.erros = {};
      salvarR();
      LS.ir('cadastro/' + D.etapas[R.etapa].slug);
    }
  });
  LS.acao('fav-editar', () => {
    R.d.favorecido_personalizado = true;
    salvarR();
    LS.render();
    document.querySelector('[data-f="favorecido_nome"]')?.focus();
  });
  LS.acao('fav-restaurar', () => {
    R.d.favorecido_personalizado = false;
    delete R.erros.favorecido_nome;
    delete R.erros.favorecido_cpf_cnpj;
    sincronizar(R.d);
    salvarR();
    LS.render();
  });
  LS.acao('ver-termo', el => {
    const k = el.dataset.v;
    if (k === 'contrato') K.abrir({ d: R.d });
    else LS.modal({ titulo: D.T[k], corpo: K.termo(k) });
  });
  LS.acao('contrato-ver', () => K.abrir({ d: R.d, cl: R.d.contrato_texto }));
  const refsPortfolio = d => d.anexos?.portfolio || (meu()?.exemplo ? 'exemplo' : {});
  LS.acao('portfolio-editar', async () => {
    if (!podeAlterar()) return;
    const nomes = PF.fotos(R.d);
    const refs = refsPortfolio(R.d);
    const urls = await PF.carregar(nomes, refs);
    PF.abrir({
      nomes,
      refs,
      urls,
      aoEnviar: (novos, novasRefs) => {
        R.d.portfolio = novos;
        (R.d.anexos ||= {}).portfolio = novasRefs;
        delete R.erros.portfolio;
        salvarR();
        LS.render();
        LS.toast(novos.length + (novos.length === 1 ? ' foto' : ' fotos') + ' no portfólio ✓');
      }
    });
  });
  LS.acao('portfolio-ver', async () => {
    const d = LS.rota() === 'meus-dados' ? meu().d : R.d;
    const nomes = PF.fotos(d);
    PF.abrir({ nomes, urls: await PF.carregar(nomes, refsPortfolio(d)), somenteVer: true });
  });

  // avançar: valida a etapa; básico libera as demais; drone sem SISANT avisa (LS-0302); a etapa 8 leva ao resumo
  const mostrarMsg = (m, depois) => m && UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, destaque: m.destaque, codigo: m.cod, depois });
  const irPara = i => {
    R.etapa = i;
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  const voltarCorrecao = () => {
    UI.marcarCorrecao(R, R.etapa);
    salvarR();
    LS.ir('correcao');
  };
  const proxima = () => {
    if (meu()) return voltarCorrecao();
    if (R.voltaResumo) {
      R.voltaResumo = false;
      salvarR();
      if (!contratoOk()) return irPara(CONTRATO_I);
      return LS.ir(resumoLiberado() ? 'resumo' : 'cadastro/' + D.etapas[ANEXOS_I].slug);
    }
    if (R.etapa === ANEXOS_I) return LS.ir('resumo');
    irPara(R.etapa + 1);
  };
  LS.acao('avancar', async () => {
    if (!podeAlterar()) return LS.toast('Seus dados cadastrais são só para consulta. Para alterar, fale com o suporte da Love Sale.');
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, usado);
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d, meu()?.id)
      : API.errosContato(R.d, meu()?.id));
    if (R.etapa === 0 && !R.erros.email && API.emailUsado(R.d.email, meu()?.id)) R.erros.email = 'Este e-mail já tem cadastro na rede.';
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro, .erro-geral')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (/já tem cadastro/.test((R.erros.email || '') + (R.erros.cpf_cnpj || ''))) mostrarMsg(A.jaCadastrado(R.d));
      return;
    }
    if (R.etapa === 0) {
      R.basico = true;
      salvarR();
    }
    const r = meu();
    if (r && r.status === ST.PEND)
      API.atualizar(r.id, x => {
        x.pct = pct(R.d);
      });
    if (R.etapa === 3 && (R.d.servicos || []).includes('Drone') && R.d.drone_sisant === 'Não' && !R.avisoDrone) {
      R.avisoDrone = true;
      salvarR();
      const m = A.semSisant(R.d);
      return mostrarMsg(m, proxima);
    }
    proxima();
  });
  // etapa 7: confere as etapas anteriores e abre o contrato com os dados do cadastro; o aceite fica gravado com o texto
  LS.acao('assinar', () => {
    if (!podeAlterar()) return;
    sincronizar(R.d);
    R.erros = V.etapa(CONTRATO_I, R.d, usado);
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const falta = D.etapas.findIndex((_, k) => k < CONTRATO_I && !V.completa(k, R.d, usado));
    if (falta >= 0) {
      R.erros = V.etapa(falta, R.d, usado);
      irPara(falta);
      LS.toast('Complete a etapa ' + (falta + 1) + ' · ' + D.etapas[falta].nome + ' antes de assinar o contrato.');
      return;
    }
    const cl = K.clausulas(R.d);
    K.abrir({
      d: R.d,
      cl,
      paraAceite: true,
      aoAceitar: () => {
        R.d.contrato_em = new Date().toLocaleString('pt-BR');
        R.d.contrato_versao = K.VERSAO;
        R.d.contrato_texto = cl;
        R.d.contrato_aceite = { usuario: R.d.email, versao: K.VERSAO, data_hora: new Date().toISOString(), simulado: true };
        R.erros = {};
        if (meu()) {
          LS.toast('Contrato aceito ✓ Confira e reenvie o cadastro.');
          return voltarCorrecao();
        }
        irPara(ANEXOS_I);
        LS.toast('Contrato aceito ✓ Confira o resumo dos seus anexos.');
      }
    });
  });
  LS.acao('ir-anexos', () => irPara(ANEXOS_I));
  LS.acao('nao-interesse', () => mostrarMsg(A.naoInteresse(R.d)));

  // ---------- resumo: EDITAR em cada etapa e ENVIAR / REENVIAR CADASTRO ----------
  const blocosResumo = editar =>
    D.etapas
      .map((e, i) =>
        i === ANEXOS_I
          ? '<section class="rs-bloco"><div class="rs-top"><div><small>ETAPA ' +
            (i + 1) +
            ' DE ' +
            N +
            '</small><h3>' +
            esc(e.titulo) +
            '</h3></div></div>' +
            anexosHTML(R.d, false) +
            '</section>'
          : UI.resumoBloco({
              i,
              total: N,
              titulo: e.titulo,
              d: R.d,
              ok: V.completa(i, R.d, usado),
              pedido: meu()?.status === ST.PEND && (meu().blocos || []).includes(i),
              editar,
              campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, R.d) && f.tipo !== 'info')
            })
      )
      .join('');
  function telaResumo() {
    const r = meu(),
      editar = podeAlterar();
    if (r && (LS.vazio(R.d) || R.reg !== r.id || !editar)) {
      R.d = JSON.parse(JSON.stringify(r.d));
      R.reg = r.id;
      salvarR();
    }
    sincronizar(R.d);
    const d = R.d;
    let fim;
    if (!r)
      fim =
        '<div class="rs-fim"><p>Confira tudo. Se precisar, clique em <b>EDITAR</b> na etapa que quer mudar. Contrato aceito em ' +
        esc(d.contrato_em) +
        '. <button type="button" class="mini" data-act="contrato-ver">Ver contrato aceito</button></p><button class="btn verm grande rs-enviar" data-act="enviar-cadastro">ENVIAR CADASTRO</button></div>';
    else
      fim =
        '<div class="rs-fim"><p>Cadastro enviado. A equipe Love Sale está analisando e responde em até 48 horas, aqui em Mensagens.</p><button class="btn contorno" data-act="ir" data-v="enviado">← Voltar</button></div>';
    const guia = editar ? UI.guiaResumo() : '';
    return pagina(
      topoUsuario(TITULO, 'Início · Cadastro · Resumo', r ? 'acompanhar' : ''),
      colMain(
        progresso(-1) +
          status(r) +
          '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2><p>Todas as respostas das ' +
          N +
          ' etapas' +
          (editar ? ', com o botão EDITAR em cada uma' : '') +
          '.</p></div><span class="pill">' +
          (r ? esc(r.id) : 'Rascunho') +
          '</span></div>' +
          blocosResumo(editar) +
          fim +
          guia +
          '</div>'
      )
    );
  }
  LS.acao('rs-editar', el => {
    if (!podeAlterar()) return;
    R.etapa = +el.dataset.i;
    R.voltaResumo = true;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('enviar-cadastro', () => {
    if (!podeAlterar()) return;
    sincronizar(R.d);
    const falta = D.etapas.findIndex((_, i) => !V.completa(i, R.d, usado));
    if (falta >= 0) {
      R.voltaResumo = true;
      R.erros = V.etapa(falta, R.d, usado);
      irPara(falta);
      LS.toast('Falta completar a etapa ' + (falta + 1) + ' · ' + D.etapas[falta].nome + '.');
      return;
    }
    if (!contratoOk()) {
      irPara(CONTRATO_I);
      LS.toast('Os dados mudaram. Confira e aceite o contrato de novo antes de enviar.');
      return;
    }
    const { id, erro } = A.enviarCadastro(R.d);
    if (erro) {
      LS.toast(erro);
      return;
    }
    const s = sessao();
    s.reg = id;
    gravarSessao(s);
    API.marcarLidas(m => m.cod === 'LS-0307' && m.reg === id);
    R = novoR();
    salvarR();
    const registro = meu();
    UI.abrirAreaCadastro({
      nome: registro.d.nome_completo,
      codigo: id,
      avisoTexto: 'A equipe Love Sale retornará em até 48 horas. ' + analiseCadastro
    });
  });
  LS.acao('cf-etapa', el => {
    R.erros = {};
    irPara(+el.dataset.i);
  });
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (r?.status !== ST.PEND || UI.correcaoPendencias(correcao(r)).length) return;
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro corrigido para a análise da equipe Love Sale?',
      sim: 'Reenviar cadastro',
      cls: 'verm',
      fn: () => {
        const ret = A.reenviarCorrecao(r.id, R.d);
        if (ret?.erro) {
          LS.toast(ret.erro);
          return false;
        }
        R = novoR();
        salvarR();
        LS.ir('area', () => LS.toast('Cadastro reenviado ✓ A equipe Love Sale vai analisar de novo.'));
      }
    });
  });

  function telaEspera(r) {
    return UI.paginaMensagemCadastro({
        titulo: 'Parabéns! Cadastro concluído',
        texto: 'Olá, ' + LS.primeiroNome(r.d.nome_completo) + '! Você concluiu 100% do seu cadastro de fotógrafo.\n\n' +
          'A equipe de gestão da Love Sale vai analisar as informações e dar um retorno em até 48 horas. Você pode acompanhar a análise pelo app.',
        destaque: 'Protocolo: ' + r.id,
        codigo: 'LS-0307',
        botao: false,
        acoesHTML: '<button class="lsm-carta-btn" data-act="ir" data-v="area">Continuar</button>'
      });
  }
  function telaRecusado(r) {
    return pagina(
      topoUsuario(TITULO, 'Início · Cadastro não aprovado'),
      UI.espera({
        nome: LS.primeiroNome(r.d.nome_completo),
        codigo: r.id,
        alerta: true,
        etiqueta: 'CADASTRO NÃO APROVADO',
        titulo: 'Sobre o seu cadastro',
        texto: 'após análise, seu cadastro não foi aprovado neste momento. Motivo: ' + (r.motivo || 'veja a mensagem enviada.'),
        status: ST.REC,
        statusCor: 'cinza',
        avisoTitulo: 'Ficou com dúvida?',
        avisoTexto: 'Fale com a equipe Love Sale pelo WhatsApp informado no convite.',
        acoesHTML: window.LS_PROTOTIPO ? '<button class="btn contorno" data-act="recomecar">Recomeçar a demonstração</button>' : ''
      })
    );
  }
  LS.acao('recomecar', () => LS.app.reiniciar());
  function telaArea(r) {
    const aviso = D.EM_ANALISE.includes(r.status)
      ? UI.cadastroEmAnalise({ codigo: r.id, texto: analiseCadastro })
      : '';
    return pagina(
      topoUsuario('Área de trabalho', 'Início · Área de trabalho', 'area'),
      UI.areaTrabalho({
        usuario: r.d.nome_completo || r.d.email,
        cargo: 'Fotógrafo parceiro',
        aviso,
        cadastro: aviso ? 'acompanhar' : 'meus-dados',
        rotulo: aviso ? 'Acompanhar cadastro' : 'Meus dados',
        conteudo: UI.statusbox(r.status, D.COR[r.status])
      })
    );
  }
  function telaMeusDados(r) {
    return pagina(
      topoUsuario('Meus dados', 'Início · Meus dados', 'meus-dados'),
      colMain(
        UI.statusbox(r.status, D.COR[r.status], r.desde ? 'Fotógrafo parceiro desde ' + r.desde + '.' : '') +
          '<div class="card form"><div class="form-top"><div><h2>Meus dados</h2><p>Seus dados são só para consulta. Para alterar alguma informação, fale com o suporte da Love Sale.</p></div><span class="pill">' +
          esc(r.id) +
          '</span></div>' +
          D.etapas
            .map((e, i) =>
              i === ANEXOS_I
                ? ''
                : UI.resumoBloco({
                    i,
                    total: N,
                    titulo: e.titulo,
                    d: r.d,
                    editar: false,
                    campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && f.tipo !== 'info')
                  })
            )
            .join('') +
          '</div>'
      )
    );
  }
  function telaMensagens(r) {
    const itens = msgsUsuario(r);
    if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'fotografo' && m.reg === r.id);
    const html = pagina(
      topoUsuario('Minhas mensagens', 'Início · Mensagens', 'mensagens'),
      '<main class="conteudo">' +
        UI.mensagens({
          categorias: ['CADASTRO', 'CONTRATO', 'DRONE', 'AVISOS'],
          ativa: mem.msgCat,
          itens,
          vazioTexto: 'As mensagens da equipe Love Sale aparecem aqui.'
        }) +
        '</main>'
    );
    return html;
  }
  LS.acao('msg-cat', el => {
    mem.msgCat = el.dataset.v;
    LS.render();
  });
  LS.acao('voltar', () => LS.ir(''));

  // aprovado: LS-0317 → coração do fundador LS-0321 → escolha LS-0322 (uma vez só)
  function boasVindas(m317) {
    const r = meu();
    if (!r) return;
    API.atualizar(r.id, x => {
      x.coracaoVisto = true;
    });
    const c = D.MENSAGENS.find(x => x.id === 'LS-0321'),
      e = D.MENSAGENS.find(x => x.id === 'LS-0322');
    const coracao = () =>
      UI.coracao({
        titulo: c.titulo,
        texto: c.texto,
        codigo: c.id,
        depois: () => UI.escolha({ opcoes: e.texto.split('\n'), codigo: e.id, fn: i => LS.ir(i === 0 ? 'meus-dados' : 'area') })
      });
    if (m317) mostrarMsg(m317, coracao);
    else coracao();
  }
  // ao entrar: mostra a resposta da equipe que ainda não foi lida (correção, recusa ou aprovação)
  function respostaPendente() {
    const r = meu();
    if (!r || LS.rota() === 'mensagens') return;
    if (ativo(r) && !r.coracaoVisto) return boasVindas(msgsUsuario(r).find(m => m.cod === 'LS-0317' && !m.lida));
    const m = msgsUsuario(r).find(x => !x.lida && ['LS-0312', 'LS-0316'].includes(x.cod));
    if (m)
      mostrarMsg(m, () => {
        API.marcarLidas(x => x.para === 'fotografo' && x.cod === m.cod && x.reg === r.id);
        LS.render();
      });
  }

  // ---------- conta ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim(),
      s1 = document.getElementById('c_senha').value,
      s2 = document.getElementById('c_senha2').value,
      e = {};
    if (!LS.valido.email(email)) e.c_email = 'Informe um e-mail válido.';
    else if (await API.verificarEmailCadastro(email)) e.c_email = 'Este e-mail já está cadastrado na Rede Love Sale.';
    if (s1.length < 8) e.c_senha = 'A senha precisa ter pelo menos 8 caracteres.';
    if (s1 !== s2) e.c_senha2 = 'As senhas não são iguais.';
    mem.erroConta = e;
    if (Object.keys(e).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    await API.criarConta(email, s1);
    gravarSessao({ email });
    R = novoR();
    R.d.email = email;
    LS.convite.aplicar(R.d, 'fotografos', 'origem_cadastro');
    salvarR();
    LS.ir('cadastro/basico');
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim(),
      senha = document.getElementById('l_senha').value;
    const res = await API.entrar(email, senha);
    if (!res.ok) {
      mem.erroLogin = res.erro;
      LS.render();
      document.getElementById('l_email').value = email;
      return;
    }
    mem.erroLogin = '';
    const reg = API.lista().find(x => (x.d.email || '').toLowerCase() === email.toLowerCase());
    gravarSessao({ email, reg: reg ? reg.id : undefined });
    R = novoR();
    R.d.email = email;
    salvarR();
    LS.ir(reg && D.EM_ANALISE.includes(reg.status) ? 'area' : '', respostaPendente);
  });
  LS.acao('sair', () => {
    gravarSessao({});
    R = novoR();
    salvarR();
    LS.ir('convite');
  });
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Cadastro de fotógrafos parceiros · primeira página do módulo', secoes: D.TUTORIAL }));

  // ---------- atalhos de teste ----------
  const EX = {
    nome_completo: 'Fotógrafo de Teste',
    data_nascimento: '14/03/1988',
    tipo_pessoa: 'Pessoa física (CPF)',
    whatsapp: '(13) 90000-0001',
    origem_cadastro: 'Google',
    horario_contato: 'Tarde',
    cep: '11060-001',
    logradouro: 'Rua de Exemplo',
    numero: '100',
    bairro: 'Centro',
    cidade: 'Santos',
    estado: 'SP',
    tem_estudio: 'Sim',
    estudio_endereco: 'Rua das Palmeiras, 120, Santos/SP',
    ponto_referencia: 'Próximo à praça',
    banco: 'Banco do Brasil',
    agencia: '0451',
    numero_conta: '12345-6',
    tipo_conta: 'Corrente',
    tipo_chave_pix: 'E-mail',
    emite_nota_fiscal: 'Sim',
    tipo_empresa: 'MEI',
    servicos: ['Fotografia', 'Vídeo', 'Drone'],
    nivel_fotografia: 'Profissional',
    nivel_video: 'Intermediário',
    nivel_drone: 'Intermediário',
    drone_sisant: 'Sim',
    numero_sisant: 'PP-123456',
    estado_atuacao: 'SP',
    cidades_atuacao: ['Santos', 'São Vicente', 'Guarujá'],
    distancia_maxima_km: '30 km',
    cobra_deslocamento: 'Não',
    dias_disponiveis: ['Seg', 'Ter', 'Qua'],
    horarios_disponiveis: ['Manhã', 'Tarde'],
    atende_urgencia: 'Sim',
    prazo_entrega_dias: '3 dias',
    aceita_indicacoes: 'Sim',
    aceita_taxa_10: 'Sim',
    autoriza_uso_portfolio: 'Sim',
    canal_pedidos: 'App'
  };
  async function imagemTeste(nome, foto = false) {
    const cv = document.createElement('canvas');
    cv.width = 760;
    cv.height = 460;
    const g = cv.getContext('2d');
    // Cores dos tokens (styles/kit/tokens.css): o canvas não entende var(--ls-*).
    if (foto) {
      g.fillStyle = LS.cor(['--ls-ilustra-ceu', '--ls-ilustra-areia', '--ls-ilustra-menta'][nome.length % 3]);
      g.fillRect(0, 0, 760, 460);
      g.fillStyle = LS.cor('--ls-branco');
      g.beginPath();
      g.moveTo(180, 360);
      g.lineTo(180, 220);
      g.lineTo(380, 110);
      g.lineTo(580, 220);
      g.lineTo(580, 360);
      g.fill();
      g.fillStyle = LS.cor('--ls-amarelo');
      g.beginPath();
      g.arc(640, 90, 40, 0, 7);
      g.fill();
      g.fillStyle = LS.cor('--ls-azul');
      g.font = 'bold 26px sans-serif';
      g.textAlign = 'center';
      g.fillText('FOTO DE TESTE · ' + nome.toUpperCase(), 380, 420);
    } else {
      g.fillStyle = LS.cor('--ls-ilustra-nevoa');
      g.fillRect(0, 0, 760, 460);
      g.strokeStyle = LS.cor('--ls-azul');
      g.lineWidth = 5;
      g.strokeRect(22, 22, 716, 416);
      g.fillStyle = LS.cor('--ls-azul');
      g.textAlign = 'center';
      g.font = 'bold 32px sans-serif';
      g.fillText('LOVE SALE · DOCUMENTO DE TESTE', 380, 100);
      g.font = '20px sans-serif';
      g.fillText(nome.slice(0, 58), 380, 190);
      g.font = 'bold 22px sans-serif';
      g.fillStyle = LS.cor('--ls-vermelho');
      g.fillText('SEM VALIDADE · DADOS FICTÍCIOS', 380, 310);
    }
    return new Promise(res => cv.toBlob(res, 'image/png'));
  }
  async function preencher() {
    const rota = LS.rota();
    if (rota === 'criar-conta') {
      const n = [
        ['c_email', 'teste-fotografos-' + Date.now() + '@example.invalid'],
        ['c_senha', 'LoveSaleTeste123!'],
        ['c_senha2', 'LoveSaleTeste123!']
      ].filter(([id, v]) => {
        const el = document.getElementById(id);
        if (!el || el.value) return false;
        el.value = v;
        el.classList.replace('vazio', 'ok');
        return true;
      }).length;
      LS.toast(n ? 'Dados fictícios preenchidos. Confira e clique em criar.' : 'Os campos já estavam preenchidos.');
      return;
    }
    if (LS.app.tela().id === 'correcao') {
      UI.correcaoPreencher(correcao(meu()));
      salvarR();
      return LS.render();
    }
    if (!podeAlterar() || R.etapa === ANEXOS_I) {
      LS.toast('Esta parte não tem campos para preencher.');
      return;
    }
    const d = R.d;
    let n = 0;
    for (let volta = 0; volta < 3; volta++)
      for (const f of V.campos(R.etapa)) {
        if (!C.visivel(f, d) || C.travado(f, d) || f.tipo === 'info') continue;
        if (f.tipo === 'precos-fot') {
          if (P.erro(d)) {
            P.preencher(d);
            n++;
          }
          continue;
        }
        if (f.tipo === 'portfolio') {
          if (!PF.fotos(d).length) {
            const nomes = ['teste_sala.png', 'teste_fachada.png', 'teste_cozinha.png'];
            for (const nm of nomes) {
              try {
                C.guardarArquivo(PF.chave(nm), nm, await imagemTeste(nm.slice(6, -4), true));
              } catch (e) {
                /* sem prévia */
              }
            }
            d.portfolio = nomes;
            (d.anexos ||= {}).portfolio = 'exemplo';
            n++;
          }
          continue;
        }
        if (!LS.vazio(d[f.id]) || f.req === false) continue;
        let v = EX[f.id];
        if (f.id === 'whatsapp') v = API.whatsappTeste();
        if (f.id === 'cpf_cnpj') {
          let k = 0;
          do {
            v = LS.cpfTeste(987650000 + k++);
          } while (usado(LS.dig(v)) && k < 500);
        }
        if (f.id === 'chave_pix') v = d.email;
        if (f.tipo === 'upload') {
          v = 'EXEMPLO-' + f.id + '.png';
          (d.anexos ||= {})[f.id] = 'exemplo';
        }
        if (v === undefined)
          v =
            f.tipo === 'checks'
              ? f.todos
                ? f.opcoes.slice()
                : f.opcoes.slice(0, 2)
              : f.tipo === 'multi'
                ? C.ops(f, d).slice(0, 2)
                : f.tipo === 'bool'
                  ? 'Sim'
                  : ['chips', 'select'].includes(f.tipo)
                    ? f.opcoes[0]
                    : f.tipo === 'area'
                      ? 'Informação fictícia para teste.'
                      : f.mask === 'moeda'
                        ? 'R$ 50,00'
                        : 'Exemplo';
        d[f.id] = v;
        n++;
      }
    sincronizar(d);
    R.erros = {};
    salvarR();
    LS.render();
    LS.toast(n ? 'Etapa preenchida com dados fictícios. Confira e avance quando quiser.' : 'Esta etapa já estava preenchida.');
  }

  LS.app = {
    modulo: MOD,
    render(rota) {
      const [id, nome, html] = telaUsuario(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela || { id: 'inicio', nome: 'Início' };
    },
    podeReiniciar: () => !!sessao().email || LS.rota() === 'criar-conta',
    podePreencher: () => {
      const r = LS.rota();
      return (
        r === 'criar-conta' ||
        LS.app.tela().id === 'correcao' ||
        (!!sessao().email && podeAlterar() && (/^cadastro\//.test(r) || r === '') && R.etapa !== ANEXOS_I)
      );
    },
    preencher,
    reiniciar() {
      const s = sessao();
      gravarSessao({});
      R = novoR();
      salvarR();
      LS.ir('convite');
      if (s.reg) LS.toast('Cadastro reiniciado. O cadastro ' + s.reg + ' continua na visão de administrador.');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, depois: respostaPendente, naArea: true });
  document.addEventListener('DOMContentLoaded', () => {
    LS.render();
    setTimeout(respostaPendente, 300);
  });
})();
