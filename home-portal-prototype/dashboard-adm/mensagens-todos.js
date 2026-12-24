/* ===== Dashboard ADM · MENSAGENS DE TODOS (job Todas as Mensagens v3, 17/12/2026) =====
   Menu Tecnologia › Mensagens de todos (rota própria #/mensagens-de-todos, sem tocar em Mensagens ADM Interno).
   - Entrada com a senha master: a mesma sessão do PIN dos módulos da ADM (lovesale_previa_adm_entrada_v1).
   - Grid de usuários: total de mensagens, não lidas, termos pendentes e último acesso.
   - Ver mensagens: a mesma tela do usuário (chat), só para leitura e sem as conversas entre pessoas, e cada abertura fica registrada (LGPD).
   - Reenviar mensagem e lembrete de termo pendente.
   - Lista e relatório no GRID padrão (24/12/2026): botão Por cargo, Filtrar (termo pendente e setor que enviou) e o relatório em #/mensagens-de-todos/relatorio.
   - Enviar msg (uma pessoa) e Enviar Comunicado a todos (a ADM escolhe os cargos): o formulário é o mesmo, a regra fica na API.
   As mensagens padrão (textos dos avisos do portal) são editadas só em Tecnologia › Mensagens ADM Interno (24/12/2026).
   Todas as roles com cadastro (22/12/2026): ApiTodasMensagens.usuarios() reúne quem está em PAPEIS[x].liberado.
   Regras em lib/api/todas-mensagens.js; tela do usuário em lib/kit/ls-todas-mensagens.js. Carregado depois de modulos-adm.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const esc = LS.esc;
  const API = window.ApiTodasMensagens;
  const ROTA = 'mensagens-de-todos';
  const RELATORIO = ROTA + '/relatorio';
  const estado = { cargo: 'todos', busca: '', setores: [], pendente: false, erroPin: '', rel: { aba: 'mensagens', busca: '', limite: 40 } };

  const usuarios = API.usuarios;
  const usuario = (papel, reg) => usuarios().find(u => u.papel === papel && u.reg === reg);

  // ---------- moldura ----------
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  function achar() {
    const grupo = LS.moldura.catalogo.find(c => c.setores.some(s => s.chave === ROTA));
    return { grupo, setor: grupo?.setores.find(s => s.chave === ROTA) };
  }
  // grade: ADM.grade já traz a página e o cartão; as outras telas usam o respiro .hub.
  function tela(id, nome, conteudo, { extra = '', grade = false } = {}) {
    const { grupo, setor } = achar();
    const trilha = [raiz];
    if (grupo) trilha.push({ txt: grupo.nome, act: 'adm-setor', v: grupo.chave });
    trilha.push(extra ? { txt: 'Mensagens de todos', act: 'ir', v: ROTA } : { txt: 'Mensagens de todos' });
    if (extra) trilha.push({ txt: extra });
    const caminho = ADM.caminho(trilha, trilha.at(-2));
    return [id, nome, LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo: grade ? conteudo : '<div class="hub tm-hub">' + conteudo + '</div>', grupo, setor })];
  }

  // ---------- senha master ----------
  function telaPin() {
    // Cursor já no campo da senha, como na entrada de Mensagens ADM Interno.
    setTimeout(() => {
      // Só não tira o cursor de quem já está digitando em outro campo ou com um pop-up aberto.
      if (!document.activeElement?.closest?.('input, textarea, select, #modal')) document.getElementById('mt-pin')?.focus();
    }, 0);
    const conteudo = UI.senhaMaster({
      id: 'mt-pin',
      act: 'mt-pin',
      texto: 'Para entrar no módulo Mensagens de todos, digite a senha master da ADM.',
      valor: API.pin.valorDemonstracao,
      erro: estado.erroPin,
      restantes: API.pin.restantes(),
      bloqueadoPor: API.pin.minutosBloqueio()
    });
    return tela('mensagens-de-todos-pin', 'Mensagens de todos', conteudo);
  }
  function conferirPin() {
    const campo = document.getElementById('mt-pin');
    const r = API.pin.conferir(campo ? campo.value.trim() : '');
    estado.erroPin = r.erro || '';
    LS.render();
    document.getElementById('mt-pin')?.focus();
    if (r.erro) UI.senhaMasterTremer();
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
  const CARGOS = [['todos', 'Todos os cargos'], ...Object.keys(API.PAPEIS).filter(API.liberado).map(p => [p, API.PAPEIS[p].plural])];
  const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function filtrar(linhas) {
    const busca = normal(estado.busca).trim();
    const digitos = LS.dig(estado.busca);
    return linhas.filter(u => {
      if (estado.pendente && !u.termosPendentes) return false;
      if (estado.cargo !== 'todos' && u.papel !== estado.cargo) return false;
      if (estado.setores.length && !estado.setores.some(setor => u.setores.includes(setor))) return false;
      if (!busca) return true;
      return normal([u.nome, u.detalhe, u.reg, u.tipo].join(' ')).includes(busca) || (digitos.length >= 3 && LS.dig(u.cpf).includes(digitos));
    });
  }
  function telaLista() {
    const todas = API.resumoUsuarios(usuarios()).sort((a, b) => b.termosPendentes - a.termosPendentes || b.naoLidas - a.naoLidas || a.nome.localeCompare(b.nome, 'pt-BR'));
    const linhas = filtrar(todas);
    const contagem = v => (v === 'todos' ? todas.length : todas.filter(u => u.papel === v).length);
    const porCargo = UI.menuBotao({ id: 'mt-cargos', act: 'mt-cargo', ico: '👤', txt: 'Por cargo', atual: estado.cargo, opcoes: CARGOS.map(([v, txt]) => [v, txt, contagem(v)]) });
    return tela('mensagens-de-todos', 'Mensagens de todos', ADM.grade({
      titulo: 'Mensagens de todos',
      desc: 'O que cada usuário recebeu, o que ainda não leu e os termos que esperam o aceite.',
      busca: estado.busca,
      buscaPh: 'Buscar por nome, código ou CPF',
      acaoExtra: porCargo + botaoFiltrar(true) + '<button type="button" class="btn azul" data-act="mt-relatorio">📊 Relatório</button>',
      acaoDireita: '<button type="button" class="btn verm" data-act="mt-comunicado">📢 Enviar Comunicado a todos</button>',
      navegacao: avisoFiltro(true),
      gpadT: 'MENSAGENS DE TODOS · ' + CARGOS.find(([v]) => v === estado.cargo)[1].toUpperCase(),
      colunas: ['Código / Nome', 'Tipo', 'Mensagens', 'Não lidas', 'Termos pendentes', 'Último acesso', 'Ações'],
      linhas: linhas.map(u => '<tr>' +
        UI.codNome({ cod: u.reg, nome: u.nome, detalhe: esc(u.detalhe || '') }) +
        '<td>' + esc(u.tipo) + '</td>' +
        '<td>' + u.mensagens + '</td>' +
        '<td>' + num(u.naoLidas, 'nl') + '</td>' +
        '<td>' + num(u.termosPendentes, 'tp') + '</td>' +
        '<td>' + esc(u.ultimoAcesso || 'Ainda não abriu') + '</td>' +
        '<td class="acoes">' +
        UI.gbGrade({ ico: '👁', txt: 'Ver msgs', act: 'mt-ver', id: u.papel + '|' + u.reg, prim: true }) +
        UI.gbGrade({ ico: '✉️', txt: 'Enviar msg', act: 'mt-escrever', id: u.papel + '|' + u.reg }) +
        UI.gbGrade({ ico: '↻', txt: 'Reenviar', act: 'mt-reenviar', id: u.papel + '|' + u.reg, motivo: u.mensagens ? '' : 'Este usuário ainda não tem mensagens.' }) +
        UI.gbGrade({ ico: '⏰', txt: 'Lembrete', act: 'mt-lembrete', id: u.papel + '|' + u.reg, motivo: u.termosPendentes ? '' : 'Nenhum termo pendente para lembrar.' }) +
        '</td></tr>'),
      vazio: 'Nenhum usuário com este filtro.'
    }), { grade: true });
  }

  // ---------- peças da lista e do relatório ----------
  const abas = (act, itens, atual) => '<div class="abas">' + itens.map(([v, txt, n]) =>
    '<button type="button" class="' + (atual === v ? 'on' : '') + '" data-act="' + act + '" data-v="' + v + '" aria-pressed="' + (atual === v) + '">' +
    esc(txt) + ' <span>' + n + '</span></button>').join('') + '</div>';
  // Filtrar: setor que enviou (lista e relatório) e termo pendente (só na lista, comPendente).
  const ativos = comPendente => [...(comPendente && estado.pendente ? ['Com termo pendente'] : []), ...estado.setores];
  const botaoFiltrar = comPendente => {
    const n = ativos(comPendente).length;
    return '<button type="button" class="btn contorno btn-ico" data-act="mt-filtrar">' + LS.icones.filtro + 'Filtrar' + (n ? ' (' + n + ')' : '') + '</button>';
  };
  const avisoFiltro = comPendente => (ativos(comPendente).length
    ? '<div class="aviso azulbox" role="status">Filtro: ' + ativos(comPendente).map(esc).join(' · ') + ' <button type="button" class="link" data-act="mt-limpar">Limpar filtro</button></div>'
    : '');
  const chip = (nome, on, valor = nome) => '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="mt-f-setor" data-v="' + esc(valor) + '" aria-pressed="' + on + '">' + esc(nome) + '</button>';
  LS.acao('mt-filtrar', () => {
    const naLista = LS.rota() !== RELATORIO;
    LS.modal({
      titulo: 'Filtrar',
      corpo: (naLista ? '<p class="mp"><b>Situação</b></p><div class="chips">' + chip('Com termo pendente', estado.pendente, 'pendente') + '</div>' : '') +
        '<p class="mp"><b>Setor que enviou</b> · escolha um ou mais</p><div class="chips">' +
        API.SETORES.map(({ nome }) => chip(nome, estado.setores.includes(nome))).join('') + '</div>',
      botoes: [
        { txt: 'Limpar', cls: 'contorno', lado: 'esquerda', fn: () => limparFiltro() },
        {
          txt: 'Filtrar',
          cls: 'azul',
          fn: caixa => {
            const marcados = [...caixa.querySelectorAll('.chip.on')].map(el => el.dataset.v);
            if (naLista) estado.pendente = marcados.includes('pendente');
            estado.setores = marcados.filter(v => v !== 'pendente');
            LS.render();
          }
        }
      ]
    });
  });
  LS.acao('mt-f-setor', el => el.setAttribute('aria-pressed', String(el.classList.toggle('on'))));

  // ---------- relatório: página própria, com o registro de acessos da ADM (24/12/2026; antes era um pop-up) ----------
  function telaRelatorio() {
    const rel = estado.rel;
    const busca = normal(rel.busca).trim();
    const acha = (...campos) => !busca || normal(campos.join(' ')).includes(busca);
    const pessoas = usuarios();
    const nomes = new Map(pessoas.map(u => [u.papel + '|' + u.reg, u.nome]));
    const mensagens = API.relatorio(pessoas).filter(l => (!estado.setores.length || estado.setores.includes(l.setor)) && acha(l.cod, l.titulo, l.setor));
    const acessos = API.acessos().map(a => ({ ...a, nome: nomes.get(a.papel + '|' + a.reg) || a.reg })).filter(a => acha(a.adm, a.nome, a.reg));
    const naAba = rel.aba === 'mensagens';
    const itens = naAba ? mensagens : acessos;
    const parte = itens.slice(0, rel.limite);
    return tela('mensagens-de-todos-relatorio', 'Relatório de mensagens', ADM.grade({
      titulo: 'Relatório de mensagens',
      desc: naAba ? 'Quem leu, quem aceitou e quem ainda não abriu cada mensagem, da mais nova para a mais antiga.'
        : 'Cada vez que a ADM abre as mensagens de um usuário fica registrada (LGPD).',
      dica: '',
      busca: rel.busca,
      buscaPh: naAba ? 'Buscar por código, mensagem ou setor' : 'Buscar por nome ou código',
      acaoExtra: naAba ? botaoFiltrar(false) : '',
      navegacao: abas('mt-rel-aba', [['mensagens', 'Mensagens enviadas', mensagens.length], ['acessos', 'Acessos da ADM', acessos.length]], rel.aba) + (naAba ? avisoFiltro(false) : ''),
      gpadT: 'RELATÓRIO · ' + (naAba ? 'MENSAGENS ENVIADAS' : 'ACESSOS DA ADM'),
      semAcoes: true,
      colunas: naAba ? ['Mensagem / Código', 'Setor que enviou', 'Enviada para', 'Lida por', 'Aceita por', 'Não abriram'] : ['Data e hora', 'Quem abriu', 'Mensagens de'],
      linhas: naAba
        ? parte.map(l => '<tr>' + UI.codNome({ cod: l.cod + (l.correcao ? ' · correção' : ''), nome: l.titulo }) + '<td>' + esc(l.setor) + '</td><td>' + l.destinatarios + '</td><td>' + l.lidas +
          '</td><td>' + (l.termo ? l.aceitas : '—') + '</td><td>' + num(l.naoAbertas, 'nl') + '</td></tr>')
        : parte.map(a => '<tr><td>' + esc(a.em) + '</td><td>' + esc(a.adm) + '</td>' + UI.codNome({ cod: a.reg, nome: a.nome }) + '</tr>'),
      vazio: naAba ? 'Nenhuma mensagem com este filtro.' : 'Nenhum acesso da ADM registrado ainda.',
      rodape: itens.length > parte.length
        ? '<div class="linha"><span>Mostrando ' + parte.length + ' de ' + itens.length + '</span><button type="button" class="btn contorno" data-act="mt-rel-mais">Ver mais</button></div>'
        : ''
    }), { extra: 'Relatório', grade: true });
  }
  LS.acao('mt-relatorio', () => {
    Object.assign(estado.rel, { aba: 'mensagens', busca: '', limite: 40 });
    LS.ir(RELATORIO);
  });
  LS.acao('mt-rel-aba', el => {
    Object.assign(estado.rel, { aba: el.dataset.v, busca: '', limite: 40 });
    LS.render();
  });
  LS.acao('mt-rel-mais', () => {
    estado.rel.limite += 40;
    LS.render();
  });

  // ---------- mensagens de um usuário (somente leitura) ----------
  function telaUsuario(papel, reg) {
    const u = usuario(papel, reg);
    if (!u) return tela('mensagens-de-todos-vazio', 'Mensagens de todos', '<section class="card"><p class="mp">Usuário não encontrado.</p><button type="button" class="btn azul" data-act="ir" data-v="' + ROTA + '">Voltar à lista</button></section>');
    const conteudo = UI.todasMensagens({ papel, reg, usuario: u.nome, somenteLeitura: true, voltar: { act: 'ir', v: ROTA }, voltarSub: 'para a lista de usuários' });
    return tela('mensagens-de-todos-usuario', 'Mensagens de ' + u.nome, conteudo, { extra: u.nome + ' · ' + u.reg });
  }

  // ---------- ações ----------
  const quem = () => {
    const conta = LS.auth.atual();
    return (conta?.nome || conta?.id || 'ADM') + ' (ADM)';
  };
  const separar = id => String(id || '').split('|');
  LS.acao('mt-cargo', el => {
    estado.cargo = el.dataset.v;
    LS.render();
  });
  // No relatório só vale o setor: o "Com termo pendente" da lista continua como estava.
  function limparFiltro() {
    estado.setores = [];
    if (LS.rota() !== RELATORIO) estado.pendente = false;
    LS.render();
  }
  LS.acao('mt-limpar', limparFiltro);

  // ---------- escrever: para uma pessoa (Enviar msg) ou para os cargos escolhidos (Comunicado) (24/12/2026) ----------
  // Quem vai receber o comunicado: lista padrão do kit, com busca e várias escolhas. Abre com todos os cargos.
  const TODOS = CARGOS[0][1];
  const cargoDe = nome => CARGOS.find(([, txt]) => txt === nome)[0];
  const CAMPO_CARGOS = {
    id: 'mt_cargos',
    l: 'Quem vai receber',
    tipo: 'multi',
    lista: true,
    item: 'cargo',
    exclusivo: TODOS,
    opcoes: CARGOS.map(([, txt]) => txt),
    rotulo: nome => nome + ' (' + API.destinosComunicado(papeisDe([nome])).pessoas + ')'
  };
  const papeisDe = nomes => (nomes.includes(TODOS) ? CARGOS.slice(1).map(([v]) => v) : nomes.map(cargoDe));
  const campoCargos = (dados, erros) => LS.campos.listaHTML(CAMPO_CARGOS, dados, erros);
  function ligarCargos(dados) {
    LS.campos.definir([CAMPO_CARGOS]);
    LS.campos.ligar(() => dados, () => {
      const campo = document.querySelector('#modal [data-lista="mt_cargos"]');
      if (campo) campo.outerHTML = campoCargos(dados);
    });
  }
  // para: { papel, reg, nome } ou null = comunicado. rascunho: volta preenchido depois da confirmação.
  function escrever(para, rascunho = { setor: 'ADM Rede', titulo: '', texto: '', mt_cargos: [TODOS] }) {
    if (!para) ligarCargos(rascunho);
    const erro = campo => '<div class="erro" data-mt-erro="' + campo + '" role="alert" hidden></div>';
    const ast = ' <span class="ast">*</span>';
    LS.modal({
      titulo: para ? 'Enviar mensagem · ' + para.nome : 'Enviar Comunicado',
      corpo: '<p class="mp">' + (para ? 'Só <b>' + esc(para.nome) + '</b> (' + esc(para.reg) + ') recebe, em Minhas Mensagens › Avisos da Rede.'
        : 'Os cargos escolhidos recebem em Minhas Mensagens › Avisos da Rede.') + '</p>' + (para ? '' : campoCargos(rascunho)) +
        '<label class="campo"><div class="rot">Setor que envia' + ast + '</div><select class="inp" id="mt-e-setor">' +
        API.SETORES.map(({ nome }) => '<option' + (nome === rascunho.setor ? ' selected' : '') + '>' + esc(nome) + '</option>').join('') + '</select>' + erro('setor') + '</label>' +
        '<label class="campo"><div class="rot">Título' + ast + '</div><input class="inp" id="mt-e-titulo" maxlength="' + API.LIMITES.titulo + '" value="' + esc(rascunho.titulo) + '">' + erro('titulo') + '</label>' +
        '<label class="campo"><div class="rot">Mensagem' + ast + '</div><textarea class="inp" id="mt-e-texto" rows="6" maxlength="' + API.LIMITES.texto + '">' + esc(rascunho.texto) + '</textarea>' + erro('texto') + '</label>' +
        '<p class="mp"><small>Escreva [nome] onde o nome da pessoa deve aparecer.</small></p>',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        { txt: para ? '✉️ Enviar mensagem' : 'Continuar', cls: 'azul', fn: caixa => conferirEscrita(caixa, para, rascunho) }
      ]
    });
  }
  function conferirEscrita(caixa, para, rascunho) {
    const valor = campo => caixa.querySelector('#mt-e-' + campo).value;
    const { ok, erros, dados } = API.conferirEscrita({ setor: valor('setor'), titulo: valor('titulo'), texto: valor('texto') });
    caixa.querySelectorAll('[data-mt-erro]').forEach(el => {
      el.textContent = erros[el.dataset.mtErro] || '';
      el.hidden = !el.textContent;
    });
    const erroCargos = para ? '' : LS.campos.conferirLista(CAMPO_CARGOS, rascunho);
    if (erroCargos) {
      caixa.querySelector('[data-lista="mt_cargos"]').outerHTML = campoCargos(rascunho, { mt_cargos: erroCargos });
      caixa.querySelector('.dd-btn').focus();
      return false;
    }
    if (!ok) {
      caixa.querySelector('#mt-e-' + Object.keys(erros)[0]).focus();
      return false;
    }
    if (!para) {
      confirmarComunicado({ ...dados, mt_cargos: rascunho.mt_cargos });
      return false;
    }
    const r = API.enviarParaPessoa({ ...dados, papel: para.papel, reg: para.reg, por: quem() });
    LS.toast(r.erro || 'Mensagem enviada para ' + para.nome + ': ' + r.cod + '.');
    LS.render();
    return true;
  }
  // Comunicado enviado não volta: antes, mostra quantas pessoas recebem.
  function confirmarComunicado(dados) {
    const papeis = papeisDe(dados.mt_cargos);
    const { pessoas } = API.destinosComunicado(papeis);
    const nomes = dados.mt_cargos.includes(TODOS) ? TODOS : CARGOS.filter(([v]) => papeis.includes(v)).map(([, txt]) => txt).join(', ');
    LS.modal({
      titulo: 'Confirmar comunicado',
      corpo: '<p class="mp"><b>' + pessoas + (pessoas === 1 ? ' pessoa vai' : ' pessoas vão') + ' receber</b> este comunicado do setor <b>' + esc(dados.setor) + '</b>. Depois de enviado, ele não pode ser apagado.</p>' +
        '<p class="mp"><b>Para:</b> ' + esc(nomes) + '</p>' +
        '<div class="aviso azulbox"><b>' + esc(dados.titulo) + '</b><p class="mt-previa">' + esc(dados.texto) + '</p></div>',
      botoes: [
        {
          txt: 'Voltar',
          cls: 'contorno',
          lado: 'esquerda',
          fn: () => {
            escrever(null, dados);
            return false;
          }
        },
        {
          txt: '📢 Enviar comunicado',
          cls: 'verm',
          fn: () => {
            const r = API.comunicar({ setor: dados.setor, titulo: dados.titulo, texto: dados.texto, papeis, por: quem() });
            LS.toast(r.erro || 'Comunicado ' + r.cod + ' enviado para ' + r.pessoas + (r.pessoas === 1 ? ' pessoa.' : ' pessoas.'));
            LS.render();
          }
        }
      ]
    });
  }
  LS.acao('mt-escrever', el => {
    const [papel, reg] = separar(el.dataset.id);
    const u = usuario(papel, reg);
    if (u) escrever(u);
  });
  LS.acao('mt-comunicado', () => escrever(null));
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
  // Busca da lista e do relatório: redesenha sem perder o foco.
  ADM.ligarBusca(texto => {
    const rota = LS.rota();
    if (rota !== ROTA && rota !== RELATORIO) return;
    const pos = document.activeElement?.selectionStart;
    if (rota === RELATORIO) estado.rel.busca = texto;
    else estado.busca = texto;
    LS.render();
    const campo = document.querySelector('[data-gbusca]');
    campo?.focus();
    campo?.setSelectionRange(pos, pos);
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
    // Os endereços antigos do catálogo abrem a lista de usuários.
    const partes = (rota === 'catalogo-mensagens' ? ROTA : String(rota || '')).split('/');
    if (partes[0] !== ROTA) {
      acessoRegistrado = '';
      return renderAnterior(rota);
    }
    const deUsuario = partes.length >= 3 && API.pin.aberto();
    if (deUsuario) registrarEntrada(rota, partes[1], partes.slice(2).join('/'));
    else acessoRegistrado = '';
    const r = !API.pin.aberto() ? telaPin() : deUsuario ? telaUsuario(partes[1], partes.slice(2).join('/')) : partes[1] === 'relatorio' ? telaRelatorio() : telaLista();
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
})();
