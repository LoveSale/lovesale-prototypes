/* Escreventes de Cartório · VISÃO DE ADMINISTRADOR do módulo (somente desenho e navegação).
   As regras ficam em lib/api/<modulo>.js (API.acoes, API.bloqueio, API.feito). Esta tela só chama a API.
   Três GRIDs com contador (Pendentes, Cadastrados e Recusados) e os mesmos 7 botões em todas as linhas.
   Quem ainda preenche aparece em Preenchendo (ADM.preenchendo).
   Rotas: #/escreventes · /pendentes · /cadastrados · /recusados · /preenchendo · /ficha/ESC-0000 · /mensagens-padrao */
(() => {
  'use strict';

  const D = window.EscreventesDados;
  const API = window.ApiEscreventes;
  const A = API.acoes;
  const UI = LS.ui;
  const ADM = LS.adm;
  const C = LS.campos;
  const esc = LS.esc;
  const MOD = LS.modulos.obter('escreventes');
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

  // ---------- os três GRIDs do documento: Pendentes, Cadastrados e Recusados ----------
  // Preenchendo é o filtro padrão do kit: quem criou a conta e ainda não enviou (CADASTRO INCOMPLETO no documento).
  const FILTROS = [
    { v: 'pendentes', txt: 'Pendentes' },
    { v: 'cadastrados', txt: 'Cadastrados' },
    { v: 'recusados', txt: 'Recusados' },
    { v: 'preenchendo', txt: 'Preenchendo' }
  ];
  const COLUNAS = ['Escrevente', 'Cartório', 'Status', 'Ações'];
  const filtrar = lista => {
    const busca = E().busca.toLowerCase().trim();
    if (!busca) return lista;
    const digitos = LS.dig(busca);
    return lista.filter(r => [r.id, API.nome(r), r.d.nome_cartorio, r.d.cidade_cartorio].some(v => String(v || '').toLowerCase().includes(busca)) ||
      (digitos && LS.dig(r.d.cpf).includes(digitos)));
  };

  // Os 7 botões, sempre na mesma ordem. O motivo do bloqueio vem da API e aparece no clique; o que não couber vai para Mais...
  const BOTOES = [
    ['📂', 'Abrir', 'abrir', true],
    ['🔗', 'Enviar link', 'link'],
    ['🔎', 'Pedir SPC', 'spc'],
    ['💬', 'Quero falar', 'falar'],
    ['👍', 'Quero aprovar', 'aprovar'],
    ['⛔', 'Recusar', 'recusar'],
    ['✅', 'Aprovado', 'aprovado']
  ];
  const acoesLinha = (r, naFicha = false) => BOTOES
    .filter(([, , acao]) => !naFicha || acao !== 'abrir')
    .map(([ico, txt, acao, prim = false]) => ADM.gbGrade({ ico, txt, act: P + acao, id: r.id, prim, feito: !!API.feito[acao]?.(r), motivo: API.bloqueio[acao](r) }))
    .join('');

  function grade(rota) {
    // Quem abriu o link e já criou a conta aparece só em Preenchendo, com o mesmo código da indicação.
    const andamento = ADM.preenchendo(MOD.codigo, { busca: E().busca, colunas: COLUNAS.length });
    const abertos = new Set(LS.preenchimento.lista(MOD.codigo).map(x => x.id));
    const todos = API.lista().filter(r => !abertos.has(r.id));
    const filtro = FILTROS.find(x => x.v === rota) || FILTROS[0];
    const doGrupo = grupo => todos.filter(r => API.grupoCadastro(r) === grupo);
    const abas = FILTROS.map(x => ({ ...x, on: x.v === filtro.v, n: x.v === 'preenchendo' ? andamento.n : doGrupo(x.v).length }));
    const ordenados = ADM.ordenarCadastros(doGrupo(filtro.v), { grupo: API.grupoCadastro, status: Object.values(D.ST) });
    const linhas = filtro.v === 'preenchendo' ? andamento.linhas : filtrar(ordenados).map(r => '<tr>' +
      ADM.codNome({ cod: r.id, nome: API.nome(r), detalhe: esc(r.criado) }) +
      ADM.cel(esc(r.d.nome_cartorio || 'Cartório: falta preencher'), esc(r.d.cidade_cartorio || '')) +
      '<td><button type="button" class="adv-status" data-act="' + P + 'status" data-id="' + esc(r.id) + '">' + selo(r) + '</button></td>' +
      '<td class="acoes">' + acoesLinha(r) + '</td></tr>');
    return shell([{ txt: filtro.txt }], ADM.grade({
      titulo: MOD.nome,
      desc: 'Do convite à aprovação: envie o link, peça o SPC e aprove depois do resultado.',
      busca: E().busca,
      buscaPh: 'Buscar por nome, código, cartório ou CPF',
      navegacao: '<div class="abas">' + abas.map(a => '<button class="' + (a.on ? 'on' : '') + '" data-act="ir" data-v="' +
        MOD.codigo + '/' + a.v + '">' + esc(a.txt) + ' <span>' + a.n + '</span></button>').join('') + '</div>',
      gpadT: MOD.sigla + ' · ' + filtro.txt.toUpperCase() + ' (ADM)',
      colunas: COLUNAS,
      linhas
    }), { act: 'ir', v: 'setor/cadastros' });
  }

  // ---------- ficha ----------
  const DOCS = ['anexo_documento_foto', 'anexo_comprovante_residencia', 'anexo_comprovante_bancario'];
  const NOMES_DOCS = ['Documento com foto', 'Comprovante de residência', 'Comprovante da conta'];
  function ficha(r) {
    const d = r.d;
    const enviado = ![D.ST.INDICADO, D.ST.LINK].includes(r.status) && !!d.cpf;
    const etapas = D.etapas.map(e => ({
      titulo: e.titulo,
      tag: enviado ? ADM.tag('Completa ✓', 'ok') : ADM.tag('Falta preencher', 'erro'),
      secoes: e.secoes.map(s => ({
        t: s.titulo,
        campos: s.campos.filter(campo => C.visivel(campo, d) && campo.tipo !== 'info' && campo.resumo !== false).map(campo => ({
          l: campo.l,
          v: ADM.valorFicha(campo, d),
          largo: (campo.span || 1) >= 2 || campo.tipo === 'aceite'
        }))
      }))
    }));
    const cartorio = d.nome_cartorio ? d.nome_cartorio + ', ' + d.cidade_cartorio : 'Cartório: falta preencher';
    return shell([{ txt: 'Ficha ' + r.id }], ADM.ficha({
      nome: API.nome(r),
      linha: r.id + ' · ' + cartorio + (r.recusa ? ' · Motivo: ' + r.recusa.motivo : ''),
      selo: selo(r),
      acoes: acoesLinha(r, true),
      // Mostrar dados e Ver docs registram a consulta no histórico (LGPD). Sem arquivo real, o kit mostra a prévia fictícia.
      consulta: {
        api: API,
        id: r.id,
        documentos: c => DOCS.flatMap((chave, i) => (c.d[chave]
          ? [{ nome: NOMES_DOCS[i], arquivo: c.d[chave], preparar: async () => ({ chave, exemplo: true, previa: '' }) }]
          : []))
      },
      prog: { passos: D.etapas.map(e => ({ nome: e.nome, estado: enviado ? 'ok' : 'falta' })), pct: enviado ? 100 : 0 },
      etapas,
      historico: r.hist
    }));
  }

  // ---------- lembrete nas mensagens da ADM (regra do kit) ----------
  const PROXIMO = { [D.ST.INDICADO]: 'enviar o link do cadastro', [D.ST.PENDENTE]: 'pedir o SPC', [D.ST.VERIFICADO]: 'aprovar ou recusar' };
  const lembrete = () => API.lembrarAdm('ADM', API.lista().filter(API.aguardaAdm).map(r => r.id + ' · ' + API.nome(r) + ': ' + PROXIMO[r.status]));

  ADM.registrar({
    ...MOD,
    icone: 'cartorio',
    lembrete,
    existe: id => !!API.obter(id),
    tutorial: D.TUTORIAL,
    tutorialSub: MOD.nome + ' · primeira página do módulo',
    linha: () => ADM.resumoCadastro(API),
    rotas(rota) {
      if (!rota) return [P + 'grid', MOD.nome, grade('')];
      if (FILTROS.some(x => x.v === rota)) return [P + 'grid', 'ADM · ' + ADM.gruposCadastro[rota].nome, grade(rota)];
      const f = ROTA_FICHA.exec(rota);
      if (f && reg(f[1])) return [P + 'ficha', 'ADM · Ficha', ficha(reg(f[1]))];
      if (rota === 'mensagens-padrao') {
        return [P + 'mensagens-padrao', 'ADM · ' + MOD.nome + ' · Mensagens padrão', shell([{ txt: 'Mensagens padrão' }],
          ADM.mensagensPadrao({
            itens: D.MENSAGENS,
            sel: E().msgPadrao,
            previa: m => {
              const texto = API.preencher(m.texto, {
                nome: 'Camila', nome_completo: 'Camila Rezende Barros', codigo: MOD.sigla + '-0001', nome_cartorio: '1º Tabelião de Notas de Exemplo',
                cidade_cartorio: 'Santos', quem_indicou: 'Mariana Lopes', resultado: 'Sem restrições'
              });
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
  // O LS.modal fecha depois do clique: o próximo pop-up abre no ciclo seguinte.
  const depois = fn => {
    setTimeout(fn, 0);
  };
  const info = (rotulo, valor) => '<p class="mp"><b>' + esc(rotulo) + ':</b> ' + esc(valor) + '</p>';
  const FECHAR = [{ txt: 'Fechar', cls: 'contorno' }];

  LS.acao(P + 'abrir', el => LS.ir(MOD.codigo + '/ficha/' + el.dataset.id));
  LS.acao(P + 'falar', el => {
    const r = reg(el.dataset.id);
    ADM.zap({ api: API, nome: API.nome(r), cod: r.id, papel: 'Escrevente de cartório', selo: selo(r), tel: r.d.whatsapp, email: r.d.email || 'Ainda não informado' });
  });
  LS.acao(P + 'status', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: D.STATUS[r.status].txt,
      corpo: '<p class="mp">' + esc(D.STATUS[r.status].desc) + '</p>' + (r.recusa ? info('Motivo', r.recusa.motivo) : ''),
      botoes: FECHAR
    });
  });
  LS.acao(P + 'link', el => {
    const r = reg(el.dataset.id);
    LS.confirmar({
      titulo: r.status === D.ST.LINK ? 'Enviar o link de novo' : 'Enviar link do cadastro',
      texto: 'Enviar o link do cadastro para <b>' + esc(API.nome(r)) + '</b> (' + esc(r.d.whatsapp) + ')?',
      sim: 'Enviar link',
      cls: 'azul',
      fn: () => {
        const res = A.enviarLink(r.id);
        if (!concluir(res, 'Link liberado para o escrevente.')) return false;
        const link = API.linkCadastro(res.cadastro);
        depois(() => LS.modal({
          titulo: 'Link do cadastro · ' + r.id,
          corpo: '<p class="mp">Mande a mensagem pronta pelo zap do escrevente:</p><p class="mp quebra-tudo"><b>' + esc(link) + '</b></p>' +
            '<p class="mp"><a class="btn verde" href="https://wa.me/55' + LS.dig(r.d.whatsapp) + '?text=' + encodeURIComponent(API.textoLink(res.cadastro)) +
            '" target="_blank" rel="noopener">Enviar pelo zap</a> <a class="btn contorno" href="' + esc(link) + '" target="_blank" rel="noopener">Abrir o link</a></p>',
          botoes: FECHAR
        }));
      }
    });
  });
  // Depois da decisão, o pop-up só mostra o resultado: sem novo pedido.
  LS.acao(P + 'spc', el => {
    const r = reg(el.dataset.id);
    const aberto = API.spcAberto(r);
    ADM.consultaSpc({
      id: r.id, nome: API.nome(r), cpf: r.d.cpf, spc: r.spc, de: 'escrevente', resultados: API.RESULTADO_SPC,
      registrar: aberto && ((codigo, texto) => {
        const res = A.registrarSpc(r.id, codigo, texto);
        concluir(res, 'SPC registrado. Quero aprovar já está liberado.');
        return res;
      }),
      encaminhar: aberto && (correspondente => {
        const res = A.encaminharSpc(r.id, correspondente);
        concluir(res, 'SPC pedido ao correspondente.');
        return { ...res, pedido: res.cadastro?.spc.pedido };
      })
    });
  });
  LS.acao(P + 'aprovar', el => {
    const r = reg(el.dataset.id);
    const s = r.spc;
    LS.modal({
      titulo: 'Quero aprovar · ' + r.id,
      corpo: '<p class="mp">Aprovar <b>' + esc(API.nome(r)) + '</b> na rede?</p>' + info('Resultado do SPC', API.RESULTADO_SPC[s.resultado]) +
        (s.pendencias ? info('Pendências', s.pendencias) : '') +
        '<p class="mp">O escrevente recebe a mensagem de aprovação e toda a rede é avisada do novo escrevente.</p>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Aprovar',
          cls: 'verde',
          fn: () => {
            const res = A.aprovar(r.id);
            return concluir(res, 'Escrevente aprovado. ' + res.avisados + ' usuário(s) da rede avisado(s).');
          }
        }
      ]
    });
  });
  LS.acao(P + 'recusar', el => LS.modal({
    titulo: 'Recusar · ' + el.dataset.id,
    corpo: '<label class="campo"><div class="rot">Motivo da recusa <span class="ast">*</span></div><textarea class="inp" id="adm-motivo" rows="3"></textarea></label>',
    botoes: [
      { txt: 'Cancelar', cls: 'contorno' },
      { txt: 'Recusar', cls: 'verm', fn: caixa => concluir(A.recusar(el.dataset.id, caixa.querySelector('#adm-motivo').value), 'Escrevente recusado. A linha foi para Recusados.') }
    ]
  }));
  LS.acao(P + 'aprovado', el => {
    const r = reg(el.dataset.id);
    LS.modal({
      titulo: 'Aprovado na rede',
      corpo: '<p class="mp"><b>' + esc(API.nome(r)) + '</b> já está liberado(a) na rede.</p>' + info('Aprovado por', r.aprovado.por) + info('Quando', r.aprovado.em),
      botoes: FECHAR
    });
  });
})();
