/* Correspondentes Bancários · telas e fluxo do protótipo, montados só com peças do kit (LS.ui, LS.adm, LS.campos).
   Fluxo do usuário: convite → criar conta → 4 etapas → resumo com aceites → ENVIAR CADASTRO (gera COR-0000)
     → cartão de espera / acompanhamento → (ADM verifica) → contrato com 3 confirmações → área de trabalho.
   Menu da conta: acompanhamento e notificações desde o envio.
   A visão de administrador NÃO fica aqui: está em dashboard-adm/ (provisória). As regras ficam em lib/api/correspondentes.js. */
(() => {
  'use strict';
  const D = window.CorrespondentesDados,
    V = window.ValidacaoCorrespondentes,
    API = window.ApiCorrespondentes,
    T = window.CorrespondentesTermos;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st;
  const MOD = LS.modulos.obter('correspondentes');
  const N = D.etapas.length;

  // ---------- estado ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const rascunho = () => st.ler('rascunho', { d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = rascunho(); // rascunho em memória (salvo a cada mudança)
  const salvarR = () => st.gravar('rascunho', R);
  // O VER TERMO preenche os campos entre colchetes com os dados abertos do cadastro.
  LS.termos.dados('correspondentes', () => R.d || {});
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { aba: {}, busca: '', erroConta: {}, erroLogin: '', msgPadrao: '', contrato: [false, false, false] };
  const podeEditarEtapa = i => {
    const r = meu();
    return !r || (r.status === 'corrigir' && (r.correcao?.etapas || []).includes(i));
  };
  // Tela de Correção Focada (kit): documentos recusados e as outras etapas que a equipe pediu para corrigir.
  const correcao = r => {
    const erros = API.docsComErro(r);
    const docs = erros.map(x => ({ campo: V.campos(x.etapa).find(f => f.id === x.id), motivo: x.motivo }));
    if (
      UI.prepararCorrecao(
        R,
        r,
        r.correcao.em + ' · ' + r.correcao.motivo,
        erros.map(x => x.id)
      )
    )
      salvarR();
    sincronizar(R.d);
    const etapas = r.correcao.etapas
      .filter(i => !erros.some(x => x.etapa === i))
      .map(i => ({ i, titulo: D.etapas[i].titulo, ok: V.completa(i, R.d, docUsado) }));
    return {
      codigo: r.id,
      status: D.STATUS.corrigir.txt,
      motivo: r.correcao.motivo,
      d: R.d,
      original: r.d,
      total: N,
      salvas: R.salvas,
      docs,
      etapas,
      extra: Object.keys(V.aceites(r.d)).length ? aceitesHTML() : '',
      extraPendencia: Object.keys(V.aceites(R.d)).length ? 'Marque as autorizações para o envio.' : ''
    };
  };
  const docUsado = doc => API.docUsado(doc, meu()?.id);

  // dados derivados: e-mail da conta e favorecido iguais ao cadastro básico (RN-10)
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    d.favorecido_nome = d.nome_completo || '';
    d.favorecido_cpf_cnpj = d.cpf_cnpj || '';
  };
  const todosCampos = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat(D.aceitesEnvio);
  // chave Pix livre no modelo padrão: sem máscara nem tipo, mesmo em rascunhos antigos com tipo_chave_pix guardado
  D.etapas[2].secoes.flatMap(s => s.campos).find(c => c.id === 'chave_pix').mask = d => V.mascaraPix(d);
  C.definir(todosCampos);
  C.ligar(
    () => R.d,
    (id, redesenhar, preenchidos = []) => {
      if (id === 'tipo_pessoa') R.d.cpf_cnpj = '';
      if (id === 'tipo_chave_pix') R.d.chave_pix = '';
      if (id) delete R.erros[id];
      for (const campo of preenchidos) delete R.erros[campo];
      sincronizar(R.d);
      salvarR();
      if (redesenhar) LS.render();
    }
  );

  // ---------- progresso ----------
  const pct = d => {
    const req = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).filter(f => C.visivel(f, d) && C.obrig(f) && !f.travado);
    const ok = req.filter(f => !LS.vazio(d[f.id])).length;
    return Math.min(99, Math.round((ok / Math.max(1, req.length)) * 99)); // 100% só depois do envio
  };
  const estadosEtapas = (d, atual) => D.etapas.map((e, i) => ({ nome: e.nome, estado: i === atual ? 'atual' : V.completa(i, d, docUsado) ? 'ok' : '' }));

  // ---------- cabeçalho do usuário ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'Correspondente' && r && m.reg === r.id);
  // Todas as Mensagens e Suporte da role (kit): cartão da área, sino do menu e telas.
  const TM = UI.mensagensDaRole({ papel: 'correspondentes', nome: r => r.d.nome_completo, mensagens: msgsUsuario });
  const analiseCadastro = 'A ADM está verificando seu cadastro e certificado. Após a aprovação, você poderá aceitar o contrato e começar a receber pedidos de trabalho.';
  const topoUsuario = (titulo, trilha, opts = {}) => {
    const r = meu();
    const liberado = r && ['verificado', 'ativo'].includes(r.status);
    const nl = TM.naoLidas(r);
    const conta = liberado
      ? UI.menuConta({
          nome: r.d.nome_completo,
          papel: 'Correspondente bancário · ' + r.id,
          avisos: nl,
          itens: [
            { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meu cadastro', on: opts.ativo === 'meus-dados' },
            UI.itemNotificacoes(nl, opts.ativo, 'todas-mensagens')
          ]
        })
      : r
        ? UI.menuAcompanhamento({
            nome: r.d.nome_completo,
            papel: 'Correspondente bancário · ' + r.id,
            naoLidas: nl,
            rota: opts.ativo,
            acompanhamento: 'acompanhamento',
            mensagens: 'todas-mensagens',
            area: r.status === 'concluido'
          })
        : TM.contaPreenchendo(opts.ativo);
    const nav = liberado ? UI.navUsuario([{ act: 'ir', extra: ' data-v="area"', txt: 'Área de trabalho', on: opts.ativo === 'area' }]) : '';
    return UI.topo({ titulo, trilha, conta, nav });
  };
  const pagina = (topo, miolo) => '<div class="principal cheia">' + topo + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';

  // ================= TELAS DO USUÁRIO =================
  const telaUsuario = rota => {
    const s = sessao(),
      r = meu();
    if (!s.email) {
      // Entrada aberta pelo site ou por convite (?ref=CODIGO): só o código de quem convidou aparece (ROLES-E-INTEGRACOES §3).
      const ent = LS.convite.entrada('correspondentes', 'CORRESPONDENTE BANCÁRIO');
      if (rota === 'criar-conta')
        return [
          'criar-conta',
          'Criar conta',
          pagina(
            UI.topo({ titulo: 'Criar conta · Correspondente bancário', trilha: 'Rede Love Sale · Cadastro de correspondentes' }),
            UI.criarConta({
              tag: ent.tag,
              aviso: ent.aviso,
              texto:
                'Faça parte da Rede Love Sale como <b>correspondente bancário parceiro</b>. Depois da verificação e do aceite do contrato, corretores da rede encontram você para os financiamentos dos clientes.',
              erros: mem.erroConta
            })
          )
        ];
      if (rota === 'entrar')
        return [
          'entrar',
          'Entrar',
          pagina(
            UI.topo({ titulo: 'Entrar · Correspondente bancário', trilha: 'Rede Love Sale · Cadastro de correspondentes' }),
            UI.entrar({ erro: mem.erroLogin })
          )
        ];
      return [
        'convite',
        'Convite',
        pagina(
          UI.topo({ titulo: ent.topo, trilha: 'Rede Love Sale · Correspondentes bancários' }),
          UI.boasVindas({
            tag: ent.tag,
            titulo: ent.titulo,
            texto:
              'Ficamos muito felizes em ter você na <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro: são 4 etapas e tudo fica salvo enquanto você preenche.' +
              ent.selo,
            passos: [
              ['Crie sua conta', 'e preencha os 4 cadastros'],
              ['A equipe confere', 'dados e certificado'],
              ['Aceite o contrato', 'e receba pedidos dos corretores']
            ],
            entrar: 'Se você já é um correspondente parceiro Love Sale,'
          })
        )
      ];
    }
    const tm = TM.tela(rota, r);
    if (tm) return [tm.id, tm.titulo, pagina(topoUsuario(tm.titulo, tm.trilha, { ativo: tm.id }), tm.html)];
    // ainda não enviou
    if (!r) {
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumo()];
      const m = /^cadastro\/(.+)$/.exec(rota);
      const i = m ? D.etapas.findIndex(e => e.slug === m[1]) : R.etapa;
      if (i >= 0) R.etapa = i;
      return ['cadastro-' + D.etapas[R.etapa].slug, 'Cadastro · ' + D.etapas[R.etapa].nome, telaEtapa()];
    }
    if (r.status === 'inativo')
      return [
        'inativo',
        'Cadastro desativado',
        pagina(
          topoUsuario('Cadastro de Correspondente Bancário', 'Início · Cadastro desativado'),
          UI.espera({
            nome: LS.primeiroNome(r.d.nome_completo),
            codigo: r.id,
            alerta: true,
            etiqueta: 'CADASTRO DESATIVADO',
            titulo: 'Seu cadastro está desativado',
            texto: 'seu cadastro de correspondente na Rede Love Sale foi desativado pela equipe.',
            status: 'INATIVO',
            statusCor: 'cinza',
            avisoTitulo: 'Quer voltar a atuar com a rede?',
            avisoTexto: 'Fale com a equipe Love Sale. Seus dados continuam guardados.'
          })
        )
      ];
    if (rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina(
        topoUsuario('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', { ativo: 'area' }),
        colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d) }))
      )];
    if (r.status === 'corrigir') {
      const cfg = correcao(r);
      const m = /^cadastro\/(.+)$/.exec(rota);
      const i = m ? D.etapas.findIndex(e => e.slug === m[1]) : -1;
      if (i >= 0 && podeEditarEtapa(i)) {
        R.etapa = i;
        return ['cadastro-' + D.etapas[i].slug, 'Corrigir · ' + D.etapas[i].nome, telaEtapa()];
      }
      const tela = html => pagina(topoUsuario('Corrigir cadastro', 'Início · Correção solicitada', { ativo: 'acompanhamento' }), colMain(html));
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', tela(UI.correcaoResumo({ codigo: r.id, blocos: blocosResumo(false) }))];
      return ['correcao', 'Corrigir cadastro', tela(UI.correcaoFocada(cfg))];
    }
    if (r.status === 'concluido') {
      if (!rota || rota === 'area') return ['area', 'Área de trabalho', telaArea()];
      return rota === 'acompanhamento'
        ? ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento()]
        : ['enviado', 'Cadastro enviado', telaEnviado()];
    }
    // Verificado ou ativo: acesso ao contrato e à área de trabalho.
    if (rota === 'meus-dados') return ['meus-dados', 'Meus dados', telaMeusDados()];
    if (rota === 'contrato' || (r.status === 'verificado' && !rota)) return ['contrato', 'Contrato de prestação de serviços', telaContrato()];
    if (rota === 'acompanhamento') return ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento()];
    if (rota === 'consultas' && r.status === 'ativo') return ['consultas', 'Consultas de SPC', telaConsultas()];
    return ['area', 'Área de trabalho', telaArea()];
  };

  function telaEtapa() {
    const r = meu(),
      i = R.etapa,
      e = D.etapas[i];
    sincronizar(R.d);
    const estados = estadosEtapas(R.d, i).map((x, k) =>
      r && !podeEditarEtapa(k) ? { ...x, estado: k === i ? 'atual' : 'bloq', msg: 'Só as etapas que a equipe pediu para corrigir ficam abertas.' } : x
    );
    const status = r ? UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, r.correcao ? 'A equipe pediu correção: ' + r.correcao.motivo : '') : '';
    const nErros = Object.keys(R.erros).length;
    const ultimo = i === N - 1;
    const avancar = r ? 'Salvar e voltar à correção' : R.voltaResumo ? 'Salvar e voltar ao resumo' : ultimo ? 'Salvar e ver resumo →' : 'Salvar e continuar →';
    const aviso = e.aviso && UI.avisoEtapaCadastro({ titulo: e.titulo, texto: e.aviso }, sessao().email, e.slug);
    if (aviso) return aviso;
    return pagina(
      topoUsuario('Cadastro de Correspondente Bancário', 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N),
      colMain(
        UI.progresso({ etapas: estados, atual: i, pct: pct(R.d) }) +
          status +
          UI.formEtapa({
            n: i + 1,
            total: N,
            titulo: e.titulo,
            sub: e.sub,
            nErros,
            voltar: i > 0 || !!r,
            avancar,
            corpo: C.secoesVisiveis(e.secoes, R.d)
              .map(sc => C.secao(sc, R.d, R.erros))
              .join('')
          })
      )
    );
  }
  LS.acao('etapa', el => {
    R.etapa = +el.dataset.i;
    R.erros = {};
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
  LS.acao('avancar', async () => {
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, docUsado);
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d, meu()?.id)
      : API.errosContato(R.d, meu()?.id));
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (meu()) {
      UI.marcarCorrecao(R, R.etapa);
      salvarR();
      return LS.ir('correcao');
    }
    if (R.voltaResumo || R.etapa === N - 1) {
      R.voltaResumo = false;
      salvarR();
      LS.ir('resumo');
      return;
    }
    const seguir = () => {
      R.etapa++;
      salvarR();
      LS.ir('cadastro/' + D.etapas[R.etapa].slug);
    };
    // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
    if (R.etapa === 0) return LS.cadastroBasico.boasVindas({ R, salvar: salvarR, papel: 'correspondente', depois: seguir });
    seguir();
  });

  const blocosResumo = editar =>
    D.etapas
      .map((e, i) =>
        UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo,
          d: R.d,
          ok: V.completa(i, R.d, docUsado),
          pedido: !!meu()?.correcao?.etapas.includes(i),
          editar,
          campos: e.secoes
            .filter(s => !s.sugestao)
            .flatMap(s => s.campos)
            .filter(f => C.visivel(f, R.d) && f.tipo !== 'aceite')
        })
      )
      .join('');
  const aceitesHTML = () => C.secao({ titulo: 'TERMOS E AUTORIZAÇÕES', campos: D.aceitesEnvio }, R.d, R.errosAceite || {});
  function telaResumo() {
    sincronizar(R.d);
    const completas = D.etapas.map((_, i) => V.completa(i, R.d, docUsado));
    const bloqueio = completas.every(Boolean) ? '' : ' disabled title="Complete todas as etapas para enviar"';
    return pagina(
      topoUsuario('Cadastro de Correspondente Bancário', 'Início · Cadastro · Resumo'),
      colMain(
        UI.progresso({ etapas: estadosEtapas(R.d, -1), atual: N - 1, pct: pct(R.d) }) +
          '<div class="card form">' + UI.resumoTitulo() +
          blocosResumo(true) +
          UI.resumoEnvio({ aceites: D.aceitesEnvio, d: R.d, erros: R.errosAceite, act: 'enviar-cadastro', bloqueio }) +
          '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span></div></div>'
      )
    );
  }
  LS.acao('rs-editar', el => {
    R.etapa = +el.dataset.i;
    R.voltaResumo = true;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('ver-termo', el => LS.termos.abrir('correspondentes', el.dataset.v || 'lgpd'));
  LS.acao('enviar-cadastro', () => {
    sincronizar(R.d);
    const falta = D.etapas.findIndex((_, i) => !V.completa(i, R.d, docUsado));
    if (falta >= 0) {
      R.etapa = falta;
      R.erros = V.etapa(falta, R.d, docUsado);
      salvarR();
      LS.ir('cadastro/' + D.etapas[falta].slug);
      return;
    }
    R.errosAceite = V.aceites(R.d);
    if (Object.keys(R.errosAceite).length) {
      salvarR();
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    const id = API.acoes.enviarCadastro(R.d);
    if (id?.erro) {
      LS.toast(id.erro);
      return;
    }
    const s = sessao();
    s.reg = id;
    gravarSessao(s);
    R = { d: {}, etapa: 0, erros: {}, voltaResumo: false };
    salvarR();
    const registro = meu();
    UI.abrirAreaCadastro({ nome: registro.d.nome_completo, codigo: id, avisoTexto: analiseCadastro });
  });
  LS.acao('cf-etapa', el => {
    R.etapa = +el.dataset.i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (r?.status !== 'corrigir' || UI.correcaoPendencias(correcao(r)).length) return;
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro corrigido para a conferência da equipe Love Sale?',
      sim: 'Reenviar cadastro',
      cls: 'verm',
      fn: () => {
        const resultado = API.acoes.reenviarCorrecao(r.id, R.d);
        if (!resultado.ok) {
          LS.toast(resultado.erro);
          return false;
        }
        R = { d: {}, etapa: 0, erros: {}, voltaResumo: false };
        salvarR();
        LS.ir('area');
      }
    });
  });

  function telaEnviado() {
    const r = meu();
    return pagina(
      topoUsuario('Cadastro de Correspondente Bancário', 'Início · Cadastro enviado'),
      UI.espera({
        nome: LS.primeiroNome(r.d.nome_completo),
        codigo: r.id,
        titulo: 'Parabéns! Cadastro enviado.',
        texto: 'recebemos seus 4 cadastros. A equipe Love Sale vai conferir seus dados e o certificado de correspondente.',
        status: 'CADASTRO CONCLUÍDO',
        avisoTitulo: 'Acompanhe a verificação',
        avisoTexto:
          'Você será avisado por WhatsApp e e-mail quando a equipe concluir. Enquanto isso, acompanhe o andamento em "Acompanhar cadastro". Você pode sair e voltar usando seu e-mail e senha.'
      })
    );
  }

  // Grid 3 · Meus cadastros (4 linhas), só consulta. A correção pedida abre a Tela de Correção Focada.
  const statusEtapa = (r, i) => {
    if (i === 2) return r.fin === 'conferido' ? ['CONFERIDO', 'verde'] : r.fin === 'divergente' ? ['DIVERGENTE', 'vermelho'] : ['EM CONFERÊNCIA', 'amarelo'];
    return r.status === 'concluido' ? ['EM CONFERÊNCIA', 'amarelo'] : ['PREENCHIDO', 'verde'];
  };
  const resumoEtapa = (r, i) => {
    const d = r.d;
    return [
      d.nome_completo + ' · ' + LS.mascarar('doc', d.cpf_cnpj) + ' · ' + d.cidade + '/' + d.uf,
      d.forma_atuacao + ' · ' + (d.bancos_correspondencia || []).join(', '),
      (d.banco || '').split(' · ')[1] + ' · conta ' + LS.mascarar('conta', d.numero_conta) + ' · Pix ' + d.tipo_chave_pix,
      (d.modalidades || []).join(', ') + ' · ' + d.faixa_valor
    ][i];
  };
  const gridMeus = r =>
    '<div class="gpad"><div class="gpad-t">GRID PADRÃO LOVE SALE · MEUS CADASTROS</div><table class="gadv"><thead><tr><th>Cadastro</th><th>Resumo</th><th>Última atualização</th><th>Status</th><th class="acoes">Ações</th></tr></thead><tbody>' +
    D.etapas
      .map((e, i) => {
        const [stt, cor] = statusEtapa(r, i);
        return (
          '<tr><td><b>' +
          (i + 1) +
          ' · ' +
          esc(e.nome) +
          '</b><small>' +
          esc(r.id) +
          '</small></td><td><b>' +
          esc(resumoEtapa(r, i)) +
          '</b></td><td><b>' +
          esc((r.hist[r.hist.length - 1] || [''])[0]) +
          '</b></td><td>' +
          UI.selo(stt, cor) +
          '</td><td class="acoes">' +
          UI.gb({ ico: '📂', txt: 'Ver', act: 'meu-ver', id: String(i), prim: true }) +
          UI.gb({ ico: '🕘', txt: 'Histórico', act: 'meu-hist', id: String(i) }) +
          UI.gb({
            ico: '✏️',
            txt: 'Editar',
            motivo: ['verificado', 'ativo'].includes(r.status)
              ? 'Depois da aprovação, Meus dados é só consulta. Para alterar, fale com o suporte.'
              : 'O cadastro está em conferência. Você corrige só o que a equipe pedir.'
          }) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
  LS.acao('meu-ver', el => {
    const r = meu(),
      i = +el.dataset.id,
      e = D.etapas[i];
    LS.modal({
      titulo: e.titulo,
      largo: true,
      corpo: UI.resumoBloco({
        i,
        total: N,
        titulo: e.titulo,
        d: r.d,
        editar: false,
        campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && f.tipo !== 'aceite')
      })
    });
  });
  LS.acao('meu-hist', () => {
    const r = meu();
    LS.modal({
      titulo: 'Histórico do cadastro · ' + r.id,
      corpo: '<ul class="hist">' + r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>'
    });
  });

  function telaAcompanhamento() {
    const r = meu(),
      stt = D.STATUS[r.status];
    return pagina(
      topoUsuario('Cadastro de Correspondente Bancário', 'Início · Acompanhamento do cadastro', { ativo: 'acompanhamento' }),
      colMain(
        UI.statusbox(stt.txt, stt.cor) +
          '<div class="card"><h3>Acompanhamento do cadastro</h3><p class="mp">Protocolo <b>' +
          esc(r.id) +
          '</b> · enviado em ' +
          esc(r.criado) +
          '. Você ainda não recebe pedidos de trabalho: isso só acontece depois da verificação e do aceite do contrato.</p>' +
          gridMeus(r) +
          '</div>'
      )
    );
  }

  function telaContrato() {
    const r = meu(),
      c = mem.contrato;
    if (r.status === 'ativo') return telaArea();
    const caixa = (i, txt) =>
      '<label class="ck"><input type="checkbox" data-contrato="' +
      i +
      '"' +
      (c[i] ? ' checked' : '') +
      (i > 0 && !c[i - 1] ? ' disabled' : '') +
      '> <span>' +
      esc(txt) +
      '</span></label>';
    return pagina(
      topoUsuario('Contrato de Prestação de Serviços', 'Início · Contrato'),
      colMain(
        UI.statusbox(
          D.STATUS.verificado.txt,
          D.STATUS.verificado.cor,
          'Falta aceitar o contrato. Depois do aceite, seu perfil aparece para os corretores e você pode receber pedidos de trabalho.'
        ) +
          '<div class="card form"><div class="form-top"><div><h2>Contrato de prestação de serviços</h2><p>Leia o contrato inteiro e confirme as três etapas do aceite.</p></div><span class="pill">Contrato</span></div>' +
          T.contrato(r.d, r.id) +
          '<section class="secao"><div class="sec-t">ACEITE EM TRÊS CONFIRMAÇÕES</div><div class="checks" style="grid-template-columns: repeat(1, minmax(0,1fr))">' +
          caixa(0, 'Li e entendi o contrato inteiro.') +
          caixa(1, 'Concordo com todas as cláusulas depois da leitura.') +
          caixa(2, 'Aceito integralmente o contrato de prestação de serviços.') +
          '</div></section>' +
          '<div class="rodape"><span class="salvo">Aceite de demonstração: no sistema real ficam registrados versão, texto, usuário, data, hora e IP.</span><div class="linha"><button class="btn verde grande" data-act="aceitar-contrato"' +
          (c[2] ? '' : ' disabled') +
          '>ACEITAR TERMO</button></div></div></div>'
      )
    );
  }
  document.addEventListener('change', ev => {
    const i = ev.target.dataset && ev.target.dataset.contrato;
    if (i == null) return;
    mem.contrato[+i] = ev.target.checked;
    if (!ev.target.checked) for (let k = +i + 1; k < 3; k++) mem.contrato[k] = false;
    LS.render();
  });
  LS.acao('aceitar-contrato', () => {
    const r = meu();
    if (!mem.contrato.every(Boolean)) return;
    const resultado = API.acoes.aceitarContrato(r.id, T.VERSAO);
    if (!resultado.ok) return LS.toast(resultado.erro);
    mem.contrato = [false, false, false];
    LS.toast('Contrato aceito. Seu perfil agora aparece para os corretores da rede.');
    LS.ir('area');
  });

  function telaArea() {
    const r = meu();
    const topo = topoUsuario('Área de trabalho · Correspondente', 'Início · Área de trabalho', { ativo: 'area' });
    if (r.status === 'concluido') {
      return pagina(topo, UI.areaTrabalho({
        usuario: r.d.nome_completo,
        cargo: 'Correspondente bancário',
        cadastro: 'acompanhamento',
        antes: TM.cartoes(r),
        mensagens: false,
        aviso: UI.cadastroEmAnalise({ codigo: r.id, texto: analiseCadastro }),
        conteudo: UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor)
      }));
    }
    const card =
      r.status === 'ativo'
        ? '<div class="card hero"><div><div class="kicker">ÁREA DE TRABALHO</div><h2>Olá, ' +
          esc(LS.primeiroNome(r.d.nome_completo)) +
          '!</h2><p>Seu cadastro está verificado e o contrato foi aceito em ' +
          esc(r.contrato.em) +
          '. Seu perfil aparece para os corretores da rede com nome, bancos, modalidades, cidades e serviços.</p></div><ol class="passos"><li>Pedidos de trabalho chegam pelos corretores da rede.</li><li>Atenda o comprador e conduza o financiamento.</li><li>Informe o valor pago pelo banco no sistema.</li></ol></div>' +
          '<div class="card"><h3>Pedidos de trabalho</h3><p class="mp">Nenhum pedido ainda. Os pedidos chegam pelo módulo dos corretores (integração com outro módulo, fora deste protótipo).</p></div>'
        : '<div class="card hero"><div><div class="kicker">ÁREA DE TRABALHO</div><h2>Cadastro verificado!</h2><p>Falta aceitar o contrato de prestação de serviços. Só depois do aceite seu perfil aparece para os corretores.</p></div><div><button class="btn verde grande" data-act="ir" data-v="contrato">Ler e aceitar o contrato</button></div></div>';
    return pagina(topo, UI.areaTrabalho({
      usuario: r.d.nome_completo,
      cargo: 'Correspondente bancário',
      cadastro: 'meus-dados',
      rotulo: 'Meus dados',
      antes: [...(r.status === 'ativo' ? [['consultas', 'Consultas de SPC', '🔎', pendentesSPC(r)]] : []), ...TM.cartoes(r)],
      mensagens: false,
      conteudo: card + '<div class="card"><h3>Meus cadastros</h3>' + gridMeus(r) + '</div>'
    }));
  }
  // ---------- consultas de SPC que a ADM enviou para este correspondente (Roberto, 22/12/2026) ----------
  const Q = API.consultas;
  const ORIGEM = { corretores: 'Corretor', locatarios: 'Locatário', compradores: 'Comprador' };
  const pendentesSPC = r => (r.status === 'ativo' ? Q.minhas(r.id).filter(x => x.status === 'aguardando').length : 0);
  const prazoConsulta = x => {
    if (x.status !== 'aguardando') return x.respostaEm ? 'Respondida em ' + x.respostaEm : 'Respondida';
    const p = Q.prazo(x);
    if (p.atrasada) return 'Atrasada há ' + Math.floor(p.horas - Q.SLA_H) + ' h';
    const min = Math.max(0, Math.round(p.resta * 60));
    return 'Restam ' + Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min';
  };
  function telaConsultas() {
    const r = meu();
    Q.verificarPrazos();
    const aba = mem.aba.consultas || 'responder';
    const todas = Q.minhas(r.id);
    const grupos = { responder: todas.filter(x => x.status === 'aguardando'), respondidas: todas.filter(x => x.status !== 'aguardando') };
    const chip = (v, txt) => '<button type="button" class="chip' + (aba === v ? ' on' : '') + '" data-act="spc-aba" data-v="' + v + '" aria-pressed="' + (aba === v) + '">' + txt + ' (' + grupos[v].length + ')</button>';
    const linhas = grupos[aba].map(x => '<tr>' +
      UI.cel('<span class="cod">' + esc(x.id) + '</span>', 'Pedida em ' + esc(x.consentimento.em)) +
      UI.cel('<span class="nm">' + esc(x.nome) + '</span>', esc(ORIGEM[x.modulo] || x.modulo) + ' · ' + esc(x.ref_id)) +
      '<td><span class="sem-quebra">' + esc(x.cpfMascarado) + '</span></td>' +
      '<td>' + UI.selo(esc(prazoConsulta(x)), x.status !== 'aguardando' ? 'verde' : Q.prazo(x).atrasada ? 'vermelho' : 'amarelo') + (x.resultado ? '<small>' + esc(Q.RESULTADO_SPC[x.resultado]) + '</small>' : '') + '</td>' +
      '<td class="acoes"><div class="g-acoes">' +
      UI.gbGrade({ ico: '🔎', txt: 'Responder', act: 'spc-responder', id: x.id, prim: true, motivo: x.status === 'aguardando' ? '' : 'Esta consulta já foi respondida.' }) +
      '</div></td></tr>').join('');
    return pagina(
      topoUsuario('Consultas de SPC', 'Início · Consultas de SPC', { ativo: 'consultas' }),
      colMain('<div class="card consultas-spc"><h2>Consultas de SPC</h2><p class="mp">Pedidos que a ADM enviou para você. Responda cada um em até ' + Q.SLA_H + ' horas.</p>' +
        '<div class="chips">' + chip('responder', 'Para responder') + chip('respondidas', 'Respondidas') + '</div>' +
        (linhas
          ? '<div class="gpad"><table class="gadv"><thead><tr><th>Pedido</th><th>Pessoa</th><th>CPF</th><th>Prazo</th><th class="acoes">Ação</th></tr></thead><tbody>' + linhas + '</tbody></table></div>'
          : '<div class="tc-vazio"><b>' + (aba === 'responder' ? 'Nenhuma consulta para responder.' : 'Nenhuma consulta respondida ainda.') + '</b></div>') +
        '</div>' + UI.voltarArea())
    );
  }
  LS.acao('spc-aba', el => {
    mem.aba.consultas = el.dataset.v;
    LS.render();
  });
  LS.acao('spc-responder', el => {
    const r = meu();
    const ret = Q.abrirMinha(el.dataset.id, r?.id);
    if (!ret.ok) return LS.toast(ret.erro);
    const x = ret.consulta;
    const erro = txt => {
      const e = document.getElementById('spc-erro');
      e.textContent = txt;
      e.hidden = false;
      return false;
    };
    LS.modal({
      titulo: 'Consulta de SPC · ' + x.id,
      corpo: '<p class="mp"><b>' + esc(x.nome) + '</b> · CPF <b>' + esc(x.cpf) + '</b></p>' +
        '<p class="mp">Esta pessoa autorizou a consulta. A abertura do CPF ficou registrada no seu nome.</p>' +
        '<div class="campo"><div class="rot">Resultado <span class="ast">*</span></div><div class="checks">' +
        Object.entries(Q.RESULTADO_SPC).map(([v, txt]) => '<label class="ck"><input type="radio" name="spc-res" value="' + v + '"> <span>' + esc(txt) + '</span></label>').join('') + '</div></div>' +
        '<label class="campo"><div class="rot">Pendências encontradas (obrigatório se houver restrições)</div><textarea id="spc-pend" class="inp vazio" rows="3" maxlength="600"></textarea></label>' +
        '<div class="erro" id="spc-erro" role="alert" hidden></div>',
      botoes: [
        {
          txt: 'Enviar resposta',
          cls: 'verde',
          fn: caixa => {
            const resposta = Q.responderMinha(x.id, r.id, { resultado: caixa.querySelector('input[name="spc-res"]:checked')?.value || '', pendencias_texto: document.getElementById('spc-pend').value });
            if (!resposta.ok) return erro(resposta.erro);
            LS.toast('Resposta enviada para a ADM.');
            LS.render();
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
  function telaMeusDados() {
    const r = meu();
    return pagina(
      topoUsuario('Meus dados', 'Início · Meu cadastro', { ativo: 'meus-dados' }),
      colMain(
        UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) +
          '<div class="card form"><div class="form-top"><div><h2>Meus dados</h2><p>Seus dados são só para consulta. Para alterar alguma informação, fale com o suporte da Love Sale.</p></div><span class="pill">' +
          esc(r.id) +
          '</span></div>' +
          D.etapas
            .map((e, i) =>
              UI.resumoBloco({
                i,
                total: N,
                titulo: e.titulo,
                d: r.d,
                editar: false,
                campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && f.tipo !== 'aceite')
              })
            )
            .join('') +
          '</div>' +
          UI.voltarArea()
      )
    );
  }

  // ---------- conta ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim(),
      s1 = document.getElementById('c_senha').value,
      s2 = document.getElementById('c_senha2').value;
    const e = {};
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
    R = { d: { email }, etapa: 0, erros: {}, voltaResumo: false };
    // ?ref=CODIGO: "Como conheceu" fica travado no convite, só com o código de quem indicou.
    LS.convite.aplicar(R.d, 'correspondentes', 'origem');
    salvarR();
    LS.ir('cadastro/' + D.etapas[0].slug);
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim(),
      senha = document.getElementById('l_senha').value;
    const r = await API.entrar(email, senha);
    if (!r.ok) {
      mem.erroLogin = r.erro;
      LS.render();
      document.getElementById('l_email').value = email;
      return;
    }
    mem.erroLogin = '';
    const reg = API.lista().find(x => x.d.email.toLowerCase() === email.toLowerCase());
    gravarSessao({ email, reg: reg ? reg.id : undefined });
    if (!reg) {
      // Quem ainda não enviou volta para o rascunho guardado, na etapa em que parou.
      R = LS.preenchimento.rascunho('correspondentes', email) || { d: { email }, etapa: 0, erros: {}, voltaResumo: false };
      salvarR();
      return LS.ir('cadastro/' + D.etapas[R.etapa].slug);
    }
    LS.ir(reg?.status === 'concluido' ? 'area' : '');
  });
  LS.acao('sair', () => {
    gravarSessao({});
    LS.irHome();
  });
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('voltar', () => LS.ir(''));
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Cadastro de correspondentes bancários parceiros · primeira página do módulo', secoes: D.TUTORIAL }));

  // ---------- modo (usuário / ADM) e atalhos de teste ----------
  const preencherExemplos = {
    nome_completo: 'Correspondente de Teste',
    tipo_pessoa: 'Pessoa física (CPF)',
    rg: '12.345.678-9',
    rg_orgao: 'SSP/SP',
    data_nascimento: '14/03/1988',
    estado_civil: 'Solteiro(a)',
    nacionalidade: 'Brasileira',
    cep: '11060-001',
    logradouro: 'Rua de Exemplo',
    numero: '100',
    bairro: 'Centro',
    cidade: 'Santos',
    uf: 'SP',
    telefone: '(13) 90000-0001',
    forma_atuacao: 'Autônomo com CPF',
    anos_profissao: '5',
    cidade_moradia: 'Santos',
    cidades_atuacao: 'Santos, São Vicente, Guarujá',
    equipe: 'Sozinho(a)',
    bancos_correspondencia: ['Caixa Econômica Federal', 'Itaú'],
    banco: '104 · Caixa Econômica Federal',
    agencia: '0451',
    numero_conta: '00012345-6',
    tipo_conta: 'Corrente',
    tipo_chave_pix: 'E-mail',
    modalidades: ['SBPE', 'MCMV'],
    faixa_valor: 'Até R$ 350 mil'
  };
  function preencher() {
    const rota = LS.rota();
    if (rota === 'criar-conta') {
      const n = [
        ['c_email', 'teste-correspondentes-' + Date.now() + '@example.invalid'],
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
    if (rota === 'resumo') {
      D.aceitesEnvio.filter(f => f.req !== false).forEach(f => {
        R.d[f.id] = true;
      });
      R.errosAceite = {};
      salvarR();
      LS.render();
      LS.toast('Autorizações marcadas para teste.');
      return;
    }
    const d = R.d,
      campos = D.etapas[R.etapa].secoes.flatMap(s => s.campos);
    let n = 0;
    for (let volta = 0; volta < 3; volta++)
      for (const f of campos) {
        if (!C.visivel(f, d) || f.travado || !C.precisaPreencher(f, d) || (f.req === false && !['certificado'].includes(f.id))) continue;
        let v = preencherExemplos[f.id];
        if (f.id === 'nome_completo') v = C.completarNome(d[f.id], v);
        if (f.id === 'telefone') v = API.whatsappTeste();
        if (f.id === 'cpf_cnpj') {
          let k = 0;
          do {
            v = /CNPJ/.test(d.tipo_pessoa) ? LS.mascara('cnpj', '998870' + String(k).padStart(2, '0') + '0001') : API.cpfTeste(987650000 + k);
            k++;
          } while (API.docUsado(LS.dig(v), meu()?.id) && k < 500);
          if (/CNPJ/.test(d.tipo_pessoa)) {
            const b = LS.dig(v).slice(0, 12);
            let s = b;
            for (const p of [
              [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
              [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
            ]) {
              const r = p.reduce((a, w, i) => a + w * +s[i], 0) % 11;
              s += r < 2 ? 0 : 11 - r;
            }
            v = LS.mascara('cnpj', s);
          }
        }
        if (f.id === 'chave_pix') v = d.email;
        if (f.id === 'certificado') {
          v = D.CERTIFICADO_EXEMPLO;
          (d.anexos ||= {}).certificado = 'exemplo';
        }
        if (v === undefined)
          v =
            f.tipo === 'bool'
              ? 'Sim'
              : f.tipo === 'aceite'
                ? true
                : ['chips', 'select'].includes(f.tipo)
                  ? C.ops(f, d)[0]
                  : f.tipo === 'multi'
                    ? [C.ops(f, d)[0]]
                    : f.tipo === 'area'
                      ? 'Informação fictícia para teste.'
                      : f.tipo === 'email'
                        ? 'teste@example.invalid'
                        : f.mask === 'cnpj'
                          ? '11.222.333/0001-81'
                          : f.mask === 'cep'
                            ? '11060-001'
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
      const r = LS.rota(),
        m = meu();
      return (
        r === 'criar-conta' ||
        LS.app.tela().id === 'correcao' ||
        ((!m || (m.status === 'corrigir' && r !== 'resumo')) && (/^cadastro\//.test(r) || r === 'resumo' || (!m && !!sessao().email && !r)))
      );
    },
    preencher,
    reiniciar() {
      const s = sessao();
      gravarSessao({});
      R = { d: {}, etapa: 0, erros: {}, voltaResumo: false };
      salvarR();
      mem.contrato = [false, false, false];
      LS.ir('convite');
      if (s.reg) LS.toast('Cadastro reiniciado. O cadastro ' + s.reg + ' continua na visão de administrador.');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
