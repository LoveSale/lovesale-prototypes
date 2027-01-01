/* ===== Dashboard ADM · TODAS EQUIPES (Minha Equipe, PDF v1, 29/12/2026) =====
   Clientes e negócios › Todas equipes, no menu lateral. Rotas:
   #/setor/todas-equipes: todos os líderes (P5) · #/todas-equipes/LID-0000: liderados do líder (P12) ·
   #/todas-equipes/avisos: pedidos para aumentar a equipe e corretores removidos pelo líder ·
   #/todas-equipes/LID-0000/CRT-0000: cadastro que o líder fez do corretor, só para leitura.
   Regras em lib/api/minha-equipe.js; peças em components/dashboard/minha-equipe/telas.js. Carregado depois de compradores-adm.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const ADM = LS.adm;
  const UI = LS.ui;
  const esc = LS.esc;
  const D = window.MinhaEquipeDados;
  const API = window.ApiMinhaEquipe;
  const EQ = window.MinhaEquipe;
  const CHAVE = 'todas-equipes';
  const ROTA = 'setor/' + CHAVE;
  const grupo = LS.moldura.catalogo.find(c => c.setores.some(s => s.chave === CHAVE));
  const setor = grupo.setores.find(s => s.chave === CHAVE);
  const AVISOS = CHAVE + '/avisos';
  const svg = caminho => '<svg viewBox="0 0 24 24" aria-hidden="true">' + caminho + '</svg>';

  const menu = rota => ({
    titulo: 'Todas equipes',
    itens: [
      { nome: 'Todas equipes', v: ROTA, icone: setor.icone, on: rota === ROTA },
      { nome: 'Abrir liderado selecionado', act: 'eq-adm-liderados', icone: svg('<path d="M3 6h7l2 2h9v11H3z"></path><path d="m10 13 2 2 4-4"></path>') },
      { nome: 'Avisos dos líderes', v: AVISOS, on: rota === AVISOS, selo: String(API.avisosLideres().pendentes || ''), icone: svg('<path d="M12 4a5 5 0 0 1 5 5v4l2 3H5l2-3V9a5 5 0 0 1 5-5z"></path><path d="M10 19h4"></path>') },
      { nome: 'Mensagens', v: 'mensagens-de-todos', icone: svg('<path d="M4 5h16v11H9l-5 4z"></path>') },
      { nome: 'Faturamento por líder', act: 'eq-adm-faturamento', selo: 'Em construção', icone: svg('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"></path>') }
    ]
  });
  const raiz = { txt: 'Gestão de administração interna LoveSale', curto: 'Administração Interna', act: 'adm-inicio' };
  function tela(id, rota, titulo, miolo, voltar) {
    const caminho = ADM.caminho([raiz, { txt: titulo, role: true }], voltar);
    return [id, titulo, LS.moldura.adm({ conta: LS.auth.atual(), caminho, conteudo: '<div class="hub"><div class="eq-adm">' + miolo + '</div></div>', grupo, setor, menu: menu(rota) })];
  }

  function telaLideres() {
    const lista = API.lideres();
    if (!EQ.escolhido('lider') && lista.length) EQ.escolher('lider', lista[0].id);
    const tabela = EQ.escolha({
      nome: 'lider',
      colunas: ['Nome', 'Cidade', 'Qt. liderados', 'Qt. captações (total de todos)'],
      itens: lista.map(l => ({ id: l.id, celulas: ['<span class="nm">' + esc(l.nome) + '</span><small>' + esc(l.id) + '</small>', esc(l.cidade), '<b>' + l.liderados + '</b>', '<b>' + l.captacoes + '</b>'] })),
      vazio: 'Nenhum líder aprovado.'
    });
    return tela('todas-equipes', ROTA, 'Todas equipes', '<section class="card form"><div class="form-top"><h2>Todos os líderes do sistema</h2></div>' + tabela + EQ.rodape() + '</section>',
      { act: 'adm-setor', v: grupo.chave });
  }
  const naoEncontrado = (rota, id) => tela('todas-equipes-nao-encontrada', rota, 'Cadastro não encontrado',
    ADM.naoEncontrado({ titulo: 'Cadastro não encontrado', texto: 'Não existe cadastro com o código <b>' + esc(id) + '</b> em Todas equipes.', rota: ROTA, nome: 'Todas equipes' }), { act: 'ir', v: ROTA });

  function telaLiderados(rota, id) {
    const l = API.lideres().find(x => x.id === id);
    if (!l) return naoEncontrado(rota, id);
    EQ.escolher('lider', id);
    return tela('todas-equipes-liderados', rota, 'Liderados · ' + l.nome,
      EQ.tabelaEquipe({ titulo: 'LIDERADOS', sub: 'Equipe de ' + l.nome, lista: API.equipe(id), vagas: API.vagas(id), act: 'eq-adm-ficha', vazio: 'Este líder ainda não tem corretores na equipe.' }) + EQ.rodape('eq-adm-tamanho', 'Tamanho da equipe'),
      { act: 'ir', v: ROTA });
  }

  // O que os líderes mandaram: pedidos com a equipe completa e corretores que saíram, com o motivo.
  const quando = ts => esc(new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }));
  const cartao = (titulo, tabela) => '<section class="card form"><div class="form-top"><h2>' + esc(titulo) + '</h2></div>' + tabela + '</section>';
  function telaAvisos(rota) {
    const { pedidos, remocoes } = API.avisosLideres();
    const linhasPedidos = pedidos.map(p => '<tr>' + UI.codNome({ cod: p.lider, nome: p.nome }) +
      '<td class="eq-texto">' + esc(p.texto) + '</td><td>' + quando(p.em) + '</td><td><b>' + p.vagas.ocupadas + '/' + p.vagas.maximo + '</b></td>' +
      '<td>' + UI.selo(p.status, p.pendente ? 'amarelo' : 'verde') + '</td><td class="acoes">' +
      ADM.gbGrade({ ico: '👥', txt: 'Tamanho da equipe', act: 'eq-adm-tamanho', id: p.lider }) +
      ADM.gbGrade({ ico: '✉️', txt: 'Responder', act: 'eq-adm-responder', id: p.id }) + '</td></tr>');
    const linhasRemocoes = remocoes.map(x => '<tr>' + UI.codNome({ cod: x.corretor, nome: x.nomeCorretor }) + UI.codNome({ cod: x.lider, nome: x.nome }) +
      '<td class="eq-texto">' + esc(x.motivo) + '</td><td>' + quando(x.em) + '</td>' +
      '<td>' + (x.lideranca ? esc(x.lideranca) : UI.selo('SEM LÍDER', 'amarelo')) + '</td><td class="acoes">' +
      ADM.gbGrade({ ico: '📂', txt: 'Abrir', act: 'ir', valor: 'corretores/ficha/' + x.corretor, prim: true }) + '</td></tr>');
    return tela('todas-equipes-avisos', rota, 'Avisos dos líderes',
      cartao('Pedidos para aumentar a equipe', EQ.tabela(['Líder', 'Mensagem', 'Data', 'Equipe', 'Situação', 'Ações'], linhasPedidos, 'Nenhum pedido.')) +
      cartao('Corretores removidos pelo líder', EQ.tabela(['Corretor', 'Líder', 'Motivo', 'Data', 'Liderança atual', 'Ações'], linhasRemocoes, 'Nenhum corretor removido.')) + EQ.rodape(),
      { act: 'ir', v: ROTA });
  }

  // Cadastro que o líder fez do corretor. Sem ele, a ficha mostra só os dados automáticos.
  function telaFicha(rota, liderId, id) {
    const f = API.ficha(liderId, id, { papel: 'adm' });
    if (!f?.completo) return naoEncontrado(rota, id);
    const lider = window.ApiLideres.obter(liderId);
    const valor = x => (x.tipo === 'aceite' ? (f.d[x.id] ? 'Sim ✓' : 'Não') : esc(f.d[x.id] || '—'));
    const linhas = campos => campos.map(x => ({ l: x.l, largo: true, v: valor(x) }));
    return tela('todas-equipes-ficha', rota, 'Cadastro do corretor ' + id, ADM.ficha({
      nome: f.nome,
      linha: id + ' · Equipe de ' + lider.d.nome_completo + ' (' + liderId + ')',
      selo: LS.ui.selo(f.operacoes, 'azul'),
      prog: null,
      etapas: [{
        avulsa: 'MINHA EQUIPE',
        titulo: 'Cadastro feito pelo líder',
        secoes: [{ t: 'CADASTRO DO CORRETOR', campos: linhas(D.CAMPOS) }, { t: 'TERMOS', campos: linhas(D.TERMOS) }]
      }]
    }) + EQ.rodape(), { act: 'ir', v: CHAVE + '/' + liderId });
  }

  LS.acao('eq-adm-liderados', () => {
    const id = EQ.escolhido('lider');
    if (!id) return LS.toast('Selecione um líder.');
    LS.ir(CHAVE + '/' + id);
  });
  LS.acao('eq-adm-ficha', el => LS.ir(CHAVE + '/' + LS.rota().split('/')[1] + '/' + el.dataset.id));
  LS.acao('eq-adm-responder', el => (location.href = LS.raiz + 'app/suporte/index.html#/adm/t6/' + encodeURIComponent(el.dataset.id)));
  LS.acao('eq-adm-tamanho', el => {
    const id = el.dataset.id || LS.rota().split('/')[1];
    const l = API.lideres().find(x => x.id === id);
    if (!l) return;
    const { maximo, ocupadas } = API.vagas(id);
    LS.modal({
      titulo: 'Tamanho da equipe · ' + l.nome,
      corpo: '<p class="mp">Hoje: até <b>' + maximo + '</b> corretores, com <b>' + ocupadas + '</b> vaga(s) ocupada(s).</p>' +
        '<label class="campo"><div class="rot">Nova quantidade de corretores <span class="ast">*</span></div><input class="inp" id="eq-tamanho" type="number" min="1" max="99" value="' + maximo + '">' +
        '<div class="erro" id="eq-tamanho-erro" role="alert"></div></label>',
      botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
        txt: 'Salvar',
        cls: 'azul',
        fn: caixa => {
          const ret = API.acoes.mudarTamanho(id, caixa.querySelector('#eq-tamanho').value);
          if (!ret.ok) {
            caixa.querySelector('#eq-tamanho-erro').textContent = ret.erro;
            caixa.querySelector('.campo').classList.add('tem-erro');
            return false;
          }
          LS.toast('Tamanho da equipe salvo. O líder foi avisado.');
          LS.render();
          return true;
        }
      }]
    });
  });
  LS.acao('eq-adm-faturamento', () => EQ.emConstrucao('Faturamento por líder'));
  // Na ADM, o Voltar sobe um nível, igual à seta da faixa azul.
  LS.acao('eq-voltar', () => document.querySelector('.db-trilha .db-voltar').click());

  const renderAnterior = LS.app.render.bind(LS.app);
  LS.app.render = function (rota) {
    const [parte, liderId, corretorId] = String(rota || '').split('/');
    if (LS.auth.atual()?.role !== 'SUPERADM' || (rota !== ROTA && parte !== CHAVE)) return renderAnterior(rota);
    const r = rota === ROTA || !liderId ? telaLideres() : rota === AVISOS ? telaAvisos(rota) : corretorId ? telaFicha(rota, liderId, corretorId) : telaLiderados(rota, liderId);
    this._tela = { id: r[0], nome: r[1] };
    return r[2];
  };
})();
