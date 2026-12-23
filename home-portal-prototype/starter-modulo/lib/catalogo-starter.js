/* Starter · acrescenta o módulo de amostra ao catálogo SOMENTE nas páginas do starter.
   O catálogo oficial (lib/modulos.js) continua sem ele: a Home, a ADM e a página de Testes não mudam.
   Ao plugar um módulo real, este arquivo não é copiado (scripts/criar-modulo.mjs remove a linha marcada STARTER). */
(() => {
  'use strict';

  const LS = window.LS;
  const oficial = LS.modulos;
  const codigo = 'exemplo';

  // Se um dia o código entrar no catálogo oficial, vale o oficial.
  if (oficial.obter(codigo)) return;

  const amostra = Object.freeze({
    codigo,
    nome: 'Módulo Exemplo',
    sigla: 'EXE',
    ns: 'ls-exemplo-v1',
    mensagens: Object.freeze({ nome: 'Módulo Exemplo', plural: 'Módulo Exemplo', todos: 'todas as pessoas deste cadastro', dono: 'usuario' }),
    conviteDaRede: false,
    scripts: Object.freeze([]),
    dependeDe: Object.freeze([]),
    integraCom: Object.freeze([]),
    caminho: 'starter-modulo/app/dashboard/exemplo/index.html'
  });
  const lista = Object.freeze([...oficial.lista, amostra]);

  LS.modulos = Object.freeze({
    lista,
    obter: valor => (valor === codigo ? amostra : oficial.obter(valor))
  });
})();
