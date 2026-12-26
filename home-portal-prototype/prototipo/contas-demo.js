/* Love Sale · Contas demo da prévia (21/12/2026). Só protótipo: no sistema real a sessão vem do backend.
   O botão "Quem sou eu" (prototipo/quem-sou-eu.js) e o Login rápido da tela Entrar trocam a conta deste navegador
   para qualquer role, sem criar conta e sem digitar senha, pela página prototipo/entrar-como.html.

   CADASTRO NOVO: acrescente a role em PAPEIS com uma conta demo COMPLETA (o registro mais avançado da semente)
   e, se a conta precisar de cenários para mostrar todas as telas, a função preparar. As outras situações da
   semente aparecem sozinhas em "Todas as situações". Dados fictícios. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS) return;

  const CHAVE_ADM = 'ls-homepage-sessao-v2';
  const NS_COMPRADORES = 'ls-compradores-v1';

  // Corretor da semente com o líder dele e os compradores em todas as situações do grid (Compradores v11).
  function compradoresDe(corretorId) {
    const C = window.ApiCorretores;
    const corretor = C.obter(corretorId) || C.ativos()[0];
    if (!corretor) throw new Error('Nenhum corretor ativo na base.');
    const ret = window.ApiCompradores.acoes.popularCenarios({ corretorId: corretor.id, liderId: corretor.lider_id });
    if (!ret.ok) throw new Error(ret.erro);
    return ret.comprador;
  }

  // Conta demo 100% finalizada (21/12/2026): já passou pelas boas-vindas do coração e pela escolha,
  // então a área de trabalho abre direto. As mensagens continuam em Minhas Mensagens.
  function boasVindasVistas(api, r) {
    api.atualizar?.(r.id, x => {
      x.coracaoVisto = true;
    });
    api.st?.gravar('bem-vindo-' + r.id, true);
    api.marcarLidas?.(m => m.reg === r.id && m.cod === 'LS-0317');
  }

  // codigo: módulo (lib/modulos.js) ou role fora do catálogo; demo: registro da conta demo completa.
  const PAPEIS = Object.freeze([
    { codigo: 'adm', nome: 'ADM', ico: '🛡️', sub: 'SuperADM · Dashboard ADM' },
    {
      codigo: 'corretores',
      nome: 'Corretor',
      ico: '🏡',
      demo: 'CRT-0001',
      sub: 'Ativo, com equipe de líder e compradores',
      preparar: r => compradoresDe(r.id)
    },
    {
      codigo: 'lideres',
      nome: 'Líder de vendas',
      ico: '🧭',
      demo: 'LID-0001',
      sub: 'Ativo com equipe: aceite pendente, perfil incompleto, documentos, ativos e inativo',
      preparar: r => {
        const ret = window.ApiCorretores.demoEquipeLider(r.id);
        if (!ret.ok) throw new Error(ret.erro);
        const corretor = window.ApiCorretores.lista().find(c => c.lider_id === r.id && c.status === 'ativo');
        if (corretor) compradoresDe(corretor.id);
      }
    },
    {
      codigo: 'compradores',
      nome: 'Comprador',
      ico: '🏠',
      ns: NS_COMPRADORES,
      api: 'ApiCompradores',
      scripts: ['components/dashboard/compradores/dados.js', 'lib/validation/compradores.js', 'lib/api/compradores.js'],
      sub: 'Cadastro completo, imóveis recebidos e favoritos',
      demo: () => compradoresDe('CRT-0001'),
      sessao: r => ({ id: r.id })
    },
    { codigo: 'advogados', nome: 'Advogado', ico: '⚖️', demo: 'ADV-0105', sub: 'Ativo' },
    { codigo: 'correspondentes', nome: 'Correspondente bancário', ico: '🏦', demo: 'COR-0001', sub: 'Ativo' },
    { codigo: 'fotografos', nome: 'Fotógrafo', ico: '📷', demo: 'FOT-0001', sub: 'Ativo' },
    { codigo: 'investidores', nome: 'Investidor', ico: '📈', demo: 'INV-0006', sub: 'Em compra, com atendimento' },
    { codigo: 'locatarios', nome: 'Locatário', ico: '🔑', demo: 'LOC-0005', sub: 'Cadastro aprovado para locação' },
    { codigo: 'administradoras', nome: 'Administradora', ico: '🏢', demo: 'ADMI-0009', sub: 'Ativa' },
    {
      codigo: 'proprietario',
      nome: 'Proprietário',
      ico: '🏡',
      ns: 'ls-proprietarios-v1',
      demo: 'PR-0001',
      sub: 'Proprietário do imóvel · confirma visitas',
      sessao: () => ({ email: 'roberto.nogueira@example.invalid', reg: 'PR-0001' })
    },
    {
      codigo: 'escreventes',
      nome: 'Escrevente de cartório',
      ico: '📜',
      demo: 'ESC-0007',
      sub: 'Aprovado na rede',
      preparar: r => window.ApiEscreventes.demoMensagens(r.id)
    },
    {
      codigo: 'despachantes',
      nome: 'Despachante imobiliário',
      ico: '🗂️',
      demo: 'DES-0001',
      sub: 'Ativo na rede',
      preparar: r => window.ApiDespachantes.demoMensagens(r.id)
    }
  ].map(p => {
    const modulo = LS.modulos?.obter?.(p.codigo);
    return Object.freeze({
      ns: modulo?.ns || '',
      api: modulo ? 'Api' + p.codigo[0].toUpperCase() + p.codigo.slice(1) : '',
      sessao: r => ({ email: r.d.email, reg: r.id }),
      ...p
    });
  }));

  const lerJson = chave => {
    try {
      return JSON.parse(localStorage.getItem(chave));
    } catch (e) {
      return null;
    }
  };
  const obter = codigo => PAPEIS.find(p => p.codigo === codigo) || null;
  const nomeDe = r => {
    const d = r?.d || {};
    return String(d.nome_completo || d.nome || d.nome_fantasia || d.razao_social || d.email || r?.id || '').trim();
  };
  // Registros guardados neste navegador (sem carregar o módulo).
  const registros = p => (p.ns ? lerJson(p.ns + ':cadastros') : null) || [];
  const podeEntrar = (p, r) => (p.codigo === 'compradores' ? !!r?.id : !!r?.d?.email);

  // Quem está logado agora: ADM, um cadastro ou ninguém.
  function atual() {
    if (lerJson(CHAVE_ADM)) return { papel: obter('adm'), nome: 'Armando Ferrari Neto', reg: 'SuperADM' };
    for (const p of PAPEIS) {
      if (!p.ns) continue;
      const s = lerJson(p.ns + ':sessao');
      const reg = s?.reg || s?.id;
      if (!reg && !s?.email) continue;
      const r = registros(p).find(x => x.id === reg);
      return { papel: p, nome: r ? nomeDe(r) : s.email || reg, reg: reg || '' };
    }
    return null;
  }

  // ---------- só na página entrar-como.html: carrega os módulos, prepara os cenários e troca a conta ----------
  // Mesma base do Dashboard ADM, antes dos módulos.
  const BASE = ['lib/kit/ls-lugares.js', 'lib/kit/ls-campos.js', 'lib/kit/ls-enter.js', 'lib/termos-cadastros.js', 'lib/kit/ls-cadastro.js', 'lib/kit/ls-api.js'];
  // Módulos do catálogo na ordem das dependências (como no Dashboard ADM), depois as roles de fora do catálogo.
  function scriptsDosModulos() {
    const lista = LS.modulos.lista;
    const feitos = [];
    const visitar = m => {
      if (feitos.includes(m)) return;
      m.dependeDe.forEach(c => visitar(LS.modulos.obter(c)));
      feitos.push(m);
    };
    lista.forEach(visitar);
    const doModulo = m => [
      'components/dashboard/' + m.codigo + '/dados.js',
      ...m.scripts.map(s => 'components/dashboard/' + m.codigo + '/' + s + '.js'),
      'lib/validation/' + m.codigo + '.js',
      'lib/api/' + m.codigo + '.js'
    ];
    return [...BASE, ...feitos.flatMap(doModulo), ...PAPEIS.flatMap(p => p.scripts || [])];
  }
  let carregado = null;
  function carregar() {
    if (carregado) return carregado;
    const jaNaPagina = new Set([...document.scripts].map(s => s.src));
    carregado = scriptsDosModulos().reduce(
      (antes, caminho) =>
        antes.then(
          () =>
            new Promise((ok, falha) => {
              const src = new URL(caminho, LS.raiz).href;
              if (jaNaPagina.has(src)) return ok();
              jaNaPagina.add(src);
              const s = document.createElement('script');
              s.src = src;
              s.onload = ok;
              s.onerror = () => falha(new Error('Não carregou ' + caminho));
              document.head.appendChild(s);
            })
        ),
      Promise.resolve()
    );
    return carregado;
  }

  // Registros da role já com a semente criada (depois de carregar()).
  const lista = p => (p.api && window[p.api]?.lista ? window[p.api].lista() : []);

  function sairDeTudo() {
    LS.contaUnica?.sairDeTudo();
    localStorage.removeItem(NS_COMPRADORES + ':sessao');
    localStorage.removeItem('ls-proprietarios-v1:sessao');
  }

  // Entra como a conta demo da role (reg vazio) ou como um registro da semente (reg) e devolve a página de chegada:
  // ADM no Dashboard ADM e as outras roles sempre na Home (22/12/2026).
  async function entrar(codigo, reg) {
    const p = obter(codigo);
    if (!p) throw new Error('Role desconhecida: ' + codigo);
    // Proprietário não tem módulo próprio: entra direto com a conta demo, sem carregar scripts.
    if (p.codigo === 'proprietario') {
      sairDeTudo();
      LS.store(p.ns).gravar('sessao', p.sessao());
      return LS.raiz + 'index.html';
    }
    await carregar();
    sairDeTudo();
    if (p.codigo === 'adm') {
      const demo = LS.auth?.demo;
      if (!demo || !(await LS.auth.entrar(demo.usuario, demo.senha))) throw new Error('Acesso da ADM indisponível.');
      return LS.raiz + 'dashboard-adm/index.html#/';
    }
    let r;
    if (reg) r = window[p.api].obter(reg);
    else if (typeof p.demo === 'function') r = p.demo();
    else {
      r = window[p.api].obter(p.demo);
      if (r && p.preparar) p.preparar(r);
      if (r) boasVindasVistas(window[p.api], r);
      r = window[p.api].obter(p.demo);
    }
    if (!podeEntrar(p, r)) throw new Error('Esta conta não tem acesso de login.');
    LS.store(p.ns).gravar('sessao', p.sessao(r));
    if (p.ns !== NS_COMPRADORES) LS.contaUnica?.entrouCadastro(p.ns);
    return LS.raiz + 'index.html';
  }

  const pagina = (codigo, reg) => {
    const url = new URL('prototipo/entrar-como.html', LS.raiz);
    if (codigo) url.searchParams.set('papel', codigo);
    if (reg) url.searchParams.set('reg', reg);
    return url.href;
  };

  LS.contasDemo = Object.freeze({ PAPEIS, obter, atual, nomeDe, registros, podeEntrar, carregar, lista, entrar, sairDeTudo, pagina });
})();
