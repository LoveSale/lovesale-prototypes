/* Advogados · telas e fluxo do protótipo, montados só com peças do kit (LS.ui, LS.adm, LS.campos).
   Usuário: convite → criar conta → cadastro básico (etapa 1) → mensagem LS-0102 → coração LS-0113
     → perfil (etapas 2 a 8) → Concluir perfil → espera do perfil → (ADM libera) LS-0110 → ATIVO no Diretório Jurídico.
   O cadastro básico não espera aprovação da ADM: o advogado segue direto para o cadastro completo.
   Menu da conta: disponível desde o envio do básico. Meus dados: só consulta.
   A visão de administrador NÃO fica aqui: está em dashboard-adm/ (provisória). As regras ficam em lib/api/advogados.js. */
(() => {
  'use strict';
  const D = window.AdvogadosDados,
    V = window.ValidacaoAdvogados,
    API = window.ApiAdvogados;
  const UI = LS.ui,
    C = LS.campos,
    esc = LS.esc,
    st = API.st,
    ST = D.ST;
  const analiseBasico = 'A equipe Love Sale está conferindo seus dados e sua inscrição na OAB. Complete o seu perfil para seguir no cadastro.';
  const analiseContrato = 'Seu perfil e seus documentos foram aprovados. Enviamos o contrato de parceria; depois da assinatura, você entra no Diretório Jurídico.';
  const analisePerfil = 'A ADM está conferindo seu perfil e seus documentos. Após a aprovação, serão liberadas as funcionalidades do Diretório Jurídico.';
  const A = API.acoes;
  const MOD = LS.modulos.obter('advogados');
  const N = D.etapas.length,
    DOCS_I = N - 1;
  const selo = s => UI.selo(s, D.COR[s] || 'cinza');

  // ---------- estado ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const novoR = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = st.ler('rascunho', novoR());
  const salvarR = () => st.gravar('rascunho', R);
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { aba: {}, busca: '', erroConta: {}, erroLogin: '', msgPadrao: '' };
  const usado = (tipo, valor) => API.usado(tipo, valor, meu()?.id);
  const aprovado = r => !!r?.aprovado;
  const corrigirDocs = r => r?.status === ST.COMPLETO && !!r.falta;
  const corrigirBasico = r => !!r?.falta && [ST.NOVO, ST.VERIF, ST.OK, ST.APROV].includes(r.status);
  const emCorrecao = r => corrigirDocs(r) || corrigirBasico(r);
  // Ajuste da fase do básico: Básico e Profissional (OAB e comarcas saíram do básico unificado em 18/12/2026).
  const ETAPAS_BASICO = [0, 1];
  // Tela de Correção Focada (kit): documentos recusados na fase do perfil ou só a etapa 1 na fase do básico.
  const correcao = r => {
    const docs = corrigirDocs(r) ? API.acoes.docsComErro(r).map(campo => ({ campo, motivo: r.docs[campo.id].motivo })) : [];
    if (
      UI.prepararCorrecao(
        R,
        r,
        r.em + ' · ' + r.falta,
        docs.map(doc => doc.campo.id)
      )
    )
      salvarR();
    sincronizar(R.d);
    const etapas = corrigirBasico(r) ? ETAPAS_BASICO.map(i => ({ i, titulo: D.etapas[i].titulo, ok: V.completa(i, R.d, usado) })) : [];
    return { codigo: r.id, motivo: r.falta, d: R.d, original: r.d, total: N, salvas: R.salvas, docs, etapas };
  };
  // etapas que o advogado pode editar agora
  // Retomar o perfil: a etapa em que a pessoa parou; sem rascunho aberto (novo login), a primeira incompleta (Roberto, 22/12/2026).
  const etapaDoPerfil = r => {
    if (R.etapa > 0) return R.etapa;
    const falta = D.etapas.findIndex((_, k) => k > 0 && !V.completa(k, r.d, usado));
    return falta > 0 ? falta : N - 1;
  };
  const podeEditar = i => {
    const r = meu();
    if (!r) return i === 0;
    if (emCorrecao(r)) return corrigirBasico(r) && ETAPAS_BASICO.includes(i);
    if (!r.aprovado) return i === 0 && !!r.falta;
    if (r.status === ST.APROV) return i > 0;
    return false;
  };
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    // Rascunho antigo com "Todas..." e outras marcadas: fica só a exclusiva (as demais voltam desmarcadas).
    if (Array.isArray(d.especialidades) && d.especialidades.includes(D.ESPECIALIDADES[0])) d.especialidades = [D.ESPECIALIDADES[0]];
  };
  C.definir(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)));
  C.ligar(
    () => R.d,
    (id, redesenhar) => {
      if (id) delete R.erros[id];
      sincronizar(R.d);
      salvarR();
      const r = meu();
      // O salvamento automático do perfil não envia o cadastro: o envio só acontece no botão da etapa.
      if (r?.status === ST.APROV && !emCorrecao(r) && R.etapa > 0 && podeEditar(R.etapa))
        API.atualizar(r.id, x => {
          x.d = R.d;
          x.pct = Math.min(99, API.progresso(R.d));
        });
      if (redesenhar) LS.render();
    }
  );
  // Formação: as três especializações podem ser marcadas juntas; "Nenhuma" continua exclusiva.
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (!el || el.dataset?.f !== 'especializacao' || el.type !== 'checkbox' || !el.checked) return;
    const marcadas = Array.isArray(R.d.especializacao) ? R.d.especializacao : [];
    R.d.especializacao = el.dataset.v === 'Nenhuma' ? ['Nenhuma'] : marcadas.filter(v => v !== 'Nenhuma');
    delete R.erros.especializacao;
    salvarR();
    // O filtro de "Nenhuma" acontece depois do C.ligar: repete a sincronia com o valor final.
    const r = meu();
    if (r?.id && r.status === ST.APROV && !emCorrecao(r) && R.etapa > 0 && podeEditar(R.etapa))
      API.atualizar(r.id, x => {
        x.d = R.d;
        x.pct = Math.min(99, API.progresso(R.d));
      });
    LS.render();
  });

  // ---------- cabeçalho do usuário ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'advogado' && r && m.reg === r.id);
  const topoUsuario = (titulo, trilha, ativo = '') => {
    const r = meu(),
      lib = aprovado(r) && r.status !== ST.NAOREN;
    // Não lidas de Todas as Mensagens (inclui as do cadastro) + respostas novas do Suporte: sino do menu e do item Mensagens.
    const nl = r ? naoLidasTodas(r) : 0;
    const completo = r && [ST.COMPLETO, ST.CONTRATO, ST.ATIVO, ST.RENOV].includes(r.status) && !corrigirDocs(r);
    const conta = lib
      ? UI.menuConta({
          nome: r.d.nome,
          papel: 'Advogado parceiro · ' + r.id,
          avisos: nl + (completo ? 0 : 1),
          itens: [
            completo
              ? { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: ativo === 'meus-dados' }
              : {
                  act: 'ir',
                  extra: 'data-v="' + (corrigirDocs(r) ? 'correcao' : 'cadastro/' + D.etapas[1].slug) + '"',
                  icone: 'pessoa',
                  rotulo: 'Meu cadastro',
                  on: ativo === 'cad',
                  aviso: corrigirDocs(r)
                    ? 'A equipe pediu uma correção nos seus documentos.'
                    : 'Cadastro aprovado! Conclua o seu cadastro completando o perfil.'
                },
            UI.itemNotificacoes(nl, ativo, 'todas-mensagens')
          ]
        })
      : r
        ? UI.menuAcompanhamento({
            nome: r.d.nome,
            papel: 'Advogado parceiro · ' + r.id,
            naoLidas: nl,
            rota: ativo,
            area: !r.aprovado && !r.falta && r.status !== ST.REC
          })
        : '';
    return UI.topo({
      titulo,
      trilha,
      conta,
      nav: lib ? UI.navUsuario([{ act: 'ir', extra: ' data-v="area"', txt: 'Área de trabalho', on: ativo === 'area' }]) : ''
    });
  };
  const pagina = (topo, miolo) => '<div class="principal cheia">' + topo + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';

  // ================= TELAS DO USUÁRIO =================
  const telaUsuario = rota => {
    const s = sessao(),
      r = meu();
    if (!s.email) {
      // Entrada aberta pelo site ou por convite (?ref=CODIGO): só o código de quem convidou aparece (ROLES-E-INTEGRACOES §3).
      const ent = LS.convite.entrada('advogados', 'ADVOGADO PARCEIRO');
      if (rota === 'criar-conta')
        return [
          'criar-conta',
          'Criar conta',
          pagina(
            UI.topo({ titulo: 'Criar conta · Advogado parceiro', trilha: 'Rede Love Sale · Cadastro de advogados' }),
            UI.criarConta({
              tag: ent.tag,
              aviso: ent.aviso,
              email: s.conviteEmail || '',
              texto:
                'Faça parte da Rede Love Sale como <b>advogado parceiro</b>. Seu perfil vai aparecer no Diretório Jurídico, onde corretores da rede encontram advogados para os seus clientes.',
              erros: mem.erroConta
            })
          )
        ];
      if (rota === 'entrar')
        return [
          'entrar',
          'Entrar',
          pagina(UI.topo({ titulo: 'Entrar · Advogado parceiro', trilha: 'Rede Love Sale · Cadastro de advogados' }), UI.entrar({ erro: mem.erroLogin }))
        ];
      return [
        'convite',
        'Convite',
        pagina(
          UI.topo({ titulo: ent.topo, trilha: 'Rede Love Sale · Advogados parceiros' }),
          UI.boasVindas({
            tag: ent.tag,
            titulo: ent.titulo,
            texto: 'Ficamos muito felizes em ter você na <b>Rede Love Sale</b>. Crie a sua conta para começar o cadastro: leva poucos minutos.' + ent.selo,
            passos: [
              ['Crie sua conta', 'cadastro básico com seus dados e OAB'],
              ['A equipe confere', 'resposta em até 24 horas'],
              ['Complete o perfil', 'e entre no Diretório Jurídico']
            ],
            entrar: 'Se você já é um advogado parceiro Love Sale,'
          })
        )
      ];
    }
    // O antigo "Minhas mensagens" foi apagado: links antigos para #/mensagens abrem Todas as Mensagens.
    if (r && ['mensagens', 'todas-mensagens'].includes(rota)) return ['todas-mensagens', 'Todas as mensagens', telaTodasMensagens(r)];
    if (r && rota === 'suporte') return ['suporte', 'Suporte', telaSuporte(r)];
    if (r && rota === 'ver-cadastro') return ['ver-cadastro', 'Meu cadastro', telaVerCadastro(r)];
    if (r && r.status === ST.REC) return ['recusado', 'Cadastro recusado', telaRecusado(r)];
    if (r && !r.aprovado && !r.falta) {
      if (!rota || rota === 'area') return ['area', 'Área de trabalho', telaArea(r)];
      return ['enviado', 'Cadastro enviado', telaEspera(r, false)];
    }
    // Perfil enviado ou contrato aguardando assinatura: o advogado acompanha pela Área de trabalho.
    if ([ST.COMPLETO, ST.CONTRATO].includes(r?.status) && !r.falta) {
      if (rota === 'meus-dados') return ['meus-dados', 'Meus dados', telaMeusDados(r)];
      if (rota === 'area') return ['area', 'Área de trabalho', telaArea(r)];
      return ['perfil-enviado', 'Perfil enviado', telaEspera(r, true)];
    }
    if (r && [ST.ATIVO, ST.RENOV, ST.NAOREN].includes(r.status)) {
      if (rota === 'meus-dados') return ['meus-dados', 'Meus dados', telaMeusDados(r)];
      return ['area', 'Área de trabalho', telaArea(r)];
    }
    if (r?.aprovado && rota === 'area') return ['area', 'Área de trabalho', telaArea(r)];
    if (r?.aprovado && !emCorrecao(r) && rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumoPerfil(r)];
    if (emCorrecao(r)) {
      const cfg = correcao(r);
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaCorrecao(r, UI.correcaoResumo({ codigo: r.id, blocos: blocosResumo(r) }))];
      const editandoBasico = corrigirBasico(r) && ETAPAS_BASICO.some(i => rota === 'cadastro/' + D.etapas[i].slug);
      if (!editandoBasico) return ['correcao', 'Corrigir cadastro', telaCorrecao(r, UI.correcaoFocada(cfg))];
    }
    const m = /^cadastro\/(.+)$/.exec(rota);
    let i = m ? D.etapas.findIndex(e => e.slug === m[1]) : -1;
    if (i < 0) i = r && r.aprovado ? etapaDoPerfil(r) : 0;
    R.etapa = i;
    return ['cadastro-' + D.etapas[i].slug, 'Cadastro · ' + D.etapas[i].nome, telaEtapa()];
  };

  const telaCorrecao = (r, html) => pagina(topoUsuario('Corrigir cadastro', 'Início · Correção solicitada', r.aprovado ? 'cad' : ''), colMain(html));
  // Resumo consultado durante a correção: só o básico enquanto o perfil não foi liberado.
  const blocosResumo = r =>
    D.etapas
      .slice(0, r.aprovado ? N : 1)
      .map((e, i) =>
        UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo,
          d: R.d,
          ok: V.completa(i, R.d, usado),
          editar: false,
          campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, R.d) && f.tipo !== 'info')
        })
      )
      .join('');

  // Documentos: um por linha, no mesmo padrão de anexo do cadastro de Lojas Comerciais.
  // Os botões auxiliares são type="button" e usam as ações do kit, que nunca enviam o cadastro.
  function corpoDocumentos() {
    const secao = D.etapas[DOCS_I].secoes[0],
      campos = secao.campos.filter(f => C.visivel(f, R.d));
    const linhas = campos.map(f => {
      const nome = R.d[f.id],
        erro = R.erros[f.id];
      return '<div class="fot-doc-item' + (erro ? ' tem-erro' : '') + '">' +
        '<div><b>📎 ' + esc(f.l) + (C.obrig(f) ? ' <span class="ast">*</span>' : '') + '</b>' +
        '<small>' + (nome ? '📄 ' + esc(nome) : 'Nenhum arquivo') + '</small>' +
        (erro ? '<div class="erro">' + esc(erro) + '</div>' : '') +
        '</div>' +
        '<div class="fot-doc-acoes">' +
        '<span class="fot-doc-status' + (nome ? '' : ' pendente') + '">' + (nome ? '✓ Anexado' : 'Pendente') + '</span>' +
        (nome
          ? '<button type="button" class="btn contorno mini" data-act="up-ver" data-f="' + f.id + '">👁 Ver</button>' +
            '<button type="button" class="btn contorno mini" data-act="up-remover" data-f="' + f.id + '">Remover</button>'
          : '') +
        '<button type="button" class="btn azul mini" data-act="up-anexar" data-f="' + f.id + '">📎 Anexar</button>' +
        (f.camera ? '<button type="button" class="btn contorno mini" data-act="up-fotografar" data-f="' + f.id + '">📷 Fotografar</button>' : '') +
        '</div></div>';
    }).join('');
    return '<section class="secao"><div class="sec-t">' + esc(secao.titulo) + '</div>' +
      '<div class="fot-doc-lista">' + linhas + '</div></section>';
  }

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
    const bloqMsg = 'Esta etapa fica liberada depois de concluir o cadastro básico.';
    const estados = D.etapas.map((x, k) => {
      if (!aprovado(r) && k > 0) return { nome: x.nome, estado: 'bloq', msg: bloqMsg };
      if (k === i) return { nome: x.nome, estado: 'atual' };
      return { nome: x.nome, estado: (k === 0 && aprovado(r)) || V.completa(k, R.d, usado) ? 'ok' : '' };
    });
    const status = r
      ? UI.statusbox(r.falta ? 'CORREÇÃO SOLICITADA' : r.status, r.falta ? 'vermelho' : D.COR[r.status], r.falta ? 'A equipe pediu: ' + r.falta : '')
      : '';
    let corpo,
      rodape = null;
    if (!podeEditar(i)) {
      // etapa só para consulta (básico aprovado): mostra o resumo, sem editar
      corpo =
        '<div class="aviso">Esta etapa já foi enviada e fica só para consulta. Para alterar, fale com o suporte da Love Sale.</div>' +
        UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo,
          d: R.d,
          editar: false,
          campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, R.d) && f.tipo !== 'info')
        });
      rodape =
        '<div class="rodape"><span class="salvo"></span><div class="linha">' +
        (podeEditar(1) ? '<button class="btn verm" data-act="ir" data-v="cadastro/' + D.etapas[1].slug + '">Continuar o perfil →</button>' : '') +
        '</div></div>';
    } else if (e.slug === 'documentos') {
      corpo = corpoDocumentos();
    } else {
      corpo = C.secoesVisiveis(e.secoes, R.d)
        .map((sc, k) => {
          const html = C.secao(sc, R.d, R.erros);
          // Especialidades: mais folga vertical entre as opções da grade.
          return e.slug === 'especialidades' && k === 0 ? '<div class="adv-espacar">' + html + '</div>' : html;
        })
        .join('');
    }
    const ultimo = i === DOCS_I;
    const avancar = emCorrecao(r) && !corrigirDocs(r)
      ? 'Salvar e voltar à correção'
      : !aprovado(r)
        ? (r ? 'Salvar e voltar à correção' : 'ENVIAR CADASTRO')
        : R.voltaResumo
          ? 'Salvar e voltar ao resumo'
          : ultimo
            ? 'Continuar para o resumo →'
            : 'Salvar e continuar →';
    const form = rodape
      ? '<div class="card form"><div class="form-top"><div><h2>' +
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
        corpo +
        rodape +
        '</div>'
      : UI.formEtapa({
          n: i + 1,
          total: N,
          titulo: e.titulo,
          sub: e.sub,
          nErros: Object.keys(R.erros).length,
          voltar: emCorrecao(r) || (i > 1 && r?.status === ST.APROV),
          avancar,
          corpo
        });
    const progresso = UI.progresso({
      etapas: estados,
      atual: i,
      pct: Math.min(99, API.progresso(R.d)),
      legendaBloqueio: aprovado(r) ? '' : 'liberada depois de concluir o cadastro básico'
    });
    return pagina(topoUsuario('Cadastro de Advogado Parceiro', 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + N, 'cad'), colMain(progresso + status + form));
  }
  LS.acao('etapa', el => {
    R.etapa = +el.dataset.i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[R.etapa].slug);
  });
  LS.acao('voltar-etapa', () => {
    if (emCorrecao(meu())) return LS.ir('correcao');
    if (R.etapa > 1) {
      R.etapa--;
      R.erros = {};
      salvarR();
      LS.ir('cadastro/' + D.etapas[R.etapa].slug);
    }
  });
  LS.acao('ver-termo', () => LS.termos.abrir('advogados', 'parceria'));
  LS.acao('avancar', async (el) => {
    // Só o botão da própria etapa avança o cadastro; pop-ups de anexo nunca disparam o envio.
    const modal = document.getElementById('modal');
    if (!el || el.dataset.act !== 'avancar' || (modal && !modal.hidden)) return;
    if (!podeEditar(R.etapa)) return;
    sincronizar(R.d);
    const r = meu();
    R.erros = V.etapa(R.etapa, R.d, usado);
    if (R.etapa === 0) Object.assign(R.erros, LS.sincroniaCadastros?.disponivel()
      ? await API.verificarContato(R.d, meu()?.id)
      : API.errosContato(R.d, meu()?.id));
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (emCorrecao(r)) {
      UI.marcarCorrecao(R, R.etapa);
      salvarR();
      return LS.ir('correcao');
    }
    if (R.etapa === 0) return enviarBasico();
    if (R.voltaResumo) {
      R.voltaResumo = false;
      salvarR();
      return LS.ir('resumo');
    }
    if (R.etapa < DOCS_I) {
      R.etapa++;
      salvarR();
      LS.ir('cadastro/' + D.etapas[R.etapa].slug);
      return;
    }
    LS.ir('resumo');
  });
  // Resumo completo antes do envio do perfil (mesmo padrão dos demais cadastros + balão guia à esquerda).
  function telaResumoPerfil(r) {
    if (r && (LS.vazio(R.d) || R.reg !== r.id)) {
      R.d = JSON.parse(JSON.stringify(r.d));
      R.reg = r.id;
      salvarR();
    }
    sincronizar(R.d);
    const estados = D.etapas.map((x, k) => ({
      nome: x.nome,
      estado: k === 0 || V.completa(k, R.d, usado) ? 'ok' : ''
    }));
    const completos = D.etapas.every((_, k) => k === 0 || V.completa(k, R.d, usado));
    const blocos = D.etapas
      .map((e, i) =>
        UI.resumoBloco({
          i,
          total: N,
          titulo: e.titulo,
          d: R.d,
          ok: i === 0 || V.completa(i, R.d, usado),
          editar: i > 0,
          campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, R.d) && f.tipo !== 'info')
        })
      )
      .join('');
    const progresso = UI.progresso({
      etapas: estados,
      atual: N - 1,
      pct: Math.min(99, API.progresso(R.d))
    });
    const bloqueio = completos ? '' : ' disabled title="Complete todas as etapas para enviar"';
    const corpo =
      '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
      '<p>Confira tudo. Se precisar, clique em EDITAR no bloco que quer mudar.</p></div><span class="pill">Resumo</span></div>' +
      UI.guiaResumo({ botao: 'ENVIAR CADASTRO' }) +
      UI.concluirTopo({ act: 'enviar-resumo', bloqueio }) +
      blocos +
      '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha">' +
      '<button type="button" class="btn contorno" data-act="rs-editar" data-i="' + DOCS_I + '">← Voltar</button>' +
      '<button type="button" class="btn verm grande rs-enviar" data-act="enviar-resumo"' +
      bloqueio +
      '>ENVIAR CADASTRO</button></div></div></div>';
    return pagina(topoUsuario('Cadastro de Advogado Parceiro', 'Início · Cadastro · Resumo', 'cad'), colMain(progresso + corpo));
  }
  LS.acao('rs-editar', el => {
    const i = Math.max(1, +el.dataset.i || 1);
    R.etapa = i;
    R.voltaResumo = true;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  });
  LS.acao('enviar-resumo', () => {
    const r = meu();
    if (!r || !aprovado(r)) return;
    sincronizar(R.d);
    const falta = D.etapas.findIndex((_, k) => k > 0 && !V.completa(k, R.d, usado));
    if (falta > 0) {
      R.etapa = falta;
      R.voltaResumo = true;
      R.erros = V.etapa(falta, R.d, usado);
      salvarR();
      LS.ir('cadastro/' + D.etapas[falta].slug);
      LS.toast('Falta completar a etapa ' + (falta + 1) + ' · ' + D.etapas[falta].nome + '.');
      return;
    }
    concluirPerfil(r, 'Concluir perfil');
  });
  function concluirPerfil(r, acao) {
    const executar = () => {
      const m = API.acoes.concluirPerfil(r.id, R.d);
      if (m?.erro) {
        LS.toast(m.erro);
        return false;
      }
      UI.abrirAreaCadastro({ nome: r.d.nome, codigo: r.id, avisoTexto: analisePerfil });
      return true;
    };
    if (!emCorrecao(r)) {
      executar();
      return;
    }
    LS.confirmar({
      titulo: acao,
      texto: 'Enviar os documentos para a conferência da equipe Love Sale?',
      sim: acao,
      cls: 'verm',
      fn: executar
    });
  }
  LS.acao('cf-etapa', el => LS.ir('cadastro/' + D.etapas[+el.dataset.i || 0].slug));
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (!emCorrecao(r) || UI.correcaoPendencias(correcao(r)).length) return;
    if (corrigirBasico(r)) enviarBasico();
    else concluirPerfil(r, 'Reenviar cadastro');
  });
  // Fim do cadastro básico: mensagem de recebimento, mensagem do coração e já abre o cadastro completo.
  function concluirBasico(registro) {
    const msg = msgsUsuario(registro).find(m => m.cod === 'LS-0102');
    const irPerfil = () => {
      R.etapa = 1;
      salvarR();
      LS.ir('cadastro/' + D.etapas[1].slug);
    };
    const coracao = () => {
      if (registro.coracaoVisto) {
        irPerfil();
        return;
      }
      API.atualizar(registro.id, x => {
        x.coracaoVisto = true;
      });
      const c = D.MENSAGENS.find(x => x.id === 'LS-0113');
      UI.coracao({ titulo: c.titulo, texto: c.texto, codigo: c.id, depois: irPerfil });
    };
    if (msg) mostrarMsg(msg, coracao);
    else coracao();
  }
  function enviarBasico() {
    const r = meu();
    const executar = () => {
      const resultado = r ? API.acoes.reenviarBasico(r.id, R.d) : API.acoes.enviarBasico(R.d);
      if (resultado?.erro) {
        LS.toast(resultado.erro);
        return false;
      }
      if (!r) {
        gravarSessao({ ...sessao(), reg: resultado });
        R.reg = resultado;
        salvarR();
      }
      const registro = meu();
      if (r) LS.toast('Cadastro básico reenviado.');
      concluirBasico(registro);
      return true;
    };
    if (!r) {
      executar();
      return;
    }
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro básico corrigido? Depois de salvar, você segue para o preenchimento do seu perfil.',
      sim: 'Enviar',
      cls: 'verm',
      fn: executar
    });
  }

  function telaEspera(r, perfil) {
    const nome = LS.primeiroNome(r.d.nome);
    return pagina(
      topoUsuario(perfil ? 'Perfil enviado' : 'Cadastro enviado', 'Início · Aguardando análise', 'acompanhar'),
      perfil
        ? UI.espera({
            nome,
            codigo: r.id,
            etiqueta: 'PERFIL ENVIADO',
            titulo: 'Obrigado por completar seu perfil!',
            texto: 'recebemos seu perfil completo e seus documentos. Nossa equipe Love Sale vai conferir as informações enviadas.',
            status: 'AGUARDANDO LIBERAÇÃO DO PERFIL',
            avisoTexto: 'Você será notificado assim que a equipe concluir a análise. Você pode voltar mais tarde usando seu e-mail e senha.',
            acoesHTML: '<button class="btn azul grande" data-act="ir" data-v="area">Ir para a Área de trabalho</button>'
          })
        : UI.espera({
            nome,
            codigo: r.id,
            texto: 'recebemos seu cadastro com sucesso. Nossa equipe Love Sale vai conferir as informações enviadas.',
            status: 'AGUARDANDO APROVAÇÃO',
            avisoTexto:
              'Você será notificado assim que a equipe concluir a análise. A resposta é prevista em até 24 horas. Você pode voltar mais tarde usando seu e-mail e senha.'
          })
    );
  }
  function telaRecusado(r) {
    return pagina(
      topoUsuario('Cadastro de Advogado Parceiro', 'Início · Cadastro recusado'),
      UI.espera({
        nome: LS.primeiroNome(r.d.nome),
        codigo: r.id,
        alerta: true,
        etiqueta: 'CADASTRO NÃO APROVADO',
        titulo: 'Sobre o seu cadastro',
        texto: 'neste momento não conseguimos aprovar seu cadastro na Rede Love Sale. Motivo: ' + esc(r.motivo || 'veja a mensagem enviada.'),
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
    let aviso = '';
    if (!r.aprovado) {
      aviso = UI.cadastroEmAnalise({
        codigo: r.id,
        texto: analiseBasico
      });
    } else if (r.status === ST.COMPLETO && !r.falta) {
      aviso = UI.cadastroEmAnalise({ codigo: r.id, texto: analisePerfil });
    } else if (r.status === ST.CONTRATO) {
      aviso = UI.cadastroEmAnalise({ codigo: r.id, texto: analiseContrato });
    } else if (r.status === ST.APROV && !r.falta) {
      aviso = '<div class="card form"><button class="btn azul" data-act="ir" data-v="cadastro/' + D.etapas[etapaDoPerfil(r)].slug + '">Completar meu cadastro</button></div>';
    }
    return pagina(
      topoUsuario('Área de trabalho · Advogado', 'Início · Área de trabalho', 'area'),
      UI.areaTrabalho({
        usuario: r.d.nome || r.d.email,
        cargo: 'Advogado parceiro',
        aviso,
        cadastro: !r.aprovado || [ST.COMPLETO, ST.CONTRATO].includes(r.status) ? 'acompanhar' : 'meus-dados',
        rotulo: !r.aprovado || [ST.COMPLETO, ST.CONTRATO].includes(r.status) ? 'Acompanhar cadastro' : 'Meus dados',
        antes: TM.oculto ? [] : [cardTodas(r)],
        mensagens: false,
        conteudo: UI.statusbox(r.status, D.COR[r.status])
      })
    );
  }
  // Ver cadastro: a ficha enviada, só para consulta, enquanto o cadastro não foi aprovado.
  function telaVerCadastro(r) {
    return pagina(
      topoUsuario('Meu cadastro', 'Início · Área de trabalho · Meu cadastro', 'area'),
      colMain(UI.statusbox(r.status, D.COR[r.status]) + UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(D.etapas, r.d) }))
    );
  }
  function telaMeusDados(r) {
    return pagina(
      topoUsuario('Meus dados', 'Início · Meus dados', 'meus-dados'),
      colMain(
        UI.statusbox(r.status, D.COR[r.status], r.venc ? 'Parceria válida até ' + r.venc + '.' : '') +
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
                campos: e.secoes.flatMap(s => s.campos).filter(f => C.visivel(f, r.d) && f.tipo !== 'info')
              })
            )
            .join('') +
          '</div>' +
          UI.voltarArea()
      )
    );
  }
  // ---------- TODAS AS MENSAGENS (job v3, fase 1: só Advogados) ----------
  // Mensagens, termos e contratos do advogado num grid só (kit: UI.todasMensagens; regras: lib/api/todas-mensagens.js).
  // As mensagens do cadastro (LS-01xx) também entram, sem duplicar. Cada advogado só vê as próprias (LGPD).
  const TM = window.ApiTodasMensagens;
  const cardTodas = r => {
    TM.importar('advogados', r.id, msgsUsuario(r));
    return ['todas-mensagens', 'TODAS AS MENSAGENS', '📨', TM.naoLidas('advogados', r.id)];
  };
  const naoLidasTodas = r => {
    TM.importar('advogados', r.id, msgsUsuario(r));
    return TM.naoLidas('advogados', r.id) + (window.ApiSuporteArea?.naoLidas('advogados', r.id) || 0);
  };
  function telaTodasMensagens(r) {
    TM.importar('advogados', r.id, msgsUsuario(r));
    TM.registrarAcessoUsuario('advogados', r.id);
    return pagina(
      topoUsuario('Todas as mensagens', 'Início · Área de trabalho · Todas as mensagens', 'area'),
      UI.todasMensagens({ papel: 'advogados', reg: r.id, usuario: r.d.nome || r.d.email, voltar: { act: 'ir', v: 'area' } })
    );
  }
  // Suporte dentro da área de trabalho (botão SUPORTE de Todas as mensagens): fluxo em passos na tela, sem pop-up de opções.
  function telaSuporte(r) {
    return pagina(
      topoUsuario('Suporte', 'Início · Área de trabalho · Suporte', 'area'),
      UI.suporteArea({ papel: 'advogados', reg: r.id, usuario: r.d.nome || r.d.email, voltar: { act: 'ir', v: 'todas-mensagens' } })
    );
  }
  LS.acao('voltar', () => LS.ir(''));
  const mostrarMsg = (m, depois) => m && UI.mensagemCadastro({ titulo: m.titulo, texto: m.texto, destaque: m.destaque, codigo: m.cod, depois });

  // Mensagem do coração (uma vez): quem já preenche o perfil segue direto para o cadastro completo.
  function boasVindas() {
    const r = meu();
    if (!r?.aprovado || r.falta || r.coracaoVisto || r.status !== ST.APROV || ['mensagens', 'todas-mensagens'].includes(LS.rota())) return;
    const m106 = msgsUsuario(r).find(m => m.cod === 'LS-0106' && !m.lida);
    API.atualizar(r.id, x => {
      x.coracaoVisto = true;
    });
    const c = D.MENSAGENS.find(x => x.id === 'LS-0113');
    const irPerfil = () => {
      R.etapa = 1;
      salvarR();
      LS.ir('cadastro/' + D.etapas[1].slug);
    };
    const coracao = () => UI.coracao({ titulo: c.titulo, texto: c.texto, codigo: c.id, depois: irPerfil });
    if (m106) mostrarMsg(m106, coracao);
    else coracao();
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
    LS.convite.aplicar(R.d, 'advogados', 'origem');
    salvarR();
    const m = API.registrarMensagem({
      cod: 'LS-0101',
      tag: 'AVISOS',
      ...(({ titulo, texto, destaque }) => ({ titulo, texto, destaque }))(D.MENSAGENS[0]),
      para: 'advogado',
      reg: ''
    });
    LS.ir('cadastro/basico', () => mostrarMsg(m));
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
    gravarSessao({ email, reg: reg?.id });
    R = novoR();
    salvarR();
    const emAnalise = reg && !reg.falta && reg.status !== ST.REC && (!reg.aprovado || [ST.COMPLETO, ST.CONTRATO].includes(reg.status));
    LS.ir(emAnalise ? 'area' : '', boasVindas);
  });
  LS.acao('sair', () => {
    gravarSessao({});
    R = novoR();
    salvarR();
    LS.ir('convite');
  });
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Cadastro de advogados parceiros · primeira página do módulo', secoes: D.TUTORIAL }));

  // ---------- atalhos de teste ----------
  const EX = {
    nome: 'Advogado de Teste',
    data_nascimento: '14/03/1988',
    celular: '(13) 90000-0001',
    estado: 'SP',
    cidade: 'Santos',
    oab_uf: 'SP',
    comarcas: ['Santos', 'São Vicente'],
    origem: 'Instagram',
    forma_atuacao: 'Advogado autônomo',
    tempo_oab: '6',
    modo_atendimento: 'Online e presencial',
    graduacao_instituicao: 'Instituição de exemplo',
    graduacao_ano: '2014',
    especializacao: ['Pós-graduação'],
    especialidades: ['Usucapião', 'Ação de despejo'],
    forma_cobranca: 'Honorários de exemplo, conforme tabela da OAB.',
    prazo_resposta: '24 horas',
    dias_atendimento: ['Segunda', 'Terça', 'Quarta'],
    canais: ['WhatsApp', 'E-mail']
  };
  async function preencher() {
    const rota = LS.rota();
    if (rota === 'criar-conta') {
      const n = [
        ['c_email', 'teste-advogados-' + Date.now() + '@example.invalid'],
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
    if (!podeEditar(R.etapa)) {
      LS.toast('Esta etapa não está aberta para edição.');
      return;
    }
    const d = R.d;
    let n = 0;
    for (let volta = 0; volta < 3; volta++)
      for (const f of V.campos(R.etapa)) {
        if (!C.visivel(f, d) || f.travado || f.tipo === 'info' || !C.precisaPreencher(f, d) || f.req === false) continue;
        let v = EX[f.id];
        if (f.id === 'nome') v = C.completarNome(d[f.id], v);
        if (f.id === 'celular') v = API.whatsappTeste();
        if (f.id === 'cpf') {
          let k = 0;
          do {
            v = LS.cpfTeste(987650000 + k++);
          } while (usado('cpf', LS.dig(v)) && k < 500);
        }
        if (f.id === 'oab_numero') v = API.oabTeste(meu()?.id);
        if (f.tipo === 'upload') {
          v = API.arquivosExemplo[f.id];
          (d.anexos ||= {})[f.id] = 'exemplo';
        }
        if (v === undefined) v = C.valorPadrao(f, d);
        d[f.id] = v;
        n++;
      }
    sincronizar(d);
    R.erros = {};
    salvarR();
    const r = meu();
    if (r?.status === ST.APROV)
      API.atualizar(r.id, x => {
        x.d = d;
        x.pct = Math.min(99, API.progresso(d));
      });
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
      return r === 'criar-conta' || LS.app.tela().id === 'correcao' || (!!sessao().email && (/^cadastro\//.test(r) || r === '') && podeEditar(R.etapa));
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
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, depois: boasVindas, naArea: true });
  document.addEventListener('DOMContentLoaded', () => {
    LS.render();
    boasVindas();
  });
})();
