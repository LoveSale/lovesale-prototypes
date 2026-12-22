/* Administradoras de Imóveis · telas do usuário, montadas só com peças do kit (LS.ui e LS.campos).
   Três papéis na mesma página, cada um com suas rotas:
   - Corretor / indicador (IND/CORR): #/indicar (C01) · #/diretorio (só ATIVA + perfil 100%) · #/diretorio/<ADMI-0000> (perfil e Reportar Problema).
   - Responsável da administradora (RESP/ADM-I): convite → conta → C02, C03, C04 → resumo com autorização → envio
     → perfil 5.1 a 5.6 (C05 a C10) → resumo com autorização → ENVIAR CADASTRO (tudo de uma vez, padrão de 17/12/2026)
     → espera → ADM aprova os registros e confere os 8 documentos → liberada → área.
     Documento com erro reabre #/perfil (blocos 5.1 a 5.6) para trocar o arquivo e assinar de novo.
   - ADM Love Sale: fica em dashboard-adm/modulos/administradoras.js (C11, C12, conferência e filas).
   As regras ficam em lib/api/administradoras.js (API.acoes). */
(() => {
  'use strict';

  const D = window.AdministradorasDados;
  const V = window.ValidacaoAdministradoras;
  const API = window.ApiAdministradoras;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const st = API.st;
  const ST = D.ST;
  const MOD = LS.modulos.obter('administradoras');
  const N = D.etapas.length;
  const NP = D.perfil.length;
  // Fluxo único (Roberto, 18/12/2026): quem ainda não enviou vê uma barra só com as 7 etapas.
  const TOTAL = N + NP;
  const PAPEL = 'Administradora de Imóveis';
  const AREA_CORRETOR = LS.raiz + 'app/area-trabalho/index.html';
  const ROTA_PUBLICA = /^diretorio\/(ADMI-\d{4})$/;
  const EM_ANALISE = [ST.PENDENTE, ST.VERIFICACAO, ST.VERIFICADA];
  const analiseInicial = 'A equipe Love Sale vai conferir o CRECI-J, o CRECI físico, o CNPJ e os 8 documentos. ' +
    'Depois da aprovação, a administradora entra no Diretório.';

  // ---------- estado: sessão do responsável, rascunho do cadastro e dados das telas do corretor ----------
  LS.iniciarEntrada(st);
  const sessao = () => st.ler('sessao', {});
  const gravarSessao = s => st.gravar('sessao', s);
  const vazio = () => ({ d: {}, etapa: 0, erros: {}, voltaResumo: false });
  let R = st.ler('rascunho', vazio());
  const salvarR = () => st.gravar('rascunho', R);
  const meu = () => {
    const s = sessao();
    return s.reg ? API.obter(s.reg) : null;
  };
  const mem = { erroConta: {}, erroLogin: '', msgCat: 'TODAS', ind: {}, errosInd: {}, filtros: {}, perfil: null, errosPerfil: {}, blocoPerfil: 0 };
  const cnpjUsado = (campo, valor) => (campo.id === 'cnpj' ? API.cnpjUsado(valor, sessao().convite || meu()?.id || '') : '');

  // Código de convite do link (?convite=ADMI-0000): vale só se a ADM enviou o convite (CONVIDADA).
  const conviteDaUrl = () => {
    const bruto = new URLSearchParams(location.search).get('convite') || '';
    return /^ADMI-\d{4}$/.test(bruto) ? API.acoes.conviteAberto(bruto) : null;
  };
  // Quem indica ou reporta problema precisa entrar: vale o código da conta, API.indicadorLogado() (Roberto, 22/12/2026).

  // ---------- campos: uma definição para todas as telas; os dados abertos dependem da rota ----------
  const FILTRO_TODAS = 'Todas';
  const camposFiltro = Object.entries(D.FILTROS_DIRETORIO).map(([chave, filtro]) => ({
    id: 'fd_' + chave,
    l: filtro.rotulo,
    tipo: 'select',
    req: false,
    opcoes: [FILTRO_TODAS, ...filtro.opcoes]
  }));
  const todosCampos = []
    .concat(D.indicacao.flatMap(s => s.campos))
    .concat(D.etapas.flatMap(e => e.secoes.flatMap(s => s.campos)))
    .concat(D.aceitesEnvio)
    .concat(D.perfil.flatMap(p => p.secoes.flatMap(s => s.campos)))
    .concat(camposFiltro);
  C.definir(todosCampos);

  const rotaAtual = () => LS.rota();
  // O perfil é editado no rascunho (R.d) antes do envio e na correção pedida pela ADM em um cadastro completo.
  const corrigindoCompleto = () => meu()?.status === ST.FALTA_INFO && !!meu()?.completo;
  const perfilNoRascunho = () => !meu() || corrigindoCompleto();
  function dadosAbertos() {
    const rota = rotaAtual();
    if (rota === 'indicar') return mem.ind;
    if (rota === 'diretorio') return mem.filtros;
    if (/^perfil\//.test(rota)) return perfilNoRascunho() ? R.d : mem.perfil;
    return R.d;
  }
  // VER TERMO preenche [razao_social] e [cnpj] com os dados da tela aberta, como o formulário (17/12/2026).
  LS.termos.dados('administradoras', dadosAbertos);
  const sincronizar = d => {
    d.email = sessao().email || d.email;
    // Fluxo único (18/12/2026): a cidade da sede vem do endereço e o total de imóveis vem da carteira (sem perguntar duas vezes).
    if (d.sede_cidade) d.cidade_sede = d.sede_cidade;
    if (!LS.vazio(d.qtd_residenciais) || !LS.vazio(d.qtd_comerciais))
      d.qtd_imoveis = String((+LS.dig(d.qtd_residenciais) || 0) + (+LS.dig(d.qtd_comerciais) || 0));
  };
  C.ligar(dadosAbertos, (id, redesenhar) => {
    const rota = rotaAtual();
    if (rota === 'indicar') {
      if (id) delete mem.errosInd[id];
      if (redesenhar) LS.render();
      return;
    }
    if (rota === 'diretorio') {
      LS.render();
      return;
    }
    if (/^perfil\//.test(rota)) {
      if (id) delete mem.errosPerfil[id];
      const r = meu();
      if (perfilNoRascunho()) {
        sincronizar(R.d);
        salvarR();
      }
      if (redesenhar) LS.render();
      return;
    }
    if (id) delete R.erros[id];
    sincronizar(R.d);
    if (id === 'cpf') preencherPeloCpf();
    salvarR();
    if (redesenhar) LS.render();
  });

  // Regra A5: CPF já existente na rede pré-preenche os dados do responsável.
  function preencherPeloCpf() {
    if (!LS.valido.cpf(R.d.cpf) || R.d.nome_completo) return;
    const pessoa = API.pessoaNaRede(R.d.cpf);
    if (!pessoa) return;
    ['nome_completo', 'whatsapp', 'cidade'].forEach(campo => {
      if (pessoa[campo] && !R.d[campo]) R.d[campo] = pessoa[campo];
    });
    LS.toast('Encontramos este CPF na rede (' + pessoa.origem + '). Confira os dados preenchidos.');
    setTimeout(LS.render, 0);
  }

  // ---------- progresso ----------
  const pct = d => {
    const req = D.etapas.concat(D.perfil).flatMap(e => e.secoes.flatMap(s => s.campos))
      .filter(campo => C.visivel(campo, d) && C.obrig(campo) && !C.travado(campo, d));
    const ok = req.filter(campo => !LS.vazio(d[campo.id])).length;
    return Math.min(99, Math.round(ok / Math.max(1, req.length) * 99));
  };
  const estadosEtapas = (d, atual) => D.etapas.map((e, i) => ({
    nome: e.nome,
    estado: i === atual ? 'atual' : V.completa(i, d, cnpjUsado) ? 'ok' : ''
  }));
  // Barra única do fluxo novo: as etapas e os dois últimos blocos (documentos e termo) em sequência.
  const estadosFluxo = (d, atual) => D.etapas.map((e, i) => ({
    nome: e.nome,
    estado: i === atual ? 'atual' : V.completa(i, d, cnpjUsado) ? 'ok' : ''
  })).concat(D.perfil.map((p, k) => ({
    nome: p.nome,
    estado: N + k === atual ? 'atual' : V.blocoCompleto(k, d) ? 'ok' : ''
  })));
  // Blocos do perfil do cadastro aberto (legado: Dados complementares + Documentos + Termo).
  const blocosDe = r => V.blocosPerfil(r);
  const estadosBlocos = (d, atual, lista = D.perfil) => lista.map((p, i) => ({
    nome: p.nome,
    estado: i === atual ? 'atual' : V.blocoDeCompleto(p, d) ? 'ok' : ''
  }));
  const primeiroIncompleto = (d, lista = D.perfil) => {
    const i = lista.findIndex(p => !V.blocoDeCompleto(p, d));
    return i < 0 ? lista.length - 1 : i;
  };

  // ---------- cabeçalho e moldura ----------
  const msgsUsuario = r => API.mensagens().filter(m => m.para === 'usuario' && r && m.reg === r.id);
  const topo = (titulo, trilha, rotaAtiva = '') => {
    const r = meu();
    const nl = r ? msgsUsuario(r).filter(m => !m.lida).length : 0;
    // Aprovada (ATIVA): menu da conta completo, com Meus dados, igual a Advogados (17/12/2026).
    const liberada = r?.status === ST.ATIVA;
    const conta = liberada
      ? UI.menuConta({
          nome: r.d.nome_completo || API.nome(r),
          papel: PAPEL + ' · ' + r.id,
          avisos: nl,
          itens: [
            { act: 'ir', extra: 'data-v="meus-dados"', icone: 'ficha', rotulo: 'Meus dados', on: rotaAtiva === 'meus-dados' },
            UI.itemNotificacoes(nl, rotaAtiva)
          ]
        })
      : r ? UI.menuAcompanhamento({
        nome: r.d.nome_completo || API.nome(r),
        papel: PAPEL + ' · ' + r.id,
        naoLidas: nl,
        rota: rotaAtiva,
        acompanhamento: 'acompanhamento',
        area: !API.encerrada(r)
      }) : '';
    const nav = liberada ? UI.navUsuario([{ act: 'ir', extra: ' data-v="area"', txt: 'Área de trabalho', on: rotaAtiva === 'area' }]) : '';
    return UI.topo({ titulo, trilha, conta, nav });
  };
  // Voltar para home (Roberto, 17/12/2026): o botão do topo só leva para a Home, como nos outros cadastros.
  const topoCorretor = (titulo, trilha) => UI.topo({ titulo, trilha });
  const pagina = (cabecalho, miolo) => '<div class="principal cheia">' + cabecalho + miolo + '</div>';
  const colMain = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  const historicoHTML = r => '<ul class="hist">' + (r.hist || []).map(h => '<li><b>' + esc(h[0]) + '</b> · ' + esc(h[1]) + '</li>').join('') + '</ul>';
  const statusDe = r => UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, D.STATUS[r.status].desc);

  // ---------- roteador: devolve [id, nome, html] ----------
  function telaUsuario(rota) {
    API.acoes.verificarPrazos();
    if (rota === 'indicar') return ['indicar', 'Indicar Administradora', telaIndicar()];
    if (rota === 'diretorio') return ['diretorio', 'Diretório de Administradoras', telaDiretorio()];
    const publica = ROTA_PUBLICA.exec(rota);
    if (publica) return ['diretorio-perfil', 'Perfil da administradora', telaPerfilPublico(publica[1])];
    const s = sessao();
    const r = meu();
    if (!s.email) return telaEntrada(rota);
    if (!r) {
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumo()];
      const blocoNovo = /^perfil\/(.+)$/.exec(rota);
      const iNovo = blocoNovo ? D.perfil.findIndex(p => p.slug === blocoNovo[1]) : -1;
      if (iNovo >= 0) return ['perfil-' + D.perfil[iNovo].slug, 'Perfil · ' + D.perfil[iNovo].nome, telaBloco(iNovo)];
      abrirEtapaDaRota(rota);
      return ['cadastro-' + D.etapas[R.etapa].slug, 'Cadastro · ' + D.etapas[R.etapa].nome, telaEtapa()];
    }
    if (rota === 'mensagens') return ['mensagens', 'Mensagens', telaMensagens()];
    if (rota === 'acompanhamento') return ['acompanhamento', 'Acompanhamento do cadastro', telaAcompanhamento()];
    if (rota === 'ver-cadastro') return ['ver-cadastro', 'Meu cadastro', telaVerCadastro(r)];
    if (rota === 'meus-dados' && r.status === ST.ATIVA) return ['meus-dados', 'Meus dados', telaVerCadastro(r, true)];
    if (r.status === ST.FALTA_INFO) {
      const blocoCorrecao = r.completo ? /^perfil\/(.+)$/.exec(rota) : null;
      const iCorrecao = blocoCorrecao ? D.perfil.findIndex(p => p.slug === blocoCorrecao[1]) : -1;
      if (iCorrecao >= 0) {
        telaCorrecao();
        return ['perfil-' + D.perfil[iCorrecao].slug, 'Corrigir · ' + D.perfil[iCorrecao].nome, telaBloco(iCorrecao)];
      }
      if (/^cadastro\//.test(rota)) {
        abrirEtapaDaRota(rota);
        return ['cadastro-' + D.etapas[R.etapa].slug, 'Corrigir · ' + D.etapas[R.etapa].nome, telaEtapa()];
      }
      if (rota === 'resumo') return ['resumo', 'Resumo do cadastro', telaResumoCorrecao()];
      return ['correcao', 'Completar informações', telaCorrecao()];
    }
    if (r.status === ST.PERFIL_INCOMPLETO) {
      const bloco = /^perfil\/(.+)$/.exec(rota);
      const lista = blocosDe(r);
      const i = bloco ? lista.findIndex(p => p.slug === bloco[1]) : -1;
      if (i >= 0) return ['perfil-' + lista[i].slug, 'Perfil · ' + lista[i].nome, telaBloco(i)];
      return ['perfil', 'Perfil da administradora', telaPerfil()];
    }
    // Recusada ou desligada: tela de encerramento. Todos os outros status têm área de trabalho (Roberto, 22/12/2026).
    if (API.encerrada(r)) return ['encerrado', 'Cadastro encerrado', telaEncerrada(r)];
    return ['area', 'Área de trabalho', telaArea()];
  }

  function abrirEtapaDaRota(rota) {
    const m = /^cadastro\/(.+)$/.exec(rota);
    const i = m ? D.etapas.findIndex(e => e.slug === m[1]) : -1;
    if (i >= 0) R.etapa = i;
  }

  // ---------- C01 · Indicar Administradora (corretor) ----------
  const podeIndicar = () => !!API.indicadorLogado()?.liberado;
  // Sem conta aberta: pede para entrar (?depois= traz a pessoa de volta). Conta ainda não liberada: explica e leva à área dela.
  // Mesmo conteúdo na tela Indicar e no pop-up Reportar problema.
  const pedidoDeLogin = (quem, { verbo, motivo, depois }) => {
    const link = (codigo, extra = '') => esc(LS.raiz + LS.modulos.obter(codigo).caminho + extra);
    return quem
      ? '<p class="mp">Seu cadastro de ' + esc(quem.papel) + ' ainda não está liberado. Você poderá ' + verbo + ' assim que ele estiver ativo na Rede Love Sale.</p>' +
        '<a class="btn azul grande w100" href="' + esc(LS.raiz + quem.area) + '">Ir para minha área de trabalho</a>'
      : '<p class="mp">Entre com a sua conta de corretor ou de líder de vendas. ' + motivo + '</p>' +
        '<div class="espera-acoes"><a class="btn verm grande w100" href="' + link('corretores', '?depois=' + depois + '#/entrar') + '">Entrar como corretor</a>' +
        '<a class="btn azul grande w100" href="' + link('lideres', '?depois=' + depois + '#/entrar') + '">Entrar como líder de vendas</a></div>' +
        '<p class="mp centro">Ainda não tem conta? <a class="link" href="' + link('corretores') + '">Cadastre-se como corretor</a></p>';
  };
  function telaIndicarEntrar(quem) {
    const miolo = pedidoDeLogin(quem, {
      verbo: 'indicar',
      motivo: 'A indicação fica registrada no seu código, para a prioridade do repasse.',
      depois: 'indicar'
    });
    return pagina(topoCorretor('Indicar Administradora', 'Administradoras · Indicar'),
      '<main class="site estreito"><section class="card auth"><div class="conv-tag">REDE LOVE SALE</div>' +
      '<h1>' + (quem ? 'Cadastro ainda não liberado' : 'Entre para indicar') + '</h1>' + miolo + '</section></main>');
  }
  function telaIndicar() {
    const quem = API.indicadorLogado();
    if (!quem?.liberado) return telaIndicarEntrar(quem);
    const cod = quem.id;
    const corpo = C.secoesVisiveis(D.indicacao, mem.ind).map(s => C.secao(s, mem.ind, mem.errosInd)).join('');
    return pagina(topoCorretor('Indicar Administradora', 'Área de trabalho · Administradoras · Indicar'), colMain(
      '<div class="card form"><div class="form-top"><div><h2>Indicar Administradora</h2>' +
      '<p>Indique uma administradora com CRECI jurídico da Baixada Santista ou do litoral de SP. A ADM envia o convite.</p></div>' +
      '<span class="pill">C01</span></div>' +
      '<div class="aviso">Você indica como <b>' + esc(cod) + '</b>. Fica registrado como primeiro indicador, com data e hora, ' +
      'para a prioridade do repasse (só corretor ou empresa com CRECI ativo recebe repasse).</div>' +
      corpo +
      '<div class="rodape"><span class="salvo">Só a ADM Love Sale vê os dados da indicação.</span><div class="linha">' +
      '<a class="btn contorno" href="' + esc(AREA_CORRETOR) + '">← Voltar</a>' +
      '<button class="btn verm" data-act="admi-indicar">Enviar indicação</button></div></div></div>'
    ));
  }
  LS.acao('admi-indicar', () => {
    // A conta pode ter sido encerrada em outra aba: volta para o pedido de login.
    if (!podeIndicar()) {
      LS.render();
      return;
    }
    const res = API.acoes.indicar(mem.ind, API.indicadorLogado().id);
    if (res.erros) {
      mem.errosInd = res.erros;
      LS.render();
      return;
    }
    if (!res.ok) {
      LS.modal({ titulo: res.duplicada ? 'Administradora já está na rede' : 'Indicação não enviada', corpo: '<p class="mp">' + esc(res.erro) + '</p>' });
      return;
    }
    mem.ind = {};
    mem.errosInd = {};
    LS.render();
    LS.modal({
      titulo: 'Indicação enviada',
      corpo: '<p class="mp">Obrigado! A indicação <b>' + esc(res.id) + '</b> foi enviada para a ADM Love Sale, que vai convidar a administradora.</p>',
      botoes: [
        { txt: 'Ver Diretório', cls: 'azul', fn: () => LS.ir('diretorio') },
        { txt: 'Fechar', cls: 'contorno' }
      ]
    });
  });

  // ---------- Diretório de Administradoras (corretores): só ATIVA + perfil 100% ----------
  const filtrosAtivos = () => Object.fromEntries(Object.keys(D.FILTROS_DIRETORIO)
    .map(chave => [chave, mem.filtros['fd_' + chave]])
    .filter(([, v]) => v && v !== FILTRO_TODAS));
  function telaDiretorio() {
    const lista = API.diretorio(filtrosAtivos());
    const filtros = C.secao({ titulo: 'FILTROS', sub: 'Filtre por cidade, serviço, tipo de operação e repasse.', campos: camposFiltro }, mem.filtros, {});
    const linhas = lista.map(r => '<tr>' +
      UI.cel('<span class="nm">' + esc(API.nome(r)) + '</span>', '<span class="cod">' + esc(r.id) + '</span> · ' + esc(r.d.cidade_sede)) +
      UI.cel(esc((r.d.cidades_atuacao || []).slice(0, 2).join(', ')), esc((r.d.cidades_atuacao || []).slice(2).join(', '))) +
      UI.cel(esc((r.d.servicos || []).slice(0, 2).join(' · ')), esc((r.d.servicos || []).length > 2 ? '+' + ((r.d.servicos || []).length - 2) + ' serviços' : '')) +
      UI.cel('Taxa ' + esc(r.d.taxa_adm), 'Repasse: ' + esc(r.d.repasse) + ' · Resposta: ' + esc(r.d.prazo_resposta || '')) +
      '<td class="acoes">' +
      UI.gb({ ico: '📂', txt: 'Ver perfil', act: 'admi-dir-perfil', id: r.id, prim: true }) +
      UI.gb({ ico: '', txt: 'Zap', act: 'admi-dir-zap', id: r.id }) +
      UI.gb({ ico: '⚑', txt: 'Reportar', act: 'admi-dir-reportar', id: r.id }) +
      '</td></tr>').join('');
    const grade = '<div class="gpad"><div class="gpad-t">DIRETÓRIO DE ADMINISTRADORAS · ATIVAS · ' + lista.length + '</div><div class="tabwrap">' +
      '<table class="gadv"><thead><tr><th>Administradora</th><th>Cidades</th><th>Serviços</th><th>Condições</th><th class="acoes">Ações</th></tr></thead><tbody>' +
      (linhas || '<tr><td colspan="5"><div class="tc-vazio"><b>Nenhuma administradora ativa com estes filtros.</b></div></td></tr>') +
      '</tbody></table></div></div>';
    return pagina(topoCorretor('Diretório de Administradoras', 'Área de trabalho · Administradoras · Diretório'), colMain(
      '<div class="card form"><div class="form-top"><div><h2>Diretório de Administradoras</h2>' +
      '<p>Somente administradoras ATIVAS, com CRECI-J e CNPJ regulares e perfil 100%. A decisão de alugar e administrar é de cada administradora.</p></div>' +
      '<a class="btn azul" href="#/indicar">+ Indicar Administradora</a></div>' +
      filtros +
      '<div class="linha"><button class="btn contorno" data-act="admi-dir-limpar">Limpar filtros</button></div></div>' +
      grade
    ));
  }
  LS.acao('admi-dir-limpar', () => {
    mem.filtros = {};
    LS.render();
  });
  LS.acao('admi-dir-perfil', el => LS.ir('diretorio/' + el.dataset.id));
  LS.acao('admi-dir-zap', el => {
    const r = API.obter(el.dataset.id);
    const numero = '55' + LS.dig(r.d.whatsapp);
    LS.modal({
      titulo: 'Falar no WhatsApp · ' + API.nome(r),
      corpo: '<p class="mp">WhatsApp da administradora: <b>' + esc(r.d.whatsapp) + '</b>. Prazo de resposta informado: <b>' + esc(r.d.prazo_resposta || 'não informado') + '</b>.</p>' +
        '<p class="mp"><a class="btn verde" href="https://wa.me/' + esc(numero) + '" target="_blank" rel="noopener">Abrir conversa no WhatsApp</a></p>'
    });
  });
  // Reportar Problema: discreto, só a ADM lê o relato (LGPD).
  LS.acao('admi-dir-reportar', el => {
    const r = API.obter(el.dataset.id);
    const quem = API.indicadorLogado();
    if (!quem?.liberado) {
      LS.modal({
        titulo: quem ? 'Cadastro ainda não liberado' : 'Entre para reportar',
        corpo: pedidoDeLogin(quem, {
          verbo: 'reportar',
          motivo: 'O relato fica registrado no seu código, e só a ADM Love Sale vê.',
          depois: 'diretorio'
        })
      });
      return;
    }
    LS.modal({
      titulo: 'Reportar problema · ' + API.nome(r),
      corpo: '<p class="mp">Você reporta como <b>' + esc(quem.id) + '</b>. O relato é sigiloso: só a ADM Love Sale lê. A administradora não vê quem reportou.</p>' +
        '<label class="campo"><div class="rot">O que aconteceu? <span class="ast">*</span></div>' +
        '<textarea class="inp" id="admi-rp-texto" rows="4"></textarea></label>',
      botoes: [
        {
          txt: 'Enviar à ADM',
          cls: 'verm',
          fn: caixa => {
            // A conta pode ter mudado em outra aba: vale quem está logado na hora do envio.
            const autor = podeIndicar() ? API.indicadorLogado().id : '';
            const res = API.acoes.reportar(r.id, caixa.querySelector('#admi-rp-texto').value, autor);
            LS.toast(res.ok ? 'Relato enviado à ADM Love Sale.' : res.erro);
            return res.ok;
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });

  // Perfil público no Diretório: sem documentos, CPF ou CNPJ.
  const BLOCOS_PUBLICOS = [
    ['Atuação', ['cidade_sede', 'cidades_atuacao', 'tipo_operacao', 'tempo_empresa']],
    ['Serviços e carteira', ['servicos', 'servico_outro', 'qtd_residenciais', 'qtd_comerciais']],
    ['Condições', ['taxa_adm', 'advogado', 'repasse', 'vistoria', 'valor_vistoria', 'quem_paga_vistoria']],
    ['Atendimento', ['prazo_resposta', 'horarios', 'site', 'pessoas']]
  ];
  function telaPerfilPublico(id) {
    const r = API.diretorio().find(x => x.id === id);
    const voltar = LS.raiz + MOD.caminho + '#/diretorio';
    if (!r) {
      return pagina(topoCorretor('Perfil da administradora', 'Diretório · Perfil', voltar), colMain(
        '<div class="card"><h3>Administradora indisponível</h3><p class="mp">Esta administradora não está ativa no Diretório.</p>' +
        '<a class="btn azul" href="#/diretorio">Voltar ao Diretório</a></div>'));
    }
    const def = idCampo => todosCampos.find(campo => campo.id === idCampo);
    const blocos = BLOCOS_PUBLICOS.map(([titulo, ids], i) => UI.resumoBloco({
      i,
      total: BLOCOS_PUBLICOS.length,
      titulo,
      d: r.d,
      editar: false,
      rotuloEtapa: 'BLOCO',
      campos: ids.map(def).filter(campo => campo && C.visivel(campo, r.d))
    })).join('');
    return pagina(topoCorretor(API.nome(r), 'Diretório · ' + r.id, voltar), colMain(
      '<div class="card form"><div class="form-top"><div><h2>' + esc(API.nome(r)) + '</h2>' +
      '<p>CRECI-J ' + esc(r.d.creci_j) + ' · ' + esc(r.d.cidade_sede) + '</p></div>' + UI.selo('ATIVA', 'verde') + '</div>' +
      blocos +
      '<div class="rodape"><span class="salvo">A decisão de alugar e administrar é inteiramente da administradora.</span><div class="linha">' +
      '<a class="btn contorno" href="#/diretorio">← Voltar</a>' +
      '<button class="btn verde" data-act="admi-dir-zap" data-id="' + esc(r.id) + '">Falar no WhatsApp</button>' +
      '<button class="btn contorno" data-act="admi-dir-reportar" data-id="' + esc(r.id) + '">Reportar problema</button></div></div></div>'
    ));
  }

  // ---------- entrada do responsável: convite, criar conta e entrar ----------
  function telaEntrada(rota) {
    const trilha = 'Rede Love Sale · ' + MOD.nome;
    const convite = conviteDaUrl();
    if (rota === 'criar-conta') {
      return ['criar-conta', 'Criar conta', pagina(UI.topo({ titulo: 'Criar conta · ' + MOD.nome, trilha }), UI.criarConta({
        tag: convite ? 'CONVITE · ' + convite.id : 'CADASTRO ABERTO',
        aviso: convite
          ? ['Convite para ' + API.nome(convite), 'Crie a conta do responsável legal. O e-mail será o login da administradora.']
          : ['Cadastro pelo site', 'Use um e-mail que você acessa: ele será o login da administradora.'],
        texto: 'Faça da sua administradora uma <b>parceira da Rede Love Sale</b>. Crie a conta do responsável para começar.',
        erros: mem.erroConta
      }))];
    }
    if (rota === 'entrar') {
      return ['entrar', 'Entrar', pagina(UI.topo({ titulo: 'Entrar · ' + MOD.nome, trilha }), UI.entrar({ erro: mem.erroLogin }))];
    }
    return ['convite', 'Convite', pagina(UI.topo({ titulo: MOD.nome, trilha }), UI.boasVindas({
      tag: convite ? 'CONVITE · ADMINISTRADORA PARCEIRA' : 'CADASTRO DE ADMINISTRADORAS',
      titulo: convite ? 'Obrigado por aceitar o convite!' : 'Seja uma administradora parceira',
      texto: (convite ? 'A <b>' + esc(API.nome(convite)) + '</b> foi convidada pela Rede Love Sale. ' : '') +
        'Receba imóveis de locação indicados pelos corretores da rede. A decisão de alugar e administrar é sempre da sua administradora. ' +
        'São ' + TOTAL + ' etapas e tudo fica salvo enquanto você preenche.',
      entrar: 'Se você já tem cadastro,'
    }))];
  }

  // ---------- C02 a C04 · etapas do cadastro inicial ----------
  function telaEtapa() {
    const r = meu();
    const i = R.etapa;
    const e = D.etapas[i];
    sincronizar(R.d);
    const ultimo = i === N - 1;
    let avancar = 'Salvar e continuar →';
    if (R.voltaResumo) avancar = 'Salvar e voltar ao resumo';
    if (r) avancar = 'Salvar e voltar à correção';
    const status = r ? UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, 'A ADM pediu: ' + (r.ajuste?.motivo || '')) : '';
    const total = r ? N : TOTAL;
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Etapa ' + (i + 1) + ' de ' + total),
      colMain(UI.progresso({ etapas: r ? estadosEtapas(R.d, i) : estadosFluxo(R.d, i), atual: i, pct: pct(R.d) }) + status +
        UI.formEtapa({
          n: i + 1,
          total,
          titulo: e.titulo,
          sub: e.sub,
          nErros: Object.keys(R.erros).length,
          voltar: i > 0 || !!r,
          avancar,
          corpo: C.secoesVisiveis(e.secoes, R.d).map(s => C.secao(s, R.d, R.erros)).join('')
        })));
  }
  const irEtapa = i => {
    R.etapa = i;
    R.erros = {};
    salvarR();
    LS.ir('cadastro/' + D.etapas[i].slug);
  };
  // O mesmo componente de progresso serve ao cadastro inicial e ao perfil.
  LS.acao('etapa', el => {
    // Fluxo novo: a barra única leva a qualquer etapa (as duas últimas ficam nas rotas do perfil).
    if (!meu()) {
      const i = +el.dataset.i;
      if (i < N) return irEtapa(i);
      salvarR();
      return LS.ir('perfil/' + D.perfil[i - N].slug);
    }
    if (/^perfil/.test(rotaAtual())) {
      LS.ir('perfil/' + blocosDe(meu())[+el.dataset.i].slug);
      return;
    }
    irEtapa(+el.dataset.i);
  });
  LS.acao('voltar-etapa', () => {
    const rota = rotaAtual();
    if (/^perfil\//.test(rota)) {
      const lista = meu() ? blocosDe(meu()) : D.perfil;
      const i = lista.findIndex(p => 'perfil/' + p.slug === rota);
      if (corrigindoCompleto()) return LS.ir('correcao');
      if (i <= 0 && !meu()) return irEtapa(N - 1);
      LS.ir(i > 0 ? 'perfil/' + lista[i - 1].slug : 'perfil');
      return;
    }
    if (meu()) return LS.ir('correcao');
    if (R.etapa > 0) irEtapa(R.etapa - 1);
  });
  LS.acao('avancar', async () => {
    sincronizar(R.d);
    R.erros = V.etapa(R.etapa, R.d, cnpjUsado);
    // Etapa do responsável: e-mail e WhatsApp não podem repetir em outro cadastro da rede (17/12/2026).
    if (D.etapas[R.etapa].secoes.some(sec => sec.campos.some(campo => campo.id === 'whatsapp')))
      Object.assign(R.erros, LS.sincroniaCadastros?.disponivel() ? await API.verificarContato(R.d, meu()?.id) : API.errosContato(R.d, meu()?.id));
    salvarR();
    if (Object.keys(R.erros).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (meu()) {
      UI.marcarCorrecao(R, R.etapa);
      salvarR();
      return LS.ir('correcao');
    }
    if (R.voltaResumo) {
      R.voltaResumo = false;
      salvarR();
      LS.ir('resumo');
      return;
    }
    if (R.etapa === N - 1) {
      LS.ir('perfil/' + D.perfil[0].slug);
      return;
    }
    // Fim do Cadastro Básico: mensagem padrão + coração do fundador (uma vez), depois a etapa seguinte.
    if (D.etapas[R.etapa].slug === 'basico') return LS.cadastroBasico.boasVindas({ R, salvar: salvarR, papel: 'administradora', depois: () => irEtapa(R.etapa + 1) });
    irEtapa(R.etapa + 1);
  });

  // ---------- resumo e envio ----------
  const blocosResumo = editar => D.etapas.map((e, i) => UI.resumoBloco({
    i,
    total: meu() && !meu().completo ? N : TOTAL,
    titulo: e.titulo,
    d: R.d,
    ok: V.completa(i, R.d, cnpjUsado),
    editar,
    campos: e.secoes.flatMap(s => s.campos).filter(campo => C.visivel(campo, R.d))
  })).join('');
  // Blocos do perfil no resumo: EDITAR usa o índice depois das etapas (N + i).
  const blocosPerfilResumo = editar => D.perfil.map((p, i) => UI.resumoBloco({
    i: N + i,
    total: N + NP,
    titulo: p.titulo,
    d: R.d,
    ok: V.blocoCompleto(i, R.d),
    editar,
    campos: p.secoes.flatMap(sec => sec.campos).filter(campo => C.visivel(campo, R.d))
  })).join('');
  const perfilPronto = d => D.perfil.every((_, i) => V.blocoCompleto(i, d));
  const aceitesHTML = () => C.secao({
    titulo: 'TERMO DE AUTORIZAÇÃO',
    sub: 'Leia e marque a autorização. Ela fica gravada com data, hora e versão.',
    campos: D.aceitesEnvio
  }, R.d, R.errosAceite || {});

  function telaResumo() {
    sincronizar(R.d);
    const pronto = D.etapas.every((_, i) => V.completa(i, R.d, cnpjUsado)) && perfilPronto(R.d) && !Object.keys(V.aceites(R.d)).length;
    const bloqueio = pronto ? '' : ' disabled title="Complete as etapas, o perfil e marque a autorização"';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Resumo'),
      colMain(UI.progresso({ etapas: estadosFluxo(R.d, -1), atual: TOTAL - 1, pct: pct(R.d) }) +
        '<div class="card form"><div class="form-top"><div><h2>Resumo do cadastro</h2>' +
        '<p>Confira tudo. Se precisar, clique em EDITAR no bloco que quer mudar.</p></div><span class="pill">Resumo</span></div>' +
        // Balão padrão com o coração 3D: leva até o botão de envio (pedido do Roberto, 18/12/2026).
        UI.guiaResumo({ botao: 'ENVIAR CADASTRO' }) +
        UI.concluirTopo({ act: 'enviar-cadastro', bloqueio, termos: aceitesHTML() }) +
        blocosResumo(true) + blocosPerfilResumo(true) +
        '<div class="rodape"><span class="salvo">✓ Rascunho salvo automaticamente</span><div class="linha">' +
        '<button class="btn contorno" data-act="rs-editar" data-i="' + (N + NP - 1) + '">← Voltar</button>' +
        '<button class="btn verm grande rs-enviar" data-act="enviar-cadastro"' + bloqueio + '>ENVIAR CADASTRO</button></div></div></div>'));
  }
  LS.acao('rs-editar', el => {
    const i = +el.dataset.i;
    R.voltaResumo = !meu();
    if (i >= N) {
      salvarR();
      LS.ir('perfil/' + D.perfil[i - N].slug);
      return;
    }
    irEtapa(i);
  });
  LS.acao('enviar-cadastro', () => {
    sincronizar(R.d);
    const falta = D.etapas.findIndex((_, i) => !V.completa(i, R.d, cnpjUsado));
    if (falta >= 0) {
      irEtapa(falta);
      return;
    }
    const faltaPerfil = D.perfil.findIndex((_, i) => !V.blocoCompleto(i, R.d));
    if (faltaPerfil >= 0) {
      LS.toast('Complete a etapa ' + (N + faltaPerfil + 1) + ' · ' + D.perfil[faltaPerfil].nome + ' antes de enviar.');
      LS.ir('perfil/' + D.perfil[faltaPerfil].slug);
      return;
    }
    R.errosAceite = V.aceites(R.d);
    if (Object.keys(R.errosAceite).length) {
      salvarR();
      LS.render();
      return;
    }
    const res = API.acoes.enviarCadastro(R.d, sessao().convite || '');
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    gravarSessao({ ...sessao(), reg: res.id, convite: '' });
    R = vazio();
    salvarR();
    const registro = API.obter(res.id);
    UI.abrirAreaCadastro({
      nome: registro.d.nome_completo,
      codigo: registro.id,
      avisoTexto: analiseInicial
    });
  });

  // ---------- acompanhamento e correção ----------
  // Ver cadastro: as etapas e o perfil enviados, só para consulta, e o histórico do protocolo.
  function telaVerCadastro(r, meusDados = false) {
    const etapas = D.etapas.map(e => ({ ...e }));
    const perfil = D.perfil.map(p => ({ titulo: p.titulo, campos: p.secoes.flatMap(sec => sec.campos) }));
    const temPerfil = r.completo || perfil.some(p => p.campos.some(campo => !LS.vazio(r.d[campo.id])));
    const titulo = meusDados ? 'Meus dados' : 'Meu cadastro';
    return pagina(topo(titulo + ' · ' + MOD.nome, 'Início · ' + titulo, meusDados ? 'meus-dados' : 'area'),
      colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor) +
        UI.fichaCadastro({ codigo: r.id, corpo: UI.blocosFicha(temPerfil ? [...etapas, ...perfil] : etapas, r.d) +
          '<h3>Histórico do protocolo</h3>' + historicoHTML(r) })));
  }
  const motivoDe = r => r.recusa?.motivo || r.suspensao?.motivo || r.desligamento?.motivo || '';
  const voltarInicio = r => '<p class="linha"><button class="btn contorno" data-act="ir" data-v="area">' +
    (API.encerrada(r) ? '← Voltar' : '← Área de trabalho') + '</button></p>';
  function telaEncerrada(r) {
    const recusada = r.status === ST.RECUSADA;
    const motivo = motivoDe(r);
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Cadastro encerrado'), UI.espera({
      nome: LS.primeiroNome(r.d.nome_completo),
      codigo: r.id,
      alerta: true,
      etiqueta: recusada ? 'CADASTRO NÃO APROVADO' : 'CADASTRO DESLIGADO',
      titulo: 'Sobre o seu cadastro',
      texto: (recusada ? 'neste momento não conseguimos aprovar o cadastro da administradora na Rede Love Sale.'
        : 'a administradora foi desligada da Rede Love Sale.') + (motivo ? ' Motivo: ' + motivo : ''),
      status: D.STATUS[r.status].txt,
      statusCor: 'cinza',
      avisoTitulo: 'Ficou com dúvida?',
      avisoTexto: 'Fale com o suporte Love Sale. Seus dados continuam guardados.',
      acoesHTML: '<button class="btn contorno" data-act="ir" data-v="acompanhamento">Acompanhar cadastro</button>'
    }));
  }
  function telaAcompanhamento() {
    const r = meu();
    const motivo = motivoDe(r);
    const prazo = r.revalidarEm ? '<p class="mp">Próxima revalidação: <b>' + esc(API.dataBR(r.revalidarEm)) + '</b>.</p>' : '';
    const perfil = r.status === ST.AGUARDANDO_LIBERACAO
      ? '<div class="aviso">Perfil 100% e termos assinados. A ADM confere os 8 documentos e libera a administradora no Diretório.</div>'
      : '';
    return pagina(topo('Cadastro · ' + MOD.nome, 'Início · Acompanhamento', 'acompanhamento'),
      colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, motivo ? 'Motivo: ' + motivo : D.STATUS[r.status].desc) + perfil +
        '<div class="card"><h3>Acompanhamento do cadastro</h3><p class="mp">Protocolo <b>' + esc(r.id) + '</b> · ' + esc(API.nome(r)) +
        ' · aberto em ' + esc(r.criado) + '.</p>' + prazo + historicoHTML(r) + '</div>' + voltarInicio(r)));
  }

  // Correção pedida pela ADM: Tela de Correção Focada do kit (padrão de Advogados, 17/12/2026).
  // Cada etapa (e, no cadastro completo, cada bloco do perfil) tem CORRIGIR; o Reenviar libera depois de salvar uma delas.
  function cfgCorrecao(r) {
    const rodada = r.id + ' · ' + (r.ajuste?.em || r.ajuste?.motivo || '');
    // O rascunho da correção parte dos dados já enviados.
    if (R.reg !== r.id || R.correcao !== rodada) {
      R = { ...vazio(), d: { ...r.d }, reg: r.id, correcao: rodada, salvas: [] };
      salvarR();
    }
    const etapas = D.etapas.map((e, i) => ({ i, titulo: e.titulo, ok: V.completa(i, R.d, cnpjUsado) }));
    const perfil = r.completo ? D.perfil.map((p, k) => ({ i: N + k, titulo: p.titulo, ok: V.blocoCompleto(k, R.d) })) : [];
    return { codigo: r.id, motivo: r.ajuste?.motivo || '', d: R.d, original: r.d, total: N + perfil.length, salvas: R.salvas || [], docs: [], etapas: [...etapas, ...perfil] };
  }
  function telaCorrecao() {
    const r = meu();
    return pagina(topo('Corrigir cadastro', 'Início · Correção solicitada', 'acompanhamento'), colMain(UI.correcaoFocada(cfgCorrecao(r))));
  }
  function telaResumoCorrecao() {
    const r = meu();
    cfgCorrecao(r);
    return pagina(topo('Resumo do cadastro', 'Início · Correção solicitada', 'acompanhamento'),
      colMain(UI.correcaoResumo({ codigo: r.id, blocos: blocosResumo(false) + (r.completo ? blocosPerfilResumo(false) : '') })));
  }
  LS.acao('cf-etapa', el => LS.acoes['rs-editar'](el));
  LS.acao('cf-reenviar', () => {
    const r = meu();
    if (!r || UI.correcaoPendencias(cfgCorrecao(r)).length) return;
    LS.acoes.reenviar();
  });
  LS.acao('reenviar', () => {
    const r = meu();
    LS.confirmar({
      titulo: 'Reenviar cadastro',
      texto: 'Reenviar o cadastro com as informações pedidas para a conferência da equipe Love Sale?',
      sim: 'Reenviar cadastro',
      fn: () => {
        const res = API.acoes.reenviar(r.id, R.d);
        if (!res.ok) {
          LS.toast(res.erro);
          return false;
        }
        R = vazio();
        salvarR();
        LS.ir('enviado');
      }
    });
  });

  // ---------- Tela Perfil da administradora (após AI-06): barra de progresso e blocos 5.1 a 5.6 ----------
  const SITUACAO_BLOCO = {
    completo: ['Completo', 'verde'],
    andamento: ['Em andamento', 'amarelo'],
    nao_iniciado: ['Não iniciado', 'cinza']
  };
  const errosDocs = r => Object.entries(r.docs || {}).filter(([, doc]) => doc.st === 'erro');
  function telaPerfil() {
    const r = meu();
    const d = r.d;
    const lista = blocosDe(r);
    const proximo = primeiroIncompleto(d, lista);
    const percentual = API.percentual(r);
    const estado = p => V.blocoDeCompleto(p, d) ? 'completo'
      : p.secoes.some(sec => sec.campos.some(campo => C.visivel(campo, d) && !LS.vazio(d[campo.id]))) ? 'andamento' : 'nao_iniciado';
    const linhas = lista.map((p, i) => {
      const [txt, cor] = SITUACAO_BLOCO[estado(p)];
      return '<tr>' + UI.cel('<span class="nm">' + esc(p.nome) + '</span>', esc(p.sub)) +
        '<td>' + UI.selo(txt, cor) + '</td>' +
        '<td class="acoes">' + UI.gb({ ico: '✏️', txt: 'Abrir', act: 'admi-perfil-bloco', id: p.slug, prim: i === proximo }) + '</td></tr>';
    }).join('');
    const docs = errosDocs(r);
    const avisoDocs = docs.length
      ? '<div class="aviso">A ADM apontou erro em: ' + esc(docs.map(([chave, doc]) => API.nomeDoc(chave) + ' (' + doc.motivo + ')').join('; ')) +
        '. Troque o arquivo em Documentos e assine de novo.</div>'
      : '';
    const prazo = r.perfilPrazo ? 'Complete até ' + API.dataBR(r.perfilPrazo) + '.' : '';
    return pagina(topo('Perfil · ' + API.nome(r), 'Início · Perfil da administradora', 'area'),
      colMain(UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, prazo) + avisoDocs +
        UI.progresso({ etapas: estadosBlocos(d, proximo, lista), atual: proximo, pct: percentual, legendaAtual: 'próximo bloco' }) +
        '<div class="card form"><div class="form-top"><div><h2>Perfil da administradora · ' + percentual + '%</h2>' +
        '<p>Complete os ' + lista.length + ' blocos. No último, assine os termos para enviar à liberação da ADM.</p></div>' +
        '<button class="btn verm" data-act="admi-perfil-continuar">Continuar de onde parei</button></div>' +
        '<div class="gpad"><div class="gpad-t">BLOCOS DO PERFIL · ' + esc(r.id) + '</div><div class="tabwrap"><table class="gadv"><thead><tr>' +
        '<th>Bloco</th><th>Situação</th><th class="acoes">Ação</th></tr></thead><tbody>' + linhas + '</tbody></table></div></div></div>'));
  }
  LS.acao('admi-perfil-continuar', () => {
    const r = meu();
    const lista = blocosDe(r);
    LS.ir('perfil/' + lista[primeiroIncompleto(r.d, lista)].slug);
  });
  LS.acao('admi-perfil-bloco', el => LS.ir('perfil/' + el.dataset.id));

  function telaBloco(i) {
    const rascunho = perfilNoRascunho();
    const r = rascunho ? null : meu();
    if (r && (!mem.perfil || mem.perfilReg !== r.id)) {
      mem.perfil = { ...r.d };
      mem.perfilReg = r.id;
    }
    const d = r ? mem.perfil : R.d;
    if (!r) sincronizar(R.d);
    if (mem.blocoPerfil !== i) {
      mem.errosPerfil = {};
      mem.blocoPerfil = i;
    }
    const lista = r ? blocosDe(r) : D.perfil;
    const p = lista[i];
    const ultimo = i === lista.length - 1;
    const docs = r && p.slug === 'documentos' ? errosDocs(r) : [];
    const avisoDocs = docs.length
      ? '<div class="aviso">Documentos com erro: ' + esc(docs.map(([chave, doc]) => API.nomeDoc(chave) + ' (' + doc.motivo + ')').join('; ')) + '.</div>'
      : '';
    const avancar = r ? (ultimo ? 'ENVIAR CADASTRO' : 'Salvar e continuar →')
      : corrigindoCompleto() ? 'Salvar e voltar à correção'
      : R.voltaResumo ? 'Salvar e voltar ao resumo' : ultimo ? 'Continuar para o resumo →' : 'Salvar e continuar →';
    // Fluxo novo (sem cadastro enviado): mesma barra e mesma numeração das etapas anteriores.
    const novo = !meu();
    const cabecalho = novo
      ? topo('Cadastro · ' + MOD.nome, 'Início · Cadastro · Etapa ' + (N + i + 1) + ' de ' + TOTAL)
      : topo('Perfil · ' + (r ? API.nome(r) : R.d.nome_fantasia || MOD.nome), 'Início · Perfil · ' + p.nome, 'area');
    const barra = novo
      ? UI.progresso({ etapas: estadosFluxo(d, N + i), atual: N + i, pct: pct(d) })
      : UI.progresso({ etapas: estadosBlocos(d, i, lista), atual: i, pct: V.percentualPerfil(d), legendaAtual: 'preenchendo agora' });
    return pagina(cabecalho,
      colMain(barra +
        avisoDocs +
        UI.formEtapa({
          n: novo ? N + i + 1 : i + 1,
          total: novo ? TOTAL : lista.length,
          titulo: p.titulo,
          sub: p.sub,
          nErros: Object.keys(mem.errosPerfil).length,
          voltar: true,
          avancar,
          actAvancar: 'admi-perfil-avancar',
          corpo: C.secoesVisiveis(p.secoes, d).map(s => C.secao(s, d, mem.errosPerfil)).join('')
        })));
  }
  LS.acao('admi-perfil-avancar', () => {
    const r = perfilNoRascunho() ? null : meu();
    const i = mem.blocoPerfil;
    if (!r) {
      sincronizar(R.d);
      mem.errosPerfil = V.bloco(i, R.d);
      salvarR();
      if (Object.keys(mem.errosPerfil).length) {
        LS.render();
        document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (corrigindoCompleto()) {
        UI.marcarCorrecao(R, N + i);
        salvarR();
        return LS.ir('correcao');
      }
      if (R.voltaResumo || i === NP - 1) {
        R.voltaResumo = false;
        salvarR();
        LS.ir('resumo');
        return;
      }
      LS.ir('perfil/' + D.perfil[i + 1].slug);
      return;
    }
    const lista = blocosDe(r);
    mem.errosPerfil = V.blocoDe(lista[i], mem.perfil);
    API.acoes.salvarPerfil(r.id, mem.perfil);
    if (Object.keys(mem.errosPerfil).length) {
      LS.render();
      document.querySelector('.tem-erro')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (i < lista.length - 1) {
      LS.ir('perfil/' + lista[i + 1].slug);
      return;
    }
    const falta = lista.find(p => !V.blocoDeCompleto(p, mem.perfil));
    if (falta) {
      LS.toast('Complete ' + falta.nome + ' antes de assinar.');
      LS.ir('perfil/' + falta.slug);
      return;
    }
    const res = API.acoes.concluirPerfil(r.id, mem.perfil);
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    mem.perfil = null;
    LS.ir('acompanhamento');
  });

  // ---------- área de trabalho (todos os status abertos) e mensagens ----------
  function telaArea() {
    const r = meu();
    const analise = EM_ANALISE.includes(r.status);
    const ativa = r.status === ST.ATIVA;
    const motivo = motivoDe(r);
    // Aguardando liberação, suspensa, renovação e bloqueada: status com o motivo e o caminho para falar com a equipe.
    const situacao = UI.statusbox(D.STATUS[r.status].txt, D.STATUS[r.status].cor, motivo ? 'Motivo: ' + motivo : D.STATUS[r.status].desc);
    const aviso = analise
      ? UI.cadastroEmAnalise({ codigo: r.id, texto: analiseInicial })
      : !ativa ? situacao
      : statusDe(r) +
        '<div class="aviso">Próxima revalidação do CRECI-J, do CRECI físico e do CNPJ: <b>' + esc(API.dataBR(r.revalidarEm)) + '</b>. ' +
        'Irregularidade suspende a administradora automaticamente.</div>';
    const conteudo = analise
      ? statusDe(r)
      : !ativa ? '<p class="linha">' + UI.botaoSuporte() + '</p>'
      : '<section class="area-secao"><h2 class="area-secao-titulo">Diretório</h2><div class="area-grade rotina">' +
        '<a class="qcard area-card" href="#/diretorio/' + esc(r.id) + '"><span class="area-card-emoji" aria-hidden="true">🏢</span>' +
        '<strong>Ver meu perfil no Diretório</strong><small>Como os corretores veem</small></a></div></section>';
    return pagina(topo('Área de trabalho · ' + MOD.nome, 'Início · Área de trabalho', 'area'), UI.areaTrabalho({
      usuario: LS.primeiroNome(r.d.nome_completo),
      cargo: API.nome(r) + ' | ' + PAPEL,
      aviso,
      conteudo,
      cadastro: r.status === ST.ATIVA ? 'meus-dados' : 'acompanhamento',
      rotulo: r.status === ST.ATIVA ? 'Meus dados' : 'Acompanhar cadastro'
    }));
  }

  function telaMensagens() {
    const r = meu();
    const itens = msgsUsuario(r);
    if (itens.some(m => !m.lida)) API.marcarLidas(m => m.para === 'usuario' && m.reg === r.id);
    return pagina(topo('Minhas mensagens', 'Início · Mensagens', 'mensagens'), '<main class="conteudo">' + UI.mensagens({
      categorias: ['CADASTRO', 'AVISOS'],
      ativa: mem.msgCat,
      itens,
      formatar: true,
      vazioTexto: 'As mensagens da equipe Love Sale aparecem aqui.'
    }) + '</main>');
  }
  LS.acao('voltar', () => LS.ir('area'));
  LS.acao('msg-cat', el => {
    mem.msgCat = el.dataset.v;
    LS.render();
  });

  // ---------- conta do responsável (só hash da senha, via LS.criarApi) ----------
  LS.acao('bv-criar', () => LS.ir('criar-conta'));
  LS.acao('entrar', () => LS.ir('entrar'));
  LS.acao('aceitar-convite', async () => {
    const email = document.getElementById('c_email').value.trim();
    const senha = document.getElementById('c_senha').value;
    const repetida = document.getElementById('c_senha2').value;
    const e = {};
    if (!LS.valido.email(email)) e.c_email = 'Informe um e-mail válido.';
    else if (await API.verificarEmailCadastro(email)) e.c_email = 'Este e-mail já está cadastrado na Rede Love Sale.';
    if (senha.length < 8) e.c_senha = 'A senha precisa ter pelo menos 8 caracteres.';
    if (senha !== repetida) e.c_senha2 = 'As senhas não são iguais.';
    mem.erroConta = e;
    if (Object.keys(e).length) {
      LS.render();
      document.getElementById('c_email').value = email;
      return;
    }
    await API.criarConta(email, senha);
    const convite = conviteDaUrl();
    if (convite) API.acoes.aceitarConvite(convite.id, email);
    gravarSessao({ email, convite: convite ? convite.id : '' });
    const inicio = { email };
    if (convite) {
      inicio.nome_fantasia = convite.d.ind_nome_fantasia;
      inicio.cidade_sede = convite.d.ind_cidade;
    }
    R = { ...vazio(), d: inicio };
    salvarR();
    irEtapa(0);
  });
  LS.acao('login', async () => {
    const email = document.getElementById('l_email').value.trim();
    const senha = document.getElementById('l_senha').value;
    const res = await API.entrar(email, senha);
    if (!res.ok) {
      mem.erroLogin = res.erro;
      LS.render();
      document.getElementById('l_email').value = email;
      return;
    }
    mem.erroLogin = '';
    const reg = API.lista().find(x => String(x.d.email || '').toLowerCase() === email.toLowerCase());
    gravarSessao({ email, reg: reg?.id });
    LS.ir('');
  });
  LS.acao('sair', () => {
    gravarSessao({});
    mem.perfil = null;
    LS.irHome();
  });
  LS.acao('ir', el => LS.ir(el.dataset.v));
  LS.acao('tutorial', () => UI.tutorial({
    subtitulo: MOD.nome + ' · primeira página do módulo',
    secoes: D.TUTORIAL
  }));

  // ---------- ferramentas do protótipo (Preencher essa parte / Reiniciar cadastro) ----------
  const ficticios = {
    ind_nome_fantasia: 'Enseada Administração de Imóveis',
    ind_cidade: 'Santos',
    ind_whatsapp: '(13) 99731-4420',
    ind_obs: 'Atende Gonzaga e Ponta da Praia.',
    nome_completo: 'Camila Rezende Barros',
    whatsapp: '(13) 99812-4471',
    cidade: 'Santos',
    origem: 'Google',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    aceite_termos_rede: true,
    nome_fantasia: 'Enseada Administração de Imóveis',
    razao_social: 'Enseada Administração de Imóveis Ltda',
    creci_j: '31452-J',
    creci_fisico: '187204-F',
    cidade_sede: 'Santos',
    qtd_imoveis: '140',
    tempo_empresa: '9 anos',
    cidades_atuacao: ['Santos', 'São Vicente', 'Guarujá'],
    tipo_operacao: [D.OPERACOES[0]],
    taxa_adm: '8%',
    advogado: 'Sim',
    advogado_explique: 'Advogado parceiro incluído na taxa para ações de despejo.',
    repasse: 'Sim',
    vistoria: 'a) Temos nosso próprio vistoriador',
    valor_vistoria: 'R$ 280,00',
    quem_paga_vistoria: 'Inquilino',
    sede_cep: '11060-001',
    sede_logradouro: 'Avenida Conselheiro Nébias',
    sede_numero: '512, sala 3',
    sede_bairro: 'Boqueirão',
    sede_cidade: 'Santos',
    sede_uf: 'SP',
    telefone_fixo: '(13) 3221-4870',
    site: 'www.enseada-administradora.example.invalid',
    pessoas: '4 a 10',
    servicos: ['Locação residencial', 'Cobrança e repasse de aluguéis', 'Vistoria de entrada e de saída', 'Prestação de contas mensal'],
    qtd_residenciais: '118',
    qtd_comerciais: '22',
    doc_cartao_cnpj: 'cartao-cnpj.pdf',
    doc_contrato_social: 'contrato-social.pdf',
    doc_certidao_creci_j: 'certidao-creci-j.pdf',
    doc_creci_juridico: 'carteira-creci-juridico.jpg',
    doc_comprovante_sede: 'comprovante-sede.pdf',
    doc_creci_fisico: 'carteira-creci-fisico.jpg',
    doc_cpf: 'cpf-responsavel.jpg',
    doc_foto_creci: 'foto-segurando-creci.jpg',
    prazo_resposta: 'Até 24 h',
    estado_civil: 'Casado(a)',
    nacionalidade: 'Brasileira',
    dias_atendimento: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'],
    horario_atendimento: 'das 9h às 18h',
    horarios: 'Seg. a sex. das 9h às 18h; sáb. das 9h às 12h',
    decl_regulares: true,
    decl_sem_processo: true,
    caucao: 'Sim',
    decl_prestacao: true,
    decl_nao_abordar: true,
    decl_decisao: true,
    decl_parceria: true,
    seguro_rc: 'Sim',
    termo_final: true
  };
  const valorUnico = (campo, gerar, usado) => {
    let k = 0;
    let valor = gerar(k);
    while (usado(valor) && k < 500) {
      k++;
      valor = gerar(k);
    }
    return valor;
  };
  function preencherCampos(campos, d) {
    let n = 0;
    for (const campo of campos) {
      if (!C.visivel(campo, d) || C.travado(campo, d) || campo.tipo === 'info') continue;
      if (campo.req === false && !['dias_atendimento', 'horario_atendimento'].includes(campo.id)) continue;
      if (!C.precisaPreencher(campo, d)) continue;
      let valor = ficticios[campo.id];
      if (campo.id === 'cpf') valor = valorUnico(campo, k => API.cpfTeste(552300000 + k), v => API.lista().some(r => LS.dig(r.d.cpf) === LS.dig(v)));
      if (campo.id === 'cnpj') valor = valorUnico(campo, k => API.cnpjTeste(61230000 + k), v => !!API.cnpjUsado(v, sessao().convite || ''));
      if (campo.id === 'whatsapp') valor = API.whatsappTeste();
      if (['nome', 'nome_completo'].includes(campo.id)) valor = C.completarNome(d[campo.id], valor);
      if (['ind_nome_fantasia', 'nome_fantasia'].includes(campo.id)) valor = ficticios[campo.id] + ' ' + String(Date.now()).slice(-4);
      if (valor === undefined) valor = C.valorPadrao(campo, d);
      d[campo.id] = valor;
      n++;
    }
    return n;
  }
  function preencher() {
    const rota = rotaAtual();
    if (rota === 'criar-conta') {
      const valores = [['c_email', 'teste-' + Date.now() + '@example.invalid'], ['c_senha', 'LoveSaleTeste123!'], ['c_senha2', 'LoveSaleTeste123!']];
      valores.forEach(([id, valor]) => {
        const campo = document.getElementById(id);
        if (campo && !campo.value) campo.value = valor;
      });
      LS.toast('Dados fictícios preenchidos. Confira e clique em criar.');
      return;
    }
    if (rota === 'indicar') {
      const n = preencherCampos(D.indicacao.flatMap(s => s.campos), mem.ind);
      mem.errosInd = {};
      LS.render();
      LS.toast(n ? 'Indicação preenchida com dados fictícios.' : 'A indicação já estava preenchida.');
      return;
    }
    if (rota === 'resumo') {
      D.aceitesEnvio.forEach(campo => {
        R.d[campo.id] = true;
      });
      R.errosAceite = {};
      salvarR();
      LS.render();
      return;
    }
    if (/^perfil\//.test(rota) && perfilNoRascunho()) {
      const n = preencherCampos(V.camposPerfil(mem.blocoPerfil), R.d);
      sincronizar(R.d);
      salvarR();
      mem.errosPerfil = {};
      LS.render();
      LS.toast(n ? 'Bloco preenchido com dados fictícios. Confira e avance.' : 'Este bloco já estava preenchido.');
      return;
    }
    if (/^perfil\//.test(rota) && mem.perfil) {
      // Perfil legado: o índice segue a lista com os Dados complementares.
      const n = preencherCampos(blocosDe(meu())[mem.blocoPerfil].secoes.flatMap(sec => sec.campos), mem.perfil);
      API.acoes.salvarPerfil(meu().id, mem.perfil);
      mem.errosPerfil = {};
      LS.render();
      LS.toast(n ? 'Bloco preenchido com dados fictícios. Confira e avance.' : 'Este bloco já estava preenchido.');
      return;
    }
    const n = preencherCampos(V.campos(R.etapa), R.d);
    sincronizar(R.d);
    R.erros = {};
    salvarR();
    LS.render();
    LS.toast(n ? 'Etapa preenchida com dados fictícios. Confira e avance.' : 'Esta etapa já estava preenchida.');
  }

  LS.app = {
    modulo: MOD,
    render(rota) {
      const [id, nome, html] = telaUsuario(rota);
      this._tela = { id, nome };
      return html;
    },
    tela() {
      return this._tela || { id: 'inicio', nome: 'Início' };
    },
    podeReiniciar: () => !!sessao().email || rotaAtual() === 'criar-conta',
    podePreencher: () => {
      const rota = rotaAtual();
      if (rota === 'criar-conta') return true;
      if (rota === 'indicar') return podeIndicar();
      if (!sessao().email) return false;
      const r = meu();
      if (!r) return rota === 'resumo' || /^cadastro\//.test(rota) || /^perfil\//.test(rota) || !rota;
      if (r.status === ST.PERFIL_INCOMPLETO) return /^perfil\//.test(rota);
      return r.status === ST.FALTA_INFO && (/^cadastro\//.test(rota) || (!!r.completo && /^perfil\//.test(rota)));
    },
    preencher,
    reiniciar() {
      const s = sessao();
      gravarSessao({});
      R = vazio();
      salvarR();
      mem.perfil = null;
      LS.ir('');
      if (s.reg) LS.toast('Cadastro reiniciado. O cadastro ' + s.reg + ' continua na visão de administrador.');
    }
  };
  UI.atualizarEspera({ st, meu, mensagens: msgsUsuario, naArea: true });
  document.addEventListener('DOMContentLoaded', LS.render);
})();
