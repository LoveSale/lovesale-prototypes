/* Minha Equipe (PDF v1, 29/12/2026) · peças e telas. Textos em dados.js; regras em lib/api/minha-equipe.js.
   - MinhaEquipe.tabelaEquipe · avisoMaximo · contador: tabela "Minha equipe" do líder (P4) e "Liderados" da ADM (P12).
   - MinhaEquipe.escolha: tabela com uma opção por linha (P2 e P5).
   - MinhaEquipe.lider({ meu }): telas P1 a P4, P6, P7, P9 e P10, ligadas pelo app do líder.
   - MinhaEquipe.distribuir: grid do que vai ser enviado; Selecionar Corretor (ou Líder) abre um pop-up com o grid de quem pode receber.
   - MinhaEquipe.quadrosCorretor(id): quadros Novo comprador (P8) e Nova captação (P11) da área do corretor.
   Rotas do líder: area-equipe (coluna de botões e cadastro do corretor) · equipe/atencao · equipe/corretores · equipe/cadastro · equipe/minha-equipe ·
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
  const contador = ({ ocupadas, maximo }) => '<div class="eq-contador"><b>' + ocupadas + '/' + maximo + '</b><span>Quantidade na equipe</span></div>';
  // Vaga guardada: explica por que o contador é maior que a tabela.
  const avisoGuardadas = n => (n ? '<div class="aviso">' + (n === 1 ? '1 vaga está guardada para um corretor que está' : n + ' vagas estão guardadas para corretores que estão') + ' completando ou corrigindo o cadastro.</div>' : '');
  const avisoMaximo = maximo => '<div class="aviso">' + esc(D.AVISO_MAXIMO(maximo)) + '</div>';
  const marca = (sim, nome) => (sim ? '<span class="eq-sim" role="img" aria-label="' + esc(nome) + '">✓</span>' : '<span class="eq-nao">—</span>');
  // Folha "Minha equipe" (líder) e "Liderados" (ADM): contador, tabela e a faixa do limite.
  // Sem titulo (a barra do alto já mostra o nome da tela), saem também o logo e o sub: fica só o contador.
  // vagas: API.vagas(liderId). convite (opcional, líder): botão Convidar corretor ao lado do contador. remover (opcional, líder): ação do botão Remover.
  // designados(id) (opcional, líder): põe as colunas Captações e Compradores; o número abre o pop-up com a lista.
  const quantidade = (lista, act, id, nome) => (lista.length
    ? '<button type="button" class="eq-qtd" data-act="' + act + '" data-id="' + esc(id) + '" aria-label="' + esc(nome + ': ' + lista.length + '. Ver lista') + '">' + lista.length + '</button>'
    : '<span class="eq-qtd zero">0</span>');
  const situacao = c => (c.ativo ? '' : UI.selo(window.CorretoresDados.ST[c.status].txt, window.CorretoresDados.ST[c.status].cor)) + (c.cadastrado ? '' : UI.selo('CADASTRO A FAZER'));
  const tabelaEquipe = ({ titulo = '', sub = '', lista, vagas, convite = '', act, remover = '', vazio, designados = null }) =>
    '<section class="card eq-folha"><header class="eq-folha-topo' + (titulo ? '' : ' so-contador') + '">' +
    (titulo
      ? '<img src="' + LS.asset('logo-h.png') + '" alt="Love Sale – Rede de Negócios Imobiliários"><div><h2>' + esc(titulo) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>'
      : '') +
    convite + contador(vagas) + '</header>' + avisoGuardadas(vagas.guardadas) +
    tabela(['Nome', 'Cidade', 'Bairro', 'Venda', 'Locação', 'Ambos', ...(designados ? ['Captações', 'Compradores'] : []), remover ? 'Ações' : 'Cadastro'], lista.map(c => {
      const dele = designados?.(c.id);
      return '<tr><td><span class="eq-pessoa"><span class="av">' + esc(LS.iniciais(c.nome)) + '</span><span><span class="nm">' + esc(c.nome) + '</span>' + situacao(c) + '</span></span></td>' +
      '<td>' + esc(c.cidade) + '</td><td>' + UI.pares(c.bairros) + '</td>' +
      '<td>' + marca(c.operacoes === D.VENDAS, 'Venda') + '</td><td>' + marca(c.operacoes === D.LOCACOES, 'Locação') + '</td><td>' + marca(c.operacoes === D.AMBOS, 'Ambos') + '</td>' +
      (dele ? '<td>' + quantidade(dele.captacoes, 'eq-ver-captacoes', c.id, 'Captações') + '</td><td>' + quantidade(dele.compradores, 'eq-ver-compradores', c.id, 'Compradores') + '</td>' : '') +
      '<td' + (remover ? ' class="acoes"' : '') + '>' + UI.gb({ ico: '📂', txt: 'Abrir', act, id: c.id, prim: true }) + (remover ? UI.gb({ ico: '❌', txt: 'Remover', act: remover, id: c.id }) : '') + '</td></tr>';
    }), vazio) +
    avisoMaximo(vagas.maximo) + '</section>';
  // eq-voltar: o líder volta uma tela (LS.voltar); na ADM, sobe um nível.
  const rodape = (act = '', txt = '') =>
    '<div class="rodape"><button type="button" class="btn contorno" data-act="eq-voltar">Voltar</button>' +
    (act ? '<button type="button" class="btn azul" data-act="' + act + '">' + esc(txt) + '</button>' : '') + '</div>';
  const emConstrucao = titulo => LS.modal({ titulo, corpo: '<p class="mp">Em construção.</p>', botoes: [{ txt: 'Fechar', cls: 'contorno' }] });
  // Pop-up com um campo de texto obrigatório. linhas e letras: limite do campo. fn(texto) devolve { ok, erro }; com erro, o pop-up continua aberto.
  const pedirTexto = ({ titulo, texto, rotulo, linhas, letras, sim, cls = 'azul', fn }) => LS.modal({
    titulo,
    corpo: texto + '<label class="campo"><div class="rot">' + esc(rotulo) + ' <span class="ast">*</span></div><textarea class="inp" id="eq-texto" rows="' + linhas + '" maxlength="' + letras + '"></textarea>' +
      '<div class="erro" id="eq-texto-erro" role="alert"></div></label>',
    botoes: [{ txt: 'Cancelar', cls: 'contorno' }, {
      txt: sim,
      cls,
      fn: caixa => {
        const ret = fn(caixa.querySelector('#eq-texto').value);
        if (ret.ok) return true;
        caixa.querySelector('#eq-texto-erro').textContent = ret.erro;
        caixa.querySelector('.campo').classList.add('tem-erro');
        return false;
      }
    }]
  });
  LS.acao('eq-ver-termo', () => emConstrucao('Responsabilidades dos negócios futuros'));

  // Tela só com grid: página larga. botoes: 'g-1-botao', 'g-2-botoes' ou 'g-3-botoes'.
  const larga = (html, botoes = 'g-1-botao') => '<main class="conteudo pagina-grade ' + botoes + '">' + html + '</main>';
  const cartao = (titulo, corpo, pe = '') => '<section class="card form"><div class="form-top"><h2>' + esc(titulo) + '</h2></div>' + corpo + pe + '</section>';

  // ---------- distribuição: grid do que enviar; o botão da linha abre o pop-up com o grid de quem pode receber ----------
  // cfg: { nome, titulo?, desc?, gpadT, coluna, situacao, vazio, enviado, quem, itens(), pessoas(), colunasPessoas, celulasPessoa(p), vazioPessoas, enviar(idItem, idPessoa), cancelar?(idItem) }
  // cancelar: põe o botão Cancelar na linha do que já foi enviado, para desfazer o envio.
  // itens(): [{ id, nome, tipo?, cidade, bairros, destino }]; destino preenchido = já enviado. pessoas(): [{ id, nome, … }].
  const COLUNAS_PESSOA = ['Corretor', 'Cidades', 'Bairros', 'Operações'];
  const celulasCorretor = c => [UI.codNome({ cod: c.id, nome: c.nome }), esc(c.cidade), UI.pares(c.bairros), esc(c.operacoes)];
  const celula = html => (html.startsWith('<td') ? html : '<td>' + html + '</td>');
  const distribuir = cfg => {
    const { nome, quem, itens, pessoas, enviado, colunasPessoas = COLUNAS_PESSOA, celulasPessoa = celulasCorretor } = cfg;
    const selecionar = 'Selecionar ' + quem;
    const feito = enviado.split(' ')[0];
    const linha = x => '<tr>' + UI.codNome({ cod: x.id, nome: x.tipo || x.nome }) +
      '<td>' + esc(x.cidade) + '</td><td>' + UI.pares(x.bairros) + '</td>' +
      '<td>' + (x.destino ? UI.selo(feito, 'azul') : UI.selo(cfg.situacao)) + '</td><td>' + (x.destino ? '<b>' + esc(x.destino) + '</b>' : '—') + '</td>' +
      '<td class="acoes">' + UI.gb({
        ico: '👤', txt: selecionar, act: 'eq-selecionar-' + nome, id: x.id, aviso: true, motivo: x.destino ? enviado + x.destino + '.' : ''
      }) + (cfg.cancelar && x.destino ? UI.gb({ ico: '❌', txt: 'Cancelar', act: 'eq-cancelar-' + nome, id: x.id }) : '') + '</td></tr>';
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
    if (cfg.cancelar) LS.acao('eq-cancelar-' + nome, el => {
      const item = itens().find(x => x.id === el.dataset.id);
      if (!item?.destino) return;
      LS.modal({
        titulo: 'Cancelar envio',
        corpo: '<p class="mp">Cancelar o envio de <b>' + esc(item.nome) + '</b> para <b>' + esc(item.destino) + '</b>?</p>' +
          '<p class="mp">O item sai da área do corretor e volta para você como <b>' + esc(cfg.situacao) + '</b>.</p>',
        botoes: [
          { txt: 'Voltar', cls: 'contorno' },
          {
            txt: 'Cancelar envio',
            cls: 'verm',
            fn: () => {
              const ret = cfg.cancelar(item.id);
              LS.toast(ret.ok ? 'Envio cancelado.' : ret.erro);
              LS.render();
            }
          }
        ]
      });
    });
    return () => UI.grade({
      titulo: cfg.titulo,
      desc: cfg.desc || '',
      dica: '',
      semBusca: true,
      gpadT: cfg.gpadT,
      colunas: [cfg.coluna, 'Cidades', 'Bairros', 'Situação', quem, 'Ações'],
      linhas: itens().map(linha),
      vazio: cfg.vazio
    });
  };

  // ---------- líder ----------
  function lider({ meu }) {
    const TRILHA = 'Área de Trabalho · Equipe';
    const TRILHA_CADASTRO = TRILHA + ' · Cadastro';
    const TRILHA_CLIENTE = TRILHA + ' · Distribuir cliente';
    const ROTAS_CADASTRO = ['area-equipe', 'equipe/cadastro'];
    const rotulo = c => c.id + ' · ' + c.nome;
    const codigo = opcao => String(opcao || '').split(' · ')[0];
    const campoCorretor = { id: 'eq_corretor', l: '1. Selecione o corretor que deseja', tipo: 'select', span: 3, opcoes: [], opcoesDe: () => API.equipe(meu().id).map(rotulo) };
    const campos = [campoCorretor, ...D.CAMPOS, ...D.TERMOS];
    const vazio = () => ({ eq_corretor: '', eq_nome: D.AUTOMATICO, eq_cidade: D.AUTOMATICO, eq_bairros: D.AUTOMATICO });
    // Bolinha aberta: 0 é o cadastro da equipe; as outras são as etapas do cadastro do corretor, só para consulta.
    let etapa = 0;
    // Cadastro aberto. O que não foi salvo fica guardado por corretor até sair da página.
    let F = { corretor: '', d: vazio(), erros: {} };
    let rascunhos = {};
    let dono = '';
    let rotaAnterior = '';
    window.addEventListener('ls:render', () => {
      const entrou = LS.rota() !== rotaAnterior;
      rotaAnterior = LS.rota();
      if (entrou && rotaAnterior === 'equipe/minha-equipe' && document.querySelector('.eq-folha')) avisarCompleta();
    });

    function abrir(corretorId) {
      etapa = 0;
      const c = API.ficha(meu().id, corretorId, { papel: 'lider', id: meu().id });
      if (!c) F = { corretor: '', d: vazio(), erros: {} };
      else F = rascunhos[c.id] = rascunhos[c.id] || { corretor: c.id, d: { ...c.d, eq_corretor: rotulo(c) }, erros: {} };
    }
    const aberta = () => ROTAS_CADASTRO.includes(LS.rota());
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
    // Coluna da esquerda da tela Equipe, como no PDF: botões com balão, sem o "?".
    const coluna = '<aside class="tm-lado" aria-label="Equipe">' + D.BOTOES.map(b =>
      '<button type="button" class="tm-lado-bt" data-act="' + b.act + '"><span class="tm-lado-ico" aria-hidden="true">' + b.ico + '</span><b>' + esc(b.txt) + '</b></button>').join('') + '</aside>';

    const telaCorretores = r => larga(cartao('Selecione um corretor', escolha({
      nome: 'corretor',
      colunas: COLUNAS_CORRETOR,
      itens: API.equipe(r.id).map(linhaCorretor),
      vazio: 'Você ainda não tem corretores. A ADM coloca na sua equipe os corretores aprovados da sua região.'
    }), rodape('eq-abrir-cadastro', 'Abrir cadastro')));

    function bolinhas(etapas) {
      const msg = 'Selecione o corretor para consultar esta etapa.';
      return UI.progresso({
        semBarra: true,
        legenda: false,
        act: 'eq-etapa',
        atual: etapa,
        etapas: [{ nome: 'Equipe', estado: etapa ? '' : 'atual' }, ...API.etapasConsulta().map((e, i) => ({
          nome: e.nome,
          msg,
          estado: !etapas ? 'bloq' : etapa === i + 1 ? 'atual' : etapas[i].ok ? 'ok' : ''
        }))]
      });
    }
    // Etapa do cadastro que o corretor preencheu: só leitura.
    function telaConsulta(etapas) {
      const e = etapas[etapa - 1];
      const ultima = etapa === etapas.length;
      return cartao(F.d.eq_corretor,
        '<p class="mp">Dados que o corretor preencheu no cadastro dele. Somente consulta.</p>' +
        UI.resumoBloco({ i: etapa, total: etapas.length + 1, titulo: e.titulo, campos: e.campos, d: e.d, ok: e.ok, editar: false }),
        '<div class="rodape"><button type="button" class="btn contorno" data-act="eq-voltar">Voltar</button>' +
        '<button type="button" class="btn azul" data-act="eq-etapa" data-i="' + (ultima ? 0 : etapa + 1) + '">' + (ultima ? 'Cadastro da equipe' : 'Próxima etapa') + '</button></div>');
    }
    function telaCadastro(r) {
      const etapas = F.corretor ? API.cadastroCorretor(r.id, F.corretor) : null;
      if (!etapas) etapa = 0;
      const topo = '<main class="conteudo"><div class="tm-layout">' + coluna + '<div class="eq-cadastro">' + bolinhas(etapas);
      if (etapa) return topo + telaConsulta(etapas) + '</div></div></main>';
      const nErros = Object.keys(F.erros).length;
      return topo +
        cartao('Cadastro do corretor',
          (nErros ? '<div class="erro-geral" role="alert">Faltam ' + nErros + (nErros === 1 ? ' item' : ' itens') + ' neste cadastro. Veja os campos em vermelho.</div>' : '') +
          C.secao({ titulo: 'CADASTRO', campos: [campoCorretor, ...D.CAMPOS] }, F.d, F.erros) +
          C.secao({ titulo: 'TERMOS', campos: D.TERMOS }, F.d, F.erros),
          rodape('eq-salvar', 'Salvar')) + '</div></div></main>';
    }
    // Convidar: em construção até o gestor decidir como serão os convites.
    const BOTAO_CONVIDAR = '<button type="button" class="btn azul" data-act="eq-convidar">🔗 Convidar corretor</button>';
    LS.acao('eq-convidar', () => emConstrucao('Convidar corretor'));
    LS.acao('eq-remover', el => {
      const lid = meu().id;
      const c = API.equipe(lid).find(x => x.id === el.dataset.id);
      if (!c) return;
      const { compradores, captacoes } = API.designados(lid)(c.id);
      pedirTexto({
        titulo: 'Remover da equipe',
        texto: '<p class="mp">Remover <b>' + esc(c.nome) + '</b> da sua equipe? A ADM recebe o motivo e escolhe a nova liderança.</p>' +
          (compradores.length || captacoes.length ? '<p class="mp">Voltam para você: <b>' + compradores.length + '</b> comprador(es) e <b>' + captacoes.length + '</b> captação(ões).</p>' : ''),
        rotulo: 'Motivo da remoção (até 3 linhas)',
        ...window.ApiCorretores.LIMITE_MOTIVO,
        sim: 'Remover',
        cls: 'verm',
        fn: motivo => {
          const ret = API.acoes.remover(lid, c.id, motivo);
          if (!ret.ok) return ret;
          delete rascunhos[c.id];
          LS.render();
          LS.toast(c.nome + ' saiu da sua equipe. A ADM foi avisada.');
          return ret;
        }
      });
    });
    // Equipe completa: a mensagem abre toda vez que o líder entra em Minha equipe.
    function avisarCompleta() {
      const lid = meu().id;
      if (!API.completa(lid)) return;
      LS.modal({
        ...LS.popup('equipe-completa', { maximo: String(API.vagas(lid).maximo) }),
        botoes: [{ txt: 'Fechar', cls: 'contorno' }, {
          txt: 'Falar com o gestor',
          cls: 'azul',
          fn: () => {
            falarComGestor(lid);
            return false;
          }
        }]
      });
    }
    function falarComGestor(lid) {
      if (API.pedidoAberto(lid)) {
        return LS.modal({ titulo: 'Falar com o gestor', corpo: '<p class="mp">A sua mensagem já está com o gestor. A resposta chega em Suporte, em Meus pedidos.</p>', botoes: [{ txt: 'Fechar', cls: 'contorno' }] });
      }
      pedirTexto({
        titulo: 'Falar com o gestor',
        texto: '<p class="mp">A sua mensagem chega na ADM, que pode aumentar o tamanho da sua equipe.</p>',
        rotulo: 'Mensagem (até 5 linhas)',
        ...D.LIMITE_PEDIDO,
        sim: 'Enviar',
        fn: texto => {
          const ret = API.acoes.pedirAumento(lid, texto);
          if (ret.ok) LS.toast('Mensagem enviada ao gestor. A resposta chega em Suporte, em Meus pedidos.');
          return ret;
        }
      });
    }
    const telaEquipe = r => larga(tabelaEquipe({
      lista: API.equipe(r.id), vagas: API.vagas(r.id), convite: BOTAO_CONVIDAR, act: 'eq-editar', remover: 'eq-remover', designados: API.designados(r.id), vazio: 'Nenhum corretor na sua equipe.'
    }) + rodape(), 'g-2-botoes');

    // P7 (Distribuir cliente) e P10 (Distribuir captação): o que a ADM enviou, com Selecionar Corretor em cada linha.
    const paraCorretor = {
      quem: 'Corretor',
      pessoas: () => API.paraDistribuir(meu().id),
      vazioPessoas: 'Nenhum corretor ativo na sua equipe.'
    };
    const gradeCompradores = distribuir({
      ...paraCorretor,
      nome: 'comprador',
      gpadT: 'COMPRADORES',
      coluna: 'Comprador',
      situacao: 'Novo',
      enviado: 'Enviado para ',
      vazio: 'Nenhum comprador enviado pela ADM.',
      itens: () => API.compradores(meu().id),
      enviar: (item, corretor) => API.acoes.distribuirComprador(meu().id, item, corretor),
      cancelar: item => API.acoes.cancelarComprador(meu().id, item)
    });
    const gradeCaptacoes = distribuir({
      ...paraCorretor,
      nome: 'captacao',
      gpadT: 'CAPTAÇÕES',
      coluna: 'Captação',
      situacao: 'Nova',
      enviado: 'Enviada para ',
      vazio: 'Nenhuma captação enviada pela ADM.',
      itens: () => API.captacoes(meu().id),
      enviar: (item, corretor) => API.acoes.distribuirCaptacao(meu().id, item, corretor),
      cancelar: item => API.acoes.cancelarCaptacao(meu().id, item)
    });

    const TELAS = {
      'area-equipe': ['Cadastro da equipe', TRILHA_CADASTRO, telaCadastro],
      'equipe/atencao': ['Cadastro do corretor', TRILHA + ' · Cadastro do corretor', () => carta('P1', 'equipe/corretores')],
      'equipe/corretores': ['Cadastro do corretor', TRILHA + ' · Cadastro do corretor', telaCorretores],
      'equipe/cadastro': ['Cadastro da equipe', TRILHA_CADASTRO, telaCadastro],
      'equipe/minha-equipe': ['Minha equipe', TRILHA + ' · Minha equipe', telaEquipe],
      'area-distribuir-cliente': ['Distribuir cliente', TRILHA_CLIENTE, () => carta('P6', 'distribuir-cliente/compradores')],
      'distribuir-cliente/compradores': ['Novo comprador', TRILHA_CLIENTE + ' · Novo comprador', () => larga(gradeCompradores(), 'g-2-botoes')],
      'equipe/distribuir-captacao': ['Distribuir captação', TRILHA + ' · Distribuir captação', () => carta('P9', 'equipe/nova-captacao')],
      'equipe/nova-captacao': ['Nova captação', TRILHA + ' · Nova captação', () => larga(gradeCaptacoes(), 'g-2-botoes')]
    };
    // { id, titulo, trilha, html } da tela, ou null quando a rota não é de Minha Equipe.
    function tela(rota, r) {
      if (!Object.hasOwn(TELAS, rota)) return null;
      if (dono !== r.id) {
        dono = r.id;
        rascunhos = {};
        abrir('');
      }
      // Entrar em Equipe mostra o cadastro em branco. O que foi escrito continua guardado por corretor.
      if (rota === 'area-equipe' && rotaAnterior !== rota) abrir('');
      const [titulo, trilha, html] = TELAS[rota];
      return { id: rota.replace('/', '-'), titulo, trilha, html: html(r) };
    }

    // ---------- ações ----------
    // Mensagens P1, P6 e P9: o Voltar pula. Cadastro salvo: o Voltar vai para Equipe, sem reabrir a escolha nem o formulário.
    const MENSAGENS_TELA = ['equipe/atencao', 'area-distribuir-cliente', 'equipe/distribuir-captacao'];
    const CADASTRO_TELAS = ['equipe/corretores', 'equipe/cadastro'];
    LS.telasDePassagem.push(rota => MENSAGENS_TELA.includes(rota));
    LS.acao('eq-voltar', () => LS.voltar());
    // Numa etapa de consulta, o Voltar leva primeiro ao cadastro da equipe.
    const irEtapa = n => {
      etapa = n;
      LS.render();
      window.scrollTo(0, 0);
    };
    LS.voltarDentro.push(() => {
      if (!aberta() || !etapa) return false;
      irEtapa(0);
      return true;
    });
    LS.acao('eq-etapa', el => irEtapa(Number(el.dataset.i)));
    // Número da tabela Minha equipe: quem ou o que está com o corretor.
    const verDesignados = (id, chave, titulo, coluna) => {
      const corretor = API.equipe(meu().id).find(c => c.id === id);
      if (!corretor) return;
      LS.modal({
        titulo: titulo + ' · ' + corretor.nome,
        classe: 'eq-modal-escolha',
        corpo: tabela([coluna, 'Cidades', 'Bairros'], API.designados(meu().id)(id)[chave].map(x =>
          '<tr>' + UI.codNome({ cod: x.id, nome: x.tipo || x.nome }) + '<td>' + esc(x.cidade) + '</td><td>' + UI.pares(x.bairros) + '</td></tr>'), 'Nada enviado para este corretor.'),
        botoes: [{ txt: 'Fechar', cls: 'contorno' }]
      });
    };
    LS.acao('eq-ver-captacoes', el => verDesignados(el.dataset.id, 'captacoes', 'Captações', 'Captação'));
    LS.acao('eq-ver-compradores', el => verDesignados(el.dataset.id, 'compradores', 'Compradores', 'Comprador'));
    const abrirCadastro = id => {
      abrir(id);
      LS.ir('equipe/cadastro');
    };
    LS.acao('eq-abrir-cadastro', () => (marcados.corretor ? abrirCadastro(marcados.corretor) : LS.toast('Selecione um corretor.')));
    LS.acao('eq-editar', el => abrirCadastro(el.dataset.id));
    LS.acao('eq-abrir-corretor', () => LS.ir('equipe/atencao'));
    LS.acao('eq-comissao', () => emConstrucao('Regras de comissão'));
    LS.acao('eq-minha-equipe', () => LS.ir('equipe/minha-equipe'));
    LS.acao('eq-distribuir-cliente', () => LS.ir('area-distribuir-cliente'));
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
      abrir('');
      LS.toast('Cadastro salvo.');
      LS.concluirTelas(rota => CADASTRO_TELAS.includes(rota));
      LS.ir('equipe/minha-equipe');
    });

    // Botão Preencher (testes): completa só o que está vazio. Sem corretor escolhido, usa o primeiro que ainda não tem o cadastro feito.
    function preencher() {
      if (!F.corretor) {
        const lista = API.equipe(meu().id);
        abrir((lista.find(c => !c.cadastrado) || lista[0])?.id);
      }
      for (const [id, valor] of Object.entries(D.PREENCHER)) if (!F.d[id] && valor) F.d[id] = valor;
      F.erros = {};
      LS.render();
      LS.toast(F.corretor ? 'Campos vazios preenchidos com dados fictícios. Confira antes de salvar.' : 'Você ainda não tem corretores.');
    }

    return { campos, aberta, podePreencher: () => aberta() && !etapa, mudou, tela, preencher, dados: () => F.d };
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

  return Object.freeze({ escolha, escolhido: nome => marcados[nome], escolher: (nome, id) => (marcados[nome] = id), tabela, tabelaEquipe, distribuir, larga, rodape, emConstrucao, lider, quadrosCorretor });
})();
