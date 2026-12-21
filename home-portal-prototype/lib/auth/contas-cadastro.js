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
    administradoras: 'Administradora'
  });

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
      caminho: modulo.caminho
    });
  }

  // Conta com registro enviado vem antes de conta só criada; depois vale a ordem do catálogo.
  function atual() {
    const contas = LS.modulos.lista.map(contaDoModulo).filter(Boolean);
    return contas.find(conta => conta.reg) || contas[0] || null;
  }

  // Sair na Home encerra a sessão de todos os cadastros deste navegador.
  function sair() {
    for (const modulo of LS.modulos.lista) LS.store(modulo.ns).apagar('sessao');
  }

  const chavesSessao = new Set(LS.modulos.lista.map(modulo => modulo.ns + ':sessao'));

  // Avisa quando outra aba entra ou sai de algum cadastro.
  function observar(fn) {
    window.addEventListener('storage', ev => {
      if (ev.key === null || chavesSessao.has(ev.key)) fn();
    });
  }

  LS.contaCadastro = Object.freeze({ atual, sair, observar, papeis });
})();
