/* Love Sale · Botão flutuante "Quem sou eu", acima do botão Testes (pedido do Roberto, 21/12/2026).
   Mostra a conta deste navegador e troca, sem criar conta e sem senha, para a conta demo de qualquer role
   (ADM inclusa) ou para qualquer situação da semente. Carregado pelo botao-testes.js em todas as páginas. Só protótipo. */
(() => {
  'use strict';

  const LS = window.LS;
  const D = LS?.contasDemo;
  if (!D || document.getElementById('prototipo-quem-sou-eu')) return;
  const esc = LS.esc;
  const caixa = document.createElement('div');
  caixa.id = 'prototipo-quem-sou-eu';
  document.body.append(caixa);
  // Escondido só na tela de cadastro (formulário aberto, item 49). Na área de trabalho e nas outras telas do
  // módulo ele aparece (Roberto, 21/12/2026). LS.emTelaDeCadastro vem de prototipo/prototipo.js.
  const mostrar = () => {
    const esconder = !!LS.emTelaDeCadastro?.();
    caixa.hidden = esconder;
    document.body.classList.toggle('com-quem-sou-eu', !esconder);
  };
  mostrar();
  window.addEventListener('ls:render', mostrar);
  let aberto = false;

  const icone = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
  const aqui = () => location.href;

  function desenhar() {
    const eu = D.atual();
    const quem = eu ? esc(eu.papel.nome) + '<span>' + esc(eu.nome + (eu.reg ? ' · ' + eu.reg : '')) + '</span>' : 'Visitante<span>Nenhuma conta neste navegador</span>';
    caixa.innerHTML =
      '<button type="button" class="pt-fab qse-fab" data-qse="menu" aria-expanded="' + aberto + '" title="Quem sou eu">' + icone + '<small>Quem sou eu</small></button>' +
      (aberto
        ? '<div class="testes-menu qse-menu" aria-label="Quem sou eu"><p class="qse-eu">Você está como: <b>' + quem + '</b></p>' +
          '<b class="qse-tit">Entrar na conta demo</b>' +
          D.PAPEIS.map(p =>
            '<a href="' + esc(D.pagina(p.codigo)) + '"' + (eu?.papel.codigo === p.codigo ? ' aria-current="true"' : '') + '>' + p.ico + ' ' + esc(p.nome) + '</a>'
          ).join('') +
          '<a href="' + esc(D.pagina() + '?de=' + encodeURIComponent(aqui())) + '">☰ Todas as situações de cada role</a></div>'
        : '');
  }

  caixa.addEventListener('click', ev => {
    const bt = ev.target.closest('[data-qse]');
    if (!bt) return;
    // O menu é redesenhado: sem isto, o clique chegaria ao documento já fora da caixa e fecharia o menu.
    ev.stopPropagation();
    aberto = !aberto;
    desenhar();
    caixa.querySelector(aberto ? '.qse-menu a' : '.qse-fab').focus();
  });
  document.addEventListener('click', ev => {
    if (aberto && !caixa.contains(ev.target)) {
      aberto = false;
      desenhar();
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !aberto) return;
    aberto = false;
    desenhar();
    caixa.querySelector('.qse-fab').focus();
  });
  window.addEventListener('storage', () => {
    if (!aberto) desenhar();
  });
  desenhar();
})();
