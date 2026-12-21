/* Conta SuperADM e sessão local do protótipo.
   Duas formas de entrar (decisão do Roberto, 12/12/2026, tela de login do Diego):
   1. Usuário e senha: o código só conhece o hash; a sessão guarda um token derivado da senha,
      então não basta gravar { role: 'SUPERADM' } no localStorage para abrir a ADM.
   2. Conta Google: qualquer conta Google entra como SuperADM. O token do Google NÃO é conferido
      (sem backend; confirmado pelo Diego). Serve só para demonstração.
   Proteção real (cookie HttpOnly e verificação no servidor) fica para o backend. Depende de lib/auth/sha256.js. */
(() => {
  'use strict';

  const LS = window.LS;
  const chave = 'ls-homepage-sessao-v2';
  const chaveAntiga = 'ls-homepage-sessao-v1';
  const conta = Object.freeze({ id: 'gestor', nome: 'Armando Ferrari Neto', role: 'SUPERADM' });
  // Acessos aceitos do SuperADM, só em hash.
  // usuario: SHA-256 do usuário ou e-mail (sem espaços nas pontas e em minúsculas); senha: SHA-256 da senha;
  // token: hash do token de sessão, SHA-256(SHA-256('ls-sessao-v2:' + senha)).
  const acessos = Object.freeze([
    // E-mail e senha do SuperADM (o mesmo do formulário pré-preenchido).
    {
      usuario: 'dea8194371694c8634e2cd39af18779a9fd2918f508435c2c65f82fa679e4ba3',
      senha: 'a2ebf7b4f640c4513b4703ef00eabd0cc23b316f6db1ff7ea4ebea119a9ec604',
      token: 'd64fa7a92f4f5fa628316591ab5a9005026b7eefc8d52328cd988ee8c073a7b7'
    },
    // Usuário e senha do protótipo do Diego (lovesale-prototypes).
    {
      usuario: '9eb6835cc95b053818b660bd9fc9f092a0b30cef89c1f0f17f469d5caa0ae617',
      senha: 'b28c695b7724ed95d926785307ae632d19eaa8c2543b01eaaaa82be1744caa01',
      token: 'ade99a59ee1b282126dbc99e16680cf1e972c16659de5d11f6d0babda551f531'
    }
  ]);
  // Ambiente de teste (pedido do Roberto, 12/12/2026): o formulário do Login já vem preenchido com este acesso.
  // Vale apenas neste protótipo. Remover antes de usar dados reais.
  const demo = Object.freeze({ usuario: 'armando@lovesale.com', senha: 'amor121212' });

  // Sessões antigas (sem token) não valem mais.
  try {
    localStorage.removeItem(chaveAntiga);
  } catch {
    // Armazenamento indisponível: atual() devolve null.
  }

  let tokenConferido = null;

  function tokenValido(token) {
    if (token === tokenConferido) return true;
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return false;
    const hash = LS.sha256Sync(token);
    if (!acessos.some(acesso => acesso.token === hash)) return false;
    tokenConferido = token;
    return true;
  }

  // Conta Google gravada na sessão: só nome e e-mail, sempre como texto curto.
  function contaGoogle(sessao) {
    const nome = typeof sessao.nome === 'string' ? sessao.nome.trim().slice(0, 120) : '';
    const email = typeof sessao.email === 'string' ? sessao.email.trim().slice(0, 254) : '';
    if (!nome && !email) return null;
    return Object.freeze({ id: 'google', nome: nome || email, email, role: 'SUPERADM', origem: 'google' });
  }

  function atual() {
    try {
      const sessao = JSON.parse(localStorage.getItem(chave));
      if (sessao?.id === 'google' && sessao.role === 'SUPERADM') return contaGoogle(sessao);
      if (sessao?.id !== conta.id || sessao.role !== conta.role) return null;
      return tokenValido(sessao.token) ? conta : null;
    } catch {
      return null;
    }
  }

  async function entrar(usuario, senha) {
    const [usuarioDigitado, senhaDigitada] = await Promise.all([
      LS.sha256(String(usuario).trim().toLowerCase()),
      LS.sha256(String(senha))
    ]);
    if (!acessos.some(acesso => acesso.usuario === usuarioDigitado && acesso.senha === senhaDigitada)) return false;

    const token = await LS.sha256('ls-sessao-v2:' + senha);
    if (!tokenValido(token)) return false;
    localStorage.setItem(chave, JSON.stringify({ id: conta.id, role: conta.role, token }));
    LS.contaUnica?.entrouAdm();
    return true;
  }

  // Lê o miolo (payload) do ID token do Google, sem conferir a assinatura.
  // O base64url vira bytes, e os bytes viram texto UTF-8 (via %XX), para nomes com acento.
  function lerTokenGoogle(credencial) {
    const miolo = String(credencial).split('.')[1] || '';
    const base64 = miolo.replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
    const porcentos = Array.from(binario, letra => '%' + letra.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    return JSON.parse(decodeURIComponent(porcentos));
  }

  function gravarGoogle(nome, email) {
    const sessao = { id: 'google', role: 'SUPERADM', nome: nome || '', email: email || '' };
    if (!contaGoogle(sessao)) return false;
    localStorage.setItem(chave, JSON.stringify(sessao));
    LS.contaUnica?.entrouAdm();
    return true;
  }

  // Google de verdade: recebe o ID token do Google Identity Services.
  function entrarGoogle(credencial) {
    let dados;
    try {
      dados = lerTokenGoogle(credencial);
    } catch {
      return false;
    }
    return gravarGoogle(dados.name, dados.email);
  }

  function sair() {
    localStorage.removeItem(chave);
    // Sem isso, o Google entraria sozinho de novo com a última conta escolhida.
    window.google?.accounts?.id?.disableAutoSelect?.();
  }

  LS.auth = Object.freeze({
    atual,
    entrar,
    entrarGoogle,
    demo,
    sair,
    observar: fn => window.addEventListener('storage', ev => {
      if (ev.key === chave || ev.key === null) fn();
    })
  });
})();
