/* ===== Dashboard ADM · MENSAGENS DE TODOS (job Todas as Mensagens v3, 17/12/2026) =====
   Menu Tecnologia › Mensagens de todos (rota própria #/mensagens-de-todos, sem tocar em Mensagens ADM Interno).
   - Entrada com a senha master: a mesma sessão do PIN dos módulos da ADM (lovesale_previa_adm_entrada_v1).
   - Grid de usuários: total de mensagens, não lidas, termos pendentes e último acesso.
   - Ver mensagens: a mesma tela do usuário (chat), só para leitura e sem as conversas entre pessoas, e cada abertura fica registrada (LGPD).
   - Reenviar mensagem e lembrete de termo pendente.
   - Catálogo de mensagens (#/mensagens-de-todos/catalogo): todas as mensagens padrão, com o número de Mensagens ADM Interno, edição e histórico (Roberto, 22/12/2026).
     Regras em LS.mensagensPadrao (lib/kit/ls-base.js).
   Todas as roles com cadastro (Roberto, 22/12/2026): ApiTodasMensagens.usuarios() reúne quem está em PAPEIS[x].liberado.
   Regras em lib/api/todas-mensagens.js; tela do usuário em lib/kit/ls-todas-mensagens.js. Carregado depois de modulos-adm.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const esc = LS.esc;
  const API = window.ApiTodasMensagens;
  const ROTA = 'mensagens-de-todos';
  const estado = { aba: 'todos', busca: '', setores: [], erroPin: '' };

  const usuarios = API.usuarios;
  const usuario = (papel, reg) => usuarios().find(u => u.papel === papel && u.reg === reg);

  // ---------- moldura ----------
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  function achar() {
    const grupo = LS.moldura.catalogo.find(c => c.setores.some(s => s.chave === ROTA));
    return { grupo, setor: grupo?.setores.find(s => s.chave === ROTA) };
  }
  function tela(id, nome, conteudo, extra) {
    const { grupo, setor } = achar();
    const trilha = [raiz];
    if (grupo) trilha.push({ txt: grupo.nome, act: 'adm-setor', v: grupo.chave });
    trilha.push(extra ? { txt: 'Mensagens de todos', act: 'ir', v: ROTA } : { txt: 'Mensagens de todos' });
    if (extra) trilha.push({ txt: extra });
    const caminho = ADM.caminho(trilha, trilha.at(-2));
    // .hub: o mesmo respiro das outras telas do miolo da ADM.
    return [id, nome, LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo: '<div class="hub tm-hub">' + conteudo + '</div>', grupo, setor })];
  }

  // ---------- senha master ----------
  function telaPin() {
    const bloqueado = API.pin.bloqueado();
    const conteudo = '<section class="card tm-pin" aria-label="Senha master">' +
      '<div class="tm-pin-ico" aria-hidden="true">🔐</div><h2>Senha master</h2>' +
      (bloqueado
        ? '<div class="erro-geral" role="alert">Acesso bloqueado depois de 3 erros. Tente de novo em 15 minutos.</div>' +
          '<div class="tm-pin-acoes"><button type="button" class="btn contorno grande" data-act="adm-setor" data-v="tecnologia">Voltar</button></div>'
        : '<input class="inp" id="mt-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="Senha master (6 dígitos)" value="' + esc(API.pin.valorDemonstracao) + '">' +
          (estado.erroPin ? '<div class="erro" role="alert">' + esc(estado.erroPin) + '</div>' : '') +
          '<div class="tm-pin-acoes"><button type="button" class="btn contorno grande" data-act="adm-setor" data-v="tecnologia">Voltar</button>' +
          '<button type="button" class="btn azul grande" data-act="mt-pin">Entrar</button></div>') +
      '</section>';
    return tela('mensagens-de-todos-pin', 'Mensagens de todos', conteudo);
  }
  function conferirPin() {
    const campo = document.getElementById('mt-pin');
    const r = API.pin.conferir(campo ? campo.value.trim() : '');
    estado.erroPin = r.erro || '';
    LS.render();
    document.getElementById('mt-pin')?.focus();
  }
  LS.acao('mt-pin', conferirPin);
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.id === 'mt-pin') {
      ev.preventDefault();
      conferirPin();
    }
  });

  // ---------- grid de usuários ----------
  const num = (n, cls) => '<span class="tm-num ' + (n ? cls : 'zero') + '">' + n + '</span>';
  const ABAS = [['todos', 'Todos'], ...Object.keys(API.PAPEIS).filter(API.liberado).map(p => [p, API.PAPEIS[p].plural]), ['pendente', 'Com termo pendente']];
  const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function filtrar(linhas) {
    const busca = normal(estado.busca).trim();
    const digitos = LS.dig(estado.busca);
    return linhas.filter(u => {
      if (estado.aba === 'pendente' && !u.termosPendentes) return false;
      if (!['todos', 'pendente'].includes(estado.aba) && u.papel !== estado.aba) return false;
      if (estado.setores.length && !estado.setores.some(setor => u.setores.includes(setor))) return false;
      if (!busca) return true;
      return normal([u.nome, u.detalhe, u.reg, u.tipo].join(' ')).includes(busca) || (digitos.length >= 3 && LS.dig(u.cpf).includes(digitos));
    });
  }
  function telaLista() {
    const todas = API.resumoUsuarios(usuarios()).sort((a, b) => b.termosPendentes - a.termosPendentes || b.naoLidas - a.naoLidas || a.nome.localeCompare(b.nome, 'pt-BR'));
    const linhas = filtrar(todas);
    const contagem = v => (v === 'todos' ? todas.length : v === 'pendente' ? todas.filter(u => u.termosPendentes).length : todas.filter(u => u.papel === v).length);
    const chips = ABAS.map(([v, txt]) => '<button type="button" class="chip' + (estado.aba === v ? ' on' : '') + '" data-act="mt-aba" data-v="' + v + '" aria-pressed="' + (estado.aba === v) + '">' + esc(txt) + ' (' + contagem(v) + ')</button>').join('');
    const busca = '<label class="tm-busca"><span aria-hidden="true">🔎</span><input data-mt-busca="1" value="' + esc(estado.busca) + '" placeholder="Buscar usuário: nome, CPF ou tipo" aria-label="Buscar usuário: nome, CPF ou tipo"></label>';
    const corpo = linhas.length
      ? linhas.map(u => '<tr>' +
          UI.cel(esc(u.nome), esc(u.reg + (u.detalhe ? ' · ' + u.detalhe : ''))) +
          '<td>' + esc(u.tipo) + '</td>' +
          '<td class="tm-c-num">' + u.mensagens + '</td>' +
          '<td class="tm-c-num">' + num(u.naoLidas, 'nl') + '</td>' +
          '<td class="tm-c-num">' + num(u.termosPendentes, 'tp') + '</td>' +
          '<td class="tm-c-acesso">' + esc(u.ultimoAcesso || 'Ainda não abriu') + '</td>' +
          '<td class="acoes"><div class="g-acoes">' +
          UI.gbGrade({ ico: '👁', txt: 'Ver msgs', act: 'mt-ver', id: u.papel + '|' + u.reg, prim: true }) +
          UI.gbGrade({ ico: '↻', txt: 'Reenviar', act: 'mt-reenviar', id: u.papel + '|' + u.reg, motivo: u.mensagens ? '' : 'Este usuário ainda não tem mensagens.' }) +
          UI.gbGrade({ ico: '⏰', txt: 'Lembrete', act: 'mt-lembrete', id: u.papel + '|' + u.reg, motivo: u.termosPendentes ? '' : 'Nenhum termo pendente para lembrar.' }) +
          '</div></td></tr>').join('')
      : '<tr><td colspan="7"><div class="tc-vazio"><b>' + 'Nenhum usuário com este filtro.' + '</b></div></td></tr>';
    const lado = UI.tmLado('MENSAGENS DE TODOS · ADM', [
      UI.tmBotaoLado({ ico: '🗂', titulo: 'Catálogo de mensagens', sub: 'códigos e edição', act: 'ir', v: ROTA + '/catalogo' }),
      UI.tmBotaoLado({ ico: '✍️', titulo: 'Termos pendentes', act: 'mt-termos-pendentes', on: estado.aba === 'pendente', alternavel: true }),
      UI.tmSetoresDropdown('mt-setores', estado.setores),
      UI.tmBotaoLado({ ico: '📊', titulo: 'Relatório', act: 'mt-relatorio' }),
      UI.tmBotaoLado({ ico: '◀', titulo: 'Voltar', sub: 'para a ADM', act: 'adm-setor', v: 'tecnologia', voltar: true })
    ]);
    const filtroSetor = estado.setores.length
      ? '<div class="tm-emuso" role="status"><span>Setores: ' + esc(estado.setores.join(', ')) + '</span><button type="button" class="btn contorno" data-act="mt-limpar">Limpar filtro</button></div>'
      : '';
    const conteudo = '<div class="tm-container">' +
      UI.tmFaixa({ titulo: 'MENSAGENS DE TODOS', pills: [todas.length === 1 ? '1 usuário' : todas.length + ' usuários'] }) +
      '<div class="tm-layout tm-adm">' + lado + '<section class="tm-main">' +
      '<div class="tm-filtros chips">' + busca + chips + '</div>' + filtroSetor +
      '<div class="gpad"><table class="gadv tm-grade"><thead><tr><th>Usuário</th><th>Tipo</th><th class="tm-c-num">Mensagens</th><th class="tm-c-num">Não lidas</th><th class="tm-c-num">Termos pendentes</th><th>Último acesso</th><th class="acoes">Ação</th></tr></thead><tbody>' +
      corpo + '</tbody></table></div>' +
      '</section></div></div>';
    return tela('mensagens-de-todos', 'Mensagens de todos', conteudo);
  }

  // ---------- mensagens de um usuário (somente leitura) ----------
  function telaUsuario(papel, reg) {
    const u = usuario(papel, reg);
    if (!u) return tela('mensagens-de-todos-vazio', 'Mensagens de todos', '<section class="card"><p class="mp">Usuário não encontrado.</p><button type="button" class="btn azul" data-act="ir" data-v="' + ROTA + '">Voltar à lista</button></section>');
    const conteudo = UI.todasMensagens({ papel, reg, usuario: u.nome, somenteLeitura: true, voltar: { act: 'ir', v: ROTA }, voltarSub: 'para a lista de usuários' });
    return tela('mensagens-de-todos-usuario', 'Mensagens de ' + u.nome, conteudo, u.nome + ' · ' + u.reg);
  }

  // ---------- catálogo de mensagens padrão ----------
  const CAT = LS.mensagensPadrao;
  const cat = { cadastro: '', busca: '', limite: 40 };
  const filtradas = () => {
    const busca = normal(cat.busca).trim();
    return CAT.lista().filter(m => (!cat.cadastro || m.modulo === cat.cadastro) && (!busca || normal([m.codigo, m.titulo, m.texto, m.para, m.cadastro].join(' ')).includes(busca)));
  };
  const semSinais = t => String(t || '').replace(/\*/g, '').replace(/\n+/g, ' ');
  function telaCatalogo() {
    const todas = CAT.lista();
    const linhas = filtradas();
    const parte = linhas.slice(0, cat.limite);
    const chip = (v, txt, n) => '<button type="button" class="chip' + (cat.cadastro === v ? ' on' : '') + '" data-act="mt-cat-cadastro" data-v="' + v + '" aria-pressed="' + (cat.cadastro === v) + '">' + esc(txt) + ' (' + n + ')</button>';
    const chips = chip('', 'Todas', todas.length) + CAT.cadastros().map(([v, txt]) => [v, txt, todas.filter(m => m.modulo === v).length]).filter(x => x[2]).map(x => chip(...x)).join('');
    const corpo = parte.length
      ? parte.map(m => '<tr><td class="tm-c-cod"><b>' + esc(m.codigo) + '</b></td>' +
          UI.cel(esc(semSinais(m.titulo) || semSinais(m.texto)), esc(m.quando)) +
          UI.cel(esc(m.cadastro), 'para ' + esc(m.para || 'quem usa a tela')) +
          '<td>' + (m.semUso ? UI.selo('Ainda não é enviada', 'cinza') : m.editada ? UI.selo('Editada', 'azul') + '<small>' + esc(m.em) + '</small>' : 'Original') + '</td>' +
          '<td class="acoes"><div class="g-acoes">' +
          UI.gbGrade({ ico: '✏️', txt: 'Editar', act: 'mt-cat-editar', id: m.codigo, prim: true }) +
          UI.gbGrade({ ico: '👁', txt: 'Ver', act: 'mt-cat-ver', id: m.codigo }) +
          UI.gbGrade({ ico: '🕘', txt: 'Histórico', act: 'mt-cat-hist', id: m.codigo, motivo: m.historico.length ? '' : 'Esta mensagem ainda não foi editada.' }) +
          '</div></td></tr>').join('')
      : '<tr><td colspan="5"><div class="tc-vazio"><b>Nenhuma mensagem com este filtro.</b></div></td></tr>';
    const lado = UI.tmLado('CATÁLOGO · ADM', [UI.tmBotaoLado({ ico: '◀', titulo: 'Voltar', sub: 'para a lista de usuários', act: 'ir', v: ROTA, voltar: true })]);
    const editadas = todas.filter(m => m.editada).length;
    const conteudo = '<div class="tm-container">' +
      UI.tmFaixa({ titulo: 'CATÁLOGO DE MENSAGENS', pills: [todas.length + ' mensagens', editadas === 1 ? '1 editada' : editadas + ' editadas'] }) +
      '<div class="tm-layout tm-adm">' + lado + '<section class="tm-main">' +
      '<p class="mp">O código é o número da mensagem em Tecnologia › Mensagens ADM Interno. Mensagem nova do portal entra lá sozinha. O texto editado vale para as próximas mensagens; as que já foram enviadas não mudam.</p>' +
      '<div class="tm-filtros chips"><label class="tm-busca"><span aria-hidden="true">🔎</span><input data-mt-cat-busca="1" value="' + esc(cat.busca) + '" placeholder="Buscar por código ou palavra" aria-label="Buscar por código ou palavra"></label>' + chips + '</div>' +
      '<div class="gpad"><table class="gadv tm-grade"><thead><tr><th>Código</th><th>Mensagem</th><th>Cadastro</th><th>Texto</th><th class="acoes">Ação</th></tr></thead><tbody>' + corpo + '</tbody></table></div>' +
      '<p class="mp"><small>Mostrando ' + parte.length + ' de ' + linhas.length + '.</small></p>' +
      (linhas.length > parte.length ? '<div><button type="button" class="btn contorno" data-act="mt-cat-mais">Ver mais</button></div>' : '') +
      '</section></div></div>';
    return tela('mensagens-de-todos-catalogo', 'Catálogo de mensagens', conteudo, 'Catálogo de mensagens');
  }
  LS.acao('mt-cat-cadastro', el => {
    Object.assign(cat, { cadastro: el.dataset.v, limite: 40 });
    LS.render();
  });
  LS.acao('mt-cat-mais', () => {
    cat.limite += 40;
    LS.render();
  });
  const carta = m => LS.mensagemHTML({ titulo: m.titulo || 'Mensagem', texto: m.texto, destaque: m.destaque, codigo: m.codigo, inerte: true });
  LS.acao('mt-cat-ver', el => {
    const m = CAT.obter(el.dataset.id);
    if (!m) return;
    LS.modal({
      titulo: m.codigo + ' · ' + m.cadastro,
      corpo: '<p class="mp">' + esc(m.quando) + (m.para ? ' Quem recebe: <b>' + esc(m.para) + '</b>.' : '') + '</p>' + carta(m),
      largo: true,
      botoes: [{ txt: '✏️ Editar', cls: 'azul', fn: () => {
        editar(m.codigo);
        return false;
      } }, { txt: 'Fechar', cls: 'contorno' }]
    });
  });
  const valorDe = id => (document.getElementById(id) || {}).value;
  function editar(codigo) {
    const m = CAT.obter(codigo);
    if (!m) return;
    const rot = (txt, html) => '<label class="campo"><div class="rot">' + txt + '</div>' + html + '</label>';
    const mostrarErro = txt => {
      const e = document.getElementById('mt-cat-erro');
      e.textContent = txt;
      e.hidden = false;
      return false;
    };
    const depois = (r, aviso) => {
      if (!r.ok) return mostrarErro(r.erro);
      LS.toast(aviso);
      LS.render();
    };
    LS.modal({
      titulo: 'Editar mensagem · ' + m.codigo,
      corpo: '<p class="mp">' + esc(m.cadastro) + ' · ' + esc(m.quando) + '</p>' +
        (m.original.titulo ? rot('Título <span class="ast">*</span>', '<textarea id="mt-cat-titulo" class="inp ok" rows="2" maxlength="120">' + esc(m.titulo) + '</textarea>') : '') +
        rot(m.escolha ? 'Botões (um por linha) <span class="ast">*</span>' : 'Texto <span class="ast">*</span>', '<textarea id="mt-cat-texto" class="inp ok" rows="9" maxlength="3000">' + esc(m.texto) + '</textarea>') +
        (m.temDestaque ? rot('Destaque', '<textarea id="mt-cat-destaque" class="inp ok" rows="2" maxlength="300">' + esc(m.destaque) + '</textarea>') : '') +
        (m.variaveis.length ? '<p class="mp">Campos automáticos (o portal troca pelo dado da pessoa; copie igual): <b>' + m.variaveis.map(esc).join(' · ') + '</b></p>' : '') +
        '<p class="mp">Para deixar em negrito, escreva entre asteriscos: *assim*.</p><div class="erro" id="mt-cat-erro" role="alert" hidden></div>',
      largo: true,
      botoes: [
        { txt: 'Salvar texto', cls: 'verde', fn: () => depois(CAT.salvar(codigo, { titulo: valorDe('mt-cat-titulo'), texto: valorDe('mt-cat-texto'), destaque: valorDe('mt-cat-destaque') }, quem()), codigo + ' salva. Vale para as próximas mensagens.') },
        ...(m.editada ? [{ txt: 'Voltar ao original', cls: 'contorno', fn: () => depois(CAT.restaurar(codigo, quem()), codigo + ' voltou ao texto original.') }] : []),
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  }
  LS.acao('mt-cat-editar', el => editar(el.dataset.id));
  LS.acao('mt-cat-hist', el => {
    const m = CAT.obter(el.dataset.id);
    LS.modal({
      titulo: 'Histórico · ' + m.codigo,
      corpo: '<p class="mp">Versão atual: ' + m.versao + ' · ' + esc(m.por) + ' · ' + esc(m.em) + '</p><ul class="hist">' +
        m.historico.map(h => '<li><b>Versão ' + h.versao + (h.em ? ' · ' + esc(h.em) : '') + '</b> · ' + esc(h.por) + '<br>' + (h.titulo ? esc(semSinais(h.titulo)) + '<br>' : '') + esc(h.texto).replace(/\n/g, '<br>') + '</li>').join('') + '</ul>',
      largo: true
    });
  });

  // ---------- ações ----------
  const quem = () => {
    const conta = LS.auth.atual();
    return (conta?.nome || conta?.id || 'ADM') + ' (ADM)';
  };
  const separar = id => String(id || '').split('|');
  LS.acao('mt-aba', el => {
    estado.aba = el.dataset.v;
    LS.render();
  });
  function limparSetor() {
    estado.setores = [];
    LS.render();
  }
  LS.acao('mt-limpar', limparSetor);
  LS.acao('mt-termos-pendentes', () => {
    estado.aba = estado.aba === 'pendente' ? 'todos' : 'pendente';
    LS.render();
    document.querySelector('[data-act="mt-termos-pendentes"]')?.focus();
  });
  LS.acao('mt-ver', el => {
    const [papel, reg] = separar(el.dataset.id);
    UI.todasMensagensReiniciar();
    LS.ir(ROTA + '/' + papel + '/' + reg);
  });
  LS.acao('mt-lembrete', el => {
    const [papel, reg] = separar(el.dataset.id);
    const u = usuario(papel, reg);
    LS.confirmar({
      titulo: 'Lembrete de termo pendente',
      texto: 'Enviar para <b>' + esc(u?.nome || reg) + '</b> um lembrete dos termos que ainda esperam o aceite?',
      sim: '⏰ Enviar lembrete',
      cls: 'azul',
      fn: () => {
        const r = API.lembrarTermo(papel, reg, quem());
        LS.toast(r.erro || 'Lembrete enviado: ' + r.cod + '.');
        LS.render();
      }
    });
  });
  // Reenviar: todas as mensagens do usuário, com busca por código, referência ou palavra e 30 por vez ("Ver mais").
  const reenvio = { papel: '', reg: '', busca: '', limite: 30 };
  function listaReenvio() {
    const l = API.listar(reenvio.papel, reenvio.reg, { busca: reenvio.busca, limite: 100000 }).itens;
    const parte = l.slice(0, reenvio.limite);
    const opcoes = parte.map(m => '<button type="button" class="chip" data-act="mt-reenviar-msg" data-id="' + esc(reenvio.papel + '|' + reenvio.reg + '|' + m.id) + '">' +
      esc(m.cod) + ' · ' + esc(m.titulo) + (m.lida ? ' <span class="cnt">lida</span>' : '') + '</button>').join('');
    const pe = '<p class="mp"><small>Mostrando ' + parte.length + ' de ' + l.length + (l.length === 1 ? ' mensagem' : ' mensagens') + '.</small></p>' +
      (l.length > parte.length ? '<button type="button" class="btn contorno" data-act="mt-reenvio-mais">Ver mais</button>' : '');
    return (opcoes || '<p class="mp">Nenhuma mensagem com esta busca.</p>') + pe;
  }
  const atualizarReenvio = () => {
    const caixa = document.querySelector('.mt-reenvio-lista');
    if (caixa) caixa.innerHTML = listaReenvio();
  };
  LS.acao('mt-reenviar', el => {
    const [papel, reg] = separar(el.dataset.id);
    const u = usuario(papel, reg);
    Object.assign(reenvio, { papel, reg, busca: '', limite: 30 });
    LS.modal({
      titulo: 'Reenviar mensagem · ' + (u?.nome || reg),
      corpo: '<p class="mp">Escolha a mensagem. Ela volta para o usuário como não lida. O texto enviado não muda.</p>' +
        '<label class="tm-busca"><span aria-hidden="true">🔎</span><input data-mt-reenvio-busca="1" placeholder="Buscar por código, referência ou palavra" aria-label="Buscar por código, referência ou palavra"></label>' +
        '<div class="chips tm-opcoes mt-reenvio-lista">' + listaReenvio() + '</div>',
      largo: true
    });
  });
  LS.acao('mt-reenvio-mais', () => {
    reenvio.limite += 30;
    atualizarReenvio();
  });
  document.addEventListener('input', ev => {
    if (!ev.target.dataset?.mtReenvioBusca) return;
    reenvio.busca = ev.target.value;
    reenvio.limite = 30;
    atualizarReenvio();
  });
  LS.acao('mt-reenviar-msg', el => {
    const [papel, reg, id] = separar(el.dataset.id);
    const r = API.reenviar(papel, reg, id, quem());
    LS.fecharModal();
    LS.toast(r.erro || 'Mensagem reenviada.');
    LS.render();
  });
  UI.tmAoMudarSetores('mt-setores', setores => {
    estado.setores = setores;
    LS.render();
  });
  LS.acao('mt-relatorio', () => {
    const linhas = API.relatorio(usuarios()).slice(0, 40);
    const tabela = '<div class="tabwrap"><table class="gadv tm-tabela-rel"><thead><tr><th>Código</th><th>Mensagem</th><th>Setor</th><th>Para</th><th>Lidas</th><th>Aceitas</th><th>Não abertas</th></tr></thead><tbody>' +
      linhas.map(l => '<tr><td class="tm-c-cod">' + esc(l.cod + (l.correcao ? ' · correção' : '')) + '</td><td>' + esc(l.titulo) + '</td><td>' + esc(l.setor) + '</td><td>' + l.destinatarios +
        '</td><td>' + l.lidas + '</td><td>' + (l.termo ? l.aceitas : '–') + '</td><td>' + l.naoAbertas + '</td></tr>').join('') +
      '</tbody></table></div>';
    const acessos = API.acessos().slice(0, 15);
    const log = acessos.length
      ? '<ul class="tm-log">' + acessos.map(a => '<li>' + esc(a.em) + ' · ' + esc(a.adm) + ' abriu as mensagens de ' + esc(usuario(a.papel, a.reg)?.nome || a.reg) + ' (' + esc(a.reg) + ')</li>').join('') + '</ul>'
      : '<p class="mp">Nenhum acesso da ADM registrado ainda.</p>';
    LS.modal({
      titulo: 'Relatório · Todas as Mensagens',
      corpo: '<p class="mp">Quem leu, quem aceitou e quem ainda não abriu cada mensagem (as 40 mais recentes).</p>' + tabela +
        '<h4>Registro de acessos da ADM (LGPD)</h4>' + log,
      classe: 'modal-formulario'
    });
  });
  // Busca (usuários e catálogo): redesenha sem perder o foco.
  document.addEventListener('input', ev => {
    const noCatalogo = !!ev.target.dataset?.mtCatBusca;
    if (!noCatalogo && !ev.target.dataset?.mtBusca) return;
    const pos = ev.target.selectionStart;
    if (noCatalogo) Object.assign(cat, { busca: ev.target.value, limite: 40 });
    else estado.busca = ev.target.value;
    LS.render();
    const campo = document.querySelector(noCatalogo ? '[data-mt-cat-busca]' : '[data-mt-busca]');
    if (campo) {
      campo.focus();
      campo.setSelectionRange(pos, pos);
    }
  });

  // ---------- rotas ----------
  // Cada entrada nas mensagens de um usuário fica registrada uma vez (também por link direto); redesenhar não conta.
  let acessoRegistrado = '';
  function registrarEntrada(rota, papel, reg) {
    if (acessoRegistrado === rota) return;
    acessoRegistrado = rota;
    if (usuario(papel, reg)) API.registrarAcessoAdm(quem(), papel, reg);
  }
  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    if (LS.auth.atual()?.role !== 'SUPERADM') return renderAnterior(rota);
    // O endereço antigo do catálogo continua valendo.
    const partes = (rota === 'catalogo-mensagens' ? ROTA + '/catalogo' : String(rota || '')).split('/');
    if (partes[0] !== ROTA) {
      acessoRegistrado = '';
      return renderAnterior(rota);
    }
    const deUsuario = partes.length >= 3 && API.pin.aberto();
    if (deUsuario) registrarEntrada(rota, partes[1], partes.slice(2).join('/'));
    else acessoRegistrado = '';
    const r = !API.pin.aberto() ? telaPin() : deUsuario ? telaUsuario(partes[1], partes.slice(2).join('/')) : partes[1] === 'catalogo' ? telaCatalogo() : telaLista();
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
})();
