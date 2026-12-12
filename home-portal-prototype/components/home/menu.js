/* Menu lateral da Home: os botões selecionam o item sem navegar. */
(() => {
  'use strict';

  const nav = document.querySelector('.landing-nav');
  if (!nav) return;

  const itens = Array.from(nav.querySelectorAll('button.nav-link'));

  function selecionar(item) {
    itens.forEach((outro) => {
      const ativo = outro === item;
      outro.classList.toggle('active', ativo);
      if (ativo) {
        outro.setAttribute('aria-current', 'page');
      } else {
        outro.removeAttribute('aria-current');
      }
    });
  }

  nav.addEventListener('click', (ev) => {
    const item = ev.target.closest('button.nav-link');
    if (!item || !nav.contains(item)) return;
    ev.preventDefault();
    selecionar(item);
  });
})();
