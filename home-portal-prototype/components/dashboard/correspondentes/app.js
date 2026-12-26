/* Correspondentes Bancários · telas e fluxo do protótipo, montados só com peças do kit (LS.ui, LS.adm, LS.campos).
   Fluxo do usuário: convite → criar conta → 7 cadastros (mensagem M1 antes do 7) → resumo com aceites → ENVIAR CADASTRO
     → mensagem M2 e área → a ADM aprova (M3), pede correção (M4) ou recusa (M5) → área com corretores, sistemas e financiamentos.
   Cadastro antigo aprovado sem o aceite do termo ainda passa pela tela do contrato.
   Menu da conta: acompanhamento e notificações desde o envio.
   A visão de administrador NÃO fica aqui: está em dashboard-adm/ (provisória). As regras ficam em lib/api/correspondentes.js. */
(() => {
  'use strict';
  const D = window.CorrespondentesDados,
    V = window.ValidacaoCorrespondentes,
    API = window.ApiCorrespondentes,
    T = window.CorrespondentesTermos,
    CC = window.CorrespondentesCampos;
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
  const VERSAO_R = 14;
  const novoRascunho = (d = {}) => ({ d, etapa: 0, erros: {}, voltaResumo: false, versao: VERSAO_R });
  // Rascunho das 4 etapas antigas: as respostas passam para os 7 cadastros e a pessoa continua a partir do 2.
  const atualizarRascunho = r => {
    if (r.versao === VERSAO_R) return r;
    API.normalizar(r.d);
    if (r.versao === 13) return { ...r, versao: VERSAO_R };
    return { ...r, versao: VERSAO_R, erros: {}, etapa: r.etapa ? 1 : 0 };
  };
  const rascunho = () => atualizarRascunho(st.ler('rascunho', novoRascunho()));
  let R = rascunho(); // rascunho em memória (salvo a cada mudança)
  const salvarR = () => st.gravar('rascunho', R);
  // O VER TERMO preenche os campos entre colchetes com os dados abertos do cadastro.
  LS.termos.dados('correspondentes', () => R.d || {});
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { aba: {}, busca: '', erroConta: {}, erroLogin: '', msgPadrao: '', contrato: [false, false, false], fin: {} };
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
      extra: (Object.keys(V.aceites(r.d)).length ? aceitesHTML() : '') + (assinarDeNovo(r) ? C.secao({ titulo: 'TERMO DE PRESTAÇÃO DE SERVIÇOS', campos: [ASSINATURA] }, R.d, {}) : ''),
      extraPendencia: Object.keys(V.aceites(R.d)).length ? 'Marque as autorizações para o envio.' : assinarDeNovo(r) && !CC.valida(R.d) ? 'Aceite o termo com os dados corrigidos.' : ''
    };
  };
  const docUsado = doc => API.docUsado(doc, meu()?.id);

  // Nome, CPF ou CNPJ corrigido: o aceite do termo precisa ser refeito com os dados novos.
  const ASSINATURA = V.campos(D.ETAPA.conta).find(f => f.id === 'assina_termo_servicos');
  const assinarDeNovo = r => !!r.d.assina_termo_servicos && (r.d.nome_completo !== R.d.nome_completo || D.documento(r.d) !== D.documento(R.d));

  // dados derivados: e-mail da conta e documento do favorecido igual ao do cadastro 2
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    d.favorecido_cpf_cnpj = D.comConta(d) ? D.documento(d) : '';
  };
  const todosCampos = D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)).concat(D.aceitesEnvio);
  // chave Pix livre no modelo padrão: sem máscara nem tipo, mesmo em rascunhos antigos com tipo_chave_pix guardado
  V.campos(D.ETAPA.conta).find(c => c.id === 'chave_pix').mask = d => V.mascaraPix(d);
  C.definir(todosCampos);
  C.ligar(
    () => R.d,
    (id, redesenhar, preenchidos = []) => {
      if (id) delete R.erros[id];
      for (const campo of preenchidos) delete R.erros[campo];
      sincronizar(R.d);
      salvarR();
      if (redesenhar) LS.render();
    }
  );
  CC.ligar(
    () => R.d,
    id => {
      delete R.erros[id];
      salvarR();
    },
    () => meu()?.id || LS.preenchimento.obter('correspondentes', sessao().email)?.id || ''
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
  // Minhas Mensagens e Suporte da role (kit): cartão da área, sino do menu e telas.
  const TM = UI.mensagensDaRole({ papel: 'correspondentes', nome: r => r.d.nome_completo, mensagens: msgsUsuario });
  const analiseCadastro = 'O gestor está analisando seu cadastro e seu certificado. O prazo é de ' + D.PRAZO_ANALISE_H + ' horas no máximo.';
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
                'Faça parte da Rede Love Sale como <b>correspondente bancário parceiro</b>. Depois da aprovação, corretores da rede encontram você para os financiamentos dos clientes.',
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
              'Ficamos muito felizes em ter você na <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro: são 7 cadastros curtos e tudo fica salvo enquanto você preenche.' +
              ent.selo,
            passos: [
              ['Crie sua conta', 'e preencha os 7 cadastros'],
              ['O gestor analisa', 'em até ' + D.PRAZO_ANALISE_H + ' horas'],
              ['Área liberada', 'com seus corretores e financiamentos']
            ],
            entrar: 'Se você já é um correspondente parceiro Love Sale,'
          })
        )
      ];
    }
    const tm = TM.tela(rota, r);
    avisarSituacao(r);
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
    if (r.status === 'recusado')
      return [
        'recusado',
        'Cadastro não aprovado',
        pagina(
          topoUsuario('Cadastro de Correspondente Bancário', 'Início · Cadastro não aprovado'),
          UI.espera({
            nome: LS.primeiroNome(r.d.nome_completo),
            codigo: r.id,
            alerta: true,
            etiqueta: 'CADASTRO NÃO APROVADO',
            titulo: 'Seu cadastro não foi aprovado',
            texto: 'neste momento seu cadastro não foi aprovado.',
            status: D.STATUS.recusado.txt,
            statusCor: 'vermelho',
            avisoTitulo: 'Motivo',
            avisoTexto: r.recusa?.motivo || 'Fale com o suporte para saber o motivo.'
          })
        )
      ];
    if (rota === 'ver-cadastro')
      return ['ver-cadastro', 'Meu cadastro', pagina(
        topoUsuario('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', { ativo: 'area' }),
        colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d), atalhos: D.ATALHOS, etapas: D.etapas }))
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
    if (rota === 'conta-bancaria' && API.podeCompletarConta(r)) return ['conta-bancaria', 'Conta bancária', telaConta(r)];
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
    if (r.status === 'ativo') {
      if (rota === 'consultas') return ['consultas', 'Consultas de SPC', telaConsultas()];
      if (rota === 'meus-corretores') return ['meus-corretores', 'Meus corretores', telaCorretores()];
      if (rota === 'meus-financiamentos') return ['meus-financiamentos', 'Meus financiamentos', telaFinanciamentos()];
      if (rota === 'meus-financiamentos/novo') return ['novo-financiamento', 'Novo financiamento', telaNovoFinanciamento()];
    }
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
    if (i === D.ETAPA.conta && !r && !R.d.cadastrar_conta && !R.viuMensagemConta && LS.rota() !== 'area') return mensagemConta();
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
  // Mensagem M1: aparece uma vez, antes do cadastro 7. A escolha (Sim ou Não) fica no próprio cadastro.
  const mensagemConta = () =>
    UI.paginaMensagemCadastro({
      ...LS.mensagensPadrao.usar('correspondentes:Cód. 13', { nome_completo: LS.primeiroNome(R.d.nome_completo) }),
      botao: false,
      acoesHTML: '<button type="button" class="lsm-carta-btn" data-act="conta-agora">CONTINUAR</button>'
    });
  LS.acao('conta-agora', () => {
    R.viuMensagemConta = true;
    salvarR();
    LS.render();
    window.scrollTo(0, 0);
  });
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
            .flatMap(s => s.campos)
            .filter(f => C.visivel(f, R.d) && !['aceite', 'info'].includes(f.tipo))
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
    R = novoRascunho();
    salvarR();
    LS.ir('area', () => cartaDoStatus('Cód. 5', meu(), () => LS.ir('area')));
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
        R = novoRascunho();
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
        texto: 'recebemos seus 7 cadastros. O gestor vai analisar seus dados e o certificado em até ' + D.PRAZO_ANALISE_H + ' horas.',
        status: D.STATUS.concluido.txt,
        avisoTitulo: 'Acompanhe a análise',
        avisoTexto:
          'Você será avisado por WhatsApp e e-mail quando a equipe concluir. Enquanto isso, acompanhe o andamento em "Acompanhar cadastro". Você pode sair e voltar usando seu e-mail e senha.'
      })
    );
  }

  // Meus cadastros (7 linhas), só consulta. A correção pedida abre a Tela de Correção Focada.
  const statusEtapa = (r, i) => {
    if (i === D.ETAPA.conta && r.fin === 'sem_conta') return ['SEM CONTA', 'cinza'];
    if (i === D.ETAPA.conta && r.fin === 'incompleta') return ['INCOMPLETA', 'amarelo'];
    if (i === D.ETAPA.conta) return r.fin === 'conferido' ? ['CONFERIDO', 'verde'] : r.fin === 'divergente' ? ['DIVERGENTE', 'vermelho'] : ['EM CONFERÊNCIA', 'amarelo'];
    return r.status === 'concluido' ? ['EM CONFERÊNCIA', 'amarelo'] : ['PREENCHIDO', 'verde'];
  };
  const resumoEtapa = (r, i) => {
    const d = r.d;
    return [
      d.nome_completo + ' · ' + LS.mascarar('doc', d.cpf_cnpj),
      (d.tipo_pessoa || '') + ' · ' + d.cidade + '/' + d.uf,
      [d.forma_atuacao, d.empresa].filter(Boolean).join(' · '),
      (d.certificado ? 'Certificado enviado' : 'Sem certificado') + ' · ' + (d.assessores?.length ? d.assessores.length + ' assessor(es)' : 'sozinho(a)'),
      d.cidades_atuacao || '',
      (d.bancos_correspondencia || []).join(', ') + ' · ' + (d.modalidades || []).join(', '),
      !D.comConta(d) ? 'Sem conta bancária' : D.contaCompleta(d) ? d.banco.split(' · ')[1] + ' · conta ' + LS.mascarar('conta', d.numero_conta) : 'Conta bancária para completar'
    ][i];
  };
  const textoConta = r => (r.fin === 'incompleta' ? 'Completar conta' : 'Cadastrar conta');
  const avisoConta = r =>
    r.fin === 'incompleta' && API.podeCompletarConta(r)
      ? '<div class="card form"><h3>Falta completar sua conta bancária</h3><p class="mp">O que você já preencheu está salvo. Complete quando tiver os outros dados.</p><div class="linha"><button type="button" class="btn azul" data-act="ir" data-v="conta-bancaria">Completar conta bancária</button></div></div>'
      : '';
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
          (i === D.ETAPA.conta && API.podeCompletarConta(r) ? UI.gb({ ico: '✏️', txt: textoConta(r), act: 'ir', valor: 'conta-bancaria' }) : UI.gb({
            ico: '✏️',
            txt: 'Editar',
            motivo: ['verificado', 'ativo'].includes(r.status)
              ? 'Depois da aprovação, Meus dados é só consulta. Para alterar, fale com o suporte.'
              : 'O cadastro está em conferência. Você corrige só o que a equipe pedir.'
          })) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
  // Conta bancária depois do envio (24/12/2026): quem deixou para depois completa aqui, sem abrir correção.
  const CAMPOS_DA_CONTA = D.etapas[D.ETAPA.conta].secoes[0].campos.filter(f => !['cadastrar_conta', 'aviso_conta_depois'].includes(f.id));
  function telaConta(r) {
    if (R.contaDe !== r.id) {
      R = { ...novoRascunho({ ...JSON.parse(JSON.stringify(r.d)), cadastrar_conta: 'Sim' }), etapa: D.ETAPA.conta, contaDe: r.id };
      sincronizar(R.d);
      salvarR();
    }
    return pagina(
      topoUsuario('Conta bancária', 'Início · Área de trabalho · Conta bancária', { ativo: 'area' }),
      colMain(
        '<div class="card form"><div class="form-top"><div><h2>Conta bancária</h2><p>Preencha o que tiver agora. O que faltar você completa depois.</p></div><span class="pill">' + esc(r.id) + '</span></div>' +
          C.secao({ titulo: 'DADOS DA CONTA', campos: CAMPOS_DA_CONTA }, R.d, R.erros) +
          '<div class="rodape"><button type="button" class="btn contorno" data-act="ir" data-v="area">Voltar</button><button type="button" class="btn azul" data-act="conta-salvar">Salvar conta bancária</button></div></div>'
      )
    );
  }
  LS.acao('conta-salvar', () => {
    const r = meu();
    sincronizar(R.d);
    R.erros = C.validar(CAMPOS_DA_CONTA, R.d);
    if (Object.keys(R.erros).length) return LS.render();
    const resultado = API.acoes.completarConta(r.id, R.d);
    if (!resultado.ok) return LS.toast(resultado.erro);
    R = novoRascunho();
    salvarR();
    LS.toast(resultado.cadastro.fin === 'conferir' ? 'Conta bancária enviada para conferência.' : 'Dados salvos. Complete a conta quando quiser.');
    LS.ir('area');
  });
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
        campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && !['aceite', 'info'].includes(f.tipo))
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
          '. O gestor responde em até ' + D.PRAZO_ANALISE_H + ' horas.</p>' +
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
          '<section class="secao"><div class="sec-t">ACEITE EM TRÊS CONFIRMAÇÕES</div><div class="checks um">' +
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
        conteudo: UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) + avisoConta(r)
      }));
    }
    const card =
      r.status === 'ativo'
        ? '<div class="card hero"><div><div class="kicker">ÁREA DE TRABALHO</div><h2>Olá, ' +
          esc(LS.primeiroNome(r.d.nome_completo)) +
          '!</h2><p>Seu cadastro está aprovado e o termo foi aceito em ' +
          esc(r.contrato.em) +
          '. Seu perfil aparece para os corretores da rede com nome, bancos, modalidades, cidades e serviços.</p></div><ol class="passos"><li>Veja os corretores que trabalham com você.</li><li>Atenda o comprador e conduza o financiamento.</li><li>Registre cada caso em Meus financiamentos.</li></ol></div>'
        : '<div class="card hero"><div><div class="kicker">ÁREA DE TRABALHO</div><h2>Cadastro aprovado!</h2><p>Falta aceitar o contrato de prestação de serviços. Só depois do aceite seu perfil aparece para os corretores.</p></div><div><button class="btn verde grande" data-act="ir" data-v="contrato">Ler e aceitar o contrato</button></div></div>';
    return pagina(topo, UI.areaTrabalho({
      usuario: r.d.nome_completo,
      cargo: 'Correspondente bancário',
      cadastro: 'meus-dados',
      rotulo: 'Meus dados',
      antes: [
        ...(r.status === 'ativo'
          ? [['meus-corretores', 'Meus corretores', '👥'], ['meus-financiamentos', 'Meus financiamentos', '🏠'], ['consultas', 'Consultas de SPC', '🔎', pendentesSPC(r)]]
          : []),
        ...TM.cartoes(r)
      ],
      mensagens: false,
      conteudo: (r.status === 'ativo' ? secaoIndicacoes() + secaoSistemas(r) : '') + card + avisoConta(r) + '<div class="card"><h3>Meus cadastros</h3>' + gridMeus(r) + '</div>'
    }));
  }
  // ---------- mensagens da análise (M2 a M5): tela inteira, com o botão da mensagem ----------
  const cartaDoStatus = (cod, r, depois) =>
    UI.mensagemCadastro({
      ...LS.mensagensPadrao.usar('correspondentes:' + cod, { nome_completo: LS.primeiroNome(r.d.nome_completo), motivo: (r.recusa || r.correcao)?.motivo || '' }),
      botao: D.MENSAGENS.find(m => m.id === cod).botao,
      depois
    });
  const CARTAS = {
    ativo: ['Cód. 7', () => LS.ir('area')],
    corrigir: ['Cód. 11', () => LS.ir('correcao')],
    recusado: ['Cód. 12', () => LS.ir('suporte')]
  };
  // Aparece uma vez por resposta da ADM, na primeira entrada depois dela.
  function avisarSituacao(r) {
    const [cod, depois] = CARTAS[r?.status] || [];
    const m = cod && API.mensagens().find(x => x.reg === r.id && x.cod === cod && x.para === 'Correspondente');
    if (!m || st.ler('viu-' + r.id, '') === m.id) return;
    st.gravar('viu-' + r.id, m.id);
    setTimeout(() => cartaDoStatus(cod, r, depois), 0);
  }

  // ---------- área: indicações e sistemas dos bancos (PDF v13, pp. 20 e 21) ----------
  const cartao = (emoji, titulo, sub, atributos) =>
    '<button type="button" class="qcard area-card" ' + atributos + '><span class="area-card-emoji" aria-hidden="true">' + emoji + '</span><strong>' + esc(titulo) + '</strong><small>' + esc(sub) + '</small></button>';
  const secao = (id, titulo, cartoes) =>
    '<section class="area-secao" aria-labelledby="' + id + '"><h2 class="area-secao-titulo" id="' + id + '">' + esc(titulo) + '</h2><div class="area-grade">' + cartoes.join('') + '</div></section>';
  const secaoIndicacoes = () =>
    secao('area-indicacoes', 'Indicações', [
      cartao('📣', 'Quero indicar mais corretores', 'Em construção', 'data-act="area-em-breve" data-item="Quero indicar mais corretores"'),
      cartao('🤝', 'Minhas indicações', 'Em construção', 'data-act="area-em-breve" data-item="Minhas indicações"')
    ]);
  const secaoSistemas = r =>
    secao('area-sistemas', 'Sistemas dos bancos', [
      '<a class="qcard area-card" href="' + esc(D.SIMULADOR_CAIXA) + '" target="_blank" rel="noopener noreferrer"><span class="area-card-emoji" aria-hidden="true">🧮</span><strong>Simular Caixa</strong><small>Abrir o simulador</small></a>',
      ...D.SISTEMAS.map(s => cartao('🏦', s.txt, r.sistemas?.[s.v] ? 'Abrir ou trocar o link' : 'Cadastrar o link', 'data-act="sistema" data-v="' + s.v + '"'))
    ]);
  LS.acao('sistema', el => {
    const r = meu();
    const s = D.SISTEMAS.find(x => x.v === el.dataset.v);
    const atual = r.sistemas?.[s.v] || '';
    LS.modal({
      titulo: s.txt,
      corpo:
        (atual ? '<p class="mp"><a class="btn azul" href="' + esc(atual) + '" target="_blank" rel="noopener noreferrer">Abrir o ' + esc(s.nome) + '</a></p>' : '<p class="mp">Cole o link do ' + esc(s.nome) + ' que você usa. Depois, este botão abre o sistema.</p>') +
        '<label class="campo"><div class="rot">Link do sistema</div><input id="sis_link" class="inp ' + (atual ? 'ok' : 'vazio') + '" type="url" placeholder="https://" value="' + esc(atual) + '"></label>' +
        '<p class="ct-mini">Guarde só o endereço. Nunca coloque usuário ou senha aqui.</p><div class="erro" id="sis_erro" role="alert" hidden></div>',
      botoes: [
        {
          txt: 'Salvar link',
          cls: 'verde',
          fn: () => {
            const ret = API.acoes.salvarSistema(r.id, s.v, document.getElementById('sis_link').value);
            if (!ret.ok) {
              const erro = document.getElementById('sis_erro');
              erro.textContent = ret.erro;
              erro.hidden = false;
              return false;
            }
            LS.toast('Link salvo.');
            LS.render();
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });

  // ---------- Meus corretores e Meus financiamentos (PDF v13, p. 23) ----------
  const tabela = (colunas, linhas, vazio) =>
    linhas.length
      ? '<div class="gpad"><div class="tabwrap"><table class="gadv"><thead><tr>' + colunas.map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div></div>'
      : '<div class="tc-vazio"><b>' + vazio + '</b></div>';
  const linkZap = c => '<a class="link" href="https://wa.me/55' + LS.dig(c.zap) + '" target="_blank" rel="noopener noreferrer">' + esc(c.zap) + '</a>';
  const semCorretor = 'Nenhum corretor relacionado a você ainda.';
  function telaCorretores() {
    const lista = API.corretoresDe(meu());
    return pagina(
      topoUsuario('Meus corretores', 'Início · Área de trabalho · Meus corretores', { ativo: 'area' }),
      colMain('<div class="card"><h2>Meus corretores</h2><p class="mp">Corretores que trabalham com você. Dados fictícios para teste.</p>' +
        tabela(['Corretor', 'Cidade', 'Zap'], lista.map(c => '<tr>' + UI.cel(esc(c.nome), esc(c.id)) + '<td>' + esc(c.cidade) + '</td><td>' + linkZap(c) + '</td></tr>'), semCorretor) +
        '</div>' + UI.voltarArea())
    );
  }
  function telaFinanciamentos() {
    const lista = API.financiamentosDe(meu());
    return pagina(
      topoUsuario('Meus financiamentos', 'Início · Área de trabalho · Meus financiamentos', { ativo: 'area' }),
      colMain('<div class="card"><h2>Meus financiamentos</h2><p class="mp">Registre cada financiamento com o corretor, o imóvel e suas observações.</p>' +
        '<p class="linha"><button type="button" class="btn azul" data-act="ir" data-v="meus-financiamentos/novo">+ Novo financiamento</button></p>' +
        tabela(['Financiamento', 'Corretor', 'Imóvel', 'Observações'], lista.map(x => '<tr>' + UI.cel(esc(x.id), 'Salvo em ' + esc(x.em)) + UI.cel(esc(x.corretor.nome), esc(x.corretor.id)) +
          UI.cel(esc(x.imovel.endereco || x.imovel.id), esc([x.imovel.id, x.imovel.bairro, x.imovel.cidade, x.imovel.valor].filter(Boolean).join(' · '))) + '<td>' + esc(x.observacoes || '—').replace(/\n/g, '<br>') + '</td></tr>'), 'Nenhum financiamento salvo ainda.') +
        '</div>' + UI.voltarArea())
    );
  }
  const opcao = (nome, v, rotulo) => '<td><input type="radio" name="' + nome + '" value="' + esc(v) + '" data-fin="' + nome + '" aria-label="' + esc(rotulo) + '"' + (mem.fin[nome] === v ? ' checked' : '') + '></td>';
  function telaNovoFinanciamento() {
    const bloco = (titulo, html) => '<section class="secao"><div class="sec-t">' + titulo + '</div>' + html + '</section>';
    const erro = mem.fin.erro ? '<div class="erro" role="alert">' + esc(mem.fin.erro) + '</div>' : '';
    return pagina(
      topoUsuario('Meus financiamentos', 'Início · Meus financiamentos · Novo', { ativo: 'area' }),
      colMain('<div class="card form"><div class="form-top"><div><h2>Novo financiamento</h2><p>Escolha o corretor e o imóvel e escreva suas observações.</p></div></div>' +
        bloco('1. SELECIONE O CORRETOR', tabela(['Escolher', 'Corretor', 'Cidade', 'Zap'], API.corretoresDe(meu()).map(c => '<tr>' + opcao('corretor', c.id, c.nome) + UI.cel(esc(c.nome), esc(c.id)) + '<td>' + esc(c.cidade) + '</td><td>' + linkZap(c) + '</td></tr>'), semCorretor)) +
        bloco('2. SELECIONE O IMÓVEL', tabela(['Escolher', 'Código', 'Endereço', 'Cidade e bairro', 'Valor'], D.IMOVEIS.map(x => '<tr>' + opcao('imovel', x.id, x.endereco) + '<td><b>' + esc(x.id) + '</b></td><td>' + esc(x.endereco) + '</td>' + UI.cel(esc(x.cidade), esc(x.bairro)) + '<td>' + esc(x.valor) + '</td></tr>'), 'Nenhum imóvel disponível.')) +
        bloco('3. SELECIONE A ANÁLISE DE CRÉDITO DO COMPRADOR', '<div class="aviso">Em construção. A lista das análises do comprador vai aparecer aqui.</div>') +
        bloco('4. OBSERVAÇÕES', '<label class="campo"><div class="rot">Escreva à vontade</div><textarea class="inp ' + (mem.fin.observacoes ? 'ok' : 'vazio') + '" rows="10" maxlength="1500" data-fin="observacoes">' + esc(mem.fin.observacoes || '') + '</textarea></label>') +
        erro +
        '<div class="rodape"><button type="button" class="btn contorno" data-act="ir" data-v="meus-financiamentos">← Voltar</button><button type="button" class="btn verde" data-act="fin-salvar">Salvar</button></div></div>')
    );
  }
  document.addEventListener('input', ev => {
    const campo = ev.target.dataset?.fin;
    if (campo) mem.fin[campo] = ev.target.value;
  });
  LS.acao('fin-salvar', () => {
    const ret = API.acoes.salvarFinanciamento(meu().id, mem.fin);
    if (!ret.ok) {
      mem.fin.erro = ret.erro;
      LS.render();
      document.querySelector('.form > .erro')?.scrollIntoView({ block: 'center' });
      return;
    }
    mem.fin = {};
    LS.toast('Financiamento ' + ret.codigo + ' salvo.');
    LS.ir('meus-financiamentos');
  });

  // ---------- consultas de SPC que a ADM enviou para este correspondente (22/12/2026) ----------
  const Q = API.consultas;
  const ORIGEM = { corretores: 'Corretor', locatarios: 'Locatário', compradores: 'Comprador', escreventes: 'Escrevente', despachantes: 'Despachante' };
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
          UI.fichaCadastro({
            codigo: r.id,
            titulo: 'Meus dados',
            texto: 'Seus dados são só para consulta. Para alterar alguma informação, fale com o suporte da Love Sale.',
            corpo: D.etapas
              .map((e, i) =>
                UI.resumoBloco({
                  i,
                  total: N,
                  titulo: e.titulo,
                  d: r.d,
                  editar: false,
                  campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && !['aceite', 'info'].includes(f.tipo))
                })
              )
              .join(''),
            atalhos: D.ATALHOS,
            etapas: D.etapas
          })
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
    R = novoRascunho({ email });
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
      R = atualizarRascunho(LS.preenchimento.rascunho('correspondentes', email) || novoRascunho({ email }));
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
    forma_atuacao: D.FORMAS[1],
    anos_profissao: '5 anos',
    cidade_moradia: 'Santos',
    cidades_atuacao: 'Santos, São Vicente, Guarujá',
    equipe: D.EQUIPES[0],
    cadastrar_conta: 'Sim',
    bancos_correspondencia: ['Caixa Econômica Federal', 'Itaú'],
    banco: '104 · Caixa Econômica Federal',
    agencia: '0451',
    numero_conta: '00012345-6',
    tipo_conta: 'Corrente',
    modalidades: ['SBPE', 'MCMV'],
    faixa_valor: D.FAIXAS.slice(0, 2)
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
        if (!C.visivel(f, d) || f.travado || f.tipo === 'info' || !C.precisaPreencher(f, d) || (f.req === false && !['certificado', ...D.CAMPOS_CONTA].includes(f.id))) continue;
        const cnpjLivre = () => {
          let k = 0;
          while (API.docUsado(LS.dig(API.cnpjTeste(52730000 + k)), meu()?.id)) k++;
          return API.cnpjTeste(52730000 + k);
        };
        let v = preencherExemplos[f.id];
        if (f.id === 'nome_completo') v = C.completarNome(d[f.id], v);
        if (f.id === 'telefone') v = API.whatsappTeste();
        if (f.id === 'cpf_cnpj') {
          let k = 0;
          do v = API.cpfTeste(987650000 + k++);
          while (API.docUsado(LS.dig(v), meu()?.id) && k < 500);
        }
        if (f.id === 'favorecido_nome') v = d.nome_completo;
        if (f.tipo === 'assessores') v = CC.completarAssessores(d);
        if (f.tipo === 'assinatura') {
          CC.aceitar(d);
          n++;
          continue;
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
                          ? cnpjLivre()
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
        LS.app.tela().id === 'conta-bancaria' ||
        LS.app.tela().id === 'correcao' ||
        ((!m || (m.status === 'corrigir' && r !== 'resumo')) && (/^cadastro\//.test(r) || r === 'resumo' || (!m && !!sessao().email && !r)))
      );
    },
    preencher,
    reiniciar() {
      const s = sessao();
      gravarSessao({});
      R = novoRascunho();
      salvarR();
      mem.fin = {};
      mem.contrato = [false, false, false];
      LS.ir('convite');
      if (s.reg) LS.toast('Cadastro reiniciado. O cadastro ' + s.reg + ' continua na visão de administrador.');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
