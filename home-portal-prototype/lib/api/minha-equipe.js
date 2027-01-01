/* Minha Equipe · regras (window.ApiMinhaEquipe). PDF v1, 29/12/2026.
   - A equipe é formada pelos corretores ligados ao líder (lider_id do módulo Corretores). Quem coloca é a ADM; o líder não aceita nem recusa (31/12/2026).
   - Só corretor com o cadastro completo fica na equipe. Se o cadastro ficar incompleto, ele sai até completar, com a vaga guardada; o que o líder escreveu também fica.
   - Até 10 por líder (ou menos, se o líder informou menos). Sem vaga, a ADM não manda corretor e o líder não convida.
   - Equipe completa: o líder escreve ao gestor (chega no Suporte) e a ADM pode mudar o tamanho da equipe em Todas equipes.
   - O líder pode remover um corretor, com motivo. O motivo é visto só pela ADM; o que estava com o corretor volta para o líder.
   - O cadastro feito pelo líder (perguntas 5 a 12) é só a avaliação dele: não decide quem está na equipe.
   - LGPD: o cadastro é visto só pelo líder que escreveu e pela ADM. O corretor nunca vê a opinião do líder.
   - Compradores: quem guarda o envio é o módulo Compradores (enviarParaLiderado). Captações: o envio fica aqui; o cadastro do imóvel não muda.
   Persistência local: ls-minha-equipe-v1 (fichas e captacoes). Depende de ApiCorretores, ApiLideres, ApiCompradores e ApiSuporteArea. */
