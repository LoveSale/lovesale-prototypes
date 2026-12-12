/* Starter · VISÃO DE ADMINISTRADOR do módulo (somente desenho e navegação).
   As regras ficam em lib/api/<modulo>.js (API.acoes, API.bloqueio, API.feito). Esta tela só chama a API.
   Grade única: as mesmas ações em todas as linhas, sem pulso e sem cinza (LS.ui.gbGrade).
   Rotas: #/<modulo> · /pendentes · /cadastrados · /recusados · /ficha/<SIGLA-0000> · /mensagens · /mensagens-padrao */
(() => {
  'use strict';

  const D = window.ExemploDados;
  const API = window.ApiExemplo;
  const A = API.acoes;
  const UI = LS.ui;
  const ADM = LS.adm;
  const C = LS.campos;
  const esc = LS.esc;
  const MOD = LS.modulos.obter('exemplo');
  const P = MOD.sigla.toLowerCase() + '-';        // prefixo das ações da ADM (todos os módulos dividem a página)
  const E = () => ADM.estado(MOD.codigo);
  const reg = id => API.obter(id);
  const ROTA_FICHA = new RegExp('^ficha\\/(' + MOD.sigla + '-\\d+)$');
  const selo = r => UI.selo(D.STATUS[r.status].txt, D.STATUS[r.status].cor);
  const msgsAdm = () => API.mensagens().filter(m => m.para === 'ADM');
  const shell = (resto, miolo, voltar) => ADM.shell({
    trilha: ADM.trilha(MOD, ...resto),
    voltar: voltar || { act: 'ir', v: MOD.codigo },
    miolo
  });

  // ---------- grade única ----------
  const FILTROS = [
    { v: 'todos', txt: 'Todos' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    if (!busca) return lista;
    const digitos = LS.dig(busca);
    return lista.filter(r => r.id.toLowerCase().includes(busca) ||
      r.d.nome_completo.toLowerCase().includes(busca) ||
      (digitos && LS.dig(r.d.cpf).includes(digitos)));
  };

  // Ações fixas, na ordem do fluxo. feito = azul médio; motivo = clique explica o bloqueio.
  const acoesLinha = (r, naFicha = false) => {
    const b = (ico, txt, acao, extra = {}) => ADM.gbGrade({ ico, txt, act: P + acao, id: r.id, ...extra });
    const voltar = r.status === D.ST.RECUSADO
      ? b('↩️', 'Reabrir', 'reabrir', { motivo: API.bloqueio.reabrir(r) })
      : b('⛔', 'Recusar', 'recusar', { motivo: API.bloqueio.recusar(r) });
    return (naFicha ? '' : b('📂', 'Abrir', 'abrir', { prim: true })) +
      b('💬', 'Zap', 'zap') +
      b('📑', 'Conferir docs', 'conferir', { motivo: API.feito.conferir(r) ? '' : API.bloqueio.conferir(r), feito: API.feito.conferir(r) }) +
      b('✅', 'Aprovar', 'aprovar', { motivo: API.feito.aprovar(r) ? '' : API.bloqueio.aprovar(r), feito: API.feito.aprovar(r) }) +
      b('✏️', 'Pedir ajuste', 'ajuste', { motivo: API.bloqueio.ajuste(r), feito: API.feito.ajuste(r) }) +
      voltar +
      b('🕘', 'Histórico', 'hist');
  };

  function grade(rota) {
    const todos = API.lista();
    const filtro = FILTROS.find(x => x.v === rota) || FILTROS[0];
    const abas = FILTROS.map(x => ({
      ...x,
      on: x.v === filtro.v,
      n: x.v === 'todos' ? todos.length : todos.filter(r => API.grupoCadastro(r) === x.v).length
    }));
    const doFiltro = todos.filter(r => filtro.v === 'todos' || API.grupoCadastro(r) === filtro.v);
    const linhas = filtrar(doFiltro).map(r => '<tr>' +
      ADM.codNome({ cod: r.id, nome: r.d.nome_completo, tel: LS.mascarar('tel', r.d.telefone), detalhe: esc(r.d.cidade + '/' + r.d.uf) }) +
      ADM.cel(esc(r.d.area_atuacao || '—'), esc(r.criado)) +
      '<td><button type="button" class="adv-status" data-act="' + P + 'status" data-id="' + esc(r.id) + '">' + selo(r) + '</button></td>' +
      '<td class="acoes">' + acoesLinha(r) + '</td></tr>');
    return shell([{ txt: filtro.v === 'todos' ? 'Todos os cadastros' : filtro.txt }], ADM.grade({
      titulo: MOD.nome,
      desc: 'Todos os cadastros no mesmo grid. Filtre por grupo ou busque por nome, código ou CPF.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código ou CPF',
      navegacao: '<div class="abas">' + abas.map(a => '<button class="' + (a.on ? 'on' : '') + '" data-act="ir" data-v="' +
        MOD.codigo + (a.v === 'todos' ? '' : '/' + a.v) + '">' + esc(a.txt) + ' <span>' + a.n + '</span></button>').join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + filtro.txt.toUpperCase() + ' (ADM)',
      colunas: ['Cadastro', 'Atuação', 'Status', 'Ações'],
      linhas
    }), rota ? { act: 'ir', v: MOD.codigo } : null);
  }

  // ---------- ficha ----------
  function ficha(r) {
    const d = r.d;
    const etapas = D.etapas.map(e => ({
      titulo: e.titulo,
      tag: ADM.tag(r.status === D.ST.AJUSTE ? 'Ajuste pedido' : 'Completa ✓', r.status === D.ST.AJUSTE ? 'erro' : 'ok'),
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(campo => C.visivel(campo, d)).map(campo => ({
          l: campo.l,
          v: ADM.valorFicha(campo, d),
          largo: (campo.span || 1) >= 2 || campo.tipo === 'aceite'
        }))
      }))
    }));
    const motivo = r.ajuste?.motivo || r.recusa?.motivo || '';
    return shell([{ txt: 'Ficha ' + r.id }], ADM.ficha({
      nome: d.nome_completo,
      linha: r.id + ' · ' + d.cidade + '/' + d.uf + (motivo ? ' · Motivo: ' + motivo : ''),
      selo: selo(r),
      acoes: acoesLinha(r, true),
      // Mostrar dados e Ver docs registram a consulta no histórico (LGPD). Sem arquivo real, o kit mostra a prévia fictícia.
      consulta: {
        api: API,
        id: r.id,
        documentos: c => (c.d.documento ? [{
          nome: 'Documento com foto',
          arquivo: c.d.documento,
          preparar: async () => ({ chave: 'documento', exemplo: true, previa: '' })
        }] : [])
      },
      prog: { passos: D.etapas.map(e => ({ nome: e.nome, estado: 'ok' })), pct: 100 },
      etapas,
      historico: r.hist
    }));
  }

  // ---------- lembrete nas mensagens da ADM (regra do kit) ----------
  const lembrete = () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r =>
    r.id + ' · ' + r.d.nome_completo + ': ' + (r.docsOk ? 'aprovar o cadastro' : 'conferir o documento com foto')));

  ADM.registrar({
    ...MOD,
    icone: 'pessoa',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: MOD.nome + ' · primeira página do módulo',
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return [P + 'grid', MOD.nome, grade('')];
      if (Object.hasOwn(ADM.gruposCadastro, rota)) return [P + 'grid', 'ADM · ' + ADM.gruposCadastro[rota].nome, grade(rota)];
      const f = ROTA_FICHA.exec(rota);
      if (f && reg(f[1])) return [P + 'ficha', 'ADM · Ficha', ficha(reg(f[1]))];
      if (rota === 'mensagens') {
        return [P + 'mensagens', 'ADM · ' + MOD.nome + ' · Mensagens',
          ADM.telaMensagens(MOD, msgsAdm(), ['CADASTRO', 'AVISOS'], () => API.marcarLidas(m => m.para === 'ADM'))];
      }
      if (rota === 'mensagens-padrao') {
        return [P + 'mensagens-padrao', 'ADM · ' + MOD.nome + ' · Mensagens padrão', shell([{ txt: 'Mensagens padrão' }],
          ADM.mensagensPadrao({
            itens: D.MENSAGENS,
            sel: E().msgPadrao,
            previa: m => ADM.previaMensagem(m.titulo, API.preencher(m.texto, { nome_completo: 'Camila Rezende Barros', codigo: MOD.sigla + '-0001' }), m.id)
          }))];
      }
      return null;
    }
  });

  // ---------- ações da ADM (cada uma chama a regra em API.acoes) ----------
  const concluir = (res, texto) => {
    LS.toast(res.ok ? texto : res.erro);
    if (res.ok) LS.render();
    return res.ok;
  };
  const pedirMotivo = (titulo, rotulo, sim, fn) => LS.modal({
    titulo,
    corpo: '<label class="campo"><div class="rot">' + esc(rotulo) + ' <span class="ast">*</span></div>' +
      '<textarea class="inp" id="adm-motivo" rows="3"></textarea></label>',
    botoes: [
      { txt: sim, cls: 'azul', fn: caixa => fn(caixa.querySelector('#adm-motivo').value.trim()) },
      { txt: 'Cancelar', cls: 'contorno' }
    ]
  });

  LS.acao(P + 'abrir', el => LS.ir(MOD.codigo + '/ficha/' + el.dataset.id));
  LS.acao(P + 'zap', el => {
    const r = reg(el.dataset.id);
    ADM.zap({ api: API, nome: r.d.nome_completo, cod: r.id, papel: MOD.nome, selo: selo(r), tel: r.d.telefone, email: r.d.email });
  });
  LS.acao(P + 'status', el => {
    const r = reg(el.dataset.id);
    const motivo = r.ajuste?.motivo || r.recusa?.motivo;
    LS.modal({
      titulo: D.STATUS[r.status].txt,
      corpo: '<p class="mp">' + esc(D.STATUS[r.status].desc) + '</p>' + (motivo ? '<p class="mp"><b>Motivo</b><br>' + esc(motivo) + '</p>' : '')
    });
  });
  LS.acao(P + 'conferir', el => {
    const r = reg(el.dataset.id);
    ADM.conferirDocs({
      api: API,
      id: r.id,
      nome: r.d.nome_completo,
      docs: [{ chave: 'documento', nome: 'Documento com foto', arquivo: r.d.documento, exemplo: true }],
      aoConcluir: resultado => {
        const erro = resultado.documento?.st === 'erro';
        if (erro) concluir(A.pedirAjuste(r.id, resultado.documento.motivo || 'Documento com foto recusado.'), 'Ajuste pedido ao usuário.');
        else concluir(A.conferirDocs(r.id), 'Documentos conferidos.');
      }
    });
  });
  LS.acao(P + 'aprovar', el => LS.confirmar({
    titulo: 'Aprovar cadastro',
    texto: 'Aprovar o cadastro ' + el.dataset.id + '? A pessoa recebe a mensagem de aprovação.',
    sim: 'Aprovar',
    cls: 'verde',
    fn: () => concluir(A.aprovar(el.dataset.id), 'Cadastro aprovado.')
  }));
  LS.acao(P + 'ajuste', el => pedirMotivo('Pedir ajuste', 'O que a pessoa precisa corrigir?', 'Pedir ajuste',
    motivo => concluir(A.pedirAjuste(el.dataset.id, motivo), 'Ajuste pedido ao usuário.')));
  LS.acao(P + 'recusar', el => pedirMotivo('Recusar cadastro', 'Motivo da recusa', 'Recusar',
    motivo => concluir(A.recusar(el.dataset.id, motivo), 'Cadastro recusado.')));
  LS.acao(P + 'reabrir', el => pedirMotivo('Reabrir cadastro', 'Motivo da reabertura', 'Reabrir',
    motivo => concluir(A.reabrir(el.dataset.id, motivo), 'Cadastro reaberto para nova análise.')));
  LS.acao(P + 'hist', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Histórico do cadastro · ' + r.id,
      corpo: '<ul class="hist">' + r.hist.map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>'
    });
  });
})();
