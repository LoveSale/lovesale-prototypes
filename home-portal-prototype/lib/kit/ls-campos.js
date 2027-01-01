/* Love Sale · Design Kit · campos do formulário (ls-campos.js)
   Um campo é descrito por um objeto e o kit desenha sempre o mesmo HTML:
     { id, l (rótulo), tipo, req (padrão: true), span (1 a 3), se: d => mostrar?, ph, mask, opcoes, max, exclusivo, travado, dica }
   Tipos: texto · email · senha · area · select · chips (1 opção) · multi (várias) · bool (Sim/Não) · aceite (1 caixa) · checks (lista de caixas) · upload · info
   Máscaras (mask): cpf · cnpj · doc (CPF ou CNPJ conforme d.tipo_pessoa) · cep · tel · data · hora (09:00) · moeda · num
   enderecoCep (no campo do CEP) preenche rua, bairro, cidade e estado: { prefixo ou sufixo, logradouro, cidade, cidadeUf, estado, numero, soDaLista }
   select com muitas opções (mais de 7: cidades, estados, bancos…) já deixa digitar para achar · busca: 'texto de ajuda' troca o texto ou
   liga a busca em lista curta · busca: false desliga · semRotulo: a pergunta é o próprio título da seção · abaixo: o campo aberto por
   Sim/Não fica na linha de baixo · seção com identidade: true mostra o nome e o CPF do cadastro básico (só leitura) · lDe: d => rótulo que muda com outra resposta
   lista: true: VÁRIAS cidades ou bairros numa lista de marcar, com busca (padrão de todos os cadastros desde 22/12/2026). Vale em:
     multi (guarda ['A', 'B']) ou texto (guarda "A, B", para quem já lê o texto com vírgula).
     item: 'bairro' ou 'cidade' (palavra usada nos textos) · max · min · livre: true (adiciona o que não está na lista) ·
     exclusivo: 'Todas as cidades' (1ª opção, vale sozinha) · todas + opcoesTodas (marca várias de uma vez) · todasEm: 'campo' (guarda true em outro campo)
   Cidades e bairros prontos: LS.lugares (ls-lugares.js). UM bairro ou UMA cidade: select (livre: true deixa usar o que foi digitado).
   O exemplo de preenchimento (placeholder) sai da máscara: 000.000.000-00, (00) 00000-0000…
   Erro: contorno vermelho de 1 px no campo e mensagem curta abaixo (regra de regrasimportantes.md). */
