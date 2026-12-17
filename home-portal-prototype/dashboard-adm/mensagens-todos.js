/* ===== Dashboard ADM · MENSAGENS DE TODOS (job Todas as Mensagens v3, 17/12/2026) =====
   Menu Tecnologia › Mensagens de todos (rota própria #/mensagens-de-todos, sem tocar em Mensagens ADM Interno).
   - Entrada com a senha master: a mesma sessão do PIN dos módulos da ADM (lovesale_previa_adm_entrada_v1).
   - Grid de usuários: total de mensagens, não lidas, termos pendentes e último acesso.
   - Ver mensagens: o mesmo grid do usuário, só para leitura, e cada abertura fica registrada (LGPD).
   - Reenviar mensagem e lembrete de termo pendente.
   Fase 1: só Advogados. As outras roles aparecem depois do OK do gestor (ApiTodasMensagens.PAPEIS[x].liberado).
   Regras em lib/api/todas-mensagens.js; tela do usuário em lib/kit/ls-todas-mensagens.js. Carregado depois de modulos-adm.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const esc = LS.esc;
  const API = window.ApiTodasMensagens;
  const ROTA = 'mensagens-de-todos';
  const estado = { aba: 'todos', busca: '', setor: '', erroPin: '' };

  // Usuários de cada role liberada. Fase 1: Advogados (cadastros do módulo, dados fictícios).
  const FONTES = {
    advogados: () => (window.ApiAdvogados?.lista() || []).map(r => ({ papel: 'advogados', reg: r.id, nome: r.d.nome || r.d.email || r.id, cpf: r.d.cpf || '' }))
  };
  const usuarios = () => Object.keys(FONTES).filter(p => API.liberado(p)).flatMap(p => FONTES[p]());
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
      '<p class="mp">MENSAGENS DE TODOS mostra mensagens de todos os usuários da rede. Para entrar, digite a senha master da ADM (PIN da prévia). Ela vale também para os outros módulos da ADM.</p>' +
      (bloqueado
        ? '<div class="erro-geral" role="alert">Acesso bloqueado depois de 3 erros. Tente de novo em 15 minutos.</div>'
        : '<input class="inp" id="mt-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="Senha master (6 dígitos)" placeholder="••••••">' +
          (estado.erroPin ? '<div class="erro" role="alert">' + esc(estado.erroPin) + '</div>' : '') +
          '<button type="button" class="btn azul grande" data-act="mt-pin">Entrar</button>') +
      '<p class="mp"><small>Tentativas restantes: ' + (bloqueado ? 0 : API.pin.restantes()) + '. Sem uso por 15 minutos, a senha é pedida de novo.</small></p></section>';
    return tela('mensagens-de-todos-pin', 'Mensagens de todos · senha master', conteudo);
  }
  function conferirPin() {
    const campo = document.getElementById('mt-pin');
    const r = API.pin.conferir(campo ? campo.value.trim() : '');
    estado.erroPin = r.erro || '';
    if (r.ok) LS.toast('Senha master confirmada (simulação).');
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
  const ABAS = [['todos', 'Todos'], ['advogados', 'Advogados'], ['corretores', 'Corretores'], ['correspondentes', 'Correspondentes'], ['pendente', 'Com termo pendente']];
  const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function filtrar(linhas) {
    const busca = normal(estado.busca).trim();
    const digitos = LS.dig(estado.busca);
    return linhas.filter(u => {
      if (estado.aba === 'pendente' && !u.termosPendentes) return false;
      if (!['todos', 'pendente'].includes(estado.aba) && u.papel !== estado.aba) return false;
      if (estado.setor && !u.setores.includes(estado.setor)) return false;
      if (!busca) return true;
      return normal([u.nome, u.reg, u.tipo].join(' ')).includes(busca) || (digitos.length >= 3 && LS.dig(u.cpf).includes(digitos));
    });
  }
  function telaLista() {
    const todas = API.resumoUsuarios(usuarios()).sort((a, b) => b.termosPendentes - a.termosPendentes || b.naoLidas - a.naoLidas || a.nome.localeCompare(b.nome, 'pt-BR'));
    const linhas = filtrar(todas);
    const contagem = v => (v === 'todos' ? todas.length : v === 'pendente' ? todas.filter(u => u.termosPendentes).length : todas.filter(u => u.papel === v).length);
    const chips = ABAS.map(([v, txt]) => '<button type="button" class="chip' + (estado.aba === v ? ' on' : '') + '" data-act="mt-aba" data-v="' + v + '">' + esc(txt) + ' (' + contagem(v) + ')</button>').join('');
    const busca = '<label class="tm-busca"><span aria-hidden="true">🔎</span><input data-mt-busca="1" value="' + esc(estado.busca) + '" placeholder="Buscar usuário: nome, CPF ou tipo" aria-label="Buscar usuário: nome, CPF ou tipo"></label>';
    const fechado = ['corretores', 'correspondentes'].includes(estado.aba) && !API.liberado(estado.aba);
    const vazio = fechado
      ? 'Fase 1: TODAS AS MENSAGENS está liberado só para Advogados. ' + API.PAPEIS[estado.aba].plural + ' entram depois do OK do gestor.'
      : 'Nenhum usuário com este filtro.';
    const corpo = linhas.length
      ? linhas.map(u => '<tr>' +
          UI.cel(esc(u.nome), esc(u.reg)) +
          '<td>' + esc(u.tipo) + '</td>' +
          '<td class="tm-c-num">' + u.mensagens + '</td>' +
          '<td class="tm-c-num">' + num(u.naoLidas, 'nl') + '</td>' +
          '<td class="tm-c-num">' + num(u.termosPendentes, 'tp') + '</td>' +
          '<td class="tm-c-acesso">' + esc(u.ultimoAcesso || 'Ainda não abriu') + '</td>' +
          '<td class="acoes"><div class="g-acoes">' +
          UI.gbGrade({ ico: '👁', txt: 'Ver mensagens', act: 'mt-ver', id: u.papel + '|' + u.reg, prim: true }) +
          UI.gbGrade({ ico: '🔁', txt: 'Reenviar', act: 'mt-reenviar', id: u.papel + '|' + u.reg, motivo: u.mensagens ? '' : 'Este usuário ainda não tem mensagens.' }) +
          UI.gbGrade({ ico: '⏰', txt: 'Lembrete', act: 'mt-lembrete', id: u.papel + '|' + u.reg, motivo: u.termosPendentes ? '' : 'Nenhum termo pendente para lembrar.' }) +
          '</div></td></tr>').join('')
      : '<tr><td colspan="7"><div class="tc-vazio"><b>' + esc(vazio) + '</b></div></td></tr>';
    const lado = UI.tmLado('MENSAGENS DE TODOS · ADM', [
      UI.tmBotaoLado({ ico: '🔎', titulo: 'Buscar usuário', sub: 'nome, CPF ou tipo', act: 'mt-buscar', on: !!estado.busca }),
      UI.tmBotaoLado({ ico: '✍️', titulo: 'Termos pendentes', sub: 'quem ainda não aceitou', act: 'mt-aba', v: 'pendente', on: estado.aba === 'pendente' }),
      UI.tmBotaoLado({ ico: '🏢', titulo: 'Por setor que enviou', sub: 'filtrar o envio', act: 'mt-setor', on: !!estado.setor }),
      UI.tmBotaoLado({ ico: '📊', titulo: 'Relatório', sub: 'lidas · aceitas · não abertas', act: 'mt-relatorio' }),
      UI.tmBotaoLado({ ico: '◀', titulo: 'Voltar', sub: 'para a ADM', act: 'adm-setor', v: 'tecnologia', voltar: true })
    ]);
    const filtroSetor = estado.setor
      ? '<div class="tm-emuso" role="status"><span>Setor que enviou: ' + esc(estado.setor) + '</span><button type="button" class="btn contorno" data-act="mt-limpar">Limpar filtro</button></div>'
      : '';
    const conteudo = '<div class="tm-layout tm-adm">' + lado + '<section class="tm-main">' +
      UI.tmFaixa({ titulo: 'MENSAGENS DE TODOS', sub: 'somente leitura · acesso com senha master', pill: todas.length === 1 ? '1 usuário' : todas.length + ' usuários' }) +
      '<div class="tm-filtros chips">' + chips + busca + '</div>' + filtroSetor +
      '<div class="gpad"><table class="gadv tm-grade"><thead><tr><th>Usuário</th><th>Tipo</th><th class="tm-c-num">Mensagens</th><th class="tm-c-num">Não lidas</th><th class="tm-c-num">Termos pendentes</th><th>Último acesso</th><th class="acoes">Ação</th></tr></thead><tbody>' +
      corpo + '</tbody></table></div>' +
      '<div class="tm-somente-leitura" role="note">👁 Ao clicar em <b>Ver mensagens</b>, a ADM vê o mesmo grid do usuário, <b>só para leitura</b>: não marca "Já li" nem aceita termo por ele. ' +
      'Cada acesso fica registrado (quem da ADM abriu, de qual usuário, dia e hora). Fase 1: só Advogados; as outras roles entram depois do OK do gestor.</div>' +
      '</section></div>';
    return tela('mensagens-de-todos', 'Mensagens de todos', conteudo);
  }

  // ---------- mensagens de um usuário (somente leitura) ----------
  function telaUsuario(papel, reg) {
    const u = usuario(papel, reg);
    if (!u) return tela('mensagens-de-todos-vazio', 'Mensagens de todos', '<section class="card"><p class="mp">Usuário não encontrado.</p><button type="button" class="btn azul" data-act="ir" data-v="' + ROTA + '">Voltar à lista</button></section>');
    const conteudo = UI.todasMensagens({ papel, reg, usuario: u.nome, somenteLeitura: true, voltar: { act: 'ir', v: ROTA }, voltarSub: 'para a lista de usuários' });
    return tela('mensagens-de-todos-usuario', 'Mensagens de ' + u.nome, conteudo, u.nome + ' · ' + u.reg);
  }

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
    estado.setor = '';
    LS.render();
  }
  LS.acao('mt-limpar', limparSetor);
  LS.acao('mt-buscar', () => document.querySelector('[data-mt-busca]')?.focus());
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
      corpo: '<p class="mp">Escolha a mensagem. Ela volta para o topo do grid do usuário como não lida. O texto enviado não muda.</p>' +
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
  LS.acao('mt-setor', () => {
    const opcoes = API.SETORES.map(s => '<button type="button" class="chip' + (estado.setor === s.nome ? ' on' : '') + '" data-act="mt-setor-escolher" data-v="' + esc(s.nome) + '">' + esc(s.nome) + '</button>').join('');
    LS.modal({
      titulo: 'Por setor que enviou',
      corpo: '<p class="mp">Mostra só os usuários que receberam mensagens do setor escolhido.</p><div class="chips tm-opcoes">' + opcoes + '</div>',
      botoes: [
        { txt: 'Todos os setores', cls: 'contorno', fn: limparSetor },
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  });
  LS.acao('mt-setor-escolher', el => {
    estado.setor = el.dataset.v;
    LS.fecharModal();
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
  // Busca de usuário: redesenha sem perder o foco.
  document.addEventListener('input', ev => {
    if (!ev.target.dataset?.mtBusca) return;
    const pos = ev.target.selectionStart;
    estado.busca = ev.target.value;
    LS.render();
    const campo = document.querySelector('[data-mt-busca]');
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
    const partes = String(rota || '').split('/');
    if (partes[0] !== ROTA) {
      acessoRegistrado = '';
      return renderAnterior(rota);
    }
    const deUsuario = partes.length >= 3 && API.pin.aberto();
    if (deUsuario) registrarEntrada(rota, partes[1], partes.slice(2).join('/'));
    else acessoRegistrado = '';
    const r = !API.pin.aberto() ? telaPin() : deUsuario ? telaUsuario(partes[1], partes.slice(2).join('/')) : telaLista();
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
})();
