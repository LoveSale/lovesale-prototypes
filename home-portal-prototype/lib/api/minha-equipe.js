/* Minha Equipe · regras (window.ApiMinhaEquipe). PDF v1, 29/12/2026.
   - O líder cadastra os corretores ligados a ele (lider_id do módulo Corretores). Quem tem cadastro salvo está em Minha Equipe.
   - Máximo de 10 por líder: com 10, só dá para abrir e editar os já cadastrados.
   - LGPD: o cadastro é visto só pelo líder que escreveu e pela ADM. O corretor nunca vê a opinião do líder.
   - Compradores: quem guarda o envio é o módulo Compradores (enviarParaLiderado). Captações: o envio fica aqui; o cadastro do imóvel não muda.
   Persistência local: ls-minha-equipe-v1 (fichas e captacoes). Depende de ApiCorretores, ApiLideres e ApiCompradores. */
(() => {
  'use strict';

  const LS = window.LS;
  const D = window.MinhaEquipeDados;
  const st = LS.store('ls-minha-equipe-v1');
  const CR = () => window.ApiCorretores;
  const LI = () => window.ApiLideres;
  const CMP = () => window.ApiCompradores;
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
  // Todos os corretores ligados ao líder, na ordem do código (P2).
  function corretores(liderId) {
    const salvas = fichas();
    return CR().equipe(liderId)
      .map(({ id, status }) => {
        const { d } = CR().obter(id);
        const ficha = salvas.find(f => f.lider === liderId && f.corretor === id);
        return {
          id,
          nome: CR().nome({ d }),
          cidade: d.cidade_desejada || '—',
          bairros: CR().bairros(d),
          operacoes: ficha?.d.eq_operacoes || operacoesDoCorretor(d),
          naEquipe: !!ficha,
          ativo: status === 'ativo'
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  const equipe = liderId => corretores(liderId).filter(c => c.naEquipe);
  const cheia = liderId => equipe(liderId).length >= D.MAXIMO;
  // Só corretor ATIVO recebe comprador ou captação.
  const paraDistribuir = liderId => equipe(liderId).filter(c => c.ativo);
  const motivoInclusao = (liderId, corretorId) => {
    const c = corretores(liderId).find(x => x.id === corretorId);
    if (!c) return 'Este corretor não é da sua equipe.';
    return !c.naEquipe && cheia(liderId) ? D.AVISO_MAXIMO : '';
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
    .map(r => ({ ...cliente(r), destino: r.corretor?.nome || '' }));
  // Distribuir Cliente da ADM: todos os compradores, com o líder de quem já foi enviado.
  const clientes = () => CMP().grade({ papel: 'adm' }).map(r => ({ ...cliente(r), destino: r.lider?.nome || '' }));
  const captacoes = liderId => envios().filter(c => c.lider === liderId)
    .map(c => ({ id: c.id, nome: c.titulo, ...partes(c.titulo), destino: c.corretor ? CR().nome(CR().obter(c.corretor)) || c.corretor : '' }));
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

  const acoes = {
    // Inclui o corretor na equipe ou atualiza o cadastro dele.
    salvar(liderId, corretorId, dados) {
      const motivo = motivoInclusao(liderId, corretorId);
      if (motivo) return erro(motivo);
      const erros = validar(dados);
      if (Object.keys(erros).length) return { ...erro('Confira os campos em vermelho.'), erros };
      const d = Object.fromEntries([...D.CAMPOS.filter(f => !f.travado), ...D.TERMOS].map(f => [f.id, dados[f.id]]));
      const lista = fichas();
      const atual = lista.find(f => f.lider === liderId && f.corretor === corretorId);
      const linha = txt => [LS.agora(), txt];
      if (atual) Object.assign(atual, { d, hist: [...(atual.hist || []), linha('Cadastro atualizado pelo líder')] });
      else lista.push({ lider: liderId, corretor: corretorId, d, em: Date.now(), hist: [linha('Cadastro feito pelo líder')] });
      return { ...gravar('fichas', lista), novo: !atual };
    },
    distribuirComprador(liderId, compradorId, corretorId) {
      const comprador = compradores(liderId).find(c => c.id === compradorId);
      if (!comprador) return erro('Selecione um comprador.');
      if (comprador.destino) return erro('Este comprador já foi enviado para ' + comprador.destino + '.');
      if (!destino(liderId, corretorId)) return erro('Selecione um corretor da sua equipe.');
      return CMP().acoes.enviarParaLiderado(compradorId, corretorId, liderId);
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
      const m = LS.mensagensPadrao.usar('minha-equipe:nova-captacao', { codigo: c.id, imovel: c.titulo });
      CR().registrarMensagem({ cod: m.codigo, tag: 'AVISOS', titulo: m.titulo, texto: m.texto, para: 'Rede', reg: liderId, destinos: [corretorId] });
      return ret;
    }
  };

  window.ApiMinhaEquipe = Object.freeze({
    st, corretores, equipe, cheia, paraDistribuir, motivoInclusao, ficha, validar, clientes, compradores, captacoes, compradoresNovos, captacoesNovas, lideres, acoes
  });
})();
