/* Conta de cadastro logada no navegador (protótipo).
   Cada cadastro guarda a própria sessão em "<ns>:sessao" ({ email, reg }). Este leitor passa pelos módulos de
   lib/modulos.js e devolve a primeira conta válida, para a Home e a Área de trabalho mostrarem o menu da conta.
   Vale só no protótipo: no sistema real a sessão vem do backend. Depende de lib/modulos.js e lib/kit/ls-base.js. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS?.modulos || !LS.store) return;

  // Como cada tipo de cadastro aparece no menu da conta e no título da Área de trabalho.
  const papeis = Object.freeze({
    advogados: 'Advogado',
    correspondentes: 'Correspondente bancário',
    fotografos: 'Fotógrafo',
    investidores: 'Investidor',
    locatarios: 'Locatário',
    lideres: 'Líder de vendas',
    corretores: 'Corretor',
    administradoras: 'Administradora',
    escreventes: 'Escrevente de cartório',
    despachantes: 'Despachante imobiliário'
  });

  // Comprador fica fora de lib/modulos.js até o OK do gestor: a sessão dele é { id } e a rota leva o código.
  const COMPRADORES = Object.freeze({ codigo: 'compradores', ns: 'ls-compradores-v1', caminho: 'app/dashboard/compradores/index.html' });
  // Proprietário também fica fora do catálogo (conta demo do Quem sou eu): sua área é o módulo de visitas.
  const PROPRIETARIOS = Object.freeze({ codigo: 'proprietario', ns: 'ls-proprietarios-v1', caminho: 'app/dashboard/visitas/index.html' });

  const minusculo = valor => String(valor || '').trim().toLowerCase();

  function nomeDoRegistro(registro, email) {
    const d = registro?.d || {};
    const nome = d.nome_completo || d.nome || d.nome_fantasia || d.ind_nome_fantasia || '';
    return String(nome).trim() || email;
  }

  // Lê a sessão de um módulo. Sem e-mail, não há conta. Com reg, o registro precisa ter o mesmo e-mail.
  function contaDoModulo(modulo) {
    const st = LS.store(modulo.ns);
    const sessao = st.ler('sessao', {}) || {};
    const email = minusculo(sessao.email);
    if (!email) return null;

    const cadastros = st.ler('cadastros', []);
    const lista = Array.isArray(cadastros) ? cadastros : [];
    const registro = sessao.reg
      ? lista.find(r => r?.id === sessao.reg && minusculo(r.d?.email) === email)
      : null;
    if (sessao.reg && !registro) return null;

    // Sem registro ainda (conta criada, cadastro em andamento): vale se a conta existir neste módulo.
    if (!registro) {
      const contas = st.ler('contas', {}) || {};
      if (!Object.hasOwn(contas, email)) return null;
    }

    const papel = papeis[modulo.codigo] || modulo.nome;
    return Object.freeze({
      modulo: modulo.codigo,
      ns: modulo.ns,
      email,
      reg: registro ? registro.id : '',
      nome: nomeDoRegistro(registro, email),
      papel,
      rotulo: registro ? papel + ' · ' + registro.id : papel,
      caminho: modulo.caminho,
      cadastro: modulo.caminho,
      area: modulo.caminho + '#/area',
      mensagens: modulo.caminho + '#/todas-mensagens'
    });
  }

  function contaDoComprador() {
    const st = LS.store(COMPRADORES.ns);
    const id = st.ler('sessao', null)?.id;
    if (!id) return null;
    const cadastros = st.ler('cadastros', []);
    const registro = Array.isArray(cadastros) ? cadastros.find(r => r?.id === id) : null;
    // A sessão do comprador é { id }: vale mesmo se o registro ainda não foi
    // gravado neste navegador, para a Área de trabalho não pedir login de novo.
    const rota = COMPRADORES.caminho + '#/c/' + encodeURIComponent(id) + '/';
    return Object.freeze({
      modulo: COMPRADORES.codigo,
      ns: COMPRADORES.ns,
      email: minusculo(registro?.d?.email),
      reg: id,
      nome: registro ? nomeDoRegistro(registro, registro.whatsapp || id) : 'Comprador · ' + id,
      papel: 'Comprador',
      rotulo: 'Comprador · ' + id,
      caminho: COMPRADORES.caminho,
      cadastro: rota + 'conferir',
      area: rota + 'area',
      mensagens: rota + 'todas-mensagens'
    });
  }

  function contaDoProprietario() {
    const st = LS.store(PROPRIETARIOS.ns);
    const sessao = st.ler('sessao', null);
    if (!sessao?.reg) return null;
    const email = minusculo(sessao.email);
    const cadastros = st.ler('cadastros', []);
    const registro = Array.isArray(cadastros) ? cadastros.find(r => r?.id === sessao.reg) : null;
    const nome = registro ? nomeDoRegistro(registro, sessao.reg) : sessao.nome || sessao.reg;
    return Object.freeze({
      modulo: PROPRIETARIOS.codigo,
      ns: PROPRIETARIOS.ns,
      email,
      reg: sessao.reg,
      nome: String(nome).includes('@') ? sessao.reg : nome,
      papel: 'Proprietário',
      rotulo: 'Proprietário · ' + sessao.reg,
      caminho: PROPRIETARIOS.caminho,
      cadastro: PROPRIETARIOS.caminho,
      area: 'app/area-trabalho/index.html#/area'
    });
  }

  // Item "Mensagens / Notificações" do menu da conta, igual em toda página pública (24/12/2026). O número é o mesmo do cadastro
  // e aparece quando a página carrega as regras de mensagens (lib/api/todas-mensagens.js, mensagens-chat.js e suporte-area.js).
  function naoLidas(conta) {
    const id = conta.reg || LS.preenchimento?.atual?.(conta.modulo)?.id;
    if (!id) return 0;
    return [window.ApiTodasMensagens, window.ApiMensagensChat, window.ApiSuporteArea].reduce((n, api) => n + (api?.naoLidas(conta.modulo, id) || 0), 0);
  }
  function menuMensagens(conta) {
    if (!conta.mensagens) return { avisos: 0, item: null };
    const num = naoLidas(conta);
    return { avisos: num, item: { ...LS.ui.itemNotificacoes(num, ''), act: 'abrir-mensagens', extra: '' } };
  }

  // Conta com registro enviado vem antes de conta só criada; depois vale a ordem do catálogo.
  function atual() {
    const contas = LS.modulos.lista.map(contaDoModulo).filter(Boolean);
    return contas.find(conta => conta.reg) || contas[0] || contaDoComprador() || contaDoProprietario();
  }

  // Sair na Home encerra a sessão de todos os cadastros deste navegador.
  function sair() {
    for (const modulo of LS.modulos.lista) LS.store(modulo.ns).apagar('sessao');
    LS.store(COMPRADORES.ns).apagar('sessao');
    LS.store(PROPRIETARIOS.ns).apagar('sessao');
  }

  const chavesSessao = new Set([...LS.modulos.lista, COMPRADORES, PROPRIETARIOS].map(modulo => modulo.ns + ':sessao'));

  // Avisa quando outra aba entra ou sai de algum cadastro.
  function observar(fn) {
    window.addEventListener('storage', ev => {
      if (ev.key === null || chavesSessao.has(ev.key)) fn();
    });
  }

  LS.contaCadastro = Object.freeze({ atual, sair, observar, papeis, menuMensagens });
})();
