/* Corretores · bairros de atuação de cada cidade (tipo bairros-cr).
   O campo é a lista de escolher vários do kit (LS.campos.listaHTML); aqui fica só o que é próprio de Corretores:
   "Todos os bairros" guarda d.todos_bairros = true (ou todos_bairros_2, _3) com a lista vazia.
   Valor guardado: ['Gonzaga', 'Boqueirão', ...]. */
window.CorretoresCampos = (() => {
  'use strict';
  const C = LS.campos;
  C.tipos['bairros-cr'] = {
    html: (f, d, erros) => C.listaHTML(f, d, erros),
    valor: (f, v, d) =>
      d && d[f.todasEm]
        ? 'Todos os bairros'
        : Array.isArray(v) && v.length
          ? LS.esc(v.join(', '))
          : '<span class="fc-vazio">Não preenchido</span>',
    validar: (f, d) => C.conferirLista(f, d)
  };
  return Object.freeze({ MAX: 5 });
})();
