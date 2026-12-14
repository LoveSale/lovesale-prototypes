/* Login do portal: tela do Diego (lovesale-prototypes) com o Design Kit.
   Duas telas pelo endereço: #/ (Entrar) e #/recuperar-senha. "Entrar" tem 2 passos internos (sem mudar o
   endereço): "email" (só e-mail) e "senha" (mensagem fixa + senha), conforme as perguntas 1 e 2 do documento
   Sistema de Senhas. "Cadastre-se" abre o menu de cadastros da Home.
   Entrar aceita e-mail e senha (LS.auth.entrar) ou a conta Google (LS.auth.entrarGoogle), pelo botão real do
   Google Identity Services (script carregado em index.html). Recuperar senha só simula o resultado: nada é enviado. */
(() => {
  'use strict';

  const LS = window.LS;
  const home = '../../index.html';
  // Client ID público do projeto do Diego no Google Cloud. Só funciona nas origens liberadas lá.
  const GOOGLE_CLIENT_ID = '767624694639-l52bv0uk4nchr4p1898nk8i6boao1q1s.apps.googleusercontent.com';
  const parametros = new URLSearchParams(location.search);
  const rotaAdm = parametros.get('adm');
  const destino = new URL(rotaAdm?.startsWith('#/') ? '../../dashboard-adm/index.html' : home, location.href);
  if (rotaAdm?.startsWith('#/')) destino.hash = rotaAdm;
  if (LS.auth.atual()) {
    location.replace(destino.href);
    return;
  }

  const area = document.getElementById('login');
  const restrito = parametros.has('restrito');
  const texto = restrito ? 'Entre com uma conta SuperADM para acessar o Dashboard ADM.' : undefined;
  const enderecos = { entrar: '#/', recuperar: '#/recuperar-senha' };
  let enviado = false;
  let passo = 'email';
  let emailCapturado = '';

  const telaAtual = () => (location.hash.replace(/^#\/?/, '') === 'recuperar-senha' ? 'recuperar' : 'entrar');

  function concluirEntrada() {
    location.replace(destino.href);
  }

  function mostrarErro(mensagem) {
    const erro = document.getElementById('lp_erro');
    if (erro) erro.textContent = mensagem;
  }

  // ---------- botão do Google (Google Identity Services) ----------
  function aoReceberGoogle(resposta) {
    if (LS.auth.entrarGoogle(resposta?.credential)) {
      concluirEntrada();
      return;
    }
    mostrarErro('Não foi possível entrar com o Google.');
  }

  // A biblioteca do Google carrega em paralelo; espera até 3 s por ela.
  function desenharGoogle(tentativas = 20) {
    const lugar = document.getElementById('lp-google');
    if (!lugar) return;
    const id = window.google?.accounts?.id;
    if (!id) {
      if (tentativas > 0) setTimeout(() => desenharGoogle(tentativas - 1), 150);
      return;
    }
    id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: aoReceberGoogle });
    id.renderButton(lugar, { theme: 'outline', size: 'large', width: 320, text: 'continue_with', locale: 'pt-BR' });
  }

  // ---------- telas ----------
  function desenhar() {
    const tela = telaAtual();
    area.innerHTML = LS.ui.loginPortal({ tela, passo, email: emailCapturado, texto, enviado });
    if (tela === 'entrar' && passo === 'email') {
      preencherAcessoDeTeste();
      desenharGoogle();
    } else if (tela === 'entrar' && passo === 'senha') {
      preencherSenhaDeTeste();
    }
  }

  // Ambiente de teste: o acesso do SuperADM já vem preenchido (LS.auth.demo).
  function preencherAcessoDeTeste() {
    const email = document.getElementById('lp_email2');
    if (!LS.auth.demo || !email) return;
    email.value = LS.auth.demo.usuario;
    email.classList.remove('vazio');
    email.classList.add('ok');
  }

  function preencherSenhaDeTeste() {
    const senha = document.getElementById('lp_senha');
    if (!LS.auth.demo || !senha) return;
    senha.value = LS.auth.demo.senha;
    senha.classList.remove('vazio');
    senha.classList.add('ok');
  }

  async function entrar(formulario) {
    const senha = formulario.querySelector('#lp_senha');
    const botao = formulario.querySelector('button[type="submit"]');
    if (botao.disabled) return;

    botao.disabled = true;
    formulario.setAttribute('aria-busy', 'true');
    try {
      if (await LS.auth.entrar(emailCapturado, senha.value)) {
        senha.value = '';
        concluirEntrada();
        return;
      }
      mostrarErro('E-mail ou senha incorretos.');
      senha.closest('.campo').classList.add('tem-erro');
      senha.setAttribute('aria-invalid', 'true');
      senha.focus();
    } catch {
      mostrarErro('Não foi possível iniciar a sessão neste navegador.');
    } finally {
      botao.disabled = false;
      formulario.removeAttribute('aria-busy');
    }
  }

  area.addEventListener('submit', ev => {
    const formulario = ev.target.closest('#lp-form');
    if (!formulario) return;
    ev.preventDefault();
    const tipo = formulario.dataset.tela;
    if (tipo === 'entrar-email') {
      emailCapturado = formulario.querySelector('#lp_email2').value.trim();
      passo = 'senha';
      desenhar();
      return;
    }
    if (tipo === 'entrar-senha') {
      entrar(formulario);
      return;
    }
    if (tipo === 'recuperar') {
      enviado = true;
      desenhar();
    }
  });

  // Campo preenchido fica com a borda "ok"; digitar apaga o erro do login.
  area.addEventListener('input', ev => {
    const campo = ev.target;
    if (!campo.matches('.inp')) return;
    campo.classList.toggle('ok', Boolean(campo.value));
    campo.classList.toggle('vazio', !campo.value);
    mostrarErro('');
    document.getElementById('lp_senha')?.closest('.campo').classList.remove('tem-erro');
  });

  LS.acao('escolher-cadastro', () => LS.escolherCadastro());
  LS.acao('lp-ir', el => {
    if (el.dataset.v === 'trocar-email') {
      passo = 'email';
      mostrarErro('');
      desenhar();
      return;
    }
    if (el.dataset.v === 'recuperar') enviado = false;
    if (el.dataset.v === 'entrar') passo = 'email';
    const novoHash = enderecos[el.dataset.v] || enderecos.entrar;
    if (location.hash === novoHash) desenhar();
    else location.hash = novoHash;
  });

  window.addEventListener('hashchange', () => {
    if (telaAtual() === 'entrar') passo = 'email';
    desenhar();
  });
  desenhar();
})();
