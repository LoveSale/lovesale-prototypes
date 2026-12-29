/* Minha Equipe (PDF v1, 29/12/2026) · peças e telas. Textos em dados.js; regras em lib/api/minha-equipe.js.
   - MinhaEquipe.tabelaEquipe · avisoMaximo · contador: tabela "Minha equipe" do líder (P4) e "Liderados" da ADM (P12).
   - MinhaEquipe.escolha: tabela com uma opção por linha (P2 e P5).
   - MinhaEquipe.lider({ meu, novos, vinculados, quantosNovos }): telas P1 a P4, P6, P7, P9 e P10, ligadas pelo app do líder.
     novos(r) e vinculados(r) devolvem as tabelas do módulo Líderes; quantosNovos(r) é o número do sino.
   - MinhaEquipe.distribuir: grid do que vai ser enviado; Selecionar Corretor (ou Líder) abre um pop-up com o grid de quem pode receber.
   - MinhaEquipe.quadrosCorretor(id): quadros Novo comprador (P8) e Nova captação (P11) da área do corretor.
   Rotas do líder: area-equipe (botões) · equipe/novos · equipe/vinculados · equipe/atencao · equipe/corretores · equipe/cadastro · equipe/minha-equipe ·
   equipe/distribuir-captacao · equipe/nova-captacao · area-distribuir-cliente · distribuir-cliente/compradores. */
