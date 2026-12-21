/* Love Sale · Contas demo da prévia (pedido do Roberto, 21/12/2026). Só protótipo: no sistema real a sessão vem do backend.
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
  const area = '#/area';

  // Corretor da semente com o líder dele e os compradores em todas as situações do grid (Compradores v11).
  function compradoresDe(corretorId) {
    const C = window.ApiCorretores;
    const corretor = C.obter(corretorId) || C.ativos()[0];
    if (!corretor) throw new Error('Nenhum corretor ativo na base.');
    const ret = window.ApiCompradores.acoes.popularCenarios({ corretorId: corretor.id, liderId: corretor.lider_id });
    if (!ret.ok) throw new Error(ret.erro);
    return ret.comprador;
  }

  // Conta demo 100% finalizada (pedido do Roberto, 21/12/2026): já passou pelas boas-vindas do coração e pela escolha,
  // então abre direto na área de trabalho. As mensagens continuam em Minhas mensagens.
  function boasVindasVistas(api, r) {
    api.atualizar?.(r.id, x => {
      x.coracaoVisto = true;
    });
    api.st?.gravar('bem-vindo-' + r.id, true);
    api.marcarLidas?.(m => m.reg === r.id && m.cod === 'LS-0317');
  }

  // codigo: módulo (lib/modulos.js) ou role fora do catálogo; demo: registro da conta demo completa.
  const PAPEIS = Object.freeze([
    { codigo: 'adm', nome: 'ADM', ico: '🛡️', sub: 'SuperADM · Dashboard ADM', destino: 'dashboard-adm/index.html#/' },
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
      sessao: r => ({ id: r.id }),
      destino: r => 'app/dashboard/compradores/index.html#/c/' + encodeURIComponent(r.id) + '/area'
    },
    { codigo: 'advogados', nome: 'Advogado', ico: '⚖️', demo: 'ADV-0105', sub: 'Ativo' },
    { codigo: 'correspondentes', nome: 'Correspondente bancário', ico: '🏦', demo: 'COR-0001', sub: 'Ativo' },
    { codigo: 'fotografos', nome: 'Fotógrafo', ico: '📷', demo: 'FOT-0001', sub: 'Ativo' },
    { codigo: 'investidores', nome: 'Investidor', ico: '📈', demo: 'INV-0006', sub: 'Em compra, com atendimento' },
    { codigo: 'locatarios', nome: 'Locatário', ico: '🔑', demo: 'LOC-0005', sub: 'Cadastro aprovado para locação' },
    { codigo: 'administradoras', nome: 'Administradora', ico: '🏢', demo: 'ADMI-0009', sub: 'Ativa' }
  ].map(p => {
    const modulo = LS.modulos?.obter?.(p.codigo);
    return Object.freeze({
      ns: modulo?.ns || '',
      api: modulo ? 'Api' + p.codigo[0].toUpperCase() + p.codigo.slice(1) : '',
      destino: modulo ? modulo.caminho + area : '',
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

  // ---------- última página de cada role (item 51, pedido do Roberto, 21/12/2026) ----------
  // Ex.: advogado na Home troca para a ADM; ao voltar para advogado, abre a Home de novo.
  // Guarda por role e por conta (role|registro) a última página aberta: outra situação da mesma role não apaga a da demo.
  const CHAVE_ULTIMA = 'ls-contas-demo:ultima-pagina';
  const SEM_GUARDAR = /\/prototipo\/entrar-como\.html$|\/app\/login\//;
  // Conta desta aba (role|registro). Muda só por ação nesta aba. Se outra aba trocar a conta no localStorage,
  // esta aba não grava mais a URL dela na conta da outra (achado do Testador, item 51: pagehide da aba antiga).
  const chaveDe = eu => (eu ? eu.papel.codigo + '|' + (eu.reg || '') : '');
  let contaAba = chaveDe(atual());
  let trocadaPorOutraAba = false;
  window.addEventListener('storage', ev => {
    if (ev.key !== null && !/sessao/.test(ev.key)) return;
    if (chaveDe(atual()) !== contaAba) trocadaPorOutraAba = true;
  });
  function lembrarPagina() {
    if (SEM_GUARDAR.test(location.pathname)) return;
    const eu = atual();
    const chave = chaveDe(eu);
    if (chave !== contaAba) {
      if (trocadaPorOutraAba) return;
      contaAba = chave;
    }
    if (!eu) return;
    const paginas = lerJson(CHAVE_ULTIMA) || {};
    if (paginas[chave] === location.href) return;
    paginas[chave] = location.href;
    try {
      localStorage.setItem(CHAVE_ULTIMA, JSON.stringify(paginas));
    } catch (e) {
      // Sem espaço no navegador: entra pelo destino padrão da role.
    }
  }
  // URL guardada da role, só se for da mesma conta e deste portal; senão, '' (vale o destino padrão).
  function ultimaPagina(codigo, reg) {
    const url = String((lerJson(CHAVE_ULTIMA) || {})[codigo + '|' + (reg || '')] || '');
    return url && url.startsWith(new URL(LS.raiz, location.href).href) ? url : '';
  }
  lembrarPagina();
  window.addEventListener('hashchange', lembrarPagina);
  // Depois dos outros ouvintes: o redesenho causado por outra aba chega antes do aviso 'storage' desta aba.
  window.addEventListener('ls:render', () => setTimeout(lembrarPagina, 0));
  window.addEventListener('pagehide', lembrarPagina);

  // ---------- só na página entrar-como.html: carrega os módulos, prepara os cenários e troca a conta ----------
  // Mesma base do Dashboard ADM, antes dos módulos.
  const BASE = ['lib/kit/ls-campos.js', 'lib/kit/ls-enter.js', 'lib/termos-cadastros.js', 'lib/kit/ls-cadastro.js', 'lib/kit/ls-api.js'];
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
  }

  // Entra como a conta demo da role (reg vazio) ou como um registro da semente (reg).
  async function entrar(codigo, reg) {
    const p = obter(codigo);
    if (!p) throw new Error('Role desconhecida: ' + codigo);
    await carregar();
    sairDeTudo();
    if (p.codigo === 'adm') {
      const demo = LS.auth?.demo;
      if (!demo || !(await LS.auth.entrar(demo.usuario, demo.senha))) throw new Error('Acesso da ADM indisponível.');
      return ultimaPagina(p.codigo, 'SuperADM') || LS.raiz + p.destino;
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
    return ultimaPagina(p.codigo, r.id) || LS.raiz + (typeof p.destino === 'function' ? p.destino(r) : p.destino);
  }

  const pagina = (codigo, reg) => {
    const url = new URL('prototipo/entrar-como.html', LS.raiz);
    if (codigo) url.searchParams.set('papel', codigo);
    if (reg) url.searchParams.set('reg', reg);
    return url.href;
  };

  LS.contasDemo = Object.freeze({ PAPEIS, obter, atual, nomeDe, registros, podeEntrar, carregar, lista, entrar, sairDeTudo, pagina, lembrarPagina, ultimaPagina });
})();
