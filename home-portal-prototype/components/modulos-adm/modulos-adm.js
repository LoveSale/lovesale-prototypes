/* Módulos ADM · grupo "Módulos ADM" do menu lateral do Dashboard ADM.
   Fonte única para o Dashboard ADM (dashboard-adm/modulos-adm.js) e para a moldura dos módulos (components/modulos-adm/moldura-modulos.js).
   Os quatro módulos são páginas próprias (app/adm/<modulo>/ e app/suporte/), fora do catálogo de cadastros (lib/modulos.js):
   não são cadastros da rede, por isso não entram no "Cadastre-se" da Home nem nos convites.
   Cada item vira um setor do menu: "href" abre a página do módulo; "rota" é uma tela dentro do Dashboard ADM. */
(() => {
  'use strict';
  // links pela raiz do portal (LS.raiz): kit no Dashboard ADM, moldura-shim.js nas páginas dos módulos
  const raiz = window.LS.raiz;
  const svg = (...p) => '<svg viewBox="0 0 24 24">' + p.join('') + '</svg>';
  const modulos = [
    { nome: 'Mensagens ADM Interno', chave: 'mensagens-adm', emoji: '💬', href: raiz + 'app/adm/mensagens/',
      linha: 'Mensagens padrão, envio e grid', icone: svg('<path d="M4 5h16v11H8l-4 4z"></path>', '<path d="M8 9h8M8 12h5"></path>') },
    { nome: 'Controle de Termos', chave: 'controle-de-termos', emoji: '📜', href: raiz + 'app/adm/termos/',
      linha: 'Termos de aceite e versões', icone: svg('<path d="M14 3H6v18h12V7z"></path>', '<path d="M14 3v4h4"></path>', '<path d="m9 14 2 2 4-4"></path>') },
    { nome: 'Contratos de Assinatura Digital', chave: 'contratos-assinatura-digital', emoji: '✍️', href: raiz + 'app/adm/contratos/',
      linha: 'Modelos .docx, variáveis e envios', icone: svg('<path d="M4 20h16"></path>', '<path d="m14 4 6 6-9 9H5v-6z"></path>') },
    { nome: 'Suporte · visão geral', chave: 'suporte-visao-geral', emoji: '🆘', href: raiz + 'app/suporte/#/adm',
      linha: 'Atalhos dos grids do Suporte', icone: svg('<circle cx="12" cy="12" r="9"></circle>', '<circle cx="12" cy="12" r="4"></circle>') },
    { nome: 'Encerrar a sessão (PIN)', chave: 'encerrar-sessao-pin', emoji: '🔒', rota: 'sair',
      linha: 'O próximo módulo pede o PIN', icone: svg('<rect x="4" y="10" width="16" height="11" rx="2"></rect>', '<path d="M8 10V7a4 4 0 0 1 8 0v3"></path>') }
  ];
  const grupo = { nome: 'Módulos ADM', chave: 'modulos-adm', emoji: '🧩', setores: modulos.map(m => ({ ...m, logo: '' })) };
  window.PREVIA_MODULOS_ADM = { modulos, grupo, porChave: Object.fromEntries(modulos.map(m => [m.chave, m])) };
})();
