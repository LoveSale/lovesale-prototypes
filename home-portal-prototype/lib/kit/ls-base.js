/* Love Sale · Design Kit · núcleo (ls-base.js)
   Tudo o que é igual em todos os módulos: escape de texto, ícones, armazenamento,
   máscaras, validações, rotas, ações de clique, pop-up, mensagem Love Sale e aviso rápido.
   Regra: um componente com a mesma finalidade tem o mesmo HTML e as mesmas classes em todos os módulos.
   As classes vêm de Advogados/Fotógrafos e não podem ser renomeadas (ver styles/kit/). */
(() => {
  'use strict';
  const LS = (window.LS = window.LS || {});

  // ---------- texto ----------
  LS.esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  LS.dig = v => String(v ?? '').replace(/\D/g, '');
  LS.vazio = v => v == null || v === false || (Array.isArray(v) ? !v.length : typeof v === 'string' ? !v.trim() : false);
  LS.iniciais = nome =>
    String(nome || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(x => x[0])
      .join('')
      .toUpperCase() || 'LS';
  LS.primeiroNome = nome =>
    String(nome || '')
      .trim()
      .split(/\s+/)[0] || '';
  LS.agora = () =>
    new Date()
      .toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      .replace(',', '');
  LS.hoje = () => new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  // ---------- caminho dos arquivos (funciona aberto direto no computador e publicado) ----------
  const scriptAtual = document.currentScript && document.currentScript.src;
  LS.raiz = scriptAtual ? scriptAtual.replace(/lib\/kit\/ls-base\.js.*$/, '') : new URL('/', location.href).href;
  LS.asset = nome => LS.raiz + 'public/assets/' + nome;
  // Cores para canvas e imagens SVG (data:), onde var(--ls-*) não funciona: lê o valor do token na página.
  // LS.cor('--ls-azul') → '#1A3A8F'. Nos desenhos, escreva 'cor:azul' e passe o texto por LS.resolverCores.
  LS.cor = token => {
    try {
      return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    } catch {
      return '';
    }
  };
  LS.resolverCores = texto => String(texto).replace(/cor:([a-z0-9-]+)/g, (_, nome) => LS.cor('--ls-' + nome));

  // ---------- ícones (mesmos SVG dos módulos aprovados) ----------
  const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  LS.icones = Object.freeze({
    coracao:
      '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.2 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.7 0 5.8 3.8 4.4 7.2C19.5 16.4 12 21 12 21z" fill="#E02424"></path></svg>',
    pessoa: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    balao: svg('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
    sair: svg('<path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>'),
    sino: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    ficha: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16a3.4 3.4 0 0 1 6.4 0M14 10h4M14 13h3"/>'),
    seta: svg('<path d="m7 10 5 5 5-5"/>'),
    certo: svg('<path d="M5 12l5 5L20 7"/>'),
    alerta: svg('<path d="M12 8v5m0 4h.01M12 3l10 18H2z"/>'),
    aviso: svg('<path d="M4 17h16l-2-3v-4a6 6 0 0 0-12 0v4zM10 21h4"/>'),
    documento: svg('<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 12h6M9 16h6"/>'),
    cadastrados: svg(
      '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17a3.5 3.5 0 0 1 7 0"/><path d="M15 9h3M15 12h3M15 15h2"/>'
    ),
    balanca: svg('<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0z"/><path d="m19 7-3 7a3 3 0 0 0 6 0z"/>'),
    camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    locacao: svg('<circle cx="7.5" cy="15.5" r="4"/><path d="m10.5 12.5 9-9m-3.5 3.5 3 3m-5.5-.5 2 2"/>'),
    banco: svg('<path d="M3 9.5 12 4l9 5.5"/><path d="M4 10h16M6 10v8M10 10v8M14 10v8M18 10v8M3 20h18"/>'),
    filtro: svg('<path d="M3 5h18l-7 8.5V19l-4 2v-7.5z"/>'),
    dinheiro: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9v.01M18 15v.01"/>'),
    leilao: svg(
      '<g transform="rotate(35 8 7)"><rect x="3" y="4" width="10" height="6" rx="1"/><path d="M5 4v6m6-6v6M8 10v9"/></g><path d="M2 21h10"/><circle cx="18" cy="17" r="5"/><path d="M19.5 14.5h-2a1.25 1.25 0 0 0 0 2.5h1a1.25 1.25 0 0 1 0 2.5h-2M18 13.5v1m0 5v1"/>'
    ),
    // Líderes de Vendas: pessoa com estrela (quem forma e orienta a equipe)
    lider: svg(
      '<circle cx="9" cy="8" r="3.6"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="m18 3 1.2 2.5 2.8.4-2 1.9.5 2.7-2.5-1.3-2.5 1.3.5-2.7-2-1.9 2.8-.4z"/>'
    ),
    // Corretores: pessoa sob o telhado (quem atende e vende os imóveis da rede)
    corretor: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><circle cx="12" cy="12.5" r="2.4"/><path d="M8 20a4 4 0 0 1 8 0"/>'),
    upload: svg('<path d="M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5"/>')
  });

  // ---------- armazenamento local separado por módulo ----------
  // Nunca guardar senha em texto puro. Este armazenamento é só do protótipo; no sistema real, tudo vem da API.
  // LS.aoGravar permite que a sincronização entre navegadores acompanhe as gravações sem mudar os módulos.
  const ouvintesGravar = [];
  LS.aoGravar = fn => {
    ouvintesGravar.push(fn);
    return () => {
      const i = ouvintesGravar.indexOf(fn);
      if (i >= 0) ouvintesGravar.splice(i, 1);
    };
  };
  // Códigos gerados pelo navegador (proximoCodigo, mensagens e consultas) ganham uma origem própria.
  // Assim dois navegadores que gerarem o mesmo código são reconhecidos como registros diferentes.
  LS.origensNovas = new Map();
  LS.marcarNovo = (ns, chave, id) => {
    const carimbo = String(Date.now()).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 10);
    LS.origensNovas.set(ns + '|' + chave + '|' + id, 'novo-' + carimbo);
  };
  LS.origemNova = (ns, chave, id) => LS.origensNovas.get(ns + '|' + chave + '|' + id) || '';
  // ---------- uma conta por navegador (17/12/2026) ----------
  // A sessão da ADM (lib/auth/sessao.js) e a de cada cadastro (<ns>:sessao) não ficam abertas juntas.
  // Entrar ou criar conta num cadastro encerra a ADM e os outros cadastros; entrar na ADM encerra os cadastros.
  // Sessões já duplicadas de antes: vale a última conta que entrou (ls-conta-ativa-v1); sem registro, fica a ADM.
  const CHAVE_ADM = 'ls-homepage-sessao-v2';
  const CHAVE_CONTA = 'ls-conta-ativa-v1';
  const lerJson = k => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch (e) {
      return null;
    }
  };
  const apagarChave = k => {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      /* sem armazenamento: nada para apagar */
    }
  };
  const marcarConta = tipo => {
    try {
      localStorage.setItem(CHAVE_CONTA, JSON.stringify({ tipo, em: Date.now() }));
    } catch (e) {
      /* sem armazenamento */
    }
  };
  const nsCadastros = () => (LS.modulos?.lista || []).map(m => m.ns);
  const logadoNoCadastro = ns => !!lerJson(ns + ':sessao')?.email;
  LS.contaUnica = Object.freeze({
    entrouCadastro(ns) {
      apagarChave(CHAVE_ADM);
      nsCadastros().filter(outro => outro !== ns && logadoNoCadastro(outro)).forEach(outro => apagarChave(outro + ':sessao'));
      marcarConta(ns);
    },
    entrouAdm() {
      nsCadastros().filter(logadoNoCadastro).forEach(ns => apagarChave(ns + ':sessao'));
      marcarConta('adm');
    },
    // Encerra qualquer conta aberta neste navegador (ex.: o gestor clicou em Cadastre-se para testar um cadastro).
    sairDeTudo() {
      apagarChave(CHAVE_ADM);
      nsCadastros().filter(logadoNoCadastro).forEach(ns => apagarChave(ns + ':sessao'));
      apagarChave(CHAVE_CONTA);
    },
    admLogada: () => !!lerJson(CHAVE_ADM)
  });
  (function resolverDuplicadas() {
    const cadastros = nsCadastros().filter(logadoNoCadastro);
    const adm = !!lerJson(CHAVE_ADM);
    if (cadastros.length + (adm ? 1 : 0) <= 1) return;
    const ultima = lerJson(CHAVE_CONTA)?.tipo;
    if (ultima && ultima !== 'adm' && cadastros.includes(ultima)) LS.contaUnica.entrouCadastro(ultima);
    else LS.contaUnica.entrouAdm();
  })();

  LS.store = ns => ({
    ler(k, padrao) {
      try {
        const v = localStorage.getItem(ns + ':' + k);
        return v == null ? padrao : JSON.parse(v);
      } catch (e) {
        return padrao;
      }
    },
    gravar(k, v) {
      try {
        // Entrada nova numa conta de cadastro (e-mail novo na sessão): encerra as outras contas deste navegador.
        const entrou = k === 'sessao' && v?.email && String(lerJson(ns + ':sessao')?.email || '').toLowerCase() !== String(v.email).toLowerCase();
        localStorage.setItem(ns + ':' + k, JSON.stringify(v));
        if (entrou && nsCadastros().includes(ns)) LS.contaUnica.entrouCadastro(ns);
        for (const fn of ouvintesGravar) {
          try {
            fn(ns, k, v);
          } catch (e) {
            /* um ouvinte com erro não impede a gravação local */
          }
        }
        return true;
      } catch (e) {
        return false;
      }
    },
    apagar(k) {
      try {
        localStorage.removeItem(ns + ':' + k);
      } catch (e) {
        /* idem */
      }
    },
    aoAlterarEmOutraAba(chaves, fn) {
      const locais = chaves.map(k => ns + ':' + k);
      window.addEventListener('storage', ev => {
        if (ev.storageArea === localStorage && locais.includes(ev.key)) fn();
      });
    }
  });

  // ---------- máscaras e exemplos de preenchimento (placeholder) ----------
  LS.exemplos = Object.freeze({
    cpf: '000.000.000-00',
    cnpj: '00.000.000/0000-00',
    rg: '00.000.000-0',
    cep: '00000-000',
    tel: '(00) 00000-0000',
    data: 'dd/mm/aaaa',
    hora: '00:00',
    email: 'email@exemplo.com',
    moeda: 'R$ 0,00',
    agencia: '0000',
    conta: '00000000-0',
    creci: '000.000'
  });
  LS.mascara = (tipo, v) => {
    const x = LS.dig(v);
    switch (tipo) {
      case 'cpf':
        return x
          .slice(0, 11)
          .replace(/^(\d{3})(\d)/, '$1.$2')
          .replace(/^(\d{3}\.\d{3})(\d)/, '$1.$2')
          .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
      case 'rg':
        return x
          .slice(0, 9)
          .replace(/^(\d{2})(\d)/, '$1.$2')
          .replace(/^(\d{2}\.\d{3})(\d)/, '$1.$2')
          .replace(/(\.\d{3})(\d)$/, '$1-$2');
      case 'cnpj':
        return x
          .slice(0, 14)
          .replace(/^(\d{2})(\d)/, '$1.$2')
          .replace(/^(\d{2}\.\d{3})(\d)/, '$1.$2')
          .replace(/^(\d{2}\.\d{3}\.\d{3})(\d)/, '$1/$2')
          .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
      case 'cep':
        return x.slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
      case 'tel':
        return x
          .slice(0, 11)
          .replace(/^(\d{2})(\d)/, '($1) $2')
          .replace(/(\d{4,5})(\d{4})$/, '$1-$2');
      case 'data':
        return x
          .slice(0, 8)
          .replace(/^(\d{2})(\d)/, '$1/$2')
          .replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
      case 'moeda': {
        if (!x) return '';
        const n = (Number(x) / 100).toFixed(2).split('.');
        return 'R$ ' + n[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + n[1];
      }
      case 'creci':
        return x.slice(0, 6).replace(/(\d)(\d{3})$/, '$1.$2'); // número do CRECI (Líderes de Vendas)
      case 'hora':
        return x.slice(0, 4).replace(/^(\d{2})(\d)/, '$1:$2');
      case 'num':
        return x;
      case 'ref':
        return String(v ?? '')
          .toUpperCase()
          .replace(/[^A-Z0-9-]/g, '')
          .slice(0, 8); // código de convite (LID-0001, CRT-0005, ADM)
      default:
        return v;
    }
  };
  // Esconde o meio de documentos e telefones nas grades e fichas (o dado completo só no backend autorizado).
  LS.mascarar = (tipo, v) => {
    const x = LS.dig(v);
    if (tipo === 'email') return String(v || '').replace(/^(.{1,2})[^@]*(@.*)$/, '$1•••$2');
    if (tipo === 'data') return x.length === 8 ? '••/••/' + x.slice(4) : x ? '••••' : '';
    if (tipo === 'rg') return String(v || '').trim() ? '••.•••.' + x.slice(5, 8).padEnd(3, '•') + '-•' : '';
    if (!x) return '';
    if (tipo === 'cpf' || (tipo === 'doc' && x.length === 11)) return '•••.' + x.slice(3, 6) + '.•••-••';
    if (tipo === 'cnpj' || (tipo === 'doc' && x.length === 14)) return '••.' + x.slice(2, 5) + '.•••/' + x.slice(8, 12) + '-••';
    if (tipo === 'tel' && x.length < 10) return '••••-' + x.slice(-4); // telefone sem DDD
    if (tipo === 'tel') return '(' + x.slice(0, 2) + ') ' + x.slice(2, 3) + '••••-' + x.slice(-4);
    if (tipo === 'conta') return '•••' + x.slice(-3);
    return v;
  };

  // ---------- validações ----------
  LS.DDDS =
    '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(
      ' '
    );
  // Regras oficiais (dígito verificador do CPF/CNPJ e DDD em uso). Guardadas para o sistema real.
  LS.validoOficial = Object.freeze({
    cpf(v) {
      const s = LS.dig(v);
      if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;
      for (let n = 9; n < 11; n++) {
        let soma = 0;
        for (let i = 0; i < n; i++) soma += +s[i] * (n + 1 - i);
        if (+s[n] !== ((soma * 10) % 11) % 10) return false;
      }
      return true;
    },
    cnpj(v) {
      const s = LS.dig(v);
      if (s.length !== 14 || /^(\d)\1+$/.test(s)) return false;
      for (const p of [
        [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
        [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      ]) {
        const r = p.reduce((a, w, i) => a + w * +s[i], 0) % 11;
        if (+s[p.length] !== (r < 2 ? 0 : 11 - r)) return false;
      }
      return true;
    },
    // telefone com DDD brasileiro que existe (11 a 99, sem 0 no segundo dígito… e só os DDDs em uso); celular com 11 dígitos começa com 9
    tel: v => {
      const n = LS.dig(v);
      return [10, 11].includes(n.length) && LS.DDDS.includes(n.slice(0, 2)) && (n.length === 10 || n[2] === '9');
    }
  });
  // Fase de protótipo (16/12/2026): CPF, CNPJ e telefone aceitam qualquer combinação de dígitos,
  // desde que tenham a quantidade oficial (CPF 11, CNPJ 14, telefone 10 ou 11 com DDD). A máscara continua a mesma.
  // Para voltar às regras oficiais, troque LS.modoPrototipo para false.
  LS.modoPrototipo = true;
  const tamanho = (v, aceitos) => aceitos.includes(LS.dig(v).length);
  LS.valido = Object.freeze({
    cpf: v => (LS.modoPrototipo ? tamanho(v, [11]) : LS.validoOficial.cpf(v)),
    cnpj: v => (LS.modoPrototipo ? tamanho(v, [14]) : LS.validoOficial.cnpj(v)),
    email: v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v || '')),
    cep: v => LS.dig(v).length === 8,
    tel: v => (LS.modoPrototipo ? tamanho(v, [10, 11]) : LS.validoOficial.tel(v)),
    data(v) {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v || ''));
      if (!m) return false;
      const d = new Date(+m[3], +m[2] - 1, +m[1]);
      return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1;
    },
    idade(v) {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v || ''));
      if (!m) return -1;
      const n = new Date();
      let i = n.getFullYear() - +m[3];
      if (n.getMonth() + 1 < +m[2] || (n.getMonth() + 1 === +m[2] && n.getDate() < +m[1])) i--;
      return i;
    }
  });

  // ---------- ações de clique (data-act) ----------
  // Cada módulo registra: LS.acao('nome', (el, ev) => {...}). Um só ouvinte para a página inteira.
  // Na ADM todos os cadastros dividem a página: nome repetido desligaria o botão de outro módulo sem erro.
  // Por isso a repetição fica em LS.acoesDuplicadas e gera aviso no console. Use o prefixo da sigla
  // (ex.: 'lid-aprovar') e passe { substituir: true } só quando a troca for intencional.
  const acoes = {};
  const duplicadas = [];
  LS.acao = (nome, fn, opcoes = {}) => {
    if (Object.hasOwn(acoes, nome) && acoes[nome] !== fn && !opcoes.substituir) {
      duplicadas.push(nome);
      console.warn('[LS.acao] ação "' + nome + '" registrada de novo; a anterior foi substituída.');
    }
    acoes[nome] = fn;
  };
  LS.acoes = acoes;
  LS.acoesDuplicadas = duplicadas;
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el || el.hasAttribute('disabled')) return;
    const fn = acoes[el.dataset.act];
    if (fn) {
      ev.preventDefault();
      fn(el, ev);
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !document.getElementById('modal')?.hidden) LS.fecharModal();
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role="button"][data-act]')) {
      ev.preventDefault();
      ev.target.click();
    }
  });

  // ---------- ações da grade: uma linha só, o excedente entra no botão "Mais..." ----------
  // Cada linha de ações (.g-acoes) mostra o máximo de botões que couber. O resto fica no
  // "Mais...", que abre um balão preso ao botão (mesmos botões, mesmas ações).
  const acoesOcultas = [];

  // Balão ancorado: fecha com Escape, com o X ou com um clique fora. Some quando a tela é redesenhada.
  // Rolagem e mudança de tamanho reposicionam o balão junto do botão (antes fechavam: com mouse de rolagem
  // suave ou rolagem dentro do próprio balão, ele abria e fechava na hora · relato do gestor, 16/12/2026).
  // Só fecha se o botão sair da tela.
  let balao = null;
  let ancoraBalao = null;
  // data-manter-balao: ferramenta aberta junto com o balão (editor de balões). Mexer nela não fecha o "Mais..." (23/12/2026).
  const mantemBalao = ev => !!ev.target.closest?.('[data-manter-balao]');
  const escBalao = ev => {
    if (ev.key === 'Escape' && !mantemBalao(ev)) fecharBalao();
  };
  const foraDoBalao = ev => {
    if (balao && !balao.contains(ev.target) && !mantemBalao(ev)) fecharBalao();
  };
  const seguirAncora = () => {
    if (!balao) return;
    const alvo = ancoraBalao?.isConnected ? ancoraBalao.getBoundingClientRect() : null;
    if (!alvo || alvo.bottom < 0 || alvo.top > window.innerHeight) {
      fecharBalao();
      return;
    }
    posicionarBalao(balao, alvo);
  };
  function fecharBalao() {
    if (!balao) return;
    balao.remove();
    balao = null;
    ancoraBalao = null;
    document.removeEventListener('click', foraDoBalao, true);
    document.removeEventListener('keydown', escBalao, true);
    window.removeEventListener('scroll', seguirAncora, true);
    window.removeEventListener('resize', seguirAncora);
  }
  function posicionarBalao(caixa, alvo) {
    caixa.style.maxHeight = '';
    const largura = caixa.offsetWidth;
    // Painel lateral aberto (testes ou editor de balões): a página encolhe pela direita e o balão fica no espaço que sobra.
    const reservado = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
    const limite = window.innerWidth - reservado - 10;
    const esquerda = Math.max(10, Math.min(limite - largura, alvo.right - largura));
    // Abre para baixo; se não couber embaixo e houver mais espaço em cima, abre para cima (seta embaixo).
    const espacoAbaixo = window.innerHeight - alvo.bottom - 20;
    const espacoAcima = alvo.top - 20;
    const acima = caixa.offsetHeight > espacoAbaixo && espacoAcima > espacoAbaixo;
    caixa.style.maxHeight = Math.max(120, acima ? espacoAcima : espacoAbaixo) + 'px';
    caixa.classList.toggle('acima', acima);
    const altura = caixa.offsetHeight;
    const topo = acima ? alvo.top - altura - 10 : alvo.bottom + 10;
    caixa.style.left = esquerda + 'px';
    caixa.style.top = topo + 'px';
    caixa.style.setProperty('--seta', Math.max(16, Math.min(largura - 16, alvo.left + alvo.width / 2 - esquerda)) + 'px');
  }
  LS.fecharBalao = fecharBalao;
  // Um painel lateral abriu ou fechou: a tabela mudou de tamanho. Traz a linha de volta para a tela, sem fechar o balão.
  LS.ajustarBalao = () => {
    ancoraBalao?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    seguirAncora();
  };
  LS.balao = ({ ancora, titulo, sub = '', html }) => {
    fecharBalao();
    const caixa = document.createElement('div');
    caixa.className = 'gb-balao';
    caixa.setAttribute('role', 'dialog');
    caixa.setAttribute('aria-label', titulo);
    caixa.innerHTML =
      '<div class="gb-balao-cab"><b>' +
      LS.esc(titulo) +
      '</b>' +
      LS.botaoFechar({ act: '', cls: 'gb-balao-x' }) + '</div>' +
      (sub ? '<div class="gb-balao-sub">' + LS.esc(sub) + '</div>' : '') +
      '<div class="gb-balao-grade">' +
      html +
      '</div>';
    document.body.appendChild(caixa);
    posicionarBalao(caixa, ancora.getBoundingClientRect());
    caixa.querySelector('.gb-balao-x').addEventListener('click', fecharBalao);
    caixa.addEventListener('click', ev => {
      if (ev.target.closest('[data-act]')) fecharBalao();
    });
    balao = caixa;
    ancoraBalao = ancora;
    window.addEventListener('scroll', seguirAncora, true);
    window.addEventListener('resize', seguirAncora);
    // O clique que abriu o balão não pode fechá-lo na mesma hora.
    setTimeout(() => {
      if (balao !== caixa) return;
      document.addEventListener('click', foraDoBalao, true);
      document.addEventListener('keydown', escBalao, true);
    }, 0);
    return caixa;
  };

  LS.acao('g-mais', el => abrirMais(el));
  function abrirMais(el) {
    const dados = acoesOcultas[Number(el.dataset.mais)] || { html: [], nome: '', cod: '' };
    // Trava de segurança: o balão só abre com as ações do registro da própria linha.
    const codLinha = el.closest('.g-acoes')?.querySelector('[data-id]')?.dataset.id || '';
    if (codLinha && dados.cod && codLinha !== dados.cod) {
      console.error('Mais ações: o balão não corresponde à linha ' + codLinha + '.');
      return;
    }
    const total = dados.html.length;
    const partes = [dados.nome, dados.cod].filter(Boolean).join(' · ');
    const sub = partes + (total ? (partes ? ' · ' : '') + total + (total === 1 ? ' ação' : ' ações') : '');
    LS.balao({ ancora: el, titulo: 'Mais ações', sub, html: dados.html.join('') });
  }
  const botaoMais = (quantidade, indice) =>
    '<button type="button" class="gb mais" data-act="g-mais" data-mais="' +
    indice +
    '"><span class="gb-mais-ico" aria-hidden="true">+</span><span class="gb-mais-txt">Mais...</span>' +
    '<span class="gb-mais-n">+' +
    quantidade +
    '</span></button>';
  function agruparAcoes(raiz) {
    raiz.querySelectorAll('.g-acoes').forEach(linha => {
      const resto = linha.querySelector('button.gb[data-resto]'); // botão do módulo que abre as ações que não couberem
      const botoes = [...linha.querySelectorAll('button.gb:not([data-resto])')];
      if (!botoes.length) return;
      let vao = parseFloat(getComputedStyle(linha).columnGap) || 0;
      // Espaço real da célula: se a tabela já passou da largura do painel, o "+" absorve a diferença.
      let disponivel = linha.clientWidth;
      const celula = linha.closest('td');
      const tabela = linha.closest('table');
      const painel = linha.closest('.gpad');
      if (celula && tabela && painel) {
        const outrasColunas = tabela.getBoundingClientRect().width - celula.getBoundingClientRect().width;
        disponivel = Math.max(120, painel.clientWidth - 28 - outrasColunas - 12);
      }
      if (resto) {
        const { marginLeft, marginRight } = getComputedStyle(resto);
        vao += (parseFloat(marginLeft) || 0) + (parseFloat(marginRight) || 0);
        disponivel -= resto.getBoundingClientRect().width + vao;
      }
      let soma = 0;
      let cabem = 0;
      for (const botao of botoes) {
        const largura = botao.getBoundingClientRect().width;
        if (soma + largura > disponivel) break;
        soma += largura + vao;
        cabem++;
      }
      if (cabem >= botoes.length) return;
      if (resto) {
        botoes.slice(Math.max(2, cabem)).forEach(botao => botao.remove());
        return;
      }
      // Reserva o espaço do "Mais..." antes de decidir quantos ficam.
      const molde = document.createElement('div');
      molde.innerHTML = botaoMais(botoes.length - cabem, -1);
      const provisorio = molde.firstElementChild;
      provisorio.style.visibility = 'hidden';
      linha.appendChild(provisorio);
      const larguraMais = provisorio.getBoundingClientRect().width;
      provisorio.remove();
      while (cabem > 1 && soma + larguraMais > disponivel) {
        cabem--;
        soma -= botoes[cabem].getBoundingClientRect().width + vao;
      }
      const sobra = botoes.slice(cabem);
      if (!sobra.length) return;
      const tr = linha.closest('tr');
      const celulas = tr ? [...tr.querySelectorAll('td')] : [];
      const nome =
        tr?.dataset.nome ||
        tr?.querySelector('.nm')?.textContent.trim() ||
        celulas[1]?.querySelector('b')?.textContent.trim() ||
        celulas[0]?.querySelector('b')?.textContent.trim() ||
        '';
      // O índice é lido ANTES do push: o "Mais..." desta linha aponta para as ações desta linha.
      const indice = acoesOcultas.length;
      acoesOcultas.push({
        html: sobra.map(botao => botao.outerHTML),
        nome,
        cod: botoes.find(botao => botao.dataset.id)?.dataset.id || ''
      });
      sobra.forEach(botao => botao.remove());
      linha.insertAdjacentHTML('beforeend', botaoMais(sobra.length, indice));
    });
  }

  // ---------- dica (tooltip) de elementos com data-dica ----------
  // Regra do kit: ação que espera a ADM usa LS.ui.gb({ destaque }) → data-dica explica que a ação é dela.
  let dicaEl = null;
  const esconderDica = () => {
    if (dicaEl) dicaEl.hidden = true;
  };
  const mostrarDica = alvo => {
    if (!dicaEl) {
      dicaEl = document.createElement('div');
      dicaEl.id = 'ls-dica';
      dicaEl.setAttribute('role', 'tooltip');
      document.body.appendChild(dicaEl);
    }
    dicaEl.textContent = alvo.dataset.dica;
    dicaEl.hidden = false;
    dicaEl.classList.remove('abaixo');
    const r = alvo.getBoundingClientRect(),
      d = dicaEl.getBoundingClientRect();
    let x = r.left + r.width / 2 - d.width / 2;
    x = Math.max(8, Math.min(x, window.innerWidth - d.width - 8));
    let y = r.top - d.height - 10;
    if (y < 8) {
      y = r.bottom + 10;
      dicaEl.classList.add('abaixo');
    }
    dicaEl.style.left = x + 'px';
    dicaEl.style.top = y + 'px';
    dicaEl.style.setProperty('--seta', r.left + r.width / 2 - x + 'px');
  };
  ['mouseover', 'focusin'].forEach(ev =>
    document.addEventListener(ev, e => {
      const a = e.target.closest?.('[data-dica]');
      if (a && a.dataset.dica) mostrarDica(a);
      else esconderDica();
    })
  );
  document.addEventListener('mouseout', e => {
    const a = e.target.closest?.('[data-dica]');
    if (a && !a.contains(e.relatedTarget)) esconderDica();
  });
  document.addEventListener('focusout', esconderDica);
  window.addEventListener('scroll', esconderDica, true);

  // ---------- rotas por endereço (#/…) — cada tela tem um endereço próprio ----------
  LS.rota = () => (location.hash.replace(/^#\/?/, '') || '').split('?')[0];
  // depois(): roda depois que a nova tela aparece (ex.: abrir uma mensagem sobre a tela nova)
  LS.ir = (r, depois) => {
    LS._depoisIr = depois || null;
    const novo = '#/' + String(r).replace(/^#?\/?/, '');
    if (location.hash === novo) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = novo;
  };

  // Saiu da conta: toda role vai para a Home (22/12/2026). Todo LS.acao('sair') termina aqui.
  // replace: o Voltar do navegador não reabre a tela da conta encerrada.
  LS.irHome = () => location.replace(LS.raiz + 'index.html');

  // ---------- montagem da página ----------
  // O módulo define LS.app = { render(rota) → HTML, tela() → {id, nome}, ... }.
  LS.render = () => {
    const app = LS.app;
    if (!app) return;
    const el = document.getElementById('app');
    // Redesenho sem clique (sincronização, gravação em outra aba): o menu lateral mantém a rolagem e o
    // balão do "Mais..." continua aberto na mesma linha. Antes o menu voltava ao topo e o balão fechava.
    const rolagens = [...el.querySelectorAll('.db-lateral, [data-manter-rolagem]')].map(caixa => caixa.scrollTop);
    const maisAberto = balao && ancoraBalao?.dataset.act === 'g-mais' ? acoesOcultas[Number(ancoraBalao.dataset.mais)]?.cod || '' : '';
    fecharBalao();
    const mensagem = LS.ui?.telaMensagemCadastro?.();
    const html = mensagem || app.render(LS.rota());
    // Área de trabalho para quem só tem a conta/cadastro básico em andamento (lib/kit/ls-cadastro.js · UI.areaDoBasico).
    el.innerHTML = mensagem || LS.ui?.areaDoBasico?.(app, html, LS.rota()) || html;
    acoesOcultas.length = 0;
    agruparAcoes(el);
    el.querySelectorAll('.db-lateral, [data-manter-rolagem]').forEach((caixa, i) => {
      if (rolagens[i]) caixa.scrollTop = rolagens[i];
    });
    if (maisAberto) {
      const novo = [...el.querySelectorAll('button.gb.mais[data-mais]')].find(botao => acoesOcultas[Number(botao.dataset.mais)]?.cod === maisAberto);
      if (novo) abrirMais(novo);
    }
    document.title = 'Love Sale · ' + (mensagem ? 'Mensagem de cadastro' : app.tela?.().nome || 'Cadastros');
    window.dispatchEvent(new CustomEvent('ls:render', { detail: app.tela?.() }));
  };
  window.addEventListener('hashchange', () => {
    esconderDica();
    LS.fecharModal();
    LS.render();
    window.scrollTo(0, 0);
    const d = LS._depoisIr;
    LS._depoisIr = null;
    if (d) d();
  });

  // ---------- pop-up único (#modal .mcaixa) ----------
  // botoes: [{ txt, cls:'verm'|'azul'|'verde'|'contorno'…, fn(caixa) → false mantém aberto }]
  let botoesAtuais = [];
  let focoModal;
  // Padrão dos pop-ups (22/12/2026): sair (Cancelar, Fechar, Voltar) fica à ESQUERDA e confirmar (Enviar, Aprovar,
  // Salvar) fica à DIREITA, em qualquer ordem que o módulo passe. O texto decide o lado; `lado: 'esquerda' | 'direita'` só para exceção.
  const TEXTO_DE_SAIDA = /^[^\p{L}]*(cancelar|fechar|voltar)(?!\p{L})/iu;
  const PESO_CONFIRMAR = { contorno: 0, verm: 1 };
  // Botão colorido com ação própria (ex.: "Cancelar pedido" em vermelho) é uma confirmação, não uma saída.
  const temAcaoForte = b => !!b.fn && !!b.cls && b.cls !== 'contorno';
  LS.ladoDoBotao = b => b.lado || (TEXTO_DE_SAIDA.test(b.txt) && !temAcaoForte(b) ? 'esquerda' : 'direita');
  const ordenarBotoes = botoes => {
    const lista = botoes.map((b, i) => ({ b, i, lado: LS.ladoDoBotao(b) }));
    const saida = lista.filter(x => x.lado === 'esquerda');
    const confirmar = lista.filter(x => x.lado === 'direita');
    if (!saida.length || !confirmar.length) return lista.map(x => ({ ...x, lado: 'direita' }));
    // Entre vários botões de confirmar, o principal (cor cheia) é o último da direita.
    const peso = x => PESO_CONFIRMAR[x.b.cls] ?? 2;
    // Com `lado` escolhido à mão, a ordem do módulo é mantida (ex.: Anterior · Já li · Próxima).
    if (botoes.some(b => b.lado)) return [...saida, ...confirmar];
    return [...saida, ...confirmar.sort((x, y) => peso(x) - peso(y))];
  };
  // O [X] de fechar é um só em todos os pop-ups, cartas, termos, tutorial e balões. `cls` só posiciona.
  LS.botaoFechar = ({ act = 'mfechar', cls = 'x' } = {}) =>
    '<button type="button" class="' + cls + '"' + (act ? ' data-act="' + act + '"' : '') + ' aria-label="Fechar">✕</button>';
  // Só o desenho da caixa (o Design Kit mostra parado). Nas telas, use LS.modal.
  LS.modalHTML = ({ titulo, corpo, botoes = [], largo = false }) =>
    '<div class="mcaixa' +
    (largo || botoes.length > 2 ? ' mc-largo' : '') + // três botões cabem numa linha só
    '" role="dialog" aria-modal="true" aria-label="' +
    LS.esc(titulo) +
    '"><div class="mhead"><h3>' +
    LS.esc(titulo) +
    '</h3>' +
    LS.botaoFechar() +
    '</div><div class="mcorpo">' +
    corpo +
    '</div><div class="mpe">' +
    ordenarBotoes(botoes)
      .map(
        ({ b, i, lado }) =>
          '<button type="button" class="btn ' +
          (b.cls || 'azul') +
          '" data-act="mbotao" data-lado="' +
          lado +
          '" data-i="' +
          i +
          '"' +
          (b.desligado ? ' disabled' : '') +
          '>' +
          LS.esc(b.txt) +
          '</button>'
      )
      .join('') +
    '</div></div>';
  LS.modal = ({ titulo, corpo, botoes = [{ txt: 'Fechar', cls: 'contorno' }], largo = false, classe = '', semMoldura = false }) => {
    const m = document.getElementById('modal');
    botoesAtuais = botoes;
    if (m.hidden) focoModal = document.activeElement;
    m.className = classe;
    const fundo = '<div class="mfundo" data-act="mfechar"></div>';
    if (semMoldura) {
      m.innerHTML = fundo + corpo;
      m.hidden = false;
      m.querySelector('button[data-act="mfechar"]')?.focus();
      return m.querySelector('[role="dialog"]');
    }
    m.innerHTML = fundo + LS.modalHTML({ titulo, corpo, botoes, largo });
    m.hidden = false;
    setTimeout(() => (m.querySelector('.mcorpo input, .mcorpo textarea') || m.querySelector('.mpe [data-i="0"]') || m.querySelector('.x'))?.focus(), 30);
    return m.querySelector('.mcaixa');
  };
  LS.fecharModal = () => {
    const m = document.getElementById('modal');
    if (m) {
      m.hidden = true;
      m.replaceChildren();
      m.className = '';
    }
    botoesAtuais = [];
    if (focoModal?.isConnected) focoModal.focus();
    focoModal = null;
  };
  LS.acao('mfechar', () => LS.fecharModal());
  LS.acao('mbotao', el => {
    const b = botoesAtuais[+el.dataset.i];
    const caixa = el.closest('.mcaixa');
    if (!b || !b.fn || b.fn(caixa) !== false) LS.fecharModal();
  });
  // Confirmação obrigatória antes de ação que não se desfaz (regra do love-sale).
  LS.confirmar = ({ titulo, texto, sim = 'Confirmar', cls = 'verm', fn }) =>
    LS.modal({
      titulo,
      corpo: '<p class="mp">' + texto + '</p>',
      botoes: [
        { txt: sim, cls, fn },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });

  // ---------- catálogo das mensagens padrão (22/12/2026) ----------
  // Toda mensagem padrão do portal entra sozinha em Tecnologia › Mensagens ADM Interno (módulo do Endio) e recebe de lá o próximo
  // número livre (0006, 0007...). Não existe faixa de número por cadastro. O módulo registra a lista em dados.js:
  // LS.mensagensPadrao.catalogar('<módulo>', [...]). O id da mensagem no código (CR-03, Cód. 5, conta-criada) só serve por dentro.
  // Um lugar só guarda número, título, texto e versões: o banco daquele módulo. Editar lá ou em Mensagens de todos › Catálogo dá no mesmo.
  LS.mensagensPadrao = (() => {
    const CHAVE_ADM = 'lovesale_previa_msgadm_dados_v1'; // banco de app/adm/mensagens
    const CHAVE_NUMEROS = 'ls-mensagens-padrao-v2'; // 'módulo:id' → número: o número não muda nem se o banco for restaurado
    const EXEMPLOS = 5; // 0001 a 0005 são os exemplos daquele módulo
    const PORTAL = 'Portal Love Sale';
    const RESTAURO = 'Volta ao texto original';
    const EDITAVEIS = ['titulo', 'texto', 'destaque'];
    const LIMITES = { titulo: 120, texto: 3000, destaque: 300 };
    const MODULO_ADM = { investidores: 'Investidores', corretores: 'Corretores', lideres: 'Líder de vendas', correspondentes: 'Correspondente bancário', advogados: 'Advogados' };
    const DESTINOS = [[/adm|equipe|gestor/i, 'ADM interna'], [/l[ií]der/i, 'Líder de vendas'], [/corretor/i, 'Corretor de venda'], [/correspondente/i, 'Correspondente'],
      [/advogado/i, 'Advogado'], [/investidor/i, 'Investidor'], [/locat[aá]rio/i, 'Locatário'], [/administradora|imobili[aá]ria/i, 'Administradora'], [/comprador/i, 'Comprador'], [/fot[oó]grafo/i, 'Fotógrafo'], [/escrevente/i, 'Escrevente']];
    const DO_CADASTRO = { advogados: 'Advogado', locatarios: 'Locatário', fotografos: 'Fotógrafo', corretores: 'Corretor de venda', correspondentes: 'Correspondente', investidores: 'Investidor', lideres: 'Líder de vendas', administradoras: 'Administradora', compradores: 'Comprador', escreventes: 'Escrevente' };
    const itens = new Map(); // 'módulo:id' → { chave, modulo, id, para, quando, original }
    const apelidos = new Map(); // 'módulo:5' → chave de Cód. 5, CR-05, AI-05, V5
    const nomeCadastro = m => (m === 'gerais' ? 'Todos os cadastros' : LS.modulos?.obter?.(m)?.nome || m.charAt(0).toUpperCase() + m.slice(1));
    const umaLinha = t => String(t || '').replace(/\s*\n\s*/g, ' ').trim();
    const numeroDoId = s => /^(?:CR-|AI-|V|C[óÓ]D\.?\s*|COD\s*)?(\d{1,2})$/i.exec(s)?.[1];

    // ----- banco do módulo Mensagens ADM Interno -----
    let lido = { bruto: null, db: null, porChave: new Map() };
    let faltaConferir = false;
    const abrir = (bruto, db) => {
      lido = { bruto, db, porChave: new Map(Object.values(db?.msgs || {}).filter(m => m?.chave && m.versoes?.length).map(m => [m.chave, m])) };
      faltaConferir = true;
    };
    const guardar = db => {
      const bruto = JSON.stringify(db);
      try {
        localStorage.setItem(CHAVE_ADM, bruto);
        abrir(bruto, db);
        return true;
      } catch (e) {
        // Sem espaço ou sem permissão no navegador: vale só nesta página.
        abrir(lido.bruto, db);
        return false;
      }
    };
    const dadosDe = x => {
      const o = x.original;
      const titulo = o.titulo || '';
      const para = DESTINOS.filter(([regra]) => regra.test(x.para)).map(d => d[1]);
      return {
        modulo: MODULO_ADM[x.modulo] || 'Cadastros', nome: umaLinha(titulo).replace(/\*/g, '') || umaLinha(x.quando) || x.id, feito_por: PORTAL,
        destinatarios: para.length ? para : [DO_CADASTRO[x.modulo] || 'Cliente'], conteudo: paraAdm(o.texto), canais: ['area'],
        termo: { sim: false, id: '' }, contrato: { sim: false, id: '' }, vars: {},
        obs: umaLinha([nomeCadastro(x.modulo) + '.', x.quando, x.para && 'Quem recebe: ' + x.para + '.'].filter(Boolean).join(' ')).slice(0, 300),
        titulo_portal: titulo, destaque: o.destaque || ''
      };
    };
    // Negrito: *assim* no portal, **assim** naquele módulo.
    const paraAdm = t => String(t || '').replace(/\*([^*\n]+)\*/g, '**$1**');
    const doAdm = t => String(t || '').replace(/\*\*([^*\n]+)\*\*/g, '*$1*');
    const ultima = m => m.versoes[m.versoes.length - 1];
    const lerNumeros = () => lerJson(CHAVE_NUMEROS) || {};
    // Confere se tudo que está no código está no banco. Mensagem nova ganha o próximo número; texto mudado no código vira versão nova
    // (só quando a ADM ainda não editou). Lê o banco na hora de gravar, para não apagar o que outra aba salvou.
    const registrar = () => {
      let bruto = null;
      try {
        bruto = localStorage.getItem(CHAVE_ADM);
      } catch (e) {
        bruto = lido.bruto;
      }
      if (bruto !== lido.bruto || !lido.db) {
        const db = lerJson(CHAVE_ADM);
        // Módulo nunca aberto neste navegador: ele junta os exemplos dele quando abrir (semExemplos).
        abrir(bruto, db?.msgs ? db : { msgs: {}, varsNovas: {}, semExemplos: true });
      }
      if (!faltaConferir) return;
      faltaConferir = false;
      const { db, porChave } = lido;
      const numeros = lerNumeros();
      const usados = [...Object.keys(db.msgs), ...Object.values(numeros)].map(Number).filter(Number.isFinite);
      let maior = Math.max(EXEMPLOS, ...usados);
      let mudou = false;
      for (const x of itens.values()) {
        const m = porChave.get(x.chave);
        const dados = dadosDe(x);
        if (!m) {
          const antigo = numeros[x.chave];
          const cod = antigo && !db.msgs[antigo] ? antigo : String(++maior).padStart(4, '0');
          numeros[x.chave] = cod;
          db.msgs[cod] = { cod, chave: x.chave, data_cadastro: LS.hoje(), status: 'ATIVA', origem: 'PORTAL', versoes: [{ versao: 1, em: LS.agora(), por: PORTAL, motivo: 'Catalogada automaticamente', dados }], eventos: [] };
          mudou = true;
        } else {
          const v = ultima(m);
          numeros[x.chave] = m.cod;
          const original = v.por === PORTAL || v.motivo === RESTAURO;
          if (original && ['nome', 'conteudo', 'titulo_portal', 'destaque', 'obs'].some(c => v.dados[c] !== dados[c])) {
            m.versoes.push({ versao: v.versao + 1, em: LS.agora(), por: PORTAL, motivo: 'Texto original atualizado', dados: { ...v.dados, ...dados, canais: v.dados.canais, destinatarios: v.dados.destinatarios } });
            mudou = true;
          }
        }
      }
      if (!mudou) return;
      guardar(db);
      faltaConferir = false;
      try {
        localStorage.setItem(CHAVE_NUMEROS, JSON.stringify(numeros));
      } catch (e) {
        /* sem armazenamento: o número vale só nesta página */
      }
    };
    const registro = chave => {
      registrar();
      return lido.porChave.get(chave);
    };
    // Título, texto e destaque de uma versão, no formato do portal.
    const lerVersao = (x, d) => {
      const texto = doAdm(d.conteudo);
      const linhas = t => t.split('\n').filter(Boolean).length;
      return {
        titulo: d.titulo_portal != null && (umaLinha(d.titulo_portal).replace(/\*/g, '') === d.nome || !x.original.titulo) ? d.titulo_portal : d.nome,
        // Cada linha é um botão: com outra quantidade de linhas o botão levaria ao lugar errado.
        texto: x.escolha && linhas(texto) !== linhas(x.original.texto) ? x.original.texto : texto,
        destaque: d.destaque || ''
      };
    };
    const atual = chave => lerVersao(itens.get(chave), ultima(registro(chave)).dados);
    const numero = chave => registro(chave)?.cod || '';

    // Lista ou objeto de mensagens. Devolve o mesmo formato; codigo é o número do módulo e titulo, texto e destaque leem a edição da ADM.
    let agendado = false;
    const catalogar = (modulo, mensagens) => {
      const uma = (m, id) => {
        if (!modulo || !id) throw new Error('Mensagem sem id no código: ' + modulo + ' · ' + (m.titulo || ''));
        const chave = modulo + ':' + id;
        if (itens.has(chave)) throw new Error('Id de mensagem repetido: ' + chave);
        const original = {};
        const novo = { ...m };
        Object.defineProperty(novo, 'codigo', { enumerable: true, get: () => numero(chave) });
        for (const campo of EDITAVEIS) {
          if (m[campo] === undefined) continue;
          original[campo] = String(m[campo]);
          Object.defineProperty(novo, campo, { enumerable: true, get: () => atual(chave)[campo] });
        }
        itens.set(chave, { chave, modulo, id: String(id), original, para: [].concat(m.dest || m.para || '').join(' e '), quando: m.quando || '', escolha: m.especial === 'escolha', semUso: !!m.sugestao || !!m.sugerida });
        const n = numeroDoId(String(id));
        if (n) apelidos.set(modulo + ':' + Number(n), chave);
        return novo;
      };
      const lista = Array.isArray(mensagens) ? mensagens.map(m => uma(m, m.id)) : Object.fromEntries(Object.entries(mensagens).map(([id, m]) => [id, uma(m, id)]));
      faltaConferir = true;
      if (!agendado) {
        agendado = true;
        const depois = () => {
          agendado = false;
          registrar();
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', depois, { once: true });
        else setTimeout(depois, 0);
      }
      return lista;
    };
    const VARIAVEL = /\{([^{}\n]+)\}|\[([^[\]\n]+)\]/g;
    const variaveis = textos => [...new Set([].concat(textos).flatMap(t => String(t || '').match(VARIAVEL) || []))];
    const comoRegra = titulo => new RegExp('^' + String(titulo).split(/(?:\{[^{}\n]+\}|\[[^[\]\n]+\])/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$', 'i');
    // Mensagem já gravada sem número: acha pelo título, primeiro no próprio cadastro e depois nas gerais.
    const porTitulo = (modulo, titulo) => {
      const t = String(titulo || '').trim();
      if (!t) return '';
      const achar = m => [...itens.values()].find(x => x.modulo === m && x.original.titulo && (comoRegra(x.original.titulo).test(t) || comoRegra(atual(x.chave).titulo).test(t)));
      const x = achar(modulo) || achar('gerais');
      return x ? numero(x.chave) : '';
    };
    const EH_NUMERO = /^\d{4,}$/;
    // Aceita o número (0042), 'módulo:id' ou o id de uma mensagem geral. Devolve a chave.
    const achar = ref => {
      const s = String(ref == null ? '' : ref).trim();
      if (itens.has(s)) return s;
      if (itens.has('gerais:' + s)) return 'gerais:' + s;
      registrar();
      const chave = EH_NUMERO.test(s) ? lido.db.msgs[s]?.chave : '';
      return itens.has(chave) ? chave : '';
    };
    // Código que aparece para a pessoa. Sem mensagem no catálogo, devolve o que veio (ex.: MSG-000231, SU-02); nunca "0000".
    const exibir = (modulo, cod, titulo) => {
      const s = String(cod || '').trim();
      if (/^0*$/.test(s)) return porTitulo(modulo, titulo);
      if (EH_NUMERO.test(s)) return s;
      const direta = [modulo + ':' + s, 'gerais:' + s].find(c => itens.has(c)) || apelidos.get(modulo + ':' + Number(numeroDoId(s)));
      if (direta) return numero(direta);
      if (/^(MSG|SU|COD)[- ]/.test(s)) return s;
      // Página sem as mensagens desse cadastro carregadas: o número já dado fica guardado. Mensagem antiga (LS-0942) sai pelo título.
      return lerNumeros()[modulo + ':' + s] || porTitulo(modulo, titulo) || s;
    };
    const obter = ref => {
      const chave = achar(ref);
      if (!chave) return null;
      const x = itens.get(chave);
      const m = registro(chave);
      const v = ultima(m);
      const campos = atual(chave);
      const por = p => (p === PORTAL ? 'Texto original' : p);
      return { ...x, ...campos, codigo: m.cod, cadastro: nomeCadastro(x.modulo), temDestaque: !!x.original.destaque, variaveis: variaveis(Object.values(x.original)), status: m.status,
        editada: EDITAVEIS.some(c => x.original[c] !== undefined && campos[c] !== x.original[c]), versao: v.versao, por: por(v.por), em: v.em,
        historico: m.versoes.slice(0, -1).reverse().map(h => ({ versao: h.versao, em: h.em, por: por(h.por), ...lerVersao(x, h.dados) })) };
    };
    const erro = msg => ({ ok: false, erro: msg });
    const gravar = (x, campos, por, motivo) => {
      const m = registro(x.chave);
      const v = ultima(m);
      const titulo = campos.titulo || '';
      const conteudo = paraAdm(campos.texto);
      const dados = { ...v.dados, nome: umaLinha(titulo).replace(/\*/g, '') || v.dados.nome, titulo_portal: titulo, conteudo, destaque: campos.destaque || '' };
      m.versoes.push({ versao: v.versao + 1, em: LS.agora(), por, motivo, dados });
      // Mesma regra daquele módulo (RM-15): texto de WhatsApp que muda volta para a aprovação da Meta.
      if (m.status === 'ATIVA' && dados.canais.includes('whatsapp') && conteudo !== v.dados.conteudo) {
        m.status = 'EM APROVAÇÃO';
        m.eventos.push({ em: LS.agora(), por: 'sistema', txt: 'Status: ATIVA → EM APROVAÇÃO.' });
      }
      return guardar(lido.db) ? { ok: true, item: obter(x.chave) } : erro('Não foi possível salvar neste navegador.');
    };
    const salvar = (ref, dados, por = 'ADM') => {
      const x = obter(ref);
      if (!x) return erro('Mensagem não encontrada no catálogo.');
      const campos = {};
      for (const campo of EDITAVEIS) {
        if (x.original[campo] === undefined) continue;
        const v = String(dados[campo] ?? x[campo]).replace(/\r\n/g, '\n').trim();
        if (!v && x.original[campo] && campo !== 'destaque') return erro(campo === 'titulo' ? 'Escreva o título.' : 'Escreva o texto da mensagem.');
        if (v.length > LIMITES[campo]) return erro('O campo passou de ' + LIMITES[campo] + ' letras.');
        campos[campo] = v;
      }
      // Um campo automático que o portal não conhece apareceria escrito entre colchetes para a pessoa.
      const estranhas = variaveis(Object.values(campos)).filter(v => !x.variaveis.includes(v));
      if (estranhas.length) return erro('Esta mensagem não tem o campo automático ' + estranhas.join(', ') + '. ' + (x.variaveis.length ? 'Use só: ' + x.variaveis.join(', ') + '.' : 'Escreva sem colchetes ou chaves.'));
      const linhas = t => String(t).split('\n').filter(Boolean).length;
      if (x.escolha && linhas(campos.texto) !== linhas(x.original.texto)) return erro('Cada linha é um botão: mantenha ' + linhas(x.original.texto) + ' linhas.');
      if (Object.entries(campos).every(([c, v]) => v === x[c])) return erro('Nada mudou no texto.');
      return gravar(x, campos, por, 'Edição');
    };
    const restaurar = (ref, por = 'ADM') => {
      const x = obter(ref);
      if (!x) return erro('Mensagem não encontrada no catálogo.');
      return x.editada ? gravar(x, x.original, por, RESTAURO) : erro('Esta mensagem já está com o texto original.');
    };
    // Mensagem pronta para enviar ou mostrar: usar('conta-criada', { nome: 'Ana' }) ou usar('investidores:captacao', {...}).
    // Campo sem valor fica como está.
    const usar = (ref, valores = {}) => {
      const x = obter(ref);
      if (!x) throw new Error('Mensagem fora do catálogo: ' + ref);
      const trocar = t => String(t || '').replace(VARIAVEL, (tudo, a, b) => (valores[a || b] != null ? valores[a || b] : tudo));
      return { codigo: x.codigo, titulo: trocar(x.titulo), texto: trocar(x.texto), destaque: trocar(x.destaque) };
    };
    return Object.freeze({
      catalogar, exibir, obter, salvar, restaurar, usar, variaveis,
      cadastros: () => [...new Set([...itens.values()].map(x => x.modulo))].map(m => [m, nomeCadastro(m)]),
      lista: () => [...itens.keys()].map(obter).sort((a, b) => a.codigo.localeCompare(b.codigo))
    });
  })();
  // Mensagens iguais para todos os cadastros.
  LS.mensagensPadrao.catalogar('gerais', [
    { id: 'conta-criada', para: 'Quem criou a conta', quando: 'Ao criar a conta, quando a pessoa recebe o código.', titulo: 'SEU CADASTRO FOI INICIADO',
      texto: 'Olá, [nome].\n\nA sua conta na Rede Love Sale foi criada e o seu código é *[codigo]*. Ele continua o mesmo depois do envio.\n\n' +
        'Agora falta concluir o seu cadastro. O que você preencher fica salvo: pare quando quiser e continue de onde parou.\n\n' +
        'O acesso completo é liberado depois que você enviar o cadastro e a equipe conferir.' },
    { id: 'cadastro-parado', para: 'Quem não enviou o cadastro', quando: 'Lembrete automático para o cadastro parado.', titulo: 'CONTINUE O SEU CADASTRO',
      texto: 'Olá, [nome].\n\nO seu cadastro *[codigo]* ainda não foi enviado. [onde_parou]\n\nO que você já preencheu está salvo: continue de onde parou.' },
    { id: 'cadastro-arquivado', para: 'Quem não enviou o cadastro', quando: 'Quando o cadastro parado é arquivado.', titulo: 'SEU CADASTRO FOI ARQUIVADO',
      texto: 'Olá, [nome].\n\nO seu cadastro *[codigo]* ficou [dias] dias parado e foi arquivado. Nada foi apagado e o seu código continua o mesmo.\n\n[onde_parou]\n\nPara reabrir, é só continuar o cadastro.' },
    { id: 'basico-recebido', para: 'Quem está se cadastrando', quando: 'Na tela, ao terminar o cadastro básico.', titulo: 'Recebemos seu cadastro básico',
      texto: '[saudacao]Recebemos seu cadastro básico na Rede Love Sale.\n\nAgora é só completar o seu cadastro[de_quem].' },
    { id: 'coracao', para: 'Quem está se cadastrando', quando: 'Na tela, logo depois da mensagem do cadastro básico: mensagem do fundador, dentro do coração.', especial: 'coracao', titulo: 'FICAMOS MUITO CONTENTES\nCOM SUA PRESENÇA!',
      texto: '*Aqui você terá* amigos e parceiros em toda a rede.\n*Terá apoio direto* da equipe Love Sale em cada etapa do seu cadastro.\n*Seja bem-vindo à nossa* rede de negócios imobiliários.' },
    { id: 'cadastro-enviado', para: 'Quem enviou o cadastro', quando: 'Na tela, ao enviar o cadastro completo.', titulo: 'Parabéns! Cadastro concluído',
      texto: '[nome], recebemos o seu cadastro completo na Rede Love Sale.\n\nPróximos passos. [proximos_passos]' },
    { id: 'basico-enviado', para: 'Quem enviou o cadastro básico', quando: 'Na tela, ao enviar só o cadastro básico.', titulo: 'Cadastro básico recebido!',
      texto: '[nome], recebemos o seu cadastro básico na Rede Love Sale.\n\nPróximos passos. [proximos_passos]' },
    { id: 'suporte-enviado', para: 'Quem pediu suporte', quando: 'Na tela, ao enviar um pedido de suporte.', titulo: 'MENSAGEM ENVIADA!', texto: 'Pedido registrado. Quando a ADM responder, a resposta aparece em Meus pedidos.' },
    { id: 'suporte-sem-lider', para: 'Quem pediu suporte', quando: 'Na tela, ao pedir ajuda ao líder sem ter líder vinculado.', titulo: 'MENSAGEM ENVIADA!', texto: 'Pedido registrado. Você não tem líder vinculado, então ele foi para a ADM. A resposta aparece em Meus pedidos.' },
    { id: 'ouvidoria-enviada', para: 'Quem fez uma denúncia', quando: 'Na tela, ao enviar uma denúncia à ouvidoria.', titulo: 'MENSAGEM ENVIADA!', texto: 'Denúncia registrada. Só o principal gestor vê a sua identidade. A resposta aparece em Meus pedidos.' },
    // Texto do Armando (PDF "Mensagem ITBI em 1 minuto", v5).
    { id: 'itbi', para: 'Quem visita o site', quando: 'Na Home, ao tocar no botão ITBI.', titulo: 'ITBI EM 1 MINUTO',
      texto: 'Tudo o que você precisa saber sobre o imposto da compra do imóvel\n\n' +
        '*1. O que é o ITBI?*\nÉ o *Imposto sobre a Transmissão de Bens Imóveis*. Quem cobra é a *prefeitura da cidade do imóvel*, e quem paga é o *comprador*, para passar o imóvel para o nome dele.\n\n' +
        '*2. Como é calculado?*\n*Valor da compra × alíquota da prefeitura.* Cada cidade tem a sua, quase sempre entre *2% e 3%*.\n' +
        'Exemplo: imóvel de R$ 500.000,00 × 3% = *R$ 15.000,00*\nNo financiamento pelo *SFH*, algumas cidades cobram menos sobre a parte financiada.\n\n' +
        '*3. Como tirar a guia rápido?*\nPelo *site da prefeitura*, com os dados das *3 primeiras páginas da escritura* (ou do contrato do banco). ' +
        'Se a cidade não emitir pelo site, fale com o *setor de ITBI* por telefone ou e-mail.\n\n' +
        '*4. Quando pagar?*\n*Antes do registro* no Cartório de Registro de Imóveis. Em muitas cidades, a guia paga é pedida já na *assinatura da escritura*.\n\n' +
        '*5. O que levar ao Registro de Imóveis?*\nOs documentos de sempre, mais a *guia do ITBI* e o *comprovante de pagamento*.\n\n' +
        '*6. Quem cuida do ITBI?*\nPode ser o *correspondente bancário*, o *corretor captador* ou o *próprio comprador*. Quem paga é *sempre o comprador*.' }
  ]);

  // ---------- mensagem padrão Love Sale (carta com título, traço vermelho, CTA, assinatura e rodapé) ----------
  const formatarMensagem = t => {
    if (LS.ui && LS.ui.formatar) return LS.ui.formatar(t);
    return LS.esc(t).replace(/\*([^*]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  };
  const linhasMensagem = t =>
    String(t || '')
      .split(/\n+/)
      .map(linha => linha.trim())
      .filter(Boolean)
      .map(linha => '<p class="lsm-carta-p' + (/^Exemplo: /.test(linha) ? ' lsm-carta-exemplo' : '') + '">' + formatarMensagem(linha) + '</p>')
      .join('');
  // Bloco que começa com título numerado em negrito (*1. O que é o ITBI?*) vira um quadro. O resto continua em parágrafos.
  const paragrafosMensagem = t =>
    String(t || '')
      .split(/\n{2,}/)
      .map(bloco => (/^\*\d+\. [^*\n]+\*\n/.test(bloco.trim()) ? '<div class="lsm-carta-quadro">' + linhasMensagem(bloco) + '</div>' : linhasMensagem(bloco)))
      .join('');
  const rodapeMensagem = () => {
    const mod = LS.app?.modulo;
    const lista = LS.modulos?.lista || [];
    const indice = mod ? lista.findIndex(item => item.codigo === mod.codigo) + 1 : 0;
    const numero = indice > 0 ? indice : 1;
    const nome = mod?.nome ? mod.nome.toUpperCase() : 'LOVE SALE';
    return { esquerda: 'M' + numero + ' – MÓDULO ' + nome };
  };
  LS.mensagemHTML = ({ titulo, texto, destaque = '', codigo = '', botao = 'Ok, entendi', acoesHTML = '', rodape, inerte = false, tela = false, estilo = '' }) => {
    const partes = String(texto || '').split(/\s*Motivo:\s*/i);
    const corpoTxt = partes[0].trim();
    const motivoTxt = partes.slice(1).join(' Motivo: ').trim();
    const pe = rodape || rodapeMensagem();
    const oficial = LS.mensagensPadrao.exibir(LS.app?.modulo?.codigo, codigo, titulo);
    const direita = pe.direita ? LS.esc(pe.direita) : oficial ? 'P1 – CÓD <b>' + LS.esc(oficial) + '</b>' : '';
    const fechar = inerte ? '' : ' data-act="lsm-fechar"';
    // Só o protocolo (ex.: "CADASTRO ENVIADO · Protocolo ADV-0127") vai para baixo da logo. Destaque que é mensagem
    // (ex.: "A equipe Love Sale vai conferir...") continua em cima, junto do texto (17/12/2026).
    const destaqueHTML = destaque ? '<div class="lsm-carta-destaque">' + formatarMensagem(destaque) + '</div>' : '';
    const protocolo = /^(?:[^·]+ · )?Protocolo:? +[A-Z]+-\d+$/i.test(String(destaque).trim());
    return (
      '<div class="lsmsg lsm-carta" role="' + (inerte || tela ? 'region' : 'dialog') + '" aria-label="' +
      LS.esc(titulo) +
      '"' +
      (estilo ? ' style="' + LS.esc(estilo) + '"' : '') +
      '>' +
      (inerte || tela ? '' : LS.botaoFechar({ act: 'lsm-fechar', cls: 'lsm-x' })) +
      '<div class="lsm-carta-conteudo">' +
      '<div class="lsm-carta-tit">' +
      formatarMensagem(titulo) +
      '</div><span class="lsm-carta-traco" aria-hidden="true"></span>' +
      paragrafosMensagem(corpoTxt) +
      (motivoTxt ? '<div class="lsm-carta-motivo"><b>Motivo:</b> ' + formatarMensagem(motivoTxt) + '</div>' : '') +
      (protocolo ? '' : destaqueHTML) +
      (botao ? '<button type="button" class="lsm-carta-btn"' + (inerte ? ' tabindex="-1"' : fechar) + '>👉 ' + LS.esc(botao) + '</button>' : '') +
      acoesHTML +
      // Pedido de 17/12/2026: sem o "Att: Equipe Love Sale"; o destaque (ex.: "CADASTRO ENVIADO · Protocolo ADV-0127")
      // fica embaixo da logo, em todas as mensagens dos cadastros.
      '<img class="lsm-carta-logo" src="' +
      LS.asset('logo-h.png') +
      '" alt="Love Sale – Rede de Negócios Imobiliários">' +
      (protocolo ? destaqueHTML.replace('lsm-carta-destaque', 'lsm-carta-destaque lsm-carta-protocolo') : '') +
      '</div>' +
      '<div class="lsm-carta-pe"><span>' +
      LS.esc(pe.esquerda) +
      '</span><span class="lsm-cod">' +
      direita +
      '</span></div></div>'
    );
  };
  LS.mensagem = ({ titulo, texto, destaque = '', codigo = '', botao = 'Ok, entendi', acoesHTML, rodape, depois }) => {
    const m = document.getElementById('modal');
    m.className = '';
    m.innerHTML = '<div class="mfundo"></div>' + LS.mensagemHTML({ titulo, texto, destaque, codigo, botao, acoesHTML, rodape });
    m.hidden = false;
    LS._depoisMensagem = depois;
    if (acoesHTML) m.querySelector('.lsm-carta-conteudo button')?.focus();
  };
  LS.acao('lsm-fechar', () => {
    if (LS.ui?.continuarMensagemCadastro?.()) return;
    const d = LS._depoisMensagem;
    LS._depoisMensagem = null;
    LS.fecharModal();
    if (d) d();
  });

  // ---------- aviso rápido ----------
  let tToast;
  LS.toast = txt => {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = txt;
    t.hidden = false;
    clearTimeout(tToast);
    tToast = setTimeout(() => {
      t.hidden = true;
    }, 3800);
  };

  // ---------- roles e convites (?ref=CODIGO) · regras de docs/ROLES-E-INTEGRACOES.md ----------
  // 1 usuário pode acumular roles: o LÍDER sempre tem ['CORRETOR', 'LIDER'].
  // O link e a tela pública mostram SOMENTE o código (LID-0001, CRT-0005, ADM), nunca nome, CPF ou telefone.
  // O nome do convidante só aparece em telas internas (ADM e fila do indicador) por LS.roles.resolver().
  // Corretores: o código oficial é CRT-0000 (migrado na Fase 2). O legado CR-0000 continua aceito e vira CRT-0000.
  const ROLES_DO_PREFIXO = { ADM: ['ADMIN'], LID: ['CORRETOR', 'LIDER'], CRT: ['CORRETOR'], CR: ['CORRETOR'] };
  // Quem pode convidar quem (§3.3). Líderes: convite da ADM, promoção de corretor ou cadastro aberto pelo site.
  const fontes = {};
  // Cadastro encerrado não convida (22/12/2026). Sem a fonte do módulo na página, lê o cadastro salvo no navegador.
  // Código que não existe aqui continua aceito: a ADM vê "código não encontrado" na ficha.
  const ENCERRADOS = ['recusado', 'bloqueado', 'inativo'];
  const MODULO_DO_PREFIXO = { LID: 'lideres', CRT: 'corretores' };
  const conviteEncerrado = codigo => {
    const c = LS.convite.normalizar(codigo);
    const achado = LS.roles.resolver(c);
    if (achado) return ENCERRADOS.includes(achado.status);
    const item = LS.modulos.obter(MODULO_DO_PREFIXO[LS.roles.prefixo(c)]);
    if (!item) return false;
    const salvo = LS.store(item.ns).ler('cadastros', []).find(r => LS.convite.normalizar(r.id) === c);
    return !!salvo && ENCERRADOS.includes(salvo.status);
  };
  LS.roles = Object.freeze({
    // prefixo do código: 'ADM' | 'LID' | 'CRT' ('' se o código não é de convite)
    prefixo(codigo) {
      const c = LS.convite.normalizar(codigo);
      return c === 'ADM' ? 'ADM' : c ? c.split('-')[0] : '';
    },
    deCodigo: codigo => (ROLES_DO_PREFIXO[LS.roles.prefixo(codigo)] || []).slice(),
    tem: (codigo, role) => LS.roles.deCodigo(codigo).includes(role),
    podeConvidar(codigo, modulo) {
      const item = LS.modulos.obter(modulo);
      const prefixo = LS.roles.prefixo(codigo);
      return !!item && (prefixo === 'ADM' || (item.conviteDaRede && (prefixo === 'LID' || prefixo === 'CRT') && !conviteEncerrado(codigo)));
    },
    // Cada módulo registra quem resolve os seus códigos: LS.roles.fonte('LID', cod => ({ nome, status, ativo })).
    fonte(prefixo, fn) {
      fontes[prefixo] = fn;
    },
    // Somente telas internas. Devolve { codigo, nome, status, ativo } ou null quando o código não existe.
    resolver(codigo) {
      const c = LS.convite.normalizar(codigo),
        p = LS.roles.prefixo(c);
      if (!c) return null;
      if (p === 'ADM') return { codigo: 'ADM', nome: 'Rede Love Sale (ADM)', status: 'ATIVO', ativo: true };
      const r = fontes[p] ? fontes[p](c) : null;
      return r ? { codigo: c, ...r } : null;
    }
  });

  LS.convite = Object.freeze({
    ORIGEM: 'Convite / Indicação da rede',
    // Aceita LID-0001, CRT-0005, CR-0005 (legado → CRT-0005) e ADM; devolve '' quando não é um código de convite.
    normalizar(v) {
      const t = String(v ?? '')
        .trim()
        .toUpperCase();
      if (t === 'ADM') return 'ADM';
      const m = /^(LID|CRT|CR)-?(\d{1,4})$/.exec(t);
      return m ? (m[1] === 'LID' ? 'LID' : 'CRT') + '-' + m[2].padStart(4, '0') : '';
    },
    valido: v => !!LS.convite.normalizar(v),
    // Código do registro de Corretores (CRT-0005; o legado CR-0005 também vira CRT-0005). '' se não é código de corretor.
    idCorretor: v => {
      const c = LS.convite.normalizar(v);
      return /^CRT-/.test(c) ? c : '';
    },
    // Link de convite: <raiz>app/dashboard/<modulo>/index.html?ref=CODIGO (+ extras, ex.: { imovel: 'IMV-0345' }).
    // Líderes NÃO usa ?ref=: a entrada é aberta pelo site, por convite pessoal de uso único (token · ApiLideres.acoes.convidar) ou promoção.
    link(codigo, modulo, extras = {}) {
      const c = LS.convite.normalizar(codigo);
      if (!c || modulo === 'lideres' || !LS.roles.podeConvidar(c, modulo)) return '';
      const q = new URLSearchParams({ ref: c, ...extras });
      return LS.raiz + LS.modulos.obter(modulo).caminho + '?' + q.toString();
    },
    // Lê ?ref= da página aberta. Devolve o código só se ele pode convidar para este módulo.
    lerRef(modulo) {
      let bruto = '';
      try {
        bruto = new URLSearchParams(location.search).get('ref') || '';
      } catch (e) {
        bruto = '';
      }
      const c = LS.convite.normalizar(bruto);
      return c && (!modulo || LS.roles.podeConvidar(c, modulo)) ? c : '';
    },
    // Preenche o rascunho ao criar a conta: origem = "Convite / Indicação da rede" + indicador_codigo travado.
    // campo: nome do campo "Como conheceu…" do módulo (origem, origem_cadastro…).
    aplicar(d, modulo, campo = 'origem') {
      const c = LS.convite.lerRef(modulo);
      if (!c) return '';
      d[campo] = LS.convite.ORIGEM;
      d.indicador_codigo = c;
      d.origem_ref = true;
      return c;
    },
    // Textos da tela de entrada: aberta (sem convite) ou por convite (?ref=). Nunca mostra o nome do convidante.
    entrada(modulo, papel) {
      const c = LS.convite.lerRef(modulo);
      if (c)
        return {
          ref: c,
          tag: 'CONVITE · ' + papel,
          titulo: 'Obrigado por aceitar o convite!',
          topo: 'Convite · Rede Love Sale',
          aviso: ['Convite de ' + c, 'O código de quem convidou você fica registrado no seu cadastro.'],
          selo: '<div class="conv-box"><b>Código do convite: ' + LS.esc(c) + '</b><span>Somente o código de quem indicou aparece aqui.</span></div>'
        };
      return {
        ref: '',
        tag: 'CADASTRO ABERTO · ' + papel,
        titulo: 'Quero me cadastrar na Rede Love Sale',
        topo: 'Cadastro · Rede Love Sale',
        aviso: ['Cadastro aberto pelo site', 'Não precisa de convite. Se alguém da rede indicou você, informe o código no cadastro.'],
        selo: ''
      };
    },
    // Campos padrão "Como conheceu" + "Código de quem indicou" para os formulários (LS.campos).
    // Mantém as opções antigas do módulo e acrescenta "Convite / Indicação da rede".
    // Com "Outro" escolhido abre o campo origem_outro (obrigatório) para a pessoa escrever de onde conheceu a rede.
    // semOpcaoConvite: o botão "Convite / Indicação da rede" sai da lista (Cadastro Básico · 18/12/2026); quem chega por ?ref= continua com a origem travada.
    campos({ id = 'origem', l = 'Como conheceu a Rede Love Sale?', opcoes = [], span = 3, req = false, modulo = '', semOpcaoConvite = false } = {}) {
      const ORIGEM = LS.convite.ORIGEM,
        ops = semOpcaoConvite || opcoes.includes(ORIGEM) ? opcoes : [...opcoes, ORIGEM];
      // Ordem importa: o campo travado vem antes para LS.campos.definir() guardar a definição de chips (a última com o mesmo id).
      return [
        { id, l, tipo: 'texto', span, req: false, travado: true, se: d => !!d.origem_ref },
        { id, l, tipo: 'chips', opcoes: ops, span, req, se: d => !d.origem_ref },
        {
          id: 'origem_outro',
          l: 'De onde você conheceu a Rede Love Sale?',
          tipo: 'texto',
          span: 3,
          ph: 'Escreva onde conheceu a Rede Love Sale',
          se: d => !d.origem_ref && d[id] === 'Outro',
          valida: v => (String(v).trim().length > 200 ? 'Use no máximo 200 caracteres.' : '')
        },
        {
          id: 'indicador_codigo',
          l: 'Código de quem indicou',
          tipo: 'texto',
          mask: 'ref',
          req: false,
          span: 1,
          ph: 'LID-0000, CRT-0000 ou ADM',
          dica: 'Somente o código, sem nome.',
          se: d => d[id] === ORIGEM,
          travado: d => !!d.origem_ref,
          valida: v =>
            !LS.convite.valido(v)
              ? 'Use LID-0000, CRT-0000 ou ADM.'
              : modulo && !LS.roles.podeConvidar(v, modulo)
                ? 'Este código não pode indicar este cadastro.'
                : ''
        }
      ];
    }
  });

  // Botão cinza: explica por que está bloqueado (decisão 3 do kit).
  LS.acao('g-bloq', el =>
    LS.modal({ titulo: 'Ação bloqueada', corpo: '<p class="mp">' + LS.esc(el.dataset.motivo || 'Esta ação ainda não está liberada.') + '</p>' })
  );
  LS.acao('passo-bloq', el => LS.toast(el.dataset.msg || 'Esta etapa ainda não está liberada.'));
})();
