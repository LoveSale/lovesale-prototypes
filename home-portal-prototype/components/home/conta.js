/* Entradas de conta e cadastro na Home do protótipo. */
(() => {
  'use strict';

  const LS = window.LS;
  const entrar = document.getElementById('entrar');
  const cadastro = document.getElementById('cadastre-se');
  const menu = document.getElementById('conta');

  function atualizarConta() {
    const conta = LS.auth.atual();
    entrar.hidden = Boolean(conta);
    cadastro.hidden = Boolean(conta);
    menu.hidden = !conta;
    if (!conta) {
      menu.replaceChildren();
      return;
    }

    const itens = conta.role === 'SUPERADM'
      ? [{ rotulo: 'Dashboard ADM', act: 'abrir-dashboard-adm' }]
      : [];
    menu.innerHTML = LS.ui.menuConta({ nome: conta.nome, papel: conta.role, itens });
  }

  LS.acao('abrir-dashboard-adm', () => {
    location.href = 'dashboard-adm/index.html';
  });

  // O menu de tipos de cadastro é peça do kit (lib/kit/ls-cadastro.js), igual ao do Login.
  LS.acao('escolher-cadastro', () => LS.escolherCadastro());

  LS.acao('sair', () => {
    LS.auth.sair();
    atualizarConta();
    entrar.focus();
  });

  // Redes sociais ainda sem endereço oficial: o clique avisa em vez de pular para o topo.
  LS.acao('rede-social', el => LS.toast((el.getAttribute('aria-label') || 'Rede social') + ': perfil em breve.'));

  menu.addEventListener('keydown', ev => {
    const botao = menu.querySelector('.um-btn[aria-expanded="true"]');
    if (ev.key === 'Escape' && botao) {
      botao.click();
      botao.focus();
    }
  });

  LS.auth.observar(atualizarConta);
  window.addEventListener('pageshow', ev => {
    if (ev.persisted) atualizarConta();
  });
  atualizarConta();
})();