(() => {
  'use strict';

  const LS = window.LS;
  const D = window.MinhaEquipeDados;
  const st = LS.store('ls-minha-equipe-v1');
  const CR = () => window.ApiCorretores;
  const LI = () => window.ApiLideres;
  const CMP = () => window.ApiCompradores;
  const SUP = () => window.ApiSuporteArea;
  const erro = txt => ({ ok: false, erro: txt });
  const copia = x => JSON.parse(JSON.stringify(x));
  const ST_LIDER = ['verificado', 'ativo'];

  // ---------- armazenamento ----------
  function ler(chave, exemplos) {
    const salvos = st.ler(chave, null);
    if (Array.isArray(salvos)) return salvos;
    const novos = exemplos();
    st.gravar(chave, novos);
    return novos;
  }
  const fichas = () => ler('fichas', () => D.FICHAS_EXEMPLO.map(f => ({ ...copia(f), em: Date.now(), hist: [[LS.agora(), 'Cadastro feito pelo líder']] })));
  const envios = () => ler('captacoes', () => D.CAPTACOES_EXEMPLO.map(([lider, id, titulo, corretor]) => ({ lider, id, titulo, corretor, em: Date.now() })));
  const gravar = (chave, lista) => (st.gravar(chave, lista) ? { ok: true } : erro('Não foi possível salvar neste navegador (espaço cheio).'));

  // ---------- equipe ----------
  // Operações antes do cadastro do líder: pelas especialidades que o corretor informou.
  const operacoesDoCorretor = d => {
    const especialidades = d.especialidades || [];
    if (!especialidades.includes('Locação')) return D.VENDAS;
    return especialidades.length > 1 ? D.AMBOS : D.LOCACOES;
  };
  const daFicha = (liderId, corretorId) => fichas().find(f => f.lider === liderId && f.corretor === corretorId) || null;
  // Todos os corretores ligados ao líder, na ordem do código.
  function corretores(liderId) {
    const salvas = fichas();
    return CR().equipe(liderId)
      .map(({ id, status }) => {
        const r = CR().obter(id);
        const { d } = r;
        const completo = CR().cadastroCompleto(r);
        const ficha = salvas.find(f => f.lider === liderId && f.corretor === id);
        return {
          id,
          nome: CR().nome({ d }),
          cidade: d.cidade_desejada || '—',
          bairros: CR().bairros(d),
          operacoes: ficha?.d.eq_operacoes || operacoesDoCorretor(d),
          completo,
          cadastrado: !!ficha,
          status,
          ativo: status === 'ativo'
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  const equipe = liderId => corretores(liderId).filter(c => c.completo);
  // Vagas do líder. guardadas: corretor ligado a ele que está completando ou corrigindo o cadastro.
  function vagas(liderId) {
    const maximo = LI().capacidade(LI().obter(liderId));
    const ocupadas = CR().ocupadas(liderId);
    return { maximo, ocupadas, guardadas: ocupadas - equipe(liderId).length, livres: Math.max(0, maximo - ocupadas) };
  }
  // O líder só convida corretor com vaga na equipe. Vazio: pode convidar.
  const motivoConvite = liderId => (vagas(liderId).livres ? '' : D.SEM_VAGA);
  const completa = liderId => {
    const { maximo, livres } = vagas(liderId);
    return maximo > 0 && !livres;
  };
  // Pedidos do líder para aumentar a equipe, do mais novo para o mais antigo. Ficam guardados só no Suporte.
  const pedidosAumento = liderId => SUP().listar('lideres', liderId).filter(p => SUP().assunto(p) === D.ASSUNTO_AUMENTO)
    .map(p => ({ id: p.id, texto: p.campos.pedido, em: p.criado_ts, status: SUP().statusVisivel(p), aberto: p.status === 'ABERTO' }));
  const pedidoAberto = liderId => pedidosAumento(liderId).find(p => p.aberto) || null;
  // Só corretor ATIVO recebe comprador ou captação.
  const paraDistribuir = liderId => equipe(liderId).filter(c => c.ativo);
  const motivoCadastro = (liderId, corretorId) => {
    const c = corretores(liderId).find(x => x.id === corretorId);
    if (!c) return 'Este corretor não é da sua equipe.';
    return CR().motivoEquipe(CR().obter(corretorId));
  };

  // perfil: { papel: 'lider', id } ou { papel: 'adm' }. Qualquer outro não vê o cadastro.
  function ficha(liderId, corretorId, perfil) {
    const pode = perfil?.papel === 'adm' || (perfil?.papel === 'lider' && perfil.id === liderId);
    const c = pode && corretores(liderId).find(x => x.id === corretorId);
    if (!c) return null;
    const salva = daFicha(liderId, corretorId);
    return {
      ...c,
      d: { ...(salva ? copia(salva.d) : { eq_operacoes: c.operacoes }), eq_nome: c.nome, eq_cidade: c.cidade, eq_bairros: c.bairros }
    };
  }
  // Cadastro que o próprio corretor preencheu, só para consulta do líder dele: todas as etapas, menos o Básico (31/12/2026).
  // LGPD: conta, CPF ou CNPJ do titular e Pix saem protegidos daqui; os arquivos continuam só com a ADM.
  const PROTEGER = {
    conta: v => LS.mascarar('conta', v),
    cpf_cnpj_titular: v => LS.mascarar('doc', v),
    pix: v => (String(v).includes('@') ? LS.mascarar('email', v) : LS.mascarar('conta', v) || '•••')
  };
  const etapasConsulta = () => window.CorretoresDados.etapas.map((e, i) => ({ i, slug: e.slug, nome: e.nome, titulo: e.titulo })).filter(e => e.slug !== 'basico');
  function cadastroCorretor(liderId, corretorId) {
    if (!corretores(liderId).some(c => c.id === corretorId)) return null;
    const { d } = CR().obter(corretorId);
    return etapasConsulta().map(({ i, ...e }) => {
      const campos = window.ValidacaoCorretores.campos(i).filter(f => LS.campos.visivel(f, d) && f.resumo !== false && f.tipo !== 'info');
      const valores = Object.fromEntries(campos.map(f => [f.id, PROTEGER[f.id] && d[f.id] ? PROTEGER[f.id](d[f.id]) : d[f.id]]));
      return { ...e, campos, d: valores, ok: window.ValidacaoCorretores.completa(i, d) };
    });
  }
  const validar = d => LS.campos.validar([...D.CAMPOS, ...D.TERMOS], d);

  // ---------- distribuição ----------
  // cidade e bairros: onde o comprador quer comprar. O título da captação é "Tipo · Bairro, Cidade". destino: quem já recebeu.
  const cliente = r => ({ id: r.id, nome: CMP().nome(r) || r.id, cidade: CMP().cidade(r) || '—', bairros: [].concat(r.d?.bairros || []).join(', ') || '—' });
  const partes = titulo => {
    const [tipo, local = ''] = titulo.split(' · ');
    const [bairros, cidade] = local.split(', ');
    return { tipo, bairros: bairros || '—', cidade: cidade || '—' };
  };
  // Lista do líder: o que a ADM enviou para ele, com o corretor de quem já foi distribuído.
  const compradores = liderId => CMP().grade({ papel: 'lider', id: liderId })
    .map(r => ({ ...cliente(r), destino: r.corretor?.nome || '', corretor: r.corretor?.id || '' }));
  // Distribuir Cliente da ADM: todos os compradores, com o líder de quem já foi enviado.
  const clientes = () => CMP().grade({ papel: 'adm' }).map(r => ({ ...cliente(r), destino: r.lider?.nome || '' }));
  const captacoes = liderId => envios().filter(c => c.lider === liderId)
    .map(c => ({ id: c.id, nome: c.titulo, ...partes(c.titulo), destino: c.corretor ? CR().nome(CR().obter(c.corretor)) || c.corretor : '', corretor: c.corretor || '' }));
  // O que o líder já passou para cada corretor: { captacoes, compradores } pelo código dele.
  function designados(liderId) {
    const listas = { captacoes: captacoes(liderId), compradores: compradores(liderId) };
    return corretorId => ({
      captacoes: listas.captacoes.filter(x => x.corretor === corretorId),
      compradores: listas.compradores.filter(x => x.corretor === corretorId)
    });
  }
  // Quadros da área do corretor. O comprador sai do quadro depois do primeiro Resumo do contato.
  const compradoresNovos = corretorId => CMP().grade({ papel: 'corretor', id: corretorId })
    .filter(r => r.lider && !(r.resumosContato || []).length)
    .map(r => ({ id: r.id, nome: CMP().nome(r) || r.id }));
  const captacoesNovas = corretorId => envios().filter(c => c.corretor === corretorId).map(c => ({ id: c.id, nome: c.titulo }));
  const destino = (liderId, corretorId) => paraDistribuir(liderId).find(c => c.id === corretorId);

  // ---------- ADM ----------
  // Captações por captador, somando os cadastros de imóveis deste navegador. Módulo ainda não aberto: valem os exemplos dele.
  function captacoesPorCaptador() {
    const total = {};
    const somar = (id, n) => {
      total[id] = (total[id] || 0) + n;
    };
    for (const { ns } of window.CompradoresDados.FONTES_IMOVEIS) {
      const salvos = LS.store(ns).ler('cadastros', null);
      if (Array.isArray(salvos)) salvos.forEach(x => somar(x.captadorId, 1));
      else Object.entries(D.CAPTACOES_POR_MODULO).forEach(([id, n]) => somar(id, n));
    }
    return total;
  }
  // Todos os líderes aprovados, com o total de captações do líder e dos corretores ligados a ele.
  function lideres() {
    const porCaptador = captacoesPorCaptador();
    return LI().lista().filter(r => ST_LIDER.includes(r.status)).map(r => {
      const todos = [r.id, ...corretores(r.id).map(c => c.id)];
      return {
        id: r.id,
        nome: r.d.nome_completo,
        cidade: r.d.cidade_atuacao || '—',
        liderados: equipe(r.id).length,
        captacoes: todos.reduce((soma, id) => soma + (porCaptador[id] || 0), 0)
      };
    }).sort((a, b) => a.id.localeCompare(b.id));
  }

  // O que os líderes mandaram para a ADM: pedidos para aumentar a equipe e corretores que eles removeram.
  // pendente: pedido sem resposta, ou corretor removido que continua sem líder.
  function avisosLideres() {
    const recentes = (a, b) => b.em - a.em;
    const pedidos = lideres().flatMap(l => pedidosAumento(l.id).map(p => ({ ...p, lider: l.id, nome: l.nome, vagas: vagas(l.id), pendente: p.aberto })));
    const remocoes = CR().lista().flatMap(r => (r.saidas || []).map((s, i) => ({
      ...s,
      corretor: r.id,
      nomeCorretor: CR().nome(r),
      lideranca: r.lider_id ? CR().nomeLider(r) : '',
      pendente: !r.lider_id && i === r.saidas.length - 1
    })));
    return { pedidos: pedidos.sort(recentes), remocoes: remocoes.sort(recentes), pendentes: [...pedidos, ...remocoes].filter(x => x.pendente).length };
  }

  // Avisos ao corretor. captacao guarda de qual imóvel é a mensagem.
  function avisarCorretor(modelo, liderId, c, corretorId) {
    const m = LS.mensagensPadrao.usar('minha-equipe:' + modelo, { codigo: c.id, imovel: c.titulo });
    CR().registrarMensagem({ cod: m.codigo, tag: 'AVISOS', titulo: m.titulo, texto: m.texto, para: 'Rede', reg: liderId, destinos: [corretorId], captacao: c.id });
  }
  // Envio cancelado: o aviso some, se o corretor ainda não leu; se já leu, recebe outro dizendo que foi cancelado.
  function avisarCancelada(liderId, c, corretorId) {
    const envio = m => m.titulo === D.MENSAGENS['nova-captacao'].titulo && !!m.destinos?.includes(corretorId) && (m.captacao ? m.captacao === c.id : m.texto.includes(c.id + ' ('));
    if (window.ApiTodasMensagens?.retirarAviso('corretores', corretorId, envio)) avisarCorretor('captacao-cancelada', liderId, c, corretorId);
  }

  const acoes = {
    // Cadastro que o líder faz do corretor da equipe: cria ou atualiza.
    salvar(liderId, corretorId, dados) {
      const motivo = motivoCadastro(liderId, corretorId);
      if (motivo) return erro(motivo);
      const erros = validar(dados);
      if (Object.keys(erros).length) return { ...erro('Confira os campos em vermelho.'), erros };
      const d = Object.fromEntries([...D.CAMPOS.filter(f => !f.travado), ...D.TERMOS].map(f => [f.id, dados[f.id]]));
      const lista = fichas();
      const atual = lista.find(f => f.lider === liderId && f.corretor === corretorId);
      const linha = txt => [LS.agora(), txt];
      if (atual) Object.assign(atual, { d, hist: [...(atual.hist || []), linha('Cadastro atualizado pelo líder')] });
      else lista.push({ lider: liderId, corretor: corretorId, d, em: Date.now(), hist: [linha('Cadastro feito pelo líder')] });
      return gravar('fichas', lista);
    },
    distribuirComprador(liderId, compradorId, corretorId) {
      const comprador = compradores(liderId).find(c => c.id === compradorId);
      if (!comprador) return erro('Selecione um comprador.');
      if (comprador.destino) return erro('Este comprador já foi enviado para ' + comprador.destino + '.');
      if (!destino(liderId, corretorId)) return erro('Selecione um corretor da sua equipe.');
      return CMP().acoes.enviarParaLiderado(compradorId, corretorId, liderId);
    },
    // Cancelar: desfaz o envio. O item volta para o líder e sai da área do corretor.
    cancelarComprador: (liderId, compradorId) => CMP().acoes.cancelarEnvioLiderado(compradorId, liderId),
    cancelarCaptacao(liderId, captacaoId) {
      const lista = envios();
      const c = lista.find(x => x.lider === liderId && x.id === captacaoId);
      if (!c) return erro('Selecione uma captação.');
      if (!c.corretor) return erro('Esta captação ainda não foi enviada para um corretor.');
      const corretorId = c.corretor;
      c.corretor = '';
      delete c.enviadaEm;
      const ret = gravar('captacoes', lista);
      if (ret.ok) avisarCancelada(liderId, c, corretorId);
      return ret;
    },
    // Remover: o corretor sai da equipe e os compradores e as captações que estavam com ele voltam para o líder.
    remover(liderId, corretorId, motivo) {
      const { compradores: comprados, captacoes: captadas } = designados(liderId)(corretorId);
      const ret = CR().acoes.removerDaEquipe(corretorId, liderId, motivo);
      if (!ret.ok) return ret;
      comprados.forEach(c => acoes.cancelarComprador(liderId, c.id));
      captadas.forEach(c => acoes.cancelarCaptacao(liderId, c.id));
      return ret;
    },
    // Equipe completa: a mensagem do líder ao gestor vira um pedido no Suporte da ADM. Um pedido por vez.
    pedirAumento(liderId, texto) {
      const t = String(texto || '').trim();
      const { linhas, letras } = D.LIMITE_PEDIDO;
      if (!completa(liderId)) return erro('A sua equipe ainda tem vaga.');
      if (pedidoAberto(liderId)) return erro('A sua mensagem já está com o gestor. Aguarde a resposta.');
      if (!t) return erro('Escreva a sua mensagem.');
      if (t.length > letras || t.split('\n').length > linhas) return erro('Use no máximo ' + linhas + ' linhas (' + letras + ' letras).');
      const ret = SUP().enviar('lideres', liderId, { tipo: 'lider', opcao: 'Área de trabalho', assunto: D.ASSUNTO_AUMENTO, texto: t, nome: LI().obter(liderId).d.nome_completo });
      return ret.erro ? erro(ret.erro) : { ok: true, pedido: ret.pedido };
    },
    // A ADM muda o tamanho da equipe: o líder é avisado e o pedido aberto dele fica respondido.
    mudarTamanho(liderId, maximo) {
      const ret = LI().acoes.limitarEquipe(liderId, maximo);
      if (!ret.ok) return ret;
      const m = LS.mensagensPadrao.usar('minha-equipe:tamanho-equipe', { nome: LS.primeiroNome(ret.r.d.nome_completo), maximo: String(ret.r.limite_equipe) });
      LI().registrarMensagem({ cod: m.codigo, tag: 'EQUIPE', titulo: m.titulo, texto: m.texto, para: 'Líder', reg: liderId });
      const pedido = pedidoAberto(liderId);
      if (pedido) SUP().atender('lideres', liderId, pedido.id, m.texto, LS.quemAdm());
      return ret;
    },
    // Trocar o líder de um comprador continua em Cadastros › Compradores.
    enviarCliente(compradorId, liderId) {
      const comprador = clientes().find(c => c.id === compradorId);
      if (!comprador) return erro('Selecione um comprador.');
      if (comprador.destino) return erro('Este comprador já foi enviado para ' + comprador.destino + '.');
      if (!lideres().some(l => l.id === liderId)) return erro('Escolha um líder de vendas.');
      return CMP().acoes.enviarParaLider(compradorId, liderId);
    },
    // A ADM envia a captação ao líder. Uma captação fica com um líder só.
    enviarCaptacao(captacao, liderId) {
      if (!lideres().some(l => l.id === liderId)) return erro('Escolha um líder de vendas.');
      const lista = envios();
      if (lista.some(c => c.id === captacao.id)) return erro('Esta captação já foi enviada a um líder.');
      return gravar('captacoes', [...lista, { lider: liderId, id: captacao.id, titulo: captacao.titulo, corretor: '', em: Date.now() }]);
    },
    distribuirCaptacao(liderId, captacaoId, corretorId) {
      const lista = envios();
      const c = lista.find(x => x.lider === liderId && x.id === captacaoId);
      if (!c) return erro('Selecione uma captação.');
      if (c.corretor) return erro('Esta captação já foi enviada para um corretor.');
      if (!destino(liderId, corretorId)) return erro('Selecione um corretor da sua equipe.');
      Object.assign(c, { corretor: corretorId, enviadaEm: Date.now() });
      const ret = gravar('captacoes', lista);
      if (!ret.ok) return ret;
      avisarCorretor('nova-captacao', liderId, c, corretorId);
      return ret;
    }
  };

  window.ApiMinhaEquipe = Object.freeze({
    st, corretores, equipe, vagas, motivoConvite, completa, pedidoAberto, avisosLideres, paraDistribuir, motivoCadastro, ficha, etapasConsulta, cadastroCorretor, validar, clientes, compradores, captacoes, designados, compradoresNovos, captacoesNovas, lideres, acoes
  });
})();
