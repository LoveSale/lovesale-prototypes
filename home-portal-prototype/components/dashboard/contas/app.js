/* Love Sale · Contas a Pagar e Contas a Receber · telas (app/dashboard/contas/).
   Rotas: #/ (seleção) e, para cada lado (pagar ou receber):
   #/<lado>/cadastro[/<conta>[/<vencimento>]] · periodo/<hoje|semana|mes> · vencidas · anual/<ano>[/<mês>]
   #/<lado>/conta/<conta>/<vencimento> · bancos · pix/<conta bancária> · avisos (prévia das mensagens).
   As telas só desenham: regras, totais e dono da conta ficam em lib/api/contas.js. */
(() => {
  'use strict';
  const LS = window.LS;
  const D = window.ContasDados;
  const API = window.ApiContas;
  const UI = LS.ui;
  const esc = LS.esc;
  const moeda = API.mostrarMoeda;
  const data = API.mostrarData;
  const contas = n => n + (n === 1 ? ' conta' : ' contas');
  const NOTA = 'Dados de exemplo, considerando hoje como ' + data(API.hoje()) + '.';

  // Última lista aberta: é para ela que o Voltar da conta leva, mesmo depois do F5.
  const CHAVE_LISTA = 'ls-contas-lista';
  const listaDe = lado => {
    let salva = '';
    try {
      salva = sessionStorage.getItem(CHAVE_LISTA) || '';
    } catch {
      // Sem armazenamento de sessão, volta para a lista do mês.
    }
    return salva.startsWith(lado + '/') ? salva : '';
  };
  const guardarLista = rota => {
    try {
      sessionStorage.setItem(CHAVE_LISTA, rota);
    } catch {
      // Idem.
    }
  };

  // ---------- peças ----------
  const interroga = '<span class="ct-q" aria-hidden="true">?</span>';
  const iconeContas = '<span class="ct-ico" aria-hidden="true"><svg viewBox="0 0 24 24">' +
    '<path d="M5 2.5h14v19l-2.3-1.6-2.4 1.6-2.3-1.6-2.3 1.6-2.4-1.6L5 21.5z"/>' +
    '<path d="M14.8 8.6c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.7.8-2.7 2 0 2.9 5.6 1.3 5.6 4.2 0 1.3-1.2 2.1-2.9 2.1-1.4 0-2.5-.5-3-1.5M12 5.7v11.2"/></svg></span>';
  const irPara = (rota, txt, cls = 'btn contorno', balao = '') =>
    '<button type="button" class="' + cls + '" data-act="ct-ir" data-v="' + esc(rota) + '"' + (balao ? ' data-balao="' + balao + '"' : '') + '>' +
      txt + '</button>';
  const voltar = rota => irPara(rota, 'Voltar', 'btn contorno', 'ct-voltar');
  const M = D.MENSAGENS; // textos que a ADM edita: lidos na hora de desenhar
  const cuidado = () => '<p class="aviso ct-cuidado"><b>' + UI.formatar(M.cuidado.titulo) + '</b> ' + UI.formatar(M.cuidado.texto) + '</p>';
  const cartao = (titulo, miolo, extra = '') => '<section class="card form ct-card"><div class="ct-card-topo"><h2>' + esc(titulo) + '</h2>' + extra +
    '</div>' + miolo + '</section>';

  const PAPEIS = { adm: 'SuperADM', compradores: 'Comprador', proprietario: 'Proprietário', ...(LS.contaCadastro?.papeis || {}) };
  const papelDe = d => {
    const cargo = PAPEIS[d.papel] || LS.modulos?.obter?.(d.papel)?.nome || d.papel;
    return d.reg ? cargo + ' · ' + d.reg : cargo;
  };
  function conta(d) {
    return UI.menuConta({
      nome: d.nome,
      papel: papelDe(d),
      itens: [
        { act: 'ct-area', icone: 'ficha', rotulo: d.adm ? 'Dashboard ADM' : 'Área de trabalho' },
        ...(d.mensagens ? [{ act: 'ct-mensagens', icone: 'balao', rotulo: 'Mensagens / Notificações' }] : [])
      ]
    });
  }
  const pagina = ({ titulo, trilha, miolo, nota = true, voltar: destino = '' }) => {
    const d = API.dono();
    return '<div class="principal cheia ct-app">' + UI.topo({ titulo, trilha, conta: d ? conta(d) : '', voltar: destino }) +
      '<main class="conteudo">' + miolo + (nota ? '<p class="ct-nota ct-nota-pagina">' + NOTA + '</p>' : '') + '</main></div>';
  };
  // Mensagem em carta, com assinatura, logo da rede e a linha De / Para embaixo, como no PDF.
  const carta = ({ titulo, corpo, att, de, para, codigo }) =>
    '<div class="ct-carta">' + LS.mensagemHTML({
      titulo, texto: '', codigo, botao: false, tela: true, rodape: { esquerda: 'CONTAS' }, acoesHTML: corpo + '<p class="lsm-carta-att">Att: ' + esc(att) + '</p>'
    }).replace('logo-h.png', 'logo-q.png') +
    '<p class="ct-depara"><span><b>De:</b> ' + esc(de) + '</span> <span><b>Para:</b> ' + esc(para) + '</span></p></div>';
  const paragrafo = html => '<p class="lsm-carta-p">' + html + '</p>';
  const textoCarta = m => m.texto.split(/\n+/).map(linha => paragrafo(UI.formatar(linha))).join('');
  const botaoCarta = (txt, act, v = '') => '<button type="button" class="lsm-carta-btn" data-balao="' + act + '" data-act="' + act + '" data-v="' + esc(v) + '">' + esc(txt) +
    '</button>';
  const REDE = 'REDE LOVE SALE (automático)';
  const paraUsuario = () => 'USUÁRIO — ' + API.dono().nome;

  const naoAchou = lado => pagina({
    titulo: 'CONTA NÃO ENCONTRADA', trilha: 'Contas', nota: false, voltar: '#/' + (lado ? lado + '/periodo/mes' : ''),
    miolo: cartao(M['nao-encontrada'].titulo,
      '<p class="mp">' + UI.formatar(M['nao-encontrada'].texto) + '</p><p class="mcodigo">CÓD <b>' + M['nao-encontrada'].codigo + '</b></p><div class="rodape">' +
      voltar(lado ? lado + '/periodo/mes' : '') + '</div>')
  });
  const semSessao = () => pagina({
    titulo: 'CONTAS', trilha: 'Contas', nota: false, voltar: LS.raiz + 'index.html',
    miolo: '<div class="ct-carta">' + LS.mensagemHTML({
      ...LS.mensagensPadrao.usar('contas:' + (API.duvida() ? 'entrar-de-novo' : 'entrar')),
      botao: false, tela: true,
      rodape: { esquerda: 'CONTAS' }, acoesHTML: API.duvida() ? botaoCarta('Sair e entrar de novo', 'ct-entrar-de-novo')
        : '<a class="lsm-carta-btn" href="' + esc(LS.raiz + 'app/login/index.html') + '">Entrar</a>'
    }) + '</div><div class="ct-carta-pe">' + irPara('home', 'Voltar', 'btn contorno', 'ct-voltar') + '</div>'
  });

  // ---------- seleção ----------
  const telaSelecao = () => pagina({
    titulo: 'CONTAS', trilha: 'Contas › A pagar ou a receber', nota: false, voltar: LS.raiz + API.dono().area,
    miolo: '<p class="aviso ct-previa"><b>Prévia com dados de exemplo.</b> Aqui, hoje é sempre ' + data(API.hoje()) + '.</p>' +
      '<div class="ct-duas ct-duas-selecao"><div>' + irPara('', iconeContas + '<strong>CONTAS</strong>', 'ct-3d ct-3d-contas', 'ct-contas') + '</div>' +
      cartao('Selecione', '<div class="ct-grade-2">' + Object.entries(D.LADOS).map(([lado, L]) =>
        irPara(lado + '/cadastro', interroga + '<strong>' + L.botao + '</strong>', 'ct-3d ct-3d-alto', 'ct-lado-' + lado)).join('') +
        '</div><div class="rodape">' + '<button type="button" class="btn contorno" data-act="ct-area" data-balao="ct-area">Voltar</button></div>') +
          '</div>' +
      '<section class="ct-so-previa"><b>Só nesta prévia: mensagens que o usuário recebe</b><div class="linha">' +
      Object.entries(D.LADOS).map(([lado, L]) => irPara(lado + '/avisos', 'Ver mensagens · ' + L.nome, 'btn contorno', 'ct-avisos')).join('') +
        '</div></section>'
  });

  // ---------- termo de aceite (uma vez por usuário) ----------
  const telaTermo = lado => pagina({
    titulo: 'TERMOS DE ACEITE', trilha: 'Contas › ' + D.LADOS[lado].nome + ' › Termos de aceite', nota: false, voltar: '#/',
    miolo: carta({
      titulo: M.termo.titulo, codigo: M.termo.codigo, att: 'Equipe Love Sale', de: REDE, para: paraUsuario(),
      corpo: textoCarta(M.termo) +
        '<p class="ct-termo-link"><button type="button" class="link" data-act="ct-ver-termo">Ver termo</button> ' + UI.selo('Em construção',
          'amarelo') + '</p>' +
        '<label class="ct-op ct-aceite"><input type="checkbox" id="ct-aceite"><span>Li e aceito os termos</span></label>' +
        '<div class="erro" id="ct-aceite-erro" role="alert"></div>' + botaoCarta('ACEITAR E CONTINUAR', 'ct-aceitar', lado)
    }) + '<div class="ct-carta-pe">' + voltar('') + '</div>'
  });

  // ---------- cadastro ----------
  const ATALHOS = [
    ['periodo/mes', 'Contas por período', () => 'ct-periodo'],
    ['vencidas', 'Vencidas', () => 'ct-vencidas'],
    ['bancos', 'Minhas contas bancárias', () => 'ct-bancos'],
    ['anual', 'Resumo das contas anual', L => L.balaoAnual]
  ];
  // O balão aberto embaixo do botão é o mesmo que o gestor edita em Testes › Editar balões.
  const textoBalao = chave => LS.baloes?.texto(chave) || '';
  const atalhos = lado => '<nav class="ct-atalhos" aria-label="Relatórios e contas bancárias">' + ATALHOS.map(([rota, txt, chaveDe]) => {
    const chave = chaveDe(D.LADOS[lado]);
    return '<div class="ct-atalho">' + irPara(lado + '/' + rota, interroga + '<strong>' + txt + '</strong>', 'ct-3d', chave) +
      '<div class="ct-balao" data-ct-balao="' + chave + '">' + esc(textoBalao(chave)) + '</div></div>';
  }).join('') + '</nav>';

  const rotulo = (n, txt, campo, ajuda = '') => '<span class="rot" id="ct-r-' + campo + '">' + n + '. ' + esc(txt) + (ajuda ? ' <small>' + ajuda +
    '</small>' : '') +
    '<span class="salvo ct-salvo" data-ct-salvo="' + campo + '" role="status"></span></span>';
  // erros: { campo: frase } da conta que está sendo desenhada (API.erros).
  let erros = {};
  const erroDe = campo => '<div class="erro" data-ct-erro="' + campo + '" role="alert">' + esc(erros[campo] || '') + '</div>';
  const comErro = campo => (erros[campo] ? ' tem-erro' : '');
  const entrada = (campo, valor, ph = '', extra = '', nome = '') => '<input class="inp ' + (valor ? 'ok' : 'vazio') + '" data-ct-campo="' + campo +
    '" value="' + esc(valor) +
    '" placeholder="' + esc(ph) + '" ' + (nome ? 'aria-label="' + esc(nome) + '"' : 'aria-labelledby="ct-r-' + campo + '"') + ' autocomplete="off" ' +
      (erros[campo] ? 'aria-invalid="true" ' : '') + extra + '>';
  const opcoes = (campo, itens, valor, desligado = false) => '<div class="ct-ops" role="radiogroup" aria-labelledby="ct-r-' + campo + '">' +
    itens.map(([v, txt]) =>
    '<label class="ct-op"><input type="radio" name="ct-' + campo + '" data-ct-campo="' + campo + '" value="' + v + '"' + (v === valor ? ' checked' : '') +
    (desligado ? ' disabled' : '') + '><span>' + esc(txt) + '</span></label>').join('') + '</div>';
  const campo = (id, ...miolo) => '<div class="campo ct-campo' + comErro(id) + '" data-ct-bloco="' + id + '">' + miolo.join('') + erroDe(id) + '</div>';

  function documentos(c) {
    return [0, 1].map(i => {
      const doc = c.docs[i];
      const bt = (act, txt) => '<button type="button" class="btn contorno" data-act="' + act + '" data-i="' + i + '" aria-label="' + txt +
        ' documento ' + (i + 1) + '">' + txt + '</button>';
      return '<div class="ct-doc"><span><b>Documento ' + (i + 1) + '</b> <small>' + esc(doc?.nome || 'Nenhum arquivo') +
        '</small></span><span class="ct-doc-bts">' +
        (doc ? bt('ct-doc-ver', 'Ver') + bt('ct-doc-tirar', 'Tirar') : bt('ct-doc-anexar', 'Anexar')) + '</span></div>';
    }).join('');
  }
  const linkCampo = (c, i) => '<div class="campo' + comErro('link' + i) + '"><div class="ct-link">' +
    entrada('link' + i, c.links[i], 'Link ' + (i + 1) + ': cole aqui o endereço',
    'inputmode="url" maxlength="500"', 'Link ' + (i + 1)) +
    '<button type="button" class="btn contorno" data-act="ct-link-abrir" data-i="' + i + '"' + (API.linkDe(c.links[i]).ok ? '' : ' hidden') +
      '>Abrir</button></div>' + erroDe('link' + i) + '</div>';

  function telaCadastro(lado, id = '', venc = '') {
    if (!API.termoAceito()) return telaTermo(lado);
    const L = D.LADOS[lado];
    const c = id ? API.obter(lado, id) : API.nova(lado);
    // Vencimento já pago ou recebido abre a conta com a tarja, e não o cadastro "em atraso".
    const feito = API.paga(lado, id, venc) ? venc : c && !API.abertaPrimeira(c) ? Object.keys(c.baixas).sort().at(-1) : '';
    if (feito) {
      history.replaceState(history.state, '', '#/' + lado + '/conta/' + id + '/' + feito);
      return telaPaga(lado, id, feito);
    }
    if (!c) return naoAchou(lado);
    erros = API.erros(c);
    const aberto = venc && API.vencimentos(c).includes(venc) ? venc : API.abertaPrimeira(c) || API.SEM_DATA;
    const travada = API.travada(c);
    const linha = API.vencimento(c, aberto);
    const ref = L.referencias
      ? opcoes('refTipo', [['comissoes', L.referencias[0]], ['outros', L.referencias[1]]], c.refTipo) +
        entrada('referencia', c.referencia, 'Outros: espaço para escrever', 'maxlength="120"', 'Outros: espaço para escrever')
      : entrada('referencia', c.referencia, '', 'maxlength="120"');
    const recorrencias = Object.entries(D.RECORRENCIAS).map(([v, txt]) => [v, txt || L.unico]);
    const situacao = aberto !== API.SEM_DATA && (linha.vencida || API.recorrente(c))
      ? '<p class="aviso ct-situacao">Vencimento aberto: <b>' + data(aberto) + '</b>' +
        (linha.vencida ? ' · em atraso · ' + moeda(linha.principal) + ' + multa ' + moeda(linha.multa) + ' = <b>' + moeda(linha.total) +
          '</b>' : '') + '</p>'
      : '';
    const miolo = '<div class="ct-form" data-ct-form data-lado="' + lado + '" data-id="' + esc(c.id) + '" data-venc="' + esc(aberto) + '">' + situacao +
      campo('inserida', rotulo(1, 'Data da inserção', 'inserida'), '<div class="inp ct-trava">🔒 ' +
        (c.id ? data(c.inserida) : 'O sistema já traz automático') + '</div>') +
      campo('quem', rotulo(2, L.quem + '?', 'quem'), entrada('quem', c.quem, '', 'maxlength="120"')) +
      campo(L.referencias ? 'refTipo' : 'referencia', rotulo(3, 'Qual a referência da conta?', L.referencias ? 'refTipo' : 'referencia'), ref) +
      campo('valor', rotulo(4, 'Qual o valor?', 'valor'), entrada('valor', c.valor == null ? '' : moeda(c.valor), 'R$ 0,00', 'inputmode="numeric"')) +
      campo('recorrencia', rotulo(5, 'Qual a recorrência?', 'recorrencia'), opcoes('recorrencia', recorrencias, c.recorrencia, travada)) +
      campo('venc', rotulo(6, 'Qual a data de vencimento?', 'venc'), entrada('venc', c.vencTxt, 'dd/mm/aaaa', 'inputmode="numeric" maxlength="10"' +
        (travada ? ' disabled' : '')),
        travada ? '<p class="ct-nota">Data e recorrência ficam travadas depois que a conta tem um registro de ' + L.feita + '.</p>' : '') +
      campo('multa', rotulo(7, 'Qual a multa por atraso? (%)', 'multa'), entrada('multa', c.multaTxt || API.mostrarMulta(c.multa), '0%',
        'inputmode="decimal" maxlength="7"')) +
      campo('forma', rotulo(8, L.como + '?', 'forma'), opcoes('forma', Object.entries(D.FORMAS), c.forma)) +
      campo('docs', rotulo(9, 'Anexar documento?', 'docs', 'Pode anexar até 2 documentos'), documentos(c)) +
      campo('links', rotulo(10, 'Anexar link de empresa ou app?', 'links', 'Até 2 anexos'), linkCampo(c, 0), linkCampo(c, 1)) +
      campo('obs', rotulo(11, 'Observações', 'obs'), cuidado(), '<textarea class="inp ct-linhas ' + (c.obs ? 'ok' : 'vazio') +
        '" rows="5" maxlength="1000" data-ct-campo="obs" aria-labelledby="ct-r-obs">' + esc(c.obs) + '</textarea>') +
      '<div class="rodape ct-rodape">' + voltar(id && listaDe(lado) ? listaDe(lado) : '') +
      '<button type="button" class="btn verm-cont" data-act="ct-cancelar" data-balao="ct-cancelar-' + lado + '">' + L.cancelar + '</button>' +
      '<button type="button" class="btn azul" data-act="ct-baixar" data-balao="ct-baixar-' + lado + '">' + L.confirmar + '</button></div></div>';
    return pagina({
      titulo: L.tituloCadastro, trilha: 'Contas › ' + L.nome + ' › Cadastro', voltar: '#/' + (id && listaDe(lado) ? listaDe(lado) : ''),
      miolo: '<div class="ct-duas">' + atalhos(lado) +
        cartao(L.cartao, miolo, '<span class="salvo" data-ct-salvo-geral role="status">' +
          (!c.id ? 'Salva automático' : Object.keys(erros).length ? '' : '✓ Salvo') + '</span>') + '</div>'
    });
  }

  // ---------- listas ----------
  const celula = (rot, valor, cls = '') => '<td data-rot="' + esc(rot) + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + valor + '</td>';
  const tabela = (cabecas, linhas, total, cls = '') => '<div class="ct-tabwrap"><table class="gadv ct-tab ' + cls + '"><thead><tr>' +
    cabecas.map(([txt, k = '']) => '<th scope="col"' + (k ? ' class="' + k + '"' : '') + '>' + esc(txt) + '</th>').join('') +
    '</tr></thead><tbody>' + linhas + '</tbody>' + (total ? '<tfoot><tr>' + total + '</tr></tfoot>' : '') + '</table></div>';
  const vazia = texto => '<p class="vazio-t ct-vazia">' + texto + '</p>';
  const abrir = (rota, quem) => '<td class="ct-abrir">' +
    UI.gbGrade({ ico: '📂', txt: 'Abrir', act: 'ct-ir', valor: rota, prim: true }).replace('<button ',
      '<button type="button" data-balao="ct-abrir" aria-label="Abrir conta: ' + esc(quem) + '" ') + '</td>';
  const nomeOu = v => esc(v || 'Não informado');

  const PERIODOS = { hoje: ['Hoje?', 'Contas de hoje'], semana: ['Na semana?', 'Contas da semana'], mes: ['No mês?', 'Contas do mês'] };
  function linhasAbertas(lado, itens, semVenc = false) {
    const L = D.LADOS[lado];
    const linhas = itens.map(i => '<tr>' + abrir(lado + '/cadastro/' + i.id + '/' + i.venc, i.quem || 'sem nome') + celula('Vencimento', '<b>' +
      (data(i.venc) || 'Sem data') + '</b>') +
      celula(L.quem, nomeOu(i.quem)) + celula('Referência da conta', nomeOu(i.referencia)) + celula(L.como, esc(D.FORMAS[i.forma] || 'Não informado')) +
      celula('Valor', '<b>' + moeda(i.principal) + '</b>', 'dir') + '</tr>').join('');
    const soma = itens.reduce((t, i) => t + i.principal, 0);
    return tabela([['Ações'], ['Vencimento'], [L.quem], ['Referência da conta'], [L.como], ['Valor', 'dir']], linhas,
      semVenc ? '' : '<td colspan="5">Total · ' + contas(itens.length) + '</td><td class="dir">' + moeda(soma) + '</td>');
  }
  function telaPeriodo(lado, qual) {
    const L = D.LADOS[lado];
    const atual = Object.hasOwn(PERIODOS, qual) ? qual : 'mes';
    guardarLista(lado + '/periodo/' + atual);
    const p = API.periodo(lado, atual);
    const semData = API.semData(lado);
    return pagina({
      titulo: 'CONTAS POR PERÍODO', trilha: 'Contas › ' + L.nome + ' › Hoje, na semana e no mês', nota: false, voltar: '#/' + lado + '/cadastro',
      miolo: '<div class="ct-grade-3">' + Object.entries(PERIODOS).map(([k, [txt]]) => {
        const t = API.periodo(lado, k);
        return irPara(lado + '/periodo/' + k, interroga + '<span><strong>' + txt + '</strong><b class="ct-total">' + moeda(t.principal) +
          '</b><small>' + contas(t.qtd) + '</small></span>',
          'ct-3d ct-3d-alto' + (k === atual ? ' on' : ''), 'ct-periodo-' + k).replace('<button ', '<button aria-pressed="' + (k === atual) + '" ');
      }).join('') + '</div>' +
        cartao(PERIODOS[atual][1], (p.qtd ? linhasAbertas(lado, p.itens) : vazia('Nenhuma conta em aberto neste período.')) +
          '<p class="ct-nota">' + NOTA + '</p><div>' + voltar(lado + '/cadastro') + '</div>') +
        (semData.length ? cartao('Contas sem data de vencimento', '<p class="mp">Elas ficam fora dos totais até você informar a data.</p>' +
          linhasAbertas(lado, semData, true)) : '')
    });
  }

  const faixaAzul = (titulo, sub, rot, valor) => '<div class="ct-faixa"><div><h2>' + esc(titulo) + '</h2><p>' + esc(sub) +
    '</p></div><div class="ct-faixa-total"><small>' + esc(rot) +
    '</small><b>' + valor + '</b></div></div>';

  function telaVencidas(lado) {
    const L = D.LADOS[lado];
    guardarLista(lado + '/vencidas');
    const v = API.vencidas(lado);
    const linhas = v.itens.map(i => '<tr>' + celula('Vencimento', '<b>' + data(i.venc) + '</b>') +
      celula(L.quem, irPara(lado + '/cadastro/' + i.id + '/' + i.venc, nomeOu(i.quem), 'lk ct-lk', 'ct-vencida')) + celula('Referência da conta',
        nomeOu(i.referencia)) +
      celula('Valor principal', moeda(i.principal), 'dir') + celula('Multa', '<b>' + moeda(i.multa) + '</b>', 'dir ct-multa') +
      celula('Valor com multa', '<b>' + moeda(i.total) + '</b>', 'dir ct-com-multa') + '</tr>').join('');
    const total = '<td colspan="3">Total · ' + contas(v.qtd) + '</td>' + celula('Valor principal', moeda(v.principal), 'dir') + celula('Multa',
      moeda(v.multa), 'dir') +
      celula('Valor com multa', moeda(v.total), 'dir');
    return pagina({
      titulo: 'CONTAS VENCIDAS', trilha: 'Contas › ' + L.nome + ' › Vencidas', nota: false, voltar: '#/' + lado + '/cadastro',
      miolo: '<section class="ct-relatorio">' + faixaAzul('Contas em atraso', v.qtd + (v.qtd === 1 ? ' conta vencida' : ' contas vencidas'),
        'Total com multa', moeda(v.total)) +
        '<div class="ct-relatorio-corpo">' + (v.qtd
        ? '<p class="aviso">Clique na conta para abrir o cadastro da conta vencida.</p>' + tabela([['Vencimento'], [L.quem], ['Referência da conta'],
          ['Valor principal', 'dir'],
          ['Multa', 'dir'], ['Valor com multa', 'dir']], linhas, total, 'ct-tab-vencidas')
        : vazia('Nenhuma conta em atraso.')) + '<p class="ct-nota">' + NOTA + '</p></div></section><div>' + voltar(lado + '/cadastro') + '</div>'
    });
  }

  function telaAnual(lado, anoPedido, mes) {
    const L = D.LADOS[lado];
    const { lista, inicial } = API.anos(lado);
    const ano = lista.includes(anoPedido) ? anoPedido : inicial;
    if (/^(0[1-9]|1[0-2])$/.test(mes || '')) return telaMes(lado, ano, mes);
    const r = API.anual(lado, ano);
    const maior = Math.max(...r.meses.map(m => m.total), 1);
    const linhas = r.meses.map(m => '<div class="ct-mes"><span class="ct-mes-nome">' +
      (m.qtd ? irPara(lado + '/anual/' + ano + '/' + m.mes, m.nome, 'ct-mes-bt', 'ct-mes') : m.nome) + '</span>' +
      '<span class="ct-barra" aria-hidden="true"><i style="width:' + Math.round((m.total / maior) * 1000) / 10 + '%"></i></span>' +
      '<span class="ct-mes-qtd">' + contas(m.qtd) + '</span><b class="ct-mes-valor">' + moeda(m.total) + '</b></div>').join('');
    return pagina({
      titulo: 'RESUMO DAS CONTAS ANUAL', trilha: 'Contas › ' + L.nome + ' › Resumo das contas anual', nota: false, voltar: '#/' + lado + '/cadastro',
      miolo: '<div class="abas" role="group" aria-label="Ano do resumo">' + lista.map(a => irPara(lado + '/anual/' + a, a, a === ano ? 'on' : '', 'ct-ano')
        .replace('<button ', '<button aria-pressed="' + (a === ano) + '" ')).join('') + '</div>' +
        '<section class="ct-relatorio">' + faixaAzul('Contas ' + L.feitas + ' em ' + ano, 'Janeiro a dezembro', 'Total ' + L.feito + ' no ano',
          moeda(r.total)) + linhas +
        '<p class="ct-nota ct-nota-anual">Dados de exemplo.</p></section><div>' + voltar(lado + '/cadastro') + '</div>'
    });
  }
  function telaMes(lado, ano, mes) {
    const L = D.LADOS[lado];
    guardarLista(lado + '/anual/' + ano + '/' + mes);
    const r = API.doMes(lado, ano + '-' + mes);
    const nomeMes = D.MESES[Number(mes) - 1];
    const linhas = r.itens.map(i => '<tr>' + abrir(lado + '/conta/' + i.id + '/' + i.venc, i.quem || 'sem nome') + celula(L.data, '<b>' + data(i.em) +
      '</b>') +
      celula('Vencimento', data(i.venc) || 'Sem data') + celula(L.quem, nomeOu(i.quem)) + celula('Referência da conta', nomeOu(i.referencia)) +
      celula('Valor ' + L.feito, '<b>' + moeda(i.total) + '</b>', 'dir') + '</tr>').join('');
    return pagina({
      titulo: L.tituloFeitas, trilha: 'Contas › ' + L.nome + ' › Resumo das contas anual › ' + nomeMes, nota: false, voltar: '#/' + lado + '/anual/' + ano,
      miolo: cartao('Contas ' + L.feitas + ' em ' + nomeMes.toLowerCase() + ' de ' + ano, (r.qtd
        ? tabela([['Ações'], [L.data], ['Vencimento'], [L.quem], ['Referência da conta'], ['Valor ' + L.feito, 'dir']], linhas,
          '<td colspan="5">Total · ' + contas(r.qtd) + '</td><td class="dir">' + moeda(r.total) + '</td>')
        : vazia('Nenhuma conta ' + L.feita + ' neste mês.')) + '<p class="ct-nota">' + NOTA + '</p><div>' + voltar(lado + '/anual/' + ano) + '</div>')
    });
  }

  // ---------- conta paga ou recebida ----------
  function telaPaga(lado, id, venc) {
    const L = D.LADOS[lado];
    const b = API.paga(lado, id, venc);
    if (!b) return naoAchou(lado);
    const item = (rot, valor) => '<div class="ct-dado"><small>' + esc(rot) + '</small><b>' + valor + '</b></div>';
    return pagina({
      titulo: L.tituloFeita, trilha: 'Contas › ' + L.nome + ' › Conta ' + L.feita, voltar: '#/' + (listaDe(lado) || lado + '/periodo/mes'),
      miolo: '<div class="ct-form" data-ct-form data-lado="' + lado + '" data-id="' + esc(id) + '" data-venc="' + esc(venc) + '">' +
        '<section class="card form ct-card ct-paga"><div class="ct-card-topo"><h2>' + L.cartao + '</h2></div>' +
        '<div class="ct-tarja" role="status"><span aria-hidden="true">✔</span> ' + L.tarja + '</div><div class="ct-dados">' +
        item(L.quem, nomeOu(b.quem)) + item('Referência da conta', nomeOu(b.referencia)) +
        item('Valor', moeda(b.total) + (b.multa ? ' <span class="ct-detalhe">(' + moeda(b.principal) + ' + multa ' + moeda(b.multa) + ')</span>' : '')) +
        item('Recorrência', esc(b.recorrencia === 'unico' ? L.unico : D.RECORRENCIAS[b.recorrencia] || 'Não informado')) +
        item('Data de vencimento', data(b.venc) || 'Sem data') + item(L.comoFoi, esc(D.FORMAS[b.forma] || 'Não informado')) + '</div></section>' +
        '<div class="ct-pe">' + voltar(listaDe(lado) || lado + '/periodo/mes') +
        '<button type="button" class="btn verm-cont" data-act="ct-desfazer" data-balao="ct-desfazer">' + L.desfazer + '</button></div></div>'
    });
  }

  // ---------- contas bancárias e Pix ----------
  let editando = ''; // conta bancária aberta para corrigir
  let rascunhoBanco = null;
  const CAMPOS_BANCO = [['titular', '1. Nome do titular'], ['banco', '2. Banco'], ['agencia', '3. Agência'], ['conta', '4. Número da conta']];
  let salvandoBanco = false;
  function largarBanco() {
    editando = '';
    rascunhoBanco = null;
    API.guardarRascunhoBanco(null);
  }
  function telaBancos(lado) {
    const L = D.LADOS[lado];
    const guardado = rascunhoBanco ? null : API.rascunhoBanco();
    if (guardado) {
      editando = guardado.id;
      rascunhoBanco = guardado.dados;
    }
    if (editando && !API.banco(editando)) editando = '';
    const b = rascunhoBanco || API.banco(editando) || {};
    const lista = API.bancos();
    const sel = API.bancoSelecionado()?.id;
    const texto = ([k, rot], fim = '') => '<label class="campo ct-campo"><span class="rot">' + rot + '</span><input class="inp ' + (b[k] ? 'ok' : 'vazio') +
      '" data-ct-banco="' + k +
      '" value="' + esc(b[k] || '') + '" maxlength="120" autocomplete="off">' + fim + '</label>';
    const linhas = lista.map(x => '<tr>' + celula('Selecione', '<input type="radio" name="ct-banco-sel" data-ct-sel="' + esc(x.id) + '"' +
      (x.id === sel ? ' checked' : '') +
      ' aria-label="Selecionar ' + esc(x.banco || 'conta') + '">') + celula('Titular', nomeOu(x.titular)) + celula('Banco', nomeOu(x.banco)) +
        celula('Agência', nomeOu(x.agencia)) +
      celula('Conta', nomeOu(x.conta)) + celula('Tipo', esc(API.tipoCurto(x.tipo) || 'Não informado')) + celula('Chave Pix', nomeOu(x.pix),
        'ct-pix-cel') + '</tr>').join('');
    return pagina({
      titulo: 'MINHAS CONTAS BANCÁRIAS', trilha: 'Contas › ' + L.nome + ' › Minhas contas bancárias', nota: false, voltar: '#/' + lado + '/cadastro',
      miolo: cartao(editando ? 'Corrigir conta bancária' : 'Cadastro da conta bancária', cuidado() + CAMPOS_BANCO.map(x => texto(x)).join('') +
        '<div class="campo ct-campo"><span class="rot" id="ct-r-tipo">5. Tipo de conta</span>' +
          '<div class="ct-ops" role="radiogroup" aria-labelledby="ct-r-tipo">' +
        Object.entries(D.TIPOS_CONTA).map(([v, txt]) => '<label class="ct-op"><input type="radio" name="ct-tipo" data-ct-banco="tipo" value="' + v +
          '"' + (b.tipo === v ? ' checked' : '') +
          '><span>' + txt + '</span></label>').join('') + '</div></div>' + texto(['pix', '6. Chave Pix'],
            '<span class="erro" data-ct-erro="pix" role="alert"></span>') +
        '<div class="rodape">' + voltar(lado + '/cadastro') + '<button type="button" class="btn azul" data-act="ct-banco-salvar">Salvar</button></div>') +
        cartao('Contas bancárias cadastradas', (lista.length
          ? tabela([['Selecione'], ['Titular'], ['Banco'], ['Agência'], ['Conta'], ['Tipo'], ['Chave Pix']], linhas, '', 'ct-tab-bancos')
          : vazia('Nenhuma conta bancária cadastrada.')) + '<p class="ct-nota">' + contas(lista.length) +
            ' de teste, com dados de exemplo.</p><div class="linha">' +
          '<button type="button" class="btn azul" data-act="ct-pix-abrir" data-v="' + lado + '">Copiar Pix para envio</button>' +
          '<button type="button" class="btn contorno" data-act="ct-banco-corrigir">Corrigir conta selecionada</button></div>')
    });
  }
  function telaPix(lado, id) {
    const b = API.banco(id);
    if (!b) return naoAchou(lado);
    const linha = (rot, v) => paragrafo('<b>' + rot + ': ' + nomeOu(v) + '</b>');
    const pix = API.pixDe(b.pix);
    return pagina({
      titulo: 'COPIAR PIX PARA ENVIO', trilha: 'Contas › ' + D.LADOS[lado].nome + ' › Minhas contas bancárias › Pix', nota: false, voltar: '#/' + lado + '/bancos',
      miolo: '<div class="ct-carta-pix">' + carta({
        titulo: 'DADOS DA CONTA PARA PIX', att: API.dono().nome, de: paraUsuario(), para: 'Quem vai pagar',
        corpo: linha('Titular', b.titular) + linha('Banco', b.banco) + linha('Agência', b.agencia) + linha('Conta', b.conta) + linha('Tipo',
          API.tipoCurto(b.tipo)) +
          '<div class="ct-pix"><small>Chave Pix</small><b>' + nomeOu(b.pix) + '</b></div>' + (pix.ok ? '' : '<div class="erro" role="alert">' +
            esc(pix.erro) + '</div>') +
          botaoCarta('COPIAR PIX PARA ENVIO', 'ct-pix-copiar', b.id)
      }) + '</div><div class="ct-carta-pe">' + voltar(lado + '/bancos') + '<p class="ct-nota">Confira o titular antes de copiar.' +
        (pix.ok ? ' Tipo da chave: ' + pix.tipo + '.' : '') + '</p></div>'
    });
  }

  // ---------- mensagens que o usuário recebe (prévia) ----------
  function telaAvisos(lado) {
    const L = D.LADOS[lado];
    const { reg, papel } = API.dono();
    const recebe = !!reg && !!window.ApiTodasMensagens?.liberado(papel);
    const antiga = API.avisos().find(a => a.lado === lado && a.tipo === 'tres-anos');
    return pagina({
      titulo: 'MENSAGENS DE CONTAS', trilha: 'Contas › ' + L.nome + ' › Prévia das mensagens', nota: false, voltar: '#/',
      miolo: '<p class="aviso ct-previa"><b>Prévia das mensagens automáticas.</b> ' + (recebe
        ? 'O alerta do dia também chega em Minhas Mensagens, na sua área de trabalho.'
        : 'Este tipo de conta ainda não recebe avisos em Minhas Mensagens: a prévia aparece só aqui.') +
          '</p><div class="ct-grade-2 ct-avisos"><section><h2>No dia do vencimento</h2>' +
        carta({ titulo: L.alerta.titulo, codigo: L.alerta.codigo, att: 'Equipe Love Sale', de: REDE, para: paraUsuario(),
          corpo: textoCarta(L.alerta) + botaoCarta('IR PARA CONTAS?', 'ct-ir', lado + '/periodo/hoje') }) +
        '</section><section><h2>Quando a conta chega em 3 anos</h2>' +
        carta({ titulo: M['tres-anos'].titulo, codigo: M['tres-anos'].codigo, att: 'Equipe Love Sale', de: REDE, para: paraUsuario(),
          corpo: paragrafo('Conta: ' + esc(antiga?.referencia || L.referenciaExemplo)) + textoCarta(M['tres-anos']) +
            botaoCarta('CADASTRAR NOVAMENTE', 'ct-ir', lado + '/cadastro') }) +
        '</section></div><div>' + voltar('') + '</div>'
    });
  }

  // ---------- rotas ----------
  const TELAS = {
    cadastro: ['Cadastro', telaCadastro], periodo: ['Contas por período', telaPeriodo], vencidas: ['Contas vencidas', telaVencidas],
      anual: ['Resumo das contas anual', telaAnual],
    conta: ['Conta com tarja', telaPaga], bancos: ['Minhas contas bancárias', telaBancos], pix: ['Copiar Pix para envio', telaPix],
      avisos: ['Mensagens de Contas', telaAvisos]
  };
  function partes() {
    const [lado = '', tela = '', ...resto] = LS.rota().split('/');
    if (!Object.hasOwn(D.LADOS, lado)) return { lado: '', tela: '', resto: [], perdida: !!lado };
    return { lado, tela: tela || 'cadastro', resto, perdida: !!tela && !Object.hasOwn(TELAS, tela) };
  }
  const EXEMPLO_PREENCHER = { pagar: ['Conta de luz', 32000], receber: ['Aluguel do imóvel', 250000] };
  const telasComPreencher = ['cadastro', 'bancos'];
  LS.app = {
    modulo: { codigo: 'contas', nome: 'Contas', ns: API.NS },
    tela() {
      const { lado, tela, perdida } = partes();
      if (!lado || perdida) return { id: 'selecao', nome: 'Contas' };
      return { id: 'contas-' + tela, nome: TELAS[tela][0] + ' · ' + D.LADOS[lado].nome };
    },
    render() {
      erros = {};
      if (!API.dono()) return semSessao();
      const { lado, tela, resto, perdida } = partes();
      if (perdida) return naoAchou(lado);
      // Sair da tela larga a digitação que não foi salva. O F5 não passa por aqui: ela volta guardada.
      if (tela !== 'bancos' && (editando || rascunhoBanco)) largarBanco();
      return lado ? TELAS[tela][1](lado, ...resto) : telaSelecao();
    },
    podeReiniciar: () => !!API.dono(),
    podePreencher() {
      const { tela } = partes();
      return telasComPreencher.includes(tela) && (tela !== 'cadastro' || API.termoAceito());
    },
    textoReiniciar: () => 'Voltar as suas contas para os dados de exemplo e pedir o aceite do termo de novo? As contas de outros usuários não mudam.',
    reiniciar() {
      if (trocouDePessoa() || !API.dono()) return;
      API.reiniciar();
      editando = '';
      rascunhoBanco = null;
      LS.ir('');
      LS.toast('Dados de exemplo de volta.');
    },
    // Completa só o que falta: o que a pessoa digitou fica como está.
    preencher() {
      if (trocouDePessoa() || !API.dono()) return;
      const { lado, tela, resto } = partes();
      if (tela === 'bancos') {
        const exemplo = { titular: 'Usuário Exemplo A', banco: 'Banco Exemplo 4', agencia: '0004', conta: '00004-4', tipo: 'corrente',
          pix: 'teste4@example.invalid' };
        const atual = rascunhoBanco || API.banco(editando) || {};
        rascunhoBanco = Object.fromEntries(Object.entries(exemplo).map(([k, v]) => [k, String(atual[k] || '').trim() ? atual[k] : v]));
        API.guardarRascunhoBanco(rascunhoBanco, editando);
        return LS.render();
      }
      const [referencia, valor] = EXEMPLO_PREENCHER[lado];
      let id = resto[0] || form().id || '';
      const c = (id && API.obter(lado, id)) || API.nova(lado);
      const cheio = { quem: c.quem.trim(), referencia: c.referencia.trim() || c.refTipo === 'comissoes', valor: c.valor != null, recorrencia: c.recorrencia,
        venc: c.vencTxt, multa: c.multaTxt || c.multa != null, forma: c.forma, link0: c.links[0].trim(), obs: c.obs.trim() };
      const campos = { quem: D.PESSOA[lado] + 'J', referencia, valor: String(valor), recorrencia: 'mensal', venc: data(API.hoje()), multa: '2',
        forma: 'pix', link0: 'https://exemplo-j.example.invalid', obs: 'Conta de teste' };
      for (const [campoId, v] of Object.entries(campos)) if (!cheio[campoId]) id = API.salvarCampo(lado, id, campoId, v).id || id;
      LS.ir(lado + '/cadastro/' + id);
      LS.toast('Os campos vazios foram preenchidos com dados de exemplo.');
    }
  };

  // ---------- salvar automático ----------
  const form = () => document.querySelector('[data-ct-form]')?.dataset || {};
  // Contorno vermelho e frase curta embaixo (classe .tem-erro do kit). Sem texto, o erro sai.
  function erroNoCampo(campoId, texto) {
    const el = document.querySelector('[data-ct-erro="' + campoId + '"]');
    if (!el) return;
    el.textContent = texto || '';
    const caixa = el.closest('.campo');
    caixa.classList.toggle('tem-erro', !!texto);
    if (texto) caixa.querySelector('.inp')?.setAttribute('aria-invalid', 'true');
    else caixa.querySelector('.inp')?.removeAttribute('aria-invalid');
  }
  function mostrarSalvo(campoId, r) {
    const { lado, id } = form();
    const c = id ? API.obter(lado, id) : null;
    const errados = c ? API.erros(c) : {};
    document.querySelectorAll('[data-ct-salvo]').forEach(x => {
      x.textContent = '';
    });
    const bloco = document.querySelector('[data-ct-campo="' + campoId + '"]')?.closest('[data-ct-bloco]')?.dataset.ctBloco || campoId;
    const perto = document.querySelector('[data-ct-salvo="' + bloco + '"]');
    if (perto && r.ok && !errados[campoId]) perto.textContent = '✓ Salvo';
    // O aviso do alto fala da conta toda: com algum campo errado, ele não aparece.
    const geral = document.querySelector('[data-ct-salvo-geral]');
    if (geral) geral.textContent = r.ok && !Object.keys(errados).length ? '✓ Salvo' : '';
  }
  // A conta nova ganha endereço próprio no primeiro campo: com F5, tudo continua na tela.
  function fixarEndereco(id) {
    const f = document.querySelector('[data-ct-form]');
    if (!f || f.dataset.id) return;
    f.dataset.id = id;
    history.replaceState(history.state, '', '#/' + f.dataset.lado + '/cadastro/' + id);
  }
  function salvar(campoId, valor) {
    const { lado, id = '' } = form();
    const r = API.salvarCampo(lado, id, campoId, valor);
    if (r.id) fixarEndereco(r.id);
    // Data ou repetição nova: vale o primeiro vencimento em aberto, e não o que estava na tela.
    if (r.ok && ['venc', 'recorrencia'].includes(campoId)) document.querySelector('[data-ct-form]').dataset.venc = '';
    erroNoCampo(campoId, r.erro);
    mostrarSalvo(campoId, r);
    return r;
  }
  // Data e link só mostram o erro quando a pessoa termina de digitar.
  const conferir = campoId => {
    const c = API.obter(form().lado, form().id);
    if (c) erroNoCampo(campoId, API.erros(c)[campoId]);
  };
  document.addEventListener('input', ev => {
    const el = ev.target;
    if (el.matches('[data-ct-banco]')) return digitouBanco(el);
    const id = el.dataset?.ctCampo;
    if (!id || el.type === 'radio') return;
    if (id === 'valor') el.value = API.lerMoeda(el.value) == null ? '' : moeda(API.lerMoeda(el.value));
    if (id === 'venc') el.value = LS.mascara('data', el.value);
    el.classList.toggle('vazio', !el.value);
    el.classList.toggle('ok', !!el.value);
    const r = salvar(id, el.value);
    if (id === 'referencia' && r.ok && el.value.trim()) document.querySelector('[data-ct-campo="refTipo"][value="outros"]')?.click();
    if (id === 'venc' && el.value.length === 10) conferir('venc');
    if (/^link[01]$/.test(id)) el.parentElement.querySelector('[data-act="ct-link-abrir"]').hidden = !API.linkDe(el.value).ok;
  });
  // Depois do F5 no meio da digitação: a multa que está aceita vira o ponto de partida.
  document.addEventListener('focusin', ev => {
    if (ev.target.dataset?.ctCampo === 'multa' && form().id) API.confirmarMulta(form().lado, form().id);
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.matches('[data-ct-sel]')) return void API.selecionarBanco(el.dataset.ctSel);
    if (el.matches('[data-ct-banco]')) return digitouBanco(el);
    const id = el.dataset?.ctCampo;
    if (!id) return;
    if (el.type === 'radio') return void salvar(id, el.value);
    if (id === 'multa' && API.lerMulta(el.value) !== undefined) {
      el.value = API.mostrarMulta(API.lerMulta(el.value));
      API.confirmarMulta(form().lado, form().id);
    }
    if (/^(venc|link[01])$/.test(id)) conferir(id);
  });
  function digitouBanco(el) {
    rascunhoBanco = { ...(rascunhoBanco || API.banco(editando) || {}), [el.dataset.ctBanco]: el.value };
    API.guardarRascunhoBanco(rascunhoBanco, editando);
    if (el.dataset.ctBanco === 'pix') erroNoCampo('pix', '');
    if (el.type === 'radio') return;
    el.classList.toggle('vazio', !el.value);
    el.classList.toggle('ok', !!el.value);
  }

  // ---------- ações ----------
  LS.acao('ct-ir', el => {
    if (el.dataset.v === 'home') return LS.irHome();
    LS.ir(el.dataset.v || '');
  });
  LS.acao('ct-area', () => {
    location.href = LS.raiz + API.dono().area;
  });
  LS.acao('ct-mensagens', () => {
    location.href = LS.raiz + API.dono().mensagens;
  });
  LS.acao('sair', () => {
    if (API.dono()?.adm) LS.auth.sair();
    else LS.contaCadastro.sair();
    LS.irHome();
  });
  // Com outra sessão aberta, o login volta para a Home sem perguntar nada: por isso todas são encerradas antes.
  LS.acao('ct-entrar-de-novo', () => {
    LS.auth.sair();
    LS.contaCadastro.sair();
    API.dono(); // sem sessão nenhuma, a aba esquece as que estavam abertas
    location.href = LS.raiz + 'app/login/index.html';
  });
  LS.acao('tutorial', () => UI.tutorial({ subtitulo: 'Contas a pagar e a receber', chave: 'ls-tutorial-contas', secoes: D.TUTORIAL }));
  LS.acao('ct-ver-termo', () => LS.modal(LS.popup('contas-termo')));
  LS.acao('ct-aceitar', () => {
    const r = API.aceitarTermo(document.getElementById('ct-aceite').checked);
    if (r.erro) {
      document.getElementById('ct-aceite-erro').textContent = r.erro;
      return;
    }
    LS.render();
    window.scrollTo(0, 0);
  });

  LS.acao('ct-baixar', () => {
    const { lado, id } = form();
    if (!id) return LS.toast('Preencha a conta antes de continuar.');
    const L = D.LADOS[lado];
    // A data pode ter mudado nesta tela: vale o vencimento que está aberto agora.
    const c = API.obter(lado, id);
    if (!c) return LS.render();
    if (API.semNada(c)) return LS.toast('Preencha a conta antes de continuar.');
    if (API.erros(c).multa) {
      erroNoCampo('multa', API.erros(c).multa);
      document.querySelector('[data-ct-campo="multa"]').focus();
      return LS.toast('Corrija a multa antes de continuar.');
    }
    const venc = API.vencimentos(c).includes(form().venc) ? form().venc : API.abertaPrimeira(c);
    if (!venc || c.baixas[venc]) return LS.toast('Esta conta já foi registrada como ' + L.feita + '.');
    const v = API.vencimento(c, venc);
    let clicou = false;
    const pergunta = LS.popup(L.pergunta);
    LS.modal({
      ...pergunta,
      corpo: '<p class="mp"><b>' + nomeOu(v.quem) + '</b> · ' + nomeOu(v.referencia) + '</p><p class="mp">Vencimento: ' + (data(venc) || 'sem data') +
        '<br>Valor: <b>' + moeda(v.total) + '</b>' +
        (v.multa ? ' (' + moeda(v.principal) + ' + multa ' + moeda(v.multa) + ')' : '') + '</p>' + pergunta.corpo,
      botoes: [{ txt: 'Voltar', cls: 'contorno' }, { txt: L.sim, cls: 'azul', fn: caixa => {
        if (clicou) return false;
        clicou = true;
        caixa.querySelectorAll('.mpe button').forEach(b => {
          b.disabled = true;
        });
        const r = API.baixar(lado, id, venc);
        if (r.erro) return LS.toast(r.erro);
        LS.ir(lado + '/conta/' + id + '/' + venc);
      } }]
    });
  });
  LS.acao('ct-desfazer', () => {
    const { lado, id, venc } = form();
    const L = D.LADOS[lado];
    LS.modal({
      ...LS.popup(API.cancelada(lado, id) ? 'contas-desfazer-cancelada' : 'contas-desfazer', { registro: lado === 'pagar' ? 'pagamento' : 'recebimento' }),
      botoes: [{ txt: 'Voltar', cls: 'contorno' }, { txt: 'Desfazer', cls: 'verm', fn: () => {
        const r = API.desfazer(lado, id, venc);
        if (r.erro) return LS.toast(r.erro);
        LS.ir(lado + '/cadastro/' + id + '/' + venc, () => LS.toast('Desfeito. A conta está em aberto de novo.'));
      } }]
    });
  });
  LS.acao('ct-cancelar', () => {
    const { lado, id } = form();
    const L = D.LADOS[lado];
    if (!id) return LS.toast('Esta conta ainda não foi preenchida: não há o que cancelar.');
    const c = API.obter(lado, id);
    if (!c) return LS.render();
    LS.modal({
      ...LS.popup('contas-cancelar' + (API.recorrente(c) ? '-recorrente' : '') + (API.travada(c) ? '-registrada' : ''),
        { tipo: lado, situacao: L.feito }),
      botoes: [{ txt: 'Voltar', cls: 'contorno' }, { txt: 'Sim, cancelar conta', cls: 'verm', fn: () => {
        const r = API.cancelar(lado, id);
        if (r.erro) return LS.toast(r.erro);
        LS.ir(listaDe(lado) || lado + '/periodo/mes', () => LS.toast('Conta cancelada.'));
      } }]
    });
  });

  // Documentos: PDF e imagem, com o pop-up de anexo do kit.
  LS.acao('ct-doc-anexar', el => {
    const i = Number(el.dataset.i);
    LS.campos.anexar({
      nome: 'Documento ' + (i + 1),
      fn: (file, caixa) => {
        const pessoa = chaveAtual;
        LS.campos.persistirArquivo(file).then(ref => {
          if (trocouDePessoa() || pessoa !== chaveAtual) return;
          const { lado, id = '' } = form();
          const r = API.salvarDocumento(lado, id, i, { nome: file.name, ref });
          if (r.erro) throw new Error(r.erro);
          fixarEndereco(r.id);
          LS.fecharModal();
          LS.render();
          mostrarSalvo('docs', r);
        }).catch(e => {
          const erro = caixa.querySelector('.anexo-erro');
          erro.hidden = false;
          erro.textContent = e.message || 'Não foi possível salvar o arquivo.';
        });
        return false;
      }
    });
  });
  LS.acao('ct-doc-ver', async el => {
    const { lado, id } = form();
    const i = Number(el.dataset.i);
    const doc = API.obter(lado, id)?.docs[i];
    if (!doc) return;
    const exemplo = doc.ref === 'exemplo';
    const pessoa = chaveAtual;
    if (!exemplo) await LS.campos.carregarArquivo(doc.ref, doc.ref);
    if (trocouDePessoa() || pessoa !== chaveAtual) return;
    LS.campos.verArquivo('Documento ' + (i + 1), doc.nome, exemplo ? 'ct-doc-exemplo' : doc.ref, exemplo);
  });
  LS.acao('ct-doc-tirar', el => {
    const { lado, id } = form();
    const i = Number(el.dataset.i);
    LS.modal({
      ...LS.popup('contas-tirar-documento', { numero: i + 1 }),
      botoes: [{ txt: 'Voltar', cls: 'contorno' }, { txt: 'Tirar', cls: 'verm', fn: () => {
        const r = API.salvarDocumento(lado, id, i, null);
        LS.render();
        mostrarSalvo('docs', r);
      } }]
    });
  });
  LS.acao('ct-link-abrir', el => {
    const r = API.linkDe(document.querySelector('[data-ct-campo="link' + el.dataset.i + '"]').value);
    if (!r.ok) return LS.toast(r.erro || 'Informe o endereço.');
    const aviso = LS.popup('contas-site-de-fora');
    LS.modal({
      ...aviso,
      corpo: aviso.corpo + '<p class="mp quebra-tudo"><b>' + esc(r.site) + '</b><br>' + esc(r.url) + '</p>',
      botoes: [{ txt: 'Voltar', cls: 'contorno' }, { txt: 'Abrir site', cls: 'azul', fn: () => {
        window.open(r.url, '_blank', 'noopener,noreferrer');
      } }]
    });
  });

  // Contas bancárias e Pix.
  LS.acao('ct-banco-salvar', () => {
    if (salvandoBanco) return; // segundo clique do clique duplo: ele cairia no formulário já limpo
    const r = API.salvarBanco(rascunhoBanco || API.banco(editando) || {}, editando);
    if (r.erro) {
      if (r.campo !== 'pix') return LS.toast(r.erro);
      erroNoCampo('pix', r.erro);
      return document.querySelector('[data-ct-banco="pix"]').focus();
    }
    salvandoBanco = true;
    setTimeout(() => {
      salvandoBanco = false;
    }, 600);
    largarBanco();
    LS.render();
    LS.toast('Conta bancária salva.');
  });
  LS.acao('ct-banco-corrigir', () => {
    const b = API.bancoSelecionado();
    if (!b) return LS.toast('Selecione uma conta bancária.');
    largarBanco();
    editando = b.id;
    LS.render();
    window.scrollTo(0, 0);
    document.querySelector('[data-ct-banco="titular"]').focus();
  });
  LS.acao('ct-pix-abrir', el => {
    const b = API.bancoSelecionado();
    if (!b) return LS.toast('Selecione uma conta bancária.');
    if (!b.pix) return LS.toast('Esta conta não tem chave Pix. Use "Corrigir conta selecionada".');
    LS.ir(el.dataset.v + '/pix/' + b.id);
  });
  LS.acao('ct-pix-copiar', async el => {
    const b = API.banco(el.dataset.v);
    if (!b) return LS.render();
    const pix = API.pixDe(b.pix);
    if (!pix.ok) return LS.toast(pix.erro);
    try {
      await navigator.clipboard.writeText(API.textoPix(b));
      LS.toast('Mensagem copiada. Titular: ' + (b.titular || 'não informado') + '.');
    } catch {
      const aviso = LS.popup('contas-copiar');
      LS.modal({ ...aviso, corpo: aviso.corpo + '<textarea class="inp" rows="12" readonly>' +
        esc(API.textoPix(b)) + '</textarea>' });
    }
  });

  // ---------- balões abertos, sincronia entre abas e início ----------
  if (LS.baloes) {
    const receber = LS.baloes.receber;
    LS.baloes.receber = itens => {
      receber(itens);
      document.querySelectorAll('[data-ct-balao]').forEach(el => {
        el.textContent = textoBalao(el.dataset.ctBalao);
      });
    };
  }
  // Outra sessão surgiu ou mudou: a tela pede para entrar de novo, e nada do que estava aberto, digitado ou selecionado passa adiante.
  let chaveAtual = API.dono()?.chave || '';
  function trocouDePessoa() {
    const agora = API.dono()?.chave || '';
    if (agora === chaveAtual) return false;
    chaveAtual = agora;
    editando = '';
    rascunhoBanco = null; // o rascunho guardado continua sendo só de quem digitou
    salvandoBanco = false;
    guardarLista('');
    LS._depoisIr = null;
    LS.fecharModal();
    const { lado, tela } = partes();
    const semCodigo = { cadastro: 'cadastro', conta: 'periodo/mes', pix: 'bancos' }[tela]; // telas com o código de uma conta no endereço
    if (lado && semCodigo) history.replaceState(null, '', '#/' + lado + '/' + semCodigo);
    LS.render();
    return true;
  }
  window.addEventListener('storage', trocouDePessoa);
  window.addEventListener('pageshow', ev => ev.persisted && trocouDePessoa());
  // O aviso de outra aba pode chegar depois do clique ou da tecla: a pessoa é conferida antes de qualquer ação.
  for (const tipo of ['input', 'change', 'click', 'focusin']) {
    window.addEventListener(tipo, ev => {
      if (!ev.target.closest?.('#app, #modal') || !trocouDePessoa()) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }, true);
  }
  document.addEventListener('DOMContentLoaded', () => {
    LS.render();
    if (API.dono()) API.entregarAvisos();
  });
})();
