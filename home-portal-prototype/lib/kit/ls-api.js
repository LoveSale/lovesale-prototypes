/* Love Sale · Design Kit · camada de dados do PROTÓTIPO (ls-api.js)
   Base comum para lib/api/<modulo>.js: lista de cadastros, código sequencial, conta (só hash da senha) e mensagens.
   Tudo fica no navegador, separado por módulo. No sistema real cada função vira uma chamada à API. */
(() => {
  'use strict';
  const LS = window.LS;
  // Quem fez a ação na ADM: o usuário da sessão (primeiro nome + "(ADM)"). Sem sessão: "ADM Love Sale".
  LS.quemAdm = () => {
    const conta = LS.auth?.atual?.();
    if (!conta?.nome) return 'ADM Love Sale';
    return String(conta.nome).trim().split(/\s+/)[0] + ' (ADM)';
  };
  // Só os estados finais autorizados pelo módulo entram em Cadastrados.
  LS.grupoCadastro = (status, ativos, encerrados = []) => {
    if (encerrados.includes(status) || /^(recusad[oa]|inativ[oa]|bloquead[oa])$/i.test(status)) return 'recusados';
    return ativos.includes(status) ? 'cadastrados' : 'pendentes';
  };

  // O seletor inicial marca apenas a primeira abertura. Convites e demais parâmetros seguem na URL.
  LS.iniciarEntrada = st => {
    const url = new URL(location.href);
    if (url.searchParams.get('novo') !== '1') return;
    const { email } = st.ler('sessao', {});
    // Quem já tem código e ainda não enviou não perde o rascunho: ao entrar de novo, continua de onde parou.
    const comCodigo = email && (st.ler('preenchendo', []) || []).some(e => mesmoEmail(e.email, email));
    for (const chave of ['rascunhos', 'situacoes-rascunho']) {
      const porConta = st.ler(chave, {});
      if (email && !comCodigo && Object.hasOwn(porConta, email)) {
        delete porConta[email];
        st.gravar(chave, porConta);
      }
    }
    st.apagar('rascunho');
    st.apagar('sessao');
    url.searchParams.delete('novo');
    history.replaceState(history.state, '', url);
  };

  const normalizarEmail = email => String(email || '').trim().toLowerCase();
  const campoWhatsapp = codigo => ({ advogados: 'celular', correspondentes: 'telefone' }[codigo] || 'whatsapp');
  const emailDuplicado = 'Este e-mail já está cadastrado na Rede Love Sale.';
  const whatsappDuplicado = 'Este WhatsApp já está cadastrado na Rede Love Sale.';
  const normalizarWhatsapp = whatsapp => {
    const numero = LS.dig(whatsapp);
    return [12, 13].includes(numero.length) && numero.startsWith('55') ? numero.slice(2) : numero;
  };

  // ---------- código definitivo desde a criação da conta (22/12/2026) ----------
  // Quem cria a conta já recebe o código da role e fica em PREENCHENDO CADASTRO, numa lista separada (<ns>:preenchendo).
  // Por não estar em "cadastros", a pessoa não aparece em vitrines, não recebe clientes e não entra na fila de análise.
  // No envio, o cadastro usa o mesmo código. Parado há 30 dias: ARQUIVADO (nada é apagado; é só entrar e continuar).
  const DIA_MS = 86400000;
  const ARQUIVO_DIAS = 30;
  const LEMBRETE_DIAS = [1, 3, 7];
  const iniciosPorNs = new Map();
  const nsDoPapel = papel => LS.modulos?.obter?.(papel)?.ns || papel;
  const mesmoEmail = (a, b) => normalizarEmail(a) === normalizarEmail(b);
  // O cadastro da pessoa (ou o código do convite dela), se já existir.
  const registroDe = (cadastros, email, id = '') => cadastros.find(r => mesmoEmail(r.d?.email, email) || (id && r.id === id));
  const dataHora = ts => {
    const partes = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ts));
    const p = Object.fromEntries(partes.map(x => [x.type, x.value]));
    return p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute;
  };
  LS.preenchimento = {
    ARQUIVO_DIAS,
    // Quem está preenchendo o cadastro da role, do avanço mais recente para o mais antigo.
    lista(papel) {
      const ns = nsDoPapel(papel);
      const inicio = iniciosPorNs.get(ns);
      if (!inicio) return [];
      const st = LS.store(ns);
      const cadastros = st.ler('cadastros', []) || [];
      const etapas = inicio.etapas();
      return (st.ler('preenchendo', []) || []).filter(e => {
        const r = registroDe(cadastros, e.email, e.id);
        return !r || (r.id === e.id && !!inicio.emAberto?.(r));
      }).map(e => {
        const dias = Math.floor((Date.now() - e.ultimoAvanco) / DIA_MS);
        const arquivado = dias >= ARQUIVO_DIAS;
        const etapa = etapas[e.etapa] || etapas[0];
        return { ...e, dias, arquivado, total: etapas.length, slug: etapa.slug, nomeEtapa: etapa.nome || etapa.titulo, etapas: etapas.map(x => x.nome || x.titulo),
          status: arquivado ? 'ARQUIVADO' : 'PREENCHENDO CADASTRO', cor: arquivado ? 'cinza' : 'amarelo',
          criado: dataHora(e.criadoEm), avanco: dataHora(e.ultimoAvanco) };
      }).sort((a, b) => b.ultimoAvanco - a.ultimoAvanco);
    },
    obter: (papel, email) => (email ? LS.preenchimento.lista(papel).find(e => mesmoEmail(e.email, email)) : undefined),
    // Quem está com a conta aberta neste navegador e ainda não enviou: usado no menu da conta e em Minhas Mensagens.
    // Vem no formato de cadastro ({ id, d, status }) para as telas do kit.
    atual(papel) {
      const e = LS.preenchimento.obter(papel, LS.store(nsDoPapel(papel)).ler('sessao', {})?.email);
      if (!e) return null;
      const nome = e.nome || e.email;
      return { id: e.id, status: 'preenchendo', preenchendo: e, d: { email: e.email, nome, nome_completo: nome, whatsapp: e.whatsapp || '' }, hist: [] };
    },
    // Rascunho guardado por e-mail: a pessoa sai da conta, volta depois e continua de onde parou.
    rascunho(papel, email) {
      const guardado = (LS.store(nsDoPapel(papel)).ler('rascunhos-conta', {}) || {})[normalizarEmail(email)];
      return guardado?.d ? guardado : null;
    },
    // Lembretes de cadastro parado (1, 3 e 7 dias) e aviso de arquivado (30 dias): só o mais recente que já venceu.
    // O id é sempre o mesmo para o mesmo aviso: dois navegadores não criam a mensagem duas vezes.
    avisar(papel) {
      const ns = nsDoPapel(papel);
      const inicio = iniciosPorNs.get(ns);
      if (!inicio) return;
      const st = LS.store(ns);
      const mensagens = st.ler('mensagens', []) || [];
      const novas = [];
      for (const e of LS.preenchimento.lista(papel)) {
        const degrau = [...(inicio.lembretes || LEMBRETE_DIAS), ARQUIVO_DIAS].filter(n => n <= e.dias).pop();
        if (!degrau) continue;
        const ts = e.ultimoAvanco + degrau * DIA_MS;
        const id = 'm-' + String(ts).padStart(13, '0') + '-a' + e.id.split('-')[1] + 'd' + degrau;
        if (mensagens.some(m => m.id === id)) continue;
        const parou = 'Você parou na etapa ' + (e.etapa + 1) + ' de ' + e.total + ' · ' + e.nomeEtapa + '.';
        const arquivado = degrau === ARQUIVO_DIAS;
        const m = LS.mensagensPadrao.usar(arquivado ? 'cadastro-arquivado' : 'cadastro-parado', { codigo: e.id, dias: ARQUIVO_DIAS, onde_parou: parou });
        novas.push({ id, ts, quando: dataHora(ts), lida: false, cod: m.codigo, tag: 'AVISOS', para: inicio.dono, reg: e.id, titulo: m.titulo, texto: m.texto });
      }
      if (novas.length) st.gravar('mensagens', [...novas, ...mensagens].slice(0, 300));
    }
  };

  // inicio (cadastros com código desde a criação da conta): { dono: nome do usuário no campo "para" das mensagens,
  // etapas: () => etapas do cadastro, emAberto: r => registro que nasce antes do envio (convite ou conta criada) }.
  LS.criarApi = ({ ns, prefixo, semente, inicio = null }) => {
    if (inicio) iniciosPorNs.set(ns, inicio);
    const st = LS.store(ns);
    const modulo = LS.modulos?.lista.find(item => item.ns === ns);
    const campo = campoWhatsapp(modulo?.codigo);
    const lista = () => {
      let l = st.ler('cadastros', null);
      if (!l) {
        l = semente();
        st.gravar('cadastros', l);
      }
      return l;
    };
    const gravarLista = l => st.gravar('cadastros', l);
    const obter = id => lista().find(r => r.id === id);
    const atualizar = (id, fn) => {
      const l = lista();
      const r = l.find(x => x.id === id);
      if (r) {
        fn(r);
        gravarLista(l);
      }
      return r;
    };
    const basesContato = () => LS.modulos.lista.map(modulo => ({
      modulo,
      registros: modulo.ns === ns ? lista() : LS.store(modulo.ns).ler('cadastros', [])
    }));
    const emailCadastroUsado = email => {
      const valor = normalizarEmail(email);
      return !!valor && basesContato().some(({ modulo, registros }) =>
        Object.hasOwn(LS.store(modulo.ns).ler('contas', {}), valor) ||
        registros.some(r => normalizarEmail(r.d?.email) === valor)
      );
    };
    const errosContato = (d, id) => {
      const atual = id ? obter(id)?.d : null;
      const email = normalizarEmail(d.email);
      const whatsapp = normalizarWhatsapp(d[campo]);
      const erros = {};
      for (const { modulo, registros } of basesContato()) {
        for (const r of registros) {
          if (r.id === id || !r.d) continue;
          if (email && email !== normalizarEmail(atual?.email) && email === normalizarEmail(r.d.email)) {
            erros.email = emailDuplicado;
          }
          if (whatsapp && whatsapp !== normalizarWhatsapp(atual?.[campo]) && whatsapp === normalizarWhatsapp(r.d[campoWhatsapp(modulo.codigo)])) {
            erros[campo] = whatsappDuplicado;
          }
        }
      }
      return erros;
    };
    const erroContato = (d, id) => Object.values(errosContato(d, id))[0];
    async function verificarContato(d, id) {
      const erros = errosContato(d, id);
      if (Object.keys(erros).length || !modulo || !window.LS.sincroniaCadastros?.disponivel?.()) return erros;
      try {
        const resposta = await fetch(new URL('api/cadastros', LS.raiz), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ acao: 'verificar-contato', ns, id, email: d.email, whatsapp: d[campo] }),
          signal: AbortSignal.timeout(3000)
        });
        if (resposta.status !== 200) return erros;
        const contato = await resposta.json();
        if (contato.email === true) erros.email = emailDuplicado;
        if (contato.whatsapp === true) erros[campo] = whatsappDuplicado;
      } catch {
        // Quando a sincronia estiver indisponível, o protótipo usa a validação local.
      }
      return erros;
    }
    const verificarEmailCadastro = async email => emailCadastroUsado(email) || !!(await verificarContato({ email })).email;
    const whatsappTeste = () => {
      let numero = 990084000;
      while (errosContato({ [campo]: '13' + numero })[campo]) numero++;
      return LS.mascara('tel', '13' + numero);
    };
    const historico = (r, txt) => {
      r.hist = r.hist || [];
      r.hist.push([LS.agora(), txt]);
    };
    const registrarConsultaFicha = (id, tipo) => {
      const eventos = {
        ficha: 'abriu a ficha do cadastro',
        dados: 'consultou dados pessoais completos (CPF/CNPJ/RG), nascimento e contatos',
        contato: 'consultou o telefone e o e-mail completos no cartão de contato (Zap)',
        renda: 'consultou a renda e os moradores para a análise de renda',
        documentos: 'consultou documentos do cadastro',
        comparacao: 'consultou dados pessoais completos (CPF/CNPJ/RG) e a lista de documentos do cadastro',
        financeiro: 'consultou dados bancários e Pix do perfil financeiro',
        contrato: 'consultou o contrato aceito e os dados pessoais completos'
      };
      if (!Object.hasOwn(eventos, tipo)) return false;
      const registros = lista();
      const cadastro = registros.find(r => r.id === id);
      if (!cadastro) return false;
      historico(cadastro, LS.quemAdm() + ' · ' + eventos[tipo]);
      return gravarLista(registros);
    };
    // sequencial e nunca reutilizado: guarda o maior número já usado
    const preenchendo = () => st.ler('preenchendo', []) || [];
    const reservarCodigo = () => {
      const maior = Math.max(st.ler('seq', 0), ...lista().concat(preenchendo()).map(r => +String(r.id).split('-')[1] || 0));
      st.gravar('seq', maior + 1);
      return prefixo + '-' + String(maior + 1).padStart(4, '0');
    };
    const proximoCodigo = () => {
      const codigo = reservarCodigo();
      LS.marcarNovo(ns, 'cadastros', codigo);
      return codigo;
    };
    // ---------- cadastro em preenchimento: o código nasce com a conta e continua o mesmo no envio ----------
    const entradaDe = email => preenchendo().find(e => mesmoEmail(e.email, email));
    // Devolve o código da pessoa. Cria só se ela ainda não tiver; o mesmo e-mail sempre volta para o mesmo código.
    // reg: código que já existe para ela (convite da ADM ou registro criado junto com a conta).
    const abrirCadastro = (email, { reg = '' } = {}) => {
      if (!inicio || !normalizarEmail(email)) return '';
      const existente = registroDe(lista(), email, reg);
      if (existente && !inicio.emAberto?.(existente)) return existente.id;
      const aberta = entradaDe(email);
      if (aberta) return aberta.id;
      const id = existente?.id || reg || reservarCodigo();
      const agora = Date.now();
      LS.marcarNovo(ns, 'preenchendo', id);
      st.gravar('preenchendo', [{ id, email: normalizarEmail(email), criadoEm: agora, ultimoAvanco: agora, etapa: 0, nome: '', whatsapp: '' }, ...preenchendo()]);
      // Quem já tem registro (convite da ADM ou base antiga) já recebeu as boas-vindas do módulo.
      if (existente) return id;
      const m = LS.mensagensPadrao.usar('conta-criada', { codigo: id });
      registrarMensagem({ cod: m.codigo, tag: 'AVISOS', titulo: m.titulo, texto: m.texto, para: inicio.dono, reg: id });
      return id;
    };
    const fecharCadastro = email => {
      if (!entradaDe(email)) return;
      st.gravar('preenchendo', preenchendo().filter(e => !mesmoEmail(e.email, email)));
      const guardados = st.ler('rascunhos-conta', {});
      if (Object.hasOwn(guardados, normalizarEmail(email))) {
        delete guardados[normalizarEmail(email)];
        st.gravar('rascunhos-conta', guardados);
      }
    };
    // Código usado no envio do cadastro: o que a pessoa recebeu ao criar a conta. Sem ele (dado antigo), gera o próximo.
    const codigoDoCadastro = email => {
      const id = entradaDe(email)?.id;
      fecharCadastro(email);
      if (!id || obter(id)) return proximoCodigo();
      LS.marcarNovo(ns, 'cadastros', id);
      return id;
    };
    // Etapa e data do último avanço. Nome e WhatsApp só entram depois do aceite LGPD; antes, a ADM vê apenas o e-mail.
    const registrarAvanco = (email, R) => {
      if (!entradaDe(email)) {
        if (!Object.hasOwn(st.ler('contas', {}), normalizarEmail(email))) return;
        abrirCadastro(email);
      }
      const l = preenchendo();
      const e = l.find(x => mesmoEmail(x.email, email));
      if (!e) return;
      const aceitou = R.d.aceite_lgpd === true;
      const novo = { etapa: R.etapa || 0, nome: aceitou ? String(R.d.nome_completo || R.d.nome || '').trim() : '', whatsapp: aceitou ? String(R.d[campo] || '') : '' };
      if (Object.keys(novo).every(k => e[k] === novo[k]) && Date.now() - e.ultimoAvanco < 60000) return;
      Object.assign(e, novo, { ultimoAvanco: Date.now() });
      st.gravar('preenchendo', l);
    };
    // Todo cadastro grava o rascunho em "rascunho" ou em "rascunhos" (por e-mail): o avanço é registrado daqui, sem código em cada tela.
    if (inicio) LS.aoGravar?.((nsGravado, chave, valor) => {
      if (nsGravado !== ns || !['rascunho', 'rascunhos'].includes(chave)) return;
      const email = normalizarEmail(st.ler('sessao', {})?.email);
      const R = chave === 'rascunho' ? valor : valor?.[email];
      if (!email || !R?.d || !mesmoEmail(R.d.email, email)) return;
      registrarAvanco(email, R);
      if (chave === 'rascunho' && entradaDe(email)) st.gravar('rascunhos-conta', { ...st.ler('rascunhos-conta', {}), [email]: R });
    });

    async function hash(txt) {
      try {
        const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
        return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        let h = 0;
        for (const c of txt) h = (h * 31 + c.charCodeAt(0)) | 0;
        return 'x' + (h >>> 0).toString(16);
      }
    }
    const contas = () => st.ler('contas', {});
    const prepararConta = async (email, senha) => ({ h: await hash(email.toLowerCase() + '|' + senha), erros: 0 });
    // reg: código que a pessoa já tem (convite da ADM). Sem ele, a conta nasce com um código novo.
    async function criarConta(email, senha, { reg = '' } = {}) {
      const conta = await prepararConta(email, senha);
      const c = contas();
      c[email.toLowerCase()] = conta;
      if (!st.gravar('contas', c)) return false;
      abrirCadastro(email, { reg });
      return true;
    }
    async function entrar(email, senha) {
      const k = email.toLowerCase();
      const hashDigitado = await hash(k + '|' + senha);
      const c = contas(), conta = c[k];
      if (!conta) return { erro: 'E-mail ou senha incorretos.' };
      if (conta.erros >= 5) return { erro: 'Acesso bloqueado após 5 tentativas. Use o link de recuperação de senha.', bloqueado: true };
      if (conta.h !== hashDigitado) {
        conta.erros++;
        st.gravar('contas', c);
        const bloqueado = conta.erros >= 5;
        const erro = bloqueado ? 'Acesso bloqueado após 5 tentativas. Enviamos um link para criar uma nova senha.'
          : 'E-mail ou senha incorretos. Tentativa ' + conta.erros + ' de 5.';
        return { erro, bloqueado };
      }
      conta.erros = 0;
      st.gravar('contas', c);
      return { ok: true };
    }

    // mensagens: { id, ts, cod, tag, titulo, texto, destaque, para: 'usuario' | 'ADM', reg, quando, lida }
    // O id estável e o ts permitem juntar as mensagens de navegadores diferentes sem duplicar.
    const mensagens = () => st.ler('mensagens', []);
    const registrarMensagem = m => {
      const l = mensagens();
      const agora = Date.now();
      const nova = { id: 'm-' + String(agora).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 10), ts: agora, quando: LS.agora(), lida: false, ...m };
      LS.marcarNovo(ns, 'mensagens', nova.id);
      l.unshift(nova);
      st.gravar('mensagens', l.slice(0, 300));
      return nova;
    };
    const marcarLidas = filtro => {
      const l = mensagens();
      l.forEach(m => { if (filtro(m)) m.lida = true; });
      st.gravar('mensagens', l);
    };
    // Lembrete para a ADM (regra do kit): uma mensagem "esperando a sua ação" que lista os cadastros parados na ADM.
    // Atualiza sozinha quando a lista muda (volta a ficar não lida) e some quando não há mais nada pendente.
    // Não é uma mensagem padrão com código oficial: aparece como "Lembrete".
    const lembrarAdm = (para, itens) => {
      const l = mensagens(), i = l.findIndex(m => m.lembrete && m.para === para);
      const texto = itens.map(x => '• ' + x).join('\n');
      if (!itens.length) {
        if (i >= 0) {
          l.splice(i, 1);
          st.gravar('mensagens', l);
        }
        return;
      }
      if (i >= 0 && l[i].texto === texto) return;
      if (i >= 0) l.splice(i, 1);
      l.unshift({ lembrete: true, cod: 'Lembrete', tag: 'AVISOS', titulo: itens.length === 1 ? '1 cadastro esperando a sua ação' : itens.length + ' cadastros esperando a sua ação', texto, para, reg: '', quando: LS.agora(), lida: false });
      st.gravar('mensagens', l.slice(0, 300));
    };
    const preencher = (texto, v) => String(texto || '').replace(/\{([a-z_]+)\}|\[([a-z_]+)\]/g, (x, a, b) => v[a || b] != null ? v[a || b] : x);

    return { st, lista, gravarLista, obter, atualizar, historico, registrarConsultaFicha, proximoCodigo, abrirCadastro, codigoDoCadastro, fecharCadastro,
      prepararConta, criarConta, entrar, mensagens,
      emailCadastroUsado, errosContato, erroContato, verificarContato, verificarEmailCadastro, whatsappTeste,
      registrarMensagem, marcarLidas, preencher, lembrarAdm,
      reiniciarTudo() { ['cadastros', 'mensagens', 'contas', 'sessao', 'rascunho', 'seq', 'preenchendo', 'rascunhos-conta'].forEach(k => st.apagar(k)); } };
  };
  // CPF de teste com dígitos válidos (só para dados fictícios)
  LS.cpfTeste = base => {
    let s = String(base).padStart(9, '0').slice(-9);
    for (let t = 9; t < 11; t++) {
      let soma = 0;
      for (let i = 0; i < t; i++) soma += +s[i] * (t + 1 - i);
      s += ((soma * 10) % 11) % 10;
    }
    return LS.mascara('cpf', s);
  };
})();
