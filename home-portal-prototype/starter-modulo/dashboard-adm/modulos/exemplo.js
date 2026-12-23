/* Starter · VISÃO DE ADMINISTRADOR do módulo (somente desenho e navegação).
   As regras ficam em lib/api/<modulo>.js (API.acoes, API.bloqueio, API.feito). Esta tela só chama a API.
   Grade única: as mesmas ações em todas as linhas, sem pulso e sem cinza (LS.ui.gbGrade).
   Conferir docs fica só na ficha. Quem ainda preenche aparece em Preenchendo (ADM.preenchendo).
   Rotas: #/<modulo> · /preenchendo · /pendentes · /cadastrados · /recusados · /ficha/<SIGLA-0000> · /mensagens-padrao */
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
  const shell = (resto, miolo, voltar) => ADM.shell({
    trilha: ADM.trilha(MOD, ...resto),
    voltar: voltar || { act: 'ir', v: MOD.codigo },
    miolo
  });

  // ---------- grade única ----------
  const FILTROS = [
    { v: 'todos', txt: 'Todos' },
    { v: 'preenchendo', txt: 'Preenchendo' },
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' }
  ];
  const COLUNAS = ['Cadastro', 'Atuação', 'Status', 'Ações'];
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    if (!busca) return lista;
    const digitos = LS.dig(busca);
    return lista.filter(r => r.id.toLowerCase().includes(busca) ||
      r.d.nome_completo.toLowerCase().includes(busca) ||
      (digitos && LS.dig(r.d.cpf).includes(digitos)));
  };

  // Ações fixas, na ordem do fluxo. feito e motivo vêm da API; motivo: o clique explica o bloqueio.
  const acoesLinha = (r, naFicha = false) => {
    const b = (ico, txt, acao, prim = false) => {
      const feito = !!API.feito[acao]?.(r);
      const motivo = feito ? '' : API.bloqueio[acao]?.(r) || '';
      return ADM.gbGrade({ ico, txt, act: P + acao, id: r.id, prim, feito, motivo });
    };
    const encerrar = r.status === D.ST.RECUSADO ? b('↩️', 'Reabrir', 'reabrir') : b('⛔', 'Recusar', 'recusar');
    return (naFicha ? '' : b('📂', 'Abrir', 'abrir', true)) +
      b('💬', 'Zap', 'zap') +
      (naFicha ? b('📑', 'Conferir docs', 'conferir') : '') +
      b('✅', 'Aprovar', 'aprovar') +
      b('✏️', 'Pedir ajuste', 'ajuste') +
      encerrar +
      b('🕘', 'Histórico', 'hist');
  };

  function grade(rota) {
    const todos = API.lista();
    const filtro = FILTROS.find(x => x.v === rota) || FILTROS[0];
    const andamento = ADM.preenchendo(MOD.codigo, { busca: E().busca, colunas: COLUNAS.length });
    const quantos = {
      todos: todos.length + andamento.n,
      preenchendo: andamento.n
    };
    const abas = FILTROS.map(x => ({
      ...x,
      on: x.v === filtro.v,
      n: quantos[x.v] ?? todos.filter(r => API.grupoCadastro(r) === x.v).length
    }));
    const doFiltro = todos.filter(r => filtro.v === 'todos' || API.grupoCadastro(r) === filtro.v);
    const ordenados = ADM.ordenarCadastros(doFiltro, { grupo: API.grupoCadastro });
    const linhas = filtrar(ordenados).map(r => '<tr>' +
      ADM.codNome({ cod: r.id, nome: r.d.nome_completo, tel: LS.mascarar('tel', r.d.whatsapp), detalhe: esc(r.d.cidade + '/' + r.d.uf) }) +
      ADM.cel(esc(r.d.area_atuacao || '—'), esc(r.criado)) +
      '<td><button type="button" class="adv-status" data-act="' + P + 'status" data-id="' + esc(r.id) + '">' + selo(r) + '</button></td>' +
      '<td class="acoes">' + acoesLinha(r) + '</td></tr>');
    if (['todos', 'preenchendo'].includes(filtro.v)) linhas.push(...andamento.linhas);
    return shell([{ txt: filtro.v === 'todos' ? 'Todos os cadastros' : filtro.txt }], ADM.grade({
      titulo: MOD.nome,
      desc: 'Todos os cadastros no mesmo grid. Filtre por grupo ou busque por nome, código ou CPF.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código ou CPF',
      navegacao: '<div class="abas">' + abas.map(a => '<button class="' + (a.on ? 'on' : '') + '" data-act="ir" data-v="' +
        MOD.codigo + (a.v === 'todos' ? '' : '/' + a.v) + '">' + esc(a.txt) + ' <span>' + a.n + '</span></button>').join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + filtro.txt.toUpperCase() + ' (ADM)',
      colunas: COLUNAS,
      linhas
    }), rota ? { act: 'ir', v: MOD.codigo } : null);
  }

  // ---------- ficha ----------
  function ficha(r) {
    const d = r.d;
    const pedida = i => r.status === D.ST.AJUSTE && r.ajuste.etapas.includes(i);
    const etapas = D.etapas.map((e, i) => ({
      titulo: e.titulo,
      tag: pedida(i) ? ADM.tag('Ajuste pedido', 'erro') : ADM.tag('Completa ✓', 'ok'),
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
      prog: { passos: D.etapas.map((e, i) => ({ nome: e.nome, estado: pedida(i) ? 'falta' : 'ok' })), pct: 100 },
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
      if (rota === 'mensagens-padrao') {
        return [P + 'mensagens-padrao', 'ADM · ' + MOD.nome + ' · Mensagens padrão', shell([{ txt: 'Mensagens padrão' }],
          ADM.mensagensPadrao({
            itens: D.MENSAGENS,
            sel: E().msgPadrao,
            previa: m => {
              const texto = API.preencher(m.texto, { nome_completo: 'Camila Rezende Barros', codigo: MOD.sigla + '-0001' });
              return ADM.previaMensagem(m.titulo, texto, m.codigo);
            }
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
    ADM.zap({ api: API, nome: r.d.nome_completo, cod: r.id, papel: MOD.nome, selo: selo(r), tel: r.d.whatsapp, email: r.d.email });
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
        if (erro) concluir(A.recusarDocumento(r.id, resultado.documento.motivo), 'Ajuste pedido ao usuário.');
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
  LS.acao(P + 'ajuste', el => {
    const opcoes = D.etapas.map((e, i) => '<label class="ck"><input type="checkbox" name="adm-etapa" value="' + i + '"> <span>' +
      esc(e.titulo) + '</span></label>').join('');
    LS.modal({
      titulo: 'Pedir ajuste',
      corpo: '<p class="mp">A pessoa corrige só as etapas marcadas. As outras respostas continuam salvas.</p>' +
        '<div class="campo"><div class="rot">Etapas para corrigir <span class="ast">*</span></div><div class="checks um">' + opcoes + '</div></div>' +
        '<label class="campo"><div class="rot">O que a pessoa precisa corrigir? <span class="ast">*</span></div>' +
        '<textarea class="inp" id="adm-motivo" rows="3"></textarea></label>',
      botoes: [
        {
          txt: 'Pedir ajuste',
          cls: 'azul',
          fn: caixa => concluir(A.pedirAjuste(el.dataset.id, {
            motivo: caixa.querySelector('#adm-motivo').value,
            etapas: [...caixa.querySelectorAll('[name="adm-etapa"]:checked')].map(x => +x.value)
          }), 'Ajuste pedido ao usuário.')
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });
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
