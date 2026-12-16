/* Entradas de conta e cadastro na Home do protótipo. */
(() => {
  'use strict';

  const LS = window.LS;
  const entrar = document.getElementById('entrar');
  const cadastro = document.getElementById('cadastre-se');
  const menu = document.getElementById('conta');
  const corretores = LS.modulos.obter('corretores');
  const dadosCorretores = LS.store(corretores.ns);

  function corretorAtual() {
    const { reg, email } = dadosCorretores.ler('sessao', {}) || {};
    if (!reg || !email) return null;
    const cadastros = dadosCorretores.ler('cadastros', []);
    if (!Array.isArray(cadastros)) return null;
    return cadastros.find(r => r?.id === reg && String(r.d?.email || '').toLowerCase() === String(email).toLowerCase());
  }

  function atualizarConta() {
    const conta = LS.auth.atual();
    const corretor = conta ? null : corretorAtual();
    const logado = Boolean(conta || corretor);
    entrar.hidden = logado;
    cadastro.hidden = logado;
    menu.hidden = !logado;
    if (corretor) {
      menu.innerHTML = LS.ui.menuConta({
        nome: corretor.d.nome_completo || corretor.d.email,
        papel: 'Corretor · ' + corretor.id,
        itens: [{ rotulo: 'Meu cadastro', icone: 'documento', act: 'abrir-cadastro-corretor' }]
      });
      return;
    }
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
  LS.acao('abrir-cadastro-corretor', () => {
    location.href = LS.raiz + corretores.caminho;
  });

  // O menu de tipos de cadastro é peça do kit (lib/kit/ls-cadastro.js), igual ao do Login.
  LS.acao('escolher-cadastro', () => LS.escolherCadastro());

  LS.acao('sair', () => {
    if (LS.auth.atual()) LS.auth.sair();
    else dadosCorretores.apagar('sessao');
    atualizarConta();
    if (entrar.hidden) menu.querySelector('.um-btn')?.focus();
    else entrar.focus();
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
  window.addEventListener('storage', ev => {
    if (ev.key === corretores.ns + ':sessao') atualizarConta();
  });
  window.addEventListener('pageshow', ev => {
    if (ev.persisted) atualizarConta();
  });
  atualizarConta();
})();
