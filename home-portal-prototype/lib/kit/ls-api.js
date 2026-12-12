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
    for (const chave of ['rascunhos', 'situacoes-rascunho']) {
      const porConta = st.ler(chave, {});
      if (email && Object.hasOwn(porConta, email)) {
        delete porConta[email];
        st.gravar(chave, porConta);
      }
    }
    st.apagar('rascunho');
    st.apagar('sessao');
    url.searchParams.delete('novo');
    history.replaceState(history.state, '', url);
  };

  LS.criarApi = ({ ns, prefixo, semente }) => {
    const st = LS.store(ns);
    const lista = () => { let l = st.ler('cadastros', null); if (!l) { l = semente(); st.gravar('cadastros', l); } return l; };
    const gravarLista = l => st.gravar('cadastros', l);
    const obter = id => lista().find(r => r.id === id);
    const atualizar = (id, fn) => { const l = lista(); const r = l.find(x => x.id === id); if (r) { fn(r); gravarLista(l); } return r; };
    const historico = (r, txt) => { r.hist = r.hist || []; r.hist.push([LS.agora(), txt]); };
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
      historico(cadastro, 'Armando (ADM) · ' + eventos[tipo]);
      return gravarLista(registros);
    };
    // sequencial e nunca reutilizado: guarda o maior número já usado
    const proximoCodigo = () => {
      const maior = Math.max(st.ler('seq', 0), ...lista().map(r => +String(r.id).split('-')[1] || 0));
      st.gravar('seq', maior + 1);
      const codigo = prefixo + '-' + String(maior + 1).padStart(4, '0');
      LS.marcarNovo(ns, 'cadastros', codigo);
      return codigo;
    };

    async function hash(txt) {
      try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
      catch (e) { let h = 0; for (const c of txt) h = (h * 31 + c.charCodeAt(0)) | 0; return 'x' + (h >>> 0).toString(16); }
    }
    const contas = () => st.ler('contas', {});
    const prepararConta = async (email, senha) => ({ h: await hash(email.toLowerCase() + '|' + senha), erros: 0 });
    async function criarConta(email, senha) {
      const conta = await prepararConta(email, senha);
      const c = contas();
      c[email.toLowerCase()] = conta;
      return st.gravar('contas', c);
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
      conta.erros = 0; st.gravar('contas', c); return { ok: true };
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
    const marcarLidas = filtro => { const l = mensagens(); l.forEach(m => { if (filtro(m)) m.lida = true; }); st.gravar('mensagens', l); };
    // Lembrete para a ADM (regra do kit): uma mensagem "esperando a sua ação" que lista os cadastros parados na ADM.
    // Atualiza sozinha quando a lista muda (volta a ficar não lida) e some quando não há mais nada pendente.
    // Não é uma mensagem padrão com código oficial: aparece como "Lembrete".
    const lembrarAdm = (para, itens) => {
      const l = mensagens(), i = l.findIndex(m => m.lembrete && m.para === para);
      const texto = itens.map(x => '• ' + x).join('\n');
      if (!itens.length) { if (i >= 0) { l.splice(i, 1); st.gravar('mensagens', l); } return; }
      if (i >= 0 && l[i].texto === texto) return;
      if (i >= 0) l.splice(i, 1);
      l.unshift({ lembrete: true, cod: 'Lembrete', tag: 'AVISOS', titulo: itens.length === 1 ? '1 cadastro esperando a sua ação' : itens.length + ' cadastros esperando a sua ação', texto, para, reg: '', quando: LS.agora(), lida: false });
      st.gravar('mensagens', l.slice(0, 300));
    };
    const preencher = (texto, v) => String(texto || '').replace(/\{([a-z_]+)\}|\[([a-z_]+)\]/g, (x, a, b) => v[a || b] != null ? v[a || b] : x);

    return { st, lista, gravarLista, obter, atualizar, historico, registrarConsultaFicha, proximoCodigo, prepararConta, criarConta, entrar, mensagens,
      registrarMensagem, marcarLidas, preencher, lembrarAdm,
      reiniciarTudo() { ['cadastros', 'mensagens', 'contas', 'sessao', 'rascunho', 'seq'].forEach(k => st.apagar(k)); } };
  };
  // CPF de teste com dígitos válidos (só para dados fictícios)
  LS.cpfTeste = base => { let s = String(base).padStart(9, '0').slice(-9); for (let t = 9; t < 11; t++) { let soma = 0; for (let i = 0; i < t; i++) soma += +s[i] * (t + 1 - i); s += ((soma * 10) % 11) % 10; } return LS.mascara('cpf', s); };
})();