window.MinhaEquipe = (() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const C = LS.campos;
  const esc = LS.esc;
  const D = window.MinhaEquipeDados;
  const API = window.ApiMinhaEquipe;

  // ---------- peças ----------
  const tabela = (colunas, linhas, vazio) =>
    '<div class="tabwrap"><table class="gadv"><thead><tr>' +
    colunas.map(c => (c ? '<th>' + esc(c) + '</th>' : '<td class="eq-c-radio"></td>')).join('') +
    '</tr></thead><tbody>' +
    (linhas.length ? linhas.join('') : '<tr><td colspan="' + colunas.length + '"><div class="tc-vazio"><b>' + esc(vazio) + '</b></div></td></tr>') +
    '</tbody></table></div>';
  // itens: [{ id, rotulo, celulas: [html], bloqueado }]. A escolha fica no objeto `marcados`, na chave `nome`.
  const marcados = {};
  const escolha = ({ nome, colunas, itens, vazio }) => {
    if (!itens.some(i => i.id === marcados[nome] && !i.bloqueado)) marcados[nome] = '';
    return tabela(['', ...colunas], itens.map(i => {
      const [primeira, ...resto] = i.celulas;
      const campo = 'eq-' + nome + '-' + i.id;
      return '<tr class="eq-linha"><td class="eq-c-radio"><input type="radio" id="' + esc(campo) + '" name="eq-' + esc(nome) + '" data-eq-escolha="' + esc(nome) + '" value="' + esc(i.id) + '"' +
        (marcados[nome] === i.id ? ' checked' : '') + (i.bloqueado ? ' disabled' : '') + '></td>' +
        '<td><label for="' + esc(campo) + '">' + primeira + '</label></td>' + resto.map(c => '<td>' + c + '</td>').join('') + '</tr>';
    }), vazio);
  };
  document.addEventListener('change', ev => {
    const nome = ev.target.dataset?.eqEscolha;
    if (nome) marcados[nome] = ev.target.value;
  });
  // Clique em qualquer ponto da linha marca a opção.
  document.addEventListener('click', ev => {
    const linha = ev.target.closest?.('.eq-linha');
    if (linha && !ev.target.closest('label, input, button, a')) linha.querySelector('input:not(:disabled)')?.click();
  });

  const COLUNAS_CORRETOR = ['Corretor', 'Cidade', 'Bairros (vendas)', 'Operações'];
  const linhaCorretor = c => ({
    id: c.id,
    celulas: ['<span class="cod">' + esc(c.id) + '</span><small>' + esc(c.nome) + '</small>', esc(c.cidade), UI.pares(c.bairros), esc(c.operacoes)]
  });
  const contador = n => '<div class="eq-contador"><b>' + n + '/' + D.MAXIMO + '</b><span>Quantidade na equipe</span></div>';
  const avisoMaximo = () => '<div class="aviso">' + esc(D.AVISO_MAXIMO) + '</div>';
  const marca = (sim, nome) => (sim ? '<span class="eq-sim" role="img" aria-label="' + esc(nome) + '">✓</span>' : '<span class="eq-nao">—</span>');
  // Folha "Minha equipe" (líder) e "Liderados" (ADM): logo, título, contador, tabela e a faixa do limite.
  const tabelaEquipe = ({ titulo, sub = '', lista, act, vazio }) =>
    '<section class="card eq-folha"><header class="eq-folha-topo"><img src="' + LS.asset('logo-h.png') + '" alt="Love Sale – Rede de Negócios Imobiliários">' +
    '<div><h2>' + esc(titulo) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>' + contador(lista.length) + '</header>' +
    tabela(['Nome', 'Cidade', 'Bairro', 'Venda', 'Locação', 'Ambos', 'Cadastro'], lista.map(c =>
      '<tr><td><span class="eq-pessoa"><span class="av">' + esc(LS.iniciais(c.nome)) + '</span><span class="nm">' + esc(c.nome) + '</span></span></td>' +
      '<td>' + esc(c.cidade) + '</td><td>' + UI.pares(c.bairros) + '</td>' +
      '<td>' + marca(c.operacoes === D.VENDAS, 'Venda') + '</td><td>' + marca(c.operacoes === D.LOCACOES, 'Locação') + '</td><td>' + marca(c.operacoes === D.AMBOS, 'Ambos') + '</td>' +
      '<td>' + UI.gb({ ico: '📂', txt: 'Abrir', act, id: c.id, prim: true }) + '</td></tr>'), vazio) +
    avisoMaximo() + '</section>';
  // eq-voltar: o líder volta uma tela (LS.voltar); na ADM, sobe um nível.
  const rodape = (act = '', txt = '') =>
    '<div class="rodape"><button type="button" class="btn contorno" data-act="eq-voltar">Voltar</button>' +
    (act ? '<button type="button" class="btn azul" data-act="' + act + '">' + esc(txt) + '</button>' : '') + '</div>';
  const emConstrucao = titulo => LS.modal({ titulo, corpo: '<p class="mp">Em construção.</p>', botoes: [{ txt: 'Fechar', cls: 'contorno' }] });
  LS.acao('eq-ver-termo', () => emConstrucao('Responsabilidades dos negócios futuros'));

  const main = html => '<main class="conteudo"><div class="col-main conteudo-centro">' + html + '</div></main>';
  // Tela só com grid: página larga. botoes: 'g-1-botao' ou 'g-3-botoes'.
  const larga = (html, botoes = 'g-1-botao') => '<main class="conteudo pagina-grade ' + botoes + '">' + html + '</main>';
  const cartao = (titulo, corpo, pe = '') => '<section class="card form"><div class="form-top"><h2>' + esc(titulo) + '</h2></div>' + corpo + pe + '</section>';

  // ---------- distribuição: grid do que enviar; o botão da linha abre o pop-up com o grid de quem pode receber ----------
  // cfg: { nome, titulo?, desc, gpadT, coluna, situacao, vazio, enviado, quem, itens(), pessoas(), colunasPessoas, celulasPessoa(p), vazioPessoas, enviar(idItem, idPessoa) }
  // itens(): [{ id, nome, tipo?, cidade, bairros, destino }]; destino preenchido = já enviado. pessoas(): [{ id, nome, … }].
  const COLUNAS_PESSOA = ['Corretor', 'Cidades', 'Bairros', 'Operações'];
  const celulasCorretor = c => [UI.codNome({ cod: c.id, nome: c.nome }), esc(c.cidade), UI.pares(c.bairros), esc(c.operacoes)];
  const celula = html => (html.startsWith('<td') ? html : '<td>' + html + '</td>');
  const distribuir = cfg => {
    const { nome, quem, itens, pessoas, enviado, colunasPessoas = COLUNAS_PESSOA, celulasPessoa = celulasCorretor } = cfg;
    const selecionar = 'Selecionar ' + quem;
    const linha = x => '<tr>' + UI.codNome({ cod: x.id, nome: x.tipo || x.nome }) +
      '<td>' + esc(x.cidade) + '</td><td>' + UI.pares(x.bairros) + '</td>' +
      '<td>' + (x.destino ? UI.selo('Enviado', 'verde') : UI.selo(cfg.situacao)) + '</td><td>' + (x.destino ? '<b>' + esc(x.destino) + '</b>' : '—') + '</td>' +
      '<td class="acoes">' + UI.gb({
        ico: '👤', txt: selecionar, act: 'eq-selecionar-' + nome, id: x.id, aviso: true, motivo: x.destino ? enviado + x.destino + '.' : ''
      }) + '</td></tr>';
    let aberto = '';
    LS.acao('eq-selecionar-' + nome, el => {
      const item = itens().find(x => x.id === el.dataset.id);
      if (!item) return;
      aberto = item.id;
      LS.modal({
        titulo: selecionar + ' · ' + item.nome,
        classe: 'eq-modal-escolha',
        corpo: tabela([...colunasPessoas, 'Ações'], pessoas().map(p => '<tr>' + celulasPessoa(p).map(celula).join('') +
          '<td class="acoes">' + UI.gb({ ico: '✅', txt: 'Selecionar', act: 'eq-escolher-' + nome, id: p.id }) + '</td></tr>'), cfg.vazioPessoas),
        botoes: [{ txt: 'Cancelar', cls: 'contorno' }]
      });
    });
    LS.acao('eq-escolher-' + nome, el => {
      const item = itens().find(x => x.id === aberto);
      const pessoa = pessoas().find(x => x.id === el.dataset.id);
      if (!item || !pessoa) return;
      LS.confirmar({
        titulo: 'Confirmar envio',
        texto: 'Enviar <b>' + esc(item.nome) + '</b> para <b>' + esc(pessoa.nome) + '</b>?',
        sim: 'Enviar',
        cls: 'azul',
        fn: () => {
          const ret = cfg.enviar(item.id, pessoa.id);
          LS.toast(ret.ok ? enviado + pessoa.nome + '.' : ret.erro);
          LS.render();
        }
      });
    });
    return () => UI.grade({
      titulo: cfg.titulo,
      desc: cfg.desc,
      dica: '',
      semBusca: true,
      gpadT: cfg.gpadT,
      colunas: [cfg.coluna, 'Cidades', 'Bairros', 'Situação', quem, 'Ações'],
      linhas: itens().map(linha),
      vazio: cfg.vazio
    });
  };

  // ---------- líder ----------
  function lider({ meu, novos, vinculados, quantosNovos }) {
    const TRILHA = 'Área de Trabalho · Equipe';
    const TRILHA_CLIENTE = 'Área de Trabalho · Distribuir Cliente';
    const rotulo = c => c.id + ' · ' + c.nome;
    const codigo = opcao => String(opcao || '').split(' · ')[0];
    const campoCorretor = { id: 'eq_corretor', l: '1. Selecione o corretor que deseja', tipo: 'select', span: 3, opcoes: [], opcoesDe: () => API.corretores(meu().id).map(rotulo) };
    const campos = [campoCorretor, ...D.CAMPOS, ...D.TERMOS];
    const vazio = () => ({ eq_corretor: '', eq_nome: D.AUTOMATICO, eq_cidade: D.AUTOMATICO, eq_bairros: D.AUTOMATICO });
    // Cadastro aberto. O que não foi salvo fica guardado por corretor até sair da página.
    let F = { corretor: '', d: vazio(), erros: {} };
    let rascunhos = {};
    let dono = '';

    function abrir(corretorId) {
      const c = API.ficha(meu().id, corretorId, { papel: 'lider', id: meu().id });
      if (!c) F = { corretor: '', d: vazio(), erros: {} };
      else F = rascunhos[c.id] = rascunhos[c.id] || { corretor: c.id, d: { ...c.d, eq_corretor: rotulo(c) }, erros: {} };
    }
    const aberta = () => LS.rota() === 'equipe/cadastro';
    // Chamado pelo LS.campos.ligar do app do líder. Devolve true quando o campo é deste cadastro.
    function mudou(id, redesenhar) {
      if (!aberta()) return false;
      delete F.erros[id];
      if (id === 'eq_corretor') abrir(codigo(F.d.eq_corretor));
      if (redesenhar) LS.render();
      return true;
    }

    const carta = (tela, act) => {
      const m = D.MENSAGENS[tela];
      return '<main class="conteudo eq-carta">' +
        LS.mensagemHTML({
          titulo: m.titulo,
          texto: m.texto,
          codigo: m.codigo,
          botao: false,
          tela: true,
          rodape: D.RODAPE(tela),
          acoesHTML: '<button type="button" class="lsm-carta-btn" data-act="ir" data-balao="eq-carta-' + tela.toLowerCase() + '" data-v="' + act + '">👉 ' + esc(m.botao) + '</button>'
        }) + '</main>';
    };
    // Equipe (29/12/2026): só botões; cada um abre a própria tela.
    const telaBotoes = r => '<main class="site area-conteudo">' + UI.areaSecao({
      id: 'eq-botoes',
      titulo: 'Equipe',
      itens: D.BOTOES.map(b => ['', b.txt, b.ico, b.act === 'eq-novos' ? quantosNovos(r) : 0, { act: b.act, sub: b.sub }])
    }) + '</main>';

    const telaCorretores = r => larga(cartao('Selecione um corretor', escolha({
      nome: 'corretor',
      colunas: COLUNAS_CORRETOR,
      itens: API.corretores(r.id).map(linhaCorretor),
      vazio: 'Você ainda não tem corretores. A ADM encaminha os corretores aprovados da sua região.'
    }), rodape('eq-abrir-cadastro', 'Abrir cadastro')));

    function telaCadastro(r) {
      const trava = F.corretor ? API.motivoInclusao(r.id, F.corretor) : '';
      const nErros = Object.keys(F.erros).length;
      return main('<div class="eq-cadastro">' +
        cartao('Cadastro do corretor',
          (trava ? '<div class="errbox" role="alert">' + esc(trava) + '</div>' : '') +
          (nErros ? '<div class="erro-geral" role="alert">Faltam ' + nErros + (nErros === 1 ? ' item' : ' itens') + ' neste cadastro. Veja os campos em vermelho.</div>' : '') +
          C.secao({ titulo: 'CADASTRO', campos: [campoCorretor, ...D.CAMPOS] }, F.d, F.erros) +
          C.secao({ titulo: 'TERMOS', campos: D.TERMOS }, F.d, F.erros),
          rodape('eq-salvar', 'Salvar')) + '</div>');
    }
    const telaEquipe = r => larga(tabelaEquipe({
      titulo: 'MINHA EQUIPE', lista: API.equipe(r.id), act: 'eq-editar', vazio: 'Nenhum corretor cadastrado na sua equipe.'
    }) + rodape());

    // P7 (Distribuir Cliente) e P10 (Equipe): o que a ADM enviou, com Selecionar Corretor em cada linha.
    const paraCorretor = {
      quem: 'Corretor',
      pessoas: () => API.paraDistribuir(meu().id),
      vazioPessoas: 'Cadastre os corretores da sua equipe para distribuir.'
    };
    const gradeCompradores = distribuir({
      ...paraCorretor,
      nome: 'comprador',
      desc: 'Compradores enviados pela ADM. Escolha o corretor da sua equipe que vai atender cada comprador.',
      gpadT: 'COMPRADORES',
      coluna: 'Comprador',
      situacao: 'Novo',
      enviado: 'Enviado para ',
      vazio: 'Nenhum comprador enviado pela ADM.',
      itens: () => API.compradores(meu().id),
      enviar: (item, corretor) => API.acoes.distribuirComprador(meu().id, item, corretor)
    });
    const gradeCaptacoes = distribuir({
      ...paraCorretor,
      nome: 'captacao',
      desc: 'Captações enviadas pela ADM. Escolha o corretor da sua equipe que vai ficar com cada imóvel.',
      gpadT: 'CAPTAÇÕES',
      coluna: 'Captação',
      situacao: 'Nova',
      enviado: 'Enviada para ',
      vazio: 'Nenhuma captação enviada pela ADM.',
      itens: () => API.captacoes(meu().id),
      enviar: (item, corretor) => API.acoes.distribuirCaptacao(meu().id, item, corretor)
    });

    const TELAS = {
      'area-equipe': ['Equipe', TRILHA, telaBotoes],
      'equipe/novos': ['Novos corretores', TRILHA + ' · Novos corretores', r => larga(novos(r), 'g-3-botoes')],
      'equipe/vinculados': ['Corretores vinculados', TRILHA + ' · Corretores vinculados', r => larga(vinculados(r))],
      'equipe/atencao': ['Cadastro do corretor', TRILHA + ' · Cadastro do corretor', () => carta('P1', 'equipe/corretores')],
      'equipe/corretores': ['Cadastro do corretor', TRILHA + ' · Cadastro do corretor', telaCorretores],
      'equipe/cadastro': ['Cadastro do corretor', TRILHA + ' · Cadastro do corretor', telaCadastro],
      'equipe/minha-equipe': ['Minha equipe', TRILHA + ' · Minha equipe', telaEquipe],
      'area-distribuir-cliente': ['Distribuir Cliente', TRILHA_CLIENTE, () => carta('P6', 'distribuir-cliente/compradores')],
      'distribuir-cliente/compradores': ['Novo comprador', TRILHA_CLIENTE + ' · Novo comprador', () => larga(gradeCompradores())],
      'equipe/distribuir-captacao': ['Distribuir captação', TRILHA + ' · Distribuir captação', () => carta('P9', 'equipe/nova-captacao')],
      'equipe/nova-captacao': ['Nova captação', TRILHA + ' · Nova captação', () => larga(gradeCaptacoes())]
    };
    // { id, titulo, trilha, html } da tela, ou null quando a rota não é de Minha Equipe.
    function tela(rota, r) {
      if (!Object.hasOwn(TELAS, rota)) return null;
      if (dono !== r.id) {
        dono = r.id;
        rascunhos = {};
        abrir('');
      }
      const [titulo, trilha, html] = TELAS[rota];
      return { id: rota.replace('/', '-'), titulo, trilha, html: html(r) };
    }

    // ---------- ações ----------
    // Mensagens P1, P6 e P9: o Voltar pula. Cadastro salvo: o Voltar vai para Equipe, sem reabrir a escolha nem o formulário.
    const MENSAGENS_TELA = ['equipe/atencao', 'area-distribuir-cliente', 'equipe/distribuir-captacao'];
    const CADASTRO_TELAS = ['equipe/corretores', 'equipe/cadastro'];
    LS.telasDePassagem.push(rota => MENSAGENS_TELA.includes(rota));
    LS.acao('eq-voltar', () => LS.voltar());
    const abrirCadastro = id => {
      abrir(id);
      LS.ir('equipe/cadastro');
    };
    LS.acao('eq-abrir-cadastro', () => (marcados.corretor ? abrirCadastro(marcados.corretor) : LS.toast('Selecione um corretor.')));
    LS.acao('eq-editar', el => abrirCadastro(el.dataset.id));
    LS.acao('eq-novos', () => LS.ir('equipe/novos'));
    LS.acao('eq-vinculados', () => LS.ir('equipe/vinculados'));
    LS.acao('eq-abrir-corretor', () => LS.ir('equipe/atencao'));
    LS.acao('eq-comissao', () => emConstrucao('Regras de comissão'));
    LS.acao('eq-minha-equipe', () => LS.ir('equipe/minha-equipe'));
    LS.acao('eq-distribuir-captacao', () => LS.ir('equipe/distribuir-captacao'));
    LS.acao('eq-salvar', () => {
      if (!F.corretor) {
        F.erros = { eq_corretor: 'Selecione o corretor.' };
        LS.render();
        return LS.toast('Selecione o corretor.');
      }
      const ret = API.acoes.salvar(meu().id, F.corretor, F.d);
      if (!ret.ok) {
        F.erros = ret.erros || {};
        LS.render();
        document.querySelector('.eq-cadastro .tem-erro')?.scrollIntoView({ block: 'center' });
        return LS.toast(ret.erro);
      }
      delete rascunhos[F.corretor];
      LS.toast(ret.novo ? 'Corretor incluído na sua equipe.' : 'Cadastro salvo.');
      LS.concluirTelas(rota => CADASTRO_TELAS.includes(rota));
      LS.ir('equipe/minha-equipe');
    });

    // Botão Preencher (testes): completa só o que está vazio. Sem corretor escolhido, usa o primeiro que ainda não está na equipe.
    function preencher() {
      if (!F.corretor) {
        const lista = API.corretores(meu().id);
        abrir((lista.find(c => !c.naEquipe) || lista[0])?.id);
      }
      for (const [id, valor] of Object.entries(D.PREENCHER)) if (!F.d[id] && valor) F.d[id] = valor;
      F.erros = {};
      LS.render();
      LS.toast(F.corretor ? 'Campos vazios preenchidos com dados fictícios. Confira antes de salvar.' : 'Você ainda não tem corretores.');
    }

    return { campos, aberta, mudou, tela, preencher, dados: () => F.d };
  }

  // ---------- quadros da área do corretor (P8 e P11) ----------
  const quadro = (titulo, sub, coluna, situacao, lista, vazio) =>
    '<section class="card eq-quadro"><h2>' + esc(titulo) + '</h2><p>' + esc(sub) + '</p>' +
    tabela([coluna, 'Situação'], lista.map(x => '<tr><td><b>' + esc(x.nome) + '</b><small>' + esc(x.id) + '</small></td><td>' + UI.selo(situacao) + '</td></tr>'), vazio) + '</section>';
  const quadrosCorretor = id =>
    '<div class="eq-quadros">' +
    quadro('Novo comprador', 'Enviado pelo seu líder para você trabalhar.', 'Comprador', 'Novo', API.compradoresNovos(id), 'Nenhum comprador novo.') +
    quadro('Nova captação', 'Enviada pelo seu líder para você trabalhar.', 'Captação', 'Nova', API.captacoesNovas(id), 'Nenhuma captação nova.') +
    '</div>';

  return Object.freeze({ escolha, escolhido: nome => marcados[nome], escolher: (nome, id) => (marcados[nome] = id), tabelaEquipe, distribuir, larga, rodape, emConstrucao, lider, quadrosCorretor });
})();
