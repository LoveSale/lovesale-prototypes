/* Love Sale · Design Kit · amostra da Home (app/kit/home.html).
   Clona as peças do index.html real a cada abertura, para a amostra nunca divergir da Home.
   Cada caixa da amostra indica a peça em data-peca (seletor CSS dentro de index.html). Links e botões ficam inertes. */
(() => {
  'use strict';

  const raiz = new URL('../../', location.href);

  // Caminhos relativos de index.html (public/..., app/...) passam a partir da raiz do portal.
  function corrigirCaminhos(peca) {
    peca.querySelectorAll('[src], [href]').forEach(el => {
      for (const atributo of ['src', 'href']) {
        const valor = el.getAttribute(atributo);
        if (valor && !/^(#|[a-z]+:|\/)/i.test(valor)) el.setAttribute(atributo, new URL(valor, raiz).href);
      }
    });
  }

  // A amostra mostra a peça, sem navegar, abrir menus ou rodar os scripts da Home.
  function tornarInerte(peca) {
    const todos = [peca, ...peca.querySelectorAll('*')];
    todos.forEach(el => el.removeAttribute('id'));
    todos.forEach(el => {
      el.removeAttribute('data-act');
      el.removeAttribute('data-nav');
    });
    peca.querySelectorAll('model-viewer').forEach(el => el.remove());
    peca.querySelectorAll('details').forEach(el => el.setAttribute('open', ''));
  }

  async function montar() {
    const resposta = await fetch(new URL('index.html', raiz));
    const home = new DOMParser().parseFromString(await resposta.text(), 'text/html');
    document.querySelectorAll('[data-peca]').forEach(caixa => {
      const original = home.querySelector(caixa.dataset.peca);
      if (!original) {
        caixa.textContent = 'Peça não encontrada em index.html: ' + caixa.dataset.peca;
        return;
      }
      const peca = original.cloneNode(true);
      corrigirCaminhos(peca);
      tornarInerte(peca);
      if (caixa.dataset.classe) peca.classList.add(...caixa.dataset.classe.split(' '));
      caixa.replaceChildren(peca);
    });
    // Seletor do Cadastre-se: a mesma função que a Home usa no pop-up (lib/kit/ls-cadastro.js).
    const seletor = document.querySelector('[data-cadastros]');
    if (seletor && window.LS?.ui?.cadastrosHome) seletor.innerHTML = window.LS.ui.cadastrosHome();
  }

  document.addEventListener('click', ev => {
    if (ev.target.closest('a, button, summary')) ev.preventDefault();
  });
  document.addEventListener('DOMContentLoaded', () => {
    montar().catch(() => {
      document.querySelectorAll('[data-peca]').forEach(caixa => {
        caixa.textContent = 'Abra o Design Kit por um servidor HTTP para ver a amostra da Home.';
      });
    });
  });
})();
