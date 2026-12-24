/* Entradas de conta e cadastro na Home do protótipo.
   Mostra o menu da conta para o SuperADM (lib/auth/sessao.js) ou para qualquer conta de cadastro
   logada neste navegador (lib/auth/contas-cadastro.js). Sem conta, ficam Entrar e Cadastre-se. */
(() => {
  'use strict';

  const LS = window.LS;
  const entrar = document.getElementById('entrar');
  const cadastro = document.getElementById('cadastre-se');
  const menu = document.getElementById('conta');
  const contas = LS.contaCadastro;

  // Caminho guardado do cadastro logado, usado pelos itens do menu.
  let cadastroAtual = null;

  function menuCadastro(conta) {
    const { avisos, item } = contas.menuMensagens(conta);
    return LS.ui.menuConta({
      nome: conta.nome,
      papel: conta.rotulo,
      avisos,
      itens: [
        { rotulo: 'Área de trabalho', icone: 'pessoa', act: 'abrir-area-trabalho' },
        { rotulo: 'Meu cadastro', icone: 'documento', act: 'abrir-meu-cadastro' },
        ...(item ? [item] : [])
      ]
    });
  }

  function atualizarConta() {
    const conta = LS.auth.atual();
    cadastroAtual = conta ? null : contas?.atual() || null;
    const logado = Boolean(conta || cadastroAtual);
    entrar.hidden = logado;
    cadastro.hidden = logado;
    menu.hidden = !logado;
    if (cadastroAtual) {
      menu.innerHTML = menuCadastro(cadastroAtual);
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
  LS.acao('abrir-area-trabalho', () => {
    location.href = LS.raiz + 'app/area-trabalho/index.html';
  });
  LS.acao('abrir-meu-cadastro', () => {
    if (cadastroAtual) location.href = LS.raiz + cadastroAtual.cadastro;
  });

  LS.acao('abrir-mensagens', () => {
    if (cadastroAtual?.mensagens) location.href = LS.raiz + cadastroAtual.mensagens;
  });

  // O menu de tipos de cadastro é peça do kit (lib/kit/ls-cadastro.js), igual ao do Login.
  LS.acao('escolher-cadastro', () => LS.escolherCadastro());

  LS.acao('sair', () => {
    if (LS.auth.atual()) LS.auth.sair();
    else contas?.sair();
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
  contas?.observar(atualizarConta);
  window.addEventListener('pageshow', ev => {
    if (ev.persisted) atualizarConta();
  });
  atualizarConta();
})();
