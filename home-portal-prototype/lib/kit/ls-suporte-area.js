/* Love Sale · Design Kit · Suporte na área de trabalho (ls-suporte-area.js)
   Página do botão SUPORTE de Minhas Mensagens. Tudo na tela, sem pop-up de opções:
   1) clica no atendimento (coluna ENVIAR PARA); 2) PASSO 1 · marca as opções, em cima; 3) PASSO 2 · assunto e descrição, embaixo;
   4) ENVIAR MENSAGEM abre o pop-up padrão de mensagem enviada, com o protocolo abaixo da logo.
   MEUS PEDIDOS: um bloco por atendimento, cada um em linha própria. Clicar num pedido abre a CONVERSA (fórum), com o campo de resposta no fim, e o HISTÓRICO.
   Montada só com peças do kit (.tm-*, .chip, .inp, .btn, .gadv, .selo, LS.mensagem) e tokens --ls-*.
   As regras ficam em lib/api/suporte-area.js (window.ApiSuporteArea), carregado antes deste arquivo.
   Para plugar numa role: UI.suporteArea({ papel, reg, usuario, voltar }) na rota 'suporte' do módulo.
   inicio: 'meus' abre direto em Meus pedidos (cartão Meus suportes da área de trabalho, 24/12/2026). */
(() => {
  'use strict';
  const LS = window.LS;
  const UI = (LS.ui = LS.ui || {});
  const esc = LS.esc;
  const API = () => window.ApiSuporteArea;

  // ---------- estado da tela (na memória; o que foi escrito volta do rascunho da aba, em lib/api/suporte-area.js) ----------
  const vazio = () => ({ aba: 'novo', tipo: 'lider', opcao: '', outro: '', assunto: '', texto: '', anexos: [], tinhaAnexo: false, pedido: '', resposta: '', erros: {} });
  let estado = vazio();
  let ctx = null;
  let naTela = false;
  window.addEventListener('ls:render', () => {
    if (document.querySelector('#app .sa-layout')) return;
    if (naTela) {
      soltarAnexos();
      estado = vazio();
    }
    naTela = false;
  });
  // Rascunho (29/12/2026): cada tipo de pedido volta com o que a pessoa escreveu, só na conta dela e só nesta aba.
  const abrirTipo = tipo => ({ ...vazio(), tipo, ...API().rascunho(ctx.papel, ctx.reg, tipo) });
  const guardar = () => API().guardarRascunho(ctx.papel, ctx.reg, estado.tipo, { ...estado, tinhaAnexo: estado.tinhaAnexo || estado.anexos.length > 0 });
  // O arquivo anexado não fica no rascunho: ao trocar de tipo ou sair, ele é solto e a tela avisa quando o texto volta.
  const soltarAnexos = () => estado.anexos.forEach(x => API().apagarAnexo(x.ref));
  const limparErro = () => { estado.erros = {}; };
  // Endereço (29/12/2026): a aba e o chamado aberto ficam no link (#/suporte?aba=meus, ?pedido=P-0007). F5 e o Voltar do navegador
  // mantêm a pessoa onde estava. O chamado continua passando por API().obter, que só entrega o que é da conta.
  const enderecoDe = ({ aba, pedido }) => (aba === 'detalhe' ? '?pedido=' + encodeURIComponent(pedido) : aba === ctx.inicio ? '' : '?aba=' + aba);
  function doEndereco(inicio) {
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    if (q.get('pedido')) return { aba: 'detalhe', pedido: q.get('pedido') };
    return { aba: /^(novo|meus)$/.test(q.get('aba')) ? q.get('aba') : inicio, pedido: '' };
  }
  function mostrar(aba, pedido = '') {
    Object.assign(estado, { aba, pedido, resposta: aba === 'detalhe' ? API().rascunhoResposta(ctx.papel, ctx.reg, pedido) : '' });
    limparErro();
    const novo = '#/' + LS.rota() + enderecoDe(estado);
    if (location.hash !== novo) history.pushState(null, '', novo);
    LS.render();
  }

  // ---------- peças ----------
  function seloStatus(p) {
    const st = API().statusVisivel(p);
    return '<span class="selo ' + API().corStatus(st) + '">' + esc(st) + '</span>' + (p.reaberto && !API().concluido(p) ? ' <span class="selo s-amarelo">reaberto</span>' : '');
  }
  // Erro no padrão do kit: contorno vermelho no campo (.tem-erro) e a frase embaixo, em todos os campos errados.
  const classeDe = campo => 'campo' + (estado.erros[campo] ? ' tem-erro' : '');
  const ariaDe = campo => (estado.erros[campo] ? ' aria-invalid="true" aria-describedby="sa-erro-' + campo + '"' : '');
  const erroDe = campo => (estado.erros[campo] ? '<div class="erro" id="sa-erro-' + campo + '" role="alert">' + esc(estado.erros[campo]) + '</div>' : '');

  function passoOpcoes(a) {
    const chips = a.opcoes
      .map(o => '<button type="button" class="chip' + (estado.opcao === o ? ' on' : '') + '" data-act="sa-opcao" data-v="' + esc(o) + '" aria-pressed="' + (estado.opcao === o) + '">' + esc(o) + '</button>')
      .join('');
    const lider = estado.tipo === 'lider'
      ? '<div class="campo trav"><label>Seu líder de vendas</label><div class="inp-trav">🔒 Sem líder cadastrado: o pedido vai à ADM</div></div>'
      : '';
    const outro = a.outro && estado.opcao === a.outro.opcao
      ? '<div class="' + classeDe('outro') + '"><label for="sa-outro">' + esc(a.outro.rotulo) + ' <span class="ast">*</span></label>' +
        '<input class="inp" id="sa-outro" data-sa-campo="outro" maxlength="' + API().MAX_OUTRO + '" autocomplete="off" placeholder="' + esc(a.outro.dica) + '" value="' + esc(estado.outro) + '"' + ariaDe('outro') + '>' + erroDe('outro') + '</div>'
      : '';
    return lider + '<div class="' + classeDe('opcao') + '"><label id="sa-pergunta">' + esc(a.pergunta) + ' <span class="ast">*</span></label><div class="chips' + (a.emColunas ? ' sa-chips-5' : '') + '" role="group" aria-labelledby="sa-pergunta"' + (estado.erros.opcao ? ' aria-describedby="sa-erro-opcao"' : '') + '>' + chips + '</div>' + erroDe('opcao') + '</div>' + outro;
  }
  // Nome do anexo: com o arquivo guardado neste navegador, é um botão que abre.
  const nomeAnexo = x =>
    x.ref
      ? '<button type="button" class="sa-ver" data-act="sa-ver-anexo" data-ref="' + esc(x.ref) + '" data-tipo="' + esc(x.tipo) + '" aria-label="Abrir ' + esc(x.nome) + '">' + esc(x.nome) + '</button>'
      : esc(x.nome);
  function anexoHTML(a) {
    if (!a.anexo) return '';
    const L = API().LIM;
    const dica = a.anexo === 'print' ? 'Opcional · só imagem (print da tela) · até ' + L.prints + ' arquivos · até ' + L.printMB + ' MB cada' : 'Opcional · imagem, PDF, Word ou texto · até ' + L.provas + ' arquivos · até ' + L.provaMB + ' MB cada';
    const lista = estado.anexos.length
      ? '<div class="sa-anexos">' + estado.anexos.map((x, i) => '<span class="selo s-azul">📄 ' + nomeAnexo(x) + ' <button type="button" class="sa-tirar" data-act="sa-tirar" data-i="' + i + '" aria-label="Tirar ' + esc(x.nome) + '">✕</button></span>').join('') + '</div>'
      : estado.tinhaAnexo
        ? '<small role="status"><b>O anexo não ficou guardado no rascunho.</b> Se ele ainda for necessário, anexe de novo.</small>'
        : '';
    return '<div class="sa-anexar"><label class="btn contorno" for="sa-arquivo">📎 Anexar documento</label>' +
      '<input class="sa-arquivo" type="file" id="sa-arquivo" data-sa-anexo="1" multiple accept="' + (a.anexo === 'print' ? 'image/*' : 'image/*,.pdf,.doc,.docx,.txt') + '">' +
      '<small>' + esc(dica) + '</small>' + erroDe('anexos') + lista + '</div>';
  }
  function telaNovo(a) {
    const A = API();
    return '<section class="sa-cartao"><header class="sa-cartao-cab"><h2>' + a.ico + ' Atendimento: ' + esc(a.nome) + '</h2><span class="pill">Passo 1 · Opções</span></header>' +
      '<div class="sa-cartao-corpo">' + passoOpcoes(a) + '</div>' +
      '<header class="sa-cartao-cab sa-cab-2"><h2>Escreva sua mensagem</h2><span class="pill">Passo 2 · Pedido</span></header>' +
      '<div class="sa-cartao-corpo">' +
      '<div class="' + classeDe('assunto') + '"><label for="sa-assunto">Assunto <span class="ast">*</span></label>' +
      '<input class="inp" id="sa-assunto" data-sa-campo="assunto" maxlength="' + A.MAX_ASSUNTO + '" autocomplete="off" placeholder="Ex.: Dúvida sobre comissão ou erro no aplicativo" value="' + esc(estado.assunto) + '"' + ariaDe('assunto') + '>' + erroDe('assunto') + '</div>' +
      '<div class="' + classeDe('texto') + '"><label for="sa-texto">Descreva seu pedido <span class="ast">*</span></label>' +
      '<textarea class="inp" id="sa-texto" data-sa-campo="texto" rows="7" maxlength="' + A.MAX_TEXTO + '" placeholder="Escreva aqui os detalhes do seu pedido..."' + ariaDe('texto') + '>' + esc(estado.texto) + '</textarea>' +
      '<small class="sa-conta" id="sa-conta">' + estado.texto.length + '/' + A.MAX_TEXTO + '</small>' + erroDe('texto') + '</div>' +
      anexoHTML(a) +
      (estado.tipo === 'tecnico' ? '<div class="campo trav"><label>Modelo do celular e versão do app</label><div class="inp-trav">🔒 ' + esc(A.aparelho() + ' · ' + A.VERSAO_APP) + '</div></div>' : '') +
      erroDe('gravar') +
      '<div class="sa-acoes"><button type="button" class="btn contorno" data-act="sa-limpar">✕ Limpar</button>' +
      '<button type="button" class="btn azul grande" data-act="sa-enviar">📨 Enviar mensagem</button></div>' +
      '<p class="sa-nota">Protótipo: o pedido fica só neste navegador (simulação)' + (a.sigilo ? '. Na denúncia, só o principal gestor vê quem enviou.' : '.') + '</p>' +
      '</div></section>';
  }

  function blocoPedidos(tipo) {
    const A = API();
    const a = A.atendimento(tipo);
    const lista = A.listar(ctx.papel, ctx.reg).filter(p => p.tipo === tipo);
    const novas = A.idsComRespostaNova(ctx.papel, ctx.reg);
    const tecnico = tipo === 'tecnico';
    const corpo = lista.length
      ? lista.map(p => {
          const respondido = A.temResposta(p);
          const nova = novas.has(p.id);
          // "Resposta nova" fica na coluna Status, embaixo do status, e a linha inteira ganha destaque (assunto livre).
          return '<tr' + (nova ? ' class="sa-nova"' : '') + '><td class="sa-c-data">' + esc(tecnico ? p.protocolo : p.quando || A.dataHora(p.criado_ts)) + '</td>' +
            '<td class="sa-c-assunto">' + esc(A.assunto(p)) + '</td>' +
            '<td class="sa-c-status"><div class="sa-status">' + seloStatus(p) + (nova ? '<span class="selo s-vermelho sa-selo-nova">🔔 Resposta nova</span>' : '') + '</div></td>' +
            '<td class="acoes sa-c-acao"><div class="sa-acao">' + UI.gbGrade({ ico: respondido ? '✉' : '📂', txt: respondido ? 'Ver resposta' : 'Abrir', act: 'sa-abrir', id: p.id, prim: true }) + '</div></td></tr>';
        }).join('')
      : '<tr><td colspan="4"><div class="tc-vazio"><b>Nenhum pedido enviado ainda.</b></div></td></tr>';
    return '<section class="sa-bloco"><h3>' + a.ico + ' ' + esc(a.nome.toUpperCase()) + '</h3><div class="tabwrap"><table class="gadv sa-grade"><thead><tr><th class="sa-c-data">' + (tecnico ? 'Protocolo' : 'Data') +
      '</th><th class="sa-c-assunto">Assunto</th><th class="sa-c-status">Status</th><th class="acoes sa-c-acao">Ação</th></tr></thead><tbody>' + corpo + '</tbody></table></div></section>';
  }
  const telaMeus = () => ['lider', 'tecnico', 'sugestao', 'ouvidoria'].map(blocoPedidos).join('');

  function telaDetalhe() {
    const A = API();
    const p = A.obter(ctx.papel, ctx.reg, estado.pedido);
    if (!p) return '<p class="mp">Pedido não encontrado.</p><div><button type="button" class="btn contorno" data-act="sa-meus">← Voltar a Meus pedidos</button></div>';
    A.marcarLidos(ctx.papel, ctx.reg, p.id);
    const a = A.atendimento(p.tipo);
    const c = p.campos;
    const cartao = (rotulo, valor) => '<div class="sa-meta"><small>' + esc(rotulo) + '</small><b>' + esc(valor) + '</b></div>';
    const metas = { lider: [['Resposta por', c.resposta_por]], tecnico: [['Módulo', c.modulo], ['Celular e versão do app', c.aparelho ? c.aparelho + ' · ' + (c.versao || '') : 'não informado']], sugestao: [['Parte da rede', c.parte]], ouvidoria: [['Retorno preferido', c.retorno]] }[p.tipo];
    const anexos = a.anexo
      ? '<div class="sa-meta"><small>' + (p.tipo === 'ouvidoria' ? 'Anexos (sigilosos)' : 'Anexos') + '</small><b>' + (p.anexos.map(nomeAnexo).join(', ') || 'Sem anexos') + '</b></div>'
      : '';
    const responder = A.concluido(p)
      ? '<div class="aviso">' + esc(A.ERRO_CONCLUIDO) + '</div>'
      : '<div class="' + classeDe('resposta') + '"><label for="sa-resposta">Sua resposta <span class="ast">*</span></label>' +
        '<textarea class="inp" id="sa-resposta" data-sa-campo="resposta" rows="4" maxlength="' + A.MAX_TEXTO + '" placeholder="Escreva aqui a sua resposta..."' + ariaDe('resposta') + '>' + esc(estado.resposta) + '</textarea>' +
        '<small class="sa-conta" id="sa-conta">' + estado.resposta.length + '/' + A.MAX_TEXTO + '</small>' + erroDe('resposta') + '</div>' +
        '<div class="sa-acoes sa-fim"><button type="button" class="btn azul grande" data-act="sa-responder">📨 Enviar resposta</button></div>';
    const espera = A.temResposta(p) || A.concluido(p) ? '' : '<p class="mp">Ainda sem resposta. Quando a equipe responder, ela aparece aqui.</p>';
    const hist = p.historico.map(h => '<li><b>' + esc(A.dataHora(h.ts)) + '</b> · ' + esc(h.quem) + ' · ' + esc(A.acaoVisivel(h.acao)) + '</li>').join('');
    return '<section class="sa-cartao"><div class="sa-det-topo"><div><h2>' + a.ico + ' ' + esc(A.assunto(p)) + '</h2><p>' + esc(p.protocolo || p.id) + ' · ' + esc(a.longo) + ' · Aberto em ' + esc(A.dataHora(p.criado_ts)) + '</p></div>' + seloStatus(p) + '</div>' +
      '<div class="sa-cartao-corpo"><div class="sa-metas">' + metas.map(([r, v]) => cartao(r, v)).join('') + anexos + '</div></div></section>' +
      '<section class="sa-cartao"><header class="sa-cartao-cab"><h2>💬 Conversa</h2></header><div class="sa-cartao-corpo">' +
      A.conversaHTML(A.conversaDe(ctx.papel, ctx.reg, p)) + espera + responder + '</div></section>' +
      '<section class="sa-cartao"><header class="sa-cartao-cab"><h2>🕘 Histórico</h2></header><div class="sa-cartao-corpo"><ul class="sa-hist">' + hist + '</ul></div></section>' +
      '<div><button type="button" class="btn contorno" data-act="sa-meus">← Voltar a Meus pedidos</button></div>';
  }

  // ---------- tela ----------
  UI.suporteArea = ({ papel, reg, usuario = '', voltar = { act: 'ir', v: 'area' }, voltarSub = 'para Minhas Mensagens', inicio = 'novo' }) => {
    // Outra entrada (Suporte ou Meus suportes) ou outra conta: a tela recomeça na aba pedida.
    if (!naTela || ctx?.inicio !== inicio || ctx.papel !== papel || ctx.reg !== reg) estado = null;
    ctx = { papel, reg, usuario, voltar, inicio };
    naTela = true;
    const A = API();
    estado = estado || { ...abrirTipo(A.tipoDoRascunho(papel, reg)), aba: inicio };
    // O endereço manda: F5, link direto e Voltar ou Avançar do navegador.
    const pedida = doEndereco(inicio);
    if (pedida.aba !== estado.aba || pedida.pedido !== estado.pedido) {
      Object.assign(estado, pedida, { erros: {}, resposta: pedida.pedido ? A.rascunhoResposta(papel, reg, pedida.pedido) : '' });
    }
    const novas = A.naoLidas(papel, reg);
    const noNovo = estado.aba === 'novo';
    const botoes = Object.entries(A.ATENDIMENTOS).map(([tipo, a]) =>
      UI.tmBotaoLado({ ico: a.ico, titulo: a.nome, sub: a.sub, act: 'sa-tipo', v: tipo, on: noNovo && estado.tipo === tipo })
    );
    const lado = UI.tmLado('ENVIAR PARA', [
      ...botoes,
      UI.tmBotaoLado({ ico: '📋', titulo: 'Meus pedidos', sub: novas ? (novas === 1 ? '1 pedido respondido' : novas + ' pedidos respondidos') : '', act: 'sa-meus', on: !noNovo, alerta: novas }),
      UI.tmBotaoLado({ ico: '◀', titulo: 'Voltar', sub: voltarSub, act: 'sa-voltar', v: voltar.v, voltar: true })
    ]);
    // No formulário, o botão Novo pedido não aparece: a pessoa já está nele (24/12/2026).
    const extra = (noNovo ? '' : '<button type="button" class="pill sa-pill-bt" data-act="sa-novo">Novo pedido</button>') +
      '<button type="button" class="pill sa-pill-bt' + (noNovo ? '' : ' on') + (novas ? ' sa-pill-alerta' : '') + '" data-act="sa-meus">Meus pedidos' + (novas ? ' · 🔔 ' + novas + (novas === 1 ? ' resposta nova' : ' respostas novas') : '') + '</button>';
    const miolo = estado.aba === 'detalhe' ? telaDetalhe() : estado.aba === 'meus' ? telaMeus() : telaNovo(A.atendimento(estado.tipo));
    return '<main class="conteudo tm"><div class="tm-container">' +
      UI.tmFaixa({ titulo: 'SUPORTE LOVE SALE', sub: usuario, extra }) +
      '<div class="tm-layout sa-layout">' + lado + '<section class="tm-main sa-main">' + miolo + '</section></div></div></main>';
  };

  // ---------- ações ----------
  LS.acao('sa-tipo', el => {
    if (estado.aba === 'novo' && estado.tipo === el.dataset.v) return API().mostrarConteudo();
    if (estado.tipo !== el.dataset.v) {
      soltarAnexos();
      estado = abrirTipo(el.dataset.v);
    }
    mostrar('novo');
    API().mostrarConteudo();
  });
  LS.acao('sa-novo', () => {
    mostrar('novo');
    API().mostrarConteudo();
  });
  LS.acao('sa-meus', () => {
    mostrar('meus');
    API().mostrarConteudo();
  });
  // Voltar do topo: do detalhe para Meus pedidos e da aba inicial para a tela anterior.
  LS.voltarDentro?.push(() => {
    if (!document.querySelector('#app .sa-layout') || estado.aba === ctx.inicio) return false;
    mostrar(estado.aba === 'detalhe' ? 'meus' : ctx.inicio);
    return true;
  });
  LS.acao('sa-abrir', el => {
    mostrar('detalhe', el.dataset.id);
    API().mostrarConteudo();
  });
  LS.acao('sa-opcao', el => {
    estado.opcao = el.dataset.v;
    guardar();
    delete estado.erros.opcao;
    delete estado.erros.outro;
    LS.render();
    document.getElementById('sa-outro')?.focus();
  });
  function limpar() {
    soltarAnexos();
    API().apagarRascunho(ctx.papel, ctx.reg, estado.tipo);
    estado = { ...vazio(), tipo: estado.tipo };
    LS.render();
  }
  // Pergunta antes só quando há o que perder (29/12/2026).
  LS.acao('sa-limpar', () => {
    const escrito = [estado.outro, estado.assunto, estado.texto].some(x => x.trim()) || estado.anexos.length;
    if (!escrito) return limpar();
    LS.confirmar({ ...LS.popup('suporte-limpar'), sim: 'Limpar', fn: limpar });
  });
  LS.acao('sa-tirar', el => {
    const [fora] = estado.anexos.splice(Number(el.dataset.i), 1);
    API().apagarAnexo(fora?.ref);
    estado.tinhaAnexo = false;
    guardar();
    LS.render();
  });
  LS.acao('sa-ver-anexo', async el => {
    if (!(await API().abrirAnexo(el.dataset.ref, el.dataset.tipo))) LS.toast('Este arquivo não está guardado neste navegador.');
  });
  LS.acao('sa-voltar', el => LS.ir(el.dataset.v || ''));
  LS.acao('sa-responder', () => {
    const r = API().responder(ctx.papel, ctx.reg, estado.pedido, estado.resposta);
    if (r.erro) {
      estado.erros = r.campo ? { [r.campo]: r.erro } : {};
      if (!r.campo) LS.toast(r.erro);
      API().ignorarSegundoClique();
      LS.render();
      API().levarAoCampo(document.getElementById('sa-resposta'));
      return;
    }
    API().ignorarSegundoClique();
    API().guardarRascunhoResposta(ctx.papel, ctx.reg, estado.pedido, '');
    estado.resposta = '';
    limparErro();
    LS.toast('Resposta enviada. A equipe vai ver no chamado.');
    LS.render();
    API().mostrarMensagemNova();
  });
  // Guarda o que a pessoa digita sem redesenhar a tela (o foco não se perde).
  document.addEventListener('input', ev => {
    const nome = ev.target.dataset?.saCampo;
    if (!nome) return;
    estado[nome] = ev.target.value;
    if (nome === 'resposta') API().guardarRascunhoResposta(ctx.papel, ctx.reg, estado.pedido, estado.resposta);
    else guardar();
    if (nome === 'texto' || nome === 'resposta') {
      const conta = document.getElementById('sa-conta');
      if (conta) conta.textContent = estado[nome].length + '/' + API().MAX_TEXTO;
    }
    if (estado.erros[nome]) {
      delete estado.erros[nome];
      ev.target.removeAttribute('aria-invalid');
      ev.target.removeAttribute('aria-describedby');
      const campo = ev.target.closest('.campo');
      campo?.classList.remove('tem-erro');
      campo?.querySelector('.erro')?.remove();
    }
  });
  document.addEventListener('change', async ev => {
    if (!ev.target.dataset?.saAnexo) return;
    const arquivos = Array.from(ev.target.files || []);
    ev.target.value = '';
    if (!arquivos.length) return;
    const pedido = estado;
    const r = API().validarAnexos(estado.tipo, arquivos, estado.anexos);
    if (window.indexedDB) {
      for (const x of r.aceitos) x.ref = await API().guardarAnexo(arquivos.find(f => f.name === x.nome && f.size === x.tam));
      r.recusados.push(...r.aceitos.filter(x => !x.ref).map(x => x.nome + ': ' + API().ERRO_ANEXO));
      r.aceitos = r.aceitos.filter(x => x.ref);
    }
    // trocou de tipo ou saiu enquanto o arquivo era guardado: ele não entra no outro pedido
    if (estado !== pedido) {
      r.aceitos.forEach(x => API().apagarAnexo(x.ref));
      return;
    }
    estado.anexos.push(...r.aceitos);
    if (r.aceitos.length) estado.tinhaAnexo = false;
    guardar();
    delete estado.erros.anexos;
    if (r.recusados.length) estado.erros.anexos = 'Não anexado: ' + r.recusados.join(' · ');
    LS.render();
  });
  LS.acao('sa-enviar', () => {
    const r = API().enviar(ctx.papel, ctx.reg, { tipo: estado.tipo, opcao: estado.opcao, outro: estado.outro, assunto: estado.assunto, texto: estado.texto, nome: ctx.usuario, anexos: estado.anexos });
    if (r.erro) {
      // Falha (campo vazio ou gravação): nada de "enviada"; o texto digitado continua na tela.
      estado.erros = r.erros;
      // Clique duplo: o segundo clique cairia no que subiu para o lugar do botão e marcava um módulo sem querer.
      API().ignorarSegundoClique();
      LS.render();
      if (!r.erros.gravar) LS.toast('Confira os campos marcados em vermelho.');
      const alvo = { opcao: '[data-act="sa-opcao"]', outro: '#sa-outro', assunto: '#sa-assunto', texto: '#sa-texto' }[r.campo] || '[data-act="sa-enviar"]';
      API().levarAoCampo(document.querySelector('.sa-main ' + alvo));
      return;
    }
    API().ignorarSegundoClique();
    API().apagarRascunho(ctx.papel, ctx.reg, estado.tipo);
    const a = API().atendimento(r.pedido.tipo);
    const padrao = a.sigilo ? 'ouvidoria-enviada' : a === API().atendimento('lider') ? 'suporte-sem-lider' : 'suporte-enviado';
    estado = abrirTipo('lider');
    mostrar('meus');
    LS.mensagem({ ...LS.mensagensPadrao.usar(padrao), destaque: 'PEDIDO ENVIADO · Protocolo ' + (r.pedido.protocolo || r.pedido.id) });
  });
})();
