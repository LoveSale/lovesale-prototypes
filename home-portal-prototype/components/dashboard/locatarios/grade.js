/* Locatários · telas da equipe, iguais para a ADM, o líder e o corretor (PDF de 01/01/2027).
   P2 enviar link · P3 Novo locatário (grid) · P4 ficha com os 11 botões · P6 enviar para correspondente.
   Uso: LocatariosGrade.tela({ perfil, rota }) devolve { id, titulo, html, voltar } ou null. perfil: { papel: 'adm'|'lider'|'corretor', id, nome }.
   Rotas: '' (grid) · enviar-link · ficha/LOC-0000 · correspondente/LOC-0000. Regras em lib/api/locatarios.js. */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const D = window.LocatariosDados;
  const API = window.ApiLocatarios;

  const BASE = { adm: 'locatarios', lider: 'lider', corretor: 'meus' };
  let perfilAtual = { papel: 'adm', nome: 'ADM interna' };
  const filtro = { busca: '', status: '' };
  const ir = (rota = '', depois) => LS.ir(BASE[perfilAtual.papel] + (rota ? '/' + rota : ''), depois);
  const adm = () => perfilAtual.papel === 'adm';
  const selo = r => UI.selo(r.status, D.cor(r.status));
  const fechar = { txt: 'Fechar', cls: 'contorno' };
  const pegar = el => {
    const r = API.obter(el.dataset.id);
    return API.visivel(r, perfilAtual) ? r : null;
  };
  const acao = (act, fn) => LS.acao(act, el => {
    const r = pegar(el);
    if (r) fn(r);
  });
  const resultado = (ret, ok) => {
    LS.toast(ret.ok ? ok : ret.erro);
    if (ret.ok) LS.render();
    return ret.ok;
  };
  // Página no desenho do formulário numerado: dentro da moldura na ADM, solta na área do líder e do corretor.
  const moldura = html => (adm() ? '<div class="adm-pagina adm-folga">' + html + '</div>' : html);
  const rodape = (...botoes) => '<div class="rodape">' + botoes.join('') + '</div>';
  const botaoVoltar = '<button type="button" class="btn contorno" data-act="loc-voltar-grid">Voltar</button>';
  // Liga os campos do kit ao formulário que está na tela.
  function ligar(campos, dados, erros) {
    C.definir(campos);
    C.ligar(() => dados, (id, redesenhar) => {
      delete erros[id];
      if (redesenhar) LS.render();
    });
  }

  // ---------- P3 · Novo locatário ----------
  const celula = (t, sub = '') => '<td>' + esc(t || '—') + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</td>';
  const linha = r =>
    '<tr data-loc="' + esc(r.id) + '"><td><span class="cod">' + esc(r.id) + '</span></td><td><b><span class="nm">' + esc(API.nome(r)) + '</span></b></td>' +
    celula(r.d.cidade_busca) + celula(r.d.tipo_garantia) + celula(r.criado) +
    '<td>' + selo(r) + (r.spc ? '<small>SPC: ' + esc(API.textoSpc(r)) + '</small>' : '') + (r.renda ? '<small>Renda: ' + esc(API.textoRenda(r)) + '</small>' : '') + '</td>' +
    '<td class="acoes">' + UI.gbGrade({ ico: '📂', txt: 'Abrir', act: 'loc-abrir', id: r.id, prim: true }) + '</td></tr>';
  const PREENCHENDO = 'preenchendo';
  function grid() {
    const todos = API.grade(perfilAtual, { busca: filtro.busca });
    const andamento = adm() ? LS.adm.preenchendo('locatarios', { busca: filtro.busca, colunas: 7, separado: true }) : null;
    if (!andamento && filtro.status === PREENCHENDO) filtro.status = '';
    const aba = (v, txt, n) => ({ v, txt, n, on: filtro.status === v });
    const abas = [aba('', 'Todos', todos.length), ...Object.values(D.ST).map(s => aba(s, s, todos.filter(r => r.status === s).length)),
      ...(andamento ? [aba(PREENCHENDO, 'PREENCHENDO', andamento.n)] : [])];
    const linhas = filtro.status === PREENCHENDO ? andamento.linhas : todos.filter(r => !filtro.status || r.status === filtro.status).map(linha);
    const opcoes = {
      titulo: adm() ? 'Novo locatário' : '',
      dica: '',
      busca: filtro.busca,
      buscaPh: 'Buscar por nome, código, WhatsApp ou cidade',
      acaoExtra: '<button type="button" class="btn azul" data-act="loc-link">🔗 Enviar link</button>',
      navegacao: '<div class="abas">' + abas.map(a => '<button type="button" class="' + (a.on ? 'on' : '') + '" data-act="loc-aba" data-v="' + esc(a.v) + '">' + esc(a.txt) +
        ' <span>' + a.n + '</span></button>').join('') + '</div>',
      gpadT: 'NOVO LOCATÁRIO' + (adm() ? ' (ADM)' : ''),
      colunas: ['Código', 'Locatário', 'Cidade', 'Garantia', 'Recebido em', 'Status', 'Ações'],
      linhas,
      vazio: filtro.busca || filtro.status ? 'Nenhum locatário com esse filtro.' : 'Nenhum locatário ainda. Envie o link para começar.'
    };
    // Um botão só por linha: a coluna Ações fica estreita, como na área do líder e do corretor.
    return adm() ? '<div class="g-1-botao">' + LS.adm.grade(opcoes) + '</div>' : UI.grade(opcoes);
  }
  LS.acao('loc-aba', el => {
    filtro.status = el.dataset.v;
    LS.render();
  });
  function buscar(texto) {
    const pos = document.activeElement?.selectionStart;
    filtro.busca = texto;
    LS.render();
    const campo = document.querySelector('[data-gbusca]');
    campo?.focus();
    campo?.setSelectionRange(pos, pos);
  }
  acao('loc-abrir', r => ir('ficha/' + r.id));

  // ---------- P2 · enviar link de locação ----------
  const CAMPOS_LINK = [
    { id: 'loc_nome', n: 1, l: 'Nome do locatário', tipo: 'texto' },
    { id: 'loc_zap', n: 2, l: 'Zap do locatário', tipo: 'texto', mask: 'tel' }
  ];
  let pedidoLink = { d: {}, erros: {} };
  function telaLink() {
    ligar(CAMPOS_LINK, pedidoLink.d, pedidoLink.erros);
    return moldura('<div class="fnum-pagina">' + C.cartaoForm('Enviar link ao locatário',
      '<div class="aviso">Para enviar o link de pedido de locação, favor colocar o nome e zap do locatário.</div>' +
      C.secaoNumerada({ campos: CAMPOS_LINK }, pedidoLink.d, pedidoLink.erros) +
      rodape(botaoVoltar, '<button type="button" class="btn azul" data-act="loc-link-enviar">Enviar link</button>')) + '</div>');
  }
  LS.acao('loc-link', () => {
    pedidoLink = { d: {}, erros: {} };
    ir('enviar-link');
  });
  LS.acao('loc-voltar-grid', () => ir());
  LS.acao('loc-link-enviar', () => {
    const { d } = pedidoLink;
    pedidoLink.erros = C.validar(CAMPOS_LINK, d);
    if (!Object.keys(pedidoLink.erros).length) {
      const ret = API.acoes.enviarLink(perfilAtual, { nome: d.loc_nome, zap: d.loc_zap });
      if (ret.ok) {
        const zap = d.loc_zap;
        pedidoLink = { d: {}, erros: {} };
        return ir('', () => previaZap({ titulo: 'Link pronto para ' + d.loc_nome, tel: zap, texto: ret.texto }));
      }
      pedidoLink.erros = { loc_zap: ret.erro };
    }
    LS.render();
  });
  // Mensagem pronta e o botão que abre o WhatsApp com ela.
  const previaZap = ({ titulo, tel, texto, antes = '' }) => LS.modal({
    titulo,
    corpo: antes + '<p class="mp"><b>WhatsApp:</b> ' + esc(tel) + '</p><div class="aviso azulbox previa-zap">' + esc(texto) + '</div>' +
      '<p class="mp"><a class="btn verde" href="' + esc(API.linkZap(tel, texto)) + '" target="_blank" rel="noopener">💬 Enviar no WhatsApp</a></p>',
    botoes: [fechar]
  });

  // ---------- P4 · ficha ----------
  const botoes = (r, atual = '') => UI.botoesLado({
    titulo: 'Atendimento de ' + API.nome(r), id: r.id,
    itens: D.BOTOES.map(b => ({ ...b, on: b.act === atual, motivo: b.act === atual ? '' : API.bloqueio[b.act]?.(r), feito: API.feito[b.act]?.(r) }))
  });
  const faixa = r => '<header class="card fnum-faixa"><div>' + (adm() ? '<h2>' + esc(r.id + ' · ' + API.nome(r)) + '</h2>' : '') + '<p>CADASTRO RECEBIDO EM ' + esc(r.criado) + '</p></div>' + selo(r) + '</header>';
  // Resposta de uma linha: a pergunta que depende dela (quais animais, qual garagem) vai junto, como no PDF.
  function resposta(f, r) {
    if (!C.visivel(f, r.d)) return 'Não se aplica a loja comercial';
    const valor = LS.vazio(r.d[f.id]) ? '—' : esc([].concat(r.d[f.id]).map(o => f.textos?.[o]?.replace(/\W+$/, '') || o).join(' · '));
    const filhos = D.CAMPOS.filter(g => g.pai === f.id && !g.n && C.visivel(g, r.d));
    return [valor, ...filhos.map(g => resposta(g, r))].join(' · ');
  }
  function respostas(r) {
    const registro = r.aceites?.[0];
    return C.respostasNumeradas([
      ...D.CAMPOS.filter(f => f.n).map(f => ({ n: f.n, l: f.curto || f.nome, v: resposta(f, r) })),
      { n: 16, l: 'Aceites', v: D.ACEITES.map(a => esc(a.nome) + (r.d[a.id] ? ' ✓' : ' —')).join(' · ') +
        (registro ? '<br><small>' + esc(registro.em) + ' · IP ' + esc(registro.ip) + ' (simulado)</small>' : '') }
    ]);
  }
  function atendimento(r) {
    const quem = API.pessoa(r.corretor?.id);
    const enviou = API.pessoa(r.remetente?.id);
    const conta = API.contaRenda(r);
    const linha = (l, v, sub = '') => ({ l, v: esc(v) + (sub ? '<br><small>' + esc(sub) + '</small>' : '') });
    return C.cartaoForm('2 · Andamento', C.respostasNumeradas([
      linha('SPC', API.textoSpc(r), r.spc ? r.spc.correspondente.nome + ' · ' + (r.spc.respondidoEm || r.spc.em) : ''),
      linha('Análise de renda', API.textoRenda(r), r.renda ? 'Renda ' + API.reais(conta.renda) + ' · mínimo ' + API.reais(conta.minimo) : ''),
      linha('Quem atende', quem ? quem.nome : 'Ainda não escolhido', quem ? D.ATENDE[r.corretor.opcao] : ''),
      linha('Link enviado por', enviou ? enviou.nome : 'Rede Love Sale'),
      ...(r.falta ? [{ l: 'Falta informações', v: esc(r.falta.texto).replace(/\n/g, '<br>') }] : [])
    ]) + (adm() ? '<div><button type="button" class="btn contorno" data-act="loc-atende" data-id="' + esc(r.id) + '">👤 Escolher quem atende</button></div>' : '') + rodape(botaoVoltar));
  }
  function ficha(r) {
    return moldura(UI.paginaLado({
      botoes: botoes(r), conteudo: faixa(r) + C.cartaoForm('1 · Cadastro do locatário', respostas(r)) + atendimento(r)
    }));
  }

  // ---------- P6 · enviar para correspondente ----------
  let envio = { id: '', d: {}, erros: {} };
  const rotuloCor = c => c.nome + (c.id === 'SUPERADMIN' ? '' : ' · ' + c.id);
  const campoCor = () => ({ id: 'loc_correspondente', l: 'Selecionar correspondente', tipo: 'select', semRotulo: true, opcoes: API.correspondentes(perfilAtual).map(rotuloCor) });
  function telaCorrespondente(r) {
    if (envio.id !== r.id) envio = { id: r.id, d: {}, erros: {} };
    const campos = [campoCor()];
    ligar(campos, envio.d, envio.erros);
    const motivo = API.bloqueio['loc-correspondente'](r);
    const dados = '<section class="card form"><div class="form-top"><h2>Dados do locatário</h2></div><div class="tabwrap"><table class="gadv"><thead><tr>' +
      ['Nome completo', 'CPF', 'Cidade', 'Valor máximo de aluguel'].map(t => '<th>' + t + '</th>').join('') + '</tr></thead><tbody><tr>' +
      [API.nome(r), r.d.cpf, r.d.cidade_busca, r.d.valor_total_max].map(v => celula(v)).join('') + '</tr></tbody></table></div></section>';
    const escolha = C.cartaoForm('Correspondente', (motivo ? '<div class="aviso">' + esc(motivo) + '</div>'
      : '<div class="fnum-escolha"><div class="dd"><button type="button" class="btn contorno" data-act="dd" data-f="loc_correspondente">Selecionar correspondente</button></div>' + C.html(campos[0], envio.d, envio.erros) + '</div>' +
        '<p class="fnum-nota">Vai para a área de serviço do correspondente, para análise do SPC.</p>') +
      rodape('<button type="button" class="btn contorno" data-act="loc-abrir" data-id="' + esc(r.id) + '">Voltar</button>',
        motivo ? '' : '<button type="button" class="btn azul" data-act="loc-correspondente-enviar" data-id="' + esc(r.id) + '">Enviar agora?</button>'));
    return moldura(UI.paginaLado({ botoes: botoes(r, 'loc-correspondente'), conteudo: dados + escolha }));
  }
  acao('loc-correspondente', r => ir('correspondente/' + r.id));
  acao('loc-correspondente-enviar', r => {
    const c = API.correspondentes(perfilAtual).find(x => rotuloCor(x) === envio.d.loc_correspondente);
    if (!c) {
      envio.erros.loc_correspondente = 'Selecione o correspondente.';
      return LS.render();
    }
    const ret = API.acoes.enviarCorrespondente(r.id, c.id, perfilAtual);
    LS.toast(ret.ok ? 'Enviado para ' + c.nome + '. O resultado volta para o grid e para a ficha.' : ret.erro);
    if (ret.ok) ir('ficha/' + r.id);
  });

  // ---------- os outros botões ----------
  const emConstrucao = (act, popup) => acao(act, r => LS.modal({
    ...LS.popup(popup, { botao: D.BOTOES.find(b => b.act === act).txt, contato: API.nome(r) + ' ' + (r.d.cidade_busca || '') + ' Novo locatário' }),
    botoes: [fechar]
  }));
  for (const act of ['loc-imoveis', 'loc-pedido-rede', 'loc-seguro', 'loc-dicas']) emConstrucao(act, 'locatario-em-construcao');
  emConstrucao('loc-google', 'locatario-google');
  emConstrucao('loc-aprovar', 'locatario-aprovar');

  acao('loc-analise', r => {
    if (!r.d.whatsapp) return LS.toast(API.bloqueio['loc-zap'](r));
    const ret = API.acoes.analise(r.id, perfilAtual);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.render();
    previaZap({ titulo: 'Análise de crédito · ' + API.nome(r), tel: r.d.whatsapp, texto: API.textoAnalise(ret.r) });
  });
  acao('loc-zap', r => {
    const ret = API.acoes.conversa(r.id, perfilAtual);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.render();
    previaZap({ titulo: 'Falar com locatário · ' + API.nome(r), tel: r.d.whatsapp, texto: API.textoConversa(ret.r, perfilAtual) });
  });
  acao('loc-renda', r => {
    const ret = API.acoes.analisarRenda(r.id, perfilAtual);
    if (!ret.ok) return LS.toast(ret.erro);
    LS.render();
    const { renda, valor, minimo, ok } = ret.conta;
    LS.modal({
      titulo: 'Análise de renda · ' + API.nome(r),
      corpo: '<p class="mp">' + UI.selo(ok ? 'RENDA COMPATÍVEL' : 'RENDA ABAIXO DO MÍNIMO', ok ? 'verde' : 'vermelho') + '</p>' +
        '<p class="mp"><b>Renda bruta total:</b> ' + esc(API.reais(renda)) + '</p><p class="mp"><b>Valor total máximo:</b> ' + esc(API.reais(valor)) + '</p>' +
        '<p class="mp"><b>Renda mínima (' + API.MINIMO_RENDA + ' vezes o valor):</b> ' + esc(API.reais(minimo)) + '</p>',
      botoes: [fechar]
    });
  });
  acao('loc-falta', r => LS.modal({
    titulo: 'Falta informações · ' + API.nome(r),
    corpo: '<p class="mp">O cadastro volta para o locatário responder e enviar de novo.</p>' +
      '<label class="campo"><div class="rot">O que falta? (até ' + API.LINHAS_FALTA + ' linhas) <span class="ast">*</span></div>' +
      '<textarea class="inp" id="loc-falta-texto" rows="' + API.LINHAS_FALTA + '" maxlength="500"></textarea><div class="erro" id="loc-falta-erro" role="alert"></div></label>',
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
      txt: 'Enviar', cls: 'azul',
      fn: caixa => {
        const ret = API.acoes.falta(r.id, caixa.querySelector('#loc-falta-texto').value, perfilAtual);
        if (!ret.ok) {
          caixa.querySelector('#loc-falta-erro').textContent = ret.erro;
          return false;
        }
        return void resultado(ret, 'Cadastro devolvido ao locatário.');
      }
    }]
  }));

  // Quem atende: corretor de locação da área, corretor da rede ou Rede Love Sale. Só a ADM.
  acao('loc-atende', r => {
    const d = {};
    const opcao = () => Object.keys(D.ATENDE).find(k => D.ATENDE[k] === d.loc_opcao) || '';
    const rotulo = c => c.nome + ' · ' + c.id;
    const lista = () => (opcao() && opcao() !== 'lovesale' ? API.paraAtender(r, opcao()) : []);
    const campos = [
      { id: 'loc_opcao', l: 'Quem vai atender o locatário?', tipo: 'chips', opcoes: Object.values(D.ATENDE), span: 3 },
      { id: 'loc_corretor', l: 'Corretor ou líder', tipo: 'select', span: 3, se: () => lista().length > 0, opcoesDe: () => lista().map(rotulo) }
    ];
    const html = (erros = {}) => C.secao({ titulo: 'ATENDIMENTO', campos }, d, erros) +
      (opcao() === 'area' && !lista().length ? '<div class="aviso">Nenhum corretor de locação em ' + esc(r.d.cidade_busca || 'cidade não informada') + '. Escolha um corretor da rede.</div>' : '');
    const desenhar = erros => {
      const el = document.getElementById('loc-atende-form');
      if (el) el.innerHTML = html(erros);
    };
    C.definir(campos);
    C.ligar(() => d, (id, redesenhar) => {
      if (id === 'loc_opcao') delete d.loc_corretor;
      if (redesenhar) desenhar();
    });
    LS.modal({
      titulo: 'Quem atende · ' + API.nome(r), classe: 'modal-formulario', largo: true, corpo: '<div id="loc-atende-form">' + html() + '</div>',
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Confirmar', cls: 'azul',
        fn: () => {
          const erros = C.validar(campos, d);
          if (Object.keys(erros).length) {
            desenhar(erros);
            return false;
          }
          return resultado(API.acoes.atribuir(r.id, opcao(), lista().find(c => rotulo(c) === d.loc_corretor)?.id, perfilAtual), 'Atendimento definido.') ? undefined : false;
        }
      }]
    });
  });

  // ---------- rotas ----------
  function tela({ perfil, rota = '' }) {
    perfilAtual = perfil;
    const [pagina, id = ''] = rota.split('/');
    if (!pagina) return { id: 'loc-grid', titulo: 'Novo locatário', html: grid(), voltar: '' };
    if (pagina === 'enviar-link') return { id: 'loc-enviar-link', titulo: 'Enviar link de locação', trilha: 'Enviar link', html: telaLink(), voltar: 'grid' };
    if (!['ficha', 'correspondente'].includes(pagina)) return null;
    const r = API.obter(id);
    if (!API.visivel(r, perfil)) return null;
    return pagina === 'ficha'
      ? { id: 'loc-ficha', titulo: r.id + ' · ' + API.nome(r), trilha: 'Novo locatário › Abrir', html: ficha(r), voltar: 'grid' }
      : { id: 'loc-correspondente', titulo: 'Enviar para correspondente', trilha: 'Novo locatário › Enviar para correspondente', html: telaCorrespondente(r), voltar: 'ficha', reg: r.id };
  }
  window.LocatariosGrade = Object.freeze({ tela, buscar, filtro, BASE });
})();
