/* Love Sale · Dados dos testes do gestor e endereços das telas do protótipo. */
(() => {
  'use strict';

  const LS = window.LS;
  const versoes = LS.versoesTestes;
  const prefixo = 'ls-homepage:testes:';
  const telas = {
    home: { nome: 'Home', caminho: 'index.html' },
    'sobre-nos': { nome: 'Sobre Nós', caminho: 'app/sobre-nos/index.html' },
    'lei-inquilinato': { nome: 'Lei do Inquilinato', caminho: 'app/lei-inquilinato/index.html' },
    'minha-casa-minha-vida': { nome: 'Minha Casa, Minha Vida', caminho: 'app/minha-casa-minha-vida/index.html', rotas: true },
    'termos-aceitacao': { nome: 'Termos de aceitação', caminho: 'app/kit/termos-aceitacao.html' },
    'captar-imovel': { nome: 'Captar Imóvel', caminho: 'app/captar-imovel/index.html' },
    'area-trabalho': { nome: 'Área de trabalho', caminho: 'app/area-trabalho/index.html' },
    login: { nome: 'Login', caminho: 'app/login/index.html' },
    adm: { nome: 'Dashboard ADM', caminho: 'dashboard-adm/index.html', rotas: true },
    ...Object.fromEntries(LS.modulos.lista.map(({ codigo, nome, caminho }) => [codigo, { nome, caminho, rotas: true }])),
    // ferramentas do corretor: fora do catálogo de cadastros (não entra no Cadastre-se nem nos convites)
    lojas: { nome: 'Lojas Comerciais', caminho: 'app/dashboard/lojas/index.html', rotas: true },
    terrenos: { nome: 'Terrenos', caminho: 'app/dashboard/terrenos/index.html', rotas: true },
    apartamentos: { nome: 'Apartamentos', caminho: 'app/dashboard/apartamentos/index.html', rotas: true },
    galpoes: { nome: 'Galpões', caminho: 'app/dashboard/galpoes/index.html', rotas: true },
    casas: { nome: 'Casas', caminho: 'app/dashboard/casas/index.html', rotas: true },
    salas: { nome: 'Salas Comerciais', caminho: 'app/dashboard/salas/index.html', rotas: true },
    sitios: { nome: 'Sítios e Chácaras', caminho: 'app/dashboard/sitios/index.html', rotas: true },
    visitas: { nome: 'Visitas', caminho: 'app/dashboard/visitas/index.html', rotas: true },
    proprietario: { nome: 'Proprietário', caminho: 'app/dashboard/proprietario/index.html', rotas: true },
    compradores: { nome: 'Compradores', caminho: 'app/dashboard/compradores/index.html', rotas: true },
    'proposta-rapida': { nome: 'Proposta Rápida', caminho: 'app/adm/proposta-rapida/index.html', rotas: true },
    contas: { nome: 'Contas', caminho: 'app/dashboard/contas/index.html', rotas: true }
  };
  const limite = 20;

  function grupo({ area, pagina }) {
    const rota = area === 'adm' && pagina?.split('#/')[1]?.split(/[/?]/)[0];
    // Módulo interno da ADM não tem página própria: os testes dele ficam no Dashboard ADM.
    return telas[LS.modulos.obter(rota)?.codigo] ? rota : area;
  }

  function telaDoGrupo(codigo, origem) {
    const url = linkTela(origem);
    if (url) {
      const end = new URL(url);
      for (const [area, tela] of Object.entries(telas)) {
        if (end.pathname !== new URL(tela.caminho, LS.raiz).pathname) continue;
        const pagina = tela.caminho + (tela.rotas ? end.hash : '');
        if (grupo({ area, pagina }) === codigo) return { area, pagina, titulo: telas[codigo].nome };
      }
    }
    const tela = telas[codigo];
    return { area: codigo, pagina: tela.caminho, titulo: tela.nome };
  }

  function linkTela(caminho) {
    try {
      const url = new URL(caminho, LS.raiz);
      const permitido = Object.values(telas).some(tela =>
        !tela.acessoDireto && url.pathname === new URL(tela.caminho, LS.raiz).pathname
      );
      return permitido && url.origin === location.origin ? url.href : '';
    } catch {
      return '';
    }
  }

  function telaAtual() {
    const area = document.body.dataset.testes;
    const { nome, caminho, rotas } = telas[area];
    const hash = location.hash === '#/' ? '' : location.hash;
    const pagina = caminho + (rotas ? hash : '');
    const titulo = LS.app?.tela?.().nome || (rotas && hash ? document.title.split(' · ')[0] : nome);
    return { area, nome, titulo, pagina };
  }

  function listarTodos() {
    return Object.keys(localStorage).filter(chave => chave.startsWith(prefixo))
      .map(chave => {
        try {
          return JSON.parse(localStorage.getItem(chave));
        } catch {
          return null;
        }
      })
      .filter(teste => teste && Object.hasOwn(telas, teste.area));
  }

  const listar = () => listarTodos().filter(teste => !teste.apagado);
  const naPagina = pagina => listar().filter(teste => teste.pagina === pagina);

  function gravar(teste) {
    localStorage.setItem(prefixo + teste.id, JSON.stringify(teste));
  }

  function salvar(teste) {
    gravar(teste);
    window.dispatchEvent(new Event('ls:testes-editados'));
  }

  function atualizar(id, mudancas) {
    const teste = listarTodos().find(item => item.id === id);
    if (teste) salvar(versoes.marcar(teste, mudancas));
  }

  function criar({ area, pagina, titulo }, texto) {
    if (naPagina(pagina).filter(teste => !teste.concluido).length >= limite) return false;
    const agora = Date.now();
    const id = globalThis.crypto?.randomUUID?.() || agora.toString(36) + Math.random().toString(36).slice(2);
    salvar({
      id, area, pagina, tela: titulo, texto,
      resposta: '', concluido: 0, apagado: false, criado: agora, atualizado: agora
    });
    return true;
  }

  function editarLocal(edicao) {
    const atual = listarTodos().find(item => item.id === edicao.id);
    const resultado = versoes.editarCampo(atual, edicao);
    if (resultado.estado === 'salvo' && resultado.item !== atual) salvar(resultado.item);
    return resultado;
  }

  function definirConclusao(id, concluido) {
    const itens = listar();
    const teste = itens.find(item => item.id === id);
    if (!teste) return false;
    if (!concluido && teste.concluido && itens.filter(item => item.pagina === teste.pagina && !item.concluido).length >= limite) {
      return false;
    }
    atualizar(id, { concluido: concluido ? Date.now() : 0 });
    return true;
  }

  function arquivar(id, arquivado) {
    const teste = listarTodos().find(item => item.id === id);
    if (!teste) return false;
    if (!arquivado && !teste.concluido && naPagina(teste.pagina).filter(item => !item.concluido).length >= limite) return false;
    if (teste.apagado !== arquivado) salvar(versoes.marcar(teste, { apagado: arquivado }));
    return true;
  }

  function receber(remotos) {
    const locais = new Map(listarTodos().map(item => [item.id, item]));
    let mudou = false;
    for (const remoto of remotos) {
      const local = locais.get(remoto.id);
      if (!versoes.maisRecente(remoto, local)) continue;
      gravar(versoes.mesclar(local, remoto));
      mudou = true;
    }
    if (mudou) window.dispatchEvent(new Event('ls:testes-recebidos'));
  }

  function aoAlterar(fn) {
    window.addEventListener('storage', ev => {
      if (ev.key === null || ev.key.startsWith(prefixo)) fn();
    });
    window.addEventListener('ls:testes-recebidos', fn);
    window.addEventListener('ls:testes-editados', fn);
  }

  LS.testes = {
    telas, grupo, telaDoGrupo, linkTela, telaAtual, listar, listarTodos, naPagina,
    receber, criar, editarLocal, definirConclusao, arquivar, aoAlterar, limite
  };
})();