(() => {
  'use strict';
  const LS = window.LS,
    esc = LS.esc;
  const C = (LS.campos = {});
  let aberto = null; // lista (dd) aberta
  let procurado = ''; // texto digitado na lista com busca (select com busca: true)
  const arquivos = {}; // arquivos anexados nesta sessão (prévia); no sistema real vão para a API

  C.visivel = (f, d) => !f.se || f.se(d);
  // opções que dependem de outra resposta (ex.: cidades do estado escolhido): opcoesDe: d => [...]
  C.ops = (f, d) => (f.tipo === 'bool' ? ['Sim', 'Não'] : f.opcoesDe ? f.opcoesDe(d || {}) : f.opcoes || []);
  const opcoesTodas = (f, d) => f.opcoesTodas || C.ops(f, d);
  const todasSelecionadas = (f, d, selecionadas) => {
    if (!f.todas) return false;
    const opcoes = opcoesTodas(f, d);
    return selecionadas.length === opcoes.length && opcoes.every(opcao => selecionadas.includes(opcao));
  };
  // campo travado: true, ou uma função d => bool (ex.: favorecido igual ao cadastro básico até a pessoa pedir para editar)
  C.travado = (f, d) => (typeof f.travado === 'function' ? !!f.travado(d || {}) : !!f.travado);
  // Aceite pré-marcado (preMarcado: d => bool): vale marcado até a pessoa mexer; depois vale a escolha dela.
  C.aceito = (f, d) => (d[f.id] === undefined && f.preMarcado ? !!f.preMarcado(d) : !!d[f.id]);
  // Tipos próprios de um módulo (ex.: tabela de preços dos Fotógrafos). O módulo registra:
  //   LS.campos.tipos.<tipo> = { html(f, d, erros), valor(f, v, d) → texto do resumo, validar(f, d) → mensagem de erro ou '' }
  C.tipos = {};
  C.obrig = f => f.req !== false && !['info'].includes(f.tipo);
  C.mascaraDe = (f, d) => (typeof f.mask === 'function' ? f.mask(d) : f.mask === 'doc' ? (/CNPJ/.test(d.tipo_pessoa || '') ? 'cnpj' : 'cpf') : f.mask);
  C.exemplo = (f, d) => (f.ph != null ? f.ph : LS.exemplos[C.mascaraDe(f, d)] || (f.tipo === 'email' ? LS.exemplos.email : ''));

  // lHtml: rótulo já escapado com link (ex.: "· VER TERMO" de LS.termos.rotulo); sem ele, o rótulo é o texto de f.l.
  const rot = (f, extra = '', travado = false) =>
    f.semRotulo ? '' :
    '<div class="rot">' + (f.lHtml || esc(f.l)) + (C.obrig(f) && !travado ? '&nbsp;<span class="ast">*</span>' : '') + extra + '</div>';
  const erroHTML = msg => (msg ? '<div class="erro">' + esc(msg) + '</div>' : '');
  const dicaHTML = f => (f.dica ? '<small class="up-dica">' + esc(f.dica) + '</small>' : '');
  // novaLinha: o campo começa na linha de baixo (1ª coluna), sem dividir a linha com o campo anterior.
  // largura: limita a largura do campo dentro das colunas (ex.: '70%').
  const estilo = f => ' style="grid-column: ' + (f.novaLinha ? '1 / ' : '') + 'span ' + (f.span || 1) + (f.rowSpan ? '; grid-row: span ' + f.rowSpan : '') + (f.largura ? '; max-width: ' + f.largura : '') + '"';
  const classeInp = (v, err) => 'inp ' + (err ? 'err' : LS.vazio(v) ? 'vazio' : 'ok');

  // Rótulo que muda com outra resposta (lDe: d => texto). Ex.: "CPF do titular" ou "CNPJ do titular".
  C.rotulo = (f, d) => (f.lDe ? f.lDe(d || {}) : f.l);
  // Lista com busca (21/12/2026): select com busca: true deixa digitar para achar a opção, sem diferenciar acento.
  // Lista longa (22/12/2026): com mais de 7 opções (cidades, estados, bancos…) a busca liga sozinha em todos os cadastros.
  const MUITAS_OPCOES = 7;
  const textoBusca = (f, d) =>
    f.busca === false ? '' : f.busca || (f.lista || f.livre || C.ops(f, d).length > MUITAS_OPCOES ? 'Digite para procurar' : '');
  const semAcento = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const achadas = (f, d) => {
    const partes = textoBusca(f, d) ? semAcento(procurado).split(/\s+/).filter(Boolean) : [];
    return C.ops(f, d).filter(o => partes.every(p => semAcento(f.rotulo ? f.rotulo(o) : o).includes(p)));
  };
  // Lista muito grande (todas as cidades do Brasil): mostra as primeiras e pede para digitar.
  const MOSTRAR = 860; // o maior estado (MG) tem 853 cidades e aparece inteiro
  const maisHTML = n =>
    n > MOSTRAR ? '<li class="dd-nada" role="presentation">Digite o nome para achar as outras ' + (n - MOSTRAR).toLocaleString('pt-BR') + '.</li>' : '';
  const NADA = '<li class="dd-nada" role="presentation">Nenhum resultado. Confira o nome ou procure de outro jeito.</li>';
  // livre: true → o que foi digitado e não está na lista vira uma opção ("+ Adicionar …").
  const digitado = (f, d) => {
    const novo = procurado.replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!f.livre || novo.length < 2) return '';
    const conhecidos = [...C.ops(f, d), ...(f.lista ? C.itens(f, d) : [])];
    return conhecidos.some(o => semAcento(o) === semAcento(novo)) ? '' : novo;
  };
  const livreHTML = (f, d, act) => {
    const novo = digitado(f, d);
    return novo ? '<li><button type="button" role="option" aria-selected="false" class="dd-novo" data-act="' + act + '" data-f="' + f.id + '" data-v="' + esc(novo) + '">+ Adicionar “' + esc(novo) + '”</button></li>' : '';
  };
  const opcoesLista = (f, d) => {
    if (f.lista) return opcoesVarias(f, d);
    const ops = achadas(f, d),
      novo = livreHTML(f, d, 'dd-op');
    if (!ops.length) return novo || NADA;
    return ops
      .slice(0, MOSTRAR)
      .map(
        o =>
          '<li><button type="button" role="option" aria-selected="' +
          (o === d[f.id]) +
          '" class="' +
          (o === d[f.id] ? 'on' : '') +
          '" data-act="dd-op" data-f="' +
          f.id +
          '" data-v="' +
          esc(o) +
          '">' +
          esc(f.rotulo ? f.rotulo(o) : o) +
          '</button></li>'
      )
      .join('') + maisHTML(ops.length) + novo;
  };

  // ---------- lista de escolher vários (lista: true) ----------
  const nomeItem = f => f.item || 'opção';
  const plural = f => (nomeItem(f) === 'opção' ? 'opções' : nomeItem(f) + (/[rz]$/.test(nomeItem(f)) ? 'es' : 's'));
  const feminino = f => ['opção', 'cidade', 'comarca'].includes(nomeItem(f));
  // Itens escolhidos, venha o valor guardado como lista ou como texto com vírgula.
  C.itens = (f, d) => {
    const v = d[f.id];
    const itens = Array.isArray(v) ? v : String(v || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
    // Registro antigo com "todas" gravadas uma a uma (todasAntes: d => lista da época): hoje vale só a opção "Todas…".
    if (!f.exclusivo || !f.max || itens.length <= f.max) return itens;
    const antes = f.todasAntes ? f.todasAntes(d) : C.ops(f, d).filter(o => o !== f.exclusivo);
    return itens.length === antes.length && antes.every(o => itens.includes(o)) ? [f.exclusivo] : itens;
  };
  const guardar = (f, d, itens) => {
    d[f.id] = f.tipo === 'texto' ? itens.join(', ') : itens;
  };
  const todasLigada = (f, d) => (f.todasEm ? !!d[f.todasEm] : todasSelecionadas(f, d, C.itens(f, d)));
  const linhaVarias = (f, o, txt, on, act, cls = '') =>
    '<li><button type="button" role="option" aria-selected="' + on + '" class="dd-varias' + (on ? ' on' : '') + cls + '" data-act="' + act + '" data-f="' + f.id +
    '" data-v="' + esc(o) + '"><span class="dd-caixa" aria-hidden="true">' + (on ? '✓' : '') + '</span><span>' + esc(txt) + '</span></button></li>';
  function opcoesVarias(f, d) {
    const todas = todasLigada(f, d),
      itens = todas ? [] : C.itens(f, d),
      cheio = !!f.max && itens.length >= f.max && !itens.includes(f.exclusivo);
    const ops = achadas(f, d);
    // Sem busca, a opção "Todas…" e as já escolhidas que não são da lista também aparecem.
    const topo = f.todas && !procurado.trim() ? linhaVarias(f, '', f.todas, todas, 'dd-todas', ' dd-todas') : '';
    const fora = procurado.trim() ? [] : itens.filter(o => !ops.includes(o));
    const linhas = [...fora, ...ops].slice(0, MOSTRAR);
    const novo = livreHTML(f, d, 'dd-varias');
    if (!linhas.length && !topo) return novo || NADA;
    return (
      topo +
      linhas
        .map(o => {
          const on = itens.includes(o);
          return linhaVarias(f, o, f.rotulo ? f.rotulo(o) : o, on, 'dd-varias', (o === f.exclusivo ? ' dd-todas' : '') + (cheio && !on && o !== f.exclusivo ? ' cheio' : ''));
        })
        .join('') +
      maisHTML(fora.length + ops.length) +
      novo
    );
  }
  const contagem = (f, n) => (f.max ? n + ' de ' + f.max : n === 1 ? '1 ' + (feminino(f) ? 'escolhida' : 'escolhido') : n + ' ' + (feminino(f) ? 'escolhidas' : 'escolhidos'));
  C.listaHTML = (f, d, erros = {}) => {
    const on = aberto === f.id,
      err = erros[f.id],
      todas = todasLigada(f, d),
      itens = todas ? [] : C.itens(f, d),
      so = f.exclusivo && itens.includes(f.exclusivo);
    const conta = todas ? f.todas : so ? f.exclusivo : contagem(f, itens.length);
    const chamada = todas || so ? 'Trocar a escolha' : itens.length ? 'Escolher mais ou trocar' : 'Escolha ' + (f.max === 1 ? '' : 'um' + (feminino(f) ? 'a' : '') + ' ou mais ' + plural(f));
    const fichas = (todas ? [f.todas] : itens)
      .map(
        o =>
          '<button type="button" class="chip on" data-act="' + (todas ? 'dd-todas' : 'dd-tirar') + '" data-f="' + f.id + '" data-v="' + esc(o) + '" aria-label="' +
          esc('Remover ' + o) + '">' + esc(f.rotulo && !todas ? f.rotulo(o) : o) + ' ✕</button>'
      )
      .join('');
    const campo = on
      ? '<div class="dd busca aberto"><input class="inp dd-in" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-label="' +
        esc('Procurar: ' + f.l) + '" autocomplete="off" data-dd-busca="' + f.id + '" value="' + esc(procurado) + '" placeholder="' + esc(textoBusca(f, d) || 'Digite para procurar') +
        '"><button type="button" class="dd-seta-bt" data-act="dd" data-f="' + f.id + '" aria-label="Fechar a lista"><span class="dd-seta" aria-hidden="true">▾</span></button>' +
        '<div class="dd-painel"><div class="dd-ajuda">Toque em cada ' + esc(nomeItem(f)) + ' que quiser' + (f.max === 1 ? '' : '. Pode escolher mais de ' + (feminino(f) ? 'uma' : 'um')) + '.</div>' +
        '<ul class="dd-lista" role="listbox" aria-multiselectable="true" aria-label="' + esc(f.l) + '">' + opcoesVarias(f, d) + '</ul>' +
        '<div class="dd-pe"><span aria-live="polite">' + esc(conta) + '</span><button type="button" class="btn azul mini" data-act="dd" data-f="' + f.id + '">Pronto</button></div></div></div>'
      : '<div class="dd"><button type="button" class="inp dd-btn ' + (fichas ? 'ok' : 'vazio') + '" data-act="dd" data-f="' + f.id + '" aria-haspopup="listbox" aria-expanded="false"><span>' +
        esc(chamada) + '</span><span class="dd-seta" aria-hidden="true">▾</span></button></div>';
    return (
      '<div class="campo campo-lista' + (err ? ' tem-erro' : '') + '" data-lista="' + f.id + '"' + estilo(f) + '>' +
      rot(f, ' <span class="cont">' + esc(conta) + '</span>') + campo +
      (fichas ? '<div class="chips dd-escolhidos">' + fichas + '</div>' : '') +
      dicaHTML(f) + erroHTML(err) + '</div>'
    );
  };
  // Mensagem de erro da quantidade (vazio quando está certo).
  C.conferirLista = (f, d) => {
    if (todasLigada(f, d)) return '';
    const itens = C.itens(f, d);
    if (!itens.length) return C.obrig(f) ? 'Escolha pelo menos ' + (feminino(f) ? 'uma ' : 'um ') + nomeItem(f) + '.' : '';
    if (f.max && itens.length > f.max && !todasSelecionadas(f, d, itens)) return 'Escolha no máximo ' + f.max + '.';
    if (f.min && itens.length < f.min && !itens.includes(f.exclusivo)) return 'Escolha ' + f.min + ' ' + plural(f) + '.';
    return '';
  };

  C.html = (f, d, erros = {}) => {
    if (!C.visivel(f, d)) return '';
    if (f.lDe) f = { ...f, l: C.rotulo(f, d) };
    // valorPadrao(d): o campo vazio já abre preenchido (ex.: favorecido = nome do cadastro). A pessoa pode trocar.
    if (f.valorPadrao && d && LS.vazio(d[f.id])) d[f.id] = f.valorPadrao(d) || '';
    if (typeof f.span === 'function') f = { ...f, span: f.span(d) };
    if (C.tipos[f.tipo]) return C.tipos[f.tipo].html(f, d, erros);
    if (f.lista && !C.travado(f, d)) return C.listaHTML(f, d, erros);
    const v = d[f.id],
      err = erros[f.id],
      cls = 'campo' + (err ? ' tem-erro' : '');
    switch (f.tipo) {
      case 'info':
        return (
          '<div class="campo"' +
          estilo(f) +
          '>' +
          (f.l ? '<div class="rot">' + esc(f.l) + '</div>' : '') +
          (f.html || '<div class="aviso">' + esc(f.texto || '') + '</div>') +
          '</div>'
        );
      case 'area':
        return (
          '<label class="' +
          cls +
          '"' +
          estilo(f) +
          '>' +
          rot(f) +
          '<textarea class="' +
          classeInp(v, err) +
          '" data-f="' +
          f.id +
          '" rows="' +
          (f.linhas || 3) +
          '" placeholder="' +
          esc(f.ph || '') +
          '"' +
          (f.semRotulo ? ' aria-label="' + esc(f.l) + '"' : '') +
          '>' +
          esc(v || '') +
          '</textarea>' +
          dicaHTML(f) +
          erroHTML(err) +
          '</label>'
        );
      case 'select': {
        const on = aberto === f.id;
        const lista = on ? '<ul class="dd-lista" role="listbox" aria-label="' + esc(f.l) + '">' + opcoesLista(f, d) + '</ul>' : '';
        const busca = textoBusca(f, d);
        if (busca && on)
          return (
            '<div class="' +
            cls +
            '"' +
            estilo(f) +
            '>' +
            rot(f) +
            '<div class="dd busca aberto"><input class="inp dd-in" type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-label="' +
            esc('Procurar: ' + f.l) +
            '" autocomplete="off" data-dd-busca="' +
            f.id +
            '" value="' +
            esc(procurado) +
            '" placeholder="' +
            esc(v || busca) +
            '"><button type="button" class="dd-seta-bt" data-act="dd" data-f="' +
            f.id +
            '" aria-label="Fechar a lista"><span class="dd-seta" aria-hidden="true">▾</span></button>' +
            lista +
            '</div>' +
            erroHTML(err) +
            '</div>'
          );
        return (
          '<div class="' +
          cls +
          '"' +
          estilo(f) +
          '>' +
          rot(f) +
          '<div class="dd' +
          (on ? ' aberto' : '') +
          '"><button type="button" class="inp dd-btn ' +
          (LS.vazio(v) ? 'vazio' : 'ok') +
          '" data-act="dd" data-f="' +
          f.id +
          '" aria-haspopup="listbox" aria-expanded="' +
          on +
          '"><span>' +
          esc(v || 'Selecione') +
          '</span><span class="dd-seta" aria-hidden="true">▾</span></button>' +
          lista +
          '</div>' +
          erroHTML(err) +
          '</div>'
        );
      }
      case 'chips':
      case 'bool':
      case 'multi': {
        const ops = C.ops(f, d);
        const sel = f.tipo === 'multi' ? v || [] : [v];
        const cont = f.tipo === 'multi' && f.max ? ' <span class="cont">' + sel.length + ' de ' + f.max + '</span>' : '';
        const todasOn = todasSelecionadas(f, d, sel);
        const todasBt = f.todas
          ? '<button type="button" class="chip todas ' + (todasOn ? 'on' : '') + '" data-act="chip-todas" data-f="' + f.id + '">' + esc(f.todas) + '</button>'
          : '';
        return (
          '<div class="' +
          cls +
          '"' +
          estilo(f) +
          '>' +
          rot(f, f.todas && todasOn ? ' <span class="cont">' + esc(f.todas) + '</span>' : cont) +
          '<div class="chips"' + (f.semRotulo ? ' role="group" aria-label="' + esc(f.l) + '"' : '') + '>' +
          todasBt +
          ops
            .map(
              o =>
                '<button type="button" class="chip ' +
                (sel.includes(o) && !todasOn ? 'on' : '') +
                '" data-act="chip" data-f="' +
                f.id +
                '" data-v="' +
                esc(o) +
                '">' +
                esc(f.rotulo ? f.rotulo(o) : o) +
                '</button>'
            )
            .join('') +
          '</div>' +
          dicaHTML(f) +
          erroHTML(err) +
          '</div>'
        );
      }
      case 'aceite': {
        // travado: aceite só para leitura. No resumo do cadastro o aceite vem pré-marcado e pode ser desmarcado (preMarcado).
        const travado = C.travado(f, d);
        return (
          '<div class="' +
          cls +
          '"' +
          estilo(f) +
          '><div class="checks um"><label class="ck"><input type="checkbox" data-f="' +
          f.id +
          '"' +
          (f.noResumo ? ' data-no-resumo' : '') +
          (C.aceito(f, d) || travado ? ' checked' : '') +
          (travado ? ' disabled' : '') +
          '> <span>' +
          (f.html || esc(f.l)) +
          (C.obrig(f) ? '&nbsp;<span class="ast">*</span>' : '') +
          '</span></label></div>' +
          erroHTML(err) +
          '</div>'
        );
      }
      case 'checks': {
        const sel = v || [];
        // Opção exclusiva marcada (ex.: "Todas..."): as demais ficam cinzas e bloqueadas até desmarcar.
        const exclusivaMarcada = !!f.exclusivo && sel.includes(f.exclusivo);
        const marcadas = exclusivaMarcada ? [f.exclusivo] : sel;
        return (
          '<div class="' +
          cls +
          '"' +
          estilo(f) +
          '>' +
          rot(f) +
          '<div class="checks' + ((f.colunas || 1) > 1 ? ' colunas' : '') + '" style="grid-template-columns: repeat(' +
          (f.colunas || 1) +
          ', minmax(0,1fr))">' +
          (f.opcoes || [])
            .map(o => {
              const bloqueada = exclusivaMarcada && o !== f.exclusivo;
              return (
                '<label class="ck' +
                (bloqueada ? ' desabilitada' : '') +
                '"><input type="checkbox" data-f="' +
                f.id +
                '" data-v="' +
                esc(o) +
                '"' +
                (marcadas.includes(o) ? ' checked' : '') +
                (bloqueada ? ' disabled' : '') +
                '> <span>' +
                ((f.htmlOpcoes && f.htmlOpcoes[o]) || esc(o)) +
                '</span></label>'
              );
            })
            .join('') +
          '</div>' +
          erroHTML(err) +
          '</div>'
        );
      }
      case 'upload': {
        // Padrão de Advogados para todos os cadastros (17/12/2026): um documento por linha,
        // nome do documento, arquivo anexado, situação (✓ Anexado / Pendente) e os botões Ver, Remover, Anexar e Fotografar.
        // Os botões são type="button" e usam as ações do kit (up-*), que nunca enviam o cadastro.
        const acoes =
          '<span class="fot-doc-status' + (v ? '' : ' pendente') + '">' + (v ? '✓ Anexado' : 'Pendente') + '</span>' +
          (v
            ? '<button type="button" class="btn contorno mini" data-act="up-ver" data-f="' + f.id + '">👁 Ver</button>' +
              '<button type="button" class="btn contorno mini" data-act="up-remover" data-f="' + f.id + '">Remover</button>'
            : '') +
          '<button type="button" class="btn azul mini" data-act="up-anexar" data-f="' + f.id + '">📎 Anexar</button>' +
          (f.camera ? '<button type="button" class="btn contorno mini" data-act="up-fotografar" data-f="' + f.id + '">📷 Fotografar</button>' : '');
        return (
          '<div class="' +
          cls +
          ' campo-up campo-cheio fot-doc-item' +
          (v ? ' enviado' : '') +
          '">' +
          '<div class="fot-doc-info"><b>📎 ' +
          esc(f.l) +
          (C.obrig(f) || (typeof f.docObrig === 'function' ? f.docObrig(d) : !!f.docObrig) ? ' <span class="ast">*</span>' : '') +
          '</b><small>' +
          (v ? '📄 ' + esc(v) : 'Nenhum arquivo') +
          '</small>' +
          dicaHTML(f) +
          erroHTML(err) +
          '</div><div class="fot-doc-acoes">' +
          acoes +
          '</div></div>'
        );
      }
      default: {
        if (C.travado(f, d))
          return (
            '<div class="campo trav"' +
            estilo(f) +
            '>' +
            rot(f, '', true) +
            '<div class="inp-trav' +
            (f.semQuebra ? ' sem-quebra' : '') +
            '" title="Este dado vem do cadastro básico">' +
            esc(v || '—') +
            '</div>' +
            (f.dica ? dicaHTML(f) : '') +
            '</div>'
          );
        const tipo = f.tipo === 'senha' ? 'password' : f.tipo === 'email' ? 'email' : 'text';
        const modo = ['cpf', 'cnpj', 'rg', 'creci', 'doc', 'cep', 'tel', 'data', 'hora', 'num', 'moeda'].includes(f.mask) ? ' inputmode="numeric"' : '';
        return (
          '<label class="' +
          cls +
          '"' +
          estilo(f) +
          '>' +
          rot(f) +
          '<input class="' +
          classeInp(v, err) +
          '" data-f="' +
          f.id +
          '" type="' +
          tipo +
          '" value="' +
          esc(v || '') +
          '" placeholder="' +
          esc(C.exemplo(f, d)) +
          '" autocomplete="off"' +
          (f.semRotulo ? ' aria-label="' + esc(f.l) + '"' : '') +
          modo +
          '>' +
          dicaHTML(f) +
          erroHTML(err) +
          '</label>'
        );
      }
    }
  };

  // Seção do formulário: título em vermelho (PARTE n · …) e grade de 3 colunas, sem texto cinza de apoio abaixo do título.
  // `info` fica só para aviso operacional da ADM (prazo, sugestão); o `sub` dos cadastros não aparece mais.
  // `fluxo`: 1 item por linha (campo marcado com novaLinha abre a linha) e o campo condicional logo ao lado da escolha.
  // Pergunta Sim/Não que abre campo (padrão de 18/12/2026): a pergunta fica sozinha na linha e o campo aberto vem logo
  // ao lado dos botões Sim/Não. Só vale para Sim/Não; múltipla escolha continua como está. Um campo de outra pergunta
  // só abre ao lado quando marcado com `inline: true` (ex.: "Você atua como" em Fotógrafos).
  // `larguras: [trigger, aberto...]` troca a proporção da linha quando os pills da pergunta são largos demais
  // para a coluna padrão (ex.: tipo_pessoa em Fotógrafos fica com 2 colunas e o CPF/CNPJ aberto com 1).
  const simNao = f => f.tipo === 'bool' || (f.tipo === 'chips' && String(f.opcoes) === 'Sim,Não');
  const abreAoLado = f => simNao(f) || !!f.inline;
  const abre = (g, f, d) => {
    try {
      if (!g.se) return false;
      const ops = f.tipo === 'bool' ? ['Sim', 'Não'] : C.ops(f, d);
      return ops.some(opcao => g.se({ ...d, [f.id]: opcao })) && ops.some(opcao => !g.se({ ...d, [f.id]: opcao }));
    } catch (e) {
      return false;
    }
  };
  C.linhasSimNao = (todos, visiveis, d) => {
    const saida = [],
      usados = new Set();
    let quebrar = false;
    for (const f of visiveis) {
      if (usados.has(f)) continue;
      const todosAbertos = abreAoLado(f) && todos.some(g => abre(g, f, d)) ? visiveis.filter(g => g !== f && abre(g, f, d)) : null;
      if (!todosAbertos) {
        saida.push(quebrar ? { ...f, novaLinha: true } : f);
        quebrar = false;
        continue;
      }
      todosAbertos.forEach(g => usados.add(g));
      // abaixo: true no campo aberto: ele ocupa inteiro a linha de baixo; os outros continuam ao lado da pergunta.
      const abertos = todosAbertos.filter(g => !g.abaixo);
      const embaixo = todosAbertos.filter(g => g.abaixo).map(g => ({ ...g, novaLinha: true, span: 3 }));
      const personalizada = Array.isArray(f.larguras) && f.larguras.length === abertos.length + 1 ? f.larguras : null;
      const larguras = personalizada
        ? personalizada.slice(1)
        : abertos.length === 1
          ? [2]
          : abertos.length === 2
            ? [1, 1]
            : abertos.map(g => g.span || 1);
      saida.push(
        { ...f, novaLinha: true, span: personalizada ? personalizada[0] : abertos.length ? 1 : 3 },
        ...abertos.map((g, i) => ({ ...g, novaLinha: false, span: larguras[i] })),
        ...embaixo
      );
      quebrar = true;
    }
    return saida;
  };
  // Dados pessoais (22/12/2026, todos os cadastros): a seção com `identidade` abre com o nome e o CPF do cadastro básico,
  // só para leitura. São só exibição: não entram nos campos, na validação, no resumo nem na ficha da ADM.
  const identidade = (s, d) => {
    if (!s.identidade) return '';
    const { nome = 'nome_completo', cpf = 'cpf' } = s.identidade === true ? {} : s.identidade;
    const doc = d[cpf];
    return (
      C.html({ id: nome, l: 'Nome completo', tipo: 'texto', travado: true, span: 2 }, d) +
      C.html({ id: cpf, l: LS.dig(doc).length > 11 ? 'CNPJ' : 'CPF', tipo: 'texto', travado: true }, d)
    );
  };
  C.secao = (s, d, erros) => {
    const visiveis = s.campos.filter(f => C.visivel(f, d));
    const campos = s.fluxo ? visiveis : C.linhasSimNao(s.campos, visiveis, d || {});
    if (!campos.length) return '';
    return (
      '<section class="secao' +
      (s.sugestao ? ' sug' : '') +
      '"><div class="sec-t">' +
      esc(s.titulo) +
      (campos.some(f => f.semRotulo && C.obrig(f)) ? '&nbsp;<span class="ast">*</span>' : '') +
      '</div>' +
      (s.info ? '<div class="sec-sub">' + esc(s.info) + '</div>' : '') +
      '<div class="campos ' + (s.fluxo ? 'fluxo' : 'tres') + '">' +
      identidade(s, d || {}) +
      campos.map((f, i) => (s.fluxo && f.novaLinha && i ? '<div class="campo-quebra"></div>' : '') + C.html(f, d, erros)).join('') +
      '</div></section>'
    );
  };
  // ---------- formulário numerado (01/01/2027) ----------
  // Uma pergunta por linha, com o número no texto (f.n: 1. Nome completo). Vai dentro de UI.formEtapa ou de C.cartaoForm.
  // chips, bool e multi viram caixas iguais: f.colunas diz quantas por linha. f.textos troca o texto que aparece na opção; f.grupo(d) é o título azul acima delas.
  // f.escreve: { opção: 'id do campo' } põe a linha para escrever dentro da caixa. f.abrir: { act, v } é o botão Abrir do aceite.
  const rotuloNumerado = f => esc((f.n ? f.n + '. ' : '') + (f.nome || f.l));
  const numerado = (f, miolo, err) =>
    '<div class="campo' + (f.n ? '' : ' fnum-sub') + (err ? ' tem-erro' : '') + '"><div class="rot">' + rotuloNumerado(f) + (f.n ? '&nbsp;<span class="ast">*</span>' : '') + '</div>' +
    miolo + dicaHTML(f) + erroHTML(err) + '</div>';
  const campoDaOpcao = (f, o, d, campos) => campos.find(g => g.id === f.escreve?.[o] && C.visivel(g, d));
  const caixasNumeradas = (f, d, erros, campos) => {
    const marcadas = f.tipo === 'multi' ? C.itens(f, d) : [d[f.id]];
    const ops = C.ops(f, d);
    // A opção que vale sozinha (ex.: Qualquer um) fica no fim, na linha inteira.
    const ordem = [...ops.filter(o => o !== f.exclusivo), ...ops.filter(o => o === f.exclusivo)];
    let erro = erros[f.id];
    const caixas = ordem.map(o => {
      const on = marcadas.includes(o);
      const caixa = '<button type="button" class="fnum-op' + (f.tipo !== 'multi' || o === f.exclusivo ? ' unica' : '') + (o === f.exclusivo ? ' larga' : '') + (on ? ' on' : '') +
        '" data-act="chip" data-f="' + f.id + '" data-v="' + esc(o) + '" aria-pressed="' + on + '">' + esc(f.textos?.[o] || o) + '</button>';
      if (!f.escreve?.[o]) return caixa;
      const g = campoDaOpcao(f, o, d, campos);
      if (g) erro = erro || erros[g.id];
      return '<div class="fnum-escreve' + (on ? ' on' : '') + '">' + caixa +
        (g ? '<input class="fnum-linha" data-f="' + g.id + '" type="text" value="' + esc(d[g.id] || '') + '" aria-label="' + esc(g.nome || g.l) + '" autocomplete="off">' : '') + '</div>';
    });
    return numerado(f, (f.grupo ? '<div class="fnum-grupo">' + esc(f.grupo(d)) + '</div>' : '') + '<div class="fnum-ops" role="group" aria-label="' + esc(f.nome || f.l) + '" style="--fnum-colunas: ' + (f.colunas || Math.min(ops.length, 4)) + '">' + caixas.join('') + '</div>', erro);
  };
  const aceiteNumerado = (f, d, erros) =>
    '<div class="campo' + (erros[f.id] ? ' tem-erro' : '') + '"><div class="fnum-aceite"><label class="ck"><input type="checkbox" data-f="' + f.id + '"' + (C.aceito(f, d) ? ' checked' : '') + '> <span>' + esc(f.l) + '</span></label>' +
    (f.abrir ? '<button type="button" class="btn contorno mini" data-act="' + esc(f.abrir.act) + '" data-v="' + esc(f.abrir.v) + '" aria-label="' + esc('Abrir: ' + f.l) + '">Abrir</button>' : '') +
    '</div>' + erroHTML(erros[f.id]) + '</div>';
  // Cartão com o título padrão do formulário, para tela sem etapas.
  C.cartaoForm = (titulo, miolo) =>
    '<section class="card form"><div class="form-top"><h2>' + esc(titulo) + '</h2></div>' + miolo + '</section>';
  // s: { titulo (opcional, em vermelho), campos, pergunta: { n, nome } para os aceites, nota (texto cinza no fim) }
  C.secaoNumerada = (s, d, erros = {}) => {
    const visiveis = s.campos.filter(f => C.visivel(f, d));
    const naCaixa = new Set(visiveis.flatMap(f => Object.keys(f.escreve || {}).map(o => campoDaOpcao(f, o, d, visiveis)?.id)));
    const aceites = visiveis.filter(f => f.tipo === 'aceite');
    const linhas = visiveis.filter(f => f.tipo !== 'aceite' && !naCaixa.has(f.id)).map(f => {
      if (['chips', 'bool', 'multi'].includes(f.tipo)) return C.ops(f, d).length ? caixasNumeradas(f, d, erros, visiveis) : numerado(f, '', erros[f.id]);
      const semAsterisco = C.travado(f, d) && f.n;
      return C.html({ ...f, span: 1, lHtml: rotuloNumerado(f) + (semAsterisco ? '&nbsp;<span class="ast">*</span>' : '') }, d, erros);
    });
    if (aceites.length) {
      linhas.push((s.pergunta ? '<div class="rot">' + rotuloNumerado(s.pergunta) + '&nbsp;<span class="ast">*</span></div>' : '') +
        '<div class="fnum-aceites">' + aceites.map(f => aceiteNumerado(f, d, erros)).join('') + '</div>');
    }
    return '<section class="secao fnum">' + (s.titulo ? '<div class="sec-t">' + esc(s.titulo) + '</div>' : '') + linhas.join('') + (s.nota ? '<p class="fnum-nota">' + esc(s.nota) + '</p>' : '') + '</section>';
  };
  // Ficha no mesmo desenho. itens: [{ n, l, v (HTML já seguro) }].
  C.respostasNumeradas = itens =>
    '<dl class="fnum-respostas">' + itens.map(i => '<div class="fnum-resposta"><dt>' + rotuloNumerado(i) + '</dt><dd>' + i.v + '</dd></div>').join('') + '</dl>';

  // A numeração das partes acompanha apenas as seções visíveis.
  C.secoesVisiveis = (secoes, d, filtro = f => C.visivel(f, d)) =>
    secoes
      .filter(s => s.campos.some(filtro))
      .map((s, i) => ({ ...s, titulo: /^PARTE \d+ · /.test(s.titulo) ? s.titulo.replace(/^PARTE \d+ · /, 'PARTE ' + (i + 1) + ' · ') : s.titulo }));

  // ---------- validação padrão ----------
  // extra(f, v, d) → mensagem de erro própria do módulo (ex.: documento já cadastrado).
  C.validar = (campos, d, extra) => {
    const e = {};
    for (const f of campos) {
      if (!C.visivel(f, d) || f.tipo === 'info' || C.travado(f, d)) continue;
      if (C.tipos[f.tipo]) {
        const x = C.tipos[f.tipo].validar ? C.tipos[f.tipo].validar(f, d) : '';
        if (x) e[f.id] = x;
        continue;
      }
      if (f.lista) {
        const x = C.conferirLista(f, d);
        if (x) {
          e[f.id] = x;
          continue;
        }
      }
      const v = f.tipo === 'aceite' ? C.aceito(f, d) : d[f.id];
      if (LS.vazio(v)) {
        // Termo desmarcado só no resumo: quem cobra é o resumo, não a etapa em que ele já tinha sido aceito.
        if (f.tipo === 'aceite' && !f.noResumo && d.desmarcados_resumo?.includes(f.id)) continue;
        if (C.obrig(f))
          e[f.id] =
            f.tipo === 'upload'
              ? 'Anexe o arquivo.'
              : f.tipo === 'aceite'
                ? 'Marque para continuar.'
                : ['chips', 'bool', 'select', 'multi', 'checks'].includes(f.tipo)
                  ? 'Escolha uma opção.'
                  : 'Preencha este campo.';
        continue;
      }
      const m = C.mascaraDe(f, d);
      if (f.tipo === 'email' && !LS.valido.email(v)) e[f.id] = 'E-mail inválido.';
      else if (m === 'cpf' && !LS.valido.cpf(v)) e[f.id] = 'CPF inválido.';
      else if (m === 'cnpj' && !LS.valido.cnpj(v)) e[f.id] = 'CNPJ inválido.';
      else if (m === 'cep' && !LS.valido.cep(v)) e[f.id] = 'CEP incompleto.';
      else if (m === 'tel' && !LS.valido.tel(v)) e[f.id] = 'Informe um DDD válido e o número completo.';
      else if (m === 'data' && !LS.valido.data(v)) e[f.id] = 'Data inválida.';
      else if (f.tipo === 'multi' && !f.lista && f.max && v.length > f.max && !todasSelecionadas(f, d, v)) e[f.id] = 'Escolha no máximo ' + f.max + '.';
      else if (f.tipo === 'checks' && f.todos && v.length < f.opcoes.length) e[f.id] = 'Marque todas as opções para continuar.';
      if (!e[f.id] && f.valida) {
        const x = f.valida(v, d);
        if (x) e[f.id] = x;
      } // regra própria do campo (ex.: código de convite)
      if (!e[f.id] && extra) {
        const x = extra(f, v, d);
        if (x) e[f.id] = x;
      }
    }
    return e;
  };

  // ---------- ligação com a tela ----------
  // obter() devolve os dados abertos; mudou(id, redesenhar, preenchidos) salva e redesenha quando preciso.
  let obter = () => null,
    mudou = () => {};
  C.ligar = (fnObter, fnMudou) => {
    obter = fnObter;
    mudou = fnMudou;
  };
  const def = id => (C._definicoes || {})[id];
  C.definir = lista => {
    C._definicoes = Object.fromEntries(lista.map(f => [f.id, f]));
  };

  const consultasCep = new Map();
  async function consultarCep(el, f, d) {
    const cep = LS.dig(d[f.id]);
    if (cep.length !== 8) {
      consultasCep.delete(f.id);
      return;
    }

    const rota = LS.rota();
    const anterior = consultasCep.get(f.id);
    if (anterior?.d === d && anterior.cep === cep && anterior.rota === rota) return;
    const consulta = { d, cep, rota };
    consultasCep.set(f.id, consulta);
    const atual = () =>
      consultasCep.get(f.id) === consulta && obter() === d && LS.rota() === rota && LS.dig(d[f.id]) === cep && C.visivel(f, d);
    // sufixo: ids no formato bairro_cartorio · cidade: nome do campo · cidadeUf: cidade e estado num campo só ("Santos – SP")
    // estado: '' quando o cadastro não tem esse campo · soDaLista: cidade fora das opções do campo não é preenchida.
    const { prefixo = '', sufixo = '', logradouro = 'logradouro', cidade = 'cidade', estado = 'estado', numero = 'numero', cidadeUf = false, soDaLista = false } = f.enderecoCep;
    const destinos = { logradouro, bairro: 'bairro', localidade: cidade, ...(estado && !cidadeUf ? { uf: estado } : {}) };
    const campos = Object.entries(destinos).map(([origem, destino]) => {
      const id = prefixo + destino + sufixo;
      return { origem, id, anterior: d[id] };
    });

    let endereco;
    try {
      const resposta = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
      if (!resposta.ok) throw new Error('Falha na consulta de CEP');
      endereco = await resposta.json();
    } catch {
      if (atual()) LS.toast('Não foi possível consultar o CEP. Preencha o endereço manualmente.');
      if (consultasCep.get(f.id) === consulta) consultasCep.delete(f.id);
      return;
    }
    if (!atual()) {
      if (consultasCep.get(f.id) === consulta) consultasCep.delete(f.id);
      return;
    }
    if (endereco?.erro || !endereco?.localidade) {
      consultasCep.delete(f.id);
      LS.toast('CEP não encontrado. Preencha o endereço manualmente.');
      return;
    }

    const preenchidos = [];
    for (const campo of campos) {
      if (d[campo.id] !== campo.anterior || !endereco[campo.origem]) continue;
      const daCidade = campo.origem === 'localidade';
      const valor = daCidade && cidadeUf ? endereco.localidade + ' – ' + endereco.uf : endereco[campo.origem];
      if (daCidade && soDaLista && !C.ops(def(campo.id) || {}, d).includes(valor)) continue;
      d[campo.id] = valor;
      preenchidos.push(campo.id);
    }
    if (!preenchidos.length) return;
    const ativo = document.activeElement;
    const foco = ativo === el ? prefixo + numero + sufixo : ativo?.dataset.f;
    mudou(f.id, true, preenchidos);
    if (foco) document.querySelector('[data-f="' + foco + '"]')?.focus();
    LS.toast('Endereço preenchido pelo CEP. Confira e informe o número.');
  }

  document.addEventListener('input', ev => {
    const el = ev.target,
      id = el.dataset && el.dataset.f,
      d = obter();
    if (!id || !d || el.type === 'checkbox') return;
    const f = def(id) || {};
    const m = C.mascaraDe(f, d);
    if (m) {
      const novo = LS.mascara(m, el.value);
      if (novo !== el.value) el.value = novo;
    }
    d[id] = el.value;
    el.classList.toggle('vazio', !el.value.trim());
    el.classList.toggle('ok', !!el.value.trim());
    el.classList.remove('err');
    const campo = el.closest('.campo');
    campo?.classList.remove('tem-erro');
    campo?.querySelector('.erro')?.remove();
    mudou(id, false);
    if (f.enderecoCep) void consultarCep(el, f, d);
  });
  document.addEventListener('change', ev => {
    const el = ev.target,
      id = el.dataset && el.dataset.f,
      d = obter();
    if (!id || !d) return;
    if (el.type === 'checkbox') {
      if (el.dataset.v) {
        const f = def(id);
        if (f?.exclusivo && el.checked && el.dataset.v === f.exclusivo) d[id] = [f.exclusivo];
        else {
          const s = new Set(d[id] || []);
          el.checked ? s.add(el.dataset.v) : s.delete(el.dataset.v);
          if (f?.exclusivo && el.checked) s.delete(f.exclusivo);
          d[id] = [...s];
        }
      } else {
        d[id] = el.checked;
        const outros = (d.desmarcados_resumo || []).filter(x => x !== id);
        if ('noResumo' in el.dataset && !el.checked) outros.push(id);
        if (outros.length || d.desmarcados_resumo) d.desmarcados_resumo = outros;
      }
      mudou(id, true);
    } else mudou(id, !!(def(id) && def(id).redesenhar));
  });
  LS.acao('chip', el => {
    const d = obter(),
      f = def(el.dataset.f);
    if (!d || !f) return;
    const v = el.dataset.v;
    if (f.tipo === 'multi') {
      let s = new Set(d[f.id] || []);
      if (todasSelecionadas(f, d, [...s])) s = new Set([v]);
      else if (s.has(v)) s.delete(v);
      else {
        if (f.exclusivo === v) s = new Set();
        else if (f.exclusivo) s.delete(f.exclusivo);
        if (f.max && s.size >= f.max) {
          LS.toast('Escolha no máximo ' + f.max + '.' + (f.todas ? ' Para todas, use "' + f.todas + '".' : ''));
          return;
        }
        s.add(v);
      }
      d[f.id] = [...s];
    } else d[f.id] = d[f.id] === v && f.req === false ? '' : v;
    mudou(f.id, true);
  });
  LS.acao('chip-todas', el => {
    const d = obter(),
      f = def(el.dataset.f);
    if (!d || !f) return;
    const selecionadas = d[f.id] || [];
    d[f.id] = todasSelecionadas(f, d, selecionadas) ? [] : opcoesTodas(f, d).slice();
    mudou(f.id, true);
  });
  LS.acao('dd', el => {
    aberto = aberto === el.dataset.f ? null : el.dataset.f;
    procurado = '';
    mudou(null, true); // só abre ou fecha: a resposta não mudou
    document.querySelector('[data-dd-busca]')?.focus();
  });
  // Lista de vários: marca ou desmarca e continua aberta, na mesma posição, para escolher o próximo.
  const trocar = (f, d, itens) => {
    if (f.todasEm) d[f.todasEm] = false;
    guardar(f, d, itens);
    const caixa = () => document.querySelector('[data-lista="' + f.id + '"]');
    const rolagem = procurado ? 0 : caixa()?.querySelector('.dd-lista')?.scrollTop || 0;
    const ativo = document.activeElement?.dataset || {};
    procurado = '';
    mudou(f.id, true);
    const lista = caixa()?.querySelector('.dd-lista');
    if (!lista) return;
    lista.scrollTop = rolagem;
    if (ativo.ddBusca) caixa().querySelector('[data-dd-busca]').focus();
    else if (ativo.v !== undefined) [...lista.querySelectorAll('button')].find(b => b.dataset.v === ativo.v)?.focus({ preventScroll: true });
  };
  const marcar = (f, d, v) => {
    const itens = todasLigada(f, d) ? [] : C.itens(f, d);
    if (itens.includes(v)) return trocar(f, d, itens.filter(x => x !== v));
    if (v === f.exclusivo) return trocar(f, d, [v]);
    const resto = itens.filter(x => x !== f.exclusivo);
    if (f.max && resto.length >= f.max)
      return LS.toast('Você já escolheu ' + f.max + ' ' + plural(f) + '. Tire ' + (feminino(f) ? 'uma' : 'um') + ' para trocar.');
    trocar(f, d, [...resto, v]);
  };
  const naLista = fn => el => {
    const d = obter(),
      f = def(el.dataset.f);
    if (d && f) fn(f, d, el.dataset.v);
  };
  LS.acao('dd-varias', naLista(marcar));
  LS.acao('dd-tirar', naLista((f, d, v) => trocar(f, d, C.itens(f, d).filter(x => x !== v))));
  LS.acao('dd-todas', naLista((f, d) => {
    const ligada = todasLigada(f, d);
    trocar(f, d, ligada || f.todasEm ? [] : opcoesTodas(f, d).slice());
    if (f.todasEm && !ligada) {
      d[f.todasEm] = true;
      mudou(f.id, true);
    }
  }));
  // Digitar filtra só a lista, sem redesenhar a tela (o cursor não se perde).
  document.addEventListener('input', ev => {
    const id = ev.target.dataset?.ddBusca,
      d = obter(),
      f = def(id);
    if (!id || !d || !f) return;
    procurado = ev.target.value;
    const lista = ev.target.closest('.dd').querySelector('.dd-lista');
    lista.innerHTML = opcoesLista(f, d);
    lista.scrollTop = 0;
  });
  // Enter escolhe a primeira opção achada, seta para baixo entra na lista e Esc fecha.
  document.addEventListener('keydown', ev => {
    const id = ev.target.dataset?.ddBusca;
    if (!id || !['Enter', 'ArrowDown', 'Escape'].includes(ev.key)) return;
    ev.preventDefault();
    const primeira = ev.target.closest('.dd').querySelector('.dd-lista button');
    if (ev.key === 'ArrowDown') primeira?.focus();
    else if (ev.key === 'Enter') {
      if (procurado.trim()) primeira?.click();
    } else {
      aberto = null;
      mudou(null, true);
      document.querySelector('.dd-btn[data-f="' + id + '"]')?.focus();
    }
  });
  // Dentro da lista: setas andam pelas opções e Esc fecha.
  document.addEventListener('keydown', ev => {
    const bt = ev.target.closest?.('.dd-lista button');
    if (!bt || !['ArrowDown', 'ArrowUp', 'Escape'].includes(ev.key)) return;
    ev.preventDefault();
    if (ev.key === 'Escape') {
      aberto = null;
      mudou(null, true);
      document.querySelector('.dd-btn[data-f="' + bt.dataset.f + '"]')?.focus();
      return;
    }
    const todos = [...bt.closest('.dd-lista').querySelectorAll('button')];
    const proximo = todos[todos.indexOf(bt) + (ev.key === 'ArrowDown' ? 1 : -1)];
    (proximo || bt.closest('.dd').querySelector('[data-dd-busca]'))?.focus();
  });
  LS.acao('dd-op', el => {
    const d = obter();
    if (!d) return;
    d[el.dataset.f] = el.dataset.v;
    aberto = null;
    mudou(el.dataset.f, true);
  });
  document.addEventListener('click', ev => {
    if (aberto && !ev.target.closest('.dd')) {
      aberto = null;
      mudou(null, true);
    }
  });

  // ---------- anexos: pop-up único com prévia, ampliar, cancelar e enviar ----------
  const TIPOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
  C.anexar = ({ nome, fn, camera = false }) => {
    let arq = null,
      url = null;
    const caixa = LS.modal({
      titulo: 'Anexar documento · ' + nome,
      largo: true,
      corpo:
        '<div class="anexo-corpo"><div class="anexo-drop">' +
        LS.icones.upload +
        '<strong>Arraste e solte o arquivo aqui</strong><span>ou escolha um arquivo no seu computador · PDF, JPG ou PNG até 5 MB</span><button type="button" class="btn azul anexo-escolher">Escolher arquivo</button><input class="anexo-input" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" hidden><input class="anexo-camera" type="file" accept="image/*" capture="environment" hidden></div><div class="anexo-erro" role="alert" hidden></div><div class="anexo-visual" hidden><div class="anexo-nome" aria-live="polite"></div><div class="anexo-preview"></div></div></div>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Enviar',
          cls: 'verde',
          desligado: true,
          fn: () => {
            if (!arq) return false;
            arquivos[arq.campo] = { nome: arq.file.name, url };
            return fn(arq.file, caixa);
          }
        }
      ]
    });
    const $ = s => caixa.querySelector(s);
    const enviar = caixa.querySelector('.mpe [data-lado="direita"]');
    const escolher = f => {
      const erro = $('.anexo-erro');
      if (!f || !TIPOS.includes(f.type) || f.size > 5 * 1024 * 1024) {
        erro.hidden = false;
        erro.textContent = 'Escolha um arquivo PDF, JPG ou PNG de até 5 MB.';
        return;
      }
      erro.hidden = true;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(f);
      arq = { file: f, campo: nome };
      $('.anexo-nome').innerHTML = C.nomeAnexo(f.name);
      $('.anexo-visual').hidden = false;
      enviar.disabled = false;
      $('.anexo-preview').innerHTML =
        f.type === 'application/pdf' ? '<iframe title="' + esc(f.name) + '" src="' + url + '"></iframe>' : '<img alt="' + esc(f.name) + '" src="' + url + '">';
      $('.anexo-escolher').textContent = 'Escolher outro arquivo';
    };
    $('.anexo-escolher').onclick = () => $('.anexo-input').click();
    $('.anexo-input').onchange = e => escolher(e.target.files[0]);
    $('.anexo-camera').onchange = e => escolher(e.target.files[0]);
    if (camera) setTimeout(() => $('.anexo-camera').click(), 50);
    const drop = $('.anexo-drop');
    ['dragenter', 'dragover'].forEach(t =>
      drop.addEventListener(t, e => {
        e.preventDefault();
        drop.classList.add('anexo-arrastando');
      })
    );
    drop.addEventListener('dragleave', () => drop.classList.remove('anexo-arrastando'));
    drop.addEventListener('drop', e => {
      e.preventDefault();
      drop.classList.remove('anexo-arrastando');
      escolher(e.dataTransfer.files[0]);
    });
  };
  // Documentos fictícios de exemplo (protótipo): cada módulo registra o seu modelo; sem modelo, o kit desenha um genérico.
  // Peças de desenho dos documentos de exemplo (SVG). Só modelos: sem rosto, nome ou dado real.
  // Cores: escreva 'cor:<token sem --ls->' (ex.: cor:azul, cor:ilustra-creme); C.desenho.svg troca pelo valor do token.
  C.desenho = {
    marca: (y = '50%') =>
      '<text x="50%" y="' +
      y +
      '" text-anchor="middle" font-family="Poppins,Arial" font-size="64" font-weight="800" fill="cor:vermelho" opacity=".13" transform="rotate(-18 480 300)">MODELO · SEM VALOR</text>',
    silhueta: (x, y, s = 1) =>
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') scale(' +
      s +
      ')"><rect width="120" height="150" rx="8" fill="cor:ilustra-foto"/><circle cx="60" cy="58" r="30" fill="cor:ilustra-silhueta"/><path d="M14 150c4-34 24-52 46-52s42 18 46 52z" fill="cor:ilustra-silhueta"/></g>',
    linha: (x, y, w, h = 9) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="cor:ilustra-linha"/>',
    texto: (x, y, t, o = {}) =>
      '<text x="' +
      x +
      '" y="' +
      y +
      '" font-family="Poppins,Arial" font-size="' +
      (o.s || 15) +
      '" font-weight="' +
      (o.b ? 700 : 500) +
      '" fill="' +
      (o.c || 'cor:texto-forte') +
      '"' +
      (o.a ? ' text-anchor="' + o.a + '"' : '') +
      '>' +
      t +
      '</text>',
    svg: (w, h, corpo) =>
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(LS.resolverCores(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
          w +
          ' ' +
          h +
          '" width="' +
          w +
          '" height="' +
          h +
          '"><rect width="100%" height="100%" fill="cor:branco"/>' +
          corpo +
          '</svg>'
      ))
  };
  // Comprovante de residência de exemplo (conta de energia), usado por vários módulos. o = { ref, venc } destaca datas.
  C.desenho.contaLuz = (o = {}) => {
    const { marca: MARCA, linha: L, texto: T, svg: svgDoc } = C.desenho;
    return svgDoc(
      720,
      960,
      `${T(40, 70, 'CONTA DE ENERGIA ELÉTRICA', { s: 24, b: 1, c: 'cor:azul-escuro' })}${T(40, 98, 'Distribuidora de Energia · NONONONO', { s: 14, c: 'cor:texto-suave' })}<line x1="40" y1="120" x2="680" y2="120" stroke="cor:azul" stroke-width="3"/>
      ${T(40, 165, 'TITULAR', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(40, 190, 'NONONONO NONONONO NONONONO', { s: 17, b: 1 })}${T(40, 235, 'ENDEREÇO DE INSTALAÇÃO', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(40, 260, 'RUA NONONONO, 000 · NONONONO', { s: 17, b: 1 })}${T(40, 285, 'CIDADE / UF · CEP 00000-000', { s: 17, b: 1 })}
      <rect x="40" y="320" width="640" height="90" rx="10" fill="cor:ilustra-faixa"/>${T(60, 352, 'MÊS DE REFERÊNCIA', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(60, 384, o.ref || 'MM / AAAA', { s: 20, b: 1, c: o.ref ? 'cor:apoio-vermelho-escuro-2' : 'cor:texto-forte' })}${T(300, 352, 'VENCIMENTO', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(300, 384, o.venc || 'DD / MM / AAAA', { s: 20, b: 1 })}${T(520, 352, 'TOTAL', { s: 12, b: 1, c: 'cor:texto-suave' })}${T(520, 384, 'R$ 000,00', { s: 20, b: 1 })}
      ${[450, 480, 510, 540, 570, 600, 630].map((y, i) => L(40, y, 640 - (i % 3) * 120)).join('')}<rect x="40" y="700" width="640" height="70" fill="none" stroke="cor:texto-forte"/>${Array.from({ length: 60 }, (_, i) => `<rect x="${50 + i * 10.4}" y="710" width="${i % 3 ? 3 : 6}" height="50" fill="cor:texto-forte"/>`).join('')}${MARCA('55%')}`
    );
  };
  C.exemplos = {}; // chave do campo → () => endereço da imagem
  C.exemploGenerico = titulo => {
    const t = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    const linhas = [250, 290, 330, 370, 410, 450, 490]
      .map((y, i) => '<rect x="70" y="' + y + '" width="' + (580 - (i % 3) * 110) + '" height="12" rx="6" fill="cor:ilustra-linha-clara"/>')
      .join('');
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="620" viewBox="0 0 720 620"><rect width="720" height="620" fill="cor:fundo-2"/><rect x="24" y="24" width="672" height="572" rx="18" fill="cor:branco" stroke="cor:azul" stroke-width="4"/>' +
      '<text x="360" y="110" text-anchor="middle" font-family="Poppins,Arial" font-size="28" font-weight="800" fill="cor:azul-escuro">' +
      t(String(titulo).toUpperCase().slice(0, 40)) +
      '</text><text x="360" y="150" text-anchor="middle" font-family="Poppins,Arial" font-size="16" fill="cor:texto-suave">Documento de exemplo · dados fictícios</text>' +
      '<line x1="70" y1="190" x2="650" y2="190" stroke="cor:vermelho" stroke-width="3"/>' +
      linhas +
      '<text x="360" y="560" text-anchor="middle" font-family="Poppins,Arial" font-size="22" font-weight="800" fill="cor:vermelho" opacity=".8">SEM VALIDADE · EXEMPLO</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LS.resolverCores(svg));
  };
  C.previaArquivo = (titulo, nomeArquivo, chave, exemplo = true, previa = chave) => {
    const a = arquivos[previa];
    const prev =
      a && a.url
        ? /\.pdf$/i.test(a.nome)
          ? '<iframe title="' + esc(a.nome) + '" src="' + a.url + '"></iframe>'
          : '<img alt="' + esc(a.nome) + '" src="' + a.url + '">'
        : exemplo
          ? '<img alt="Documento fictício de exemplo: ' + esc(titulo) + '" src="' + (C.exemplos[chave] ? C.exemplos[chave]() : C.exemploGenerico(titulo)) + '">'
          : '';
    const nota =
      (a && a.url) || exemplo ? '' : '<div class="aviso sep-topo">Conteúdo indisponível neste navegador. Solicite o reenvio do documento.</div>';
    return (
      '<div class="anexo-visual"><div class="anexo-nome">' + (prev ? C.nomeAnexo(nomeArquivo) : esc(nomeArquivo)) + '</div>' + '<div class="anexo-preview">' + prev + '</div>' + nota + '</div>'
    );
  };
  // ---------- tela cheia do anexo (17/12/2026) ----------
  // Botão no nome do arquivo: abre o PDF ou a foto ocupando a janela inteira, por cima de tudo, sem sair da página.
  // Foto: + e − aumentam e diminuem (e a rolagem mostra o resto). Esc ou Fechar volta para a tela anterior.
  C.nomeAnexo = nome =>
    '<span class="anexo-nome-txt">' + esc(nome) + '</span>' +
    '<button type="button" class="btn contorno anexo-tela-cheia" data-act="anexo-tela-cheia">⛶ Tela cheia</button>';
  let zoom = 1;
  const telaCheia = () => document.getElementById('ls-tela-cheia');
  const aplicarZoom = () => {
    const img = telaCheia()?.querySelector('.tela-cheia-corpo img');
    if (!img) return;
    // 100%: a foto inteira cabe na tela. Acima disso, cresce em largura e a rolagem mostra o resto.
    img.classList.toggle('ajustada', zoom === 1);
    img.style.width = zoom === 1 ? '' : Math.round(zoom * 100) + '%';
    telaCheia().querySelector('.tela-cheia-zoom').textContent = Math.round(zoom * 100) + '%';
  };
  const fecharTelaCheia = () => {
    const tela = telaCheia();
    if (!tela) return;
    const voltar = tela.voltarFoco;
    tela.remove();
    if (voltar?.isConnected) voltar.focus();
  };
  LS.acao('anexo-tela-cheia', el => {
    const visual = el.closest('.anexo-visual');
    const midia = visual?.querySelector('.anexo-preview iframe, .anexo-preview img');
    if (!midia) return;
    fecharTelaCheia();
    zoom = 1;
    const nome = visual.querySelector('.anexo-nome-txt')?.textContent || 'Documento';
    const foto = midia.tagName === 'IMG';
    const tela = document.createElement('div');
    tela.id = 'ls-tela-cheia';
    tela.className = 'tela-cheia';
    tela.setAttribute('role', 'dialog');
    tela.setAttribute('aria-modal', 'true');
    tela.setAttribute('aria-label', 'Tela cheia · ' + nome);
    tela.innerHTML =
      '<div class="tela-cheia-topo"><b>' + esc(nome) + '</b><div class="tela-cheia-acoes">' +
      (foto
        ? '<button type="button" class="btn contorno" data-act="tela-cheia-menos" aria-label="Diminuir">−</button>' +
          '<span class="tela-cheia-zoom">100%</span>' +
          '<button type="button" class="btn contorno" data-act="tela-cheia-mais" aria-label="Aumentar">+</button>'
        : '') +
      '<button type="button" class="btn amarelo" data-act="tela-cheia-fechar">✕ Fechar</button></div></div>' +
      '<div class="tela-cheia-corpo' + (foto ? ' foto' : '') + '"></div>';
    tela.querySelector('.tela-cheia-corpo').appendChild(midia.cloneNode(true));
    tela.voltarFoco = el;
    document.body.appendChild(tela);
    aplicarZoom();
    tela.querySelector('[data-act="tela-cheia-fechar"]').focus();
  });
  LS.acao('tela-cheia-fechar', fecharTelaCheia);
  LS.acao('tela-cheia-mais', () => {
    zoom = Math.min(4, zoom + 0.25);
    aplicarZoom();
  });
  LS.acao('tela-cheia-menos', () => {
    zoom = Math.max(0.5, zoom - 0.25);
    aplicarZoom();
  });
  // Esc fecha só a tela cheia (a janela do anexo continua aberta embaixo).
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !telaCheia()) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    fecharTelaCheia();
  }, true);
  window.addEventListener('hashchange', fecharTelaCheia);
  C.verArquivo = (titulo, ...args) => LS.modal({ titulo, largo: true, corpo: C.previaArquivo(titulo, ...args) });
  C.guardarArquivo = (chave, nome, blob) => {
    arquivos[chave] = { nome, tipo: blob.type, tamanho: blob.size, url: URL.createObjectURL(blob) };
  };
  C.arquivo = chave => arquivos[chave] || null; // { nome, url } do arquivo anexado nesta sessão
  C.esquecerArquivo = chave => {
    delete arquivos[chave];
  };
  // Conteúdo local por versão de anexo, compartilhado entre as páginas do protótipo na mesma origem.
  const arquivoLocal = (modo, operacao) =>
    new Promise((resolve, reject) => {
      const abrir = indexedDB.open('ls-anexos', 1);
      abrir.onupgradeneeded = () => abrir.result.createObjectStore('arquivos');
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        const tx = db.transaction('arquivos', modo);
        const pedido = operacao(tx.objectStore('arquivos'));
        tx.oncomplete = () => {
          db.close();
          resolve(pedido.result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  C.persistirArquivo = async (file, { tipos = TIPOS, maxMB = 5, erro = 'Escolha um arquivo PDF, JPG ou PNG de até 5 MB.' } = {}) => {
    if (!file || !tipos.includes(file.type) || !file.size || file.size > maxMB * 1024 * 1024) throw new Error(erro);
    const ref = crypto.randomUUID();
    await arquivoLocal('readwrite', store => store.add(file, ref));
    return ref;
  };
  C.carregarArquivo = async (ref, chave) => {
    if (!ref || ref === 'exemplo') return false;
    if (arquivos[chave]?.ref === ref) return true;
    try {
      const file = await arquivoLocal('readonly', store => store.get(ref));
      if (!file) return false;
      C.guardarArquivo(chave, file.name, file);
      arquivos[chave].ref = ref;
      return true;
    } catch (e) {
      return false;
    }
  };
  function anexarCampo(el, camera = false) {
    const f = def(el.dataset.f),
      d = obter();
    if (!f || !d) return;
    const atualizar = file => {
      arquivos[f.id] = arquivos[f.l];
      d[f.id] = file.name;
      mudou(f.id, true);
    };
    C.anexar({
      nome: f.l,
      camera,
      fn: (file, caixa) => {
        if (!f.anexoLocal) return atualizar(file);
        const botao = caixa.querySelector('.mpe .verde');
        botao.disabled = true;
        C.persistirArquivo(file)
          .then(ref => {
            if (!caixa.isConnected || obter() !== d) return;
            (d.anexos ||= {})[f.id] = ref;
            atualizar(file);
            LS.fecharModal();
          })
          .catch(() => {
            const erro = caixa.querySelector('.anexo-erro');
            erro.hidden = false;
            erro.textContent = 'Não foi possível guardar o arquivo neste navegador. Tente anexar novamente.';
            botao.disabled = false;
          });
        return false;
      }
    });
  }
  LS.acao('up-anexar', el => anexarCampo(el));
  LS.acao('up-fotografar', el => anexarCampo(el, true));
  LS.acao('up-ver', async el => {
    const f = def(el.dataset.f),
      d = obter();
    if (!f || !d) return;
    const ref = d.anexos?.[f.id];
    const previa = f.anexoLocal ? ref || 'local-' + f.id : f.id;
    if (f.anexoLocal) await C.carregarArquivo(ref, previa);
    if (obter() === d) C.verArquivo(f.l, d[f.id], f.id, !f.anexoLocal || ref === 'exemplo', previa);
  });
  LS.acao('up-remover', el => {
    const d = obter(),
      k = el.dataset.f;
    if (!d) return;
    d[k] = '';
    if (d.anexos) delete d.anexos[k];
    delete arquivos[k];
    mudou(k, true);
  });

  // ---------- Preenchimento inteligente (só protótipo) ----------
  const NOMES_PESSOA = /^(nome|nome_completo|favorecido|responsavel_nome|conjuge_nome|indicador_nome)$/;
  const CAMPOS_CRECI = /^(creci|creci_pf_numero|creci_fisico|creci_j|creci_pj_numero)$/;
  C.completarNome = (atual, fallback) => {
    const limpo = String(atual || '').trim().replace(/\s+/g, ' ');
    if (!limpo) return fallback || 'Carlos Mendes Silva';
    const partes = limpo.split(' ').filter(Boolean);
    if (partes.length >= 2 && partes[1].length >= 2) return limpo;
    return partes[0] + ' Silva';
  };
  C.precisaPreencher = (f, d) => {
    const v = d[f.id];
    if (LS.vazio(v)) return true;
    const txt = String(v).trim();
    const mask = C.mascaraDe(f, d);
    if (mask === 'cpf' || f.id === 'cpf') return !LS.validoOficial.cpf(txt);
    if (mask === 'cnpj' || f.id === 'cnpj') return !LS.validoOficial.cnpj(txt);
    if (mask === 'doc' || f.id === 'cpf_cnpj') {
      const n = LS.dig(txt).length;
      if (n === 11) return !LS.validoOficial.cpf(txt);
      if (n === 14) return !LS.validoOficial.cnpj(txt);
      return true;
    }
    if (mask === 'cep' || /cep/.test(f.id)) return !LS.valido.cep(txt);
    if (mask === 'tel' || /whatsapp|celular|telefone/.test(f.id)) return !LS.validoOficial.tel(txt);
    if (f.tipo === 'email' || mask === 'email') return !LS.valido.email(txt);
    if (mask === 'data' || /data_nascimento/.test(f.id)) return !LS.valido.data(txt) || (/nascimento/.test(f.id) && LS.valido.idade(txt) < 18);
    if (NOMES_PESSOA.test(f.id) && txt.split(/\s+/).filter(p => p.length >= 2).length < 2) return true;
    if (f.id === 'oab_numero' && LS.dig(txt).length < 4) return true;
    if (CAMPOS_CRECI.test(f.id) && LS.dig(txt).length < 4) return true;
    if (['select', 'chips', 'bool'].includes(f.tipo)) {
      const ops = C.ops(f, d);
      if (ops.length && !ops.includes(v)) return true;
    }
    if (f.tipo === 'aceite') return !v;
    if (C.tipos[f.tipo]?.validar) return Boolean(C.tipos[f.tipo].validar(f, d));
    return false;
  };
  C.valorPadrao = (f, d) => {
    if (f.tipo === 'bool') return 'Sim';
    if (f.tipo === 'aceite') return true;
    if (f.lista) {
      const itens = C.ops(f, d).filter(o => o !== f.exclusivo).slice(0, f.min || 2);
      return f.tipo === 'texto' ? itens.join(', ') : itens;
    }
    if (f.tipo === 'checks') return f.todos ? C.ops(f, d).slice() : C.ops(f, d).slice(0, 2);
    if (f.tipo === 'multi') return C.ops(f, d).slice(0, Math.min(2, C.ops(f, d).length));
    if (['chips', 'select'].includes(f.tipo)) return C.ops(f, d)[0];
    if (f.tipo === 'area') return 'Informação fictícia para teste.';
    if (f.tipo === 'email' || C.mascaraDe(f, d) === 'email') return 'contato-' + Date.now() + '@example.invalid';
    const mask = C.mascaraDe(f, d);
    if (mask === 'cep') return '11060-001';
    if (mask === 'data') return '14/03/1988';
    if (mask === 'moeda') return 'R$ 50,00';
    if (mask === 'num') return '10';
    return 'Exemplo';
  };
})();
