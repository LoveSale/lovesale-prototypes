/* Love Sale · Termos de aceitação: guarda as marcações do checklist neste navegador (LS.store).
   Provisório: cada navegador tem a sua lista. O checklist por programador, com login no servidor,
   é uma ideia registrada e ainda não implementada. */
(() => {
  'use strict';

  const st = LS.store('ls-termos-aceitacao-v1');
  const caixas = () => [...document.querySelectorAll('.termos-checklist input[type="checkbox"]')];

  function salvar() {
    const marcados = caixas().flatMap((caixa, i) => (caixa.checked ? [i] : []));
    st.gravar('marcados', marcados);
  }

  function restaurar() {
    const marcados = new Set(st.ler('marcados', []));
    caixas().forEach((caixa, i) => {
      caixa.checked = marcados.has(i);
    });
  }

  LS.acao('termos-limpar', () =>
    LS.confirmar({
      titulo: 'Desmarcar todo o checklist?',
      texto: 'As marcações deste navegador serão apagadas.',
      sim: 'Desmarcar tudo',
      fn: () => {
        caixas().forEach(caixa => {
          caixa.checked = false;
        });
        salvar();
        LS.toast('Checklist desmarcado.');
      }
    })
  );

  document.addEventListener('DOMContentLoaded', () => {
    restaurar();
    document.querySelector('main.termos')?.addEventListener('change', ev => {
      if (ev.target.matches('.termos-checklist input[type="checkbox"]')) salvar();
    });
  });
})();
