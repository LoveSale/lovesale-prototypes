/* Rotas protegidas do Dashboard ADM e integração do setor Cadastros. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const modulos = [];
  // Estado de tela compartilhado (aba, busca, filtros) — por módulo
  const estado = {};
  let hashAnterior = '';
  ADM.estado = cod => (estado[cod] = estado[cod] || { aba: {}, busca: '', msgCat: 'TODAS', msgPadrao: '' });
  // Funções que devolvem quadros extras para o começo de Pessoas & contratação › Cadastros.
  ADM.quadrosCadastrosAntes = [];
  ADM.registrar = m => {
    if (!LS.modulos.obter(m.codigo) || modulos.some(item => item.codigo === m.codigo)) {
      throw new Error('Registro de cadastro inválido na ADM: ' + m.codigo);
    }
    modulos.push(m);
  };
  ADM.modulos = () => modulos;
  const atual = () => {
    const codigo = LS.rota().split('/')[0];
    return modulos.find(m => m.codigo === codigo) || null;
  };
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  const { catalogo, grupoCadastros, setorCadastros } = LS.moldura;
  const rotaCadastros = 'setor/cadastros';
  const inicio = { txt: setorCadastros?.nome || 'Cadastros', act: 'ir', v: rotaCadastros };
  const linkDependencias = { txt: 'Dependências', act: 'ir', v: 'dependencias' };
  const dependencias = () => modulos.flatMap(m => (m.dependencias || []).map(d => ({ ...d, v: m.codigo + '/' + d.rota })));
  const totalDependencias = () => dependencias().reduce((n, d) => n + (d.pendencias?.() || 0), 0);
  ADM.totalPendencias = () => modulos.reduce((n, m) => n + LS.pendenciasCadastro(m.codigo).length, totalDependencias());

  // Abre a estação padrão sem reaproveitar filtros da última consulta.
  function irDependencia(rota, busca = '', aba) {
    const [codigo, pagina] = rota.split('/');
    const e = ADM.estado(codigo);
    e.busca = busca;
    e.aba[pagina] = aba;
    if (pagina === 'corretor' || pagina === 'responsavel') e.verComo = '';
    if (pagina === 'responsavel') e.interesse = '';
    LS.ir(rota);
  }

  ADM.destino = ({ nome, detalhe, rota, href, busca, aba, simulado = false }) => {
    // A confirmação do kit fecha o diálogo atual ao concluir o callback.
    setTimeout(() => LS.modal({
      titulo: 'Próximo destino',
      corpo: '<p class="mp"><b>' + LS.esc(nome) + '</b></p><p class="mp">' + LS.esc(detalhe) + '</p>' +
        (simulado ? '<p class="mp">Esta etapa fica fora do escopo de Cadastros e é simulada aqui no protótipo.</p>' : ''),
      botoes: [{ txt: 'Ir', cls: 'azul', fn: () => {
        if (href) window.open(href, '_blank', 'noopener');
        else if (busca !== undefined) irDependencia(rota, busca, aba);
        else LS.ir(rota);
      } }, { txt: 'Fechar', cls: 'contorno' }]
    }), 0);
  };

  ADM.destinoDependencia = (rota, detalhe, busca = '', aba) => {
    const dep = dependencias().find(d => d.v === rota);
    ADM.destino({ nome: dep.tit, detalhe, rota, busca, aba, simulado: true });
  };

  // Depois de uma ação da ADM (aprovar, pedir ajuste…), a ADM continua no grid. O antigo pop-up "Retorno do usuário"
  // saiu em 10/12/2026 e a função vazia ADM.retornoUsuario foi removida em 11/12/2026.

  // Item da role na trilha: a faixa azul mostra só ele, com a seta de voltar (ADM.caminho).
  const nomeRole = mod => ({ txt: mod.nome, act: 'ir', v: mod.codigo, role: true });
  ADM.trilha = (mod, ...resto) => {
    const rota = LS.rota().split('/')[1];
    const registro = modulos.find(m => m.codigo === mod.codigo);
    const dep = registro?.dependencias?.find(d => d.rota === rota || d.ficha === rota);
    if (dep && rota) {
      const trilha = [inicio, linkDependencias, { txt: dep.tit, act: 'ir', v: mod.codigo + '/' + dep.rota }];
      if (dep.ficha === rota) trilha.push(...resto);
      return trilha;
    }
    if (mod.codigo === 'colaboradores') return [{ txt: grupoCadastros.nome, act: 'adm-setor', v: grupoCadastros.chave }, nomeRole(mod), ...resto];
    return [inicio, nomeRole(mod), ...resto];
  };

  const ehRotaPublica = rota => /^colaboradores\/convite\/[^/?#]+/.test(String(rota || '').replace(/^#?\//, ''));
  function exigirSuperAdm() {
    if (ehRotaPublica(LS.rota())) return true;
    const conta = LS.auth.atual();
    if (conta?.role === 'SUPERADM') return conta;

    document.getElementById('app').replaceChildren();
    LS.fecharModal();
    document.getElementById('prototipo')?.replaceChildren();
    const login = new URL('../app/login/index.html?restrito=1', location.href);
    login.searchParams.set('adm', location.hash || '#/');
    location.replace(login.href);
    return null;
  }

  function render(rota) {
    const mudouRota = location.hash !== hashAnterior;
    hashAnterior = location.hash;
    // Lembrete nas mensagens da ADM de cada módulo: cadastros esperando uma ação da ADM (regra do kit)
    modulos.forEach(m => {
      try {
        m.lembrete?.();
      } catch {
        // A indisponibilidade do lembrete não impede a navegação da ADM.
      }
    });
    if (rota === 'dependencias') {
      const itens = dependencias().map(d => ({ ...d, act: 'ir', linha: d.linha(), pendencias: d.pendencias?.() }));
      return ['adm-dependencias', 'ADM · Dependências', ADM.shell({
        trilha: [inicio, linkDependencias],
        voltar: inicio,
        miolo: ADM.quadros({ itens })
      })];
    }
    const partes = rota.split('/');
    const mod = modulos.find(m => m.codigo === partes[0]);
    if (mod) {
      const pagina = partes.slice(1).join('/');
      // A estação do atalho só vale na entrada da rota, permitindo trocar de aba na grade.
      if (mudouRota && Object.hasOwn(ADM.gruposCadastro, pagina)) {
        const estacao = new URLSearchParams(hashAnterior.split('?')[1]).get('estacao');
        if (estacao) ADM.estado(mod.codigo).aba[pagina] = estacao;
      }
      const emPreenchimento = /^preenchendo-ficha\/(.+)$/.exec(pagina);
      const r = emPreenchimento ? telaPreenchendo(mod, emPreenchimento[1]) : mod.rotas(pagina);
      if (r) return r;
      return telaNaoEncontrada(mod, pagina);
    }
    if (rota === rotaCadastros) return telaCadastros();
    return telaSetor(rota);
  }

  // Ficha de quem ainda está preenchendo (24/12/2026), igual em todos os cadastros: #/<módulo>/preenchendo-ficha/<código>.
  function telaPreenchendo(mod, id) {
    const miolo = ADM.fichaPreenchendo(mod.codigo, id);
    if (!miolo) return null;
    const voltar = nomeRole(mod);
    return ['adm-preenchendo-ficha', 'ADM · Cadastro em preenchimento ' + id, ADM.shell({ trilha: [inicio, voltar, { txt: 'Ficha ' + id }], voltar, miolo })];
  }

  // Ficha ou página que não existe: avisa e mostra o caminho de volta, em vez de abrir o início em silêncio (22/12/2026).
  function telaNaoEncontrada(mod, pagina) {
    const ficha = /^(?:[a-z]+-)?ficha\/(.+)$/.exec(pagina);
    const titulo = ficha ? 'Cadastro não encontrado' : 'Página não encontrada';
    const texto = ficha
      ? 'Não existe cadastro com o código <b>' + LS.esc(ficha[1]) + '</b> em ' + LS.esc(mod.nome) + '.'
      : 'Este endereço não existe em ' + LS.esc(mod.nome) + '.';
    if (ehRotaPublica(mod.codigo + '/' + pagina)) {
      return ['adm-nao-encontrado', titulo,
        UI.topo({ titulo: mod.nome, trilha: titulo }) +
        '<main class="conteudo"><div class="card form"><h2>' + LS.esc(titulo) + '</h2><p class="mp">' + texto + '</p></div></main>'];
    }
    return ['adm-nao-encontrado', 'ADM · ' + titulo, ADM.shell({
      trilha: [inicio, nomeRole(mod), { txt: titulo }],
      voltar: { act: 'ir', v: mod.codigo },
      miolo: ADM.naoEncontrado({ titulo, texto, rota: mod.codigo, nome: mod.nome })
    })];
  }

  function telaCadastros() {
    if (!grupoCadastros) {
      return ['adm-cadastros', 'ADM · Cadastros', ADM.shell({
        trilha: [raiz, inicio],
        voltar: raiz,
        miolo: '<p class="aviso" role="status">O setor Cadastros está ausente no catálogo do Dashboard ADM.</p>'
      })];
    }
    const itens = modulos.filter(m => m.codigo !== 'colaboradores').map(m => ({
      tit: m.nome,
      icone: m.icone,
      act: 'ir',
      v: m.codigo,
      linha: m.linha(),
      pendencias: LS.pendenciasCadastro(m.codigo).length
    }));
    // Quadros fora do catálogo de cadastros, antes dos cadastros (ex.: Compradores, dashboard-adm/compradores-adm.js).
    itens.unshift(...ADM.quadrosCadastrosAntes.map(quadro => quadro()));
    itens.push({
      tit: 'Dependências',
      icone: 'documento',
      act: 'ir',
      v: 'dependencias',
      linha: 'Simulações das áreas de trabalho e setores',
      pendencias: totalDependencias()
    });
    const grupo = { txt: grupoCadastros.nome, act: 'adm-setor', v: grupoCadastros.chave };
    return ['adm-cadastros', 'ADM · Cadastros (quadros)', ADM.shell({
      trilha: [raiz, grupo, inicio],
      voltar: grupo, miolo: ADM.quadros({ itens })
    })];
  }

  const MODULOS_DO_SETOR = {
    financeiro: { tit: 'CONTAS', emoji: '💳', href: '../app/dashboard/contas/index.html', linha: 'Contas a pagar e a receber' }
  };
  function telaSetor(rota) {
    const chave = rota.startsWith('setor/') ? rota.slice('setor/'.length) : '';
    if (chave === 'colaboradores') return render('colaboradores');
    const grupo = catalogo.find(cat => cat.chave === chave || cat.setores.some(setor => setor.chave === chave));
    const setor = grupo?.setores.find(item => item.chave === chave);
    const perdido = !!rota && !grupo;
    const trilha = [raiz];
    if (perdido) trilha.push({ txt: 'Setor não encontrado' });
    if (grupo) trilha.push({ txt: grupo.nome, act: 'adm-setor', v: grupo.chave });
    if (setor) trilha.push({ txt: setor.nome, role: setor.role });

    const voltar = trilha.at(-2);
    const caminho = LS.adm.caminho(trilha, voltar);
    const itens = grupo ? grupo.setores : catalogo;
    const aviso = perdido
      ? '<section class="card db-setor-vazio" role="status"><h2>Setor não encontrado</h2><p class="mp">Este endereço não existe no Dashboard ADM. Escolha um setor abaixo.</p></section>'
      : '';
    // Setores que já têm módulo ligado mostram o quadro dele no lugar do "Em breve".
    const modulo = MODULOS_DO_SETOR[setor?.chave];
    const conteudo = aviso + (modulo ? LS.adm.quadros({ numerar: false, itens: [modulo] }) : setor
      ? '<section class="card db-setor-vazio"><h2>Em breve</h2><p class="mp">Este setor aguarda integração ao Dashboard ADM.</p></section>'
      : LS.adm.quadros({
        numerar: false,
        itens: itens.map(item => ({
          tit: item.nome,
          act: 'adm-setor',
          v: item.chave,
          emoji: item.emoji || item.setores[0].emoji,
          logo: item.logo,
          linha: grupo ? 'Abrir setor' : 'Ver setores',
          pendencias: item.chave === 'cadastros' ? ADM.totalPendencias() : 0
        }))
      }));

    return [perdido ? 'adm-nao-encontrado' : chave || 'adm', perdido ? 'Setor não encontrado' : setor?.nome || grupo?.nome || raiz.txt,
      LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo, grupo, setor })];
  }

  LS.acao('adm-setor', el => {
    const v = el.dataset.v;
    if (v === 'colaboradores') return LS.ir('colaboradores');
    LS.ir('setor/' + v);
  });
  LS.acao('sair', () => {
    LS.auth.sair();
    location.replace('../index.html');
  });

  // ações gerais da visão de administrador (valem para o módulo aberto)
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('dependencia-info', el => {
    const dep = dependencias().find(d => d.v === el.dataset.v);
    if (!dep) return;
    LS.modal({
      titulo: dep.tit,
      corpo: '<p class="mp"><b>Onde deve ficar</b><br>' + LS.esc(dep.destino) + '</p>' +
        '<p class="mp"><b>Por que está aqui</b><br>' + LS.esc(dep.motivo) + '</p>'
    });
  });
  LS.acao('adm-inicio', () => LS.ir(''));
  LS.acao('adm-msgs', () => {
    const m = atual();
    LS.ir(m ? m.codigo + '/mensagens' : rotaCadastros);
  });
  LS.acao('aba', el => {
    const m = atual();
    if (!m) return;
    const pagina = LS.rota().split('/').pop();
    ADM.estado(m.codigo).aba[pagina] = el.dataset.v;
    LS.render();
  });
  LS.acao('msg-cat', el => {
    const m = atual();
    if (!m) return;
    ADM.estado(m.codigo).msgCat = el.dataset.v;
    LS.render();
  });
  LS.acao('msg-geral', () => {
    LS.toast('As mensagens gerais de cadastro reúnem todos os módulos (referência do Dashboard de ADM).');
  });
  LS.acao('ct-linha', el => {
    const m = atual();
    if (!m) return;
    ADM.estado(m.codigo).msgPadrao = el.dataset.v;
    LS.render();
  });
  LS.acao('voltar', () => {
    const m = atual();
    LS.ir(m ? m.codigo : rotaCadastros);
  });
  ADM.ligarBusca(v => {
    const m = atual();
    if (!m) return;
    ADM.estado(m.codigo).busca = v;
    const pos = document.activeElement?.selectionStart;
    LS.render();
    const campo = document.querySelector('[data-gbusca]');
    if (campo) {
      campo.focus();
      campo.setSelectionRange(pos, pos);
    }
  });

  ADM.telaMensagens = (mod, itens, categorias, marcarLidas, formatar = false) => {
    const e = ADM.estado(mod.codigo);
    setTimeout(marcarLidas, 1500);
    const abas = '<div class="tc-abas" role="tablist">' +
      '<button role="tab" data-act="msg-geral">Mensagens gerais de cadastro</button>' +
      '<button role="tab" class="on">Mensagens · ' + LS.esc(mod.nome) + '</button></div>';
    const mensagens = UI.mensagens({
      categorias,
      ativa: e.msgCat,
      itens,
      formatar,
      linkCadastro: c => (!mod.existe || mod.existe(c)) ? '#/' + mod.codigo + '/ficha/' + c : '',
      abas,
      vazioTitulo: 'Nenhuma mensagem em "' + mod.nome + '" ainda.',
      vazioTexto: 'As mensagens do cadastro de ' + mod.nome.toLowerCase() + ' aparecem aqui.'
    });
    return ADM.shell({
      trilha: ADM.trilha(mod, { txt: 'Mensagens' }),
      voltar: { act: 'ir', v: mod.codigo },
      miolo: '<div class="db-mensagens">' + mensagens + '</div>'
    });
  };

  // Título da aba nas rotas de cadastro: sempre "ADM · <Módulo> · <Tela>" (a ficha vira "Ficha <código>"),
  // mesmo que o módulo devolva só "Mensagens" ou repita o próprio nome. As demais rotas mantêm o nome da tela.
  const escaparRegex = txt => txt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function tituloAdm(rota, nome) {
    const mod = LS.modulos.obter(rota.split('/')[0]);
    if (!mod) return nome;
    const ficha = /^[^/]+\/ficha\/([A-Z]+-\d+)$/.exec(rota);
    const nomes = [mod.nome, mod.nome.split(' ')[0]].map(escaparRegex).join('|');
    let tela = String(nome || '').replace(/^ADM · /, '').replace(new RegExp('^(' + nomes + ')( · |$)'), '');
    if (ficha) tela = 'Ficha ' + ficha[1];
    return 'ADM · ' + mod.nome + (tela ? ' · ' + tela : '');
  }

  LS.app = {
    get modulo() {
      const m = atual();
      return m ? LS.modulos.obter(m.codigo) : { codigo: 'adm', nome: 'Visão de administrador' };
    },
    render(rota) {
      if (!ehRotaPublica(rota) && !exigirSuperAdm()) return '';
      const [id, nome, html] = render(rota);
      this._tela = { id, nome: tituloAdm(rota, nome) };
      return html;
    },
    tela() { return this._tela || { id: 'adm', nome: 'ADM' }; },
    // Botões Preencher e Reiniciar: aparecem quando o módulo aberto registra `utilitarios`
    // { podePreencher(), preencher(), reiniciar(), textoReiniciar() }.
    podeReiniciar() { return !!atual()?.utilitarios; },
    podePreencher() { return !!atual()?.utilitarios?.podePreencher(); },
    preencher() { atual().utilitarios.preencher(); },
    reiniciar() { atual().utilitarios.reiniciar(); },
    textoReiniciar() { return atual().utilitarios.textoReiniciar(); }
  };
  // Um envio na visão do usuário atualiza os indicadores da aba ADM.
  window.addEventListener('storage', ev => {
    const cadastro = /^ls-([a-z0-9-]+)-v\d+:cadastros$/.exec(ev.key || '');
    if (!ev.key || LS.modulos.obter(cadastro?.[1]) || ev.key === 'ls-consultas-v1:itens') LS.render();
  });
  LS.auth.observar(exigirSuperAdm);
  window.addEventListener('pageshow', ev => {
    if (ev.persisted) exigirSuperAdm();
  });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
