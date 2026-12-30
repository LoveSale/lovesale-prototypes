/* Love Sale · Módulo Proposta Rápida · renderização de todas as telas.
   Usa peças do Design Kit (LS.ui.topo, LS.ui.progresso, LS.ui.grade, LS.ui.gbGrade, LS.ui.selo, LS.mensagemHTML). */
(() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const esc = LS.esc;
  const API = window.ApiPropostaRapida;
  const D = window.DadosPropostaRapida;

  function barraPrevia(rotaAtual) {
    const perfil = API.perfilAtual();
    const ehGestao = ['lider', 'adm'].includes(perfil);
    const opts = API.PERFIS.map(p => {
      const sel = p.id === perfil ? ' selected' : '';
      return '<option value="' + esc(p.id) + '"' + sel + '>' + esc(p.papel + ' · ' + p.nome) + '</option>';
    }).join('');
    const ativo = r => (rotaAtual === r ? 'btn azul' : 'btn contorno');
    return (
      '<div class="pr-barra-previa" role="region" aria-label="Navegação da prévia Proposta Rápida">' +
      '<div class="pr-barra-grupo">' +
      '<span class="pr-barra-rotulo">Perfil na prévia:</span>' +
      '<select class="pr-select-perfil" data-pr-perfil aria-label="Perfil na prévia">' + opts + '</select>' +
      '</div>' +
      '<div class="pr-barra-grupo">' +
      '<button type="button" class="' + ativo('mensagem-inicial') + '" data-act="pr-ir-p8">Proposta rápida?</button>' +
      '<button type="button" class="' + ativo('cadastro') + '" data-act="pr-ir-cadastro-atual">Cadastro</button>' +
      (ehGestao ? '<button type="button" class="' + ativo('aprovacao') + '" data-act="pr-ir-aprovacao">Grid Líder e ADM</button>' : '') +
      (ehGestao ? '<button type="button" class="' + ativo('propostas-adm') + '" data-act="pr-ir-propostas-adm">Propostas ADM</button>' : '') +
      '<button type="button" class="' + ativo('aprovo') + '" data-act="pr-ir-aprovo">Área de serviço</button>' +
      '</div>' +
      '</div>'
    );
  }

  function topo(titulo, trilha, voltar) {
    return UI.topo({
      titulo,
      trilha,
      tutorial: true,
      rotuloVoltar: 'Voltar',
      voltar: voltar || LS.raiz + 'dashboard-adm/index.html#/setor/propostas'
    });
  }

  function progressoCadastro(telaNum, dados) {
    const prog = API.calcularProgresso(dados);
    const atuais = telaNum === 1 ? [0] : telaNum === 2 ? [1, 2] : [3, 4];
    const nomes = [
      'Dados da proposta',
      'Comprador precisa',
      'Créditos do comprador',
      'Confissão de dívidas',
      'Mobílias e consertos'
    ];
    const etapas = nomes.map((nome, i) => ({
      nome,
      estado: atuais.includes(i) ? 'atual' : prog.partesOk[i] ? 'ok' : ''
    }));
    const atual = atuais[0];
    const html = UI.progresso({ etapas, atual, pct: prog.pct, legenda: false });
    const tituloPdf = telaNum === 1
      ? 'Parte 1 de 5'
      : telaNum === 2
        ? 'Partes 2 e 3 de 5'
        : 'Partes 4 e 5 de 5';
    return html.replace(/<b>Etapa \d+ de 5<\/b>/, '<b>' + tituloPdf + '</b>');
  }

  function faixaValorVenda(dados) {
    const val = API.parseMoeda(dados.valorProposta);
    const texto = val ? API.formatarMoeda(val) : 'R$ 0,00';
    return (
      '<div class="pr-faixa-valor">' +
      '<span class="pr-faixa-valor-rotulo">VALOR DE VENDA</span>' +
      '<span class="pr-faixa-valor-num" data-pr-valor-topo>' + esc(texto) + '</span>' +
      '</div>'
    );
  }

  function menuLateralCadastro() {
    const cards = D.MENU_LATERAL.map(item => {
      const valAttr = item.valor ? ' data-v="' + esc(item.valor) + '"' : '';
      return (
        '<div class="pr-menu-card">' +
        '<button type="button" class="pr-menu-btn" data-act="' + esc(item.act) + '"' + valAttr +
        ' data-balao="' + esc(item.balao) + '">' +
        '<span class="pr-dica-ico" aria-hidden="true">?</span>' +
        '<span>' + esc(item.titulo) + '</span>' +
        '</button>' +
        '<p class="pr-menu-desc">' + esc(item.desc) + '</p>' +
        '</div>'
      );
    }).join('');
    return '<aside class="pr-menu-lateral" aria-label="Atalhos da Proposta Rápida">' + cards + '</aside>';
  }

  function campoCab(num, rotulo, obrigatorio = false) {
    const ast = obrigatorio ? ' <span class="pr-ast">*</span>' : '';
    return (
      '<label class="pr-campo-rotulo">' +
      '<span class="pr-num">' + esc(num) + '</span>' +
      '<span>' + esc(rotulo) + ast + '</span>' +
      '</label>'
    );
  }

  function inputMoeda(campo, valor, placeholder, desabilitado, extraAttrs = '') {
    const valRes = API.validarMoeda(valor);
    const cls = 'pr-input' + (!valRes.ok ? ' pr-input-erro' : '');
    const dis = desabilitado ? ' disabled' : '';
    return (
      '<input class="' + cls + '" data-pr-campo="' + esc(campo) + '" data-pr-moeda="1" value="' + esc(valor) +
      '" placeholder="' + esc(placeholder) + '"' + extraAttrs + dis + '>' +
      (!valRes.ok ? '<div class="pr-erro-msg" data-pr-erro="' + esc(campo) + '">' + esc(valRes.erro) + '</div>' : '<div class="pr-erro-msg" data-pr-erro="' + esc(campo) + '" hidden></div>')
    );
  }

  function radioGrupo(campo, opcoes, valorAtual, travado = false) {
    return (
      '<div class="pr-radios">' +
      opcoes.map(op => {
        const marcado = valorAtual === op;
        const cls = 'pr-radio-opt' + (marcado ? ' marcado' : '') + (travado ? ' desligado' : '');
        const dis = travado ? ' disabled' : '';
        return (
          '<button type="button" class="' + cls + '" data-act="pr-radio" data-campo="' + esc(campo) +
          '" data-v="' + esc(op) + '"' + dis + '>' +
          (marcado ? '● ' : '○ ') + esc(op) +
          '</button>'
        );
      }).join('') +
      '</div>'
    );
  }

  function botaoNaoAplica(campoFlag, ativo, travado) {
    const cls = 'pr-radio-opt' + (ativo ? ' marcado' : '') + (travado ? ' desligado' : '');
    const dis = travado ? ' disabled' : '';
    return (
      '<button type="button" class="' + cls + '" data-act="pr-toggle-na" data-campo="' + esc(campoFlag) + '"' + dis + '>' +
      (ativo ? '● ' : '○ ') + 'Não se aplica' +
      '</button>'
    );
  }

  function telaCartaPadrao(chave, rotaVoltar, acaoPrincipal) {
    const m = D.obterMensagem(chave);
    const salvos = API.lerCanaisMensagem(chave);
    const canais = ['a) Zap', 'b) E-mail', 'c) Área de trabalho'].map(c => {
      const checked = salvos.includes(c) ? ' checked' : '';
      return (
        '<label class="pr-check-label">' +
        '<input type="checkbox" data-pr-canal-msg="' + esc(chave) + '" value="' + esc(c) + '"' + checked + '> ' + esc(c) +
        '</label>'
      );
    }).join('');
    const perfilNome = API.obterPerfilObj().nome;
    const carta = LS.mensagemHTML({
      titulo: m.titulo,
      texto: m.texto,
      codigo: m.codigo || chave,
      botao: '',
      acoesHTML: '<button type="button" class="btn azul pr-btn-bloco" data-act="' + esc(acaoPrincipal) + '">' + esc(m.botao) + '</button>',
      rodape: {
        esquerda: 'De: Rede Love Sale · Para: ' + (m.para || 'Corretor') + ' (' + perfilNome + ')',
        direita: 'Mensagem padrão'
      },
      inerte: true
    });
    return (
      topo('PROPOSTA RÁPIDA', 'ADM · Propostas · ' + m.titulo, rotaVoltar) +
      '<main class="conteudo">' +
      barraPrevia(chave === 'P8' ? 'mensagem-inicial' : '') +
      '<div class="pr-carta-wrap">' +
      carta +
      '<div class="pr-canais"><b>Como enviar:</b> ' + canais + '</div>' +
      '</div>' +
      '</main>'
    );
  }

  // ---------- Cadastro · Parte 1 ----------
  function telaCadastro1() {
    const d = API.lerRascunho();
    const trav = Boolean(d.somenteLeitura);
    const dis = trav ? ' disabled' : '';
    const aVista = d.tipoProposta === 'À vista';
    const comprador = API.obterComprador(d.compradorId);
    const bloqueioComprador = comprador && !comprador.usuarioRede;
    const emEdicao = Boolean(d.id);

    const optsImoveis = ['<option value="">Selecione o imóvel...</option>']
      .concat(API.IMOVEIS.map(i => '<option value="' + esc(i.id) + '"' + (d.imovelId === i.id ? ' selected' : '') + '>' + esc(i.titulo) + '</option>'))
      .join('');
    const optsCompradores = ['<option value="">Selecione o comprador...</option>']
      .concat(API.COMPRADORES.map(c => '<option value="' + esc(c.id) + '"' + (d.compradorId === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'))
      .join('');
    const optsCorretores = ['<option value="">Selecione o corretor...</option>']
      .concat(API.CORRETORES.map(n => '<option value="' + esc(n) + '"' + (d.corretorVenda === n ? ' selected' : '') + '>' + esc(n) + '</option>'))
      .join('');
    const optsCorr = ['<option value="">Selecione o correspondente...</option>']
      .concat(API.CORRESPONDENTES.map(c => '<option value="' + esc(c.id) + '"' + (d.correspondenteId === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'))
      .join('');

    const blocoFin = aVista ? '' : (
      '<div class="pr-subsecao"><b>DO FINANCIAMENTO</b><small>Não aparece se a proposta for à vista</small></div>' +
      '<div class="pr-campo">' + campoCab(10, 'Quantas pessoas no financiamento?') +
      '<input class="pr-input" data-pr-campo="qtdPessoasFin" value="' + esc(d.qtdPessoasFin) + '" placeholder="Ex.: 2 pessoas"' + dis + '></div>' +
      '<div class="pr-campo">' + campoCab(11, 'Qual a renda bruta usada?') +
      inputMoeda('rendaBruta', d.rendaBruta, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(12, 'Qual o valor máximo do financiamento?', true) +
      inputMoeda('valorMaxFin', d.valorMaxFin, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(13, 'Qual a quantidade de meses do financiamento?') +
      '<input class="pr-input" data-pr-campo="mesesFin" value="' + esc(d.mesesFin) + '" placeholder="Ex.: 420 meses"' + dis + '></div>' +
      '<div class="pr-campo">' + campoCab(14, 'Qual o tipo do financiamento?') +
      radioGrupo('tipoFin', ['Price', 'SAC'], d.tipoFin, trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(15, 'Qual o valor da parcela mensal aproximada?') +
      inputMoeda('parcelaAprox', d.parcelaAprox, 'R$ 0,00', trav) +
      '<div class="pr-nota-campo"><span class="pr-dica-ico">?</span><span>O valor da parcela final será determinado pelo banco e pelo correspondente bancário.</span></div></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsFinanciamento"' + dis + '>' + esc(d.obsFinanciamento) + '</textarea></div>' +
      '<div class="pr-subsecao"><b>AVALIAÇÃO ENGENHARIA</b><small>Somente para financiamentos</small></div>' +
      '<div class="pr-campo">' + campoCab(16, 'A avaliação de engenharia está pronta?') +
      radioGrupo('engenhariaPronta', ['Sim', 'Não'], d.engenhariaPronta, trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(17, 'Qual o valor da avaliação bancária?', true) +
      inputMoeda('valorAvaliacaoBancaria', d.valorAvaliacaoBancaria, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(18, 'Qual o valor de avaliação de engenharia necessário para essa compra?') +
      inputMoeda('valorAvaliacaoNecessario', d.valorAvaliacaoNecessario, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(19, 'Qual o valor da engenharia (comprador)?') +
      inputMoeda('valorEngenhariaComprador', d.valorEngenhariaComprador, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsEngenharia"' + dis + '>' + esc(d.obsEngenharia) + '</textarea></div>'
    );

    const avisoEdicao = emEdicao
      ? '<div class="pr-alerta-amarelo"><span>Editando proposta <b>' + esc(d.id) + '</b>. Seu rascunho de nova proposta continua guardado separadamente.</span>' +
        '<button type="button" class="btn contorno" data-act="pr-voltar-rascunho-novo">Voltar para nova proposta</button></div>'
      : '';

    return (
      topo('PROPOSTA RÁPIDA', 'ADM · Propostas · Proposta rápida · Parte 1 de 5') +
      '<main class="conteudo">' +
      barraPrevia('cadastro') +
      '<div class="pr-layout">' +
      menuLateralCadastro() +
      '<div class="pr-col-principal">' +
      progressoCadastro(1, d) +
      avisoEdicao +
      faixaValorVenda(d) +
      '<section class="pr-secao-card" id="pr-parte-1">' +
      '<div class="pr-secao-cab"><span class="pr-parte-tag">PARTE 1</span><h2 class="pr-secao-tit">DADOS DA PROPOSTA</h2></div>' +
      '<div class="pr-campo">' + campoCab(1, 'Selecione o imóvel que irá receber a proposta', true) +
      '<div class="pr-linha-campo">' +
      '<select class="pr-select" data-pr-campo="imovelId"' + dis + '>' + optsImoveis + '</select>' +
      (d.imovelId ? '<button type="button" class="btn contorno" data-act="pr-ver-imovel" data-balao="pr-item1-ver"><span class="pr-dica-ico">?</span> Ver</button>' : '') +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(2, 'Qual o tipo da proposta?', true) +
      radioGrupo('tipoProposta', ['À vista', 'Financiamento bancário'], d.tipoProposta, trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(3, 'Quem é o comprador?', true) +
      '<div class="pr-linha-campo">' +
      '<select class="pr-select" data-pr-campo="compradorId"' + dis + '>' + optsCompradores + '</select>' +
      (d.compradorId ? '<button type="button" class="btn contorno" data-act="pr-ver-comprador" data-balao="pr-item3-ver"><span class="pr-dica-ico">?</span> Ver</button>' : '') +
      '</div>' +
      (bloqueioComprador ? '<div class="pr-alerta-erro" role="alert">O comprador deverá ser usuário da Rede Love Sale, obrigatoriamente, para fazer a proposta. A proposta não segue.</div>' : '') +
      '</div>' +
      '<div class="pr-campo">' + campoCab(4, 'Quem é o corretor da venda?', true) +
      '<select class="pr-select" data-pr-campo="corretorVenda"' + dis + '>' + optsCorretores + '</select></div>' +
      '<div class="pr-campo">' + campoCab(5, 'Quem é o captador?') +
      '<input class="pr-input" readonly value="' + esc(d.captador || 'Automático: selecione o imóvel') + '"></div>' +
      '<div class="pr-campo">' + campoCab(6, 'Quem é o líder de vendas?') +
      '<input class="pr-input" readonly value="' + esc(d.liderVendas || 'Automático: líder do captador') + '"></div>' +
      '<div class="pr-campo">' + campoCab(7, 'Quem é o correspondente bancário?') +
      '<select class="pr-select" data-pr-campo="correspondenteId"' + dis + '>' + optsCorr + '</select></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsParte1"' + dis + '>' + esc(d.obsParte1) + '</textarea></div>' +
      '<div class="pr-subsecao"><b>VALOR DA VENDA</b><small>O valor da proposta aparece em destaque no topo do cadastro</small></div>' +
      '<div class="pr-campo">' + campoCab(8, 'Qual o valor anunciado?') +
      inputMoeda('valorAnunciado', d.valorAnunciado, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(9, 'Valor da proposta') +
      inputMoeda('valorProposta', d.valorProposta, 'R$ 0,00', trav) + '</div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsValorVenda"' + dis + '>' + esc(d.obsValorVenda) + '</textarea></div>' +
      blocoFin +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-ir-p8">Voltar</button>' +
      '<button type="button" class="btn contorno" data-act="pr-editar-dados">Editar dados</button>' +
      '<button type="button" class="btn azul" data-act="pr-ir-etapa" data-v="2">Continuar</button>' +
      '</div>' +
      '</section>' +
      '</div></div></main>'
    );
  }

  // ---------- Cadastro · Partes 2 e 3 ----------
  function telaCadastro2() {
    const d = API.lerRascunho();
    const tot = API.calcularTotais(d);
    const trav = Boolean(d.somenteLeitura);
    const dis = trav ? ' disabled' : '';

    return (
      topo('PROPOSTA RÁPIDA', 'ADM · Propostas · Proposta rápida · Partes 2 e 3 de 5', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('cadastro') +
      '<div class="pr-layout">' +
      menuLateralCadastro() +
      '<div class="pr-col-principal">' +
      progressoCadastro(2, d) +
      faixaValorVenda(d) +
      '<section class="pr-secao-card" id="pr-parte-2">' +
      '<div class="pr-secao-cab"><span class="pr-parte-tag">PARTE 2</span><h2 class="pr-secao-tit">COMPRADOR PRECISA PARA COMPRAR</h2></div>' +
      '<div class="pr-campo">' + campoCab(20, 'Qual o valor de venda?') +
      '<div class="pr-linha-campo">' +
      '<input class="pr-input" readonly value="' + esc(API.formatarMoeda(tot.valorVenda)) + '">' +
      '<input class="pr-input" data-pr-campo="obsItem20" value="' + esc(d.obsItem20) + '" placeholder="Observação"' + dis + '>' +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(21, 'Qual o valor da escritura + registro + imposto ITBI?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('valorEscritura', d.valorEscritura, 'R$ 0,00', trav, ' data-pr-escritura="1"') +
      '<input class="pr-input" data-pr-campo="obsItem21" value="' + esc(d.obsItem21) + '" placeholder="Observação"' + dis + '>' +
      '</div>' +
      '<div class="pr-nota-campo"><span class="pr-dica-ico">?</span><span>Ao clicar, abre primeiro a mensagem padrão "Custos de escritura".</span>' +
      '<button type="button" class="btn contorno" data-act="pr-abrir-p9">Ver mensagem 6%</button></div></div>' +
      '<div class="pr-campo">' + campoCab(22, 'Tem outras despesas do comprador? Qual o valor?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('outrasDespesas', d.outrasDespesas, 'R$ 0,00', trav) +
      '<input class="pr-input" data-pr-campo="obsItem22" value="' + esc(d.obsItem22) + '" placeholder="Observação"' + dis + '>' +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(23, 'Qual o total da compra com despesas incluídas?') +
      '<div class="pr-linha-campo">' +
      '<div class="pr-total-box" data-pr-total-compra>🔒 ' + esc(API.formatarMoeda(tot.totalCompra)) + '</div>' +
      '<input class="pr-input" data-pr-campo="obsItem23" value="' + esc(d.obsItem23) + '" placeholder="Observação"' + dis + '>' +
      '</div></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsParte2"' + dis + '>' + esc(d.obsParte2) + '</textarea></div>' +
      '</section>' +
      '<section class="pr-secao-card" id="pr-parte-3">' +
      '<div class="pr-secao-cab"><span class="pr-parte-tag">PARTE 3</span><h2 class="pr-secao-tit">CRÉDITOS DO COMPRADOR</h2></div>' +
      '<div class="pr-campo">' + campoCab(24, 'Qual o valor do FGTS na entrada?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('fgtsEntrada', d.fgtsNaoAplica ? '' : d.fgtsEntrada, 'R$ 0,00', trav || d.fgtsNaoAplica) +
      botaoNaoAplica('fgtsNaoAplica', d.fgtsNaoAplica, trav) +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(25, 'Qual o valor do sinal na compra?', true) +
      '<div class="pr-linha-campo">' +
      inputMoeda('sinalCompra', d.sinalNaoAplica ? '' : d.sinalCompra, 'R$ 0,00', trav || d.sinalNaoAplica) +
      botaoNaoAplica('sinalNaoAplica', d.sinalNaoAplica, trav) +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(26, 'Qual o valor em dinheiro como entrada?') +
      inputMoeda('dinheiroEntrada', d.dinheiroEntrada, 'R$ 0,00', trav) +
      '<div class="pr-nota-campo" data-balao="pr-item26"><span class="pr-dica-ico">?</span><span>Deve ser transferido ao vendedor no dia da escritura.</span></div></div>' +
      '<div class="pr-campo">' + campoCab(27, 'Possui confissão de dívidas?') +
      radioGrupo('possuiConfissao', ['Sim', 'Não'], d.possuiConfissao, trav) + '</div>' +
      '<div class="pr-campo">' + campoCab(28, 'Qual o valor da confissão de dívidas?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('valorConfissao', d.confissaoNaoAplica || d.possuiConfissao === 'Não' ? '' : d.valorConfissao, 'R$ 0,00', trav || d.confissaoNaoAplica || d.possuiConfissao === 'Não') +
      botaoNaoAplica('confissaoNaoAplica', d.confissaoNaoAplica || d.possuiConfissao === 'Não', trav || d.possuiConfissao === 'Não') +
      '</div>' +
      '<div class="pr-nota-campo" data-balao="pr-item28"><span class="pr-dica-ico">?</span><span>Pode ser que faltem recursos ao comprador. Nesse caso, os vendedores podem ou não aceitar pagamentos externos à compra, através de uma confissão de dívidas.</span></div></div>' +
      '<div class="pr-campo">' + campoCab(29, 'Qual o valor dos veículos?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('valorVeiculos', d.veiculosNaoAplica ? '' : d.valorVeiculos, '—', trav || d.veiculosNaoAplica) +
      botaoNaoAplica('veiculosNaoAplica', d.veiculosNaoAplica, trav) +
      '</div></div>' +
      (tot.aVista ? '' : (
        '<div class="pr-campo">' + campoCab(30, 'Qual o valor do financiamento bancário?', true) +
        '<div class="pr-linha-campo">' +
        inputMoeda('valorFinanciamentoCredito', d.valorFinanciamentoCredito, 'R$ 0,00', trav) +
        '<input class="pr-input" data-pr-campo="obsItem30" value="' + esc(d.obsItem30) + '" placeholder="Observação"' + dis + '>' +
        '</div></div>'
      )) +
      '<div class="pr-campo">' + campoCab(31, 'Qual o total de créditos dos compradores?') +
      '<div class="pr-linha-campo">' +
      '<div class="pr-total-box" data-pr-total-creditos>🔒 ' + esc(API.formatarMoeda(tot.totalCreditos)) + '</div>' +
      '<div class="pr-nota-campo">O comprador irá precisar desse valor total para a compra</div>' +
      '</div></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsParte3"' + dis + '>' + esc(d.obsParte3) + '</textarea></div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button>' +
      '<button type="button" class="btn contorno" data-act="pr-editar-dados">Editar dados</button>' +
      '<button type="button" class="btn azul" data-act="pr-ir-etapa" data-v="3">Continuar</button>' +
      '</div>' +
      '</section>' +
      '</div></div></main>'
    );
  }

  // ---------- Cadastro · Partes 4 e 5 + Termos ----------
  function telaCadastro3() {
    const d = API.lerRascunho();
    const tot = API.calcularTotais(d);
    const trav = Boolean(d.somenteLeitura);
    const dis = trav ? ' disabled' : '';
    const semConf = d.possuiConfissao === 'Não' || d.confissaoNaoAplica || d.confissaoParte4NaoAplica;

    const renderChecks = (tipo, lista) => (
      '<div class="pr-check-lista">' +
      lista.map((item, idx) => (
        '<div class="pr-check-item">' +
        '<label class="pr-check-label">' +
        '<input type="checkbox" data-pr-lista="' + esc(tipo) + '" data-idx="' + idx + '"' + (item.marcado ? ' checked' : '') + dis + '> ' +
        '<span>' + esc(item.nome) + '</span>' +
        '</label>' +
        '</div>'
      )).join('') +
      '</div>' +
      '<button type="button" class="pr-add-btn" data-act="pr-add-item" data-v="' + esc(tipo) + '"' + dis + '>+ Mais um</button>'
    );

    const termosHtml = D.TERMOS.map(t => (
      '<div class="pr-check-item">' +
      '<label class="pr-check-label">' +
      '<span class="pr-num">' + t.num + '</span>' +
      '<input type="checkbox" data-pr-check="' + esc(t.campo) + '"' + (d[t.campo] ? ' checked' : '') + dis + '> ' +
      '<span>' + esc(t.titulo) + '</span>' +
      '</label>' +
      '<button type="button" class="btn contorno" data-act="pr-ver-termo" data-v="' + t.num + '" data-balao="pr-termo-ver"><span class="pr-dica-ico">?</span> Ver</button>' +
      '</div>'
    )).join('');

    return (
      topo('PROPOSTA RÁPIDA', 'ADM · Propostas · Proposta rápida · Partes 4 e 5 de 5', '#/cadastro/2') +
      '<main class="conteudo">' +
      barraPrevia('cadastro') +
      '<div class="pr-layout">' +
      menuLateralCadastro() +
      '<div class="pr-col-principal">' +
      progressoCadastro(3, d) +
      faixaValorVenda(d) +
      '<section class="pr-secao-card" id="pr-parte-4">' +
      '<div class="pr-secao-cab"><span class="pr-parte-tag">PARTE 4</span><h2 class="pr-secao-tit">CONFISSÃO DE DÍVIDAS</h2></div>' +
      '<div class="pr-campo">' + campoCab(32, 'Qual o valor da confissão?') +
      '<div class="pr-linha-campo">' +
      '<input class="pr-input" readonly value="' + esc(semConf ? 'Não se aplica' : API.formatarMoeda(tot.confissao)) + '">' +
      botaoNaoAplica('confissaoParte4NaoAplica', semConf, trav || d.possuiConfissao === 'Não') +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(33, 'Qual a quantidade de parcelas?') +
      '<div class="pr-linha-campo">' +
      '<input class="pr-input" data-pr-campo="qtdParcelasConfissao" value="' + esc(d.parcelasConfissaoNaoAplica || semConf ? '' : d.qtdParcelasConfissao) +
      '" placeholder="Ex.: 24 parcelas"' + (trav || d.parcelasConfissaoNaoAplica || semConf ? ' disabled' : '') + '>' +
      botaoNaoAplica('parcelasConfissaoNaoAplica', d.parcelasConfissaoNaoAplica || semConf, trav || semConf) +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(34, 'Qual a correção mensal em juros simples?') +
      radioGrupo('correcaoJurosSimples', ['1%', '2%', '3%', '4%', '5%'], d.correcaoJurosSimples, trav || semConf) + '</div>' +
      '<div class="pr-campo">' + campoCab(35, 'Qual o valor da parcela mensal da confissão?') +
      '<div class="pr-linha-campo">' +
      inputMoeda('valorParcelaConfissao', semConf ? '' : d.valorParcelaConfissao, 'R$ 0,00 (usuário digita; o sistema não calcula)', trav || semConf) +
      '<div class="pr-nota-campo">Primeiro pagamento 30 dias após a assinatura da escritura + ' + esc(d.correcaoJurosSimples || '1%') + ' de correção monetária mensal, juros simples</div>' +
      '</div></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsParte4"' + dis + '>' + esc(d.obsParte4) + '</textarea></div>' +
      '</section>' +
      '<section class="pr-secao-card" id="pr-parte-5">' +
      '<div class="pr-secao-cab"><span class="pr-parte-tag">PARTE 5</span><h2 class="pr-secao-tit">MOBÍLIAS E CONSERTOS</h2></div>' +
      '<div class="pr-campo">' + campoCab(36, 'Deseja incluir mobílias na proposta?') +
      radioGrupo('incluirMobilias', ['Sim', 'Não'], d.incluirMobilias, trav) +
      (d.incluirMobilias === 'Sim' ? renderChecks('mobiliasLista', d.mobiliasLista) : '') +
      '</div>' +
      '<div class="pr-campo">' + campoCab(37, 'Deseja incluir consertos do imóvel?') +
      radioGrupo('incluirConsertos', ['Sim', 'Não'], d.incluirConsertos, trav) +
      (d.incluirConsertos === 'Sim' ? renderChecks('consertosLista', d.consertosLista) : '') +
      '</div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Observações</label>' +
      '<textarea class="pr-textarea" data-pr-campo="obsParte5"' + dis + '>' + esc(d.obsParte5) + '</textarea></div>' +
      '<div class="pr-subsecao"><b>TERMOS DE ACEITE</b><small>Gerenciados pelo módulo de Mensagens</small></div>' +
      '<div class="pr-check-lista">' + termosHtml + '</div>' +
      '<div class="pr-alerta-amarelo"><span>' + esc(D.AVISO_CORRESPONDENTE) + '</span></div>' +
      '<div class="pr-campo">' +
      '<button type="button" class="btn contorno pr-btn-bloco" data-act="pr-anexar-print" data-balao="pr-final-anexar"' + dis + '>' +
      '<span class="pr-dica-ico">?</span> 📎 Anexar print de aprovação bancária' +
      (d.anexoAprovacaoNome ? ' · Anexado: ' + esc(d.anexoAprovacaoNome) : '') +
      '</button>' +
      '</div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="2">Voltar</button>' +
      '<button type="button" class="btn contorno" data-act="pr-editar-dados">Editar dados</button>' +
      '<button type="button" class="btn azul" data-act="pr-salvar-parcial">Salvar</button>' +
      '</div>' +
      '<button type="button" class="btn azul pr-btn-bloco" data-act="pr-ver-planilha" data-balao="pr-final-ver-proposta">VER PROPOSTA</button>' +
      '</section>' +
      '</div></div></main>'
    );
  }

  // ---------- Planilha Pronta ----------
  function telaPlanilha(id, modoEdicao, rotaVoltar) {
    const ehNova = !id || id === 'rascunho';
    const prop = ehNova ? null : API.acoes.obter(id);
    if (!ehNova && !prop) {
      return (
        topo('PROPOSTA RÁPIDA', 'ADM · Propostas · Proposta rápida · Planilha', '#/aprovacao') +
        '<main class="conteudo">' + barraPrevia('planilha') +
        '<section class="pr-secao-card"><p class="mp">Proposta não encontrada.</p></section></main>'
      );
    }
    const podeEditar = ehNova || !API.motivoSemEdicao(prop);
    // Rascunho mostrado: é o mesmo que "Enviar", "Editar dados" e "Voltar" usam. Vazio = proposta como foi gravada.
    const rascunho = ehNova ? 'novo' : modoEdicao && podeEditar ? prop.id : '';
    const d = rascunho ? API.lerRascunho(rascunho) : prop.dados;
    const tot = API.calcularTotais(d);
    const imv = API.obterImovel(d.imovelId);
    const cmp = API.obterComprador(d.compradorId);
    const corr = API.obterCorrespondente(d.correspondenteId);
    const semConf = d.possuiConfissao === 'Não' || d.confissaoNaoAplica || d.confissaoParte4NaoAplica;
    const listaPadrao = ['lider', 'adm'].includes(API.perfilAtual()) ? '#/aprovacao' : '#/aprovo';
    const voltarDest = rascunho ? '#/cadastro/3' : (rotaVoltar || listaPadrao);

    const cards = [
      ['Imóvel', imv?.titulo || '—'],
      ['Tipo da proposta', d.tipoProposta || '—'],
      ['Comprador', cmp?.nome || '—'],
      ['Corretor da venda', d.corretorVenda || '—'],
      ['Captador', d.captador || '—'],
      ['Líder de vendas', d.liderVendas || '—'],
      ['Correspondente bancário', corr?.nome || '—'],
      ['Valor anunciado', d.valorAnunciado || '—'],
      ['Valor da proposta', API.formatarMoeda(tot.valorVenda)],
      ['Renda bruta usada', tot.aVista ? 'Não se aplica' : (d.rendaBruta || '—')],
      ['Valor máximo de financiamento', tot.aVista ? 'Não se aplica' : (d.valorMaxFin || '—')],
      ['Avaliação bancária', tot.aVista ? 'Não se aplica' : (d.valorAvaliacaoBancaria || '—')],
      ['Valor da engenharia (comprador)', tot.aVista ? 'Não se aplica' : (d.valorEngenhariaComprador || '—')],
      ['Meses do financiamento', tot.aVista ? 'Não se aplica' : (d.mesesFin || '—')],
      ['Tipo do financiamento', tot.aVista ? 'Não se aplica' : (d.tipoFin || '—')],
      ['Parcela mensal aproximada', tot.aVista ? 'Não se aplica' : (d.parcelaAprox || '—')],
      ['Print de aprovação bancária', d.anexoAprovacaoNome || 'Não anexado']
    ].map(([k, v]) => '<div class="pr-resumo-cel"><small>' + esc(k) + '</small><b>' + esc(v) + '</b></div>').join('');

    const mobilias = d.incluirMobilias === 'Sim'
      ? (d.mobiliasLista || []).filter(i => i.marcado).map(i => '<tr><td colspan="3">' + esc(i.nome) + '</td></tr>').join('')
      : '';
    const consertos = d.incluirConsertos === 'Sim'
      ? (d.consertosLista || []).filter(i => i.marcado).map(i => '<tr><td colspan="3">' + esc(i.nome) + '</td></tr>').join('')
      : '';

    const blocoConfissao = semConf
      ? '<tr class="pr-cat-row"><th colspan="3">CONFISSÃO DE DÍVIDAS</th></tr>' +
        '<tr><td colspan="3">Não se aplica</td></tr>'
      : '<tr class="pr-cat-row"><th colspan="3">CONFISSÃO DE DÍVIDAS</th></tr>' +
        '<tr><td>Valor da confissão</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.confissao)) + '</td><td></td></tr>' +
        '<tr><td>Quantidade de parcelas</td><td class="pr-val-col">' + esc(d.parcelasConfissaoNaoAplica ? 'Não se aplica' : (d.qtdParcelasConfissao || '—')) + '</td><td></td></tr>' +
        '<tr><td>Correção mensal em juros simples</td><td class="pr-val-col">' + esc(d.correcaoJurosSimples || '1%') + '</td><td></td></tr>' +
        '<tr class="pr-tot-row"><td>Valor da parcela mensal da confissão</td><td class="pr-val-col">' + esc(d.valorParcelaConfissao || '—') + '</td><td>Primeiro pagamento 30 dias após a assinatura da escritura + ' + esc(d.correcaoJurosSimples || '1%') + ' de correção monetária mensal, juros simples</td></tr>';

    const bannerStatus = prop?.status === 'cancelada'
      ? '<div class="pr-alerta-erro" role="alert"><b>Proposta cancelada (somente consulta).</b> Motivo: ' + esc(prop.motivoCancelamento || 'Não informado') + '</div>'
      : prop?.status === 'fechada'
        ? '<div class="pr-alerta-amarelo"><b>Proposta fechada (enviada ao proprietário).</b> Somente consulta.</div>'
        : '';

    return (
      topo('PROPOSTA RÁPIDA', 'ADM · Propostas · Proposta rápida · Planilha', voltarDest) +
      '<main class="conteudo">' +
      barraPrevia('planilha') +
      '<section class="pr-secao-card">' +
      '<div class="pr-secao-cab"><h2 class="pr-secao-tit">Proposta rápida' + (prop ? ' · ' + esc(prop.id) : '') + '</h2></div>' +
      bannerStatus +
      '<div class="pr-resumo-grade">' + cards + '</div>' +
      '<div class="pr-tabela-wrap"><table class="pr-tabela-planilha"><tbody>' +
      '<tr class="pr-cat-row"><th colspan="3">COMPRADOR PRECISA PARA COMPRAR</th></tr>' +
      '<tr><td>Valor de venda</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.valorVenda)) + '</td><td>' + esc(d.obsItem20 || '') + '</td></tr>' +
      '<tr><td>Escritura + registro + imposto ITBI</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.escritura)) + '</td><td>' + esc(d.obsItem21 || '') + '</td></tr>' +
      '<tr><td>Outras despesas do comprador</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.outras)) + '</td><td>' + esc(d.obsItem22 || '') + '</td></tr>' +
      '<tr class="pr-tot-row"><td>Total da compra com despesas incluídas</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.totalCompra)) + '</td><td>' + esc(d.obsItem23 || '') + '</td></tr>' +
      '<tr class="pr-cat-row"><th colspan="3">CRÉDITOS DO COMPRADOR</th></tr>' +
      '<tr><td>FGTS na entrada</td><td class="pr-val-col">' + esc(d.fgtsNaoAplica ? 'Não se aplica' : API.formatarMoeda(tot.fgts)) + '</td><td></td></tr>' +
      '<tr><td>Sinal na compra</td><td class="pr-val-col">' + esc(d.sinalNaoAplica ? 'Não se aplica' : API.formatarMoeda(tot.sinal)) + '</td><td></td></tr>' +
      '<tr><td>Valor em dinheiro como entrada</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.dinheiro)) + '</td><td>Deve ser transferido ao vendedor no dia da escritura</td></tr>' +
      '<tr><td>Confissão de dívidas</td><td class="pr-val-col">' + esc(semConf ? 'Não se aplica' : API.formatarMoeda(tot.confissao)) + '</td><td></td></tr>' +
      '<tr><td>Valor dos veículos</td><td class="pr-val-col">' + esc(d.veiculosNaoAplica ? 'Não se aplica' : API.formatarMoeda(tot.veiculos)) + '</td><td></td></tr>' +
      (tot.aVista ? '' : '<tr><td>Valor do financiamento bancário</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.financ)) + '</td><td>' + esc(d.obsItem30 || '') + '</td></tr>') +
      '<tr class="pr-tot-row"><td>Total de créditos dos compradores</td><td class="pr-val-col">' + esc(API.formatarMoeda(tot.totalCreditos)) + '</td><td>O comprador irá precisar desse valor total para a compra</td></tr>' +
      blocoConfissao +
      '<tr class="pr-cat-row"><th colspan="3">MOBÍLIAS INCLUÍDAS NA PROPOSTA</th></tr>' +
      (mobilias || '<tr><td colspan="3">Nenhuma mobília selecionada.</td></tr>') +
      '<tr class="pr-cat-row"><th colspan="3">CONSERTOS DO IMÓVEL</th></tr>' +
      (consertos || '<tr><td colspan="3">Nenhum conserto selecionado.</td></tr>') +
      '</tbody></table></div>' +
      '<div class="pr-alerta-amarelo"><span>' + esc(D.AVISO_CORRESPONDENTE) + '</span></div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-voltar-origem" data-v="' + esc(voltarDest) + '">Voltar</button>' +
      (podeEditar ? '<button type="button" class="btn contorno" data-act="pr-editar-proposta" data-id="' + esc(prop?.id || '') + '">Editar dados</button>' : '') +
      '</div>' +
      (!podeEditar ? '' : (
        '<button type="button" class="btn azul pr-btn-bloco" data-act="pr-enviar-aprovacao" data-id="' + esc(prop?.id || '') +
        '" data-rascunho="' + esc(rascunho) + '" data-balao="pr-planilha-enviar">' +
        'ENVIAR PARA: LÍDER DE VENDAS E ADM' +
        '</button>'
      )) +
      '</section>' +
      '</main>'
    );
  }

  // ---------- Correspondente Bancário ----------
  function telaCorrespondente() {
    const d = API.lerRascunho();
    const corr = API.obterCorrespondente(d.correspondenteId);
    const opts = ['<option value="">Selecione o correspondente...</option>']
      .concat(API.CORRESPONDENTES.map(c =>
        '<option value="' + esc(c.id) + '"' + (d.correspondenteId === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'
      )).join('');
    return (
      topo('CORRESPONDENTE BANCÁRIO', 'ADM · Propostas · Proposta rápida · Correspondente bancário', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('correspondente') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Correspondente bancário</h2>' +
      '<div class="pr-campo">' + campoCab(1, 'Selecione o correspondente') +
      '<select class="pr-select" data-pr-campo="correspondenteId">' + opts + '</select></div>' +
      '<div class="pr-campo">' + campoCab(2, 'Nome') +
      '<input class="pr-input" readonly value="' + esc(corr ? corr.nome : '') + '" placeholder="Selecione um correspondente acima"></div>' +
      '<div class="pr-campo">' + campoCab(3, 'Zap') +
      '<input class="pr-input" readonly value="' + esc(corr ? corr.zap : '') + '" placeholder="—"></div>' +
      '<div class="pr-campo">' + campoCab(4, 'E-mail') +
      '<input class="pr-input" readonly value="' + esc(corr ? corr.email : '') + '" placeholder="—"></div>' +
      '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button></div>' +
      '</section></main>'
    );
  }

  function filtrarPorBusca(lista, busca) {
    const q = String(busca || '').trim().toLowerCase();
    if (!q) return lista;
    return lista.filter(p => {
      const imv = API.obterImovel(p.dados.imovelId)?.titulo || '';
      const cmp = API.obterComprador(p.dados.compradorId)?.nome || '';
      const texto = [p.id, cmp, p.dados.corretorVenda, p.dados.captador, p.dados.liderVendas, imv, p.dados.valorProposta]
        .join(' ').toLowerCase();
      return texto.includes(q);
    });
  }

  // ---------- Minhas Propostas ----------
  function telaMinhasPropostas(filtro, busca) {
    const opcoes = [...API.CORRETORES, ...API.CAPTADORES];
    const sel = filtro || opcoes[0];
    const base = API.acoes.listar().filter(p => p.dados.corretorVenda === sel || p.dados.captador === sel);
    const lista = filtrarPorBusca(base, busca);
    const opts = opcoes.map(n => '<option value="' + esc(n) + '"' + (n === sel ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    const filtroHtml = '<select class="pr-select-perfil" data-pr-filtro-minhas aria-label="Corretor ou captador">' + opts + '</select>';
    const linhas = lista.map(p => {
      const imv = API.obterImovel(p.dados.imovelId);
      const cmp = API.obterComprador(p.dados.compradorId);
      return (
        '<tr>' +
        '<td><b>' + esc(p.id) + '</b></td>' +
        '<td>' + esc(cmp?.nome || '—') + '</td>' +
        '<td>' + esc(p.dados.corretorVenda) + '</td>' +
        '<td>' + esc(p.dados.captador) + '</td>' +
        '<td>' + esc(imv?.titulo || '—') + '</td>' +
        '<td><b>' + esc(p.dados.valorProposta) + '</b></td>' +
        '<td class="acoes">' + UI.gbGrade({ ico: '📄', txt: 'Abrir', act: 'pr-abrir-planilha', id: p.id, prim: true }) + '</td>' +
        '</tr>'
      );
    });
    const grade = UI.grade({
      titulo: 'Minhas propostas',
      desc: 'Propostas rápidas do corretor de vendas e do captador.',
      dica: '',
      filtro: filtroHtml,
      busca: busca || '',
      buscaPh: 'Buscar proposta, comprador ou imóvel',
      gpadT: 'MINHAS PROPOSTAS',
      colunas: ['Código', 'Comprador', 'Corretor de vendas', 'Captador', 'Imóvel', 'Valor de venda', 'Ações'],
      linhas,
      vazio: 'Nenhuma proposta encontrada para este corretor ou captador.',
      rodape: '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button></div>'
    });
    return (
      topo('MINHAS PROPOSTAS', 'ADM · Propostas · Proposta rápida · Minhas propostas', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('minhas-propostas') +
      '<div class="pr-col-principal">' + grade + '</div>' +
      '</main>'
    );
  }

  // ---------- Todas as Propostas da Rede ----------
  function telaTodasPropostas(busca) {
    const lista = filtrarPorBusca(API.acoes.listar(), busca);
    const linhas = lista.map(p => {
      const imv = API.obterImovel(p.dados.imovelId);
      const cmp = API.obterComprador(p.dados.compradorId);
      return (
        '<tr>' +
        '<td><b>' + esc(p.id) + '</b></td>' +
        '<td>' + esc(cmp?.nome || '—') + '</td>' +
        '<td>' + esc(p.dados.corretorVenda) + '</td>' +
        '<td>' + esc(imv?.titulo || '—') + '</td>' +
        '<td><b>' + esc(p.dados.valorProposta) + '</b></td>' +
        '<td class="acoes">' + UI.gbGrade({ ico: '📄', txt: 'Abrir', act: 'pr-abrir-planilha', id: p.id, prim: true }) + '</td>' +
        '</tr>'
      );
    });
    const grade = UI.grade({
      titulo: 'Todas as propostas da rede',
      desc: 'Propostas rápidas de todos os corretores.',
      dica: '',
      busca: busca || '',
      buscaPh: 'Buscar proposta, comprador ou imóvel',
      gpadT: 'TODAS AS PROPOSTAS DA REDE',
      colunas: ['Código', 'Comprador', 'Corretor', 'Imóvel', 'Valor de venda', 'Ações'],
      linhas,
      vazio: 'Nenhuma proposta encontrada.',
      rodape: '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button></div>'
    });
    return (
      topo('TODAS AS PROPOSTAS DA REDE', 'ADM · Propostas · Proposta rápida · Todas as propostas da rede', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('todas-propostas') +
      '<div class="pr-col-principal">' + grade + '</div>' +
      '</main>'
    );
  }

  function linhasPropostaGrid(p, cols) {
    const imv = API.obterImovel(p.dados.imovelId);
    const cmp = API.obterComprador(p.dados.compradorId);
    const perfil = API.perfilAtual();
    const ehGestao = ['lider', 'adm'].includes(perfil);
    const motEditar = API.bloqueio.editar(p, perfil);
    const motAprovar = API.bloqueio.aprovar(p, perfil);
    const motContratual = API.bloqueio.contratual(p);
    const motCancelar = API.bloqueio.cancelar(p, perfil);

    const botoes = [
      UI.gbGrade({ ico: '📄', txt: 'Abrir', act: 'pr-abrir-planilha', id: p.id, prim: true })
    ];
    if (ehGestao) {
      botoes.push(UI.gbGrade({ ico: '✏️', txt: 'Editar proposta', act: 'pr-editar-proposta', id: p.id, motivo: motEditar }));
      botoes.push(UI.gbGrade({ ico: '✔️', txt: 'Aprovar proposta', act: 'pr-ir-aprovar', id: p.id, motivo: motAprovar }));
    }
    botoes.push(UI.gbGrade({ ico: '💬', txt: 'Mensagem', act: 'pr-abrir-msg', id: p.id }));
    if (ehGestao) {
      botoes.push(UI.gbGrade({ ico: '📝', txt: 'Fazer proposta contratual?', act: 'pr-fazer-contratual', id: p.id, motivo: motContratual }));
      botoes.push(UI.gbGrade({ ico: '✖️', txt: 'Cancelar proposta', act: 'pr-ir-cancelar', id: p.id, motivo: motCancelar }));
    }

    const seloStatus = p.status === 'cancelada'
      ? UI.selo('Cancelada', 'vermelho')
      : p.status === 'fechada'
        ? UI.selo('Fechada', 'verde')
        : p.status === 'voltou_grid'
          ? UI.selo('Voltou para o grid', 'vermelho')
          : UI.selo('Aberta', 'amarelo');

    const motivoCancelHtml = p.status === 'cancelada' && p.motivoCancelamento
      ? '<div class="pr-motivo-cancel-inline">Motivo: ' + esc(p.motivoCancelamento) + '</div>'
      : '';

    const recusas = Object.entries(p.recusas || {});
    const rotuloParte = {
      comprador: 'Comprador não aprovou',
      corretorVenda: 'Corretor de vendas não aprovou',
      corretorCaptador: 'Corretor captador não aprovou'
    };

    const linhas = [
      '<tr>' +
      '<td><b>' + esc(p.id) + '</b><div>' + seloStatus + '</div>' + motivoCancelHtml + '</td>' +
      '<td>' + esc(cmp?.nome || '—') + '</td>' +
      '<td>' + esc(p.dados.corretorVenda) + '</td>' +
      '<td>' + esc(imv?.titulo || '—') + '</td>' +
      '<td><b>' + esc(p.dados.valorProposta) + '</b></td>' +
      '<td class="acoes">' + botoes.join('') + '</td>' +
      '</tr>'
    ];

    if (recusas.length) {
      linhas.push(
        '<tr class="pr-voltou-row"><td colspan="' + cols + '"><div class="pr-voltou-wrap">' +
        '<span class="pr-voltou-tag">VOLTOU PARA O GRID</span>' +
        recusas.map(([parte]) => (
          '<button type="button" class="pr-btn-recusa" data-act="pr-ver-recusa" data-id="' + esc(p.id) +
          '" data-v="' + esc(parte) + '" data-balao="pr-grid-nao-aprovou">✖ ' + esc(rotuloParte[parte] || parte) + '</button>'
        )).join('') +
        '</div></td></tr>'
      );
    }
    return linhas;
  }

  // ---------- Grid do Líder de Vendas e ADM ----------
  function telaGridAprovacao(busca) {
    const lista = filtrarPorBusca(API.acoes.listar(), busca);
    const linhas = lista.flatMap(p => linhasPropostaGrid(p, 6));
    const grade = UI.grade({
      titulo: 'Propostas para aprovação',
      desc: 'Líder de vendas e ADM.',
      busca: busca || '',
      buscaPh: 'Buscar proposta, comprador ou imóvel',
      gpadT: 'PROPOSTAS PARA APROVAÇÃO',
      colunas: ['Código', 'Comprador', 'Corretor', 'Imóvel', 'Valor da proposta', 'Ações'],
      linhas,
      vazio: 'Nenhuma proposta encontrada.',
      rodape: '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button></div>'
    });
    return (
      topo('PROPOSTAS PARA APROVAÇÃO', 'ADM · Propostas · Proposta rápida · Propostas para aprovação', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('aprovacao') +
      '<div class="pr-col-principal">' + grade + '</div>' +
      '</main>'
    );
  }

  // ---------- Botão Propostas · ADM ----------
  function telaPropostasAdm(filtro, busca) {
    const modo = filtro || 'todas';
    const todas = filtrarPorBusca(API.acoes.listar(), busca);
    const filtradas = todas.filter(p => {
      if (modo === 'abertas') return p.status !== 'fechada' && p.status !== 'cancelada';
      if (modo === 'fechadas') return p.status === 'fechada' || p.status === 'cancelada';
      return true;
    });
    const porLider = new Map();
    filtradas.forEach(p => {
      const l = p.dados.liderVendas || 'Sem líder';
      if (!porLider.has(l)) porLider.set(l, []);
      porLider.get(l).push(p);
    });
    const linhas = [];
    for (const [lider, itens] of porLider.entries()) {
      linhas.push('<tr class="pr-lider-row"><td colspan="6">LÍDER DE VENDAS: ' + esc(lider) + '</td></tr>');
      itens.forEach(p => linhas.push(...linhasPropostaGrid(p, 6)));
    }
    const menuAdm = [
      { act: 'pr-adm-filtro', v: 'abertas', balao: 'pr-adm-abertas', tit: 'Propostas abertas?', desc: 'Mostra no grid as propostas abertas.', ativo: modo === 'abertas' },
      { act: 'pr-adm-filtro', v: 'fechadas', balao: 'pr-adm-fechadas', tit: 'Propostas fechadas', desc: 'Mostra no grid as propostas fechadas.', ativo: modo === 'fechadas' },
      { act: 'pr-em-construcao', v: 'Proposta aceita?', balao: 'pr-adm-aceita', tit: 'Proposta aceita?', desc: 'EM CONSTRUÇÃO', ativo: false },
      { act: 'pr-ir-comissoes', v: '', balao: 'pr-lado-comissoes', tit: 'Comissões', desc: 'Abre a seleção: regras de comissão ou comissão da proposta.', ativo: false }
    ].map(i => (
      '<div class="pr-menu-card">' +
      '<button type="button" class="pr-menu-btn' + (i.ativo ? ' ativo' : '') + '" data-act="' + esc(i.act) + '" data-v="' + esc(i.v) + '" data-balao="' + esc(i.balao) + '">' +
      '<span class="pr-dica-ico">?</span><span>' + esc(i.tit) + '</span></button>' +
      '<p class="pr-menu-desc">' + esc(i.desc) + '</p></div>'
    )).join('');

    const grade = UI.grade({
      titulo: 'Propostas de todos os líderes',
      desc: modo === 'abertas' ? 'Exibindo propostas abertas.' : modo === 'fechadas' ? 'Exibindo propostas fechadas.' : 'Agrupadas por líder de vendas.',
      busca: busca || '',
      buscaPh: 'Buscar proposta, líder ou imóvel',
      acaoExtra: modo !== 'todas' ? '<button type="button" class="btn contorno" data-act="pr-adm-filtro" data-v="todas">Ver todas</button>' : '',
      gpadT: 'PROPOSTAS · ADM',
      colunas: ['Código', 'Comprador', 'Corretor de vendas', 'Imóvel', 'Valor da proposta', 'Ações'],
      linhas,
      vazio: 'Nenhuma proposta nesta visualização.',
      rodape: '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-p8">Voltar</button></div>'
    });

    return (
      topo('PROPOSTAS', 'ADM · Propostas') +
      '<main class="conteudo">' +
      barraPrevia('propostas-adm') +
      '<div class="pr-layout">' +
      '<aside class="pr-menu-lateral">' + menuAdm + '</aside>' +
      '<div class="pr-col-principal">' + grade + '</div>' +
      '</div></main>'
    );
  }

  // ---------- Cancelar Proposta ----------
  function telaCancelar(id, rotaVoltar) {
    const prop = API.acoes.obter(id);
    const voltarDest = rotaVoltar || '#/aprovacao';
    if (!prop) return topo('CANCELAR PROPOSTA', 'ADM · Propostas', voltarDest) + '<main class="conteudo"><div class="card"><p>Proposta não encontrada.</p></div></main>';
    const cmp = API.obterComprador(prop.dados.compradorId);
    const motBloq = API.bloqueio.cancelar(prop, API.perfilAtual());
    return (
      topo('CANCELAR PROPOSTA', 'ADM · Propostas · Proposta rápida · Cancelar proposta', voltarDest) +
      '<main class="conteudo">' +
      barraPrevia('cancelar') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Cancelar proposta</h2>' +
      (motBloq ? '<div class="pr-alerta-erro">' + esc(motBloq) + '</div>' : '') +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Proposta</label>' +
      '<input class="pr-input" readonly value="🔒 ' + esc(prop.id + ' · ' + (cmp?.nome || '')) + '"></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Qual o motivo do cancelamento?</label>' +
      '<textarea class="pr-textarea" id="pr-motivo-cancelar" placeholder="Escreva o motivo"' + (motBloq ? ' disabled' : '') + '></textarea></div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-voltar-origem" data-v="' + esc(voltarDest) + '">Voltar</button>' +
      (motBloq ? '' : '<button type="button" class="btn verm" data-act="pr-confirmar-cancelar" data-id="' + esc(prop.id) + '">Cancelar proposta</button>') +
      '</div></section></main>'
    );
  }

  // ---------- Aprovar Proposta (Líder e ADM) ----------
  function telaAprovar(id, rotaVoltar) {
    const prop = API.acoes.obter(id);
    const voltarDest = rotaVoltar || '#/aprovacao';
    if (!prop) return topo('APROVAR PROPOSTA', 'ADM · Propostas', voltarDest) + '<main class="conteudo"><div class="card"><p>Proposta não encontrada.</p></div></main>';
    const cmp = API.obterComprador(prop.dados.compradorId);
    const perfil = API.perfilAtual();
    const motBloq = API.bloqueio.aprovar(prop, perfil);
    const podeProprietario = !motBloq && API.todosAprovaram(prop);
    const a = prop.aprovacoes;
    const chips = [
      ['Líder de vendas', a.lider],
      ['Gestão ADM', a.adm],
      ['Comprador', a.comprador],
      ['Corretor de vendas', a.corretorVenda],
      ['Corretor captador', a.corretorCaptador]
    ].map(([n, ok]) => UI.selo(n + (ok ? ' ✓' : ' · pendente'), ok ? 'verde' : 'amarelo')).join('');

    return (
      topo('APROVAR PROPOSTA', 'ADM · Propostas · Proposta rápida · Aprovar proposta', voltarDest) +
      '<main class="conteudo">' +
      barraPrevia('aprovar') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Aprovar proposta</h2>' +
      (motBloq ? '<div class="pr-alerta-erro">' + esc(motBloq) + '</div>' : '') +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Proposta</label>' +
      '<input class="pr-input" readonly value="🔒 ' + esc(prop.id + ' · ' + (cmp?.nome || '')) + '">' +
      '<div class="pr-aprov-chips">' + chips + '</div></div>' +
      '<div class="pr-campo">' + campoCab(1, 'Enviar para comprador?') +
      '<div class="pr-radios">' +
      '<label class="pr-radio-opt"><input type="radio" name="env_comp" value="sim"' + (motBloq ? ' disabled' : '') + '> Sim</label>' +
      '<label class="pr-radio-opt"><input type="radio" name="env_comp" value="nao"' + (motBloq ? ' disabled' : '') + '> Não</label>' +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(2, 'Enviar para corretor de vendas?') +
      '<div class="pr-radios">' +
      '<label class="pr-radio-opt"><input type="radio" name="env_corr" value="sim"' + (motBloq ? ' disabled' : '') + '> Sim</label>' +
      '<label class="pr-radio-opt"><input type="radio" name="env_corr" value="nao"' + (motBloq ? ' disabled' : '') + '> Não</label>' +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(3, 'Enviar para corretor captador?') +
      '<div class="pr-radios">' +
      '<label class="pr-radio-opt"><input type="radio" name="env_capt" value="sim"' + (motBloq ? ' disabled' : '') + '> Sim</label>' +
      '<label class="pr-radio-opt"><input type="radio" name="env_capt" value="nao"' + (motBloq ? ' disabled' : '') + '> Não</label>' +
      '</div></div>' +
      '<div class="pr-alerta-amarelo"><span>⚠️ <b>' + esc(D.obterAlertaLider()) + '</b></span></div>' +
      '<div class="pr-campo">' + campoCab(4, 'Enviar para proprietário?') +
      '<div class="pr-radios">' +
      '<label class="pr-radio-opt' + (podeProprietario ? '' : ' desligado') + '"><input type="radio" name="env_prop" value="sim"' + (podeProprietario ? '' : ' disabled') + '> ' + (podeProprietario ? '' : '🔒 ') + 'Sim</label>' +
      '<label class="pr-radio-opt' + (podeProprietario ? '' : ' desligado') + '"><input type="radio" name="env_prop" value="nao"' + (podeProprietario ? '' : ' disabled') + '> ' + (podeProprietario ? '' : '🔒 ') + 'Não</label>' +
      '</div></div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-voltar-origem" data-v="' + esc(voltarDest) + '">Voltar</button>' +
      (motBloq ? '' : '<button type="button" class="btn azul" data-act="pr-confirmar-aprovar" data-id="' + esc(prop.id) + '">Enviar</button>') +
      '</div></section></main>'
    );
  }

  // ---------- Aprovo a Proposta · Área de serviço ----------
  function telaAprovoArea(id) {
    const perfil = API.perfilAtual();
    const perfilObj = API.obterPerfilObj(perfil);
    const ehParte = ['comprador', 'corretor', 'captador'].includes(perfil);
    const voltarArea = LS.raiz + 'index.html';

    if (!ehParte) {
      return (
        topo('APROVAR PROPOSTA', 'Área de serviço · Propostas · Aprovar proposta', '#/aprovacao') +
        '<main class="conteudo">' +
        barraPrevia('aprovo') +
        '<section class="pr-secao-card">' +
        '<h2 class="pr-secao-tit">Área de serviço · Aprovação das partes</h2>' +
        '<p class="mp">Esta tela pertence à área de serviço de <b>Comprador</b>, <b>Corretor de vendas</b> e <b>Corretor captador</b>. Troque o perfil acima para visualizar e responder como uma dessas partes.</p>' +
        '</section></main>'
      );
    }

    const lista = API.propostasDaAreaServico(perfil);
    if (!lista.length) {
      return (
        topo('APROVAR PROPOSTA', 'Área de serviço · Propostas · Aprovar proposta', voltarArea) +
        '<main class="conteudo">' +
        barraPrevia('aprovo') +
        '<section class="pr-secao-card">' +
        '<h2 class="pr-secao-tit">Aprovar proposta · ' + esc(perfilObj.papel) + '</h2>' +
        '<p class="mp">Nenhuma proposta foi enviada para <b>' + esc(perfilObj.nome) + '</b> até o momento.</p>' +
        '</section></main>'
      );
    }

    const prop = lista.find(p => p.id === id) || lista[0];
    const imv = API.obterImovel(prop.dados.imovelId);
    const parteDoPerfil = perfil === 'corretor' ? 'corretorVenda' : perfil === 'captador' ? 'corretorCaptador' : 'comprador';
    const jaAprovou = Boolean(prop.aprovacoes?.[parteDoPerfil]);
    const encerrada = prop.status === 'cancelada' || prop.status === 'fechada';
    const optsProp = lista.map(p => '<option value="' + esc(p.id) + '"' + (p.id === prop.id ? ' selected' : '') + '>' + esc(p.id + ' · ' + p.dados.valorProposta) + '</option>').join('');

    return (
      topo('APROVAR PROPOSTA', 'Área de serviço · Propostas · Aprovar proposta', voltarArea) +
      '<main class="conteudo">' +
      barraPrevia('aprovo') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Aprovar proposta · ' + esc(perfilObj.papel) + ' (' + esc(perfilObj.nome) + ')</h2>' +
      (jaAprovou ? '<div class="pr-alerta-amarelo">Você já aprovou esta proposta.</div>' : '') +
      (encerrada ? '<div class="pr-alerta-erro">Proposta ' + esc(prop.status) + ' · somente consulta.</div>' : '') +
      (lista.length > 1 ? (
        '<div class="pr-campo"><label class="pr-campo-rotulo">Suas propostas recebidas para aprovação</label>' +
        '<select class="pr-select" data-pr-trocar-aprovo>' + optsProp + '</select></div>'
      ) : '') +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Proposta</label>' +
      '<input class="pr-input" readonly value="🔒 ' + esc(prop.id) + '"></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Imóvel</label>' +
      '<input class="pr-input" readonly value="🔒 ' + esc(imv?.titulo || '—') + '"></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Valor da proposta</label>' +
      '<input class="pr-input" readonly value="🔒 ' + esc(prop.dados.valorProposta) + '"></div>' +
      '<div class="pr-campo"><button type="button" class="btn contorno" data-act="pr-abrir-planilha" data-id="' + esc(prop.id) + '">Ver proposta</button></div>' +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Se não aprovar, qual o motivo?</label>' +
      '<textarea class="pr-textarea" id="pr-motivo-recusa" placeholder="Escreva o motivo"' + (encerrada ? ' disabled' : '') + '></textarea></div>' +
      (encerrada ? '' : (
        '<div class="pr-rodape-acoes">' +
        '<button type="button" class="btn azul" data-act="pr-parte-aprovar" data-id="' + esc(prop.id) + '" data-balao="pr-area-aprovo">APROVO A PROPOSTA</button>' +
        '<button type="button" class="btn contorno" data-act="pr-parte-recusar" data-id="' + esc(prop.id) + '">NÃO APROVO</button>' +
        '</div>'
      )) +
      '</section></main>'
    );
  }

  // ---------- Enviar Link da Proposta ----------
  function telaEnviarLink(id, ultimaProposta) {
    const lista = API.acoes.listar();
    const alvoId = id || API.lerRascunho().id || ultimaProposta || lista[0]?.id || '';
    const prop = lista.find(p => p.id === alvoId) || lista[0];
    const perfil = API.perfilAtual();
    const mot = API.bloqueio.enviarLink(prop, perfil);
    const podeVendedor = prop && !mot ? API.todosAprovaram(prop) : false;
    const opts = lista.map(p => '<option value="' + esc(p.id) + '"' + (prop && p.id === prop.id ? ' selected' : '') + '>' + esc(p.id) + '</option>').join('');

    return (
      topo('ENVIAR LINK DA PROPOSTA', 'ADM · Propostas · Proposta rápida · Enviar link', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('enviar-link') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Enviar link da proposta</h2>' +
      (mot ? '<div class="pr-alerta-erro">' + esc(mot) + '</div>' : '') +
      '<div class="pr-campo"><label class="pr-campo-rotulo">Proposta</label>' +
      '<select class="pr-select" data-pr-trocar-link>' + opts + '</select></div>' +
      '<div class="pr-campo">' + campoCab(1, 'Enviar para:') +
      '<div class="pr-check-lista">' +
      ['Comprador', 'Corretor da venda', 'Captador', 'Líder de vendas'].map(d =>
        '<div class="pr-check-item"><label class="pr-check-label"><input type="checkbox" data-pr-link-dest="' + esc(d) + '"' + (mot ? ' disabled' : '') + '> ' + esc(d) + '</label></div>'
      ).join('') +
      '<div class="pr-check-item"><label class="pr-check-label">' +
      '<input type="checkbox" data-pr-link-dest="Vendedor"' + (podeVendedor ? '' : ' disabled') + '> ' +
      (podeVendedor ? 'Vendedor (aprovado por todos)' : '🔒 Vendedor · liberado somente após a aprovação de todos') +
      '</label></div>' +
      '</div></div>' +
      '<div class="pr-campo">' + campoCab(2, 'Enviar como?') +
      '<div class="pr-canais">' +
      ['a) Zap', 'b) E-mail', 'c) Área de trabalho'].map(c =>
        '<label class="pr-check-label"><input type="checkbox" data-pr-link-canal="' + esc(c) + '"' + (mot ? ' disabled' : '') + '> ' + esc(c) + '</label>'
      ).join('') +
      '</div></div>' +
      '<div class="pr-rodape-acoes">' +
      '<button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button>' +
      (mot ? '' : '<button type="button" class="btn azul" data-act="pr-confirmar-link" data-id="' + esc(prop?.id || '') + '">Enviar link</button>') +
      '</div></section></main>'
    );
  }

  // ---------- Calcular Juros ----------
  function telaCalcularJuros() {
    const d = API.lerRascunho();
    const tot = API.calcularTotais(d);
    const semConf = d.possuiConfissao === 'Não' || d.confissaoNaoAplica || d.confissaoParte4NaoAplica;
    const valData = API.validarDataBr(d.dataPrimeiraParcela);
    const script = API.gerarScriptIA(d);
    return (
      topo('CALCULAR JUROS', 'ADM · Propostas · Proposta rápida · Calcular juros', '#/cadastro/3') +
      '<main class="conteudo">' +
      barraPrevia('calcular-juros') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Calculando a parcela mensal da confissão</h2>' +
      '<div class="pr-campo">' + campoCab(1, 'Valor da confissão') +
      '<input class="pr-input" readonly value="🔒 ' + esc(semConf ? 'Não se aplica' : (tot.confissao > 0 ? API.formatarMoeda(tot.confissao) : 'Não informado')) + '"></div>' +
      '<div class="pr-campo">' + campoCab(2, 'Quantidade de meses') +
      '<input class="pr-input" readonly value="🔒 ' + esc(d.parcelasConfissaoNaoAplica || semConf ? 'Não se aplica' : (d.qtdParcelasConfissao || 'Não informado')) + '"></div>' +
      '<div class="pr-campo">' + campoCab(3, 'Data da primeira parcela') +
      '<input class="pr-input' + (!valData.ok ? ' pr-input-erro' : '') + '" data-pr-campo="dataPrimeiraParcela" data-pr-data="1" value="' + esc(d.dataPrimeiraParcela || '') + '" placeholder="DD/MM/AAAA">' +
      (!valData.ok ? '<div class="pr-erro-msg">' + esc(valData.erro) + '</div>' : '') +
      '</div>' +
      '<div class="pr-campo">' + campoCab(4, 'Juros simples ao mês') +
      radioGrupo('correcaoJurosSimples', ['1%', '2%', '3%', '4%', '5%'], d.correcaoJurosSimples, false) + '</div>' +
      '<div class="pr-subsecao"><b>SCRIPT PARA SUA IA</b><small>Gerado automaticamente com os dados da proposta</small></div>' +
      '<div class="pr-script-box" id="pr-script-ia">' + esc(script) + '</div>' +
      '<button type="button" class="btn azul pr-btn-bloco" data-act="pr-copiar-script">COPIAR SCRIPT PARA SUA IA</button>' +
      '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="3">Voltar</button></div>' +
      '</section></main>'
    );
  }

  // ---------- Comissões ----------
  function telaComissoes() {
    return (
      topo('COMISSÕES', 'ADM · Propostas · Proposta rápida · Comissões', '#/cadastro/1') +
      '<main class="conteudo">' +
      barraPrevia('comissoes') +
      '<section class="pr-secao-card">' +
      '<h2 class="pr-secao-tit">Selecione</h2>' +
      '<div class="pr-comissoes-grade">' +
      '<div class="pr-menu-card">' +
      '<button type="button" class="pr-menu-btn" data-act="pr-em-construcao" data-v="Regras de comissão"><span class="pr-dica-ico">?</span><span>Regras de comissão</span></button>' +
      '<p class="pr-menu-desc">EM CONSTRUÇÃO</p></div>' +
      '<div class="pr-menu-card">' +
      '<button type="button" class="pr-menu-btn" data-act="pr-em-construcao" data-v="Comissão da proposta?"><span class="pr-dica-ico">?</span><span>Comissão da proposta?</span></button>' +
      '<p class="pr-menu-desc">EM CONSTRUÇÃO</p></div>' +
      '</div>' +
      '<div class="pr-rodape-acoes"><button type="button" class="btn contorno" data-act="pr-ir-etapa" data-v="1">Voltar</button></div>' +
      '</section></main>'
    );
  }

  window.TelasPropostaRapida = {
    telaCartaPadrao,
    telaCadastro1,
    telaCadastro2,
    telaCadastro3,
    telaPlanilha,
    telaCorrespondente,
    telaMinhasPropostas,
    telaTodasPropostas,
    telaGridAprovacao,
    telaPropostasAdm,
    telaCancelar,
    telaAprovar,
    telaAprovoArea,
    telaEnviarLink,
    telaCalcularJuros,
    telaComissoes
  };
})();
