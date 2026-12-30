/* Love Sale · Contas a Pagar e Contas a Receber · regras e base do protótipo (window.ApiContas).
   - cada usuário tem a própria base (chave "dono:<papel>:<código>"): toda função lê o usuário da sessão, nunca do endereço nem do e-mail;
   - dinheiro sempre em centavos inteiros; multa em centésimos de % (2% = 200), sem número quebrado na soma;
   - datas em AAAA-MM-DD. "Hoje" é o dia de Brasília; na prévia, o dia de exemplo de ContasDados.HOJE_EXEMPLO;
   - a conta recorrente é uma só: os vencimentos são calculados e cada pagamento fica guardado em "baixas", com os valores do dia;
   - no sistema real, cada função vira uma chamada à API, e o servidor confere o dono em toda consulta. Dados fictícios. */
(() => {
  'use strict';
  const LS = window.LS;
  const D = window.ContasDados;
  const NS = 'ls-contas-v1';
  const st = LS.store(NS);
  const SEM_DATA = 'sem-data';
  const ANOS_MAX = 3;
  const dois = n => String(n).padStart(2, '0');

  // ---------- datas ----------
  const partes = iso => iso.split('-').map(Number);
  const montar = (a, m, d) => a + '-' + dois(m) + '-' + dois(d);
  const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const hojeBrasilia = (agora = new Date()) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(agora);
    const v = Object.fromEntries(p.map(x => [x.type, x.value]));
    return v.year + '-' + v.month + '-' + v.day;
  };
  const hoje = () => D.HOJE_EXEMPLO || hojeBrasilia();
  const somarDias = (iso, dias) => {
    const [a, m, d] = partes(iso);
    return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
  };
  // Sempre a partir da data original: 31/01 → 28/02 → 31/03 (e não 28/03).
  const somarMeses = (iso, meses) => {
    const [a, m, d] = partes(iso);
    const total = a * 12 + (m - 1) + meses;
    const ano = Math.floor(total / 12);
    const mes = (total % 12) + 1;
    return montar(ano, mes, Math.min(d, ultimoDia(ano, mes)));
  };
  const semana = iso => {
    const [a, m, d] = partes(iso);
    const dia = (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7; // segunda = 0
    return [somarDias(iso, -dia), somarDias(iso, 6 - dia)];
  };
  const faixa = (periodo, dia = hoje()) => {
    if (periodo === 'hoje') return [dia, dia];
    if (periodo === 'semana') return semana(dia);
    const [a, m] = partes(dia);
    return [montar(a, m, 1), montar(a, m, ultimoDia(a, m))];
  };
  const lerData = texto => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(texto || '').trim());
    if (!m) return '';
    const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return a >= 1900 && a <= 2199 && mes >= 1 && mes <= 12 && d >= 1 && d <= ultimoDia(a, mes) ? montar(a, mes, d) : '';
  };
  const mostrarData = iso => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : '');

  // ---------- dinheiro, multa, Pix e link ----------
  const LIMITE_CENTAVOS = 99999999999; // R$ 999.999.999,99
  const lerMoeda = texto => {
    const n = Number(LS.dig(texto).slice(0, 11));
    return n ? Math.min(n, LIMITE_CENTAVOS) : null; // só zeros é campo vazio: o valor pode ser apagado
  };
  const mostrarMoeda = centavos => {
    const n = Math.round(Number(centavos) || 0);
    return 'R$ ' + String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + dois(n % 100);
  };
  // Aceita só número de 0 a 100, com até 2 casas: "2", "2%", "2,5". Devolve centésimos de %; null = vazio; undefined = não é número.
  const lerMulta = texto => {
    const t = String(texto ?? '').replace(/[\s%]/g, '').replace('.', ',');
    if (!t) return null;
    const m = /^(\d{1,3})(?:,(\d{0,2}))?$/.exec(t);
    if (!m) return undefined;
    const n = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
    return n <= 10000 ? n : undefined;
  };
  const mostrarMulta = n => (n == null ? '' : String(n / 100).replace('.', ',') + '%');
  // Centavos × centésimos de %, com arredondamento para o centavo mais próximo. BigInt: sem perda em valor alto.
  const multaDe = (centavos, multa) => Number((BigInt(centavos || 0) * BigInt(multa || 0) + 5000n) / 10000n);

  const pixDe = valor => {
    const v = String(valor || '').trim();
    const n = LS.dig(v);
    if (!v) return { ok: false, vazio: true, tipo: '', erro: 'Informe a chave Pix.' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { ok: true, tipo: 'E-mail' };
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return { ok: true, tipo: 'Chave aleatória' };
    if (/^[\d\s().+/-]+$/.test(v)) {
      if (n.length === 14 && LS.validoOficial.cnpj(n)) return { ok: true, tipo: 'CNPJ' };
      if (n.length === 11 && !/^[(+]/.test(v) && LS.validoOficial.cpf(n)) return { ok: true, tipo: 'CPF' };
      if (/^(\+?55\s?)?\(?\d{2}\)?\s?\d{4,5}-?\d{4}$/.test(v) && (/[(+]/.test(v) || n[2] === '9')) return { ok: true, tipo: 'Telefone' };
    }
    return { ok: false, tipo: '', erro: 'Confira a chave Pix: use CPF, CNPJ, e-mail, telefone com DDD ou chave aleatória.' };
  };

  const linkDe = valor => {
    const v = String(valor || '').trim();
    if (!v) return { ok: false, vazio: true };
    const erro = 'Use um endereço que comece com http:// ou https://.';
    if (/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^https?:\/\//i.test(v)) return { ok: false, erro };
    try {
      const url = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password || !/^[^.]+(\.[^.]+)+$/.test(url.hostname)) return { ok: false, erro };
      return { ok: true, url: url.href, site: url.hostname };
    } catch {
      return { ok: false, erro };
    }
  };

  // ---------- dono: a pessoa da área de onde a tela foi aberta, sempre com sessão ativa ----------
  // O login do comprador e o do proprietário não encerram a sessão da ADM: podem existir duas ou mais contas abertas no navegador.
  // A área de origem (document.referrer) só escolhe entre as sessões ativas. Ela nunca abre a conta de quem não entrou, e nada no
  // endereço da página muda o dono.
  const ADM = 'adm';
  const COMPRADORES = 'compradores';
  const PROPRIETARIO = 'proprietario';
  const minusculo = v => String(v || '').trim().toLowerCase();
  const nomeDe = (r, reserva) => String(r?.d?.nome_completo || r?.d?.nome || r?.d?.nome_fantasia || r?.d?.ind_nome_fantasia || '').trim() || reserva;
  const listaDe = (base, chave) => {
    const lista = base.ler(chave, []);
    return Array.isArray(lista) ? lista.filter(Boolean) : [];
  };
  // chave: de quem são as contas. É sempre o código do cadastro (CMP-…, PR-…, ADV-…), que o sistema gera. O e-mail não serve: ele pode
  // ser digitado, repetido ou trocado. Sem código, a chave fica vazia e nenhuma conta abre.
  const sessao = (papel, codigo, marcaExtra, dados) => ({
    papel, chave: codigo ? papel + ':' + codigo + (marcaExtra ? ':' + marcaExtra : '') : '', id: papel + ':' + (codigo || '?') + ':' + marcaExtra, adm: false, ...dados
  });
  function sessaoDaAdm() {
    const a = LS.auth?.atual?.();
    // A conta do Google não tem código no portal: vale o e-mail que vem do Google. O da conta própria é o usuário fixo "gestor".
    const codigo = a && (a.origem === 'google' ? minusculo(a.email) : a.id);
    return a && sessao(ADM, codigo, '', { nome: a.nome, reg: '', mensagens: '', area: 'dashboard-adm/index.html#/setor/financeiro', adm: true });
  }
  function sessaoDoComprador() {
    const base = LS.store('ls-compradores-v1');
    const reg = base.ler('sessao', null)?.id;
    if (!reg) return null;
    const r = listaDe(base, 'cadastros').find(x => x.id === reg);
    const rota = 'app/dashboard/compradores/index.html#/c/' + encodeURIComponent(reg) + '/';
    // Reiniciar os compradores de exemplo faz a contagem dos códigos voltar: o instante do cadastro separa quem recebeu o mesmo código.
    return sessao(COMPRADORES, reg, r?.criadoEm ? Number(r.criadoEm).toString(36) : '', {
      nome: nomeDe(r, r?.whatsapp || 'Comprador · ' + reg), reg, area: rota + 'area', mensagens: rota + 'todas-mensagens'
    });
  }
  function sessaoDoProprietario() {
    const base = LS.store('ls-proprietarios-v1');
    const s = base.ler('sessao', null);
    if (!s?.reg) return null;
    const r = listaDe(base, 'cadastros').find(x => x.id === s.reg);
    return sessao(PROPRIETARIO, s.reg, '', { nome: nomeDe(r, s.nome || s.reg), reg: s.reg, area: 'app/area-trabalho/index.html#/area', mensagens: '' });
  }
  // Mesma regra de lib/auth/contas-cadastro.js, que devolve só a primeira sessão: aqui interessam todas.
  function sessaoDoModulo(m) {
    const base = LS.store(m.ns);
    const s = base.ler('sessao', null);
    const email = minusculo(s?.email);
    if (!email) return null;
    const doEmail = (lista, de) => lista.filter(x => minusculo(de(x)) === email);
    const cadastros = doEmail(listaDe(base, 'cadastros'), x => x.d?.email);
    const r = s.reg ? cadastros.find(x => x.id === s.reg) : null;
    if (s.reg ? !r : !Object.hasOwn(base.ler('contas', null) || {}, email)) return null;
    // Cadastro ainda não enviado: vale o código que nasceu com a conta e continua o mesmo no envio.
    const [conta, outra] = doEmail(listaDe(base, 'preenchendo'), x => x.email);
    const codigo = r ? r.id : conta && !outra ? conta.id : cadastros.length === 1 ? cadastros[0].id : '';
    return sessao(m.codigo, codigo, '', { nome: nomeDe(r, email), reg: r?.id || '', area: m.caminho + '#/area', mensagens: m.caminho + '#/todas-mensagens' });
  }
  const sessoes = () => [sessaoDaAdm(), ...(LS.modulos?.lista || []).map(sessaoDoModulo), sessaoDoComprador(), sessaoDoProprietario()].filter(Boolean);

  // Área (papel) da página anterior. '' quando ela não é uma área de trabalho do portal.
  function papelDaArea(referencia) {
    const raiz = new URL(LS.raiz, location.href);
    if (!String(referencia || '').startsWith(raiz.href)) return '';
    const caminho = referencia.slice(raiz.href.length).split(/[?#]/)[0].replace(/index\.html$/, '');
    if (/^(dashboard-adm|app\/adm)\//.test(caminho)) return ADM;
    if (caminho === 'app/area-trabalho/') return PROPRIETARIO; // as outras roles saem dela para a própria área
    const codigo = /^app\/dashboard\/([a-z-]+)\/$/.exec(caminho)?.[1] || '';
    return codigo === COMPRADORES || LS.modulos?.lista.some(m => m.codigo === codigo) ? codigo : '';
  }

  // Registro da aba. Confirmada: { chave, abertas } = de quem é a tela e quais sessões estavam abertas naquele momento.
  // Dúvida: { antes } = só as sessões que já estavam abertas, sem dizer de quem era a tela. Elas não abrem sozinhas nesta aba.
  const CHAVE_ORIGEM = 'ls-contas-origem';
  function registro() {
    try {
      const r = JSON.parse(sessionStorage.getItem(CHAVE_ORIGEM));
      return r && typeof r === 'object' ? r : null;
    } catch {
      return null; // sem registro, duas sessões abertas são sempre dúvida
    }
  }
  function registrar(valor) {
    try {
      if (valor) sessionStorage.setItem(CHAVE_ORIGEM, JSON.stringify(valor));
      else sessionStorage.removeItem(CHAVE_ORIGEM);
    } catch {
      // Vale só enquanto a página estiver aberta.
    }
  }
  const ids = lista => lista.map(s => s.id);
  const vetor = v => (Array.isArray(v) ? v : []);
  // estado desta página: null = ninguém entrou · { chave, abertas } = confirmada · { duvida } = nada aparece nem é gravado.
  let estado = null;
  function confirmar(s, abertas) {
    estado = { chave: s.chave, abertas: ids(abertas) };
    registrar(estado);
    return s;
  }
  function duvidar(abertas, antes = []) {
    // Com uma sessão só, ela é de quem acabou de entrar: não vai para "antes", e o F5 abre a conta dessa pessoa.
    const conhecidas = [...antes, ...vetor(registro()?.antes), ...(abertas.length > 1 ? ids(abertas) : [])];
    estado = { duvida: true };
    registrar({ antes: [...new Set(conhecidas)] });
    return null;
  }
  // A pessoa confirmada continua com sessão, e nenhuma outra sessão surgiu ou mudou desde então. Alguém sair não muda o dono.
  function manter(anterior, abertas) {
    const dela = abertas.find(s => s.chave && s.chave === anterior.chave);
    const conhecidas = vetor(anterior.abertas);
    if (!dela || ids(abertas).some(id => !conhecidas.includes(id))) return duvidar(abertas, conhecidas);
    if (estado?.chave === dela.chave && estado.abertas.length === abertas.length) return dela;
    return confirmar(dela, abertas);
  }
  const soUma = abertas => {
    const [s] = abertas;
    return abertas.length === 1 && s.chave && !vetor(registro()?.antes).includes(s.id) ? confirmar(s, abertas) : duvidar(abertas);
  };
  // Uma vez, ao abrir a página.
  function chegar() {
    const abertas = sessoes();
    if (!abertas.length) return registrar(null);
    const tipo = performance.getEntriesByType?.('navigation')?.[0]?.type;
    const anterior = registro();
    if (tipo !== 'reload' && tipo !== 'back_forward') {
      const papel = papelDaArea(document.referrer);
      if (papel) {
        const dela = abertas.find(s => s.papel === papel);
        return dela?.chave ? confirmar(dela, abertas) : duvidar(abertas, ids(abertas));
      }
    }
    // Só o F5 mantém a pessoa com mais de uma sessão aberta. No Voltar e no endereço direto, outra pessoa pode ter usado o navegador.
    if (tipo !== 'reload' && abertas.length > 1) return duvidar(abertas, vetor(anterior?.abertas));
    return anterior?.chave ? manter(anterior, abertas) : soUma(abertas);
  }
  // Toda leitura e toda gravação passam por aqui: as sessões são conferidas de novo a cada vez.
  function dono() {
    const abertas = sessoes();
    if (!abertas.length) {
      if (estado) registrar(null);
      estado = null;
      return null;
    }
    if (estado?.duvida) return null; // até recarregar ou entrar por uma área
    return estado ? manter(estado, abertas) : soUma(abertas);
  }
  const duvida = () => !dono() && !!estado?.duvida;
  chegar();
  // Página restaurada da memória do navegador (Voltar): vale a mesma regra do Voltar comum.
  window.addEventListener('pageshow', ev => {
    if (!ev.persisted) return;
    const abertas = sessoes();
    if (abertas.length > 1) duvidar(abertas, vetor(estado?.abertas));
  });
  // Marca curta do dono no código da conta: o endereço de uma conta não abre nada na base de outro usuário.
  const marca = texto => {
    let h = 5381;
    for (const letra of texto) h = (h * 33 + letra.codePointAt(0)) >>> 0;
    return h.toString(36).padStart(7, '0');
  };

  function semente(chave) {
    const base = { v: 1, seq: 0, contas: [], bancos: [], bancoSel: '', termo: null, avisos: {} };
    const novo = prefixo => prefixo + '-' + marca(chave) + '-' + String(++base.seq).padStart(4, '0');
    for (const lado of Object.keys(D.LADOS)) {
      for (const [letra, ref, valor, recorrencia, venc, forma, doc, link, obs = ''] of D.EXEMPLOS[lado]) {
        const comissao = lado === 'receber' && ref === 'Comissões';
        base.contas.push({
          id: novo(lado), lado, inserida: venc < '2027' ? '2026-12-01' : '2027-01-05', quem: D.PESSOA[lado] + letra,
          refTipo: lado === 'receber' ? (comissao ? 'comissoes' : 'outros') : '', referencia: comissao ? '' : ref, valor, recorrencia,
          venc, vencTxt: mostrarData(venc), multa: 200, forma, docs: [doc ? { nome: doc, ref: 'exemplo' } : null, null], links: [link || '', ''], obs,
            baixas: {}
        });
      }
      D.ANO_EXEMPLO.meses.forEach(([qtd, total], mes) => {
        const parte = Math.floor(total / qtd);
        for (let i = 0; i < qtd; i++) {
          const venc = montar(D.ANO_EXEMPLO.ano, mes + 1, 2 + i * 2);
          const [letra, ref, , , , forma] = D.EXEMPLOS[lado][i % D.EXEMPLOS[lado].length];
          const comissao = lado === 'receber' && ref === 'Comissões';
          const conta = {
            id: novo(lado), lado, inserida: venc, quem: D.PESSOA[lado] + letra, refTipo: lado === 'receber' ? (comissao ? 'comissoes' : 'outros') : '',
            referencia: comissao ? '' : ref, valor: parte + (i ? 0 : total - parte * qtd), recorrencia: 'unico', venc, vencTxt: mostrarData(venc),
            multa: 200, forma, docs: [null, null], links: ['', ''], obs: '', baixas: {}
          };
          conta.baixas[venc] = retrato(conta, venc, venc);
          base.contas.push(conta);
        }
      });
    }
    base.bancos = D.BANCOS.map(b => ({ id: novo('banco'), ...b }));
    base.bancoSel = base.bancos[0].id;
    return base;
  }
  function ler() {
    const d = dono();
    if (!d) return null;
    const salva = st.ler('dono:' + d.chave, null);
    const base = salva?.v === 1 ? salva : semente(d.chave);
    donoDaBase.set(base, d.chave);
    if (base !== salva) gravar(base);
    return base;
  }
  // A base só volta para a pessoa de quem ela foi lida, e só se ela ainda for a dona confirmada na hora de gravar.
  const donoDaBase = new WeakMap();
  function gravar(base) {
    const chave = donoDaBase.get(base);
    return !!chave && dono()?.chave === chave && st.gravar('dono:' + chave, base);
  }
  const SEM_CONTA = { erro: 'Entre na sua conta para usar este módulo.' };
  const NAO_ACHOU = { erro: 'Conta não encontrada.' };
  const naoGravou = () => (dono() ? { erro: 'Não foi possível salvar neste navegador.' } : SEM_CONTA);
  // Conta sem nenhum campo preenchido (a pessoa digitou e apagou) não entra em lista nenhuma.
  const semNada = c => !c.quem.trim() && !c.refTipo && !c.referencia.trim() && c.valor == null && !c.recorrencia && !c.vencTxt && c.multa == null &&
    !c.forma && !c.obs.trim() && !c.docs.some(Boolean) && !c.links.some(l => l.trim());
  const achar = (base, lado, id) => base?.contas.find(c => c.id === id && c.lado === lado) || null;

  // ---------- recorrência e situação ----------
  const referencia = c => (c.refTipo === 'comissoes' ? 'Comissões' : c.referencia || (c.refTipo === 'outros' ? 'Outros' : ''));
  const recorrente = c => ['quinzenal', 'mensal', 'trimestral'].includes(c.recorrencia);
  const passo = (c, i) => (c.recorrencia === 'quinzenal' ? somarDias(c.venc, i * 15) : somarMeses(c.venc, i * (c.recorrencia === 'trimestral' ? 3 : 1)));
  // A repetição para 3 anos depois da inserção (ou do primeiro vencimento, se ele for mais antigo).
  const fim = c => somarMeses(c.venc && c.venc < c.inserida ? c.venc : c.inserida, ANOS_MAX * 12);
  function vencimentos(c) {
    if (!c.venc) return [SEM_DATA];
    if (!recorrente(c)) return [c.venc];
    const lista = [];
    for (let i = 0; passo(c, i) < fim(c); i++) lista.push(passo(c, i));
    return lista.length ? lista : [c.venc];
  }
  const completou3Anos = (c, dia = hoje()) => !c.cancelada && recorrente(c) && !!c.venc && dia >= fim(c);

  // Um vencimento da conta, com a multa já calculada se estiver em atraso.
  function vencimento(c, venc, dia = hoje()) {
    const vencida = venc !== SEM_DATA && venc < dia;
    const principal = c.valor || 0;
    const multa = vencida ? multaDe(principal, c.multa) : 0;
    return { id: c.id, venc, quem: c.quem, referencia: referencia(c), forma: c.forma, principal, multa, total: principal + multa, vencida };
  }
  // O que foi pago fica como estava no dia: mudar a conta depois não muda o resumo anual.
  const retrato = (c, venc, em) => ({ ...vencimento(c, venc, em), em, recorrencia: c.recorrencia });
  const emAberto = (base, lado, dia) => base.contas
    .filter(c => c.lado === lado && !c.cancelada && !semNada(c))
    .flatMap(c => vencimentos(c).filter(v => !c.baixas[v]).map(v => vencimento(c, v, dia)))
    .sort((a, b) => a.venc.localeCompare(b.venc) || a.quem.localeCompare(b.quem));
  const somar = itens => itens.reduce((t, i) => ({
    qtd: t.qtd + 1, principal: t.principal + i.principal, multa: t.multa + i.multa, total: t.total + i.total
  }), { qtd: 0, principal: 0, multa: 0, total: 0 });
  const comTotal = itens => ({ itens, ...somar(itens) });

  // ---------- consultas ----------
  function periodo(lado, qual, dia = hoje()) {
    const base = ler();
    if (!base) return comTotal([]);
    const [de, ate] = faixa(qual, dia);
    return comTotal(emAberto(base, lado, dia).filter(i => i.venc !== SEM_DATA && i.venc >= de && i.venc <= ate));
  }
  const semData = lado => {
    const base = ler();
    return base ? emAberto(base, lado).filter(i => i.venc === SEM_DATA) : [];
  };
  function vencidas(lado, dia = hoje()) {
    const base = ler();
    return comTotal(base ? emAberto(base, lado, dia).filter(i => i.vencida) : []);
  }
  const baixas = lado => {
    const base = ler();
    return base ? base.contas.filter(c => c.lado === lado).flatMap(c => Object.values(c.baixas)) : [];
  };
  function anual(lado, ano) {
    const todas = baixas(lado);
    const doAno = todas.filter(b => b.em.startsWith(ano + '-'));
    const meses = D.MESES.map((nome, i) => ({ nome, mes: dois(i + 1), ...somar(doAno.filter(b => b.em.slice(5, 7) === dois(i + 1))) }));
    return { ano, meses, ...somar(doAno) };
  }
  // Anos com conta paga, mais o atual. Abre o ano atual; se ele ainda está vazio, o último que tem conta.
  function anos(lado) {
    const atual = hoje().slice(0, 4);
    const com = [...new Set(baixas(lado).map(b => b.em.slice(0, 4)))].sort();
    return { lista: [...new Set([...com, atual])].sort(), inicial: com.includes(atual) || !com.length ? atual : com.at(-1) };
  }
  const doMes = (lado, anoMes) => comTotal(baixas(lado).filter(b => b.em.startsWith(anoMes + '-')).sort((a, b) => a.em.localeCompare(b.em)));

  // ---------- cadastro da conta ----------
  function obter(lado, id) {
    const c = achar(ler(), lado, id);
    return c && !c.cancelada ? c : null;
  }
  const abertaPrimeira = c => vencimentos(c).find(v => !c.baixas[v]) || '';
  const nova = lado => ({
    id: '', lado, inserida: hoje(), quem: '', refTipo: '', referencia: '', valor: null, recorrencia: '', venc: '', vencTxt: '', multa: null, forma: '',
    docs: [null, null], links: ['', ''], obs: '', baixas: {}
  });
  const CAMPOS = {
    quem: v => ({ quem: String(v).slice(0, 120) }),
    refTipo: v => (['comissoes', 'outros'].includes(v) ? { refTipo: v } : null),
    referencia: (v, c) => ({ referencia: String(v).slice(0, 120), ...(c.lado === 'receber' && String(v).trim() ? { refTipo: 'outros' } : {}) }),
    valor: v => ({ valor: lerMoeda(v) }),
    recorrencia: v => (Object.hasOwn(D.RECORRENCIAS, v) ? { recorrencia: v } : null),
    venc: v => ({ vencTxt: String(v).slice(0, 10), venc: lerData(v) }),
    // Enquanto a pessoa digita, "20" pode ser só o começo de "200". Se o valor é recusado, a multa volta para a que valia antes
    // (multaAntes) e o texto fica guardado em multaTxt, para o erro continuar na tela depois do F5.
    multa: (v, c) => {
      const antes = c.multaAntes === undefined ? c.multa : c.multaAntes;
      const n = lerMulta(v);
      return n === undefined ? { multa: antes, multaAntes: antes, multaTxt: String(v).slice(0, 20) } : { multa: n, multaAntes: antes, multaTxt: '' };
    },
    forma: v => (Object.hasOwn(D.FORMAS, v) ? { forma: v } : null),
    link0: (v, c) => ({ links: [String(v).slice(0, 500), c.links[1]] }),
    link1: (v, c) => ({ links: [c.links[0], String(v).slice(0, 500)] }),
    obs: v => ({ obs: String(v).slice(0, 1000) })
  };
  const ERRO_MULTA = 'Digite só o número da multa, em %, de 0 a 100.';
  // O que está errado na conta, sempre a partir do que ficou guardado: a tela mostra igual antes e depois do F5.
  function erros(c) {
    const links = [0, 1].map(i => ['link' + i, linkDe(c.links[i]).erro]);
    return Object.fromEntries([['multa', c.multaTxt ? ERRO_MULTA : ''],
      ['venc', c.vencTxt && !c.venc ? 'Esta data não existe. Confira o dia, o mês e o ano.' : ''], ...links].filter(([, texto]) => texto));
  }
  const travada = c => Object.keys(c.baixas).length > 0;
  // Salva um campo. Sem id, a conta nasce no primeiro campo preenchido. Devolve { ok, id } ou { erro }.
  function salvarCampo(lado, id, campo, valor) {
    const base = ler();
    if (!base) return SEM_CONTA;
    if (!Object.hasOwn(D.LADOS, lado) || !Object.hasOwn(CAMPOS, campo)) return NAO_ACHOU;
    let c = id ? achar(base, lado, id) : nova(lado);
    if (!c || c.cancelada) return NAO_ACHOU;
    // Com pagamento registrado, a data e a recorrência não mudam: um mês já pago voltaria a aparecer em aberto.
    if (travada(c) && ['venc', 'recorrencia'].includes(campo)) return { erro: 'Desfaça antes o que já foi registrado nesta conta.' };
    const muda = CAMPOS[campo](valor ?? '', c);
    if (!muda) return { erro: 'Escolha uma das opções.' };
    if (!id) c = incluir(base, c);
    Object.assign(c, muda);
    if (!gravar(base)) return naoGravou();
    return campo === 'multa' && c.multaTxt ? { erro: ERRO_MULTA, id: c.id } : { ok: true, id: c.id };
  }
  // Terminou de digitar: a multa aceita passa a ser o ponto de partida da próxima digitação.
  function confirmarMulta(lado, id) {
    const base = ler();
    const c = achar(base, lado, id);
    if (!c || c.multaTxt || c.multaAntes === undefined) return;
    delete c.multaAntes;
    gravar(base);
  }
  function incluir(base, c) {
    c.id = c.lado + '-' + marca(dono().chave) + '-' + String(++base.seq).padStart(4, '0');
    base.contas.push(c);
    return c;
  }
  // doc: { nome, ref } ou null para tirar. Só PDF e imagem, em 2 lugares.
  function salvarDocumento(lado, id, i, doc) {
    const base = ler();
    if (!base) return SEM_CONTA;
    if (![0, 1].includes(i)) return { erro: 'Pode anexar até 2 documentos.' };
    if (doc && !/\.(pdf|jpe?g|png|webp)$/i.test(doc.nome || '')) return { erro: 'Escolha um arquivo PDF, JPG ou PNG.' };
    let c = id ? achar(base, lado, id) : nova(lado);
    if (!c || c.cancelada) return NAO_ACHOU;
    if (!id) c = incluir(base, c);
    c.docs[i] = doc ? { nome: String(doc.nome).slice(0, 150), ref: String(doc.ref || '') } : null;
    return gravar(base) ? { ok: true, id: c.id } : naoGravou();
  }

  // ---------- pagar, receber, desfazer e cancelar ----------
  function baixar(lado, id, venc) {
    const base = ler();
    if (!base) return SEM_CONTA;
    const c = achar(base, lado, id);
    if (!c || c.cancelada || !vencimentos(c).includes(venc)) return NAO_ACHOU;
    if (c.baixas[venc]) return { ok: true, repetido: true, venc }; // segundo clique: nada muda no resumo anual
    if (c.multaTxt) return { erro: 'Corrija a multa antes de continuar.', campo: 'multa' };
    if (semNada(c)) return { erro: 'Preencha a conta antes de continuar.' };
    c.baixas[venc] = retrato(c, venc, hoje());
    return gravar(base) ? { ok: true, venc } : naoGravou();
  }
  function desfazer(lado, id, venc) {
    const base = ler();
    if (!base) return SEM_CONTA;
    const c = achar(base, lado, id);
    if (!c?.baixas[venc]) return NAO_ACHOU;
    delete c.baixas[venc];
    delete c.cancelada; // conta cancelada volta a ficar em aberto, com os próximos vencimentos se ela se repete
    return gravar(base) ? { ok: true } : naoGravou();
  }
  // Sai das listas e dos totais em aberto. O que já foi pago ou recebido continua no resumo anual.
  function cancelar(lado, id) {
    const base = ler();
    if (!base) return SEM_CONTA;
    const c = achar(base, lado, id);
    if (!c || c.cancelada) return NAO_ACHOU;
    c.cancelada = hoje();
    return gravar(base) ? { ok: true } : naoGravou();
  }
  const cancelada = (lado, id) => !!achar(ler(), lado, id)?.cancelada;
  const paga = (lado, id, venc) => achar(ler(), lado, id)?.baixas[venc] || null;

  // ---------- contas bancárias (as mesmas em A pagar e A receber) ----------
  const bancos = () => ler()?.bancos || [];
  const banco = id => bancos().find(b => b.id === id) || null;
  const bancoSelecionado = () => banco(ler()?.bancoSel);
  function selecionarBanco(id) {
    const base = ler();
    if (!base?.bancos.some(b => b.id === id)) return NAO_ACHOU;
    base.bancoSel = id;
    return gravar(base) ? { ok: true } : naoGravou();
  }
  const CAMPOS_BANCO = ['titular', 'banco', 'agencia', 'conta', 'pix', 'tipo'];
  const bancoVazio = dados => !CAMPOS_BANCO.some(k => String(dados?.[k] || '').trim());
  // O que foi digitado e ainda não foi salvo, separado por pessoa: { id: conta que está sendo corrigida, dados }.
  const chaveRascunho = d => 'rascunho-banco:' + d.chave;
  function rascunhoBanco() {
    const d = dono();
    const r = d && st.ler(chaveRascunho(d), null);
    return r?.dados && (!r.id || banco(r.id)) ? r : null;
  }
  function guardarRascunhoBanco(dados, id = '') {
    const d = dono();
    if (!d) return;
    if (!dados || (!id && bancoVazio(dados))) st.apagar(chaveRascunho(d));
    else st.gravar(chaveRascunho(d), { id, dados: Object.fromEntries(CAMPOS_BANCO.map(k => [k, String(dados[k] || '').slice(0, 120)])) });
  }
  function salvarBanco(dados, id = '') {
    const base = ler();
    if (!base) return SEM_CONTA;
    if (bancoVazio(dados)) return { erro: 'Preencha pelo menos um campo da conta bancária.' };
    const limpo = Object.fromEntries(['titular', 'banco', 'agencia', 'conta', 'pix'].map(k => [k, String(dados[k] || '').trim().slice(0, 120)]));
    limpo.tipo = Object.hasOwn(D.TIPOS_CONTA, dados.tipo) ? dados.tipo : '';
    const pix = pixDe(limpo.pix);
    if (!pix.ok && !pix.vazio) return { erro: pix.erro, campo: 'pix' };
    let b = id ? base.bancos.find(x => x.id === id) : null;
    if (id && !b) return NAO_ACHOU;
    if (!b) {
      b = { id: 'banco-' + marca(dono().chave) + '-' + String(++base.seq).padStart(4, '0') };
      base.bancos.push(b);
    }
    Object.assign(b, limpo);
    base.bancoSel = b.id;
    return gravar(base) ? { ok: true, id: b.id } : naoGravou();
  }
  const tipoCurto = tipo => ({ corrente: 'Corrente', poupanca: 'Poupança' }[tipo] || '');
  const textoPix = b => [
    '*DADOS DA CONTA PARA PIX*', '', 'Titular: ' + b.titular, 'Banco: ' + b.banco, 'Agência: ' + b.agencia, 'Conta: ' + b.conta,
    'Tipo: ' + tipoCurto(b.tipo), '', 'Chave Pix: ' + b.pix, '', 'Att: ' + (dono()?.nome || '')
  ].join('\n');

  // ---------- termo: um aceite por usuário, para os dois lados ----------
  const termoAceito = () => !!ler()?.termo;
  function aceitarTermo(marcado) {
    const base = ler();
    if (!base) return SEM_CONTA;
    if (!marcado) return { erro: 'Marque "Li e aceito os termos" para continuar.' };
    base.termo = base.termo || { em: new Date().toISOString() };
    return gravar(base) ? { ok: true } : naoGravou();
  }

  // ---------- avisos: vencimento do dia e conta com 3 anos ----------
  function avisos(dia = hoje()) {
    const base = ler();
    if (!base) return [];
    return Object.keys(D.LADOS).flatMap(lado => {
      const vence = emAberto(base, lado, dia).some(i => i.venc === dia);
      const antigas = base.contas.filter(c => c.lado === lado && completou3Anos(c, dia));
      return [...(vence ? [{ tipo: 'vencimento', lado, chave: 'vencimento|' + lado + '|' + dia }] : []),
        ...antigas.map(c => ({ tipo: 'tres-anos', lado, chave: 'tres-anos|' + c.id, referencia: referencia(c) }))];
    });
  }
  // Entrega em Minhas Mensagens (lib/api/todas-mensagens.js), uma vez cada. Só para quem tem código: sem ele, a mensagem iria para o cargo todo.
  // No sistema real, quem envia é o servidor, no dia, mesmo sem a pessoa abrir o módulo.
  function entregarAvisos(dia = hoje()) {
    const TM = window.ApiTodasMensagens;
    const d = dono();
    if (!TM || !d?.reg || !TM.liberado(d.papel)) return 0;
    const base = ler();
    const novos = avisos(dia).filter(a => !base.avisos[a.chave]);
    let enviados = 0;
    for (const a of novos) {
      if (dono()?.chave !== d.chave) return enviados;
      const vencimentoDoDia = a.tipo === 'vencimento';
      const m = vencimentoDoDia ? D.LADOS[a.lado].alerta : D.MENSAGENS['tres-anos'];
      const r = TM.enviar({
        papel: d.papel, reg: d.reg, setor: 'Financeiro', ref: 'Contas', cod: m.codigo, titulo: m.titulo,
        texto: (vencimentoDoDia ? '' : 'Conta: ' + (a.referencia || 'sem referência') + '\n\n') + m.texto + '\n\nAtt: Equipe Love Sale',
        acao: {
          rotulo: vencimentoDoDia ? 'IR PARA CONTAS?' : 'CADASTRAR NOVAMENTE',
          url: 'app/dashboard/contas/index.html#/' + a.lado + (vencimentoDoDia ? '/periodo/hoje' : '/cadastro')
        }
      });
      if (r.ok) {
        base.avisos[a.chave] = r.id;
        enviados++;
      }
    }
    if (enviados) gravar(base);
    return enviados;
  }

  // Volta aos exemplos só as contas de quem está usando.
  function reiniciar() {
    const d = dono();
    if (!d) return;
    const nova = semente(d.chave);
    // As mensagens já entregues continuam em Minhas Mensagens: sem este registro, elas chegariam de novo.
    const daBase = chave => chave.startsWith('vencimento|') || nova.contas.some(c => chave === 'tres-anos|' + c.id);
    nova.avisos = Object.fromEntries(Object.entries(ler()?.avisos || {}).filter(([chave]) => daBase(chave)));
    guardarRascunhoBanco(null);
    donoDaBase.set(nova, d.chave);
    gravar(nova);
  }

  window.ApiContas = Object.freeze({
    NS, SEM_DATA, hoje, hojeBrasilia, faixa, somarMeses, lerData, mostrarData, lerMoeda, mostrarMoeda, lerMulta, mostrarMulta, multaDe, pixDe, linkDe,
    dono, duvida, referencia, recorrente, vencimentos, vencimento, completou3Anos, periodo, semData, vencidas, anual, anos, doMes,
    obter, nova, abertaPrimeira, travada, salvarCampo, confirmarMulta, erros, semNada,
    salvarDocumento, baixar, desfazer, cancelar, cancelada, paga,
    bancos, banco, bancoSelecionado, selecionarBanco, salvarBanco, bancoVazio, rascunhoBanco, guardarRascunhoBanco,
    tipoCurto, textoPix, termoAceito, aceitarTermo, avisos, entregarAvisos, reiniciar
  });
})();
